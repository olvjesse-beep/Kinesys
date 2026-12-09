// Aviso de exercícios em casa: aparece no 1º registro da sessão e vira "concluída" no último.
const {PGlite}=await import(process.env.PGLITE_MODULE || '@electric-sql/pglite');
import fs from 'node:fs';
import assert from 'node:assert/strict';
const db=new PGlite();
const root=new URL('../',import.meta.url);
try{
 await db.exec(`create role anon;create role authenticated;
  create table public.equipe(id text primary key,clinica_id uuid,ativo boolean,auth_user_id uuid);
  create table public.pacientes(id text primary key,clinica_id uuid,nome text);
  create table public.exercicios_programas(id uuid primary key,clinica_id uuid,paciente_id text,titulo text,vezes_dia int,profissional_responsavel_id text,criado_por uuid);
  create table public.exercicios_programa_itens(id uuid primary key,programa_id uuid);
  create table public.exercicios_execucoes(item_id uuid,dia date,sessao int,eva int,primary key(item_id,dia,sessao));
  create table public.notificacoes_internas(id serial primary key,clinica_id uuid,destinatario_profissional_id text,destinatario_email text,tipo text,titulo text,mensagem text,
   origem_chave text unique,exercicio_programa_id uuid,exercicio_paciente_id text,lida boolean default false,lida_em timestamptz,criada_em timestamptz default now());
  create function public.kinesys_exercicios_avisar_conclusao() returns trigger language plpgsql as $$begin return new;end$$;
  create trigger exercicios_avisar_conclusao after insert on public.exercicios_execucoes for each row execute function public.kinesys_exercicios_avisar_conclusao();`);
 await db.exec(fs.readFileSync(new URL('supabase/migrations/20261209180000_exercicios_aviso_por_registro.sql',root),'utf8'));
 const c='11111111-1111-4111-8111-111111111111',p='22222222-2222-4222-8222-222222222222';
 await db.exec(`insert into public.equipe values('func_fisio','${c}',true,null);insert into public.pacientes values('pac1','${c}','Ana Teste');
  insert into public.exercicios_programas values('${p}','${c}','pac1','Cervical',1,'func_fisio',null);
  insert into public.exercicios_programa_itens values('a0000000-0000-4000-8000-000000000001','${p}'),('a0000000-0000-4000-8000-000000000002','${p}'),('a0000000-0000-4000-8000-000000000003','${p}');`);
 const avisos=async()=>(await db.query('select titulo,mensagem,lida,destinatario_profissional_id d from public.notificacoes_internas')).rows;
 const marcar=i=>db.query(`insert into public.exercicios_execucoes(item_id,dia,sessao) values('a0000000-0000-4000-8000-00000000000${i}','2026-12-09',1)`);
 await marcar(1);
 let a=await avisos();assert.equal(a.length,1);assert.equal(a[0].titulo,'Exercícios registrados');assert.match(a[0].mensagem,/Ana Teste registrou 1 de 3 exercícios de Cervical/);assert.equal(a[0].d,'func_fisio');
 await db.exec('update public.notificacoes_internas set lida=true');
 await marcar(2);a=await avisos();assert.equal(a.length,1);assert.match(a[0].mensagem,/2 de 3/);assert.equal(a[0].lida,true,'progresso parcial não reabre aviso lido');
 await marcar(3);a=await avisos();assert.equal(a.length,1);assert.equal(a[0].titulo,'Sessão de exercícios concluída');assert.equal(a[0].lida,false,'conclusão reaparece como nova');
 // falha no aviso não impede o registro
 await db.exec('alter table public.notificacoes_internas rename column mensagem to msg_x');
 await db.query(`insert into public.exercicios_execucoes(item_id,dia,sessao) values('a0000000-0000-4000-8000-000000000001','2026-12-10',1)`);
 assert.equal((await db.query(`select count(*)::int n from public.exercicios_execucoes where dia='2026-12-10'`)).rows[0].n,1);
 console.log('Exercícios: aviso por registro OK');
}finally{await db.close();}
