'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const read=p=>fs.readFileSync(p,'utf8');
const source=read('src/home/home_fisioterapeuta_util-1.24.0.js');
class Element {
  constructor(tag='div'){this.tagName=tag.toUpperCase();this.children=[];this.dataset={};this.attrs={};this.listeners={};this.textContent='';this.className='';this.hidden=false;this.writes=0;
    this.classList={add:(...c)=>{this.className=[...new Set([...this.className.split(' '),...c])].join(' ');},remove:(...c)=>{this.className=this.className.split(' ').filter(x=>!c.includes(x)).join(' ');},contains:c=>this.className.split(' ').includes(c)};}
  appendChild(e){if(e.tagName==='#FRAGMENT'){for(const n of [...e.children])this.appendChild(n);return e;}e.remove();this.children.push(e);e.parentElement=this;return e;}
  append(...nodes){nodes.forEach(n=>this.appendChild(n));}
  prepend(e){this.appendChild(e);this.children.unshift(this.children.pop());}
  remove(){if(this.parentElement)this.parentElement.children=this.parentElement.children.filter(x=>x!==this);this.parentElement=null;}
  replaceChildren(...nodes){this.children.forEach(e=>e.parentElement=null);this.children=[];this.append(...nodes);this.writes++;}
  setAttribute(k,v){this.attrs[k]=v;}
  removeAttribute(k){delete this.attrs[k];}
  addEventListener(k,fn){(this.listeners[k]??=[]).push(fn);}
  click(){for(const f of this.listeners.click||[])f();}
  querySelector(s){const match=e=>s.startsWith('.')?e.classList.contains(s.slice(1)):s==='[data-ks-fisio-agenda]'?'ksFisioAgenda' in e.dataset:false;for(const e of this.children){if(match(e))return e;const n=e.querySelector(s);if(n)return n;}return null;}
}
function fixture(agendamentos=[],bloqueios=[]){
  const ids={};for(const id of ['tela_home','card_painel_fisioterapeuta','painel_fisio_resumo','painel_fisio_lista','painel_fisio_titulo'])ids[id]=new Element();
  const card=ids.card_painel_fisioterapeuta,header=new Element();header.className='card-header';const button=new Element('button');header.appendChild(button);card.append(header,ids.painel_fisio_lista);
  const events={},windowEvents={};let active='tela_login',queries=0,rpcs=0,gate=null,fail=false;
  const doc={readyState:'loading',visibilityState:'visible',getElementById:id=>ids[id]||null,createElement:t=>new Element(t),createDocumentFragment:()=>new Element('#fragment'),addEventListener:(n,f)=>(events[n]??=[]).push(f),removeEventListener:()=>{},dispatchEvent:e=>{for(const f of events[e.type]||[])f(e);},querySelector:s=>s==='.tela.ativa'?{id:active}:null};
  const ctx={Date:class extends Date{constructor(...a){super(...(a.length?a:['2026-09-15T11:00:00Z']));}},console,document:doc,CustomEvent:class{constructor(type,options={}){this.type=type;this.detail=options.detail;}},usuarioLogado:{id:'test',clinica_id:'clinic',tipo:'FISIOTERAPEUTA'},obterPacientesSalvos:async()=>[],addEventListener:(n,f)=>(windowEvents[n]??=[]).push(f),removeEventListener:()=>{},setTimeout:()=>{throw Error('unexpected lifecycle timeout');},setInterval:()=>{throw Error('unexpected polling');},_supabase:{rpc:async()=>{rpcs++;if(gate)await gate;if(fail)throw Error('offline');return {data:{perfil_id:'test',clinica_id:'clinic',profissionais:[{id:'test'}],bloqueios,horarios:Array.from({length:7},(_,dia_semana)=>({dia_semana,hora_inicio:'00:00',hora_fim:'23:59'}))}};},from:()=>{
    queries++;
    let registros=agendamentos;
    const q={select:()=>q,eq:(campo,valor)=>{registros=registros.filter(a=>a[campo]===valor);return q;},order:()=>q,then:(resolve,reject)=>Promise.resolve({data:registros}).then(resolve,reject)};
    return q;
  }}};ctx.window=ctx;vm.createContext(ctx);vm.runInContext(source,ctx);
  return {ctx,ids,button,events,windowEvents,setGate:p=>gate=p,setFail:v=>fail=v,counts:()=>({queries,rpcs,writes:ids.painel_fisio_lista.writes}),activate:id=>{active=id;ids.tela_home.className=id==='tela_home'?'ativa':'';doc.dispatchEvent({type:'kinesys:tela-ativada',detail:{id}});},settle:async()=>{for(let i=0;i<30;i++)await Promise.resolve();}};
}

