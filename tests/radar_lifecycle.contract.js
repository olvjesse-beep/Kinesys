const fs = require('fs');
const assert = require('assert');

const source = fs.readFileSync('src/core/script-1.18.0.js', 'utf8');

assert.match(source, /function instalarObservadorCicloVidaRadar\(\)/, 'Radar deve manter o ponto público de instalação do lifecycle');
assert.doesNotMatch(source, /new MutationObserver\(\(\) => sincronizarCicloVidaRadar\(\)\)/, 'Radar não deve manter MutationObserver apenas para detectar ativação da tela');
assert.match(source, /document\.addEventListener\('kinesys:tela-ativada', sincronizarSeAvaliacao\)/, 'Radar deve reagir ao evento oficial de ativação');
assert.match(source, /document\.addEventListener\('kinesys:tela-desativada', sincronizarSeAvaliacao\)/, 'Radar deve reagir ao evento oficial de desativação');
assert.match(source, /if \(event\?\.detail\?\.id === 'tela_avaliacao'\) sincronizarCicloVidaRadar\(\)/, 'Eventos de outras telas não devem disparar lifecycle do Radar');
assert.match(source, /tela\.dataset\.radarLifecycleBound === '1'/, 'Binding do lifecycle deve continuar idempotente');
assert.match(source, /container\.classList\.toggle\('radar-contexto-avaliacao', ativa\)/, 'Sincronização visual existente deve ser preservada');
assert.match(source, /if \(!ativa\) fecharRadarKineSys\(true\)/, 'Ao sair da avaliação o Radar deve continuar sendo fechado');

console.log('Radar lifecycle contract: OK');

const vm=require('vm');
let historia='',principal=null;
const env={console,setTimeout:()=>0,clearTimeout(){},window:{},document:{readyState:'loading',addEventListener(){},querySelectorAll:()=>[],getElementById:id=>id==='paciente_hma'?{value:historia}:id==='paciente_nome'?{value:'Teste Radar'}:null},coletarContextoClinico:()=>({})};
env.window.analisarHMAClinicaKineSys=()=>({local:'Joelho',sinais:[],negacoesDetectadas:[],suspeitaPrincipal:principal,diferenciais:[],lacunas:[]});
env.BANCO_MAPEAMENTO_CLINICO={joelho:{nome:'Joelho',palavrasChave:['joelho'],clusters:[
 {id:'patelofemoral',nome:'Dor patelofemoral',palavrasChaveHMA:['dor anterior joelho','dor agachamento','dor escadas'],testes:['Agachamento','Subida de degrau']},
 {id:'menisco',nome:'Lesão meniscal',palavrasChaveHMA:['travamento joelho','dor interlinha'],testes:['McMurray']},
 {id:'ligamento',nome:'Lesão ligamentar',palavrasChaveHMA:['falseio joelho','entorse joelho'],testes:['Lachman']}
],diferenciais:[]}};
vm.runInNewContext(fs.readFileSync('src/clinical/clinical_reasoning_hma-3.0.0.js','utf8'),env);
historia='Dor anterior no joelho ao subir escadas e no agachamento. Nega travamento do joelho.';
principal={nome:'Dor patelofemoral',aFavor:['dor anterior ao agachar'],aConfirmar:[]};
let plano=env.window.gerarPlanoClinicoHMAKineSys();
assert.strictEqual(plano.hipoteses[0].id,'patelofemoral','o padrão específico deve superar hipóteses da mesma família');
assert.ok(!plano.hipoteses.some(h=>h.id==='menisco'),'travamento negado não deve priorizar lesão meniscal');
assert.ok(plano.exame.testesPrioritarios.some(t=>t.hipoteseId==='patelofemoral'),'o teste deve conservar o identificador da hipótese para o relatório');
historia='Dor no joelho, sem outros detalhes.';principal=null;
plano=env.window.gerarPlanoClinicoHMAKineSys();
assert.strictEqual(plano.hipoteses.length,0,'queixa genérica não deve receber hipóteses arbitrárias por posição no banco');
historia='Dor na interlinha do joelho com travamento do joelho após torção.';principal={nome:'Lesão meniscal',aFavor:[],aConfirmar:[]};
plano=env.window.gerarPlanoClinicoHMAKineSys();
assert.strictEqual(plano.hipoteses[0].id,'menisco','novo padrão afirmado deve mudar o foco de investigação');
assert.ok(plano.exame.testesPrioritarios.some(t=>t.texto==='McMurray'),'o novo foco deve orientar os testes correspondentes');
console.log('Radar discriminative evidence and report linkage: OK');
env.BANCO_MAPEAMENTO_CLINICO.ombro={nome:'Ombro',palavrasChave:['escapula','ombro'],clusters:[],diferenciais:[]};
vm.runInNewContext(fs.readFileSync('database/regioes/ombro-ext-1.0.0.js','utf8'),env);
env.window.analisarHMAClinicaKineSys=()=>({local:'Ombro',sinais:['ombro'],negacoesDetectadas:[],suspeitaPrincipal:null,diferenciais:[],lacunas:[]});
historia='Dor na borda medial da escápula com fraqueza dos romboides e retração escapular fraca.';
plano=env.window.gerarPlanoClinicoHMAKineSys();
const dorsal=plano.hipoteses.find(h=>h.id==='neuropatia_dorsal_escapular');
assert.ok(dorsal,'dor medial escapular com alterações dos romboides deve permitir o diferencial dorsal escapular');
assert.strictEqual(dorsal.testes.length,6,'o diferencial deve preservar as quatro verificações anteriores e acrescentar duas');
assert.ok(!dorsal.item.limiar&&!dorsal.item.regraConfirmacao,'o diferencial não pode receber um limiar de confirmação sem validação');
assert.ok(plano.exame.testesPrioritarios.some(t=>t.hipoteseIds.includes(dorsal.id)),'os novos testes devem manter conexão com o relatório');
console.log('Dorsal scapular differential and evidence-based boundaries: OK');

