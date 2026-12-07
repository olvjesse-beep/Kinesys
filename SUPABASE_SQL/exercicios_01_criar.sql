-- KineSys · módulo de exercícios
-- SÓ CRIA objetos novos (prefixo exercicios_ / kinesys_exercicios_). Não altera nada existente.
-- Roda numa transação: se qualquer linha falhar, nada é aplicado.
begin;

-- ---------- Permissão própria do módulo (não mexe em kinesys_pode_operar) ----------
create function public.kinesys_exercicios_pode()
returns boolean language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce(public.kinesys_perfil_sessao()->>'tipo' in ('MASTER','MASTER_FEM','FISIOTERAPEUTA'), false)
$$;

-- ---------- Tabelas ----------
create table public.exercicios_biblioteca (
  id          uuid primary key default gen_random_uuid(),
  clinica_id  uuid not null references public.clinicas(id) on delete restrict,
  nome        text not null check (char_length(nome) between 2 and 160),
  regiao      text not null default 'Geral' check (char_length(regiao) <= 40),
  categoria   text not null default 'Fortalecimento' check (char_length(categoria) <= 40),
  descricao   text not null default '' check (char_length(descricao) <= 2000),
  video_url   text check (video_url is null or video_url ~ '^https://'),
  ativo       boolean not null default true,
  criado_em   timestamptz not null default now()
);
create index exercicios_biblioteca_clinica_idx on public.exercicios_biblioteca (clinica_id) where ativo;

