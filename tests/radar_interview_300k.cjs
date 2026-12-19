'use strict';
// Auditoria sintética reprodutível do Motor 3 real. Não acessa banco, rede ou pacientes.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const {resolve}=require('node:path');
const ler=p=>fs.readFileSync(resolve(__dirname,'..',p),'utf8').replace(/\r\n/g,'\n');
const arg=(nome,padrao)=>{const i=process.argv.indexOf(nome);return i<0?padrao:process.argv[i+1];};
const total=Number(arg('--cases','100'));
const inicio=Number(arg('--start','0'));
if(!Number.isSafeInteger(total)||total<1||total>300000||!Number.isSafeInteger(inicio)||inicio<0||inicio+total>300000){
 console.error('Uso: node tests/radar_interview_300k.cjs --cases 1000 [--start 0] [--full-evaluation] [--out caminho.json]');
 process.exit(2);
}
// Execução integral opcional: verifica anamnese, perguntas, exame, relatório,
// edição, finalização e isolamento, usando os testes reais do repositório.
const auditoriaIntegral=[];
if(process.argv.includes('--full-evaluation')){
 const {spawnSync}=require('node:child_process');
 const suites=[
  'radar_lifecycle.contract.js',
  'clinical_evidence_integration.test.cjs',
  'evaluation_three_stage_flow.contract.js',
  'evaluation_multicomplaint.test.cjs',
  'evaluation_report_integration.test.cjs',
  'evaluation_report_diagnosis.test.cjs',
  'evaluation_document_review.test.cjs',
  'evaluation_patient_isolation.test.cjs'
 ];
 for(const file of suites){
  const proc=spawnSync(process.execPath,[resolve(__dirname,file)],{
   cwd:resolve(__dirname,'..'),encoding:'utf8',maxBuffer:8*1024*1024
  });
  const status=proc.status===0?'aprovado':'falhou';
  auditoriaIntegral.push({suite:file,status,exitCode:proc.status});
  console.log('Regressão completa '+file+': '+status);
  if(proc.status!==0){
   console.error((proc.stderr||proc.stdout||'').slice(-4500));
   process.exit(3);
  }
 }
}
const regioes=[
 ['cervical','Dor cervical irradiada para o braço e a mão, com formigamento.'],
 ['cefaleia','Cefaleia recorrente com dor de cabeça e rigidez de nuca.'],
 ['atm','Dor na mandíbula ao mastigar, com estalo na ATM.'],
 ['ombro','Dor no ombro ao elevar o braço acima da cabeça.'],
 ['lombar','Dor lombar irradiada para a perna, com formigamento.'],
 ['joelho','Dor anterior no joelho ao agachar e subir escadas.'],
 ['quadril','Dor lateral no quadril ao caminhar e deitar sobre esse lado.'],
 ['tornozelo_pe','Dor lateral no tornozelo após entorse por inversão.'],
 ['cotovelo','Dor lateral no cotovelo ao apertar e levantar objetos.'],
 ['punho_mao','Dormência no polegar, indicador e médio da mão durante a noite.'],
 ['coluna_toracica','Dor torácica musculoesquelética que piora ao girar o tronco.']
];
// Os eixos vêm das mesmas estruturas utilizadas pelo Motor Clínico.
let eixosPorRegiao={};
const lados=['direito','esquerdo','bilateral'],tempos=['há 2 dias','há 2 semanas','há 2 meses','há 6 meses','há 1 ano'];
const cargas=['piora ao realizar atividade habitual','piora com movimentos repetidos','limita o trabalho','limita os exercícios','limita tarefas domésticas'];
const evolucoes=['início gradual','início após esforço','início após mudança de rotina','piora progressiva','padrão oscilante'];
const sono=['sono preservado','sono interrompido por sintomas','dor reduzida em repouso','sintomas aparecem ao fim do dia','sintomas matinais'];
const duracoes=['15 minutos','30 minutos','1 hora','2 horas','uma manhã','todo o dia','alguns minutos'];
const idade=['adulto jovem','adulto','pessoa idosa','atleta amador','pessoa sedentária','trabalhador manual','trabalhador de escritório','aposentado'];
function caso(i){
 const k=Math.floor(i/regioes.length),[regiao,base]=regioes[i%regioes.length];
 const lado=lados[k%lados.length],tempo=tempos[Math.floor(k/3)%tempos.length],carga=cargas[Math.floor(k/15)%cargas.length];
 const evolucao=evolucoes[Math.floor(k/75)%evolucoes.length],s=sono[Math.floor(k/375)%sono.length];
 const duracao=duracoes[Math.floor(k/1875)%duracoes.length],contexto=idade[Math.floor(k/13125)%idade.length];
 const itens=eixosPorRegiao[regiao]||[],eixo=itens.length?itens[k%itens.length]:null;
 const pista=(eixo?.palavrasChaveHMA||[]).find(x=>typeof x==='string'&&x.trim().length>=4);
 return {id:'SYN-'+String(i).padStart(6,'0'),regiao,eixoId:eixo?.id||'',
  hma:[base,pista?'Complemento informado: '+pista+'.':'','Lado '+lado+'.',tempo+'.',
   carga+'.',evolucao+'.',s+'.','Duração '+duracao+'.','Contexto: '+contexto+'.'].filter(Boolean).join(' ')};

}
let hmaAtual='';
const ambiente={console,setTimeout:()=>0,clearTimeout(){},coletarContextoClinico:()=>({}),
 document:{readyState:'loading',addEventListener(){},querySelectorAll:()=>[],
 getElementById:id=>id==='paciente_hma'?{value:hmaAtual}:id==='paciente_nome'?{value:'Caso sintético'}:null}};