// Contratos do funil completo: anatomia, seleção discriminativa e exame em tempo real.
// Fixtures isoladas verificam o encadeamento; as baterias clínicas reais continuam separadas.
let achados=[],contexto={},leitura={local:'Joelho',sinais:[]};
env.coletarContextoClinico=()=>contexto;
env.window.coletarAchadosLaudoKineSys=()=>achados;
env.window.analisarHMAClinicaKineSys=()=>({...leitura,negacoesDetectadas:[],suspeitaPrincipal:null,diferenciais:[],lacunas:[]});
env.BANCO_MAPEAMENTO_CLINICO.joelho.clusters.push({id:'sobrecarga',nome:'Sobrecarga mecânica',palavrasChaveHMA:['sobrecarga joelho','dor agachamento'],testes:['Agachamento','Palpação']});
function examinar(id,resultados){
 return {id,regiaoId:'joelho',grupo:'cluster',achados:resultados.map((resultado,i)=>({texto:env.BANCO_MAPEAMENTO_CLINICO.joelho.clusters.find(h=>h.id===id).testes[i],resultado}))};
}
historia='Dor anterior no joelho com dor no agachamento e dor nas escadas. Sobrecarga do joelho.';
plano=env.window.gerarPlanoClinicoHMAKineSys();
assert.ok(plano.exame.testesPrioritarios.some(t=>t.texto==='Subida de degrau'&&t.discriminativo),'deve destacar exame específico entre hipóteses concorrentes');
const agachar=plano.exame.testesPrioritarios.find(t=>t.texto==='Agachamento');
assert.ok(agachar.hipoteseIds.includes('patelofemoral')&&agachar.hipoteseIds.includes('sobrecarga'),'deduplicar não pode apagar o vínculo compartilhado');
assert.strictEqual(plano.exame.testesPrioritarios.filter(t=>t.texto==='Agachamento').length,1);
for(const [resultados,situacao] of [
 [['positivo','positivo'],'achados_favoraveis'],[['negativo','negativo'],'achados_desfavoraveis'],
 [['positivo','negativo'],'achados_divergentes'],[['inconclusivo','inconclusivo'],'exame_inconclusivo'],
 [['positivo','nao_avaliado'],'exame_parcial'],[['positivo','inconclusivo'],'exame_inconclusivo'],[['negativo','inconclusivo'],'exame_inconclusivo'],[['nao_avaliado','nao_aplica'],'aguardando_exame'],
 [['',''],'aguardando_exame']
]){
 achados=[examinar('patelofemoral',resultados)];
 plano=env.window.gerarPlanoClinicoHMAKineSys();
 assert.strictEqual(plano.hipoteses.find(h=>h.id==='patelofemoral').exameAtual.situacao,situacao,JSON.stringify(resultados));
 assert.ok(!JSON.stringify(plano.hipoteses[0].exameAtual).includes('confirmada'),'estado do exame não deve fechar diagnóstico');
}
achados=[examinar('patelofemoral',['negativo','negativo']),examinar('sobrecarga',['positivo','positivo'])];
plano=env.window.gerarPlanoClinicoHMAKineSys();
assert.ok(plano.hipoteses.findIndex(h=>h.id==='sobrecarga')<plano.hipoteses.findIndex(h=>h.id==='patelofemoral'),'o exame deve revisar a ordem da investigação');
assert.ok(plano.hipoteses.some(h=>h.id==='patelofemoral'),'achados negativos não devem apagar hipótese examinada');
const chave=env.window.KineSysMotorClinico3.chaveHipotese(plano.hipoteses.find(h=>h.id==='sobrecarga'));
// Não há UI montada no VM: descartar precisa continuar independente da leitura do exame.
env.document.querySelector=()=>null;env.document.dispatchEvent=()=>{};env.CustomEvent=function(tipo,init){this.type=tipo;this.detail=init.detail;};
assert.strictEqual(env.window.KineSysMotorClinico3.descartarHipotese(chave),true);
assert.ok(!env.window.gerarPlanoClinicoHMAKineSys().hipoteses.some(h=>h.id==='sobrecarga'),'exame positivo não deve ressuscitar hipótese descartada');
achados=[];
const anatomia=[
 ['cervical','Dor cervical que irradia pelo ombro até a mão.',['cervical','ombro','irradiacaoBraco','trajetoAlemCotovelo'],'Ombro',['cervical']],
 ['cervical','Dor cervical que irradia para a mão. Além disso, dor local no ombro ao elevar o braço.',['cervical','ombro','irradiacaoBraco'],'Ombro',['cervical','ombro']],
 ['lombar','Dor lombar irradiada para joelho e pé.',['lombar','joelho','irradiacaoPerna','trajetoAlemJoelhoLombar'],'Joelho',['lombar']],
 ['lombar','Dor lombar irradiada para perna. Além disso, dor anterior no joelho com agachamento.',['lombar','joelho','irradiacaoPerna'],'Joelho',['lombar','joelho']],
 ['cervical','Dor local no ombro ao elevar o braço, sem dor cervical.',['ombro'],'Ombro',['ombro']]
];
env.BANCO_MAPEAMENTO_CLINICO.cervical={nome:'Cervical',palavrasChave:['cervical'],clusters:[],diferenciais:[]};
env.BANCO_MAPEAMENTO_CLINICO.lombar={nome:'Lombar',palavrasChave:['lombar'],clusters:[],diferenciais:[]};
for(const [origem,hma,sinais,local,esperadas] of anatomia){
 historia=hma;leitura={local,sinais};contexto={};
 plano=env.window.gerarPlanoClinicoHMAKineSys();
 assert.deepStrictEqual(Array.from(plano.regioes,r=>r.id).sort(),esperadas.slice().sort(),hma);
}
// Origem estruturada explícita também prevalece sobre o destino, mesmo com leitura incompleta.
historia='Dor que desce pelo braço até a mão.';leitura={local:'Ombro',sinais:['ombro']};contexto={origemIrradiacao:'Cervical',irradiacao:'Ombro e mão'};
plano=env.window.gerarPlanoClinicoHMAKineSys();
assert.deepStrictEqual(Array.from(plano.regioes,r=>r.id),['cervical']);
console.log('Adaptive radar: anatomy, discriminative tests and nine recorded-exam patterns: OK');

