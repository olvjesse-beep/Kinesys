-- Desliga o acesso por país imediatamente. Não apaga dados.
do $$
begin
  if exists (select 1 from pg_roles r, unnest(r.rolconfig) c
             where r.rolname = 'authenticator' and c = 'pgrst.db_pre_request=public.kinesys_filtro_pais') then
    execute 'alter role authenticator reset pgrst.db_pre_request';
  end if;
end $$;
notify pgrst, 'reload config';