ambiente.window=ambiente;
vm.createContext(ambiente);
const core=ler('src/core/script-1.18.0.js');
const inicioMotor=core.lastIndexOf('(function () {',core.indexOf('var VERSAO_MOTOR_HMA'));
const fimMotor=core.indexOf('/* ==========================================================================',inicioMotor);
assert(inicioMotor>=0&&fimMotor>inicioMotor,'motor HMA não encontrado');
const segmento=(a,b)=>{const i=core.indexOf(a),f=core.indexOf(b,i);assert(i>=0&&f>i,'âncora HMA alterada: '+a);vm.runInContext(core.slice(i,f),ambiente);};
segmento('function kinesysDividirClausulasHMA','function confirmarLeituraHMAKineSys');
const helper=ler('src/patient/patient_form_helpers_core-1.0.0.js');
vm.runInContext(helper.slice(helper.indexOf('function removerAcentos'),helper.indexOf('function obterTextoExibicao')),ambiente);
segmento('const TERMOS_REGIAO_ESTRITOS','function analisarPadroesIrradiacao');
segmento('function trechoDesdeUltimaQuebraNegacao','function detectarAlertasTextuaisHMA');
vm.runInContext(core.slice(inicioMotor,fimMotor),ambiente);
// Instrumentação somente do runner: observa os cadastros das famílias 3.1,
 // sem adicionar exports ou alterar arquivos do Motor Clínico em produção.
