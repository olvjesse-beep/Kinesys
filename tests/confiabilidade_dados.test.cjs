'use strict';
// Gravação, datas, volume e separação de dados neste navegador. Funções reais, transporte em memória, dados sintéticos.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const {JSDOM}=require(process.env.JSDOM_MODULE||'jsdom');
const ler=f=>fs.readFileSync(f,'utf8').replace(/\r\n/g,'\n');
const corte=(t,a,b)=>{const i=t.indexOf(a),j=t.indexOf(b,i+a.length);assert(i>=0&&j>i,a);return t.slice(i,j);};
const core=ler('src/core/script-1.18.0.js'),indice=ler('src/patient/patient_index_cache_core-1.0.0.js'),prontuario=ler('src/patient/patient_chart_read_core-1.0.0.js');
const agenda=ler('src/agenda/agenda-1.20.0.js'),balanco=ler('src/finance/balanco_financeiro_admin-1.19.0.js');
const util=require('./helpers/dados_paginados.cjs');

function banco(tabelas={},o={}){
 const log=[];
 const from=t=>{const q={ord:[],faixa:null,op:'select'};const p=new Proxy({},{get(_,k){
  if(k==='then')return (ok,ko)=>Promise.resolve().then(()=>{
   log.push([t,q.op,q.corpo]);
   if(o.falha?.(t,q.op))return {data:null,error:{message:'TypeError: Failed to fetch'}};
   if(q.op!=='select')return {data:null,error:null};
   let l=tabelas[t]||[];if(q.faixa){assert(q.ord.includes('id'),'leitura por partes precisa de ordem estável');l=l.slice(q.faixa[0],q.faixa[1]+1);}
   return {data:l.slice(0,o.teto||1000),error:null};}).then(ok,ko);
  return (...a)=>{if(k==='order')q.ord.push(a[0]);if(k==='range')q.faixa=a;if(['upsert','insert'].includes(k)){q.op=k;q.corpo=a[0];}return p;};}});return p;};
 return {from,log};
}
const guarda=(ini={})=>{const m=new Map(Object.entries(ini));return {getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k),m};};
function ambiente(o={}){
 const avisos=[],c={console:{log(){},warn(){},error(){}},setTimeout:()=>0,clearTimeout(){},usuarioLogado:{id:'u1',clinica_id:'c1',nome:'Fixture'},localStorage:guarda(o.local),_supabase:o.banco,alert:m=>avisos.push(m),avisos,
  document:o.document||{getElementById:()=>null,querySelector:()=>null,querySelectorAll:()=>[]},normalizarPacienteDoBanco:x=>x};
 c.window=c;vm.createContext(c);util(c);return c;
}

