begin;

alter table public.exercicios_programas add column profissional_responsavel_id text;
alter table public.exercicios_mensagens add column autor_nome text;
alter table public.exercicios_execucoes add column registrada_em timestamptz;
alter table public.exercicios_execucoes alter column registrada_em set default now();
alter table public.notificacoes_internas add column exercicio_programa_id uuid, add column exercicio_paciente_id text;

create function public.kinesys_exercicios_carimbar_autoria()
returns trigger language plpgsql security definer set search_path='' as $$
declare p jsonb;
begin
  if tg_op = 'UPDATE' then
    if tg_table_name = 'exercicios_programas' then
      new.profissional_responsavel_id := old.profissional_responsavel_id;
      new.criado_por := old.criado_por;
    else
      new.autor_nome := old.autor_nome;
      new.criado_por := old.criado_por;
      new.autor := old.autor;
      new.programa_id := old.programa_id;
      new.texto := old.texto;
      new.criado_em := old.criado_em;
    end if;
  elsif tg_table_name = 'exercicios_programas' then
    p := public.kinesys_perfil_sessao();
    new.profissional_responsavel_id := nullif(p->>'id','');
    new.criado_por := auth.uid();
  else
    new.autor_nome := null;
    if new.autor = 'equipe' and auth.uid() is not null then
      p := public.kinesys_perfil_sessao();
      new.autor_nome := left(nullif(btrim(p->>'nome'),''),120);
      new.criado_por := auth.uid();
    end if;
  end if;
  return new;
end
$$;
revoke all on function public.kinesys_exercicios_carimbar_autoria() from public, anon, authenticated;
create trigger exercicios_carimbar_responsavel before insert or update on public.exercicios_programas
  for each row execute function public.kinesys_exercicios_carimbar_autoria();
create trigger exercicios_carimbar_resposta before insert or update on public.exercicios_mensagens
  for each row execute function public.kinesys_exercicios_carimbar_autoria();

create function public.kinesys_exercicios_avisar_conclusao()
returns trigger language plpgsql security definer set search_path='' as $$
declare programa public.exercicios_programas%rowtype; destinatario public.equipe%rowtype; paciente_nome text;
begin
  select p.* into programa from public.exercicios_programas p
    join public.exercicios_programa_itens i on i.programa_id=p.id where i.id=new.item_id;
  if programa.id is null or new.sessao > programa.vezes_dia or exists (
    select 1 from public.exercicios_programa_itens i where i.programa_id=programa.id
      and not exists (
        select 1 from public.exercicios_execucoes e where e.item_id=i.id and e.dia=new.dia and e.sessao=new.sessao
      )
  ) then return new; end if;
  select e.* into destinatario from public.equipe e
    where e.clinica_id=programa.clinica_id and e.ativo
      and (e.id=programa.profissional_responsavel_id or (
        programa.profissional_responsavel_id is null and e.auth_user_id=programa.criado_por
        and (select count(*) from public.equipe x where x.clinica_id=e.clinica_id and x.auth_user_id=e.auth_user_id)=1
      ));
  if destinatario.id is null then return new; end if;
  select p.nome into paciente_nome from public.pacientes p where p.id=programa.paciente_id and p.clinica_id=programa.clinica_id;
  if paciente_nome is null then return new; end if;
  insert into public.notificacoes_internas (clinica_id,destinatario_profissional_id,destinatario_email,tipo,titulo,mensagem,
      origem_chave,exercicio_programa_id,exercicio_paciente_id)
    values (programa.clinica_id,destinatario.id,null,'exercicio_concluido','Sessão de exercícios concluída',
      paciente_nome || ' concluiu uma sessão de ' || programa.titulo || '.',
      'exercicio_concluido:' || programa.id || ':' || new.dia || ':' || new.sessao,
      programa.id,programa.paciente_id)
    on conflict (origem_chave) do nothing;
  return new;
end
$$;
revoke all on function public.kinesys_exercicios_avisar_conclusao() from public, anon, authenticated;
create trigger exercicios_avisar_conclusao after insert on public.exercicios_execucoes
  for each row execute function public.kinesys_exercicios_avisar_conclusao();



