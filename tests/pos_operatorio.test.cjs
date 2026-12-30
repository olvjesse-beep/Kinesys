'use strict';
// Condução do pós-operatório (28/12/2026). Dados sintéticos; mede o software, não é validação clínica.
const assert=require('node:assert/strict'),fs=require('node:fs');
const {JSDOM}=require(process.env.JSDOM_MODULE||'jsdom');
const {carregarMotor}=require('../tools/auditoria-radar/motor.cjs');
const ler=f=>fs.readFileSync(f,'utf8').replace(/\r\n/g,'\n');
const FONTE='database/pos_operatorio_fases-1.0.0.js',MODULO='src/clinical/pos_operatorio-1.0.0.js';
const json=v=>JSON.parse(JSON.stringify(v));

/* 1. Relato: só cirurgia realizada, do próprio paciente, com o tempo dela e não o da dor. */
const m=carregarMotor(),PO=m.ambiente.KineSysPosOperatorio;
const lido=q=>{m.plano(q,{idade:50},[]);return PO.situacao().cirurgias.map(c=>[c.cirurgia.id,c.regiaoId,c.lado,c.semanas]);};
for(const [q,esperado] of [
 ['Reconstrução do LCA no joelho direito há 3 semanas. Dor no joelho direito.',[['lca','joelho','direito',3]]],
 ['Dor no joelho há 3 semanas, fiz LCA há 2 anos.',[['lca','joelho','',104]]],
 ['Fiz cirurgia de LCA há 2 anos, dor no joelho há 3 semanas.',[['lca','joelho','',104]]],
 ['Há 15 dias operou o manguito do ombro esquerdo.',[['manguito','ombro','esquerdo',2]]],
 ['Prótese total de joelho esquerdo há 6 semanas. Dor no ombro direito por usar muletas.',[['artroplastia_joelho','joelho','esquerdo',6]]],
 ['Artrodese lombar há dois meses. Dor lombar.',[['artrodese_lombar','lombar','',8]]],
 ['Nega dor após a cirurgia do joelho há 8 semanas.',[['outra','joelho','',8]]],
 ['Fratura do dedo indicador operada há 4 semanas.',[['osteossintese','punho_mao','',4]]],
 ['Médico indicou cirurgia no joelho.',[]],['Nega cirurgia no joelho.',[]],['Vai fazer artroplastia de joelho.',[]],
 ['Mãe fez prótese de quadril há 2 meses. Dor no quadril.',[]],['Lesão do LCA há 3 semanas, sem cirurgia.',[]],
 ['Cesárea há 2 meses, dor lombar.',[]],['Cirurgia cardíaca há 3 semanas, dor no ombro.',[]],['Dor no ombro há 2 meses.',[]]
])assert.deepEqual(json(lido(q)),esperado,q);

/* 2. O tempo muda o exame; hipóteses, critérios e pesos não mudam. */
const planoDe=q=>{const p=m.plano(q,{idade:40},[]);return {agora:p.exame.testesPrioritarios.map(t=>t.texto).join('|'),adiados:json(p.exame.testesAdiados||[]),hip:p.hipoteses.map(h=>[h.id,h.prioridadeOrdenacao])};};
const cedo=planoDe('Reconstrução do LCA no joelho direito há 3 semanas. Dor no joelho direito.'),tarde=planoDe('Reconstrução do LCA no joelho direito há 1 ano. Dor no joelho direito.');
assert.doesNotMatch(cedo.agora,/Lachman|hop/);assert.match(cedo.agora,/Extensão completa/);assert.match(tarde.agora,/Lachman/);assert.match(tarde.agora,/hop/);
assert(cedo.adiados.some(t=>/Lachman/.test(t.texto)&&t.adiado.texto==='A partir da 12ª semana'));assert.deepEqual(tarde.adiados,[]);
assert.deepEqual(cedo.hip.map(h=>h[0]),tarde.hip.map(h=>h[0]));
const semModulo=()=>{const guarda=m.ambiente.KineSysPosOperatorio;m.ambiente.KineSysPosOperatorio=undefined;try{return planoDe('Reconstrução do LCA no joelho direito há 3 semanas. Dor no joelho direito.');}finally{m.ambiente.KineSysPosOperatorio=guarda;}};
const sem=semModulo();assert.deepEqual(cedo.hip,sem.hip,'adiar teste não altera a prioridade das hipóteses');
assert.deepEqual([...cedo.agora.split('|'),...cedo.adiados.map(t=>t.texto)].sort(),sem.agora.split('|').sort(),'nenhum teste some: ou é de agora, ou está adiado');
const outro=planoDe('Reconstrução do LCA no joelho esquerdo há 3 semanas. Dor no joelho direito ao agachar, com estalos.');
assert.deepEqual(outro.adiados,[],'o joelho não operado é examinado normalmente');
assert.deepEqual(planoDe('Dor no joelho direito ao subir escadas.').adiados,[]);