const especialistasArquivo={
 'src/clinical/clinical_reasoning_shoulder-3.1.0.js':'ombro',
 'src/clinical/clinical_reasoning_elbow-3.1.0.js':'cotovelo',
 'src/clinical/clinical_reasoning_cervical-3.1.0.js':'cervical',
 'src/clinical/clinical_reasoning_wrist-3.1.0.js':'punho_mao'
};
for(const arquivo of [
 'database/mapeamento_clinico.js',
 'database/regioes/ombro-ext-1.0.0.js',
 'database/regioes/cotovelo-ext-1.0.0.js',
 'database/regioes/punho_mao-ext-1.0.0.js',
 'database/regioes/joelho-ext-1.0.0.js',
 'database/regioes/quadril-ext-1.0.0.js',
 'database/regioes/tornozelo_pe-ext-1.0.0.js',
 'database/regioes/coluna_toracica-ext-1.0.0.js',
 'src/clinical/clinical_semantic_graph-1.0.0.js',
 'database/clinical_evidence_profiles-1.0.0.js',
 'src/clinical/clinical_evidence_reasoning-1.0.0.js',
 'src/clinical/clinical_reasoning_hma-3.0.0.js',
 'src/clinical/clinical_reasoning_shoulder-3.1.0.js',
 'src/clinical/clinical_reasoning_elbow-3.1.0.js',
 'src/clinical/clinical_reasoning_cervical-3.1.0.js',
 'src/clinical/clinical_reasoning_wrist-3.1.0.js'
]){
 let codigo=ler(arquivo);
 const regiao=especialistasArquivo[arquivo];
 if(regiao){
  const anchor=/window\.enriquecerPlano[A-Za-z]*KineSys\s*=/;
  assert(anchor.test(codigo),arquivo+': catalogo especialista nao acessivel para auditoria');
  codigo=codigo.replace(anchor,trecho=>'window.__auditoria_'+regiao+'=CONDICOES;\n  '+trecho);
 }
 vm.runInContext(codigo,ambiente,{filename:arquivo});
}
// Pré-validação da cobertura regional e do formato das perguntas clínicas.
const perguntasDisponiveis=ambiente.KineSysMotorClinico3?.perguntasDisponiveis;
assert.equal(typeof perguntasDisponiveis,'function','Motor 3 precisa expor perguntas do plano');
const catalogoPorRegiao={};
for(const [regiao] of regioes){
 const perguntas=perguntasDisponiveis({regioes:[{id:regiao}],perguntasEntrevista:[],exame:{},lacunas:[]});
 assert(perguntas.length>0,regiao+': nenhuma pergunta disponível');
 assert(perguntas.every(q=>q.id&&q.texto&&q.regiaoId===regiao),regiao+': pergunta sem ID, região ou texto');
 assert(perguntas.some(q=>q.origem==='semiologia'),regiao+': anamnese regional ausente');
 catalogoPorRegiao[regiao]={total:perguntas.length,seguranca:perguntas.filter(q=>q.origem==='seguranca').length};
}
const bancoClinico=vm.runInContext('BANCO_MAPEAMENTO_CLINICO',ambiente);
eixosPorRegiao=Object.fromEntries(regioes.map(([regiao])=>[
 regiao,[...(bancoClinico[regiao]?.clusters||[]),...(bancoClinico[regiao]?.diferenciais||[])]
  .filter(item=>item&&typeof item.id==='string'&&item.id)
]));
const eixosBanco=new Set(Object.entries(eixosPorRegiao).flatMap(([regiao,itens])=>itens.map(item=>regiao+':'+item.id)));
const eixosEspecialistas=[];
for(const regiao of Object.values(especialistasArquivo)){
 const condicoes=ambiente['__auditoria_'+regiao];
 assert(Array.isArray(condicoes)&&condicoes.length,regiao+': catalogo especializado nao carregado');
 for(const condicao of condicoes){
  if(!condicao?.id)continue;
  const chave=regiao+':'+condicao.id;
  if(eixosBanco.has(chave))continue;
  assert(!eixosEspecialistas.includes(chave),'ID especializado duplicado: '+chave);
  eixosEspecialistas.push(chave);
  eixosPorRegiao[regiao].push({
   id:condicao.id,palavrasChaveHMA:Array.isArray(condicao.termos)?condicao.termos:[],
   urgente:!!condicao.urgente,origem:'motor3.1'
  });
 }
}
const eixoTotal=new Set(Object.entries(eixosPorRegiao).flatMap(([regiao,itens])=>itens.map(item=>regiao+':'+item.id)));
assert.equal(eixoTotal.size,eixosBanco.size+eixosEspecialistas.length,'cobertura integral dos IDs dos motores');
for(const [regiao,itens] of Object.entries(eixosPorRegiao))
 assert(itens.length>0,regiao+': sem eixos no banco');

