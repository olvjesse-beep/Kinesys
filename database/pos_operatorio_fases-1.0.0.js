/* KineSys — tempo de proteção por cirurgia | 28/12/2026.
   Só decide QUANDO um teste do exame pode ser sugerido; não prescreve conduta, não muda hipótese nem critério.
   Prazos em semanas. `fonte` = prazo lido na publicação; sem `fonte` = critério conservador do sistema, a confirmar com o
   cirurgião. A liberação registrada do cirurgião vale mais que o prazo. */
(function(){
    'use strict';
    const FONTES={
        asset:{nome:'ASSET 2016, reparo do manguito',url:'https://pubmed.ncbi.nlm.nih.gov/26995456/',limite:'Imobilização por 2 semanas, movimento passivo protegido da 2ª à 6ª, depois ativo; fortalecimento a partir da 12ª.'},
        aspetar:{nome:'Aspetar 2023, reconstrução do LCA',url:'https://pmc.ncbi.nlm.nih.gov/articles/PMC11785408/',limite:'Cadeia aberta estudada a partir da 4ª semana. Corrida: 12 semanas é o prazo mínimo mais proposto, sem prova de segurança; progressão por critérios.'},
        apta:{nome:'APTA 2020, artroplastia de joelho',url:'https://pmc.ncbi.nlm.nih.gov/articles/PMC7462050/',limite:'Recomenda fortalecimento já na primeira semana; não define prazo para testes. Há revisão anunciada em 2026, não consultada.'},
        brigham:{nome:'Brigham and Women’s, artroplastia reversa do ombro',url:'https://www.brighamandwomens.org/assets/bwh/patients-and-families/pdfs/shoulder--reverse-total-shoulder-arthroplasty-protocol.pdf',limite:'Protocolo de um serviço: evitar extensão, adução e rotação interna combinadas por 10 a 12 semanas.'},
        hss:{nome:'HSS, reparo do tendão calcâneo',url:'https://www.hss.edu/files/HSSRehabilitationClinicalGuidelines-Ankle-AchillesRepair-Post-operative.pdf',limite:'Protocolo de um serviço: sem forçar a dorsiflexão até a 8ª semana, elevação unipodal a partir da 13ª, impacto a partir da 24ª.'}
    };
    // Famílias de teste reconhecidas pelo texto do catálogo (sem acento, minúsculas).
    const TIPOS=[
        ['salto',/\bhop\b|\bsaltos?\b|\bsaltar\b|corrida|pliometr|arremess|impacto|sprint/],
        ['alongamento',/elongac|alongament|dorsiflexao (?:passiva|forcada)|dor .*dorsiflexao/],
        ['frouxidao',/lachman|gaveta|drawer|talar tilt|laxid|(?:varo|valgo) a \d|pivot|translac|end.?feel|frouxid|estresse em (?:varo|valgo)|estresse (?:varo|valgo)|valgus|varus|dial test|sulco|apreensao|relocac|recolocac|jerk|load.and.shift|piano key|shuck|watson/],
        ['forca',/testes? d[eo] manguito|agachamento profundo|carga progressiva|elevacao com carga|resistid|contra resistencia|contracao|jobe|empty can|full can|lift.?off|belly|bear hug|speed|yergason|preensao|pinca|fraqueza|perda de forca|forca |forca$|forca\/|single heel|elevac[^.]*calcanhar|heel raise|resistencia (?:dos|de)/],
        ['ativa',/\bativ[ao]s?\b|ativamente|lag sign|drop arm|arco doloroso|painful arc/],
        // Exame neurológico não espera: serve para vigiar piora depois de cirurgia de coluna.
        ['neural',/laseg|elevacao da perna|perna (?:estendida|retificada)|\bslr\b|straight leg|slump|tensao neural|neurodin|\bultt/],
        ['provocativo',/\bp4\b|thigh thrust|sharp.?purser|ligamento alar|stutter|puranen|bent.?knee|passo largo|torcao do pescoco|hawkins|neer|compress|provoca|reproduz|fadir|faber|patrick|thomas|mcmurray|thessaly|apley|spurling|distrac|crank|o'?brien|scour|flexao.aducao|squeeze|rotacao (?:interna|externa)|percuss|phalen|tinel|finkelstein|hiperext|extensao[- ]rotacao|quadrante|kemp|repetid|instabilidade segmentar|prone|springing|posteroanterior/]
    ];
    const todos=(n,extra)=>({salto:{ate:n},alongamento:{ate:n},frouxidao:{ate:n},forca:{ate:n},provocativo:{ate:n},...extra});
    // Ordem importa: o nome específico vem antes do genérico.
    const CIRURGIAS=[
        {id:'lca',nome:'Reconstrução do LCA',regiaoId:'joelho',rx:/(?:reconstruc|cirurg|operac|operei|operou|operad|\bfiz\b|\bfez\b|enxerto|pos.?op|ligamentoplast)[^.;]{0,40}(?:\blca\b|cruzado anterior)|(?:\blca\b|cruzado anterior)[^.;]{0,25}(?:reconstru|operad|pos.?op)/,
            adiar:{salto:{ate:12,fonte:'aspetar'},frouxidao:{ate:12},provocativo:{ate:12},alongamento:{ate:12},forca:{ate:4,fonte:'aspetar'}},prioridade:['Extensão completa e flexão','Derrame','Ativação do quadríceps','Marcha']},
        {id:'artroplastia_joelho',nome:'Prótese de joelho',regiaoId:'joelho',rx:/(?:protese|artroplastia|\batj\b)[^.;,]{0,25}joelho|\batj\b|joelho[^.;,]{0,12}protese/,
            adiar:{salto:{ate:12},frouxidao:{ate:6},provocativo:{ate:6},alongamento:{ate:6}},nota:'apta',prioridade:['Flexão e extensão','Edema e cicatriz','Força de quadríceps','Marcha','Levantar da cadeira']},
        {id:'artroplastia_quadril',nome:'Prótese de quadril',regiaoId:'quadril',rx:/(?:protese|artroplastia|\batq\b)[^.;,]{0,25}(?:quadril|femur)|\batq\b|quadril[^.;,]{0,12}protese/,
            adiar:{salto:{ate:12},frouxidao:{ate:12},provocativo:{ate:12},alongamento:{ate:12}},prioridade:['Via de acesso e precauções do cirurgião','Marcha e dispositivo auxiliar','Força de abdutores','Transferências']},
        {id:'manguito',nome:'Reparo do manguito rotador',regiaoId:'ombro',rx:/(?:reparo|sutura|cirurg|operac|operei|operou|operad|pos.?op)[^.;]{0,30}(?:manguito|supraespinh|supraespinal)|(?:manguito|supraespinh)[^.;]{0,20}(?:operad|reparad|suturad|pos.?op)/,
            adiar:{ativa:{ate:6,fonte:'asset'},forca:{ate:12,fonte:'asset'},salto:{ate:12},frouxidao:{ate:12},provocativo:{ate:12},alongamento:{ate:12}},prioridade:['Tamanho da lesão e tipo de reparo','Uso da tipoia','Movimento passivo dentro do limite','Dor e sono']},
        {id:'artroplastia_ombro',nome:'Prótese de ombro',regiaoId:'ombro',rx:/(?:protese|artroplastia)[^.;,]{0,25}ombro|ombro[^.;,]{0,12}protese/,
            adiar:{...todos(12,{provocativo:{ate:12,fonte:'brigham'}}),ativa:{ate:6}},prioridade:['Prótese anatômica ou reversa','Limites de rotação e extensão','Movimento passivo dentro do limite','Deltoide']},
        {id:'estabilizacao_ombro',nome:'Estabilização do ombro',regiaoId:'ombro',rx:/bankart|latarjet|(?:cirurg|reparo|operad|operei|operou)[^.;]{0,30}(?:labral|labrum|luxacao do ombro|instabilidade do ombro|\bslap\b)/,
            adiar:{...todos(12),ativa:{ate:6}},prioridade:['Limite de rotação externa','Uso da tipoia','Movimento passivo dentro do limite']},
        {id:'artrodese_lombar',nome:'Artrodese lombar',regiaoId:'lombar',rx:/(?:artrodese|fusao|parafusos?)[^.;,]{0,25}(?:lombar|l[1-5]|coluna)|lombar[^.;,]{0,15}artrodese/,
            adiar:todos(12),prioridade:['Força, reflexos e sensibilidade comparados ao pré-operatório','Marcha e tolerância a posições','Ferida']},
        {id:'descompressao_lombar',nome:'Descompressão lombar',regiaoId:'lombar',rx:/(?:discectomia|microdiscectomia|laminectomia|herniectomia)(?![^.;,]{0,20}cervic)|(?:cirurg|operei|operou|operad)[^.;,]{0,20}(?:hernia|lombar|coluna lombar)/,
            adiar:todos(6),prioridade:['Força, reflexos e sensibilidade comparados ao pré-operatório','Marcha e tolerância a posições','Ferida']},
        {id:'cervical',nome:'Cirurgia cervical',regiaoId:'cervical',rx:/(?:artrodese|discectomia|laminectomia|laminoplastia|cirurg|operei|operou|operad)[^.;,]{0,25}(?:cervic|pescoco|c[3-7])/,
            adiar:todos(12),prioridade:['Força, reflexos e sensibilidade comparados ao pré-operatório','Deglutição','Marcha e destreza','Ferida']},
        {id:'aquiles',nome:'Reparo do tendão calcâneo',regiaoId:'tornozelo_pe',rx:/(?:reparo|sutura|cirurg|operac|operei|operou|operad|pos.?op)[^.;]{0,30}(?:aquiles|calcaneo)|(?:aquiles|tendao calcaneo)[^.;]{0,15}(?:operad|suturad|pos.?op)/,
            adiar:{alongamento:{ate:8,fonte:'hss'},forca:{ate:12,fonte:'hss'},salto:{ate:24,fonte:'hss'},frouxidao:{ate:12},provocativo:{ate:12}},prioridade:['Integridade do tendão','Ferida','Uso da bota','Marcha']},
        {id:'menisco',nome:'Cirurgia de menisco',regiaoId:'joelho',rx:/meniscectomia|(?:retir\w+|sutura|reparo|cirurg|operei|operou|operad)[^.;]{0,25}menisc/,
            adiar:todos(12,{forca:{ate:4}}),prioridade:['Sutura ou retirada parcial','Limite de flexão e carga','Derrame','Extensão completa']},
        {id:'tendao_mao',nome:'Reparo de tendão da mão',regiaoId:'punho_mao',rx:/(?:reparo|sutura|cirurg|operei|operou|operad)[^.;]{0,30}tend(?:ao|oes)[^.;]{0,25}(?:mao|dedo|polegar|flexor|extensor)/,
            adiar:{...todos(12),ativa:{ate:6}},prioridade:['Zona e técnica do reparo','Protocolo de proteção','Sensibilidade e perfusão']},
        {id:'osteossintese',nome:'Fratura operada',regiaoId:'',rx:/osteossintese|(?:placa|haste|pinos?|parafusos?)[^.;,]{0,30}(?:tornozelo|joelho|quadril|femur|tibia|ombro|umero|cotovelo|punho|radio|patela|mao|pe\b)|fratura[^.;]{0,30}(?:operad|cirurg)|(?:cirurg|operei|operou)[^.;]{0,30}fratura/,
            adiar:{...todos(12),ativa:{ate:0}},prioridade:['Consolidação documentada','Carga liberada','Sensibilidade e perfusão','Movimento dentro do limite']},
        {id:'outra',nome:'Cirurgia',regiaoId:'',rx:/\bcirurgi?[ac]|\boper(?:ei|ou|ad[oa]|acao)\b|artroscopia|artrodese|artroplastia|\bpos.?operatori/,
            adiar:todos(12),prioridade:['Procedimento realizado','Restrições do cirurgião','Ferida','Movimento dentro do limite']}
    ];
    // Região citada junto da cirurgia genérica.
    const REGIOES=[['tornozelo_pe',/tornozelo|maleol|\bpes?\b|tibia distal|halux|aquiles/],['joelho',/joelho|patela|planalto|menisc/],['quadril',/quadril|femur|acetabul/],['ombro',/ombro|umero prox|clavicul/],['cotovelo',/cotovelo|olecrano/],['punho_mao',/punho|\bmaos?\b|dedo|radio|carpo|polegar/],['cervical',/cervic|pescoco/],['coluna_toracica',/toracic|costela/],['lombar',/lombar|coluna/]];
    // Cirurgia já escrita na queixa responde às perguntas de início e procedimento da entrevista; o profissional corrige se quiser.
    const INICIO={joelho:'pos_cirurgia',ombro:'cirurgia',quadril:'cirurgia',lombar:'cirurgia',cervical:'cirurgia',tornozelo_pe:'pos_op',punho_mao:'pos_imobilizacao'};
    const PROCEDIMENTO=[
        ['lca','ramo_pos_op','lca_reconstr'],['artroplastia_joelho','ramo_pos_op','protese'],['menisco','ramo_pos_op','menisco_op'],
        ['osteossintese','ramo_pos_op','fratura_planalto',/planalto/],['osteossintese','ramo_pos_op','fratura_patela',/patela/],
        ['artroplastia_quadril','ramo_quadril_trauma','protese_quadril'],['osteossintese','ramo_quadril_trauma','operado'],
        ['manguito','ramo_trauma_ombro','reparo_manguito'],['artroplastia_ombro','ramo_trauma_ombro','protese_ombro'],
        ['osteossintese','ramo_trauma_ombro','fratura',/umero/],['osteossintese','ramo_trauma_ombro','clavicula',/clavicul/],
        ['artrodese_lombar','ramo_cirurgia_lombar','artrodese'],['descompressao_lombar','ramo_cirurgia_lombar','discectomia',/discectomia|hernia/],
        ['cervical','ramo_cirurgia_cerv','artrodese_cerv',/artrodese|protese/],['aquiles','ramo_pos_op_tz','aquiles'],
        ['osteossintese','ramo_pos_op_tz','fratura_tornozelo',/tornozelo|maleol/],['osteossintese','ramo_pos_imob','radio_distal',/radio/],['tendao_mao','ramo_pos_imob','tendao_operado']
    ];
    const SINAIS=[
        ['Febre','cirurgiao'],['Secreção ou ferida abrindo','cirurgiao'],['Vermelhidão ou calor aumentando','cirurgiao'],
        ['Panturrilha dolorosa e inchada','hoje'],['Fraqueza ou dormência nova','hoje'],['Perda súbita de movimento ou estalo','hoje'],
        ['Falta de ar ou dor no peito','urgencia'],['Perda do controle da urina ou das fezes','urgencia']];
    const api=Object.freeze({fontes:FONTES,tipos:TIPOS,cirurgias:CIRURGIAS,regioes:REGIOES,sinais:SINAIS,inicio:INICIO,procedimento:PROCEDIMENTO});
    if(typeof window!=='undefined')window.KineSysPosOperatorioFases=api;
    if(typeof module!=='undefined'&&module.exports)module.exports=api;
})();