// Integração com o analisador real e bancos reais, não apenas os stubs acima.
let hmaReal='';
const real={console,setTimeout:()=>0,clearTimeout(){},coletarContextoClinico:()=>({}),
 document:{readyState:'loading',addEventListener(){},querySelectorAll:()=>[],getElementById:id=>id==='paciente_hma'?{value:hmaReal}:id==='paciente_nome'?{value:'Fixture integração'}:null}};
real.window=real;
vm.createContext(real);
const core=source.replace(/\r\n/g,'\n'),inicio=core.lastIndexOf('(function () {',core.indexOf('var VERSAO_MOTOR_HMA')),fim=core.indexOf('/* ==========================================================================',inicio);
assert.ok(inicio>=0&&fim>inicio,'extrair o motor público real da HMA');
vm.runInContext(core.slice(core.indexOf('function kinesysDividirClausulasHMA'),core.indexOf('function confirmarLeituraHMAKineSys')),real);
const helpersPaciente=fs.readFileSync('src/patient/patient_form_helpers_core-1.0.0.js','utf8');
vm.runInContext(helpersPaciente.slice(helpersPaciente.indexOf('function removerAcentos'),helpersPaciente.indexOf('function obterTextoExibicao')),real);
vm.runInContext(core.slice(core.indexOf('const TERMOS_REGIAO_ESTRITOS'),core.indexOf('function analisarPadroesIrradiacao')),real);
vm.runInContext(core.slice(core.indexOf('function trechoDesdeUltimaQuebraNegacao'),core.indexOf('function detectarAlertasTextuaisHMA')),real);
vm.runInContext(core.slice(inicio,fim),real);
for(const arquivo of ['database/mapeamento_clinico.js','database/regioes/ombro-ext-1.0.0.js','src/clinical/clinical_semantic_graph-1.0.0.js','database/clinical_evidence_profiles-1.0.0.js','src/clinical/clinical_evidence_reasoning-1.0.0.js','src/clinical/clinical_reasoning_hma-3.0.0.js','src/clinical/clinical_reasoning_shoulder-3.1.0.js','src/clinical/clinical_reasoning_elbow-3.1.0.js','src/clinical/clinical_reasoning_cervical-3.1.0.js'])vm.runInContext(fs.readFileSync(arquivo,'utf8'),real);
const casosReais=[
 ['Dor cervical que desce pelo braço até a mão com dormência e fraqueza.','cervical'],
 ['Dor lombar que irradia para perna e pé com formigamento.','lombar'],
 ['Dor anterior no joelho ao agachar e subir escadas, sem travamento.','joelho'],
 ['Dor no joelho após torção, com travamento e dor na interlinha.','joelho'],
 ['Dor lateral no quadril, pior ao deitar sobre esse lado e subir escadas.','quadril'],
 ['Dor no calcanhar nos primeiros passos ao acordar.','tornozelo'],
 ['Dor lateral no cotovelo ao apertar e levantar objetos.','cotovelo'],
 ['Dormência noturna no polegar, indicador e médio da mão.','punho_mao'],
 ['Dor no ombro ao elevar o braço, sem dor no pescoço ou formigamento.','ombro'],
 ['Dor torácica em faixa com queimação e alteração de sensibilidade.','toracica']
];
for(const [hma,regiao] of casosReais){
 hmaReal=hma;assert.ok(real.analisarHMAClinicaKineSys(hma),'analisador real disponível');const p=real.gerarPlanoClinicoHMAKineSys();
 assert.ok(p.regioes.some(r=>r.id.includes(regiao)),`${hma}: regiões ${p.regioes.map(r=>r.id)}`);
 assert.ok(p.hipoteses.length&&p.exame.testesPrioritarios.length,`${hma}: deve orientar hipóteses e testes`);
 assert.ok(p.exame.testesPrioritarios.length<=9,'a lista prioritária não deve crescer com perguntas repetidas');
 assert.strictEqual(new Set(p.exame.testesPrioritarios.map(t=>t.texto.toLowerCase())).size,p.exame.testesPrioritarios.length);
 assert.ok(p.exame.testesPrioritarios.every(t=>t.hipoteseIds?.length),`${hma}: testes sem vínculo ${p.exame.testesPrioritarios.filter(t=>!t.hipoteseIds?.length).map(t=>t.texto)}`);
}
console.log('Full real HMA → regional banks → adaptive radar integration: 10/10 conditions OK');
for(const [historiaCaso,primeira] of [
 ['Dor anterior no joelho ao agachar e subir escadas, sem torção ou travamento.','dor_patelofemoral'],
 ['Dor na frente do joelho ao descer escadas, nega torção e travamento.','dor_patelofemoral'],
 ['Dor no joelho após torção, com travamento e dor na interlinha.','meniscal_traumatica'],
 ['Dor na interlinha do joelho após torção. Nega dor anterior e dor ao agachar.','meniscal_traumatica']
]){
 hmaReal=historiaCaso;
 const p=real.gerarPlanoClinicoHMAKineSys();
 const joelho=p.hipoteses.filter(h=>h.regiaoId==='joelho');
 assert.strictEqual(joelho[0]?.id,primeira,`${historiaCaso}: ${joelho.map(h=>h.id+':'+h.prioridadeOrdenacao).join(', ')}`);
}
console.log('Real knee prioritization: 4/4 cases OK');
const natureza=real.KineSysMotorClinico3.naturezaVerificacao;
for(const [texto,tipo] of [
 ['Dor na interlinha articular','anamnese'],['Dor relacionada à carga','anamnese'],
 ['História de torção, travamento verdadeiro ou bloqueio articular','anamnese'],
 ['Ausência de outro diagnóstico mais provável','criterio'],['Status de carga permitido pelo cirurgião documentado','criterio'],
 ['Lachman','manobra'],['SLR','manobra'],['Thessaly reproduz sintomas mecânicos familiares quando seguro','manobra'],
 ['Alteração de reflexos','achado'],['Alodinia/hipersensibilidade cutânea segmentar','achado']
])assert.strictEqual(natureza(texto),tipo,texto);
hmaReal='Dor no joelho após torção, com travamento e dor na interlinha.';
const planoMenisco=real.gerarPlanoClinicoHMAKineSys();
assert.ok(planoMenisco.exame.testesPrioritarios.some(t=>t.texto.includes('McMurray')&&t.natureza==='manobra'));
assert.ok(planoMenisco.exame.criteriosPrioritarios.some(t=>t.texto.includes('História de torção')&&t.natureza==='anamnese'&&t.hipoteseIds.includes('meniscal_traumatica')));
assert.ok(planoMenisco.exame.testesPrioritarios.every(t=>['manobra','achado'].includes(t.natureza)));
assert.ok(planoMenisco.exame.criteriosPrioritarios.every(t=>['anamnese','criterio'].includes(t.natureza)));
console.log('Exam classification: history, criteria, findings and physical maneuvers separated with hypothesis links');
// Exercise the actual card renderer while keeping original catalog indices and result values.
const engineSource=fs.readFileSync('src/clinical/clinical_engine-1.17.0.js','utf8');
const cardStart=engineSource.indexOf('window.construirCardTestes = function');
const cardEnd=engineSource.indexOf('window.construirCabecalhoHipotese = function',cardStart);
assert.ok(cardStart>=0&&cardEnd>cardStart);
function elemento(tag){return {tag,dataset:{},children:[],appendChild(c){this.children.push(c);},append(...c){this.children.push(...c);},addEventListener(){}};}
const cardEnv={window:{KineSysMotorClinico3:real.KineSysMotorClinico3,obterEstadoRegiao:()=>({testesExpandidos:{}})},document:{createElement:elemento},obterMetaCriteriosKineSys:()=>({essenciais:[0]}),calcularSuficienciaInvestigacaoKineSys:()=>({faltantes:[]}),valorAchado232:(_estado,_grupo,_item,i)=>i===0?'positivo':'',partesDoTeste:()=>[],removerAcentos:s=>s,atualizarClasseSelectResultado(){}};
vm.runInNewContext(engineSource.slice(cardStart,cardEnd),cardEnv);
const card=cardEnv.window.construirCardTestes('joelho',{id:'meniscal_traumatica',nome:'Menisco',testes:['História de torção','McMurray','Alteração de reflexos','Ausência de outro diagnóstico mais provável']},'inconclusivo','cluster');
const examRows=card.children.filter(c=>c.className==='teste-linha');
const contextPanel=card.children.find(c=>c.tag==='details');
const contextRows=contextPanel.children.filter(c=>c.className==='teste-linha');
assert.deepStrictEqual(examRows.map(r=>r.children[1].dataset.indice),[1,2]);
assert.deepStrictEqual(contextRows.map(r=>r.children[1].dataset.indice),[0,3]);
assert.ok(contextPanel.open,'anamnese registrada permanece acessível');
assert.ok(contextRows[0].children[1].children.some(o=>o.value==='positivo'&&o.selected));
assert.equal(contextRows[0].children[1].children.find(o=>o.value==='positivo').textContent,'Presente / concordante');
console.log('Exam card: distinct controls and existing saved result/index preserved');
let examesReais=[];
real.coletarAchadosLaudoKineSys=()=>examesReais;
for(const [hma] of casosReais){
 hmaReal=hma;examesReais=[];const base=real.gerarPlanoClinicoHMAKineSys();
 const h=base.hipoteses.find(h=>h.testes.length);assert.ok(h,'hipótese deve conter verificações registráveis');
 for(const resultado of ['positivo','negativo','inconclusivo']){
  examesReais=[{id:h.id,regiaoId:h.regiaoId,grupo:h.grupo,achados:Array.from(h.testes,texto=>({texto,resultado}))}];
  const atualizado=real.gerarPlanoClinicoHMAKineSys().hipoteses.find(x=>x.id===h.id&&x.regiaoId===h.regiaoId);
  assert.ok(atualizado,'um exame registrado não pode desaparecer');
  assert.strictEqual(atualizado.exameAtual.respondidos,h.testes.length,`${hma}: vínculo canônico do exame ${resultado}`);
 }
}
console.log('Real-bank recorded findings linkage: 30/30 positive, negative and inconclusive combinations OK');
// O cache deve ser invalidado apenas quando os dados mudarem, inclusive exames.
leitura={local:'Joelho',sinais:[]};contexto={};historia='Dor anterior no joelho com dor no agachamento e dor nas escadas.';
achados=[examinar('patelofemoral',['positivo','positivo'])];
env.window.KineSysMotorClinico3.atualizar(true);
achados=[examinar('patelofemoral',['negativo','negativo'])];
assert.strictEqual(env.window.KineSysMotorClinico3.atualizar().hipoteses.find(h=>h.id==='patelofemoral').exameAtual.situacao,'achados_desfavoraveis','resultado alterado precisa invalidar o cache');
env.window.obterEstadoRegiao=()=>({hipotesesDescartadas:['cluster::patelofemoral']});
assert.ok(!env.window.gerarPlanoClinicoHMAKineSys().hipoteses.some(h=>h.id==='patelofemoral'),'restaurar rascunho deve conservar hipótese descartada');

