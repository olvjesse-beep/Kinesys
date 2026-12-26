// Regressões da auditoria. Dados sintéticos; nenhum acesso ao banco ou navegador.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const read=p=>fs.readFileSync(p,'utf8');
const design=read('src/core/design_system-1.20.1.js');
function fn(source,name){
 const start=source.search(new RegExp('(?:async )?function '+name+'\\('));assert(start>=0,name);
 const rest=source.slice(start),next=rest.slice(rest.indexOf('{')+1).search(/\n(?:async )?function \w+\(/);
 return next<0?rest:rest.slice(0,rest.indexOf('{')+1+next);
}
function node(){return {textContent:'',innerHTML:'',attributes:{},setAttribute(k,v){this.attributes[k]=v;},removeAttribute(k){delete this.attributes[k];}};}
async function navigation(){
 const start=design.indexOf('  function installRouteAnnouncements()'),end=design.indexOf("\n  document.addEventListener('keydown'",start);
 const nodes={ks_route_status:node(),ks_page_title:{...node(),focus(){this.focused=(this.focused||0)+1;}}},pending={},raf=[];
 let active='';
 for(const id of ['a','b','c'])nodes[id]={classList:{contains:()=>active===id},querySelector:()=>null};
 const env={document:{getElementById:id=>nodes[id]},requestAnimationFrame:callback=>raf.push(callback),window:{navegarPara:id=>new Promise(resolve=>pending[id]=resolve)}};
 vm.runInNewContext(design.slice(start,end)+'\ninstallRouteAnnouncements();',env);
 const first=env.window.navegarPara('a');const second=env.window.navegarPara('b');
 active='b';nodes.ks_page_title.textContent='Configurações';pending.b(true);await second;
 active='b';pending.a(true);await first;raf.splice(0).forEach(callback=>callback());
 assert.equal(nodes.ks_route_status.textContent,'Configurações','a resposta anterior não pode anunciar outra rota');
 assert.equal(nodes.ks_page_title.focused,1);
 const cancelled=env.window.navegarPara('c');pending.c(false);assert.equal(await cancelled,false);raf.splice(0).forEach(callback=>callback());assert.equal(nodes.ks_page_title.focused,1);
}
async function team(){
 const source=read('src/admin/team_management_core-1.0.0.js'),tbody=node(),requests=[];
 const env={document:{getElementById:()=>tbody},CAMPOS_PUBLICOS_PERFIL:'id,nome',usuarioLogado:{id:'u',clinica_id:'c'},_supabase:{from:()=>({select:()=>new Promise(resolve=>requests.push(resolve))})}};
 vm.runInNewContext('let equipeListaRevisao=0;\n'+fn(source,'carregarListaEquipe'),env);
 const first=env.carregarListaEquipe();assert.match(tbody.innerHTML,/Carregando/);
 requests.shift()({error:{message:'Falha sintética'}});await first;
 assert.match(tbody.innerHTML,/Não foi possível/);assert.match(tbody.innerHTML,/Tentar novamente/);assert.doesNotMatch(tbody.innerHTML,/Nenhum/);
 const retry=env.carregarListaEquipe();requests.shift()({data:[],error:null});await retry;assert.match(tbody.innerHTML,/Nenhum usuário/);
 const old=env.carregarListaEquipe(),current=env.carregarListaEquipe();const [finishOld,finishCurrent]=requests.splice(0);
 finishCurrent({error:{message:'Falha atual'}});await current;finishOld({data:[]});await old;assert.match(tbody.innerHTML,/Não foi possível/);
 const changed=env.carregarListaEquipe();env.usuarioLogado.clinica_id='outra';const previous=tbody.innerHTML;requests.shift()({data:[]});await changed;assert.equal(tbody.innerHTML,previous,'resposta de outra clínica não altera a tela');
}
async function finance(){
 const source=read('src/finance/pendencias_financeiras-1.19.0.js');
 const ids=['financeiro_pendencias_count','fin_pen_stat_ativos','fin_pen_stat_cobrar','fin_pen_stat_atender','fin_pen_stat_renovar','fin_pen_stat_semhorario','financeiro_pendencias_lista','financeiro_pendencias_feedback'];
 const nodes=Object.fromEntries(ids.map(id=>[id,node()]));let rejectLoad;
 const env={console:{error(){}},Date,document:{getElementById:id=>nodes[id]},financeiroPendenciasCache:[],financeiroPendenciasCarregando:false,financeiroPendenciasUltimaCarga:0,financeiroPendenciasAvisoParcial:'',carregarDadosPendenciasFinanceiras:()=>new Promise((resolve,reject)=>rejectLoad=reject),construirPendenciasPorPaciente:()=>[],renderizarPendenciasFinanceiras(){}};
 for(const name of ['atualizarResumoPendenciasFinanceiras','marcarPendenciasNaoConfirmadas','carregarPendenciasFinanceiras'])vm.runInNewContext(fn(source,name),env);
 const pending=env.carregarPendenciasFinanceiras(true);assert.equal(nodes.financeiro_pendencias_count.textContent,'—');
 rejectLoad(new Error('offline sintético'));await pending;assert.equal(nodes.financeiro_pendencias_count.textContent,'—');assert.match(nodes.financeiro_pendencias_lista.innerHTML,/Falha/);
 const errorMarkup=nodes.financeiro_pendencias_lista.innerHTML;
 vm.runInNewContext(fn(source,'renderizarPendenciasFinanceiras'),env);
 env.renderizarPendenciasFinanceiras();assert.equal(nodes.financeiro_pendencias_lista.innerHTML,errorMarkup,'filtrar após erro não exibe cache como resposta confirmada');
 env.renderizarPendenciasFinanceiras=()=>{};
 env.carregarDadosPendenciasFinanceiras=async()=>({pacientes:[],planos:[],pagamentos:[],usos:[],agendamentos:[]});await env.carregarPendenciasFinanceiras(true);
 assert.equal(nodes.financeiro_pendencias_count.textContent,'0');assert.equal(nodes.financeiro_pendencias_count.attributes['aria-label'],undefined);assert.match(nodes.financeiro_pendencias_feedback.textContent,/0 pacientes/);
}
function presentation(){
 const env={};
 const clean=design.match(/    function textoLimpo\(msg\)\{[^\n]+/)[0];
 const date=design.slice(design.indexOf('    function formatarDataDiretorio('),design.indexOf('    function prepararFinanceiro('));
 vm.runInNewContext(clean+'\n'+date,env);
 for(const mark of ['⚠️','✅','🔒','🛡️','💾','📌','✓'])assert.equal(env.textoLimpo(mark+' Ação válida'),'Ação válida');
 vm.runInNewContext(design.slice(design.indexOf('    function classificar('),design.indexOf('    function toast(')),env);
 for(const [text,hint,expected] of [['Dados inválidos','aviso','aviso'],['Perfil restrito','seguranca','seguranca'],['Cadastro concluído','sucesso','sucesso'],['O registro não foi salvo','erro','erro'],['Não foi possível consultar','aviso','erro'],['Falha parcial','sucesso','sucesso']])assert.equal(env.classificar(text,hint),expected,'remover emoji não perde a prioridade de gravidade');
 assert.equal(env.textoLimpo('⚠️ 🔒 Aviso'),'Aviso');assert.equal(env.textoLimpo('Texto 🧑‍⚕️ preservado'),'Texto 🧑‍⚕️ preservado');
 assert.equal(env.formatarDataDiretorio('2026-10-23T00:00:00Z'),'23/10/2026');assert.equal(env.formatarDataDiretorio('2026-10-23'),'23/10/2026');
 const css=read('styles/interface_audit-1.0.0.css');assert.match(css,/clip-path:none!important/);assert.match(css,/flex:0 1 auto!important/);assert.match(css,/min-width:660px/);assert.match(css,/overflow-x:auto/);
 assert.match(css,/ks-report-editor\{position:static!important;min-height:0!important/,'coluna de documento não recebe deslocamento sticky');
 assert.match(css,/checkbox-pill\{flex:0 0 auto!important;white-space:nowrap!important/,'estados clínicos não partem palavras');
 const lifecycle=read('src/agenda/agenda_lifecycle-1.0.0.js');assert.doesNotMatch(lifecycle,/nav\.remove\(/);assert.match(lifecycle,/hostTopo\.appendChild\(nav\)/);assert.match(lifecycle,/hostTopo\.appendChild\(data\)/);
 const bootstrap=lifecycle.slice(lifecycle.lastIndexOf('    requestAnimationFrame(()=>{'),lifecycle.indexOf('    window.KineSysAgendaLifecycle='));
 let organized=0;vm.runInNewContext(bootstrap,{requestAnimationFrame:callback=>callback(),modoMobileAgenda:()=>true,preservarNavegacaoMobileAgenda(){organized++;},organizarControlesMobileAgenda(){organized++;},observarEstruturaMobileAgenda(){organized++;}});assert.equal(organized,3,'bootstrap mobile executa sem referência obsoleta');
 const html=read('index.html');assert.match(html,/evo_eva_avaliada/);assert.match(html,/eva_slider_evo" disabled/);assert.match(html,/value="" checked><span>Não informado/);assert.match(html,/interface_audit-1\.0\.0\.css/);
 assert.doesNotMatch(html,/\p{Extended_Pictographic}/u,'HTML de entrada não contém emojis decorativos');
 assert.match(read('src/core/script-1.18.0.js'),/eva: ev\.eva \?\? null/,'transporte não transforma ausência em zero');
}
function agendaMobilePresentation(){
 if(!process.env.JSDOM_MODULE)return; // Executado também na etapa DOM isolada obrigatória do workflow.
 const {JSDOM}=require(process.env.JSDOM_MODULE);
 const html=read('index.html').replace(/<script\b[^>]*>[\s\S]*?<\/script>/g,'');
 const dom=new JSDOM(html,{url:'http://localhost/',runScripts:'outside-only'}),w=dom.window,d=w.document;
 let mobile=true,opened=[],changed=[],frames=[];
 w.matchMedia=()=>({matches:mobile});w.requestAnimationFrame=fn=>{frames.push(fn);return frames.length;};w.setInterval=()=>1;w.clearInterval=()=>{};
 w.ResizeObserver=class{observe(){}disconnect(){}};
 d.getElementById('tela_agenda').classList.add('ativa');
 const tabs=d.createElement('div');tabs.id='ks_agenda_controls';tabs.innerHTML='<div class="ks-segmented"><button data-agenda-view="agenda_painel">Semana</button><button data-agenda-view="agenda_lista_espera">Lista de espera</button></div>';
 d.getElementById('tela_agenda').prepend(tabs);
 const data=d.getElementById('agenda_data_input'),nav=d.querySelector('.agenda-semana-nav'),parentData=data.parentElement.parentElement,parentNav=nav.parentElement;
 const voltaHoje=nav.querySelector('.btn-hoje-agenda'), botoesDesktop=[...nav.querySelectorAll(':scope > button')];
 const legenda=d.querySelector('#agenda_painel .agenda-color-legend'), origemLegenda=legenda.parentElement;
 let clicouHoje=0;
 voltaHoje.addEventListener('click',()=>{clicouHoje++;data.value='2026-11-04';w.KineSysAgendaLifecycle.limparResumoDiario();});
 data.value='2026-11-04';data.addEventListener('change',()=>changed.push(data.value));
 Object.assign(w,{agendaPeriodoVisual:'dia',AGENDA_GRADE_PASSO_MIN:10,
  agendaAgendamentosSemanaCache:[['a','08:00','08:30','Ana Martins','p1'],['b','08:00','08:30','Bruno Almeida','p1'],['c','10:00','11:00','Clara Ribeiro','p2']].map(([id,hora_inicio,hora_fim,nome,profissional_id])=>({id,hora_inicio,hora_fim,profissional_id,data:'2026-11-04',pacientes:{nome},procedimentos:{nome:'Avaliação'},equipe:{nome:profissional_id},status:'agendado'})),
  diasVisiveisDaSemana:()=>[{dataISO:'2026-11-04',data:new Date('2026-11-04T12:00:00'),diaSemana:3}],
  limitesHorariosGrade:()=>({inicio:480,fim:900}),instanteAgendaSaoPaulo:()=>({data:'2026-11-04'}),
  obterFeriadoAgenda:()=>null,janelasAgendaPara:()=>[{inicio:480,fim:720},{inicio:840,fim:900}],
  bloqueiosAgendaPara:()=>[{hora_inicio:'11:00',hora_fim:'11:30',motivo:'Ausência de teste'}],minutoDentroDeJanela:(m,j)=>j.some(x=>m>=x.inicio&&m<x.fim),bloqueioNoMinuto:(m,bs)=>m>=660&&m<690?bs[0]:null,
  intervaloEntreJanelasAgenda:m=>m>=720&&m<840?{inicio:720,fim:840}:null,intervalosEntreJanelasAgenda:()=>[{inicio:720,fim:840}],
  horaCurta:x=>String(x).slice(0,5),horaParaMinutos:x=>Number(x.slice(0,2))*60+Number(x.slice(3,5)),minutosParaHora:m=>String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0'),
  escapeHTML:x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),
  classeStatusAgenda:x=>x,classeTipoVisualAgendamentoAgenda:()=>'',iconeOrigemOnlineAgendaHTML:()=>'',iconePagamentoAgendaHTML:()=>'',iconeHorarioExtraordinarioHTML:()=>'',
  calcularFaixasSobrepostasAgenda:()=>new Map(),aplicarCoresAgenda(){},carregarCoresAgendaCompartilhadas:()=>Promise.resolve(),iniciarRelogioAgenda(){},
  abrirDetalheAgendamento:id=>opened.push(id),abrirModalAgendamento:(...args)=>opened.push(args),atualizarMarcadorAgoraAgenda(){}
 });
 const source=read('src/agenda/agenda-1.20.0.js');
 w.eval(source.slice(source.indexOf('function renderizarGradeSemanal('),source.indexOf('\nasync function renderizarPainelAgenda')));
 w.renderizarGradeSemanal(null,null,'p1');
 const slotsBloqueados=[...d.querySelectorAll('#agenda_semana_grade .agenda-celula.bloqueado')];
 assert.equal(slotsBloqueados.length,3);
 assert(slotsBloqueados.every(e=>e.title.includes('Ausência de teste')&&!e.hasAttribute('tabindex')&&!e.hasAttribute('role')));
 assert.equal(slotsBloqueados[0].querySelector('.agenda-bloqueio-texto').hidden,true);
 slotsBloqueados[0].click();assert.equal(opened.length,0);
 w.eval(read('src/agenda/agenda_lifecycle-1.0.0.js'));
 const drain=()=>{let n=0;while(frames.length&&n++<20)frames.shift()();assert(n<20,'organização converge, sem loop de frames');};
 w.KineSysAgendaLifecycle.activate();drain();
 const rotuloData=d.querySelector('.ks-agenda-mobile-date-value');
 assert.equal(rotuloData.textContent,'Hoje, 4 nov');
 assert.equal(voltaHoje.hidden,true);
 assert.equal(voltaHoje.textContent,'Voltar para hoje');
 assert.equal(d.getElementById('ks_agenda_mobile_legend'),null);
 assert.equal(legenda.parentElement,origemLegenda,'Não mover nem duplicar a legenda da agenda desktop');
 assert.equal(data.closest('.input-group').nextElementSibling,botoesDesktop[2]);
 assert.equal(data.type,'date','a data deve continuar usando o seletor nativo');
 const list=d.getElementById('ks_agenda_mobile_day_list');
 assert.equal(list.hidden,false);assert.equal(list.querySelectorAll('.ks-agenda-day-action').length,2,'simultâneos permanecem acessíveis; outro profissional não entra');
 assert.match(list.textContent,/Ana Martins/);assert.doesNotMatch(list.textContent,/Clara Ribeiro/);
 assert.match(list.textContent,/Avaliação/);assert.equal(list.querySelectorAll('.ks-agenda-day-interval').length,1);
 assert.equal(list.querySelectorAll('.ks-agenda-day-block').length,1);assert.match(list.querySelector('.ks-agenda-day-block').textContent,/11:00 · Bloqueado · Ausência de teste/);
 assert(Array.from(list.querySelectorAll('.ks-agenda-day-free')).some(e=>e.textContent.startsWith('08:30')),'intervalo parcial continua acionável, além das horas cheias');
 list.querySelector('.ks-agenda-day-action').click();assert.deepEqual(opened,['a']);
 const old=list.querySelector('.ks-agenda-day-action');
 w.KineSysAgendaLifecycle.limparResumoDiario();assert.equal(list.textContent,'Atualizando agenda…');old.click();assert.deepEqual(opened,['a'],'não aciona grade anterior durante nova consulta');
 const grade=d.getElementById('agenda_semana_grade');grade.innerHTML='<div class="agenda-grade-aviso">Erro de consulta</div>';
 w.KineSysAgendaLifecycle.concluirConsultaVisual();assert.equal(list.hidden,true);assert.match(grade.textContent,/Erro de consulta/);
 w.agendaPeriodoVisual='dia';w.renderizarGradeSemanal(null,null,'p2');w.KineSysAgendaLifecycle.activate();drain();
 assert.match(list.textContent,/Clara Ribeiro/);assert.doesNotMatch(list.textContent,/Ana Martins/,'troca de profissional não reaproveita cartão');
 old.click();assert.deepEqual(opened,['a'],'nó antigo desconectado não abre outro atendimento');
 d.querySelector('#ks_agenda_mobile_days [data-data="2026-11-05"]').click();assert.deepEqual(changed,['2026-11-05']);
 w.KineSysAgendaLifecycle.limparResumoDiario();
 assert.equal(rotuloData.textContent,'05/11/2026','a data visível acompanha a seleção enquanto a grade carrega');
 assert.equal(voltaHoje.hidden,false);voltaHoje.click();
 assert.equal(clicouHoje,1);assert.equal(voltaHoje.hidden,true);assert.equal(rotuloData.textContent,'Hoje, 4 nov');
 w.KineSysAgendaLifecycle.concluirConsultaVisual();
 w.agendaPeriodoVisual='semana';w.renderizarGradeSemanal(null,null,'p1');w.KineSysAgendaLifecycle.activate();drain();assert.equal(list.hidden,true,'Semana mantém grade canônica');
 mobile=false;w.KineSysAgendaLifecycle.activate();drain();
 assert.equal(data.parentElement.parentElement,parentData);assert.equal(nav.parentElement,parentNav);
 assert.equal(d.querySelector('.ks-agenda-mobile-date-value'),null);
 assert.equal(voltaHoje.hidden,false);assert.equal(voltaHoje.textContent,'Hoje');
 assert.deepEqual([...nav.querySelectorAll(':scope > button')],botoesDesktop);
 assert.equal(legenda.parentElement,origemLegenda);
 assert.equal(d.getElementById('ks_agenda_mobile_order'),null);assert.equal(d.getElementById('ks_agenda_mobile_day_list'),null,'desktop não recebe lista nem controles novos');
 w.KineSysAgendaLifecycle.destroy();dom.window.close();
 console.log('agenda_mobile: OK (Dia/Semana, simultâneos, origem canônica, carga/erro, troca de escopo, data e restauração desktop)');
}
function evaluationLayoutSettles(){
 if(!process.env.JSDOM_MODULE)return;
 const {JSDOM}=require(process.env.JSDOM_MODULE);
 const dom=new JSDOM('<section id="tela_avaliacao"><div id="subtela_mapeamento"></div></section>',{runScripts:'outside-only'});
 const w=dom.window,d=w.document,root=d.getElementById('subtela_mapeamento');
 const mutations=new w.MutationObserver(()=>{});
 mutations.observe(root,{subtree:true,attributes:true,attributeFilter:['style']});
 let atualizar;
 w.MutationObserver=class{constructor(callback){atualizar=callback;}observe(){}};
 const source=read('src/clinical/evaluation_workspace-1.17.0.js');
 w.eval(source.slice(source.lastIndexOf('\n(function(){')));
 root.innerHTML='<div class="ks-pd-exam-grid"><details class="ks-pd-exam-summary" aria-label="Resumo do exame"></details></div><div><aside><h3>Resumo do exame</h3></aside></div>';
 atualizar();
 const grade=root.querySelector('.ks-pd-exam-grid'),resumo=grade.firstElementChild,painel=root.querySelector('aside');
 assert.equal(grade.style.display,'block');
 assert.equal(painel.parentElement.style.display,'block');
 assert.equal(resumo.style.position,'static');
 assert.equal(painel.style.position,'static');
 assert(mutations.takeRecords().length>0);
 atualizar();
 assert.equal(mutations.takeRecords().length,0,'o callback de layout não pode realimentar o próprio observador');
 painel.style.position='sticky';
 mutations.takeRecords();
 atualizar();
 assert.equal(painel.style.position,'static','uma alteração externa ainda é corrigida');
 mutations.takeRecords();
 atualizar();
 assert.equal(mutations.takeRecords().length,0,'o layout deve voltar a estabilizar após a correção');
 mutations.disconnect();
 w.close();
}
function evaluationSingleHma(){
 if(!process.env.JSDOM_MODULE)return;
 const {JSDOM}=require(process.env.JSDOM_MODULE);
 const dom=new JSDOM(read('screens/tela_avaliacao.html'),{runScripts:'outside-only'});
 const w=dom.window,d=w.document;
 try{
  w.eval(read('src/clinical/evaluation_context_panels-1.18.3.js'));
  d.dispatchEvent(new w.Event('DOMContentLoaded'));
  const queixas=w.KineSysQueixasAvaliacao;
  const principal={id:'ombro',texto:'Dor no ombro direito',historia:'Começou há dois dias.\nLimita elevar o braço.',principal:true};
  const secundaria={id:'joelho',texto:'Dor no joelho esquerdo',historia:'',principal:false};
  const hma=d.getElementById('paciente_hma');
  const marcar=d.getElementById('ks_queixas_multiplas');
  const adicionais=d.getElementById('ks_queixas_adicionais');
  assert.equal(adicionais.hidden,true);
  assert.equal(marcar.closest('.ks-queixas-linha'),adicionais.closest('.ks-queixas-linha'));
  marcar.click();
  assert.equal(adicionais.hidden,false);
  assert.equal(adicionais.querySelectorAll('[data-queixa-texto]').length,1);
  assert.equal(d.activeElement,adicionais.querySelector('[data-queixa-texto]'));
  marcar.click();
  assert.equal(adicionais.hidden,true);
  assert.equal(queixas.coletar().length,0);
  hma.value='Relato original da avaliação.';
  queixas.preencher([principal,secundaria]);
  assert.equal(d.querySelector('.hma-entry-card').querySelectorAll('textarea').length,1);
  assert.equal(hma.value,'Relato original da avaliação.');
  assert.deepEqual(JSON.parse(JSON.stringify(queixas.coletar())),[principal,secundaria]);
  const detalhes=d.getElementById('ks_hma_detalhes_salvos');
  assert.equal(detalhes.hidden,false);
  assert.equal(detalhes.querySelector('li p').textContent,principal.historia);
  assert.equal(d.getElementById('paciente_hma_ajuda').hidden,false);
  w.confirm=()=>false;
  marcar.click();
  assert.equal(marcar.checked,true,'cancelar remoção preserva a seleção');
  assert.equal(adicionais.querySelector('[data-queixa-texto]').value,secundaria.texto);
  d.querySelectorAll('[data-queixa-principal]')[1].click();
  assert.equal(queixas.coletar()[1].historia,principal.historia,'mudar a ordem mantém o relato da queixa original');
  w.confirm=()=>true;
  marcar.click();
  assert.equal(adicionais.hidden,true);
  assert.deepEqual(JSON.parse(JSON.stringify(queixas.coletar())),[{...secundaria,principal:true}]);
  queixas.preencher();
  assert.equal(queixas.coletar().length,0);
  assert.equal(detalhes.hidden,true);
  assert.equal(detalhes.querySelectorAll('li').length,0);
 }finally{w.close();}
}
(async()=>{presentation();await navigation();await team();await finance();agendaMobilePresentation();evaluationLayoutSettles();evaluationSingleHma();console.log('interface_audit_regression: OK (rotas concorrentes, erro/vazio/carga, Unicode, datas e contratos visuais)');})().catch(error=>{console.error(error);process.exitCode=1;});
