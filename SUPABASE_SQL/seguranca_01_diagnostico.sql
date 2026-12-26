-- Diagnóstico de segurança. SOMENTE LEITURA: não altera nada e não mostra dado de paciente.
-- Devolve nomes de tabelas, regras e funções. Rodar inteiro no SQL Editor.
with tabelas as (
  select c.oid, n.nspname as esquema, c.relname as nome, c.relkind, c.relrowsecurity as rls, c.reloptions
  from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relkind in ('r','p','v','m')
), achados as (
  select 1 as ordem, 'GRAVE' as nivel, 'Tabela sem isolamento por clínica (RLS desligado) e acessível pela API' as item, nome as onde
  from tabelas where relkind in ('r','p') and not rls
    and (has_table_privilege('anon', oid, 'select,insert,update,delete') or has_table_privilege('authenticated', oid, 'select,insert,update,delete'))
  union all
  select 2, 'GRAVE', 'Tabela liberada para quem não fez login',
    nome || ' (' || concat_ws(', ',
      case when has_table_privilege('anon', oid, 'select') then 'ler' end,
      case when has_table_privilege('anon', oid, 'insert') then 'incluir' end,
      case when has_table_privilege('anon', oid, 'update') then 'alterar' end,
      case when has_table_privilege('anon', oid, 'delete') then 'excluir' end) || ')'
  from tabelas where has_table_privilege('anon', oid, 'select,insert,update,delete')
  union all
  select 3, 'GRAVE', 'Regra que vale para qualquer pessoa, sem conferir clínica',
    p.schemaname || '.' || p.tablename || ' → ' || p.policyname || ' (' || p.cmd || ', ' || array_to_string(p.roles, ',') || ')'
  from pg_policies p
  where p.schemaname in ('public','storage') and p.permissive = 'PERMISSIVE'
    and (btrim(coalesce(p.qual, ''), '() ') = 'true' or btrim(coalesce(p.with_check, ''), '() ') = 'true')
  union all
  select 4, 'CONFERIR', 'Visão que pode ignorar o isolamento (sem security_invoker)', nome
  from tabelas where relkind = 'v'
    and not coalesce(reloptions::text ~* 'security_invoker=(true|on|1)', false)
    and (has_table_privilege('anon', oid, 'select') or has_table_privilege('authenticated', oid, 'select'))
  union all
  select 5, 'CONFERIR', 'Função com poder de administrador que qualquer visitante pode chamar',
    f.proname || '(' || pg_get_function_identity_arguments(f.oid) || ')'
  from pg_proc f join pg_namespace n on n.oid = f.pronamespace
  where n.nspname = 'public' and f.prosecdef and f.prorettype <> 'trigger'::regtype
    and has_function_privilege('anon', f.oid, 'execute')
  union all
  select 6, 'CONFERIR', 'Função com poder de administrador sem search_path fixo', f.proname
  from pg_proc f join pg_namespace n on n.oid = f.pronamespace
  where n.nspname = 'public' and f.prosecdef
    and not exists (select 1 from unnest(coalesce(f.proconfig, '{}')) c where c like 'search_path=%')
  union all
  select 7, 'CONFERIR', 'Coluna com nome de senha ou token', table_name || '.' || column_name
  from information_schema.columns
  where table_schema = 'public' and column_name ~* '(senha|password|token|secret)'
  union all
  select 8, 'INFO', 'Filtro de requisições já configurado',
    (select string_agg(c, '; ') from pg_roles r, unnest(r.rolconfig) c where r.rolname = 'authenticator' and c like 'pgrst.db_pre_request=%')
  union all
  select 9, 'INFO', 'Tabelas com RLS ligado / total',
    count(*) filter (where rls) || ' de ' || count(*) from tabelas where relkind in ('r','p')
)
select nivel, item, onde from achados where onde is not null order by ordem, onde;
