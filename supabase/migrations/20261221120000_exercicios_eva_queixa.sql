-- Exercícios em casa: dor da queixa no dia a dia (EVA 0–10), perguntada ao paciente
-- no fim da sessão. Separada da dor durante os exercícios para o fisioterapeuta
-- comparar as duas no gráfico. Só cria objetos novos; nada existente é alterado.
begin;

create table if not exists public.exercicios_eva_queixa (
  programa_id uuid not null references public.exercicios_programas(id) on delete cascade,
  dia         date not null,
  eva         smallint not null check (eva between 0 and 10),
  criado_em   timestamptz not null default now(),
  primary key (programa_id, dia)
);

alter table public.exercicios_eva_queixa enable row level security;
revoke all on public.exercicios_eva_queixa from anon, public;
grant select on public.exercicios_eva_queixa to authenticated;

drop policy if exists ex_evaq_sel on public.exercicios_eva_queixa;
create policy ex_evaq_sel on public.exercicios_eva_queixa for select to authenticated
  using (exists (select 1 from public.exercicios_programas p where p.id = programa_id
                 and p.clinica_id = (select public.kinesys_current_clinica_id())) and (select public.kinesys_exercicios_pode()));

-- Chamada pela página do paciente (sem login), validada pelo token do programa.
create or replace function public.kinesys_exercicios_eva_queixa(p_token text, p_eva int, p_dia date default null)
returns boolean language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare
  v_hoje date := (now() at time zone 'America/Sao_Paulo')::date;
  v_prog uuid; v_dia date := coalesce(p_dia, v_hoje);
begin
  if p_token is null or p_token !~ '^[a-f0-9]{20,64}$' then return false; end if;
  if p_eva is null or p_eva < 0 or p_eva > 10 then return false; end if;
  if v_dia > v_hoje or v_dia < v_hoje - 2 then v_dia := v_hoje; end if;
  select id into v_prog from public.exercicios_programas
   where token = p_token and ativo and (valido_ate is null or valido_ate >= v_hoje - 2);
  if v_prog is null then return false; end if;
  insert into public.exercicios_eva_queixa (programa_id, dia, eva) values (v_prog, v_dia, p_eva)
  on conflict (programa_id, dia) do update set eva = excluded.eva, criado_em = now();
  delete from public.exercicios_eva_queixa where programa_id = v_prog and dia < v_hoje - 365;
  return true;
end $$;

revoke all on function public.kinesys_exercicios_eva_queixa(text, int, date) from public;
grant execute on function public.kinesys_exercicios_eva_queixa(text, int, date) to anon, authenticated;

commit;
