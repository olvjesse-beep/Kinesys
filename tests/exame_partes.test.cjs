'use strict';
// Testes que reúnem achados (26/12/2026): um resultado por achado, um critério só. Dados sintéticos.
const assert=require('node:assert/strict'),fs=require('node:fs');
const {fixture}=require('./evaluation_report_integration.test.cjs');
const banco=(()=>{const m=require('../tools/auditoria-radar/motor.cjs').carregarMotor();m.plano('Dor no joelho.',{idade:45},[]);return m.banco();})();
const f=fixture(),P=f.c.window.KineSysExamePartes,E=f.c.window.KineSysExameRelatorio,red=f.c.window.KineSysExameRedacao.testes;
const itens=Object.entries(banco).flatMap(([regiaoId,r])=>['clusters','diferenciais'].flatMap(g=>(r[g]||[]).map(h=>({regiaoId,regiao:r.nome,h}))));
const noBanco=new Set(itens.flatMap(i=>i.h.testes||[]));

/* 1. Todo teste separado existe no banco e cada achado tem redação própria para os três resultados. */
for(const [teste,partes] of Object.entries(P.testes)){
 assert(noBanco.has(teste),'fora do banco: '+teste);assert(partes.length>1&&new Set(partes).size===partes.length,teste);
 for(const nome of partes){
  assert(P.redacao[nome],'sem redação: '+nome);if(red[nome])assert.deepEqual([...P.redacao[nome]],[...red[nome]],'redação divergente: '+nome);
  const tres=['positivo','negativo','inconclusivo'].map(r=>E.frase(nome,r));
  assert(tres.every(x=>/^[A-ZÀ-Ý].*[^.\s]\.$/.test(x)),nome);assert.equal(new Set(tres).size,3,nome);
 }
}
assert(P.conjuntos.every(t=>P.testes[t]));

/* 2. Resultado do critério: alternativa pede um; "e" com número mínimo pede todos; ausência de resposta não é negativa. */
{
 const ou='Uppercut ou Yergason reproduz sintomas em contexto compatível',e='Palpação e adução resistida reproduzem dor de adutor',p='positivo',n='negativo',i='inconclusivo';
 const casos=[[ou,[p,n],true,p],[ou,[p,''],true,p],[ou,[n,''],true,i],[ou,[n,n],true,n],[ou,[n,i],true,i],[ou,['',''],true,''],
  [e,[p,n],true,n],[e,[p,''],true,i],[e,[p,p],true,p],[e,[n,''],true,n],[e,[p,i],true,i],[e,[p,n],false,p],[ou,['nao_realizado','nao_realizado'],true,'nao_realizado'],[ou,['nao_realizado',''],true,'']];
 for(const [t,r,m,esperado] of casos)assert.equal(P.resumir(t,r,m),esperado,JSON.stringify([t,r,m]));
}

