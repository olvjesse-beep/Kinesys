-- Acesso por país, passo 2 de 2: LIGAR.
-- Rodar somente depois de conferir, com o sistema aberto na clínica, que o país lido é BR.
do $$
begin
  if to_regprocedure('public.kinesys_filtro_pais()') is null then
    raise exception 'Rode antes o arquivo seguranca_02_pais_preparar.sql.';
  end if;
  if exists (select 1 from pg_roles r, unnest(r.rolconfig) c
             where r.rolname = 'authenticator' and c like 'pgrst.db_pre_request=%'
               and c <> 'pgrst.db_pre_request=public.kinesys_filtro_pais') then
    raise exception 'Já existe outro filtro configurado. Nada foi alterado.';
  end if;
  execute 'alter role authenticator set pgrst.db_pre_request = ''public.kinesys_filtro_pais''';
end $$;
notify pgrst, 'reload config';