const contagem=Object.fromEntries(regioes.map(([r])=>[r,{
 total:0,regiaoDetectada:0,hipotese:0,exame:0,
 perguntas:0,perguntasSeguranca:0,testesSemVinculo:0
}]));
const erros=[],desviosExemplos=[],eixosExercitados=new Set(),eixosPropostos=new Set();let tratados=0;
const t0=process.hrtime.bigint(),intervalo=Math.max(10,Math.min(1000,Math.ceil(total/10)));
console.log('Radar sintético: início, '+total+' casos, 11 regiões e '+eixoTotal.size+' IDs clínicos ('+eixosBanco.size+' do banco + '+eixosEspecialistas.length+' especializados)');
for(let i=inicio;i<inicio+total;i++){
 const c=caso(i),m=contagem[c.regiao];m.total++;
 try{
  hmaAtual=c.hma;
  const plano=ambiente.gerarPlanoClinicoHMAKineSys();
  if(!plano||!Array.isArray(plano.regioes)||!Array.isArray(plano.hipoteses)||!plano.exame)throw Error('plano ausente/inválido');
  if(plano.regioes.some(x=>x.id===c.regiao))m.regiaoDetectada++;
  if(plano.hipoteses.length)m.hipotese++;
  if(plano.exame.testesPrioritarios?.length)m.exame++;
  if(c.eixoId)eixosExercitados.add(c.regiao+':'+c.eixoId);
  if(c.eixoId&&plano.hipoteses.some(h=>h.id===c.eixoId&&h.regiaoId===c.regiao))
   eixosPropostos.add(c.regiao+':'+c.eixoId);
  if(desviosExemplos.length<30&&(!plano.regioes.some(x=>x.id===c.regiao)||!plano.hipoteses.length||!plano.exame.testesPrioritarios?.length))
   desviosExemplos.push({id:c.id,regiao:c.regiao,eixoId:c.eixoId,regioes:plano.regioes.map(r=>r.id),
    hipoteses:plano.hipoteses.map(h=>h.id),exames:plano.exame.testesPrioritarios?.length||0});
  const perguntas=perguntasDisponiveis(plano);
  if(perguntas.length)m.perguntas++;
  if(perguntas.some(q=>q.origem==='seguranca'))m.perguntasSeguranca++;
  if(perguntas.length!==new Set(perguntas.map(q=>q.id)).size)throw Error('perguntas duplicadas');
  if(!perguntas.every(q=>q.texto.includes('?')))throw Error('pergunta não interrogativa');
  for(const teste of plano.exame.testesPrioritarios||[]){
   if(!['manobra','achado'].includes(teste.natureza))throw Error('critério contextual na lista de exame físico: '+teste.texto);
   if(!teste.hipoteseIds?.length)m.testesSemVinculo++;
  }
  for(const criterio of plano.exame.criteriosPrioritarios||[]){
   if(!['anamnese','criterio'].includes(criterio.natureza))throw Error('exame físico na lista contextual: '+criterio.texto);
   if(!criterio.hipoteseIds?.length)m.testesSemVinculo++;
  }
  if(hmaAtual!==c.hma)throw Error('HMA original foi modificada pelo motor');
  tratados++;
 }catch(e){if(erros.length<25)erros.push({id:c.id,regiao:c.regiao,erro:String(e.message||e)});}
 if((i-inicio+1)%intervalo===0||i===inicio+total-1){
  const ms=Number(process.hrtime.bigint()-t0)/1e6;
  console.log('Progresso '+(i-inicio+1)+'/'+total+'; elapsed_ms='+ms.toFixed(0)+'; cases_per_s='+((i-inicio+1)/(ms/1000)).toFixed(2));
 }
}
const desvios={
 regiaoNaoReconhecida:Object.values(contagem).reduce((n,r)=>n+r.total-r.regiaoDetectada,0),
 semHipotese:Object.values(contagem).reduce((n,r)=>n+r.total-r.hipotese,0),
 semExame:Object.values(contagem).reduce((n,r)=>n+r.total-r.exame,0),
 semPergunta:Object.values(contagem).reduce((n,r)=>n+r.total-r.perguntas,0),
 testesSemVinculo:Object.values(contagem).reduce((n,r)=>n+r.testesSemVinculo,0)
};
// Ausência de hipótese/exame pode ser abstenção clinicamente correta.
const falhasEstruturais=erros.length||desvios.regiaoNaoReconhecida||
 desvios.semPergunta||desvios.testesSemVinculo;
const resultado={
 status:falhasEstruturais?'PENDENCIAS_DE_QUALIDADE':'SEM_FALHAS_ESTRUTURAIS',
 versao:'0.2',tipo:'simulacao_sintetica_estrutural_nao_valida_diagnostico',
 solicitado:total,inicio,executados:tratados,excecoesDetectadas:total-tratados,
 duracaoMs:Number(process.hrtime.bigint()-t0)/1e6,
 auditoriaIntegral,
 perguntasPorRegiao:catalogoPorRegiao,regioes:contagem,desvios,desviosExemplos,errosExemplo:erros,
 eixosNoBanco:eixosBanco.size,eixosEspecialistasNovos:eixosEspecialistas.length,eixosCatalogados:eixoTotal.size,
 eixosExercitados:eixosExercitados.size,eixosPropostos:eixosPropostos.size,
 limites:['Não mede acurácia clínica ou validade de testes.','Segurança e perguntas exigem revisão profissional.',
         'Não grava em prontuário; persistência/relatório são aferidos nos contratos da avaliação.',
         'Resultados de exame físico não são inferidos.',
         'Ausência de hipótese ou exame pode ser abstenção adequada, não erro automático.']
};
const saida=arg('--out','');
if(saida){fs.writeFileSync(resolve(saida),JSON.stringify(resultado,null,2)+'\n');}
console.log(JSON.stringify(resultado,null,2));
if(tratados!==total||falhasEstruturais)process.exitCode=1;