/* A cirurgia escrita na queixa já responde à entrevista e leva à hipótese certa; antiga não responde. */
const lider=(q,r=[])=>{const p=m.plano(q,{idade:50},r),t=m.teia(p)[0];return {id:t.ranking[0]?.id,caminho:json(t.caminho||[]).length};};
for(const [q,id] of [['Reconstrução do LCA no joelho direito há 3 semanas. Dor no joelho direito.','pos_operatorio_lca'],['Prótese de joelho há 6 semanas. Dor no joelho.','pos_operatorio_artroplastia_joelho'],
 ['Reparo do manguito rotador no ombro direito há 4 semanas. Dor no ombro direito.','pos_operatorio_reparo_manguito'],['Prótese de quadril direito há 2 meses. Dor no quadril direito.','pos_operatorio_artroplastia_quadril'],
 ['Artrodese lombar há 2 meses. Dor lombar.','pos_operatorio_lombar'],['Reparo do tendão de Aquiles há 5 semanas. Dor no tornozelo.','ruptura_aquiles_pos_operatorio']])assert.equal(lider(q).id,id,q);
assert.equal(PO.respostaDoRelato('inicio',['pos_cirurgia'],'ombro'),'');
m.plano('Reconstrução do LCA no joelho há 3 anos. Dor no joelho ao correr.',{idade:30},[]);assert.equal(PO.respostaDoRelato('inicio',['pos_cirurgia'],'joelho'),'','cirurgia antiga não explica o início da queixa');