(async()=>{
 // Data: 21h30 em Brasília já é o dia seguinte em UTC.
 {const c=ambiente();assert.equal(c.hojeBrasiliaISO(new Date('2026-12-27T00:30:00Z')),'2026-12-26');assert.equal(c.hojeBrasiliaISO(new Date('2026-12-27T03:00:00Z')),'2026-12-27');
  for(const f of ['src/core/script-1.18.0.js','src/core/design_system-1.20.1.js','src/finance/financeiro-1.19.0.js','src/finance/credito_cliente-1.19.0.js','src/finance/balanco_financeiro_admin-1.19.0.js','src/finance/pendencias_financeiras-1.19.0.js','src/admin/analise_admin-1.19.0.js'])assert.doesNotMatch(ler(f),/new Date\(\)\.toISOString\(\)\.slice\(0, ?10\)/,f+' usa o dia de Brasília');
  console.log('PASS: data de hoje segue Brasília depois das 21h.');}

 // Volume: lista inteira mesmo com o corte do servidor; erro no meio não vira lista parcial.
 {const todos=Array.from({length:2503},(_,i)=>({id:'p'+i,nome:'Paciente '+i,clinica_id:'c1'}));
  for(const teto of [1000,500]){const c=ambiente({banco:banco({pacientes:todos},{teto})});vm.runInContext(indice+'\n'+prontuario.replace(/^'use strict';?/m,''),c);
   assert.equal((await c.obterPacientesBasicos()).length,2503);assert.equal((await c.obterPacientesSalvos()).length,2503);}
  let n=0;const c=ambiente({banco:banco({pacientes:todos},{falha:()=>++n===2})});const r=await c.consultarTudoKineSys(()=>c._supabase.from('pacientes').select('*'));assert.equal(r.data,null);assert(r.error);
  console.log('PASS: 2.503 pacientes lidos por inteiro; falha no meio é falha.');}

 // Queda de conexão é dita na tela; cópia de outra clínica ou sem sessão não aparece.
 {const local={kinesys_prontuarios:JSON.stringify([{id:'a',nome:'Da clínica',clinica_id:'c1'},{id:'b',nome:'De outra',clinica_id:'c9'},{id:'c',nome:'Antigo'}])};
  const c=ambiente({local,banco:banco({},{falha:()=>true})});vm.runInContext(indice+'\n'+prontuario.replace(/^'use strict';?/m,''),c);const toasts=[];c.mostrarToastKineSys=m=>toasts.push(m);
  assert.deepEqual(Array.from(await c.obterPacientesBasicos(),p=>p.id),['a','c']);assert.equal(vm.runInContext('pacientesConsultaFalhou',c),true);assert.equal(toasts.length,1);assert.match(toasts[0],/Confira a conexão/);
  c.usuarioLogado=null;assert.equal(c.lerPacientesLocaisComSeguranca().length,0);assert.equal((await c.obterPacientesBasicos()).length,0);
  console.log('PASS: falha avisada; paciente de outra clínica ou sem sessão não aparece.');}

 // Gravação: uma sessão grava uma linha; cadastro que falhou não diz que salvou.
 {const montar=b=>{const c=ambiente({banco:b});Object.assign(c,{invalidarCachePacientesBasicos(){},salvarDadosResponsavelLocal(){},usuarioEhMaster:()=>true,perfilDoUsuario:()=>'MASTER',obterAvaliacoes:p=>p.avaliacoes,obterRealizadoEmRegistro:e=>e.realizadoEm,metadadosProfissionalLogado:()=>({}),pacienteEhDependente:()=>false,ultimaEdicaoRegistroClinico:()=>null});vm.runInContext(corte(core,'async function salvarPacienteNaNuvem(','/* ================= 9. CADASTRO E EDIÇÃO'),c);return c;};
  const p={id:'p1',nome:'Fixture',telefones_adicionais:[],avaliacoes:[1,2,3].map(i=>({id:'av'+i,mapeamento:{}})),evolucoes:Array.from({length:41},(_,i)=>({id:'ev'+i,data:'2026-12-01',relato:'x'}))};
  const b=banco(),c=montar(b);assert.equal(await c.salvarPacienteNaNuvem(p,{exigirRastreabilidadeClinica:true,evolucaoAlvoId:'ev40'}),true,c.avisos.join());
  const g=b.log.filter(x=>x[1]!=='select');assert.equal(g.length,1);assert.equal(g[0][0],'evolucoes');assert.equal([].concat(g[0][2])[0].id,'ev40');
  for(const opcoes of [{somenteCadastro:true},{exigirRastreabilidadeClinica:true},{}])for(const semNuvem of [false,true]){const f=montar(semNuvem?null:banco({},{falha:()=>true}));assert.equal(await f.salvarPacienteNaNuvem(p,opcoes),false);assert.equal(f.localStorage.m.size,0,'nada fica só neste navegador');assert.equal(f.avisos.length,1);assert.match(f.avisos[0],/continuam na tela/);assert.doesNotMatch(f.avisos[0],/salvo neste PC|Supabase/);}
  console.log('PASS: evolução grava uma linha; falha nunca é apresentada como salva.');}

 // Evolução: texto digitado não passa de um paciente para outro.
 {const dom=new JSDOM(ler('index.html').replace(/<script[^>]*src=[^>]*><\/script>/g,''));const d=dom.window.document;const c=ambiente({document:d});c.evolucaoEdicaoId=null;const avisos=[];c.mostrarToastKineSys=m=>avisos.push(m);
  vm.runInContext(ler('src/clinical/evolucao_formulario-1.0.0.js'),c);const $=id=>d.getElementById(id);
  c.trocarDonoFormularioEvolucao('a');$('evo_relato').value='Relato de A';$('evo_excecao_sem_avaliacao').checked=true;$('evo_justificativa_excecao').value='Justificativa de A';$('evo_edema').value='sem_aumento';
  c.trocarDonoFormularioEvolucao('b');assert.equal($('evo_relato').value,'');assert.equal($('evo_justificativa_excecao').value,'');assert.equal($('evo_excecao_sem_avaliacao').checked,false);assert.equal($('evo_edema').value,'');assert.equal(avisos.length,1);
  $('evo_relato').value='Relato de B';c.trocarDonoFormularioEvolucao('a');assert.equal($('evo_relato').value,'Relato de A');assert.equal($('evo_excecao_sem_avaliacao').checked,true);
  c.confirmarKineSys=async()=>false;assert.equal(await c.confirmarSaidaEvolucaoKineSys(),false);assert.equal($('evo_relato').value,'Relato de A');
  c.confirmarKineSys=async()=>true;assert.equal(await c.confirmarSaidaEvolucaoKineSys(),true);assert.equal($('evo_relato').value,'');c.trocarDonoFormularioEvolucao('b');assert.equal($('evo_relato').value,'');
  console.log('PASS: texto da evolução fica com o próprio paciente; sair pede decisão.');}

 // Pendências guardadas sem internet só são vistas e enviadas pela clínica que as criou.
 {const c=ambiente();c.AGENDA_SYNC_PENDENTES_KEY='ag';c.FINANCEIRO_LOCAL_DESPESAS='de';
  vm.runInContext(corte(agenda,'function lerAgendamentosPendentesSync(','function erroAgendaStatusCheckDesatualizado')+corte(balanco,'function lerDespesasLocaisBalanco(','function mesclarBalanco('),c);
  c.salvarAgendamentoPendenteSync({id:'x1'});c.salvarDespesaLocalBalanco({id:'d1'});c.usuarioLogado={id:'u2',clinica_id:'c2'};
  assert.equal(c.lerAgendamentosPendentesSync().length,0);assert.equal(c.lerDespesasLocaisBalanco().length,0);
  c.salvarAgendamentoPendenteSync({id:'x2'});c.salvarDespesaLocalBalanco({id:'d2'});c.removerAgendamentoPendenteSync('x2');c.removerDespesaLocalBalanco('d2');
  c.usuarioLogado={id:'u1',clinica_id:'c1'};assert.equal(c.lerAgendamentosPendentesSync()[0].payload.id,'x1');assert.equal(c.lerDespesasLocaisBalanco()[0].id,'d1');
  console.log('PASS: pendências locais separadas por clínica e nunca perdidas.');}

 // Saída limpa contexto e responsáveis já enviados; conserva o que ainda não subiu.
 {const local={kinesys_paciente_contexto:'p1',kinesys_prontuarios:JSON.stringify([{id:'pend'}]),kinesys_pacientes_responsaveis_v1:JSON.stringify({p1:{responsavelNome:'X'},pend:{responsavelNome:'Y'}})};
  const c=ambiente({local});vm.runInContext(ler('src/patient/patient_data_normalization_core-1.0.0.js'),c);c.limparDadosResponsavelEnviados();
  assert.equal(c.localStorage.getItem('kinesys_paciente_contexto'),null);assert.deepEqual(Object.keys(JSON.parse(c.localStorage.getItem('kinesys_pacientes_responsaveis_v1'))),['pend']);assert(c.localStorage.getItem('kinesys_prontuarios'));
  assert.match(corte(core,'async function fazerLogout()','async function enviarRedefinicaoSenha'),/limparDadosResponsavelEnviados\(\)/);
  console.log('PASS: saída limpa dados já enviados e conserva pendências.');}

 // Duplo clique: a Agenda e as Despesas entram sob demanda e instalam a própria trava.
 {for(const n of ['salvarListaEspera','salvarAgendamento','salvarBloqueio','salvarProcedimento'])assert(agenda.slice(agenda.indexOf('Este arquivo entra sob demanda')).includes(`'${n}'`),n);
  const c=ambiente({document:{activeElement:null,querySelector:()=>null}});vm.runInContext(ler('src/core/operation_guard-1.0.0.js'),c);let n=0,solta;c.salvarDespesaFinanceira=()=>{n++;return new Promise(r=>solta=r);};
  vm.runInContext(balanco.slice(balanco.lastIndexOf("if(typeof protegerFuncaoKineSys")),c);const a=c.salvarDespesaFinanceira();c.salvarDespesaFinanceira();assert.equal(n,1);solta(true);await a;c.salvarDespesaFinanceira();assert.equal(n,2);
  console.log('PASS: duplo clique não duplica despesa nem lista de espera.');}

 assert.match(ler('src/core/design_system-1.20.1.js'),/id="lbl_usuario_logado">\$\{escapeHTMLDS\(/,'nome do usuário entra protegido no cabeçalho');
 assert.match(ler('src/admin/configuracoes_agendamento_online_layout-1.0.0.js'),/data-online-context-name>\$\{escapeHTML\(/);
 process.exit(0);
})().catch(e=>{console.error(e);process.exit(1);});
