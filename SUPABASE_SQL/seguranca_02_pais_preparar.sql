-- Acesso por país, passo 1 de 2: PREPARAR. Não bloqueia ninguém.
-- Cria a consulta que mostra qual país o servidor enxerga e o filtro, ainda desligado.
begin;

create or replace function public.kinesys_pais_da_conexao() returns text
language sql stable security invoker set search_path = pg_catalog as $$
  select upper(nullif(btrim(coalesce(nullif(current_setting('request.headers', true), '')::json ->> 'cf-ipcountry', '')), ''))
$$;
revoke all on function public.kinesys_pais_da_conexao() from public;
grant execute on function public.kinesys_pais_da_conexao() to anon, authenticated, service_role;

create or replace function public.kinesys_filtro_pais() returns void
language plpgsql stable security invoker set search_path = pg_catalog as $$
declare
  permitidos constant text[] := array['BR'];
  pais text;
begin
  -- Rotinas do próprio servidor (portal, equipe) não saem de um computador no Brasil.
  if current_user not in ('anon', 'authenticated') then return; end if;
  pais := public.kinesys_pais_da_conexao();
  -- Sem a informação de país não há como decidir; não derruba a clínica.
  if pais is null or pais = any (permitidos) then return; end if;
  raise sqlstate 'PGRST' using
    message = '{"code":"KS_PAIS","message":"Acesso permitido somente no Brasil."}',
    detail = '{"status":403,"headers":{}}';
end $$;
revoke all on function public.kinesys_filtro_pais() from public;
grant execute on function public.kinesys_filtro_pais() to anon, authenticated, service_role;

commit;
notify pgrst, 'reload schema';