create or replace function public.kinesys_exercicios_conversa(p_token text)
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare v_prog uuid; v jsonb;
begin
  if p_token is null or p_token !~ '^[a-f0-9]{20,64}$' then return null; end if;
  select id into v_prog from public.exercicios_programas
   where token = p_token and ativo and (valido_ate is null or valido_ate >= (now() at time zone 'America/Sao_Paulo')::date);
  if v_prog is null then return null; end if;
  select coalesce(jsonb_agg(x.j order by x.em), '[]'::jsonb) into v from (
    select em, j from (
      select m.criado_em em, jsonb_strip_nulls(jsonb_build_object('a', m.autor, 't', m.texto, 'em', m.criado_em, 'nome', case when m.autor = 'equipe' then m.autor_nome end)) j
        from public.exercicios_mensagens m where m.programa_id = v_prog
      union all
      select r.criado_em, jsonb_strip_nulls(jsonb_build_object('a', 'paciente', 't', r.texto, 'em', r.criado_em, 'eva', r.eva_media, 's', true))
        from public.exercicios_retornos r where r.programa_id = v_prog and char_length(trim(r.texto)) > 0
    ) u order by em desc limit 40) x;
  return v;
end $$;

create or replace function public.kinesys_exercicios_sessao(p_token text, p_sessao int, p_registros jsonb default '[]', p_texto text default null)
returns boolean language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare
  v_hoje date := (now() at time zone 'America/Sao_Paulo')::date;
  v_prog uuid; r jsonb; v_dia date; v_eva int; v_hora timestamptz; v_evas numeric[] := '{}';
begin
  if p_token is null or p_token !~ '^[a-f0-9]{20,64}$' then return false; end if;
  select id into v_prog from public.exercicios_programas
   where token = p_token and ativo and (valido_ate is null or valido_ate >= v_hoje - 2);
  if v_prog is null then return false; end if;
  perform pg_advisory_xact_lock(hashtextextended(v_prog::text, 0));
  if p_sessao is null or p_sessao < 1 or p_sessao > 4 then p_sessao := 1; end if;
  if jsonb_typeof(p_registros) <> 'array' then p_registros := '[]'; end if;

  for r in select value from jsonb_array_elements(p_registros) limit 60 loop
    begin
      v_dia := coalesce((r->>'d')::date, v_hoje);
      if v_dia > v_hoje or v_dia < v_hoje - 2 then v_dia := v_hoje; end if;
      v_eva := case when (r->>'e') ~ '^\d{1,2}$' and (r->>'e')::int between 0 and 10 then (r->>'e')::int end;
      v_hora := null;
      if (r->>'t') ~ '^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?Z$' then
        begin
          v_hora := (r->>'t')::timestamptz;
        exception when datetime_field_overflow or invalid_datetime_format then
          v_hora := null;
        end;
        if v_hora > now() or (v_hora at time zone 'America/Sao_Paulo')::date <> v_dia then v_hora := null; end if;
      end if;
      insert into public.exercicios_execucoes (item_id, dia, sessao, eva, registrada_em)
        select i.id, v_dia, p_sessao, v_eva, coalesce(v_hora,now()) from public.exercicios_programa_itens i
         where i.programa_id = v_prog and i.id::text = r->>'i'
      on conflict (item_id, dia, sessao) do update set eva = excluded.eva;
      if v_eva is not null then v_evas := v_evas || v_eva::numeric; end if;
    exception when others then null;  -- registro malformado: ignora só ele
    end;
  end loop;

  if p_texto is not null and char_length(trim(p_texto)) > 0
     and (select count(*) from public.exercicios_retornos where programa_id = v_prog and dia = v_hoje) < 10 then
    if cardinality(v_evas) = 0 then
      select coalesce(array_agg(e.eva::numeric), '{}'::numeric[]) into v_evas
      from public.exercicios_execucoes e
      join public.exercicios_programa_itens i on i.id=e.item_id
      where i.programa_id=v_prog and e.dia=v_hoje and e.sessao=p_sessao and e.eva is not null;
    end if;
    insert into public.exercicios_retornos (programa_id, dia, texto, eva_media)
    values (v_prog, v_hoje, left(trim(p_texto), 2000),
            case when cardinality(v_evas) > 0 then round((select avg(x) from unnest(v_evas) x), 1) end);
  end if;

  -- limpeza automática: mantém o banco pequeno
  delete from public.exercicios_execucoes e using public.exercicios_programa_itens i
   where i.id = e.item_id and i.programa_id = v_prog and e.dia < v_hoje - 180;
  delete from public.exercicios_retornos where programa_id = v_prog and criado_em < now() - interval '365 days';
  return true;
end $$;

commit;