// Biblioteca científica: reconhecimento real, negações e conexão com os achados canônicos.
examesReais=[];
for(const arquivo of ['database/regioes/quadril-ext-1.0.0.js','database/regioes/tornozelo_pe-ext-1.0.0.js'])vm.runInContext(fs.readFileSync(arquivo,'utf8'),real);
const casosCientificos=[
 ['Síndrome de encarceramento do escapular dorsal.','neuropatia_dorsal_escapular'],
 ['Dor na borda medial da escápula com fraqueza dos romboides e retração escapular fraca.','neuropatia_dorsal_escapular'],
 ['Lesão do nervo torácico longo com escápula alada e fraqueza do serrato anterior.','neuropatia_toracico_longo'],
 ['Ombro caído após biópsia cervical, com fraqueza e atrofia do trapézio.','neuropatia_acessorio_espinal'],
 ['Dor intensa no ombro seguida de fraqueza, hipótese de Parsonage Turner.','amiotrofia_neuralgica'],
 ['Escápula crepitante com crepitação dolorosa e estalido doloroso na escápula.','sindrome_escapula_crepitante'],
 ['Síndrome glútea profunda, dor profunda glútea que piora sentado.','deep_gluteal'],
 ['Queimação na planta do pé com parestesia plantar e dor no maléolo medial.','tunel_tarsal_neural']
];
for(const [hma,id] of casosCientificos){
 hmaReal=hma;examesReais=[];const p=real.gerarPlanoClinicoHMAKineSys(),h=p.hipoteses.find(h=>h.id===id);
 assert.ok(h,`${hma}: faltou ${id}; atuais ${p.hipoteses.map(h=>h.id)}`);
 assert.ok(h.item.evidencia&&h.item.nivelEvidencia,'fontes e limitações precisam acompanhar o item');
 assert.ok(!h.item.limiar&&!h.item.regraConfirmacao,'neuropatia não recebe cluster confirmatório inventado');
 examesReais=[{id:h.id,regiaoId:h.regiaoId,grupo:h.grupo,achados:h.testes.map(texto=>({texto,resultado:'positivo'}))}];
 const revisto=real.gerarPlanoClinicoHMAKineSys().hipoteses.find(x=>x.id===id);
 assert.strictEqual(revisto.exameAtual.respondidos,h.testes.length,'novos exames precisam integrar os resultados e o laudo');
}
examesReais=[];hmaReal='Dor no ombro ao elevar o braço. Nega encarceramento do nervo escapular dorsal. Nega fraqueza dos romboides.';
assert.ok(!real.gerarPlanoClinicoHMAKineSys().hipoteses.some(h=>h.id==='neuropatia_dorsal_escapular'),'nome negado não deve promover a hipótese');
hmaReal='Dor no joelho ao agachar. Minha mãe tem encarceramento do nervo escapular dorsal.';
assert.ok(!real.gerarPlanoClinicoHMAKineSys().hipoteses.some(h=>h.id==='neuropatia_dorsal_escapular'),'condição familiar não é hipótese do paciente');
const gtpsReal=vm.runInContext('BANCO_MAPEAMENTO_CLINICO.quadril.clusters.find(x=>x.id==="gtps")',real);
assert.deepStrictEqual(Array.from(gtpsReal.regraConfirmacao.obrigatorios),[0,1],'a combinação publicada não equivale a quaisquer dois testes');
vm.runInContext(core.slice(core.indexOf('const KINESYS_META_CRITERIOS_2'),core.indexOf('function grupoDoItemKineSys')),real);
vm.runInContext(core.slice(core.indexOf('function grupoDoItemKineSys'),core.indexOf('function calcularSuficienciaInvestigacaoKineSys')),real);
const estadoGTPS={resultados:{}};
real.obterEstadoRegiao=()=>estadoGTPS;
function preencherGTPS(respostas){estadoGTPS.resultados={};respostas.forEach((r,i)=>estadoGTPS.resultados[`cluster::gtps::${i}`]=r);return real.avaliarCluster('quadril',gtpsReal);}
assert.strictEqual(preencherGTPS(['positivo','positivo','','']),'positivo','palpação e abdução resistida concordantes sustentam a combinação estudada');
assert.notStrictEqual(preencherGTPS(['negativo','negativo','positivo','positivo']),'positivo','dois itens acessórios não substituem os testes estudados');
assert.notStrictEqual(preencherGTPS(['positivo','inconclusivo','positivo','positivo']),'positivo','abdução inconclusiva não equivale a positiva');
console.log('Scientific library integration: eight patterns + negation, family attribution and published cluster boundaries OK');