create table public.exercicios_programas (
  id            uuid primary key default gen_random_uuid(),
  clinica_id    uuid not null references public.clinicas(id) on delete restrict,
  paciente_id   text not null references public.pacientes(id) on delete cascade,
  token         text not null unique default replace(gen_random_uuid()::text, '-', ''),
  titulo        text not null default 'Seus exercícios' check (char_length(titulo) <= 120),
  orientacoes   text not null default '' check (char_length(orientacoes) <= 2000),
  valido_ate    date,
  dias_semana   smallint[] not null default '{0,1,2,3,4,5,6}',
  vezes_dia     smallint not null default 1 check (vezes_dia between 1 and 4),
  ativo         boolean not null default true,
  criado_por    uuid default auth.uid(),
  criado_em     timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
create index exercicios_programas_paciente_idx on public.exercicios_programas (paciente_id, criado_em desc);

create table public.exercicios_programa_itens (
  id           uuid primary key default gen_random_uuid(),
  programa_id  uuid not null references public.exercicios_programas(id) on delete cascade,
  exercicio_id uuid not null references public.exercicios_biblioteca(id) on delete restrict,
  ordem        smallint not null default 0,
  series       smallint check (series between 1 and 20),
  repeticoes   text not null default '' check (char_length(repeticoes) <= 40),
  carga        text not null default '' check (char_length(carga) <= 40),
  descanso_seg smallint check (descanso_seg between 0 and 600),
  frequencia   text not null default '' check (char_length(frequencia) <= 40),
  observacao   text not null default '' check (char_length(observacao) <= 500)
);
create index exercicios_programa_itens_prog_idx on public.exercicios_programa_itens (programa_id, ordem);

-- Uma linha por exercício/dia/sessão (reenvio não duplica). Linhas com mais de 180 dias são apagadas sozinhas.
create table public.exercicios_execucoes (
  item_id uuid not null references public.exercicios_programa_itens(id) on delete cascade,
  dia     date not null,
  sessao  smallint not null check (sessao between 1 and 4),
  eva     smallint check (eva between 0 and 10),
  primary key (item_id, dia, sessao)
);

create table public.exercicios_retornos (
  id          uuid primary key default gen_random_uuid(),
  programa_id uuid not null references public.exercicios_programas(id) on delete cascade,
  dia         date not null,
  texto       text not null default '' check (char_length(texto) <= 2000),
  eva_media   numeric(3,1),
  lido        boolean not null default false,
  criado_em   timestamptz not null default now()
);
create index exercicios_retornos_prog_idx on public.exercicios_retornos (programa_id, criado_em desc);

-- Carimbo da clínica: reaproveita a função que o sistema já usa (só é chamada, não alterada)
create trigger exercicios_biblioteca_stamp before insert or update on public.exercicios_biblioteca
  for each row execute function public.kinesys_stamp_clinica_id();
create trigger exercicios_programas_stamp before insert or update on public.exercicios_programas
  for each row execute function public.kinesys_stamp_clinica_id();

-- ---------- Segurança (RLS) ----------
alter table public.exercicios_biblioteca     enable row level security;
alter table public.exercicios_programas      enable row level security;
alter table public.exercicios_programa_itens enable row level security;
alter table public.exercicios_execucoes      enable row level security;
alter table public.exercicios_retornos       enable row level security;

revoke all on public.exercicios_biblioteca, public.exercicios_programas, public.exercicios_programa_itens,
              public.exercicios_execucoes, public.exercicios_retornos from anon, public;
grant select, insert, update on public.exercicios_biblioteca to authenticated;
grant select, insert, update, delete on public.exercicios_programas, public.exercicios_programa_itens to authenticated;
grant select on public.exercicios_execucoes to authenticated;
grant select, update on public.exercicios_retornos to authenticated;

create policy ex_bib_sel on public.exercicios_biblioteca for select to authenticated
  using (clinica_id = (select public.kinesys_current_clinica_id()) and (select public.kinesys_exercicios_pode()));
create policy ex_bib_ins on public.exercicios_biblioteca for insert to authenticated
  with check (clinica_id = (select public.kinesys_current_clinica_id()) and (select public.kinesys_exercicios_pode()));
create policy ex_bib_upd on public.exercicios_biblioteca for update to authenticated
  using (clinica_id = (select public.kinesys_current_clinica_id()) and (select public.kinesys_exercicios_pode()))
  with check (clinica_id = (select public.kinesys_current_clinica_id()) and (select public.kinesys_exercicios_pode()));

create policy ex_prog_all on public.exercicios_programas for all to authenticated
  using (clinica_id = (select public.kinesys_current_clinica_id()) and (select public.kinesys_exercicios_pode()))
  with check (clinica_id = (select public.kinesys_current_clinica_id()) and (select public.kinesys_exercicios_pode()));

create policy ex_itens_all on public.exercicios_programa_itens for all to authenticated
  using (exists (select 1 from public.exercicios_programas p where p.id = programa_id
                 and p.clinica_id = (select public.kinesys_current_clinica_id())) and (select public.kinesys_exercicios_pode()))
  with check (exists (select 1 from public.exercicios_programas p where p.id = programa_id
                 and p.clinica_id = (select public.kinesys_current_clinica_id())) and (select public.kinesys_exercicios_pode()));

create policy ex_exec_sel on public.exercicios_execucoes for select to authenticated
  using (exists (select 1 from public.exercicios_programa_itens i join public.exercicios_programas p on p.id = i.programa_id
                 where i.id = item_id and p.clinica_id = (select public.kinesys_current_clinica_id())) and (select public.kinesys_exercicios_pode()));

create policy ex_ret_sel on public.exercicios_retornos for select to authenticated
  using (exists (select 1 from public.exercicios_programas p where p.id = programa_id
                 and p.clinica_id = (select public.kinesys_current_clinica_id())) and (select public.kinesys_exercicios_pode()));
create policy ex_ret_upd on public.exercicios_retornos for update to authenticated
  using (exists (select 1 from public.exercicios_programas p where p.id = programa_id
                 and p.clinica_id = (select public.kinesys_current_clinica_id())) and (select public.kinesys_exercicios_pode()));

-- ---------- Funções usadas pelas telas ----------
-- Tela do fisioterapeuta: devolve a clínica da sessão, se o papel puder prescrever
create function public.kinesys_exercicios_clinica()
returns uuid language sql stable security definer set search_path = public, pg_temp as $$
  select case when public.kinesys_exercicios_pode() then public.kinesys_current_clinica_id() end
$$;

-- Tela do paciente (sem login): programa pelo token. Se a versão no celular é a atual, não reenvia os itens.
create function public.kinesys_exercicios_publico(p_token text, p_versao text default null)
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  v_hoje date := (now() at time zone 'America/Sao_Paulo')::date;
  p public.exercicios_programas;
  v_itens jsonb; v_ver text; v_s jsonb;
begin
  if p_token is null or p_token !~ '^[a-f0-9]{20,64}$' then return null; end if;
  select * into p from public.exercicios_programas
   where token = p_token and ativo and (valido_ate is null or valido_ate >= v_hoje);
  if not found then return null; end if;

  select coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
           'id', i.id, 'n', b.nome, 'r', b.regiao, 'd', nullif(b.descricao, ''), 'u', b.video_url,
           'se', i.series, 're', nullif(i.repeticoes, ''), 'ca', nullif(i.carga, ''), 'de', i.descanso_seg,
           'ob', nullif(i.observacao, ''))) order by i.ordem), '[]'::jsonb)
    into v_itens
    from public.exercicios_programa_itens i join public.exercicios_biblioteca b on b.id = i.exercicio_id
   where i.programa_id = p.id;

  v_ver := left(md5(v_itens::text || p.titulo || p.orientacoes || coalesce(p.valido_ate::text, '')
                    || p.dias_semana::text || p.vezes_dia::text), 12);

  select coalesce(jsonb_object_agg(x.item_id, x.ses), '{}'::jsonb) into v_s
    from (select e.item_id, jsonb_agg(e.sessao order by e.sessao) ses
            from public.exercicios_execucoes e join public.exercicios_programa_itens i on i.id = e.item_id
           where i.programa_id = p.id and e.dia = v_hoje group by e.item_id) x;

  if p_versao is not null and p_versao = v_ver then
    return jsonb_build_object('v', v_ver, 'hoje', v_hoje, 's', v_s);
  end if;

  return jsonb_build_object(
    'v', v_ver, 'hoje', v_hoje, 's', v_s, 'itens', v_itens,
    'titulo', p.titulo, 'orientacoes', p.orientacoes, 'valido_ate', p.valido_ate,
    'dias_semana', to_jsonb(p.dias_semana), 'vezes_dia', p.vezes_dia,
    'clinica', (select c.nome from public.clinicas c where c.id = p.clinica_id),
    'paciente', (select split_part(trim(pa.nome), ' ', 1) from public.pacientes pa where pa.id = p.paciente_id));
