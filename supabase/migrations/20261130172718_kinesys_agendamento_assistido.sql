-- Configuração por paciente e clínica, compartilhada pelo site e pelo Atende.
begin;

create schema if not exists kinesys_agenda_privada;
revoke all on schema kinesys_agenda_privada from public, anon, authenticated, service_role;
grant usage on schema kinesys_agenda_privada to authenticated, service_role;

create table kinesys_agenda_privada.agendamento_assistido (
    clinica_id uuid not null references public.clinicas(id) on delete cascade,
    paciente_id text not null references public.pacientes(id) on delete cascade,
    criado_em timestamptz not null default now(),
    criado_por uuid not null,
    primary key (clinica_id, paciente_id)
);
alter table kinesys_agenda_privada.agendamento_assistido enable row level security;
revoke all on kinesys_agenda_privada.agendamento_assistido from public, anon, authenticated, service_role;
create index agendamento_assistido_paciente_idx on kinesys_agenda_privada.agendamento_assistido (paciente_id);

create function kinesys_agenda_privada.chave_paciente(p_clinica uuid, p_paciente text)
returns bigint language sql immutable set search_path = '' as $$
    select hashtextextended('kinesys_agendamento_assistido:' || p_clinica || ':' || p_paciente, 0)
$$;

create function kinesys_agenda_privada.administrar(p_operacao text, p_valor text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
    perfil jsonb := public.kinesys_perfil_sessao();
    clinica uuid := nullif(perfil->>'clinica_id', '')::uuid;
    paciente public.pacientes%rowtype;
    cpf_informado text := regexp_replace(coalesce(p_valor, ''), '\D', '', 'g');
begin
    if auth.uid() is null or clinica is null or coalesce(perfil->>'tipo', '') not in ('MASTER', 'MASTER_FEM') then
        raise exception using errcode = '42501', message = 'Acesso restrito à administração da clínica.';
    end if;

    if p_operacao = 'listar' then
        return coalesce((
            select jsonb_agg(jsonb_build_object('id', p.id, 'nome', p.nome) order by p.nome, p.id)
              from kinesys_agenda_privada.agendamento_assistido r
              join public.pacientes p on p.id = r.paciente_id and p.clinica_id = r.clinica_id
             where r.clinica_id = clinica
        ), '[]'::jsonb);
    end if;

    if p_operacao = 'buscar' then
        if length(cpf_informado) <> 11 then
            raise exception using errcode = '22023', message = 'Informe o CPF com 11 dígitos.';
        end if;
        select p.* into paciente from public.pacientes p
         where p.clinica_id = clinica
           and regexp_replace(coalesce(p.cpf, ''), '\D', '', 'g') = cpf_informado
           and length(regexp_replace(coalesce(p.cpf, ''), '\D', '', 'g')) = 11;
        if not found then return null; end if;
        return jsonb_build_object('id', paciente.id, 'nome', paciente.nome);
    end if;

    if p_operacao not in ('adicionar', 'remover') or p_operacao is null then
        raise exception using errcode = '22023', message = 'Operação inválida.';
    end if;
    select p.* into paciente from public.pacientes p where p.clinica_id = clinica and p.id = p_valor;
    if not found then
        raise exception using errcode = '22023', message = 'Paciente não encontrado nesta clínica.';
    end if;
    perform pg_advisory_xact_lock(kinesys_agenda_privada.chave_paciente(clinica, paciente.id));
    if p_operacao = 'adicionar' then
        insert into kinesys_agenda_privada.agendamento_assistido (clinica_id, paciente_id, criado_por)
        values (clinica, paciente.id, auth.uid()) on conflict (clinica_id, paciente_id) do nothing;
    else
        delete from kinesys_agenda_privada.agendamento_assistido r
         where r.clinica_id = clinica and r.paciente_id = paciente.id;
    end if;
    return 'true'::jsonb;
end
$$;

create function public.kinesys_agendamento_assistido_admin(p_operacao text, p_valor text default null)
returns jsonb language sql security invoker set search_path = '' as $$
    select kinesys_agenda_privada.administrar(p_operacao, p_valor)
$$;

-- A consulta pública via Edge devolve apenas um booleano para CPF e telefone.
-- Nenhum nome, justificativa ou informação de presença é retornado.
create function kinesys_agenda_privada.exige_secretaria(p_clinica_slug text, p_cpf text, p_telefone text)
returns boolean language sql stable security definer set search_path = '' as $$
    select length(p_cpf) = 11 and length(public.kinesys_telefone_online(p_telefone)) between 10 and 11 and exists (
        select 1
          from public.clinicas c
          join public.configuracoes_agendamento_online cfg on cfg.clinica_id = c.id and cfg.ativo is true
          join public.pacientes p on p.clinica_id = c.id
          join kinesys_agenda_privada.agendamento_assistido r on r.clinica_id = c.id and r.paciente_id = p.id
         where c.slug = lower(btrim(p_clinica_slug)) and c.ativa is true
           and regexp_replace(coalesce(p.cpf, ''), '\D', '', 'g') = p_cpf
           and length(regexp_replace(coalesce(p.cpf, ''), '\D', '', 'g')) = 11
           and (
               public.kinesys_telefone_online(p.telefone) = public.kinesys_telefone_online(p_telefone)
               or public.kinesys_telefone_online(to_jsonb(p)->>'responsavel_telefone') = public.kinesys_telefone_online(p_telefone)
               or exists (
                   select 1 from jsonb_array_elements_text(
                       case when jsonb_typeof(to_jsonb(p)->'telefones_adicionais') = 'array'
                            then to_jsonb(p)->'telefones_adicionais' else '[]'::jsonb end
                   ) t(valor)
                   where public.kinesys_telefone_online(t.valor) = public.kinesys_telefone_online(p_telefone)
               )
           )
    )
$$;

create function public.kinesys_online_exige_secretaria(p_clinica_slug text, p_cpf text, p_telefone text)
returns boolean language sql stable security invoker set search_path = '' as $$
    select kinesys_agenda_privada.exige_secretaria(p_clinica_slug, p_cpf, p_telefone)
$$;

-- Aplica no ponto transacional onde a reserva automática realmente ocuparia o horário.
create function kinesys_agenda_privada.validar_reserva()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
    if new.origem is distinct from 'online' or new.paciente_id is null or new.clinica_id is null then
        return new;
    end if;
    perform pg_advisory_xact_lock(kinesys_agenda_privada.chave_paciente(new.clinica_id, new.paciente_id));
    if exists (
        select 1 from kinesys_agenda_privada.agendamento_assistido r
         where r.paciente_id = new.paciente_id and r.clinica_id = new.clinica_id
    ) then
        raise exception using errcode = 'P0013', message = 'AGENDAMENTO_VIA_SECRETARIA';
    end if;
    return new;
end
$$;

create trigger zz_kinesys_validar_agendamento_assistido
before insert on public.agendamentos
for each row execute function kinesys_agenda_privada.validar_reserva();

revoke all on all functions in schema kinesys_agenda_privada from public, anon, authenticated, service_role;
revoke all on function public.kinesys_agendamento_assistido_admin(text,text) from public, anon, authenticated, service_role;
revoke all on function public.kinesys_online_exige_secretaria(text,text,text) from public, anon, authenticated, service_role;
grant execute on function kinesys_agenda_privada.administrar(text,text), public.kinesys_agendamento_assistido_admin(text,text) to authenticated;
grant execute on function kinesys_agenda_privada.exige_secretaria(text,text,text), public.kinesys_online_exige_secretaria(text,text,text) to service_role;

commit;