/* Radar: QP e HMA devem compartilhar a triagem, com segurança por queixa. */
{
 const clinicalEngine=fs.readFileSync('src/clinical/clinical_engine-1.17.0.js','utf8');
 const inicio=clinicalEngine.indexOf('    function fatoNaoNegado232(');
 const fim=clinicalEngine.indexOf('    function fingerprintRotas23(',inicio);
 assert.ok(inicio>=0&&fim>inicio,'extrair o detector real de alertas');
 const contextoAlertas={window:{},removerAcentos:s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()};
 vm.runInNewContext(clinicalEngine.slice(inicio,fim),contextoAlertas);
 const detectar=contextoAlertas.window.detectarAlertasTextuaisHMA;
 assert.strictEqual(typeof detectar,'function');
 const cenarios=[
  ['QP com alerta de cauda equina',{hma:'',relatosQueixas:['Dor lombar com retenção urinária e anestesia em sela.']},'cauda_equina',true],
  ['Negação explícita da QP',{hma:'',relatosQueixas:['Dor lombar sem retenção urinária. Nega anestesia em sela.']},'cauda_equina',false],
  ['Alerta permanece na HMA',{hma:'Dor lombar com retenção urinária nova.'},'cauda_equina',true],
  ['Alerta em segunda queixa',{hma:'Dor lombar mecânica.',relatosQueixas:['Dor no ombro ao elevar o braço.','Dor lombar com retenção urinária.']},'cauda_equina',true],
  ['Queixas independentes não fabricam combinação',{hma:'',relatosQueixas:['Dor na panturrilha sem edema.','Edema unilateral na mão.']},'vascular_mmii',false],
  ['QP com cefaleia súbita',{hma:'',relatosQueixas:['Cefaleia súbita de intensidade máxima em segundos.']},'cefaleia_subita',true],
  ['Cefaleia sem início súbito',{hma:'',relatosQueixas:['Cefaleia habitual sem início súbito.']},'cefaleia_subita',false]
 ];
 for(const [nome,contexto,id,esperado] of cenarios){
  assert.strictEqual(detectar(contexto).some(a=>a.id===id),esperado,nome);
 }
 const inicioRadar=source.indexOf('  window.renderizarRadarHMAKineSys = function () {');
 const fimRadar=source.indexOf('\n  };',inicioRadar);
 assert.ok(inicioRadar>=0&&fimRadar>inicioRadar,'extrair o Radar existente');
 const trechoRadar=source.slice(inicioRadar,fimRadar+5);
 const capturados=[],campo={value:''},box={hidden:false,dataset:{}},lista={innerHTML:''};
 const radarEnv={
  KineSysQueixasAvaliacao:{coletar:()=>[{texto:'Dor lombar com retenção urinária.',historia:''}]},
  analisarHMAClinicaKineSys:texto=>{
   capturados.push(texto);
   return {achados:[{titulo:'Queixa',valor:'Lombar'}],alertas:[],suspeitaPrincipal:null,diferenciais:[],mencoesCondicoes:[],lacunas:[],perguntasEntrevista:[],raciocinio:null,sinais:[]};
  }
 };
 const dom={getElementById:id=>id==='paciente_hma'?campo:id==='ks20_hma_radar'?box:id==='ks20_hma_insights'?lista:null};
 const preparar=new Function('window','document','escapeHTML','VERSAO_MOTOR_HMA',trechoRadar+'\nreturn window.renderizarRadarHMAKineSys;');
 const render=preparar(radarEnv,dom,x=>String(x),'regressao');
 render();
 assert.strictEqual(capturados[0],'Dor lombar com retenção urinária.','QP isolada deve integrar o Radar');
 assert.strictEqual(campo.value,'','QP não pode sobrescrever a HMA');
 campo.value='Dor cervical há uma semana.';
 radarEnv.KineSysQueixasAvaliacao.coletar=()=>[];
 render();
 assert.strictEqual(capturados[1],campo.value,'HMA isolada deve continuar sendo analisada');
 assert.match(source,/document\.addEventListener\('kinesys:motor3-plano-atualizado'/,
  'alterar a QP deve atualizar a mesma visualização');
 console.log('Radar QP/HMA: 7 casos de segurança, 2 leituras e evento de atualização OK');
}


/* Entrevista sequencial: persistência canônica, revisão, deduplicação e isolamento. */
{
 const contextSource=fs.readFileSync('src/clinical/evaluation_context_panels-1.18.3.js','utf8');
 const from=contextSource.indexOf(' function respostasRadar(){');
 const to=contextSource.indexOf(' window.KineSysContextoAnamnese=',from);
 assert(from>=0&&to>from,'entrevista deve reutilizar o contexto estruturado existente');
 const testContext={window:{agendarAutosaveKineSys(){}},JSON};
 vm.createContext(testContext);
 vm.runInContext('let preservado={};\n'+contextSource.slice(from,to)+
   '\nthis.api={respostasRadar,registrarRadar,excluirRadar};this.serializar=()=>JSON.parse(JSON.stringify(preservado));'+
   'this.preencher=x=>{preservado=JSON.parse(JSON.stringify(x||{}));};',testContext);
 const dados={id:'pergunta:localizacao',pergunta:'Onde está a dor?',resposta:'Dor lateral no ombro direito.',contexto:'pacienteA/queixaA',regiaoId:'ombro'};
 assert(testContext.api.registrarRadar(dados),'registro válido');
 assert.strictEqual(testContext.api.respostasRadar().length,1);
 assert(testContext.api.registrarRadar({...dados,resposta:'Dor anterior no ombro direito.'}));
 assert.strictEqual(testContext.api.respostasRadar().length,1,'revisão da mesma pergunta não duplica resposta');
 assert.strictEqual(testContext.api.respostasRadar()[0].resposta,'Dor anterior no ombro direito.');
 const salvo=testContext.serializar();
 testContext.preencher({});
 assert.strictEqual(testContext.api.respostasRadar().length,0,'troca de paciente não conserva respostas');
 testContext.preencher(salvo);
 assert.strictEqual(testContext.api.respostasRadar().length,1,'resposta deve sobreviver ao JSON da avaliação');
 assert(testContext.api.excluirRadar(dados.id,dados.contexto),'revisão remove apenas o registro escolhido');
 assert.strictEqual(testContext.api.respostasRadar().length,0);
 assert(!testContext.api.registrarRadar({...dados,resposta:''}),'resposta vazia não deve ser gravada');

 const motorSource=fs.readFileSync('src/clinical/clinical_reasoning_hma-3.0.0.js','utf8');
 const p=motorSource.indexOf('    function contextoEntrevista(){');
 const q=motorSource.indexOf('    function gerarPlano(){',p);
 assert(p>=0&&q>p,'perguntas devem pertencer ao Motor 3 existente');
 let hma='Dor no ombro direito.',queixa=[{id:'q1',texto:'Dor no ombro direito.',historia:''}];
 const api={respostasRadar:()=>testContext.api.respostasRadar()};
 const ambiente={window:{KineSysQueixasAvaliacao:{coletar:()=>queixa},KineSysContextoAnamnese:api},
  document:{getElementById:id=>id==='paciente_nome'?{value:'Paciente sintético'}:id==='paciente_hma'?{value:hma}:null},
  hmaAtual:()=>hma,arr:x=>Array.isArray(x)?x:[],uniq:x=>[...new Set(x)],n:s=>String(s||'').toLowerCase().trim()};
 vm.createContext(ambiente);
 vm.runInContext(motorSource.slice(p,q)+'\nthis.chave=contextoEntrevista;this.perguntas=perguntasEntrevista;this.respostas=respostasEntrevista;',ambiente);
 const plano={perguntasEntrevista:[{texto:'Onde está a dor?'}],exame:{perguntasDirigidasCervical:['Há alteração de força?','Onde está a dor?']},
  lacunas:['Avaliar força no exame físico','Quando começaram os sintomas?']};
 const perguntas=ambiente.perguntas(plano);
 assert.strictEqual(perguntas.length,3,'perguntas idênticas não devem repetir e testes não são perguntas');
 const chaveA=ambiente.chave();
 assert(testContext.api.registrarRadar({...dados,id:perguntas[0].id,contexto:chaveA}));
 assert.strictEqual(ambiente.respostas().length,1);
 hma='Dor no joelho esquerdo.';queixa=[{id:'q2',texto:'Dor no joelho esquerdo.',historia:''}];
 assert.notStrictEqual(ambiente.chave(),chaveA,'contexto precisa mudar ao trocar queixa/HMA');
 assert.strictEqual(ambiente.respostas().length,0,'resposta antiga não pode influenciar a nova avaliação');
 console.log('Entrevista Radar: persistência, revisão, 3 perguntas e isolamento de contexto OK');
}


/* Entrevista por região e decisão de segurança vinculada ao texto atual. */
{
 const raw=fs.readFileSync('src/clinical/clinical_reasoning_hma-3.0.0.js','utf8');
 const inicio=raw.indexOf('    const PERGUNTAS_REGIONAIS=');
 const fim=raw.indexOf('    function renderEntrevista(',inicio);
 assert(inicio>=0&&fim>inicio,'catálogo regional deve permanecer no Motor 3');
 const mock={arr:x=>Array.isArray(x)?x:[],uniq:x=>[...new Set(x)],n:x=>String(x||'').toLowerCase(),
   window:{KineSysContextoAnamnese:{respostasRadar:()=>[]}},
   document:{getElementById:()=>null},hmaAtual:()=>'',respostasEntrevista:()=>[]};
 vm.createContext(mock);
 vm.runInContext(raw.slice(inicio,fim)+'\nthis.questionar=perguntasEntrevista;',mock);
 const regionais=['cervical','cefaleia','atm','ombro','lombar','joelho','quadril','tornozelo_pe','cotovelo','punho_mao','coluna_toracica'];
 for(const regiaoId of regionais){
  const perguntas=mock.questionar({regioes:[{id:regiaoId}],perguntasEntrevista:[],exame:{},lacunas:[]});
  assert(perguntas.length>=3,regiaoId+' deve ter questões de triagem e semiologia');
  assert(perguntas.some(p=>p.origem==='seguranca'),regiaoId+' sem triagem');
  assert(perguntas.some(p=>p.origem==='semiologia'),regiaoId+' sem semiologia');
  assert(perguntas.every(p=>p.regiaoId===regiaoId&&p.texto.includes('?')),regiaoId+' sem proveniência regional');
 }
 const engine=fs.readFileSync('src/clinical/clinical_engine-1.17.0.js','utf8');
 const start=engine.indexOf('    function fatoNaoNegado232('),end=engine.indexOf('    function fingerprintRotas23(',start);
 const normal=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 const hash=s=>{let h=0;for(const ch of s)h=(h*31+ch.charCodeAt(0))|0;return String(h);};
 const e={window:{},removerAcentos:normal,hashCurto232:hash};
 vm.createContext(e);
 vm.runInContext(engine.slice(start,end),e);
 const pergunta={id:'seguranca-urinaria',pergunta:'Houve alteração recente para iniciar ou controlar a urina?',tipo:'seguranca',regiaoId:'lombar'};
 const detect=arr=>e.window.detectarAlertasTextuaisHMA({hma:'Dor lombar habitual.',respostasEntrevista:arr}).map(x=>x.id);
 assert(detect([{...pergunta,resposta:'Sim'}]).some(id=>id.startsWith('revisao_entrevista_')),'sim exige revisão');
 assert(detect([{...pergunta,resposta:'Não investigado'}]).some(id=>id.startsWith('revisao_entrevista_')),'não investigado exige revisão');
 assert(detect([{...pergunta,resposta:'Não sei'}]).some(id=>id.startsWith('revisao_entrevista_')),'resposta incerta exige revisão de segurança');
 assert(!detect([{...pergunta,resposta:'Nega alterações urinárias.'}]).some(id=>id.startsWith('revisao_entrevista_')),'negação explícita não vira alerta afirmativo');
 const fpStart=engine.indexOf('    function fingerprintContextoSeguranca232(');
 const fpEnd=engine.indexOf('\n    }',fpStart)+6;
 assert(fpStart>=0&&fpEnd>fpStart);
 vm.runInContext(engine.slice(fpStart,fpEnd),e);
 const base={hma:'Dor lombar habitual.',relatosQueixas:['Dor lombar.'],respostasEntrevista:[]};
 const fpa=e.fingerprintContextoSeguranca232(base);
 assert.notEqual(e.fingerprintContextoSeguranca232({...base,relatosQueixas:['Dor lombar com retenção urinária.']}),fpa,'QP nova invalida segurança');
 assert.notEqual(e.fingerprintContextoSeguranca232({...base,respostasEntrevista:[{...pergunta,resposta:'Sim'}]}),fpa,'resposta nova invalida segurança');
 console.log('11 regiões: perguntas clínicas, triagem conservadora e fingerprint de segurança OK');
}


/* Referência clínica de triagem: casos construídos antes da execução, sem inferência de diagnóstico.
 * VA/DoD Low Back Pain CPG (2022): https://www.healthquality.va.gov/guidelines/Pain/lbp/
 * NHS National Suspected Cauda Equina Pathway (2025): https://gettingitrightfirsttime.co.uk/wp-content/uploads/2025/07/National-Suspected-Cauda-Equina-Pathway-September-2025.pdf
 * IFOMPT Cervical Framework (2023): doi:10.2519/jospt.2022.11147
 * Resultado esperado significa 'encaminhar para revisão de segurança', não doença confirmada.
 */
{
 const engine=fs.readFileSync('src/clinical/clinical_engine-1.17.0.js','utf8');
 const start=engine.indexOf('    function fatoNaoNegado232(');
 const end=engine.indexOf('    function fingerprintRotas23(',start);
 assert(start>=0&&end>start,'detector de alertas deve existir');
 const normal=x=>String(x||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 const hash=x=>String(x).length+':'+x;
 const context={window:{},removerAcentos:normal,hashCurto232:hash};
 vm.createContext(context);
 vm.runInContext(engine.slice(start,end),context);
 const casos=[
  ['CES: retenção recente','Dor lombar com retenção urinária nova.','cauda_equina',true],
  ['CES: alteração urinária precoce','Dor lombar com nova dificuldade para iniciar micção.','cauda_equina',true],
  ['CES: alteração sensitiva perineal','Dor lombar com perda de sensibilidade perineal recente.','cauda_equina',true],
  ['CES: alteração sensitiva genital','Dor lombar acompanhada de alteração da sensibilidade genital.','cauda_equina',true],
  ['CES: retenção negada','Dor lombar sem retenção urinária. Nega anestesia em sela.','cauda_equina',false],
  ['CES: hesitação negada','Dor lombar sem dificuldade para iniciar a micção.','cauda_equina',false],
  ['CES: perda sensitiva negada','Dor lombar, sem perda de sensibilidade perineal.','cauda_equina',false],
  ['Vascular: dor/edema unilateral','Dor panturrilha direita com edema unilateral.','vascular_mmii',true],
  ['Vascular: edema negado','Dor na panturrilha, mas sem edema unilateral.','vascular_mmii',false],
  ['Infecção: febre negada','Dor lombar sem febre, sem infecção.','infeccao_posop',false],
  ['Infecção: febre relatada','Dor após cirurgia, com febre persistente.','infeccao_posop',true],
  ['Cefaleia: início explosivo','Cefaleia súbita, intensidade máxima em segundos.','cefaleia_subita',true],
  ['Cefaleia: início súbito negado','Cefaleia recorrente sem início súbito.','cefaleia_subita',false],
  ['Cefaleia: fala alterada','Cefaleia nova com fala enrolada.','cefaleia_neurologica',true],
  ['Cefaleia: fala e fraqueza negadas','Cefaleia sem fala enrolada e sem fraqueza.','cefaleia_neurologica',false],
  ['Cervical: perda de destreza','Dor cervical e perda progressiva de destreza manual.','mielopatia_cervical',true],
  ['Cervical: perda de destreza negada','Dor cervical sem desequilíbrio e sem perda de destreza.','mielopatia_cervical',false],
  ['Cardiovascular: esforço e sintomas autonômicos','Dor no ombro esquerdo ao esforço, acompanhada de pressão no peito e suor frio.','possivel_isquemia_cardiaca_referida',true],
  ['Cardiovascular: sintomas autonômicos negados','Dor no ombro após exercício. Nega suor frio, pressão no peito e falta de ar.','possivel_isquemia_cardiaca_referida',false],
  ['Respiratório: falta de ar','Dor torácica e falta de ar.','tep',true],
  ['Respiratório: falta de ar negada','Dor torácica sem falta de ar.','tep',false],
  ['CES: nova dificuldade para urinar','Dor lombar e dificuldade nova para urinar.','cauda_equina',true],
  ['CES: jato urinário enfraquecido','Dor lombar e jato urinário enfraqueceu recentemente.','cauda_equina',true],
  ['CES: perda sensação vesical','Dor lombar e perda recente da sensação de bexiga cheia.','cauda_equina',true],
  ['CES: dormência genital','Dor lombar e dormência genital recente.','cauda_equina',true],
  ['CES: dormência no períneo','Dor lombar e dormência no períneo desde ontem.','cauda_equina',true],
  ['CES: incontinência nova','Dor lombar e incontinência urinária nova.','cauda_equina',true],
  ['CES: perda de controle vesical','Dor lombar e perda do controle da bexiga.','cauda_equina',true],
  ['CES: dificuldade urinária negada','Dor lombar. Nega dificuldade para urinar.','cauda_equina',false],
  ['CES: dormência genital negada','Dor lombar sem dormência na região genital.','cauda_equina',false],
  ['Cefaleia: diplopia e disartria','Cefaleia nova com visão dupla e disartria.','cefaleia_neurologica',true],
  ['Cefaleia: alteração neurológica negada','Cefaleia recorrente sem visão dupla ou alteração da fala.','cefaleia_neurologica',false],
  ['Quadril: febre negada','Dor no quadril. Nega febre e mal-estar.','infeccao_posop',false],
  ['Quadril: febre presente','Dor no quadril. Febre e calafrios.','infeccao_posop',true],
  ['Cefaleia cervical: ptose','Cefaleia nova com ptose palpebral e pupila menor.','vascular_cervical_rastreamento',true],
  ['Cefaleia cervical: ptose negada','Cefaleia nova sem ptose ou alteração pupilar.','vascular_cervical_rastreamento',false],
  ['Respiratório: dispneia negada','Dor na região torácica com respiração profunda, nega falta de ar.','tep',false]
 ];
 let TP=0,TN=0,FP=0,FN=0;
 for(const [nome,hma,id,esperado] of casos){
  const alerta=context.window.detectarAlertasTextuaisHMA({hma}).some(a=>a.id===id);
  if(esperado&&alerta)TP++;
  else if(esperado&&!alerta)FN++;
  else if(!esperado&&alerta)FP++;
  else TN++;
  assert.strictEqual(alerta,esperado,nome);
 }
 assert.equal(TP+TN+FP+FN,casos.length);
 assert.equal(FN,0,'nenhum cenário prioritário pode falhar silenciosamente');
 assert.equal(FP,0,'negativas não podem disparar alerta afirmado');
 console.log('Qualidade da triagem de referência: 37/37 casos; TP='+TP+' TN='+TN+' FP='+FP+' FN='+FN+' (amostra artificial, NÃO sensibilidade clínica)');
}