end $$;

-- Tela do paciente: registra a sessão feita (e o retorno escrito, se houver). Idempotente.
create function public.kinesys_exercicios_sessao(p_token text, p_sessao int, p_registros jsonb default '[]', p_texto text default null)
returns boolean language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare
  v_hoje date := (now() at time zone 'America/Sao_Paulo')::date;
  v_prog uuid; r jsonb; v_dia date; v_eva int; v_evas numeric[] := '{}';
begin
  if p_token is null or p_token !~ '^[a-f0-9]{20,64}$' then return false; end if;
  select id into v_prog from public.exercicios_programas
   where token = p_token and ativo and (valido_ate is null or valido_ate >= v_hoje - 2);
  if v_prog is null then return false; end if;
  if p_sessao is null or p_sessao < 1 or p_sessao > 4 then p_sessao := 1; end if;
  if jsonb_typeof(p_registros) <> 'array' then p_registros := '[]'; end if;

  for r in select value from jsonb_array_elements(p_registros) limit 60 loop
    begin
      v_dia := coalesce((r->>'d')::date, v_hoje);
      if v_dia > v_hoje or v_dia < v_hoje - 2 then v_dia := v_hoje; end if;
      v_eva := case when (r->>'e') ~ '^\d{1,2}$' and (r->>'e')::int between 0 and 10 then (r->>'e')::int end;
      insert into public.exercicios_execucoes (item_id, dia, sessao, eva)
        select i.id, v_dia, p_sessao, v_eva from public.exercicios_programa_itens i
         where i.programa_id = v_prog and i.id::text = r->>'i'
      on conflict (item_id, dia, sessao) do update set eva = excluded.eva;
      if v_eva is not null then v_evas := v_evas || v_eva::numeric; end if;
    exception when others then null;  -- registro malformado: ignora só ele
    end;
  end loop;

  if p_texto is not null and char_length(trim(p_texto)) > 0
     and (select count(*) from public.exercicios_retornos where programa_id = v_prog and dia = v_hoje) < 10 then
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

revoke all on function public.kinesys_exercicios_pode(), public.kinesys_exercicios_clinica(),
  public.kinesys_exercicios_publico(text, text), public.kinesys_exercicios_sessao(text, int, jsonb, text) from public, anon;
grant execute on function public.kinesys_exercicios_pode(), public.kinesys_exercicios_clinica() to authenticated;
grant execute on function public.kinesys_exercicios_publico(text, text), public.kinesys_exercicios_sessao(text, int, jsonb, text) to anon, authenticated;

commit;
