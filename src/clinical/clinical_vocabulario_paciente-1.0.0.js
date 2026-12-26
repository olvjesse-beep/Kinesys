/* KineSys — vocabulário do paciente (19/12/2026)
   Traduz para a linguagem que o motor entende, ANTES da análise, o que o fisioterapeuta costuma copiar
   da fala do paciente ou do encaminhamento: regionalismos (cadeiras, cangote, batata da perna), erros de
   digitação (juelho), siglas (PO, ATQ, ATJ), códigos CID e estruturas anatômicas sem a região (menisco,
   supraespinal, L4-L5). Também retira frases sobre terceiros ("o marido teve túnel do carpo") e corrige
   leituras enganosas ("peito do pé" não é tórax; "em pé" não é queixa no pé).
   O texto digitado na tela NUNCA é alterado: só a cópia usada pelo raciocínio. */
(function(root){
  'use strict';
  // [regex sobre o texto original (case-insensitive, acentos opcionais), substituição]
  const A='[aáàâã]',E='[eéê]',I='[ií]',O='[oóôõ]',U='[uú]',C='[cç]';
  const L='[\\wÀ-ÿ]',B='(?:(?<!'+L+')(?='+L+')|(?<='+L+')(?!'+L+'))';
  const rx=(s)=>new RegExp(s.split('\\b').join(B).replace(/\{a\}/g,A).replace(/\{e\}/g,E).replace(/\{i\}/g,I).replace(/\{o\}/g,O).replace(/\{u\}/g,U).replace(/\{c\}/g,C),'gi');
  const REGRAS=[
    // ---- leituras enganosas (primeiro) ----
    [rx('\\bpeito do p{e}\\b'),'dorso do pé'],
    [rx('\\bpeito dos p{e}s\\b'),'dorso dos pés'],
    // ---- erros de digitação / abreviações de mensagem ----
    [rx('\\b(?:juelho|joeio|jolho|joelio|jowlho|joleho|joehlo)(s?)\\b'),'joelho$1'],
    [rx('\\b(?:tornozello|tornosselo|tornozolo|tornoselo)\\b'),'tornozelo'],
    [rx('\\b(?:conbro|onbro|ombo)\\b'),'ombro'],
    [rx('\\bcotuvelo\\b'),'cotovelo'],
    [rx('\\bpescosso\\b'),'pescoço'],
    [rx('\\bqdo\\b'),'quando'],[rx('\\bdmais\\b'),'demais'],[rx('\\bvc\\b'),'você'],[rx('\\bpq\\b'),'porque'],
    [rx('\\bt{a}\\b(?= (?:doendo|dolorid|inchad|travad|ruim|dormente|formigando))'),'está'],
    // 3ª rodada (19/12/2026): jargão esportivo, testes positivos citados na QP e foco da queixa
    [rx('\\b(?:shin splints?|canelite)\\b'),'canelite (dor por estresse tibial)'],
    [rx('\\b(?:jumper.?s? knee|joelho do saltador)\\b'),'tendinopatia patelar'],
    [rx('\\b(?:runner.?s? knee|joelho de corredor)\\b'),'dor no joelho de corredor (patelofemoral ou trato iliotibial)'],
    [rx('\\b(?:tennis elbow|cotovelo de tenista)\\b'),'tendinopatia lateral do cotovelo'],
    [rx('\\b(?:golfer.?s? elbow|cotovelo de golfista)\\b'),'tendinopatia medial do cotovelo'],
    [rx('\\bpubalgia\\b'),'pubalgia (dor na virilha)'],
    [rx('^(les{a}o muscular|contus{a}o|estiramento|distens{a}o) n(a|o) '),'dor e $1 n$2 '],
    [rx(',? (?:com|e|tem) (?:hist{o}rico|antecedente) (?:pessoal )?de '),'. Antecedente de '],
    [rx('\\bn{a}o (?:consegue )?estica(?:r)? a ponta do dedo\\b'),'ponta do dedo caída'],
    [rx('\\bpaulistinha\\b'),'paulistinha (contusão na coxa)'],
    // Linguagem leiga que não abria a região (teste em massa 19/12/2026)
    [rx('\\btorci o p{e}\\b'),'torci o tornozelo'],
    [rx('\\btorcicolo\\b'),'torcicolo (dor cervical)'],
    [rx('\\b(?:no meio das costas|nas costas no meio|meio das costas)\\b'),'na coluna torácica (meio das costas)'],
    [rx('\\bestalos? (?:ao|quando|pra|para) mastigar\\b'),'estalo na mandíbula ao mastigar'],
    [rx('\\benxaqueca\\b'),'enxaqueca (dor de cabeça)'],
    [rx('\\b(?:tendinite|tendinopatia|bursite) d{o} gl{u}t{e}{o}(?: m{e}dio| m{i}nimo)?\\b'),'tendinopatia glútea (dor lateral do quadril)'],
    [rx('\\bbursite (?:n{o}|d{o}) ombro\\b'),'bursite subacromial do ombro'],
    [rx('\\b(?:sem|nega|negativ[oa]s?(?: para)?) (?:o )?(?:(?:sinal|teste|manobra)s? (?:de )?)?(?:neer|hawkins|jobe)(?: (?:e|nem) (?:neer|hawkins|jobe))*(?: (?:\\+|positivos?))?,?'),''],
    [rx('\\b(?:sinal|teste|manobra)s? de (?:neer|hawkins|jobe)(?:(?:,| e) (?:de )?(?:neer|hawkins|jobe))*(?: (?:\\+|positivos?))'),'testes de impacto positivos (sintoma relacionado ao manguito rotador)'],
    [rx('\\b(?:neer|hawkins|jobe)(?: e (?:neer|hawkins|jobe))* ?(?:\\+|positivos?)'),'testes de impacto positivos (sintoma relacionado ao manguito rotador)'],
    [rx('\\bn{a}o (?:sente|sinto|tem|tenho) dor,? (?:s{o}|apenas|somente) '),''],
    [rx('\\b(?:mas )?o que (?:mais )?(?:incomoda|d{o}i)(?: mais| mesmo| de verdade)* {e} (?:o|a) (pesco{c}o|lombar|ombro|joelho|quadril|tornozelo|cotovelo|punho)\\b'),'dor principal no $1'],
    [rx('\\b(\\d{1,2}) ?a\\b(?=[ ,.;])'),'$1 anos'],
    [rx('\\b(?:emagreceu|emagrecendo|emagreci|perdeu|perdi)(?: (?:uns |cerca de |mais de )?\\d+ ?(?:kg|quilos?))? sem (?:querer|motivo|explica{c}{a}o|fazer dieta)\\b'),'perda de peso inexplicada'],
    [rx('\\bperd(?:e|eu|endo|ido)(?: muito)? peso sem (?:querer|motivo|explica{c}{a}o|fazer dieta)\\b'),'perda de peso inexplicada'],
    [rx('\\bformigand[oa]\\b'),'com formigamento'],[rx('\\bformigam\\b'),'têm formigamento'],
    [rx('\\bdorment(?:e|es)\\b'),'com dormência'],
    // ---- "meu joelho tá doendo demais" → "dor no joelho" (o banco descreve a queixa como "dor ...") ----
    [rx('\\b(?:(?:meu|minha|meus|minhas|o|a|os|as) )?(joelhos?|ombros?|cotovelos?|punhos?|m{a}os?|tornozelos?|p{e}s?|quadril|quadris|costas|coluna|lombar|pesco{c}o|calcanhar|calcanhares|virilha|nuca|bra{c}os?|pernas?|dedos?|polegar)\\s+(?:(?:est{a}|t{a}|estava|anda|vive|fica|ficam|est{a}o)\\s+)?(?:doendo|d{o}i|doem|doeu|dolorid[oa]s?)(?:\\s+(?:demais|muito|bastante|um pouco|sempre))?\\b'),
      (m,p)=>{const f=/^(?:m[aã]os?|costas|coluna|lombar|virilha|nuca|pernas?)$/i.test(p);return 'dor '+(f?(/s$/i.test(p)?'nas ':'na '):(/s$/i.test(p)?'nos ':'no '))+p;}],
    // ---- verbos na 1ª pessoa / gerúndio → forma que o banco usa ----
    [rx('\\b(?:quando|qd|ao|se) (?:eu )?(?:des{c}o|desce|descendo|descia|descer) (?:a |as |uma |de )?escadas?\\b'),'ao descer escadas'],
    [rx('\\b(?:des{c}o|descendo) (?:a |as )?escadas?\\b'),'ao descer escadas'],
    [rx('\\b(?:quando|qd|ao|se) (?:eu )?(?:subo|sobe|subindo|subia|subir) (?:a |as |uma |de )?escadas?\\b'),'ao subir escadas'],
    [rx('\\b(?:subo|subindo) (?:a |as )?escadas?\\b'),'ao subir escadas'],
    [rx('\\b(?:quando|qd|ao|se) (?:eu )?(?:agacho|agacha|agachando|agachava)\\b'),'ao agachar'],
    [rx('\\b(?:quando|qd|ao|se) (?:eu )?(?:corro|correndo|corria)\\b'),'ao correr'],
    [rx('\\b(?:quando|qd|ao|se) (?:eu )?(?:levanto|levantando) (?:o |a )?bra{c}o\\b'),'ao elevar o braço'],
    // ---- regionalismos / fala do paciente ----
    [rx('\\b(?:dor|dores|d{o}i|doem|doendo) (?:n|d)?as cadeiras\\b'),'dor lombar'],
    [rx('\\bcadeiras\\b(?= (?:d{o}i|doem|doendo|travad))'),'região lombar'],
    [rx('\\bnas cadeiras\\b'),'na região lombar'],
    [rx('\\b(?:cangote|cacha{c}o|cogote)\\b'),'pescoço'],
    [rx('\\bespinha{c}o\\b'),'coluna lombar'],
    [rx('\\bbatata da perna\\b'),'panturrilha'],[rx('\\bbarriga da perna\\b'),'panturrilha'],
    [rx('\\bboca do est{o}mago\\b'),'região epigástrica'],
    [rx('\\bp{e} da barriga\\b'),'região abdominal inferior'],
    [rx('\\bsaboneteira\\b'),'clavícula'],
    [rx('\\bmunheca\\b'),'punho'],
    [rx('\\bded{a}o do p{e}\\b'),'hálux'],
    [rx('\\b(?:travou|travei|trava|travada|travado) (?:a|minha) coluna\\b'),'travou a coluna lombar, dor lombar aguda'],
    [rx('\\b(?:travou|travei|trava|travada|travado) (?:as|minhas) costas\\b'),'travou a coluna lombar, dor lombar aguda'],
    [rx('\\bmau jeito na coluna\\b'),'mau jeito com dor lombar'],
    [rx('\\b(?:parte de cima|parte alta|alto) das costas\\b'),'coluna torácica'],
    [rx('\\b(?:parte de baixo|parte baixa|final|fim) das costas\\b'),'região lombar'],
    [rx('\\bmeio das costas\\b'),'coluna torácica'],
    [rx('\\b(?:dor|dores|d{o}i|doem|doendo) (?:n|d)as costas\\b'),'dor lombar (costas)'],
    [rx('\\b(?:dor|dores) na coluna\\b(?! (?:cervical|tor{a}cica|lombar|dorsal))'),'dor lombar (coluna)'],
    [rx('\\b(?:n|d)as costas\\b'),'na região lombar (costas)'],
    [rx('\\bnervo ci{a}tico\\b'),'nervo ciático lombar'],
    [rx('\\bci{a}tica\\b'),'lombociatalgia'],
    // ---- estruturas anatômicas sem a região escrita ----
    [rx('\\b(menisco|meniscos|meniscal|ligamento cruzado|cruzado anterior|cruzado posterior|patelar|tend{a}o patelar)( medial| lateral| anterior| posterior)?\\b(?! d[oe] joelho)'),'$1$2 do joelho'],
    [rx('\\b(supra[- ]?espinh?al|supra[- ]?espinhoso|infra[- ]?espinh?al|infra[- ]?espinhoso|subescapular|manguito rotador|cabe{c}a longa do b{i}ceps)\\b(?! d[oe] ombro)'),'$1 do ombro'],
    [rx('\\bepicondil(?:ite|algia|opatia|ose)? lateral\\b'),'tendinopatia lateral do cotovelo (epicondilalgia lateral)'],
    [rx('\\bepicondil(?:ite|algia|opatia|ose)? medial\\b|\\bepitroclei?te\\b'),'tendinopatia medial do cotovelo (epicondilalgia medial)'],
    [rx('(?<!\\()\\bepicondil(?:ite|algia)\\b(?! (?:lateral|medial))'),'tendinopatia lateral do cotovelo (epicondilalgia)'],
    [rx('\\b(fasc{i}te plantar|fasciopatia plantar|espor{a}o de calc{a}neo)\\b'),'$1 no calcanhar'],
    [rx('\\b(?:L[1-5]|T1[0-2]|T[1-9])\\s*[-/]\\s*(?:L[1-5]|S1)\\b'),(m)=>m+' (coluna lombar)'],
    [rx('\\bC[1-7]\\s*[-/]\\s*(?:C[2-7]|T1)\\b'),(m)=>m+' (coluna cervical)'],
    [rx('\\bT(?:[1-9]|1[0-2])\\s*[-/]\\s*T(?:[1-9]|1[0-2])\\b'),(m)=>m+' (coluna torácica)'],
    [rx('\\b(?:gastrocn{e}mio|g{e}meos|s{o}leo|tr{i}ceps sural)\\b'),(m)=>m+' (panturrilha)'],
    // ---- siglas cirúrgicas ----
    [rx('\\bP\\.?O\\.?(?= (?:de|da|do|imediato|tardio|recente))'),'pós-operatório'],
    [rx('\\bp{o}s[- ]?op\\b\\.?'),'pós-operatório'],
    [rx('\\bATQ\\b'),'artroplastia total de quadril'],
    [rx('\\bATJ\\b'),'artroplastia total de joelho'],
    [rx('\\bartroplastia (total |parcial )?(?:do |de )?quadril\\b|\\bpr{o}tese (?:total )?(?:do |de |no )quadril\\b'),'cirurgia de prótese no quadril (artroplastia de quadril)'],
    [rx('\\bartroplastia (total |parcial )?(?:do |de )?joelho\\b|\\bpr{o}tese (?:total )?(?:do |de |no )joelho\\b'),'cirurgia de prótese no joelho (artroplastia de joelho)'],
    [rx('\\bartroplastia (?:total |reversa )?(?:do |de )?ombro\\b|\\bpr{o}tese (?:do |de |no )ombro\\b'),'cirurgia de prótese no ombro (artroplastia de ombro)'],
    // ---- CID-10 frequentes no encaminhamento ----
    ...[
      ['M54\\.?5','lombalgia (dor lombar)'],['M54\\.?4','lombociatalgia (dor lombar com irradiação para a perna)'],['M54\\.?2','cervicalgia (dor cervical)'],
      ['M54\\.?6','dorsalgia (dor na coluna torácica)'],['M54\\.?1','radiculopatia'],['M51\\.?1','hérnia de disco lombar com radiculopatia'],
      ['M50\\.?1','hérnia de disco cervical com radiculopatia (dor cervical irradiada para o braço)'],['M53\\.?1','síndrome cervicobraquial (dor cervical irradiada para o braço)'],
      ['M75\\.?0','capsulite adesiva do ombro'],['M75\\.?1','síndrome do manguito rotador (dor no ombro)'],['M75\\.?3','tendinite calcária do ombro'],['M75\\.?4','síndrome do impacto do ombro'],
      ['M77\\.?0','epicondilite medial do cotovelo'],['M77\\.?1','epicondilite lateral do cotovelo'],['M72\\.?2','fascite plantar no calcanhar'],
      ['M76\\.?6','tendinopatia do Aquiles'],['M76\\.?5','tendinopatia patelar do joelho'],['M22\\.?2','dor patelofemoral no joelho'],['M23\\.?2','lesão de menisco do joelho'],
      ['M17(?:\\.?\\d)?','artrose do joelho (gonartrose)'],['M16(?:\\.?\\d)?','artrose do quadril (coxartrose)'],['M70\\.?6','bursite trocantérica (dor na lateral do quadril)'],
      ['M65\\.?3','dedo em gatilho na mão'],['M65\\.?4','tenossinovite de De Quervain no punho'],['G56\\.?0','síndrome do túnel do carpo no punho'],['M18(?:\\.?\\d)?','rizartrose do polegar'],
      ['S83\\.?5','lesão do ligamento cruzado do joelho'],['S93\\.?4','entorse do tornozelo'],['S43\\.?0','luxação do ombro'],['M26\\.?6','disfunção temporomandibular (ATM)'],
      ['M47(?:\\.?\\d)?','espondiloartrose'],['M48\\.?0','estenose do canal lombar'],['M43\\.?1','espondilolistese lombar'],['M53\\.?3','coccigodinia (dor no cóccix)']
    ].map(([c,t])=>[new RegExp('(?<![\\w])(?:CID[-: ]*(?:10)?[-: ]*)?'+c+'(?!\\w|\\.\\d)','gi'),t])
  ];
  // Frases sobre terceiros: "a mãe tem artrose", "o marido teve túnel do carpo", "histórico familiar de ...".
  const TERCEIROS=rx('(^|[.;!?\\n]|,\\s*(?=(?:a|o|minha|meu|sua|seu) ))\\s*(?:(?:a|o|minha|meu|sua|seu|uma|um)\\s+)?(?:m{a}e|pai|marido|esposa|esposo|companheir[oa]|namorad[oa]|filh[oa]|irm{a}|irm{a}o|av{o}|tia|tio|prima|primo|sogr[oa]|vizinh[oa]|colega)\\s+(?:dela|dele|da paciente|do paciente)?\\s*(?:tem|teve|tinha|fez|faz|sofreu|sofre|operou|com|apresenta|apresentou)\\b[^.;!?\\n]*');
  const FAMILIAR=rx('(?:hist{o}ri(?:a|co) familiar|antecedentes? familiar(?:es)?)\\s+(?:de|positivo para|para)\\b[^.;!?\\n]*');
  function traduzir(texto){
    let t=String(texto||'');
    if(!t.trim())return t;
    t=t.replace(TERCEIROS,(m,ini)=>ini||'').replace(FAMILIAR,'');
    for(const [r,s] of REGRAS)t=t.replace(r,s);
    return t.replace(/[ \t]{2,}/g,' ');
  }
  // Ponto ÚNICO de entrada do texto do paciente para todos os motores (HMA 3, ombro, cotovelo, punho, cervical):
  // o texto original do campo nunca é alterado; os motores leem a versão traduzida para linguagem clínica.
  let ultimoBruto=null,ultimoClinico='';
  function textoClinico(bruto){const b=String(bruto||'');if(b!==ultimoBruto){ultimoBruto=b;ultimoClinico=traduzir(b);}return ultimoClinico;}
  function hmaClinica(){const el=root.document&&root.document.getElementById?root.document.getElementById('paciente_hma'):null;return textoClinico(el&&el.value||'');}
  root.KineSysVocabularioPaciente=Object.freeze({versao:'1.1.0',traduzir,textoClinico,hmaClinica});
})(typeof window!=='undefined'?window:globalThis);
