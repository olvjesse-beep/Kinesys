/* KineSys — interpretação documental local, sem inferência diagnóstica.
 * Inspiração metodológica: ConText (Harkema et al., 2009), escopo de negação,
 * temporalidade e sujeito. Implementação própria em português, não uma versão
 * validada do ConText. Limites/ambiguidade são dados, não lacunas para adivinhar.
 * Modelo de múltiplos problemas/achados: HL7 FHIR ClinicalImpression/Condition.
 */
(function(root){
 'use strict';
 const VERSION='1.7.0',norm=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 const uniq=a=>Array.from(new Set(a.filter(Boolean))),copy=o=>JSON.parse(JSON.stringify(o));
 const natural=a=>a.length<2?(a[0]||''):a.slice(0,-1).join(', ')+' e '+a.at(-1);
 const sentence=t=>{t=String(t||'').trim().replace(/[.;,\s]+$/,'');return t?t[0].toUpperCase()+t.slice(1)+'.':'';};
 const REGIOES=Object.freeze({
  cervical:/\b(?:coluna cervical|cervical|cervicalgia|cervicobraquialgia|pescoco|nuca|torcicolo)\b/g,
  ombro:/\b(?:ombros?|omalgia|(?<!entre as )escapulas?|escapular|romboides|manguito|glenoumeral|trapezio|acromio|acromioclavicular|claviculas?|deltoides?|supraespinh?al|infraespinh?al|subescapular|serr[aá]til)\b/g,
  cotovelo:/\b(?:cotovelos?|olecrano|epitroclea|epitrocleite|epicondil(?:os?|ite|algia)|epicondilo lateral|epicondilo medial)\b/g,
  punho_mao:/\b(?:punhos?|maos?|carpo|metacarpos?|polegar(?:es)?|escafoide|palma da mao|dedos? da mao|(?:mindinho|dedo minimo|anelar)(?![^.;]*cotovelo)|qui rodactilo|quirodactilos?)\b/g,
  coluna_toracica:/\b(?:coluna toracica|dorsalgia|toracica|torax|interescapular|entre as escapulas|meio das costas|costelas?|esterno|costocondral)\b/g,
  lombar:/\b(?:lombar|lombares|ciatica|ciatalgia|lombossacra|lombalgia|lombociatalgia|sacroiliaca|sacro|sacral|coccix|cintura(?! escapular))\b/g,
  quadril:/\b(?:quadris|quadril|coxalgia|virilha|pelve|bacia|trocanter|trocanterica|isquios?|isquiatica|tuberosidade isquiatica|inguinal|pubis|pubalgia|adutores|glute[oa]s?|nadegas?|coxartrose|lateral da coxa|osso de sentar)\b/g,
  joelho:/\b(?:joelhos?|patelas?|rotulas?|gonartrose|gonalgia|interlinha|meniscos?|poplitea|fossa poplitea|pata de ganso|tuberosidade (?:da )?tibia|femoropatelar|patelofemoral)\b/g,
  tornozelo_pe:/\b(?:tornozelos?|(?<!\b(?:em|de|ficar em|ficar de) )pes?(?! (?:de (?:pessoa|gente)))|panturrilhas?|canelite|estresse tibial|talalgia|metatarsalgia|podalgia|tarsalgia|halux|maleolos?|aquiles|metatarsos?|metatarsal|sesamoides?|dedao do pe|tarso|pododactilos?|calcaneo|calcanhar|plantar|antepe|mediope)\b/g,
  cefaleia:/\b(?:cefaleia|dor de cabeca|enxaqueca|migranea)\b/g,
  atm:/\b(?:mandibula|temporomandibular|atm|orofacial|frente d[ae]s? orelhas?|pre ?auricular|maxilar(?:es)?|queixada)\b/g
 });
 const CONCEITOS=Object.freeze({
  dor:/\b(?:dor|dores|doi|doem|doendo|dolorimento|fisgada|pontada|desconforto|lombalgia|lombalgias|lombociatalgia|cervicalgia|cervicobraquialgia|dorsalgia|gonalgia|omalgia|coxalgia|talalgia|metatarsalgia|podalgia|tarsalgia)\b/g,
  parestesia:/\b(?:dormencia|dormentes?|parestesia|formigamento|formiga|choques?|adormecimento)\b/g,
  fraqueza:/\b(?:fraqueza|perda de forca|reducao da forca|deficit de forca)\b/g,
  cefaleia:/\bcefaleia\b/g,edema:/\b(?:edema|inchaco|inchado)\b/g,
  rigidez:/\brigidez\b/g,instabilidade:/\b(?:instabilidade|falseio)\b/g,
  limitacao:/\b(?:limitacao|incapacidade|dificuldade)\b/g,febre:/\bfebre\b/g,
  queimacao:/\bqueimacao\b/g,estalo:/\b(?:estalo|estalos|estala|estalou|estalando|estalido|estalidos)\b/g,hipersensibilidade:/\bhipersensibilidade\b/g,tontura:/\btontura\b/g,vertigem:/\bvertigem\b/g,
  alteracao_escapular:/\b(?:ombro caido|escapula alada)\b/g
 });
 function matches(text,rx){return Array.from(text.matchAll(new RegExp(rx.source,rx.flags.includes('g')?rx.flags:rx.flags+'g'))).map(m=>({inicio:m.index,fim:m.index+m[0].length,texto:m[0]}));}
 function entidades(text){
  const t=norm(text),out=[...(root.KineSysClinicalLanguage?.extrair(text).entidades||[])];
  Object.entries(REGIOES).forEach(([regiaoId,rx])=>matches(t,rx).forEach(e=>out.push({...e,regiaoId,trecho:text.slice(e.inicio,e.fim)})));
  matches(t,/\b(?:dedo minimo|dedo indicador|dedo medio|dedo anelar|mindinho|bracos?|antebracos?|canelas?|pernas?|membros? superiores?|membros? inferiores?|mmii)\b/g).forEach(e=>out.push({...e,regiaoId:'',segmentoId:/^(?:canelas?|pernas?)$/.test(e.texto)?'perna':/^antebracos?$/.test(e.texto)?'antebraco':/^bracos?$/.test(e.texto)?'braco':/^membros? superiores?$/.test(e.texto)?'membro_superior':/^(?:membros? inferiores?|mmii)$/.test(e.texto)?'membro_inferior':'',trecho:text.slice(e.inicio,e.fim)}));
  return out.sort((a,b)=>a.inicio-b.inicio||b.fim-a.fim).filter((e,i,a)=>!a.slice(0,i).some(o=>o.inicio<=e.inicio&&o.fim>=e.fim));
 }
 function lados(text){return uniq((norm(text).match(/\b(?:direit[oa]s?|esquerd[oa]s?|bilateral(?:mente)?|ambos|ambas)\b/g)||[]).map(x=>/^direit/.test(x)?'direito':/^esquerd/.test(x)?'esquerdo':'bilateral'));}
 function tempo(text){
  const t=norm(text),expressoes=matches(t,/\b(?:ha|desde|por|durante)\s+(?:(?:cerca de|mais de|menos de)\s+)?(?:\d+(?:[.,]\d+)?|um|uma|dois|duas|tres|quatro|cinco)\s+(?:dias?|semanas?|mes(?:es)?|anos?|horas?|minutos?)\b/g).map(x=>text.slice(x.inicio,x.fim));
  const estado=/\b(?:atualmente|hoje|agora|persiste|continua)\b/.test(t)?'atual':/\b(?:no passado|antigamente|previamente|historico|historia de|antecedente|ja teve|ja sentiu|tinha|era)\b/.test(t)?'anterior':'nao_especificada';
  return {estado,expressoes,marcadores:uniq((t.match(/\b(?:ontem|hoje|atualmente|ao dormir|ao deitar|a noite|anoite|noturn[oa]s?|ao acordar|de manha|pela manha|a tarde|no passado)\b/g)||[]).map(m=>/^(?:a noite|anoite|noturn)/.test(m)?'noturno':m==='pela manha'?'de manha':m))};
 }
 function escopo(text,inicio,fim){
  const t=norm(text),antes=t.slice(0,inicio),depois=t.slice(fim);
  const proposicao=antes.split(/\b(?:mas|porem|contudo|entretanto|todavia)\b/).at(-1);
  const triggers=matches(proposicao,/\b(?:nao neg[ao]|nao sabe se|neg[ao] que|nao pode excluir|nao descarta|(?:sem|neg[ao]) (?:piora|melhora|aumento|reducao|mudanca)|neg[ao]|negou|sem|ausencia de|nao (?:apresent[ao]|refere|refiro|relat[ao]|sente|sinto|tem|tenho|teve|tive|houve|evidenciou|foi identificad[oa])|refere|refiro|relat[ao]|apresent[ao]|sente|sinto|tenho|tive|evidenciou|identificou|e com)\b/g);
  const trigger=triggers.at(-1)?.texto||'',declaracao=matches(antes,/\b(?:possivel|possibilidade de|suspeita de|hipotese de|talvez|a investigar|se apresentar|se houver)\b/g).at(-1);
  const inicioNegado=/\b(?:nega|negou|sem)\s+(?:inicio|instalacao)\s+(?:subit[oa]|abrupt[oa])\s+(?:d[ao]|de)\s*$/.test(antes);
  let estado=inicioNegado||/^(?:nao neg[ao]|nao sabe se|neg[ao] que|nao pode excluir|nao descarta|(?:sem|neg[ao]) (?:piora|melhora|aumento|reducao|mudanca))$/.test(trigger)?'indeterminado':/^(?:neg[ao]|negou|sem|ausencia|nao)/.test(trigger)||/\bnao\s*$/.test(antes)?'negado':'relatado';
  // Armadilha (19/12/2026): 'sem trauma, dor ao agachar' — a negativa não atravessa a vírgula quando o novo achado vem logo após ela
  // e não é item de lista ('sem trauma, inchaço ou falseio' continua negado).
  if(estado==='negado'&&/^(?:sem|neg[ao]|negou|ausencia)/.test(trigger)){const fimTrig=proposicao.lastIndexOf(trigger)+trigger.length,seg=proposicao.slice(fimTrig),v=seg.lastIndexOf(',');
   if(v>=0&&seg.slice(v+1).trim().split(/\s+/).filter(Boolean).length<=2&&!/\b(?:ou|nem|e)\b/.test(depois.slice(0,30))&&!/\b(?:ou|nem)\b/.test(seg)&&!/\b(?:e|ou|nem)\b/.test(seg.slice(v+1)))estado='relatado';}
  // Negativa pós-conceito só quando explicitamente predicada; não cruza outro sintoma.
  if(/^\s*(?:(?:foi|esta|e)\s+)?(?:ausente|negad[oa])\b/.test(depois))estado='negado';
  const sujeitos=matches(antes,/\b(?:o paciente|a paciente|paciente|em si|comigo|eu|irma|irmao|mae|pai|avo|filh[oa]|companheir[oa]|historico familiar|antecedente familiar)\b/g);
  const ultimoSujeito=sujeitos.at(-1)?.texto||'';
  const sujeito=ultimoSujeito&&!/^(?:o paciente|a paciente|paciente|em si|comigo|eu)$/.test(ultimoSujeito)||/^\s+(?:na|no|em|da|do)\s+(?:minha |meu |sua |seu )?(?:mae|pai|irma|irmao|avo|filh[oa])\b/.test(depois)?'outra_pessoa':'paciente';
  return {estado,sujeito,certeza:declaracao?'hipotetica':estado==='indeterminado'?'indeterminada':'relatada',modificadorNegado:/^(?:sem|nega) (?:piora|melhora|aumento|reducao|mudanca)$/.test(trigger)?trigger.replace(/^(?:sem|nega) /,''):''};
 }
 function recortes(texto,opcoes={}){
  const raw=String(texto||''),cuts=new Set([0,raw.length]);
  // Só na conferência do texto gerado (20/12/2026): "Relata que a dor X e que a dor Y" tem duas orações
  // com o mesmo sujeito explícito repetido. A leitura da HMA original não usa este corte.
  if(opcoes.coordenacaoExplicita)for(const m of raw.matchAll(/\se\s+(?=que\s+a\s+dor\b)/giu))cuts.add(m.index+1);
  // Decimal, dose e abreviação não são limites de frases.
  for(const cut of root.KineSysClinicalLanguage?.cortesOracoes(raw,entidades)||[])cuts.add(cut);
  for(const m of raw.matchAll(/[;\n!?]+|\.(?=\s|$)/g)){
   const antes=raw.slice(Math.max(0,m.index-12),m.index+1);
   if(/\b(?:dr|dra|sr|sra|prof|aprox|min|max)\.$/i.test(antes)&&m[0]==='.')continue;
   cuts.add(m.index+m[0].length);
  }
  for(const m of raw.matchAll(/\b(?:mas|porém|porem|entretanto|enquanto|além disso|alem disso)\b|(?<![\p{L}\p{N}_])e\s+(?=(?:neg[ao]|negou|refere|relata|informa|apresenta|hoje|atualmente)\b)/giu)){
   const anterior=raw.slice(0,m.index).split(/[.!?;\n]/).at(-1);
   const complemento=raw.slice(m.index+m[0].length);
   if(/^(?:mas|por[eé]m)$/i.test(m[0])&&/\bcirurgia\b/i.test(anterior)&&/^\s+(?:ainda não|nunca|não)\s+(?:fiz|foi realizada|realizou)\b/i.test(complemento))continue;
   cuts.add(m.index);
  }
  // Clinical notes often omit the period before a new, capitalized report
  // clause. Split only an explicit sentence opener, outside quoted speech and
  // outside a dependent denial. Offsets still refer to the untouched source.
  for(const m of raw.matchAll(/\s+(?=(?:Refere|Relata|Informa|Paciente\s+(?:refere|relata|informa)|[OA]\s+paciente\s+(?:refere|relata|informa))\b)/gu)){
   const before=raw.slice(0,m.index),tail=before.split(/[.!?;\n]/).at(-1);
   let quoted=false;for(const ch of before){if(ch==='"'||ch==='“')quoted=!quoted;else if(ch==='”')quoted=false;}
   if(quoted||/\b(?:nega|negou|não sabe|não nega)\b[^.!?;]*\bque\b[^.!?;]*$/iu.test(tail)||/\b(?:que|se|quando|como|médico|familiar|mãe|pai|irmã|irmão)\s*$/iu.test(tail))continue;
   cuts.add(m.index+m[0].length);
  }
  // An explicitly stated new subject starts its own scope, even without a
  // period. Never split dependent denial or quoted speech by this rule.
  for(const m of raw.matchAll(/(?:,\s*|\s+e\s+)(?=(?:(?:o|a|sua|seu)\s+)?(?:paciente|mãe|pai|irmã|irmão)\s+(?:relata|refere|nega|apresenta|tem|teve|sente|aguarda)\b)/giu)){
   const before=raw.slice(0,m.index),tail=before.split(/[.!?;\n]/).at(-1);
   let quoted=false;for(const ch of before){if(ch==='"'||ch==='“')quoted=!quoted;else if(ch==='”')quoted=false;}
   if(quoted||/\b(?:nega|negou|não sabe|não nega)\b[^.!?;]*\bque\b[^.!?;]*$/iu.test(tail))continue;
   cuts.add(m.index);cuts.add(m.index+m[0].length);
  }
  const xs=[...cuts].sort((a,b)=>a-b),out=[];
  for(let i=1;i<xs.length;i++){
   let inicio=xs[i-1],fim=xs[i];while(inicio<fim&&/\s/.test(raw[inicio]))inicio++;
   const trecho=raw.slice(inicio,fim).trim();if(trecho&&!/^(?:,|e)$/i.test(trecho))out.push({inicio,fim,trecho});
  }
  for(let i=0;i<out.length-1;i++){
   const trecho=out[i],seguinte=out[i+1];
   if(!/^(?:refere|relata) que durante [^.!?;]+\.$/iu.test(trecho.trecho)||
      !/^(?:refere|relata) que (?:sofreu uma (?:fisgada|pontada)|sentiu|não sentia)\b/iu.test(seguinte.trecho))continue;
   out.splice(i,2,{inicio:trecho.inicio,fim:seguinte.fim,trecho:raw.slice(trecho.inicio,seguinte.fim).trim()});
  }
  return out;
 }
 function proposicoesDaFrase(texto,base=0,fatoId=''){
  const t=norm(texto),sites=entidades(texto),conceitos=[...(root.KineSysClinicalLanguage?.extrair(texto).sintomas||[])];
  Object.entries(CONCEITOS).forEach(([conceito,rx])=>matches(t,rx).forEach(e=>conceitos.push({...e,conceito})));
  conceitos.sort((a,b)=>a.inicio-b.inicio);for(let i=conceitos.length-1;i>=0;i--)if(conceitos.slice(0,i).some(c=>c.inicio===conceitos[i].inicio&&c.fim===conceitos[i].fim&&c.conceito===conceitos[i].conceito))conceitos.splice(i,1);
  const out=[],trajeto=/\b(?:irradia\w*|desce|descer|vai ate|chega a|ate os dedos)\b/.test(t),regioes=uniq(sites.map(e=>e.regiaoId));
  const numericos=segmento=>uniq((norm(segmento).match(/\b\d+(?:[.,]\d+)?(?:\s*\/\s*\d+)?(?:\s*(?:mg|mcg|ml|cm|mm|kg|dias?|semanas?|meses?|anos?|horas?|minutos?))?\b/g)||[]));
  function add(c,site,index){
   const next=sites[index+1],prev=sites[index-1],a=site?.inicio??c.inicio,b=site?.fim??c.fim;
   const nominalModifier=conceitos.length===1&&/^(?:(?:refere|relata|informa)(?: que)?\s+)?a (?:piora|melhora) da\s*$/.test(t.slice(0,c.inicio));
   const inicioContexto=site?(prev?site.inicio:0):nominalModifier?0:c.inicio;
   const fimContexto=next?next.inicio:texto.length;
   const local=texto.slice(inicioContexto,fimContexto),apos=site?texto.slice(b,fimContexto):'';
   let lado=site?lados(apos):[];
   const ladoAbreviado=/^\s+(dir|esq)\b/.exec(norm(apos));
   if(!lado.length&&site?.regiaoId&&ladoAbreviado)lado=[ladoAbreviado[1]==='dir'?'direito':'esquerdo'];
   if(!lado.length&&site&&/\b(?:bilateral(?:mente)?(?: nos| nas)?|ambos os|ambas as)\s+$/.test(t.slice(prev?.fim||0,a)))lado=['bilateral'];
   if(!lado.length&&site&&/\b(?:dois pes|duas maos|dois gluteos|ambos os pes|ambas as maos)\b/.test(norm(site.trecho||'')))lado=['bilateral'];
   if(!lado.length&&sites.length===1)lado=lados(texto);
   // Adjetivo plural no final de enumeração: ombro e cotovelo esquerdos.
   if(!lado.length&&sites.length>1&&/\b(?:direit[oa]s|esquerd[oa]s)\b/.test(t.slice(sites.at(-1).fim))&&lados(texto).length===1)lado=lados(texto);
   if(lado.length>1)lado=sites.length===1&&/\b(?:direit[oa]\s+e\s+esquerd[oa]|esquerd[oa]\s+e\s+direit[oa])\b/.test(norm(apos))?['bilateral']:[];
   const fimAncora=Math.max(c.fim,b)-inicioContexto,corte=fimAncora>0?local.slice(fimAncora).search(/[,;]/):-1;
   const oracao=corte>=0?local.slice(0,fimAncora+corte):local;
   const ep=escopo(texto,c.inicio,c.fim),temporal=tempo(/\b(?:atualmente|hoje|agora|persiste|continua)\b/.test(norm(local))?local:oracao),id=`${fatoId}:p${out.length}`;
   let papel='local';if(trajeto&&sites.length>1)papel=index===0?'origem_trajeto':'destino_trajeto';
   // Armadilha (19/12/2026): 'formigamento no braço até os dedos, dor no pescoço' — depois da vírgula começa outro sintoma: não é destino do trajeto.
   if(papel==='destino_trajeto'&&prev){const entre=t.slice(prev.fim,a),v=entre.search(/[,;]/);if(v>=0&&conceitos.some(k=>k.inicio>prev.fim+v&&k.inicio<a))papel='local';}
   if(site&&(root.KineSysClinicalLanguage?.alvoDeMovimento(texto,site)||index>0&&/\b(?:estender|flexionar|girar|rodar|elevar|levantar|movimentar|apertar|extensao d[eo]|flexao d[eo])\s+(?:(?:o|a|os|as)\s+)?$/.test(t.slice(Math.max(0,a-35),a))))papel='movimento_modificador';
   if(site&&/\b(?:biopsia|cirurgia|procedimento|operacao|infiltracao)(?:\s+(?:na|no|da|do|de))?\s+$/.test(t.slice(Math.max(0,a-40),a)))papel='procedimento_modificador';
   const prefixo=site&&!sites.some(s=>s.inicio>c.inicio&&s.inicio<site.inicio)?texto.slice(c.fim,site.inicio):'';
   const termo=texto.slice(c.inicio,c.fim),nt=norm(termo),qualidade=c.qualidade||(c.conceito==='parestesia'?/dorm|adorm/.test(nt)?'dormencia':/formig/.test(nt)?'formigamento':/choque/.test(nt)?'choque':'nao_especificada':c.conceito==='dor'&&/fisgada|pontada|desconforto/.test(nt)?nt:'');
   out.push({id,fatoId,tipo:'sintoma',conceito:c.conceito,qualidade,termo,regiaoId:site?.regiaoId||'',segmentoId:site?.segmentoId||'',estruturaId:site?.estruturaId||'',local:site?.trecho||'',contextoLocal:site?(prefixo+' '+texto.slice(site.inicio,fimContexto)).trim().replace(/\s+/g,' '):'',lado:lado[0]||'',
    ...ep,temporalidade:temporal.estado,tempo:temporal.expressoes,marcadoresTemporais:temporal.marcadores,papel,
    comportamento:root.KineSysClinicalLanguage?.comportamento(local)||[],
    qualificadoresLocal:root.KineSysClinicalLanguage?.qualificadoresLocal(texto,site)||[],
    quantificadores:numericos(local),origem:{inicio:base+Math.min(c.inicio,a),fim:base+Math.max(c.fim,b),trecho:texto.slice(Math.min(c.inicio,a),Math.max(c.fim,b))}});
  }
  sites.forEach((site,i)=>{
   const proximo=sites[i+1]?.inicio??texto.length;
   const antes=conceitos.filter(c=>c.inicio<=site.inicio),noTrecho=conceitos.filter(c=>c.inicio>=site.fim&&c.inicio<proximo);
   const c=antes.at(-1)||noTrecho[0];if(c){
    const compartilhados=[c];let anterior=antes.indexOf(c)-1;
    // Only a direct noun coordination may share this explicit site. Another
    // location, predicate, dose or date between symptoms stops propagation.
    while(anterior>=0){const previo=antes[anterior],seguinte=compartilhados[0],ponte=norm(texto.slice(previo.fim,seguinte.inicio));
     if(!/^\s*(?:(?:intensa|forte|leve|moderada|importante)\s+)?(?:e|,)\s*$/.test(ponte))break;
     compartilhados.unshift(previo);anterior--;
    }
    compartilhados.forEach(item=>add(item,site,i));
   }
  });
  conceitos.filter(c=>!out.some(p=>p.termo===texto.slice(c.inicio,c.fim))).forEach(c=>add(c,null,-1));
  if(/\b(?:diagnostico|diagnosticad[oa]|hipotese de|suspeita de)\b/.test(t)){
   const ep=escopo(texto,t.search(/diagnostico|diagnosticad|hipotese de|suspeita de/),texto.length);
   const marcador=/\b(?:diagnostico|diagnosticad[oa]|hipotese de|suspeita de)\b/.exec(t),rotuloDiagnostico=t.slice(marcador.index+marcador[0].length).replace(/^(?:\s+(?:previo|confirmado|de))+/,'').replace(/[.;,\s]+$/,'').trim();
   for(const regiaoId of regioes.length?regioes:[''])out.push({id:`${fatoId}:p${out.length}`,fatoId,tipo:'diagnostico_relatado',conceito:'diagnostico',rotuloDiagnostico,regiaoId,lado:'',...ep,
    certeza:/hipotese|suspeita|possivel/.test(t)?'hipotetica':'relatada',temporalidade:tempo(texto).estado,tempo:tempo(texto).expressoes,papel:'diagnostico_relatado',quantificadores:numericos(texto),origem:{inicio:base,fim:base+texto.length,trecho:texto}});
  }
  if(/\b(?:cirurgia|cirurgic\w*|artroplastia|artrodese|operad[oa]|operei)\b/.test(t)){
   const planejado=/\b(?:indicacao|indicad[oa]|indicou|aguarda|aguardando|planejad[oa]|programad[oa]|propost[oa]|vai operar)\b/.test(t),ep=escopo(texto,t.search(/cirurgia|cirurgic|artroplastia|artrodese|operad|operei/),texto.length);
   const procedimento=t.match(/\b(?:artroplastia|artrodese|cirurgia|operad[oa])\b/)?.[0]||'cirurgia';
   out.push({id:`${fatoId}:p${out.length}`,fatoId,tipo:'procedimento',conceito:'cirurgia',procedimento,regiaoId:regioes.length===1?regioes[0]:'',lado:lados(texto).length===1?lados(texto)[0]:'',...ep,
    certeza:planejado?'planejada':ep.certeza,temporalidade:planejado?'futura':tempo(texto).estado,tempo:tempo(texto).expressoes,papel:planejado?'indicacao_relatada':'procedimento_relatado',quantificadores:numericos(texto),origem:{inicio:base,fim:base+texto.length,trecho:texto}});
  }
  if(/\b(?:usa|toma|uso|medicamentos?|medicacao)\b/.test(t)){
   for(const m of texto.matchAll(/([\p{L}][\p{L}\s()/.-]{1,70}?)\s+(\d+(?:[.,]\d+)?)\s*(mg|mcg|g|ml|UI)\b/giu)){
    const nome=m[1].replace(/^(?:e\s+)?(?:(?:usa|toma|informa uso de|em uso de|medicamentos? em uso|medicamentos?)\s*:?\s*)/i,'').trim();
    if(!nome||/^(?:uso |informad[oa]|de |nao |sem )/i.test(nome))continue;
    const ep=escopo(texto,m.index,m.index+m[0].length);
    out.push({id:`${fatoId}:p${out.length}`,fatoId,tipo:'medicamento',conceito:'medicamento',medicamento:norm(nome.replace(/^e\s+/i,'')),dose:m[2].replace(',','.'),unidade:norm(m[3]),regiaoId:'',lado:'',...ep,temporalidade:tempo(texto).estado,tempo:[],papel:'uso_relatado',quantificadores:[m[2].replace(',','.')+' '+norm(m[3])],origem:{inicio:base+m.index,fim:base+m.index+m[0].length,trecho:m[0]}});
   }
  }
  return out;
 }
 function categoria(text,props){
  const t=norm(text);
  if(props.some(p=>p.tipo==='procedimento'&&p.certeza==='planejada'))return 'indicacoes_relatadas';
  if(props.some(p=>p.tipo==='diagnostico_relatado'))return 'diagnosticos_relatados';
  const sintomaAtual=props.some(p=>p.tipo==='sintoma'&&p.sujeito==='paciente'&&p.estado==='relatado'&&p.temporalidade!=='anterior');
  if(props.some(p=>p.sujeito==='outra_pessoa')||/^(?:(?:o|a) )?(?:mae|pai|irmao|irma|avo|avo materna|avo paterna)\b/.test(t)||!sintomaAtual&&/antecedente|historico|cirurgia|queimadura|pneumonia|septicemia/.test(t))return 'antecedentes';
  if(/\b(?:apos isso|desde entao|por isso|essa dor|o mesmo sintoma)\b/.test(t))return 'continuidade';
  if(/\b(?:ao dormir|sono|despert\w*|acorda|noite|noturn\w*)\b/.test(t))return 'repercussoes';
  if(/\b(?:telefone|celular|rotina|trabalho|trabalha|computador|notebook|destr[oa]|canhot[oa])\b/.test(t)&&!props.some(p=>p.conceito==='dor'))return 'rotina';
  if(/\b(?:gama|resultado|laboratorial)\b/.test(t))return 'informacoes_complementares';
  return props.length&&!props.some(p=>p.conceito==='dor')?'associados':'queixa';
 }
 function analisar(value,opcoes={}){
  const origem=String(value||''),fatos=[],proposicoes=[],relacoes=[],pendencias=[],marcadoresEstruturais=[];
  recortes(origem,opcoes).forEach((parte,indice)=>{
   const structure=root.KineSysClinicalLanguage?.separarEstrutura(parte.trecho);
   if(structure?.marcador){
    marcadoresEstruturais.push({campo:opcoes.campo||'paciente_hma',inicio:parte.inicio,fim:parte.inicio+structure.offset,trecho:origem.slice(parte.inicio,parte.inicio+structure.offset),tipo:structure.tipo||'rotulo_documental',uso:'estrutura_nao_achado'});
    parte={...parte,inicio:parte.inicio+structure.offset,trecho:structure.conteudo};
    if(!parte.trecho.trim())return;
   }
   const id=`hma:${indice}`,redacao=opcoes.realizar?opcoes.realizar(parte.trecho):sentence(parte.trecho.replace(/^(?:mas|porém|porem|entretanto|além disso|alem disso|e)\s+/i,''));
   const props=proposicoesDaFrase(parte.trecho,parte.inicio,id);
   const fato={id,tipo:'relato',redacao,categoria:categoria(parte.trecho,props),proposicoes:props,
    atributos:{conceitos:props.map(p=>({nome:p.conceito,estado:p.estado})),regioes:uniq(props.map(p=>p.regiaoId)),lados:uniq(props.map(p=>p.lado)),temporalidade:tempo(parte.trecho).estado,incerteza:props.some(p=>p.certeza==='hipotetica'||p.estado==='indeterminado'),quantificadores:uniq(props.flatMap(p=>p.quantificadores))},
    origens:[{campo:opcoes.campo||'paciente_hma',indice,inicio:parte.inicio,fim:parte.fim,trecho:origem.slice(parte.inicio,parte.fim),trechoNormalizado:parte.trecho}]};
   fato.linguagem=root.KineSysClinicalLanguage?.analisarOracao(parte.trecho,props,parte.inicio)||null;
   for(const p of fato.linguagem?.pendencias||[])pendencias.push({...p,fatoId:id,inicio:parte.inicio+p.inicio,fim:parte.inicio+p.fim});
   if(/\b(?:esse|essa|isso|ela|ele)\b/.test(norm(parte.trecho))&&props.length===0)pendencias.push({fatoId:id,tipo:'referencia_nao_resolvida',mensagem:'Referência sem vínculo anatômico inequívoco; mantida a redação de origem.'});
   if(props.some(p=>!p.regiaoId&&!p.segmentoId&&p.tipo==='sintoma'&&p.estado!=='negado'&&!['tontura','vertigem','febre'].includes(p.conceito)))pendencias.push({fatoId:id,tipo:'local_nao_especificado',mensagem:'Há sintoma sem localização inequívoca.'});
   fatos.push(fato);proposicoes.push(...props);
  });
  if(root.KineSysClinicalLanguage){
   const documental={origem,fatos,proposicoes,relacoes,pendencias};
   root.KineSysClinicalLanguage.resolverReferencias(documental,{entidades,proposicoes:proposicoesDaFrase,realizar:opcoes.realizar});
   pendencias.splice(0,pendencias.length,...documental.pendencias);proposicoes.splice(0,proposicoes.length,...fatos.flatMap(f=>f.proposicoes));
   for(const f of fatos){f.atributos.lados=uniq(f.proposicoes.map(p=>p.lado));f.atributos.conceitos=f.proposicoes.map(p=>({nome:p.conceito,estado:p.estado}));}
  }
  const problemas=new Map();
  proposicoes.filter(p=>p.regiaoId&&p.estado==='relatado'&&p.certeza!=='hipotetica'&&p.sujeito==='paciente'&&p.temporalidade!=='anterior'&&!['destino_trajeto','movimento_modificador','procedimento_modificador'].includes(p.papel)&&p.tipo!=='procedimento').forEach(p=>{
   const chave=p.regiaoId+'|'+p.lado+(p.estruturaId?'|'+p.estruturaId:'')+(p.qualificadoresLocal?.length?'|'+p.qualificadoresLocal.join(','):'');
   if(!problemas.has(chave))problemas.set(chave,{id:'problema:'+chave,regiaoId:p.regiaoId,lado:p.lado,estado:'a_investigar',fatoIds:[],proposicaoIds:[],diagnosticoApenasRelatado:p.tipo==='diagnostico_relatado'});
   const pr=problemas.get(chave);pr.fatoIds=uniq([...pr.fatoIds,p.fatoId]);pr.proposicaoIds.push(p.id);
  });
  // Contradição só dentro do mesmo evento anatômico/lado/momento/sujeito.
  proposicoes.forEach((a,i)=>proposicoes.slice(i+1).forEach(b=>{
   if(!a.regiaoId||a.tipo!==b.tipo||a.conceito!==b.conceito||a.regiaoId!==b.regiaoId||a.lado!==b.lado||a.sujeito!==b.sujeito||a.temporalidade!==b.temporalidade||JSON.stringify(a.tempo)!==JSON.stringify(b.tempo))return;
   const local=p=>p.estruturaId||norm(p.local||'').replace(/^(?:coluna )?(?:pescoco|cervical)$/,'cervical').replace(/^(?:coluna )?(?:lombar|lombossacra)$/,'lombar').replace(/^calcaneo$/,'calcanhar');
   if(local(a)!==local(b)||JSON.stringify(a.qualificadoresLocal||[])!==JSON.stringify(b.qualificadoresLocal||[]))return;
   if(new Set([a.estado,b.estado]).has('relatado')&&new Set([a.estado,b.estado]).has('negado')&&a.certeza==='relatada'&&b.certeza==='relatada')relacoes.push({tipo:'possivel_contradicao',de:a.fatoId,para:b.fatoId,proposicoes:[a.id,b.id]});
  }));
  return {versao:VERSION,origem,fatos,proposicoes,problemas:[...problemas.values()],relacoes,pendencias,marcadoresEstruturais,manterOrdem:fatos.some(f=>f.categoria==='continuidade')||pendencias.some(p=>p.tipo==='referencia_nao_resolvida')};
 }
 function planejar(relato){
  const ordem=['queixa','associados','repercussoes','diagnosticos_relatados','indicacoes_relatadas','antecedentes','informacoes_complementares','rotina','continuidade'],grupos=new Map();
  // Agrupa problemas regionais apenas quando cada frase de sintoma tem vínculo
  // inequívoco. "Essa dor" e sintomas sem localização não migram entre regiões.
  const sintomas=relato.fatos.filter(f=>['queixa','associados'].includes(f.categoria)&&f.proposicoes.some(p=>p.tipo==='sintoma'&&p.estado==='relatado'&&p.certeza==='relatada'&&p.sujeito==='paciente'));
  const chaveRegiao=f=>{const props=f.proposicoes.filter(p=>p.tipo==='sintoma'&&p.estado==='relatado'&&p.sujeito==='paciente'&&!['destino_trajeto','movimento_modificador','procedimento_modificador'].includes(p.papel)),locais=uniq(props.map(p=>p.regiaoId||p.segmentoId)),eventos=uniq(props.map(p=>JSON.stringify([p.lado,p.estruturaId,p.qualificadoresLocal,p.temporalidade,p.tempo,p.marcadoresTemporais])));return props.every(p=>p.regiaoId||p.segmentoId)&&locais.length===1&&eventos.length===1?locais[0]+'|'+eventos[0]:'';};
  const porProblema=!relato.manterOrdem&&sintomas.length>1&&sintomas.every(f=>chaveRegiao(f))&&uniq(sintomas.map(chaveRegiao)).length>1;
  relato.fatos.forEach(f=>{const tipo=relato.manterOrdem?'queixa':porProblema&&sintomas.includes(f)?'problema:'+chaveRegiao(f):f.categoria;if(!grupos.has(tipo))grupos.set(tipo,[]);grupos.get(tipo).push(f);});
  const blocos=[];
  const chaves=porProblema?[...grupos.keys()].filter(k=>k.startsWith('problema:')).concat(ordem.filter(k=>grupos.has(k))):ordem.filter(k=>grupos.has(k));
  chaves.forEach(chave=>{
   const tipo=chave.startsWith('problema:')?'queixa':chave;
   const fs=grupos.get(chave);
   const omitidos=new Set(),textos=new Map();
   const primeiras=new Map();fs.forEach(f=>{const chave=norm(f.redacao),primeira=primeiras.get(chave);if(primeira){omitidos.add(f.id);f.realizacoes=[primeira.redacao];relato.relacoes.push({tipo:'mesmo_fato_repetido',de:f.id,para:primeira.id});}else primeiras.set(chave,f);});
   const simples=fs.filter(f=>!omitidos.has(f.id)&&/^Relata dor (?:no|na|nos|nas|em ambos|em ambas) [^.;]+\.$/.test(f.redacao)&&!f.atributos.incerteza&&!/(?<!\p{L})(?:e|mas|com|porém|após|quando|há|desde|durante)(?!\p{L})|,/iu.test(f.redacao.slice(11,-1))&&f.proposicoes.every(p=>p.sujeito==='paciente'&&p.estado==='relatado'&&!p.tempo?.length&&!p.marcadoresTemporais?.length&&!p.quantificadores?.length));
   if(simples.length>1&&!relato.manterOrdem){
    const frase='Relata dor '+natural(simples.map(f=>f.redacao.slice(11,-1)))+'.';textos.set(simples[0].id,frase);
    simples.forEach((f,i)=>{f.realizacoes=[frase];if(i)omitidos.add(f.id);});
   }
   if(!relato.manterOrdem){
    // A frequency fragment can complete only the immediately preceding,
    // explicit occurrence clause. Keep both sources; never pick an anatomy.
    fs.forEach((f,i)=>{
     const previous=fs[i-1];if(!previous||omitidos.has(previous.id)||previous.analiseDocumental?.modelo!=='ocorrencia_explicita'||!/^Porém com menos frequ[eê]ncia\.$/iu.test(f.redacao))return;
     const allPrevious=relato.fatos.indexOf(previous),allCurrent=relato.fatos.indexOf(f);
     if(allCurrent!==allPrevious+1)return;
     const phrase=(textos.get(previous.id)||previous.redacao).replace(/\.$/,'')+', porém com menos frequência.';
     const check=validar(analisar(previous.origens[0].trecho+' '+f.origens[0].trecho),phrase);
     if(!check.ok)return;
     textos.set(previous.id,phrase);omitidos.add(f.id);previous.realizacoes=f.realizacoes=[phrase];
     relato.relacoes.push({tipo:'continuacao_documental_frequencia',de:f.id,para:previous.id});
    });
    const generico=fs.find(f=>f.redacao==='Refere persistência da dor.'),detalhado=fs.find(f=>/^Refere persistência da dor há .+\.$/.test(f.redacao));
    if(generico&&detalhado){omitidos.add(generico.id);generico.realizacoes=[detalhado.redacao];relato.relacoes.push({tipo:'detalhado_por',de:generico.id,para:detalhado.id});}
    // "Relata que a dor X. Relata que a dor Y." consecutivos e próprios do paciente viram uma oração
    // coordenada com o sujeito explícito repetido; validada contra as duas origens.
    fs.forEach((f,i)=>{
     const anterior=fs[i-1];if(!anterior||omitidos.has(anterior.id)||omitidos.has(f.id))return;
     const ra=textos.get(anterior.id)||anterior.redacao,rc=textos.get(f.id)||f.redacao,pa=/^Relata que a dor ([^.;]+)\.$/u.exec(ra),pc=/^Relata que a dor ([^.;]+)\.$/u.exec(rc);
     if(!pa||!pc||/ e que a dor /.test(pa[1])||relato.fatos.indexOf(f)!==relato.fatos.indexOf(anterior)+1)return;
     if(![anterior,f].every(x=>x.proposicoes.length&&x.proposicoes.every(p=>p.sujeito==='paciente')))return;
     const frase=`Relata que a dor ${pa[1]} e que a dor ${pc[1]}.`,check=validar(analisar(anterior.origens[0].trecho+' '+f.origens[0].trecho),frase);
     if(!check.ok)return;
     textos.set(anterior.id,frase);omitidos.add(f.id);anterior.realizacoes=f.realizacoes=[frase];
     relato.relacoes.push({tipo:'coordenacao_mesmo_sujeito',de:f.id,para:anterior.id});
    });
    const sono=fs.find(f=>f.redacao==='A dor piora ao dormir.'),despertar=fs.find(f=>f.redacao==='A dor provoca despertares noturnos.');
    if(sono&&despertar){
     const frase='A dor piora ao dormir e provoca despertares noturnos.',primeiro=fs.indexOf(sono)<fs.indexOf(despertar)?sono:despertar,segundo=primeiro===sono?despertar:sono;
     textos.set(primeiro.id,frase);omitidos.add(segundo.id);sono.realizacoes=despertar.realizacoes=[frase];relato.relacoes.push({tipo:'mesmo_comportamento_dos_sintomas',de:sono.id,para:despertar.id});
    }
   }
   let bloco={tipo,fatos:[],texto:''};
   const active=fs.filter(f=>!omitidos.has(f.id));
   active.forEach((f,index)=>{
    const anterior=bloco.fatos.length?relato.fatos.find(x=>x.id===bloco.fatos.at(-1)):null;
    const inicio=f.origens?.[0]?.inicio,fimAnterior=anterior?.origens?.at(-1)?.fim;
    const transicao=(relato.marcadoresEstruturais||[]).some(m=>m.tipo==='transicao_discursiva'&&m.inicio>=(fimAnterior??Infinity)&&m.fim<=(inicio??-1));
    if(bloco.texto&&transicao){blocos.push(bloco);bloco={tipo,fatos:[],texto:''};}
    const base=textos.get(f.id)||f.redacao;
    const texto=root.KineSysDocumentAnalyzer?.redigirFatoPlanejado(f,base,/(?:^|\. )(?:Relata|Há também) [^.]*\.$/u.test(bloco.texto||blocos.at(-1)?.texto||''))||base;
    // Do not cut a coherent topic at 550 characters or leave an isolated final
    // sentence. Only split a long topic when both sides keep several facts.
    if(bloco.texto.length>900&&bloco.fatos.length>=4&&active.length-index>=3){blocos.push(bloco);bloco={tipo,fatos:[],texto:''};}
    bloco.texto+=(bloco.texto?' ':'')+texto;bloco.fatos.push(...fs.filter(o=>o.id===f.id||o.realizacoes?.includes(texto)).map(o=>o.id));
   });if(bloco.texto)blocos.push(bloco);
   // A repeated source follows the final realization of its representative,
   // including a sentence combined from multiple distinct (not repeated) facts.
   relato.relacoes.filter(r=>r.tipo==='mesmo_fato_repetido').forEach(r=>{const original=fs.find(f=>f.id===r.para),duplicate=fs.find(f=>f.id===r.de);if(original&&duplicate)duplicate.realizacoes=original.realizacoes?.slice()||[textos.get(original.id)||original.redacao];});
  });
  return blocos;
 }
 function assinatura(p){return [p.tipo,p.conceito,p.qualidade||'',p.rotuloDiagnostico||'',p.procedimento||'',p.medicamento||'',p.dose||'',p.unidade||'',p.regiaoId,p.segmentoId||'',p.estruturaId||'',p.lado,p.estado,p.sujeito,p.certeza,p.temporalidade,p.papel,(p.comportamento||[]).join(',')].join('|');}
 function compativel(a,b){
  if(a.tipo!==b.tipo||a.conceito!==b.conceito||a.regiaoId!==b.regiaoId||a.lado!==b.lado||a.estado!==b.estado||a.sujeito!==b.sujeito)return false;
  if((a.segmentoId||'')!==(b.segmentoId||''))return false;
  if((a.estruturaId||'')!==(b.estruturaId||''))return false;
  if(JSON.stringify(a.qualificadoresLocal||[])!==JSON.stringify(b.qualificadoresLocal||[]))return false;
  if(JSON.stringify(a.comportamento||[])!==JSON.stringify(b.comportamento||[]))return false;
  if((a.qualidade||'')!==(b.qualidade||'')||(a.medicamento||'')!==(b.medicamento||'')||(a.dose||'')!==(b.dose||'')||(a.unidade||'')!==(b.unidade||''))return false;
  if((a.rotuloDiagnostico||'')!==(b.rotuloDiagnostico||'')||(a.procedimento||'')!==(b.procedimento||''))return false;
  if(a.certeza!==b.certeza||a.temporalidade!==b.temporalidade)return false;
  if(a.papel!==b.papel)return false;
  return a.tempo.every(v=>b.tempo.some(x=>norm(x)===norm(v)))&&a.quantificadores.every(v=>b.quantificadores.includes(v));
 }
 function validar(relato,texto,adicionais=[]){
  const lido=analisar(texto,{coordenacaoExplicita:true}),originais=[...relato.proposicoes,...adicionais.flatMap(t=>analisar(t).proposicoes)],ausentes=[],introduzidas=[];
  relato.proposicoes.forEach(p=>{const cs=lido.proposicoes.filter(g=>compativel(p,g));if(!cs.length||!(p.marcadoresTemporais||[]).every(m=>cs.some(g=>(g.marcadoresTemporais||[]).includes(m))))ausentes.push({proposicaoId:p.id,fatoId:p.fatoId,esperado:assinatura(p)});});
  lido.proposicoes.filter(p=>p.regiaoId||p.tipo==='procedimento'||p.tipo==='medicamento'||p.tipo==='sintoma'&&['tontura','vertigem','febre'].includes(p.conceito)).forEach(p=>{const cs=originais.filter(o=>compativel(p,o));if(!cs.length||!(p.marcadoresTemporais||[]).every(m=>cs.some(o=>(o.marcadoresTemporais||[]).includes(m))))introduzidas.push({trecho:p.origem.trecho,observado:assinatura(p)});});
  // Associação regional não autoriza escrever causalidade. Marcadores causais
  // novos exigem revisão mesmo quando todas as palavras clínicas estão presentes.
  const causal=/\b(?:causad[oa]s? por|decorrente de|devido a|secundari[oa] a|em decorrencia de|responsavel por)\b/g;
  const base=norm([relato.origem||'',...adicionais].join(' ')),nexosBase=matches(base,causal),nexosTexto=matches(norm(texto),causal);
  const causalidade=nexosTexto.filter((n,i)=>nexosTexto.slice(0,i+1).filter(x=>x.texto===n.texto).length>nexosBase.filter(x=>x.texto===n.texto).length).map(n=>({tipo:'vinculo_causal_novo',marcador:n.texto}));
  return {ok:!ausentes.length&&!introduzidas.length&&!causalidade.length,ausentes,introduzidas,causalidade,limites:relato.pendencias};
 }
 function porRegiao(relato,id){
  // Não leva sintomas/diagnósticos de outra região para uma hipótese local.
  // Relato de UMA região só: trecho sem região explícita ("agora ele trava", "dor na parte de dentro") pertence
  // a ela (19/12/2026). Antes sumia da história regional e a evidência mais forte do caso não chegava às hipóteses.
  const regioesDoRelato=uniq(relato.fatos.flatMap(f=>f.proposicoes.map(p=>p.regiaoId).concat(entidades(f.origens[0]?.trecho||'').map(e=>e.regiaoId))).filter(Boolean));
  const herdaRegiao=f=>regioesDoRelato.length===1&&regioesDoRelato[0]===id&&
    !entidades(f.origens[0]?.trecho||'').some(e=>e.regiaoId||e.segmentoId)&&
    (!f.proposicoes.length||f.proposicoes.some(p=>!p.regiaoId&&p.sujeito==='paciente'&&p.temporalidade!=='anterior'));
  return relato.fatos.filter(f=>f.proposicoes.some(p=>p.regiaoId===id&&p.sujeito==='paciente'&&p.temporalidade!=='anterior')||herdaRegiao(f)||
    // Vocabulário não extraído (por exemplo um nome de condição) não deve
    // desaparecer do analisador clínico já existente. Só admite aqui uma região
    // explícita única, deixando negação/sujeito ao analisador clínico original.
    !f.proposicoes.length&&(()=>{const ids=uniq(entidades(f.origens[0].trecho).map(e=>e.regiaoId));return ids.length===1&&ids[0]===id;})())
   .map(f=>{
    const props=f.proposicoes.filter(p=>p.regiaoId===id),outras=f.proposicoes.filter(p=>p.regiaoId&&p.regiaoId!==id);
    // Segmento multirregional simples pode ser reconstituído por slots; caso
    // contrário fica disponível como contexto, sem inventar uma frase parcial.
    return {fatoId:f.id,texto:f.redacao,proposicoes:copy(props),compartilhado:outras.some(p=>!['destino_trajeto','movimento_modificador','procedimento_modificador'].includes(p.papel))&&!props.some(p=>p.papel==='origem_trajeto')};
   });
 }
 root.KineSysSemanticGraph=Object.freeze({version:VERSION,analisar,planejar,validar,porRegiao,proposicoesDaFrase,assinatura,entidades,recortes,escopo});
})(typeof window==='undefined'?globalThis:window);
