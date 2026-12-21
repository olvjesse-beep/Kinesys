/* KineSys — alertas de interação medicamentosa (20/12/2026).
 * Tabela curada e finita, com a fonte de cada regra. Não é prescrição nem orientação
 * de mudança de medicamento: o alerta pede conferência com o prescritor e mostra
 * o que muda na fisioterapia. Não entra no relatório; o texto digitado não é alterado.
 */
(function(root){
 'use strict';
 const norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 const termo=lista=>new RegExp('\\b(?:'+lista.join('|')+')\\b');
 // Princípios ativos por classe (nomes genéricos; a marca é resolvida pelo catálogo).
 const CLASSES={
  aine:{nome:'anti-inflamatório não esteroide',re:termo(['ibuprofeno','diclofenaco','naproxeno','cetoprofeno','nimesulida','meloxicam','piroxicam','tenoxicam','celecoxibe','etoricoxibe','aceclofenaco','indometacina','cetorolaco','acido mefenamico'])},
  aas:{nome:'ácido acetilsalicílico',re:termo(['acido acetilsalicilico','aas','aspirina'])},
  anticoagulante:{nome:'anticoagulante',re:termo(['varfarina','rivaroxabana','apixabana','dabigatrana','edoxabana','enoxaparina','heparina'])},
  antiagregante:{nome:'antiagregante plaquetário',re:termo(['clopidogrel','ticagrelor','prasugrel'])},
  isrs:{nome:'antidepressivo serotoninérgico',re:termo(['fluoxetina','sertralina','paroxetina','citalopram','escitalopram','fluvoxamina','venlafaxina','desvenlafaxina','duloxetina'])},
  triciclico:{nome:'antidepressivo tricíclico',re:termo(['amitriptilina','nortriptilina','imipramina','clomipramina'])},
  corticoide:{nome:'corticoide sistêmico',re:termo(['prednisona','prednisolona','dexametasona','betametasona','metilprednisolona','hidrocortisona','deflazacorte'])},
  fluoroquinolona:{nome:'fluoroquinolona',re:termo(['ciprofloxacino','levofloxacino','moxifloxacino','norfloxacino','ofloxacino'])},
  opioide:{nome:'opioide',re:termo(['tramadol','codeina','morfina','oxicodona','tapentadol','metadona','fentanila','fentanil','buprenorfina'])},
  tramadol:{nome:'tramadol',re:termo(['tramadol'])},
  benzodiazepinico:{nome:'benzodiazepínico ou hipnótico',re:termo(['diazepam','clonazepam','alprazolam','lorazepam','bromazepam','midazolam','cloxazolam','zolpidem'])},
  gabapentinoide:{nome:'gabapentinoide',re:termo(['gabapentina','pregabalina'])},
  relaxante:{nome:'relaxante muscular',re:termo(['ciclobenzaprina','carisoprodol','orfenadrina','baclofeno','tizanidina'])},
  antiepileptico:{nome:'anticonvulsivante',re:termo(['carbamazepina','oxcarbazepina','fenitoina','topiramato','lamotrigina','acido valproico','valproato','levetiracetam'])},
  antipsicotico:{nome:'antipsicótico',re:termo(['quetiapina','olanzapina','risperidona','haloperidol','aripiprazol'])},
  estatina:{nome:'estatina',re:termo(['sinvastatina','atorvastatina','rosuvastatina','pravastatina','lovastatina','pitavastatina'])},
  fibrato_macrolideo:{nome:'genfibrozila ou macrolídeo',re:termo(['genfibrozila','claritromicina','eritromicina'])},
  ieca_bra:{nome:'IECA ou BRA',re:termo(['enalapril','captopril','lisinopril','ramipril','perindopril','losartana','valsartana','olmesartana','candesartana','telmisartana','irbesartana'])},
  diuretico:{nome:'diurético',re:termo(['hidroclorotiazida','clortalidona','indapamida','furosemida','espironolactona'])},
  litio:{nome:'lítio',re:termo(['litio','carbonato de litio'])}
 };
 const BEERS='American Geriatrics Society. 2023 AGS Beers Criteria®. J Am Geriatr Soc. 2023;71(7):2052-2081.';
 // Cada regra: classes que precisam estar presentes juntas (ou mínimo de classes do SNC).
 const REGRAS=[
  {id:'sangramento_anticoagulante_aine',todas:[['anticoagulante'],['aine','aas']],nivel:'alto',
   titulo:'Anticoagulante + anti-inflamatório ou AAS: risco aumentado de sangramento',
   fisio:'Atenção a equimoses e hematomas; evitar técnicas de alta pressão local, manipulação vigorosa e agulhamento sem conferir o uso com o prescritor.',
   fonte:BEERS},
  {id:'sangramento_anticoagulante_antiagregante',todas:[['anticoagulante'],['antiagregante']],nivel:'alto',
   titulo:'Anticoagulante + antiagregante: risco aumentado de sangramento',
   fisio:'Mesmos cuidados com pressão local, manipulação e agulhamento; observar sangramentos e quedas.',
   fonte:BEERS},
  {id:'sangramento_isrs',todas:[['isrs'],['aine','aas','anticoagulante','antiagregante']],nivel:'moderado',
   titulo:'Antidepressivo serotoninérgico + AINE, AAS ou anticoagulante: risco de sangramento gastrointestinal',
   fisio:'Perguntar sobre fezes escuras, dor epigástrica e equimoses; registrar e orientar contato com o prescritor se presentes.',
   fonte:'Bulas dos ISRS/IRSN registradas na Anvisa (advertência de sangramento com AINE, AAS e anticoagulantes).'},
  {id:'tendao_fluoroquinolona_corticoide',todas:[['fluoroquinolona'],['corticoide']],nivel:'alto',
   titulo:'Fluoroquinolona + corticoide sistêmico: risco aumentado de tendinopatia e ruptura tendínea',
   fisio:'Evitar carga excêntrica intensa, pliometria e alongamento vigoroso de Aquiles e manguito durante o uso e semanas depois; dor tendínea nova deve ser comunicada ao prescritor.',
   fonte:'FDA Drug Safety Communication (2016) sobre fluoroquinolonas; '+BEERS},
  {id:'tendao_fluoroquinolona',todas:[['fluoroquinolona']],exceto:['corticoide'],nivel:'moderado',
   titulo:'Fluoroquinolona: risco de tendinopatia e ruptura tendínea',
   fisio:'Dosar carga tendínea com cautela durante o uso e semanas depois; dor tendínea nova deve ser comunicada ao prescritor.',
   fonte:'FDA Drug Safety Communication (2016) sobre fluoroquinolonas.'},
  {id:'sedacao_opioide_benzo',todas:[['opioide'],['benzodiazepinico','gabapentinoide']],nivel:'alto',
   titulo:'Opioide + benzodiazepínico ou gabapentinoide: sedação, depressão respiratória e quedas',
   fisio:'Supervisionar marcha, equilíbrio e transferências; observar sonolência excessiva e respiração durante a sessão.',
   fonte:'FDA Drug Safety Communications (2016, opioides + benzodiazepínicos; 2019, gabapentinoides); '+BEERS},
  {id:'serotoninergica_tramadol',todas:[['tramadol'],['isrs','triciclico']],nivel:'moderado',
   titulo:'Tramadol + antidepressivo: risco de síndrome serotoninérgica e convulsão',
   fisio:'Observar agitação, tremor, sudorese, febre ou mioclonias; se surgirem, interromper a sessão e orientar avaliação médica.',
   fonte:'Bula do cloridrato de tramadol registrada na Anvisa (interações com ISRS, IRSN e tricíclicos).'},
  {id:'snc_tres_ou_mais',minimoSNC:3,nivel:'alto',
   titulo:'Três ou mais medicamentos de ação no sistema nervoso central: risco aumentado de quedas',
   fisio:'Rastrear risco de queda (por exemplo, TUG e apoio unipodal), supervisionar exercícios de equilíbrio e orientar a segurança domiciliar.',
   fonte:BEERS},
  {id:'miopatia_estatina',todas:[['estatina'],['fibrato_macrolideo']],nivel:'moderado',
   titulo:'Estatina + genfibrozila ou macrolídeo: risco de miopatia e rabdomiólise',
   fisio:'Dor muscular difusa nova, fraqueza ou urina escura pedem interrupção do exercício intenso e contato com o prescritor.',
   fonte:'Bulas da sinvastatina e da atorvastatina registradas na Anvisa; FDA Drug Safety Communication (2011) sobre sinvastatina.'},
  {id:'renal_aine_antihipertensivo',todas:[['aine'],['ieca_bra','diuretico']],nivel:'moderado',
   titulo:'AINE + IECA/BRA ou diurético: redução do efeito anti-hipertensivo e risco de lesão renal',
   fisio:'Aferir a pressão arterial antes do exercício; edema ou redução de urina devem ser comunicados ao prescritor.',
   fonte:BEERS},
  {id:'gi_corticoide_aine',todas:[['corticoide'],['aine']],nivel:'moderado',
   titulo:'Corticoide sistêmico + AINE: risco de úlcera e sangramento gastrointestinal',
   fisio:'Perguntar sobre dor epigástrica e fezes escuras; o corticoide também pede cautela com carga tendínea.',
   fonte:BEERS},
  {id:'litio',todas:[['litio'],['aine','ieca_bra','diuretico']],nivel:'alto',
   titulo:'Lítio + AINE, IECA/BRA ou diurético: risco de intoxicação por lítio',
   fisio:'Tremor grosseiro, confusão, vômitos ou desequilíbrio pedem interrupção da sessão e avaliação médica.',
   fonte:BEERS}
 ];
 const SNC=['opioide','benzodiazepinico','gabapentinoide','relaxante','antiepileptico','antipsicotico','isrs','triciclico'];
 function classesPresentes(textos,marcadores={}){
  const presentes=new Map();
  (textos||[]).forEach(t=>{const n=norm(t);Object.entries(CLASSES).forEach(([id,c])=>{const m=n.match(c.re);if(m){if(!presentes.has(id))presentes.set(id,new Set());presentes.get(id).add(m[0]);}});});
  // Marcadores da tela ("Corticoide sistêmico", "Anti-inflamatório recente") também contam.
  if(marcadores.corticoide&&!presentes.has('corticoide'))presentes.set('corticoide',new Set(['corticoide sistêmico (marcado)']));
  if(marcadores.aine&&!presentes.has('aine'))presentes.set('aine',new Set(['anti-inflamatório (marcado)']));
  return presentes;
 }
 function avaliar(textos,marcadores){
  const p=classesPresentes(textos,marcadores),alertas=[];
  REGRAS.forEach(r=>{
   if(r.minimoSNC){
    // Gabapentinoide e antiepiléptico contam como uma única classe se ambos forem a mesma droga; aqui contamos fármacos distintos.
    const farmacos=new Set();SNC.forEach(c=>(p.get(c)||[]).forEach(x=>farmacos.add(x)));
    if(farmacos.size>=r.minimoSNC)alertas.push({...r,envolvidos:[...farmacos]});
    return;
   }
   if(r.exceto?.some(c=>p.has(c)))return;
   if(!r.todas.every(grupo=>grupo.some(c=>p.has(c))))return;
   const envolvidos=[...new Set(r.todas.flatMap(grupo=>grupo.flatMap(c=>[...(p.get(c)||[])])))];
   alertas.push({...r,envolvidos});
  });
  return alertas.map(({id,nivel,titulo,fisio,fonte,envolvidos})=>({id,nivel,titulo,fisio,fonte,envolvidos}));
 }
 // ---------- Tela da avaliação ----------
 const esc=s=>String(s||'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
 function textosDaTela(){
  const doc=root.document;if(!doc)return[];
  const tags=Array.from(doc.querySelectorAll('#tags_medicamentos > *')).map(t=>{
   const cat=root.KineSysMedicamentos?.obter?.(t.dataset?.exibicao||'');
   return [t.dataset?.exibicao,t.dataset?.nomeMedicamento,cat?.principioAtivo].filter(Boolean).join(' ');
  });
  return [...tags,doc.getElementById('contexto_medicamento_observacao')?.value||''];
 }
 function renderizar(){
  const doc=root.document,host=doc?.getElementById('ks_interacoes_medicamentos');if(!host)return;
  const alertas=avaliar(textosDaTela(),{corticoide:!!doc.getElementById('chk_corticoide_sistemico')?.checked,aine:!!doc.getElementById('chk_aine_recente')?.checked});
  const assinatura=alertas.map(a=>a.id+':'+a.envolvidos.join(',')).join('|');
  if(host.dataset.assinatura===assinatura)return;host.dataset.assinatura=assinatura;
  host.hidden=!alertas.length;
  host.innerHTML=alertas.length?'<p class="ks-interacoes-titulo">Possíveis interações a conferir com o prescritor</p>'+alertas.map(a=>
   '<div class="ks-interacao ks-interacao-'+a.nivel+'" role="note"><strong>'+esc(a.titulo)+'</strong>'+
   '<span class="ks-interacao-envolvidos">Registrado: '+esc(a.envolvidos.join(', '))+'</span>'+
   '<span class="ks-interacao-fisio">Na fisioterapia: '+esc(a.fisio)+'</span>'+
   '<small class="ks-interacao-fonte">Fonte: '+esc(a.fonte)+'</small></div>').join('')+
   '<small class="ks-interacoes-aviso">Alerta de apoio. Não altere nem suspenda medicamentos; confirme com o médico ou farmacêutico.</small>':'';
 }
 let agendado=0;
 function agendar(){if(agendado)return;agendado=root.setTimeout(()=>{agendado=0;try{renderizar();}catch(_){}},120);}
 function conectar(){
  const doc=root.document;if(!doc)return;
  const tags=doc.getElementById('tags_medicamentos');
  if(!tags||tags.dataset.ksInteracoes==='1')return;
  tags.dataset.ksInteracoes='1';
  if(!doc.getElementById('ks_interacoes_medicamentos')){const host=doc.createElement('div');host.id='ks_interacoes_medicamentos';host.className='ks-interacoes';host.hidden=true;host.setAttribute('aria-live','polite');tags.insertAdjacentElement('afterend',host);}
  new root.MutationObserver(agendar).observe(tags,{childList:true});
  ['contexto_medicamento_observacao','chk_corticoide_sistemico','chk_aine_recente'].forEach(id=>doc.getElementById(id)?.addEventListener(id.startsWith('chk')?'change':'input',agendar));
  agendar();
 }
 if(root.document){
  const tentar=()=>{conectar();};
  if(root.MutationObserver)new root.MutationObserver(()=>{if(root.document.getElementById('tags_medicamentos')?.dataset.ksInteracoes!=='1')tentar();}).observe(root.document.documentElement,{childList:true,subtree:true});
  tentar();
 }
 root.KineSysInteracoesMedicamentosas=Object.freeze({versao:'1.0.0',avaliar,regras:REGRAS.map(r=>({id:r.id,titulo:r.titulo,fonte:r.fonte})),renderizar});
})(typeof window!=='undefined'?window:globalThis);