async function testarCancelamentos(){
  const linha=(id,inicio,fim,status,extra={})=>({id,data:'2026-09-15',clinica_id:'clinic',profissional_id:'test',hora_inicio:inicio,hora_fim:fim,status,pacientes:{nome:id},...extra});
  const agenda=[
    linha('cancelado-substituido','08:00:00','09:00:00','cancelado'),
    linha('confirmado','08:00','08:30:00','confirmado'),
    linha('simultaneo','08:00:00','08:20:00','agendado'),
    linha('cancelado-mantido','09:00:00','10:00:00','cancelado'),
    linha('outra-hora','09:30:00','10:30:00','agendado'),
    linha('outro-profissional','09:00:00','10:00:00','agendado',{profissional_id:'outro'}),
    linha('outro-dia','09:00:00','10:00:00','agendado',{data:'2026-09-16'}),
    linha('cancelado-substituido-por-realizado','10:30:00','11:30:00','cancelado'),
    linha('realizado','10:30:00','11:30:00','atendido'),
    linha('outro-cancelado','11:30:00','12:00:00','cancelado')
  ];
  const original=JSON.stringify(agenda);
  const f=fixture(agenda);f.activate('tela_home');await f.settle();
  const linhas=f.ids.painel_fisio_lista.children;
  assert.deepEqual(linhas.map(row=>row.dataset.agendamentoId).filter(Boolean).sort(),['cancelado-mantido','confirmado','outra-hora','outro-cancelado','realizado','simultaneo']);
  const cancelado=linhas.find(row=>row.dataset.agendamentoId==='cancelado-mantido');
  assert(cancelado.classList.contains('is-cancelled'));
  assert.equal(cancelado.querySelector('.ks-fisio-day-status').textContent,'Cancelado');
  const faixasLivres=linhas.filter(row=>row.classList.contains('is-free')).map(row=>row.querySelector('.ks-fisio-day-category').textContent);
  assert.equal(cancelado.querySelector('.ks-fisio-day-detail').textContent,'Atendimento cancelado · horário livre 09:00–09:30');
  assert.deepEqual(faixasLivres,['08:30–09:00','10:30–11:30','12:00–13:00'],'somente os trechos fora dos cancelamentos continuam em linhas próprias (janela de 5 horas)');
  assert.match(f.ids.painel_fisio_resumo.textContent,/6\satendimentos/,'o resumo também omite os cancelamentos substituídos');
  assert.equal(JSON.stringify(agenda),original,'a filtragem é somente de apresentação');
  agenda[1]={...agenda[1],status:'cancelado'};
  agenda[2]={...agenda[2],status:'cancelado'};
  await f.ctx.KineSysMeuDiaClinico.refresh();
  assert(f.ids.painel_fisio_lista.children.some(row=>row.dataset.agendamentoId==='cancelado-substituido'),'se nenhum substituto permanecer, o cancelamento volta a aparecer');

  const agendaHorarioExato=[
    linha('primeiro','08:00:00','09:00:00','agendado'),
    linha('cancelado-09','09:00:00','10:00:00','cancelado'),
    linha('proximo','10:00:00','11:00:00','confirmado'),
    linha('ultimo','11:00:00','12:00:00','agendado')
  ];
  const horarioExato=fixture(agendaHorarioExato);
  horarioExato.activate('tela_home');await horarioExato.settle();
  const listaExata=horarioExato.ids.painel_fisio_lista.children;
  assert.equal(listaExata.length,5,'quatro atendimentos e o trecho livre do fim da janela de 5 horas');
  assert.equal(listaExata.filter(row=>row.dataset.agendamentoId==='cancelado-09').length,1,'o horário cancelado e livre aparece somente uma vez');
  assert.equal(listaExata.filter(row=>row.classList.contains('is-free')).map(row=>row.querySelector('.ks-fisio-day-category').textContent).join(),'12:00–13:00','o cancelamento livre não vira uma segunda linha livre');
  const canceladoExato=listaExata.find(row=>row.dataset.agendamentoId==='cancelado-09');
  assert.equal(canceladoExato.querySelector('.ks-fisio-day-detail').textContent,'Atendimento cancelado · horário livre 09:00–10:00');
  assert.match(horarioExato.ids.painel_fisio_resumo.textContent,/2\shorários\slivres/,'o resumo preserva a disponibilidade exibida na linha do cancelamento');

  const horarioBloqueado=fixture(agendaHorarioExato,[{data:'2026-09-15',hora_inicio:'09:00',hora_fim:'10:00'}]);
  horarioBloqueado.activate('tela_home');await horarioBloqueado.settle();
  const canceladoBloqueado=horarioBloqueado.ids.painel_fisio_lista.children.find(row=>row.dataset.agendamentoId==='cancelado-09');
  assert.equal(canceladoBloqueado.querySelector('.ks-fisio-day-detail').textContent,'Atendimento cancelado','um cancelamento em horário bloqueado não promete disponibilidade');
}
(async()=>{
  await testarCancelamentos();
  const f=fixture();f.activate('tela_home');await f.settle();
  assert.deepEqual(f.counts(),{queries:1,rpcs:1,writes:1});
  assert.equal(f.ids.painel_fisio_lista.children.length,1,'zero appointments yields exactly one free interval');
  for(let i=0;i<20;i++){
    f.activate('tela_agenda');await f.settle();const before=f.counts(),row=f.ids.painel_fisio_lista.children[0];
    f.activate('tela_home');await f.settle();assert.deepEqual(f.counts(),before,'Agenda → Home must do zero queries and zero renders');assert.equal(f.ids.painel_fisio_lista.children[0],row,'same DOM snapshot retained');assert.equal(f.ids.painel_fisio_lista.children.length,1);
  }
  let before=f.counts();f.button.click();await f.settle();assert.equal(f.counts().queries,before.queries+1);assert.equal(f.counts().writes,before.writes+1);assert.equal(f.ids.painel_fisio_lista.children.length,1);
  vm.runInContext(read('src/core/operational_resume_refresh-1.0.0.js'),f.ctx);
  before=f.counts();for(const e of ['blur','focus','pageshow'])for(const fn of f.windowEvents[e]||[])fn({persisted:true});for(const fn of f.events.visibilitychange||[])fn();await f.settle();assert.deepEqual(f.counts(),before,'focus/blur/pageshow on Home do not refresh snapshot');
  const reloaded=fixture();reloaded.activate('tela_home');await reloaded.settle();assert.equal(reloaded.counts().writes,1,'reload loads once');
  const slow=fixture();let release;slow.setGate(new Promise(r=>release=r));slow.activate('tela_home');slow.activate('tela_agenda');slow.activate('tela_home');release();await slow.settle();assert.equal(slow.counts().writes,1,'stale initial response cannot overwrite Agenda snapshot');
  const failure=fixture();failure.setFail(true);failure.activate('tela_home');await failure.settle();const failed=failure.counts();failure.activate('tela_home');await failure.settle();assert.deepEqual(failure.counts(),failed,'Home navigation is not an implicit retry');failure.setFail(false);await failure.ctx.KineSysMeuDiaClinico.refresh();assert.equal(failure.counts().writes,1,'manual refresh recovers');
  const core=read('src/core/script-1.18.0.js'),resume=read('src/core/operational_resume_refresh-1.0.0.js'),polish=read('src/home/home_profissional_polish-1.0.0.js');
  for(const s of [core,resume,polish])assert.doesNotMatch(s,/carregarPainelFisioterapeuta|painel_fisio_lista|KineSysMeuDiaClinico/);
  assert.doesNotMatch(resume,/navegarPara|MutationObserver|setInterval/);assert.doesNotMatch(polish,/MutationObserver|setTimeout|dedupe|removerDuplicatas/);
  assert.match(source,/lista\.replaceChildren\(fragmento\)/);assert.doesNotMatch(source,/window\.carregarPainelFisioterapeuta/);
  assert.match(source,/const pacienteAtual=String\(atual\?\.paciente_id\|\|''\)\.trim\(\);/,'session sequence identifies the current patient');
  assert.match(source,/pacienteAtual && String\(r\?\.paciente_id\|\|''\)\.trim\(\)===pacienteAtual &&/,'session sequence cannot mix completed appointments from different patients');
  assert.match(source,/criarBotao\('Análise da evolução','btn-secondary ks-fisio-analysis-btn'/,'each clinical appointment keeps a patient evolution analysis action');
  assert.match(source,/function pontosEvolucaoPaciente\(paciente\)/,'patient evolution chart derives its series from the selected patient only');
  assert.match(source,/av\?\.evaInicial!==undefined\?av\.evaInicial:av\?\.eva_inicial/,'evolution analysis preserves the initial assessment EVA');
  assert.match(source,/evolucoesPaciente\(paciente\)\.forEach/,'evolution analysis includes recorded follow-up EVA values');
  const dashboard=read('src/home/home_profissional_dashboard-1.0.0.js');
  assert.match(dashboard,/apoio\.id='ks_prof_home_support'/,'professional Home keeps a dedicated support column');
  assert.match(dashboard,/ks-prof-priorities-card/,'professional Home keeps priorities beside the clinical day');
  assert.match(dashboard,/e\.detail\?\.id==='tela_home'\)atualizar\(\)/,'professional Home rebuilds its approved two-column composition whenever the screen opens');
  assert.match(dashboard,/eyebrow\.textContent='ÂNCORA CLÍNICA'/,'professional Home keeps the selected visual direction');
  assert.doesNotMatch(dashboard,/\bicone\(/,'professional Home cannot depend on an undefined icon helper during composition');
  // 12/12/2026: a caixa "Mensagens por WhatsApp" foi retirada do sistema a pedido do usuário.
  assert.doesNotMatch(dashboard,/ks-prof-whatsapp-messages|Mensagens por WhatsApp|card_crm/,'a caixa de mensagens por WhatsApp não volta ao Início');
  assert.doesNotMatch(read('index.html'),/id="card_crm"|enviarWhatsApp\(/,'o Início não traz mais a caixa de envio rápido por WhatsApp');
  assert.doesNotMatch(read('src/home/home_fisioterapeuta_util-1.24.0.js'),/Próximas \d horas|próximas \d horas/,'o Meu dia não repete a frase da janela de horas');
  assert.match(dashboard,/weekday:'long',day:'2-digit',month:'long',year:'numeric'/,'professional Home date matches the approved visual with year');
  const dashboardCss=read('styles/home_profissional_dashboard-1.0.0.css');
  assert.match(dashboardCss,/\.is-cancelled :is\(\.ks-fisio-day-patient-name,\.ks-fisio-day-status\)\{color:/,'cancelamentos visíveis usam uma cor própria no painel');
  assert.match(dashboardCss,/\.ks-prof-home-focus\s*\{[\s\S]*grid-template-columns:/,'approved Home keeps support at left and clinical day at right');
  assert.match(dashboardCss,/\.ks-prof-home-support\s*\{[\s\S]*flex-direction:column/,'support modules remain in one unified white panel');
  const menu=read('src/ui/menu_dropdown-1.0.0.js');vm.runInContext(menu,f.ctx);assert.equal(typeof f.ctx.fecharMenu,'function');assert.doesNotThrow(()=>f.ctx.fecharMenu());
  const design=read('src/core/design_system-1.20.1.js');const handler=design.slice(design.indexOf('    function fecharConfiguracoesAgendaAoClicarFora'),design.indexOf("    document.addEventListener('click',fecharConfiguracoesAgendaAoClicarFora)"));vm.runInContext(handler,f.ctx);assert.doesNotThrow(()=>f.ctx.fecharConfiguracoesAgendaAoClicarFora({target:new Element()}),'removed Agenda controls do not throw null.contains');
  const html=read('index.html');for(const path of ['src/core/script-1.18.0.js','src/home/home_fisioterapeuta_util-1.24.0.js','src/core/operational_resume_refresh-1.0.0.js','src/ui/menu_dropdown-1.0.0.js','src/core/design_system-1.20.1.js','src/ui/screen_loader-1.25.0.js'])assert(html.split('\n').some(l=>l.includes(path)&&l.includes('meudia=20260915-owner-r1')),path+' must be cache-busted');
  assert.match(html,/home_profissional_dashboard-1\.0\.0\.css\?v=[a-z0-9-]+/,'Home visual CSS must bypass stale browser caches');
  assert.match(html,/home_profissional_dashboard-1\.0\.0\.js\?v=[a-z0-9-]+/,'Home composition JS must bypass stale browser caches');
  assert.match(design,/\$\{icon\('bell'\)\}/);assert.doesNotMatch(design,/>🔔<span/);
  console.log('PASS: 20 Home → Agenda → Home cycles; manual refresh; focus/blur/pageshow; reload; delayed response; failure/retry; sole writer; menu and detached Agenda controls; asset versions; SVG notification.');
})().catch(e=>{console.error(e);process.exitCode=1;});