/* 3. No motor: gravar por achado não altera a contagem, não perde o resultado antigo e não mistura achados. */
{
 const src=fs.readFileSync('src/clinical/clinical_engine-1.17.0.js','utf8'),i=src.indexOf('    function hashCurto232('),j=src.indexOf('    function valorRedFlag232(');
 const api=new Function('window','removerAcentos','atual',src.slice(i,j)+';return {gravarAchado232,gravarParte,valorAchado232,partesRegistradas,soConjunto};')({KineSysExamePartes:P},s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,''));
 const item={id:'x',testes:['Comprimento de quadríceps (Ely) e tolerância à carga','Palpação da tuberosidade tibial e proeminência']},est={resultadosSchemaVersion:2,resultados:{},achadosSnapshot:{}},t=item.testes[0];
 api.gravarAchado232(est,'diferencial',item,0,'negativo');assert(api.soConjunto(est,'diferencial',item,0),'resultado antigo continua visível no conjunto');assert.equal(api.partesRegistradas(est,'diferencial',item,t).length,0,'não é distribuído entre os achados');
 api.gravarParte(est,'diferencial',item,0,'Tolerância à carga','positivo');assert.equal(api.valorAchado232(est,'diferencial',item,0),'positivo');assert(!api.soConjunto(est,'diferencial',item,0));
 api.gravarParte(est,'diferencial',item,0,'Comprimento do quadríceps (Ely)','negativo');
 assert.deepEqual([...api.partesRegistradas(est,'diferencial',item,t).map(x=>x.resultado)],["negativo","positivo"]);assert.equal(api.valorAchado232(est,'diferencial',item,1),'','outro teste não é afetado');
 const volta=JSON.parse(JSON.stringify(est));assert.equal(api.partesRegistradas(volta,'diferencial',item,t).length,2,'persiste no JSON existente');
 api.gravarParte(est,'diferencial',item,0,'Tolerância à carga','');api.gravarParte(est,'diferencial',item,0,'Comprimento do quadríceps (Ely)','');assert.equal(api.valorAchado232(est,'diferencial',item,0),'','limpar os achados limpa o critério');
 api.gravarParte(est,'diferencial',item,0,'Tolerância à carga','positivo');api.gravarAchado232(est,'diferencial',item,0,'');assert.equal(api.partesRegistradas(est,'diferencial',item,t).length,0,'limpar o teste limpa os achados');
}

/* 4. Relatório: cada achado com o seu resultado, sem omissão, e critério contado uma vez. */
const montar=(regiaoId,regiao,h,achados)=>{
 f.c.BANCO_MAPEAMENTO_CLINICO[regiaoId]={nome:regiao};
 f.c.window.KineSysMotorClinico3.ultimoPlano={versao:'partes',hipoteses:[{id:h.id,nome:h.nome,regiaoId,aConfirmar:[],limiar:h.limiar,item:h}],exame:{testesPrioritarios:[]}};
 f.c.gerarSinteseMapeamento=()=>({resumoPorRegiao:[{regiao,codigoHipotese:h.id,nomeHipotese:h.nome,nivel:'avaliado',redFlags:[]}],segurancaGlobal:{pistasGlobais:[]}});
 f.tests=[{regiaoId,regiao,id:h.id,nome:h.nome,achados}];return f.render();
};
let n=0;
for(const {regiaoId,regiao,h} of itens){
 const testes=h.testes||[];if(!testes.some(t=>P.testes[t]))continue;n++;
 const minimo=Number(h.limiar)>0||!!h.regraConfirmacao;
 const achados=testes.map(texto=>{const nomes=P.testes[texto];if(!nomes)return {texto,resultado:'nao_avaliado'};const partes=nomes.map((nome,i)=>({texto:nome,resultado:i%2?'negativo':'positivo'}));return {texto,resultado:P.resumir(texto,partes.map(x=>x.resultado),minimo),partes};});
 const r=montar(regiaoId,regiao,h,achados),corpo=r.semantica.blocos.map(b=>b.texto).join(' ');
 assert.equal(r.validacao.testesAusentes.length,0,`${h.id}: ${r.validacao.testesAusentes}`);
 const deExame=new Set(r.semantica.fatos.filter(x=>x.tipo==='exame').map(x=>x.id));assert(deExame.size>=2);assert(!r.semantica.validacao.ausentes.some(id=>deExame.has(id)),h.id);
 assert.doesNotMatch(corpo,/undefined|\.\.|,,/,h.id);
}
{
 const {regiaoId,regiao,h}=itens.find(i=>i.h.id==='osgood_schlatter'),texto='Comprimento de quadríceps (Ely) e tolerância à carga';
 const r=montar(regiaoId,regiao,h,[{texto,resultado:'positivo',partes:[{texto:'Comprimento do quadríceps (Ely)',resultado:'negativo'},{texto:'Tolerância à carga',resultado:'positivo'}]}]);
 assert.match(r.texto,/havia redução da tolerância à carga\./i);assert.match(r.texto,/Não havia encurtamento do quadríceps ao teste de Ely\./);
}
console.log(`Achados separados: ${Object.keys(P.testes).length} testes, ${n} condições com relatório OK`);
