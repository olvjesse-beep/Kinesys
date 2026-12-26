const {PGlite}=await import(process.env.PGLITE_MODULE || '@electric-sql/pglite');
import fs from 'node:fs';
import assert from 'node:assert/strict';
const db=new PGlite();
const sql=n=>fs.readFileSync(new URL(`../SUPABASE_SQL/${n}.sql`,import.meta.url),'utf8');
try{
 await db.exec(`create role anon; create role authenticated; create role service_role bypassrls; create role authenticator noinherit;
  create schema storage;
  create table aberta(id int); grant select on aberta to anon;
  create table isolada(id int); alter table isolada enable row level security; grant select on isolada to authenticated;
  create table frouxa(id int, senha text); alter table frouxa enable row level security; create policy todos on frouxa for select to authenticated using (true);
  create view visao as select * from isolada; grant select on visao to authenticated;
  create function publica() returns int language sql security definer as 'select 1';
  create function restrita() returns int language sql security definer set search_path=pg_catalog as 'select 1'; revoke all on function restrita() from public;`);
 const antes=(await db.query("select count(*) n from pg_class")).rows[0].n;
 const achados=(await db.query(sql('seguranca_01_diagnostico'))).rows;
 const tem=(trecho,onde)=>achados.some(a=>a.item.includes(trecho)&&String(a.onde).includes(onde));
 assert(tem('RLS desligado','aberta')&&!tem('RLS desligado','isolada'));
 assert(tem('não fez login','aberta (ler)')&&!tem('não fez login','isolada'));
 assert(tem('sem conferir clínica','frouxa'));assert(tem('security_invoker','visao'));
 assert(tem('visitante pode chamar','publica')&&!achados.some(a=>String(a.onde).includes('restrita')));
 assert(tem('nome de senha','frouxa.senha'));assert(tem('RLS ligado / total','2 de 3'));
 assert.equal((await db.query("select count(*) n from pg_class")).rows[0].n,antes,'diagnóstico não altera o banco');

 await assert.rejects(db.exec(sql('seguranca_03_pais_ligar')),/Rode antes/);
 await db.exec(sql('seguranca_02_pais_preparar'));
 const config=async()=>(await db.query("select coalesce(rolconfig::text,'') c from pg_roles where rolname='authenticator'")).rows[0].c;
 assert(!(await config()).includes('db_pre_request'),'preparar não liga o bloqueio');
 const tentar=async(papel,cabecalho)=>{
  await db.query("select set_config('request.headers',$1,false)",[cabecalho===null?'':JSON.stringify(cabecalho)]);
  await db.exec('set role '+papel);
  try{await db.exec('begin read only;select public.kinesys_filtro_pais();commit');return 'passou';}
  catch(e){await db.exec('rollback');assert.equal(e.code,'PGRST');assert.equal(JSON.parse(e.detail).status,403);assert.equal(JSON.parse(e.message).code,'KS_PAIS');return 'bloqueado';}
  finally{await db.exec('reset role');}
 };
 for(const papel of ['anon','authenticated']){
  assert.equal(await tentar(papel,{'cf-ipcountry':'BR'}),'passou');
  assert.equal(await tentar(papel,{'cf-ipcountry':'br'}),'passou');
  for(const fora of ['US','PT','T1','XX'])assert.equal(await tentar(papel,{'cf-ipcountry':fora}),'bloqueado',fora);
  assert.equal(await tentar(papel,{}),'passou','sem informação de país não derruba a clínica');
  assert.equal(await tentar(papel,null),'passou');
 }
 assert.equal(await tentar('service_role',{'cf-ipcountry':'US'}),'passou','rotina do servidor continua funcionando');
 await db.exec(sql('seguranca_03_pais_ligar'));await db.exec(sql('seguranca_03_pais_ligar'));
 assert((await config()).includes('pgrst.db_pre_request=public.kinesys_filtro_pais'));
 await db.exec(sql('seguranca_99_pais_desligar'));assert(!(await config()).includes('db_pre_request'));
 await db.exec("alter role authenticator set pgrst.db_pre_request='public.outro'");
 await assert.rejects(db.exec(sql('seguranca_03_pais_ligar')),/outro filtro/);
 await db.exec(sql('seguranca_99_pais_desligar'));assert((await config()).includes('public.outro'),'não remove filtro alheio');
 console.log('Segurança no banco: diagnóstico somente leitura, filtro de país, exceções e reversão OK.');
}finally{await db.close();}
