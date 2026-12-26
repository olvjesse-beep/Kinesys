/* Contexto da anamnese — índice e painel único. Move os controles originais,
 * sem clonar IDs, alterar valores canônicos ou consultar pacientes. */
(function(){
 'use strict';
 const icons={dor:'heart',saude:'heart',cirurgias:'bandage',medicamentos:'pill',exames:'photo',trabalho:'briefcase',atividade:'barbell',psicossocial:'users'};
 /* Roteiro de perguntas (20/12/2026): cada grupo vira uma pergunta numerada; os valores canônicos não mudam. */
 const perguntas={dor:"Está com dor agora?",saude:"Tem alguma doença ou hábito relevante?",cirurgias:"Já fez cirurgia ou teve trauma?",medicamentos:"Usa medicamento ou fez infiltração?",exames:"Tem exame de imagem?",trabalho:"O trabalho ou a rotina exigem o corpo?",atividade:"Pratica atividade física?",psicossocial:"Como estão o sono e o emocional?"};
 let progresso=null;
 let card,paineis=[],aberto=null,activeKey='dor',sincronizacaoTimer=null,avaliacaoAtivaRef=null,navegacao,preservado={};
 const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text)e.textContent=text;return e;};
 function icon(name){const img=el('img','context-icon');img.src='assets/vendor/tabler/'+name+'.svg';img.alt='';img.setAttribute('aria-hidden','true');return img;}
 function campos(item){return Array.from(item.details.querySelectorAll('input,select,textarea')).filter(e=>e.dataset.contextUi!=='true'&&e.type!=='hidden'&&e.id!=='chk_corticoide'&&!['exames_imagem_fonte','input_cirurgia','input_medicamento','chk_cirurgia'].includes(e.id));}
 function valores(item){
  const texts=campos(item).filter(e=>!['checkbox','radio'].includes(e.type)&&String(e.value||'').trim()).map(e=>e.tagName==='SELECT'?e.selectedOptions[0]?.textContent:String(e.value).trim()).filter(Boolean);
  const marcados=campos(item).filter(e=>e.type==='checkbox'&&e.checked).map(e=>e.closest('label')?.querySelector('span')?.textContent?.trim()||e.value);
  const tags=Array.from(item.details.querySelectorAll('#tags_cirurgias > *,#tags_medicamentos > *')).map(e=>e.dataset?.exibicao?e.dataset.exibicao+(e.dataset.dataCirurgia?' · '+e.dataset.dataCirurgia:e.dataset.dosagem?' · '+e.dataset.dosagem:''):e.textContent.replace(/[✕×]/g,'').trim());
  // Restrição pós-operatória ativa é informação da pergunta de cirurgias: impede "Não" silencioso.
  if(item.key==='cirurgias'&&document.getElementById('posop_ativo')?.checked)marcados.push('Pós-operatório com restrições');
  return [...marcados,...tags,...texts];
 }
 function estado(item){return item.radios.find(e=>e.checked)?.value||'nao_informado';}
 function setEstado(item,value){item.radios.forEach(r=>r.checked=r.value===value);}
 function mudarEstado(item,value){
  item.message.textContent='';
  if(item.key==='dor'){setEstado(item,value);atualizar(item);return true;}
  if(value!=='relata'&&valores(item).length){setEstado(item,'relata');item.message.textContent='Existem informações registradas. Revise-as antes de declarar negativa ou não informado; nenhum dado foi apagado.';atualizar(item);return false;}
  setEstado(item,value);if(item.key==='cirurgias')marcarCirurgia(value==='relata');atualizar(item);return true;
 }
 /* "Sim" em cirurgias equivale à antiga marcação "Cirurgia ou trauma anterior" (20/12/2026): o campo de digitação aparece direto. */
 function marcarCirurgia(sim){const chk=document.getElementById('chk_cirurgia');if(chk&&chk.checked!==sim){chk.checked=sim;chk.dispatchEvent(new Event('change',{bubbles:true}));}}
 function atualizar(item){
  if(item.key==='dor'){
   window.atualizarEvaAvaliacaoKineSys?.();
   const valor=window.obterEvaAvaliacaoKineSys?.();
   item.status.textContent=valor==null?'Não avaliada':valor+'/10';
   item.button.classList.toggle('has-data',valor!=null);item.body.hidden=false;resumir(item);return;
  }
  const data=valores(item);if((data.length||(item.key==='cirurgias'&&document.getElementById('chk_cirurgia')?.checked))&&estado(item)!=='relata')setEstado(item,'relata');
  const state=estado(item);
  item.status.textContent=data.length?data.slice(0,2).join(' · ')+(data.length>2?' · +'+(data.length-2):''):state==='nega'?'Nega os itens investigados':state==='relata'?'Relata · selecione ou detalhe':'Não informado';
  item.button.classList.toggle('has-data',data.length>0||state==='nega');item.body.hidden=state==='nega';
  item.details.querySelectorAll('[data-context-condition="checked"]').forEach(box=>{box.hidden=!campos(item).some(e=>e.type==='checkbox'&&e.checked);});
  resumir(item);const cirurgia=document.getElementById('bloco_cirurgias');if(item.key==='cirurgias'&&cirurgia)cirurgia.style.display=state==='relata'||document.getElementById('chk_cirurgia')?.checked||item.details.querySelector('#tags_cirurgias > *')?'block':'none';
 }
 function respondido(p){return p.key==='dor'?estado(p)==='relata'||window.obterEvaAvaliacaoKineSys?.()!=null:estado(p)!=='nao_informado';}
 function resumir(item){
  if(item.resumo){const s=item.status.textContent;item.resumo.textContent=respondido(item)?s:'Não perguntado';item.details.classList.toggle('is-respondido',respondido(item));}
  if(progresso){const feitos=paineis.filter(respondido).length;progresso.texto.textContent=feitos+' de '+paineis.length;progresso.barra.style.width=(paineis.length?feitos/paineis.length*100:0)+'%';const proxima=paineis.find(p=>!respondido(p));paineis.forEach(p=>p.details.classList.toggle('is-proxima',p===proxima));}
 }
 function abrir(item,focus=false){
  activeKey=item.key;aberto=item;
  paineis.forEach(p=>{const active=p===item;p.details.hidden=!active;p.button.setAttribute('aria-selected',String(active));p.button.tabIndex=active?0:-1;});
  window.fecharSugestoesAvaliacaoKineSys?.();atualizar(item);if(focus)item.button.focus({preventScroll:true});
 }
 function fechar(){window.fecharSugestoesAvaliacaoKineSys?.();aberto=null;}
 function pararSincronizacaoContexto(){if(sincronizacaoTimer){clearInterval(sincronizacaoTimer);sincronizacaoTimer=null;}}
 function sincronizarContextoSeAtivo(){
  if(!avaliacaoAtivaRef?.classList.contains('ativa')||document.visibilityState!=='visible')return;
  paineis.forEach(atualizar);
 }
 function iniciarSincronizacaoContexto(){
  if(sincronizacaoTimer||!avaliacaoAtivaRef?.classList.contains('ativa')||document.visibilityState!=='visible')return;
  sincronizarContextoSeAtivo();sincronizacaoTimer=setInterval(sincronizarContextoSeAtivo,1000);
 }
 function coletar(){
  const estados={};paineis.forEach(p=>{atualizar(p);estados[p.key]=estado(p);});
  const camposExtras={};card?.querySelectorAll('[data-context-field][id]').forEach(e=>camposExtras[e.id]=String(e.value||''));
  return {...preservado,versao:1,dorAvaliacao:{valor:window.obterEvaAvaliacaoKineSys?.()??null},estados:{...preservado.estados,...estados},campos:{...preservado.campos,...camposExtras}};
 }
 function preencher(data={}){
  preservado=JSON.parse(JSON.stringify(data||{}));
  paineis.forEach(p=>{setEstado(p,data.estados?.[p.key]||'nao_informado');});
  card?.querySelectorAll('[data-context-field][id]').forEach(e=>{e.value=typeof data.campos?.[e.id]==='string'?data.campos[e.id]:'';});
  card?.querySelectorAll('details.context-extra').forEach(d=>{d.open=Array.from(d.querySelectorAll('input,textarea')).some(e=>String(e.value||'').trim());});
  paineis.forEach(atualizar);
  if(data.dorAvaliacao)window.preencherEvaAvaliacaoKineSys?.(data.dorAvaliacao.valor);
 }
 function limpar(){
  paineis.forEach(p=>{campos(p).forEach(e=>{if(e.type==='checkbox')e.checked=false;else e.value='';});p.details.querySelectorAll('#tags_cirurgias,#tags_medicamentos').forEach(e=>e.replaceChildren());});
  ['input_cirurgia','input_medicamento'].forEach(id=>{const input=document.getElementById(id);if(input)input.value='';});
  const fonte=document.getElementById('origem_informacao_clinica');if(fonte)fonte.value='relato_paciente';
  const confirmacao=document.getElementById('confirmacao_documental');if(confirmacao)confirmacao.value='nao_verificado';
  preencher();atualizarAlertas(null);window.preencherEvaAvaliacaoKineSys?.(null);window.fecharSugestoesAvaliacaoKineSys?.();
 }
 function iniciar(){
  const next=document.getElementById('chk_tabagista')?.closest('.clinical-secondary-card');
  if(!next||next.dataset.contextPanels==='2')return;
  pararSincronizacaoContexto();navegacao?.disconnect();paineis=[];card=next;card.dataset.contextPanels='2';card.classList.add('ks-context-card');
  const originals=Array.from(card.querySelectorAll(':scope > details.clinical-disclosure'));
  const fonte=originals.find(d=>d.dataset.contextKey==='fonte');if(!fonte)return;
  const shell=el('div','context-workspace'),index=el('div','context-index'),content=el('div','context-content');
  index.setAttribute('role','tablist');index.setAttribute('aria-label','Grupos da anamnese');index.setAttribute('aria-orientation','vertical');
  card.insertBefore(shell,originals[0]);shell.append(index,content);
  originals.filter(d=>d!==fonte).forEach((details,i)=>{
   const key=details.dataset.contextKey,summary=details.querySelector(':scope > summary'),title=summary.querySelector('span').textContent.trim(),description=summary.querySelector('small')?.textContent||'';
   const button=el('button','context-index-item');button.type='button';button.id='context-tab-'+key;button.setAttribute('role','tab');button.setAttribute('aria-controls','context-panel-'+key);
   const label=el('span','context-index-copy'),strong=el('strong','',title),status=el('span','context-index-status','Não informado');label.append(strong,status);button.append(icon(icons[key]),label,icon('chevron-right'));index.append(button);
   details.id='context-panel-'+key;details.setAttribute('role','tabpanel');details.setAttribute('aria-labelledby',button.id);details.classList.add('context-panel');details.open=true;summary.hidden=true;
   const head=el('header','context-panel-heading'),resumo=el('small','context-resumo','Não perguntado');head.append(el('span','context-num',String(i+1)),el('h3','',perguntas[key]||title),resumo,el('p','',description));const body=details.querySelector('.disclosure-body');
   const states=el('fieldset','context-states'),legend=el('legend','clinical-visually-hidden','Informação sobre '+title);states.append(legend);
   const escolhas=key==='dor'?[['relata','Sim'],['nao_informado','Não perguntei']]:key==='psicossocial'?[['relata','Alterado'],['nega','Normal'],['nao_informado','Não perguntei']]:[['relata','Sim'],['nega','Não'],['nao_informado','Não perguntei']];
   const radios=escolhas.map(([value,text])=>{const l=el('label'),r=el('input');r.type='radio';r.name='context_state_'+key;r.id='context_state_'+key+'_'+value;r.dataset.contextUi='true';r.value=value;r.checked=value==='nao_informado';l.append(r,document.createTextNode(text));states.append(l);return r;});
   const message=el('p','context-message');message.setAttribute('role','status');
   const hint=el('p','context-hint','Sem marcação não significa ausência. Detalhe somente o que foi informado.');
   hint.prepend(icon('info-circle'));
   details.insertBefore(head,body);details.insertBefore(states,body);details.append(message);if(key!=='dor')details.append(hint);content.append(details);
   const item={key,details,body,button,status,radios,message,resumo};paineis.push(item);
   button.addEventListener('click',()=>abrir(item));
   button.addEventListener('keydown',e=>{const keys=['ArrowDown','ArrowUp','ArrowRight','ArrowLeft','Home','End'];if(!keys.includes(e.key))return;e.preventDefault();const offset=['ArrowDown','ArrowRight'].includes(e.key)?1:-1;const at=e.key==='Home'?0:e.key==='End'?paineis.length-1:(i+offset+paineis.length)%paineis.length;abrir(paineis[at],true);});
   radios.forEach(r=>r.addEventListener('change',()=>{mudarEstado(item,r.value);if(typeof agendarAutosaveKineSys==='function')agendarAutosaveKineSys();}));
   details.addEventListener('input',()=>atualizar(item));details.addEventListener('change',()=>atualizar(item));
  });
  const source=el('div','context-source'),sourceBody=fonte.querySelector('.disclosure-body');source.append(sourceBody);/* Opção 9 (20/12/2026): a fonte dos dados fecha os antecedentes; o rodapé leva só os botões. */(card.querySelector(':scope>.clinical-section-heading')||content).append(source);fonte.remove();
  {const box=el('div','context-progresso'),texto=el('strong','','0 de '+paineis.length),rotulo=el('span','',' perguntados · sem marcação não significa ausência'),trilho=el('div','context-progresso-trilho'),barra=el('i');trilho.append(barra);const linha=el('p');linha.append(texto,rotulo);box.append(linha,trilho);content.prepend(box);progresso={texto,barra};paineis.forEach(resumir);}
  card.querySelectorAll('.context-extra>summary').forEach(s=>s.prepend(icon('plus')));
  const sourceLabel=source.querySelector('label');if(sourceLabel){sourceLabel.classList.remove('clinical-visually-hidden');sourceLabel.textContent='Fonte dos dados';}
  // One canonical physical-activity input, moved rather than copied or replaced.
  const activity=paineis.find(p=>p.key==='atividade'),sports=document.getElementById('paciente_esporte')?.closest('.input-group');
  if(activity&&sports)activity.body.prepend(sports);
  card.querySelectorAll('.checkbox-pill').forEach(l=>{const input=l.querySelector('input');if(input?.id)l.htmlFor=input.id;input?.removeAttribute('aria-label');});
  window.inicializarSugestoesAvaliacaoKineSys?.();window.inicializarEvaAvaliacao?.();
  document.getElementById('avaliacao_eva_analise')?.addEventListener('click',abrirAnalise);
  const triagem=document.getElementById('subtela_triagem');avaliacaoAtivaRef=document.getElementById('tela_avaliacao');
  navegacao=new MutationObserver(()=>{if(aberto&&!triagem.classList.contains('ativa'))fechar(false);});
  navegacao.observe(triagem,{attributes:true,attributeFilter:['class']});
  abrir(paineis.find(p=>p.key===activeKey)||paineis[0]);iniciarSincronizacaoContexto();
 }
 async function abrirAnalise(){
  const contexto=window.obterContextoAvaliacaoKineSys?.(),status=document.getElementById('avaliacao_eva_status');
  if(!contexto?.pacienteId)return;
  const mesmaAvaliacao=()=>JSON.stringify(contexto)===JSON.stringify(window.obterContextoAvaliacaoKineSys?.())&&document.getElementById('tela_avaliacao')?.classList.contains('ativa');
  if(status)status.textContent='Carregando registros salvos deste paciente…';
  try{
   const paciente=await obterPacienteCompletoPorId(contexto.pacienteId);
   if(!mesmaAvaliacao())return;
   if(!paciente||String(paciente.id)!==String(contexto.pacienteId))throw new Error('Paciente não encontrado.');
   if(!window.KineSysAnaliseEvolucao?.abrir)throw new Error('Análise indisponível.');
   window.KineSysAnaliseEvolucao.abrir(paciente,paciente.nome);if(status)status.textContent='A análise exibe somente avaliações finalizadas e evoluções salvas.';
  }catch(_){if(mesmaAvaliacao()&&status)status.textContent='Não foi possível carregar a análise. Tente novamente; nenhum dado foi alterado.';}
 }
 function atualizarAlertas(alertas){
  const root=document.getElementById('ks_radar_context_resumo');if(!root)return;
  root.replaceChildren();
  if(!Array.isArray(alertas)){root.append(el('p','context-radar-empty','Os alertas serão atualizados a partir das informações desta avaliação.'));return;}
  if(!alertas.length){root.append(el('p','context-radar-empty','Nenhum alerta ativo nas informações registradas. Isso não substitui o exame clínico.'));return;}
  alertas.slice(0,2).forEach(alerta=>{const row=el('div','context-radar-row');row.dataset.nivel=alerta.nivel;row.append(el('strong','',alerta.titulo),el('p','',alerta.desc));root.append(row);});
  if(alertas.length>2)root.append(el('p','context-radar-more','Mais '+(alertas.length-2)+' alerta(s). Abra Ver alertas para revisar todos.'));
 }
 // A entrevista utiliza o mesmo JSON já salvo na avaliação.
 // Toda resposta conserva a pergunta, o contexto da queixa e o texto original.
 function respostasRadar(){
  return (Array.isArray(preservado.entrevistaRadar)?preservado.entrevistaRadar:[])
   .filter(item=>item&&typeof item.id==='string'&&typeof item.resposta==='string')
   .map(item=>({...item}));
 }
 function registrarRadar(registro){
  if(!registro||typeof registro.id!=='string'||typeof registro.pergunta!=='string'||
     typeof registro.resposta!=='string'||typeof registro.contexto!=='string')return false;
  const id=registro.id.trim(),pergunta=registro.pergunta.trim(),resposta=registro.resposta.trim();
  if(!id||!pergunta||!resposta||!registro.contexto)return false;
  const anteriores=respostasRadar().filter(item=>!(item.id===id&&item.contexto===registro.contexto));
  // opcoes: ids das opções marcadas nas perguntas com check (19/12/2026).
  const opcoes=Array.isArray(registro.opcoes)?registro.opcoes.filter(o=>typeof o==='string'&&o).slice(0,20):null;
  preservado.entrevistaRadar=[...anteriores,{id,pergunta,resposta,contexto:registro.contexto,regiaoId:String(registro.regiaoId||''),tipo:registro.tipo==='seguranca'?'seguranca':'anamnese',origem:'entrevista_radar',...(opcoes?{opcoes}:{})}];
  window.agendarAutosaveKineSys?.();
  return true;
 }
 function excluirRadar(id,contexto){
  const anteriores=respostasRadar();
  const restantes=anteriores.filter(item=>item.id!==id||item.contexto!==contexto);
  if(restantes.length===anteriores.length)return false;
  preservado.entrevistaRadar=restantes;
  window.agendarAutosaveKineSys?.();
  return true;
 }
 window.KineSysContextoAnamnese={coletar,preencher,limpar,atualizarAlertas,atualizar:()=>paineis.forEach(atualizar),
  respostasRadar,registrarRadar,excluirRadar};

 const porId=id=>document.getElementById(id);
 const historiasSalvas=new WeakMap();
 let numeroQueixa=0;
 function linhasQueixas(){return Array.from(porId('ks_queixas_lista')?.querySelectorAll('[data-queixa-id]')||[]);}
 function lerQueixas(){
  if(!porId('ks_queixas_lista'))return null;
  const queixas=linhasQueixas().map(linha=>({
   id:linha.dataset.queixaId,
   texto:linha.querySelector('[data-queixa-texto]').value.trim(),
   historia:historiasSalvas.get(linha)||''
  })).filter(q=>q.texto||q.historia);
  return queixas.map((q,i)=>({...q,principal:i===0}));
 }
 function rotularQueixas(){
  const linhas=linhasQueixas();
  linhas.forEach((linha,i)=>{
   const label=linha.querySelector('[data-queixa-label]');
   label.textContent=i===0?'Queixa principal':`Queixa adicional ${i}`;
   label.classList.toggle('clinical-visually-hidden',i>0);
   linha.querySelector('[data-queixa-texto]').placeholder=i===0?'Ex.: Dor no ombro direito ao levantar o braço':'Ex.: Dor no joelho esquerdo';
   linha.querySelector('[data-queixa-principal]').hidden=i===0;
   linha.querySelector('[data-queixa-remover]').hidden=linhas.length===1;
  });
  const temAdicionais=linhas.length>1;
  porId('ks_queixas_multiplas').checked=temAdicionais;
  porId('ks_queixas_adicionais').hidden=!temAdicionais;
  const ajuda=porId('paciente_hma_ajuda');
  if(ajuda)ajuda.hidden=linhas.length<2;
  renderizarDetalhesSalvos();
 }
 function renderizarDetalhesSalvos(){
  const detalhes=porId('ks_hma_detalhes_salvos');
  if(!detalhes)return;
  const itens=(lerQueixas()||[]).filter(q=>q.historia.trim()).map(q=>{
   const item=el('li');
   item.append(el('strong','',q.texto||'Queixa sem título'),el('p','',q.historia));
   return item;
  });
  detalhes.querySelector('ul').replaceChildren(...itens);
  detalhes.hidden=!itens.length;
  if(detalhes.hidden)detalhes.open=false;
 }
 function criarQueixa(destino,queixa={}){
  const linha=porId('ks_queixas_modelo').content.firstElementChild.cloneNode(true);
  linha.dataset.queixaId=queixa.id||globalThis.crypto?.randomUUID?.()||`queixa-${Date.now()}-${++numeroQueixa}`;
  const input=linha.querySelector('[data-queixa-texto]');
  input.id=`ks_queixa_${++numeroQueixa}`;
  linha.querySelector('[data-queixa-label]').htmlFor=input.id;
  input.value=queixa.texto||'';
  if(typeof queixa.historia==='string')historiasSalvas.set(linha,queixa.historia);
  destino.append(linha);
  return linha;
 }
 function preencherQueixas(queixas){
  const lista=porId('ks_queixa_principal_linha'),adicionais=porId('ks_queixas_adicionais_lista');
  if(!lista||!adicionais)return;
  lista.replaceChildren();
  adicionais.replaceChildren();
  const dados=Array.isArray(queixas)?queixas.filter(q=>q&&typeof q.id==='string'):[];
  const principal=dados.find(q=>q.principal)||dados[0];
  criarQueixa(lista,principal);
  for(const q of dados.filter(item=>item!==principal))criarQueixa(adicionais,q);
  rotularQueixas();
  const exame=porId('ks_queixas_exame');
  if(exame){
   exame.hidden=true;
   exame.replaceChildren();
  }
  window.KineSysExameLivre?.atualizarOpcoes();
 }
 function notificarQueixas(){
  window.agendarAutosaveKineSys?.();
  window.KineSysExameLivre?.atualizarOpcoes();
  window.KineSysMotorClinico3?.agendar?.();
 }
 function mudarQueixasAdicionais(event){
  const adicionais=porId('ks_queixas_adicionais_lista');
  if(event.target.checked){
   const linha=adicionais.firstElementChild||criarQueixa(adicionais);
   rotularQueixas();
   linha.querySelector('[data-queixa-texto]').focus();
   return;
  }
  const ids=new Set(Array.from(adicionais.children,linha=>linha.dataset.queixaId));
  const preenchidas=lerQueixas().some(q=>ids.has(q.id));
  const vinculadas=window.KineSysExameLivre?.registros().some(r=>ids.has(r.queixaId));
  if((preenchidas||vinculadas)&&!window.confirm('Remover as queixas adicionais e seus detalhes? Os achados vinculados ficam no exame.')){
   event.target.checked=true;
   return;
  }
  adicionais.replaceChildren();
  rotularQueixas();
  if(preenchidas||vinculadas)notificarQueixas();
 }
 function iniciarQueixas(){
  const root=porId('ks_queixas_avaliacao');
  if(!root||root.dataset.bound)return;
  root.dataset.bound='true';
  const salvo=typeof clinicaEstruturadaPreservada!=='undefined'?clinicaEstruturadaPreservada.queixas:null;
  preencherQueixas(salvo);
  root.addEventListener('input',e=>{
   if(!e.target.matches('[data-queixa-texto]'))return;
   if(historiasSalvas.get(e.target.closest('[data-queixa-id]')))renderizarDetalhesSalvos();
   notificarQueixas();
  });
  porId('ks_queixas_multiplas').addEventListener('change',mudarQueixasAdicionais);
  root.addEventListener('click',e=>{
   const button=e.target.closest('button');
   if(!button)return;
   if(button.id==='ks_queixas_adicionar'){
    criarQueixa(porId('ks_queixas_adicionais_lista')).querySelector('[data-queixa-texto]').focus();
   }else if(button.matches('[data-queixa-principal]')){
    const linha=button.closest('[data-queixa-id]');
    if(!linha.querySelector('[data-queixa-texto]').value.trim()){
     linha.querySelector('[data-queixa-texto]').focus();
     return;
    }
    const principal=porId('ks_queixa_principal_linha');
    linha.replaceWith(principal.firstElementChild);
    principal.append(linha);
    linha.querySelector('[data-queixa-texto]').focus();
   }else if(button.matches('[data-queixa-remover]')){
    const linha=button.closest('[data-queixa-id]');
    const vinculada=window.KineSysExameLivre?.registros().some(r=>r.queixaId===linha.dataset.queixaId);
    const temHistoria=Boolean(historiasSalvas.get(linha)?.trim());
    const pergunta=temHistoria?'Remover esta queixa e os detalhes registrados nela?':'Remover esta queixa?';
    const aviso=vinculada?' Os achados serão mantidos no exame com a descrição da queixa original.':'';
    if((vinculada||temHistoria)&&!window.confirm(pergunta+aviso))return;
    const principal=porId('ks_queixa_principal_linha');
    const adicionais=porId('ks_queixas_adicionais_lista');
    const eraPrincipal=linha.parentElement===principal;
    if(eraPrincipal&&!adicionais.firstElementChild)return;
    linha.remove();
    if(eraPrincipal)principal.append(adicionais.firstElementChild);
    const vizinha=eraPrincipal?principal.firstElementChild:adicionais.firstElementChild;
    if(vizinha)vizinha.querySelector('[data-queixa-texto]').focus();
    else porId('ks_queixas_multiplas').focus();
   }else return;
   rotularQueixas();
   notificarQueixas();
  });
 }
 window.KineSysQueixasAvaliacao={coletar:lerQueixas,preencher:preencherQueixas};
 document.addEventListener('kinesys:tela-dom-pronta',e=>{if(e.detail?.id==='tela_avaliacao')iniciarQueixas();});
 document.addEventListener('kinesys:tela-ativada',e=>{if(e.detail?.id==='tela_avaliacao')iniciarQueixas();});
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',iniciarQueixas,{once:true});else iniciarQueixas();
 document.addEventListener('kinesys:tela-dom-pronta',e=>{if(e.detail?.id==='tela_avaliacao')iniciar();});
 document.addEventListener('kinesys:tela-ativada',e=>{if(e.detail?.id==='tela_avaliacao'){iniciar();iniciarSincronizacaoContexto();}});
 document.addEventListener('kinesys:tela-desativada',event=>{if(event.detail?.id==='tela_avaliacao'){pararSincronizacaoContexto();if(aberto)fechar(false);}});
 document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')iniciarSincronizacaoContexto();else pararSincronizacaoContexto();});
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',iniciar,{once:true});else iniciar();
})();