/* 3. Prazos: com fonte publicada citada, ou declarados como conservadores. */
const F=m.ambiente.KineSysPosOperatorioFases;
for(const c of F.cirurgias){assert(c.prioridade.length>=3,c.id);for(const [tipo,x] of Object.entries(c.adiar)){assert(F.tipos.some(([id])=>id===tipo),tipo);assert(Number.isInteger(x.ate)&&x.ate<=24);if(x.fonte)assert(F.fontes[x.fonte],x.fonte);}}
for(const f of Object.values(F.fontes)){assert.match(f.url,/^https:\/\//);assert(f.limite.length>20);}
const por=id=>F.cirurgias.find(c=>c.id===id).adiar;
assert.equal(por('manguito').ativa.ate,6);assert.equal(por('manguito').forca.ate,12);assert.equal(por('artroplastia_joelho').forca,undefined,'APTA recomenda força desde a primeira semana');

/* 4. Tela: sinais de alerta, carga, liberação, gravação e isolamento. */
function tela({hma='',regioes=[]}={}){
 const dom=new JSDOM('<body>'+ler('screens/tela_avaliacao.html')+'</body>',{runScripts:'outside-only'}),w=dom.window,d=w.document;
 w.hojeBrasiliaISO=()=>'2026-12-28';w.KineSysMotorClinico3={ultimoPlano:{posOperatorio:{outroLado:[]},exame:{testesAdiados:[]}},agendar(){}};
 const nucleo=ler('src/core/script-1.18.0.js'),pega=n=>nucleo.split('\n').find(l=>l.startsWith('function '+n+'('));
 w.eval(['coletarRestricoesPosOperatorias','atualizarVisibilidadeRestricoesPosOp','preencherRestricoesPosOperatorias'].map(pega).join('\n')+'\nwindow.coletar=coletarRestricoesPosOperatorias;window.preencher=preencherRestricoesPosOperatorias;window.coletarRestricoesPosOperatorias=coletarRestricoesPosOperatorias;');
 d.getElementById('paciente_hma').value=hma;w.eval(ler(FONTE));w.eval(ler(MODULO));w.KineSysPosOperatorio.renderizar();
 return {w,d,api:w.KineSysPosOperatorio,exame:()=>d.getElementById('ks_posop_exame')};
}
{
 const t=tela({hma:'Reparo do manguito no ombro direito há 4 semanas.'});
 const aviso=t.d.getElementById('ks_posop_aviso');assert(aviso&&!aviso.hidden);assert.match(aviso.textContent,/Reparo do manguito rotador \(direito\), 4 semanas/);
 aviso.querySelector('button').click();
 assert.equal(t.d.getElementById('posop_ativo').checked,true);assert.equal(t.d.getElementById('posop_procedimento').value,'Reparo do manguito rotador direito');
 assert.equal(t.d.getElementById('posop_data_cirurgia').value,'','a data exata é do profissional');
 assert.equal(t.api.motivo('Teste de Jobe','ombro').texto,'A partir da 12ª semana');assert.equal(t.api.motivo('Teste de Jobe','cervical'),null,'outra região não espera');
 assert.equal(t.api.motivo('Palpação do espaço subacromial','ombro'),null);
 // Data digitada vale mais que o relato.
 t.d.getElementById('posop_data_cirurgia').value='2026-06-01';assert.equal(t.api.motivo('Teste de Jobe','ombro'),null);
 t.d.getElementById('posop_data_cirurgia').value='2026-12-01';assert.equal(t.api.motivo('Teste de Jobe','ombro').texto,'A partir da 12ª semana');
 // Liberação do cirurgião vale mais que o prazo; sinal de alerta vale mais que a liberação.
 t.d.getElementById('posop_liberado').checked=true;assert.equal(t.api.motivo('Teste de Jobe','ombro'),null);
 const febre=[...t.d.querySelectorAll('#posop_sinais input')].find(i=>i.value==='Febre');febre.checked=true;febre.dispatchEvent(new t.w.Event('change',{bubbles:true}));
 assert.equal(t.api.motivo('Teste de Jobe','ombro').texto,'Sinal de alerta');assert.match(t.d.getElementById('posop_conduta').textContent,/cirurgião/);
 const ar=[...t.d.querySelectorAll('#posop_sinais input')].find(i=>/Falta de ar/.test(i.value));ar.checked=true;ar.dispatchEvent(new t.w.Event('change',{bubbles:true}));
 assert.equal(t.d.getElementById('posop_conduta').textContent,'Encaminhar à urgência agora.');assert.match(t.exame().querySelector('[role="alert"]').textContent,/urgência/);
 // Vai e volta no registro; a próxima avaliação começa limpa.
 const salvo=json(t.w.coletar());assert.deepEqual(salvo.sinaisAlerta,['Febre','Falta de ar ou dor no peito']);assert.equal(salvo.liberacaoTestes,'Liberados pelo cirurgião');
 t.w.preencher({});assert.equal(t.w.coletar().sinaisAlerta,undefined);assert.equal(t.w.coletar().liberacaoTestes,undefined);assert.equal(t.d.querySelectorAll('#posop_sinais input:checked').length,0);
 t.w.preencher(salvo);assert.deepEqual(json(t.w.coletar()),salvo);
 t.w.preencher({ativo:true,procedimento:'Artroplastia de joelho',statusCarga:'parcial'});assert.deepEqual(Object.keys(t.w.coletar()).filter(k=>/sinais|liberacao/.test(k)),[],'registro antigo não ganha campo');
}
{
 const t=tela();t.w.preencher({ativo:true,procedimento:'Osteossíntese de tornozelo com placa',dataCirurgia:'2025-01-10',statusCarga:'sem_carga'});
 assert.equal(t.api.motivo('Agachamento unipodal','joelho').texto,'Sem liberação de carga','sem carga vale mesmo com prazo vencido e nas outras articulações do membro');
 assert.equal(t.api.motivo('Marcha e apoio unipodal','lombar').tipo,'carga');assert.equal(t.api.motivo('Teste de Jobe','ombro'),null);
 t.d.getElementById('posop_carga').value='parcial';assert.equal(t.api.motivo('Marcha','tornozelo_pe'),null);assert.equal(t.api.motivo('Hop test','tornozelo_pe').texto,'Carga parcial');
 t.w.preencher({ativo:true,procedimento:'Artrodese lombar'});
 assert.equal(t.api.motivo('Teste de extensão-rotação reproduz a dor','lombar').texto,'Informe a data da cirurgia');
 assert.equal(t.api.motivo('SLR/Lasègue reproduz dor radicular familiar','lombar'),null,'exame neurológico não espera');
 t.w.preencher({});assert.equal(t.exame().hidden,true);
}
{
 // Cirurgia antiga sem data, citada no relato, pede a data e não trava o exame.
 const t=tela({hma:'Fez artroscopia no joelho. Dor no joelho.'});
 assert.equal(t.api.motivo('Teste de McMurray','joelho'),null);assert.match(t.d.getElementById('ks_posop_aviso').textContent,/data não informada/);
 t.d.getElementById('paciente_hma').value='<img src=x onerror=1> Dor no joelho.';t.api.renderizar();assert.equal(t.d.getElementById('ks_posop_aviso').hidden,true);
}
/* 5. Carregamento e barreira. */
const loader=ler('src/ui/screen_loader-1.25.0.js');
assert(loader.indexOf(FONTE)>0&&loader.indexOf(FONTE)<loader.indexOf(MODULO)&&loader.indexOf(MODULO)<loader.indexOf('clinical_reasoning_hma-3.0.0.js'));
assert.match(ler('.github/workflows/agenda-edit-contract.yml'),/node tests\/pos_operatorio\.test\.cjs/);
console.log('Pós-operatório: relato, prazos, alerta, carga, liberação, gravação e isolamento OK.');
