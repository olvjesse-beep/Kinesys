-- KineSys · exercícios · conversa entre fisioterapeuta e paciente
-- SÓ CRIA objetos novos (prefixo exercicios_ / kinesys_exercicios_). Não altera nada existente.
-- O paciente (sem login) só alcança a conversa do PRÓPRIO programa, pelo token do link,
-- e somente por duas funções; a tabela continua fechada para anon.
begin;

create table public.exercicios_mensagens (
  id          uuid primary key default gen_random_uuid(),
  programa_id uuid not null references public.exercicios_programas(id) on delete cascade,
  autor       text not null check (autor in ('paciente', 'equipe')),
  texto       text not null check (char_length(texto) between 1 and 1000),
  lido        boolean not null default false,
  criado_por  uuid default auth.uid(),
  criado_em   timestamptz not null default now()
);
create index exercicios_mensagens_prog_idx on public.exercicios_mensagens (programa_id, criado_em desc);

alter table public.exercicios_mensagens enable row level security;
revoke all on public.exercicios_mensagens from anon, public;
grant select, insert, update on public.exercicios_mensagens to authenticated;

-- Equipe: lê e marca como lidas as mensagens dos programas da própria clínica; escreve só como 'equipe'
create policy ex_msg_sel on public.exercicios_mensagens for select to authenticated
  using (exists (select 1 from public.exercicios_programas p where p.id = programa_id
                 and p.clinica_id = (select public.kinesys_current_clinica_id())) and (select public.kinesys_exercicios_pode()));
create policy ex_msg_ins on public.exercicios_mensagens for insert to authenticated
  with check (autor = 'equipe' and exists (select 1 from public.exercicios_programas p where p.id = programa_id
                 and p.clinica_id = (select public.kinesys_current_clinica_id())) and (select public.kinesys_exercicios_pode()));
create policy ex_msg_upd on public.exercicios_mensagens for update to authenticated
  using (exists (select 1 from public.exercicios_programas p where p.id = programa_id
                 and p.clinica_id = (select public.kinesys_current_clinica_id())) and (select public.kinesys_exercicios_pode()))
  with check (exists (select 1 from public.exercicios_programas p where p.id = programa_id
                 and p.clinica_id = (select public.kinesys_current_clinica_id())) and (select public.kinesys_exercicios_pode()));

-- Paciente (link): últimas 40 mensagens do próprio programa, incluindo os retornos de fim de sessão.
-- Devolve só autor, texto, data e EVA do retorno. Nenhum id, nome de profissional ou dado da clínica.
create function public.kinesys_exercicios_conversa(p_token text)
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare v_prog uuid; v jsonb;
begin
  if p_token is null or p_token !~ '^[a-f0-9]{20,64}$' then return null; end if;
  select id into v_prog from public.exercicios_programas
   where token = p_token and ativo and (valido_ate is null or valido_ate >= (now() at time zone 'America/Sao_Paulo')::date);
  if v_prog is null then return null; end if;
  select coalesce(jsonb_agg(x.j order by x.em), '[]'::jsonb) into v from (
    select em, j from (
      select m.criado_em em, jsonb_build_object('a', m.autor, 't', m.texto, 'em', m.criado_em) j
        from public.exercicios_mensagens m where m.programa_id = v_prog
      union all
      select r.criado_em, jsonb_strip_nulls(jsonb_build_object('a', 'paciente', 't', r.texto, 'em', r.criado_em, 'eva', r.eva_media, 's', true))
        from public.exercicios_retornos r where r.programa_id = v_prog and char_length(trim(r.texto)) > 0
    ) u order by em desc limit 40) x;
  return v;
end $$;

-- Paciente (link): envia uma mensagem. Máximo de 20 por dia por programa; texto até 1000 caracteres.
create function public.kinesys_exercicios_mensagem(p_token text, p_texto text)
returns boolean language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare v_prog uuid; v_txt text := left(trim(coalesce(p_texto, '')), 1000);
begin
  if p_token is null or p_token !~ '^[a-f0-9]{20,64}$' or char_length(v_txt) = 0 then return false; end if;
  select id into v_prog from public.exercicios_programas
   where token = p_token and ativo and (valido_ate is null or valido_ate >= (now() at time zone 'America/Sao_Paulo')::date);
  if v_prog is null then return false; end if;
  if (select count(*) from public.exercicios_mensagens
       where programa_id = v_prog and autor = 'paciente' and criado_em > now() - interval '1 day') >= 20 then return false; end if;
  insert into public.exercicios_mensagens (programa_id, autor, texto, criado_por) values (v_prog, 'paciente', v_txt, null);
  delete from public.exercicios_mensagens where programa_id = v_prog and criado_em < now() - interval '365 days';
  return true;
end $$;

revoke all on function public.kinesys_exercicios_conversa(text), public.kinesys_exercicios_mensagem(text, text) from public, anon;
grant execute on function public.kinesys_exercicios_conversa(text), public.kinesys_exercicios_mensagem(text, text) to anon, authenticated;

commit;
