/* KineSys — condições ampliadas do radar (19/12/2026)
 * ---------------------------------------------------------------------------
 * Condições musculoesqueléticas comuns e tratáveis em fisioterapia que o banco
 * regional ainda não tinha. Entram como diferenciais da região, do mesmo jeito que
 * KineSysEvidenceProfiles.instalarBanco: idempotente (não duplica id) e chamado
 * a cada carga de região e a cada geração de plano.
 * Arquivo separado de propósito: os fragmentos database/regioes/*-ext são gerados
 * e conferidos por contrato de equivalência com o banco histórico.
 * Testes descrevem o que examinar; não são resultados presumidos.
 */
(function (root) {
  'use strict';
  const C = (id, nome, palavrasChaveHMA, testes, interpretacao, categoriaClinica) =>
    ({ id, nome, palavrasChaveHMA, testes, interpretacao, categoriaClinica: categoriaClinica || 'musculoesqueletica_comum', origem: 'condicoes_ampliadas_20261219' });

  const CONDICOES = {
    joelho: [
      C('tendinopatia_bursite_anserina', 'Tendinopatia / Bursite da Pata de Ganso',
        ['pata de ganso', 'anserina', 'bursite anserina', 'abaixo da interlinha medial'],
        ['Palpação da inserção anserina (3–5 cm abaixo da interlinha medial) comparada à interlinha',
          'Flexão resistida do joelho com rotação medial da tíbia',
          'Tolerância a escadas e a levantar da cadeira',
          'Diferenciar de dor de interlinha medial (menisco / osteoartrite)'],
        'Dor localizada abaixo da interlinha medial, frequente em mulheres com osteoartrite de joelho, sobrepeso ou corredores. A dor à palpação isolada tem baixa especificidade: correlacione com a carga que reproduz o sintoma.'),
      C('sindrome_gordura_hoffa', 'Síndrome do Coxim Adiposo Infrapatelar (Hoffa)',
        ['hoffa', 'gordura de hoffa', 'coxim adiposo', 'dor ao estender o joelho'],
        ['Teste de Hoffa (compressão das bordas do tendão patelar durante extensão)',
          'Dor em extensão terminal / hiperextensão passiva',
          'Palpação lateral e medial ao tendão patelar',
          'Diferenciar de tendinopatia patelar (dor com carga de salto) e de dor patelofemoral'],
        'Dor infrapatelar provocada por extensão completa ou hiperextensão, às vezes após trauma ou em joelhos hiperextensíveis.'),
      C('osgood_schlatter', 'Apofisite da Tuberosidade Tibial (Osgood-Schlatter)',
        ['osgood', 'osgood schlatter', 'tuberosidade da tibia', 'calombo abaixo do joelho'],
        ['Palpação da tuberosidade tibial e proeminência',
          'Dor em salto, agachamento e ajoelhar',
          'Comprimento de quadríceps (Ely) e tolerância à carga',
          'Perguntar sobre fase de crescimento e volume esportivo'],
        'Típica do adolescente em estirão e esporte de salto/corrida. Conduta: gestão de carga e educação; a dor costuma ceder com o fim do crescimento.'),
      C('plica_sinovial_medial', 'Síndrome da Plica Sinovial Medial',
        ['plica', 'plica sinovial', 'plica medial'],
        ['Palpação da prega medial à patela com o joelho a 30–60°',
          'Stutter test / teste de MPP',
          'Ressalto ou estalido medial doloroso ao flexoestender',
          'Diferenciar de dor patelofemoral e menisco medial'],
        'Diagnóstico de exclusão: estalido doloroso medial à patela com flexão repetida. Considerar quando dor patelofemoral típica não explica o quadro.'),
      C('cisto_popliteo_baker', 'Cisto Poplíteo (Baker)',
        ['cisto de baker', 'cisto popliteo', 'bola atras do joelho', 'caroco atras do joelho'],
        ['Inspeção e palpação da fossa poplítea em extensão e flexão (sinal de Foucher)',
          'Investigar derrame articular e patologia intra-articular associada (OA, menisco)',
          'Panturrilha: edema, dor e calor — excluir trombose venosa profunda'],
        'Em adultos costuma acompanhar osteoartrite ou lesão meniscal. Edema de panturrilha súbito, quente e doloroso exige excluir TVP ou ruptura do cisto antes de tratar.'),
      C('lesao_lcp', 'Lesão do Ligamento Cruzado Posterior',
        ['lcp', 'cruzado posterior', 'ligamento cruzado posterior', 'bateu o joelho no painel', 'caiu de joelho'],
        ['Gaveta posterior a 90°', 'Sag posterior (sinal de Godfrey)', 'Teste do quadríceps ativo',
          'Investigar lesão do canto posterolateral (dial test)'],
        'Mecanismo típico: impacto anterior na tíbia com joelho fletido (painel, queda sobre o joelho). Lesões isoladas costumam evoluir bem com reabilitação.', 'trauma_ligamentar')
    ],
    ombro: [
      C('tendinopatia_calcarea', 'Tendinopatia Calcárea do Manguito Rotador',
        ['tendinite calcarea', 'tendinopatia calcarea', 'calcificacao no ombro', 'calcificacao no tendao', 'calcarea'],
        ['Irritabilidade: dor em repouso e noturna, intensidade',
          'Amplitude ativa x passiva (limitação antálgica)',
          'Testes de manguito conforme tolerância',
          'Correlacionar com laudo de imagem quando houver'],
        'A fase de reabsorção dá dor súbita e intensa, sem trauma, entre 30 e 60 anos. Respeitar a irritabilidade; calcificação assintomática não explica a dor por si.'),
      C('discinesia_escapular', 'Discinesia Escapular (alteração do controle escapular)',
        ['discinesia escapular', 'escapula alada', 'escapula saliente', 'escapula desalinhada'],
        ['Teste de discinesia escapular (elevação com carga, observação posterior)',
          'Scapular Assistance Test e Scapular Retraction Test',
          'Força de serrátil anterior e trapézio inferior',
          'Mobilidade torácica e encurtamento de peitoral menor'],
        'Achado associado a dor no ombro, não diagnóstico isolado. Se a correção escapular manual reduz a dor, o controle escapular é alvo de tratamento.', 'fator_contribuinte')
    ],
    cotovelo: [
      C('pronacao_dolorosa', 'Pronação Dolorosa (subluxação da cabeça do rádio na criança)',
        ['pronacao dolorosa', 'pronação dolorosa', 'cotovelo de baba', 'cotovelo de babá', 'puxou pela mao', 'puxou pela mão', 'puxaram pela mao', 'puxaram pela mão', 'puxou pelo braco', 'puxou pelo braço', 'puxao no braco', 'puxão no braço'],
        ['Mecanismo de tração longitudinal com o cotovelo estendido e o antebraço pronado', 'Criança evita usar o membro, mantém o braço junto ao corpo em pronação', 'Ausência de edema, deformidade ou equimose (se presentes, investigar fratura)', 'Redução por supinação-flexão ou hiperpronação somente por profissional habilitado'],
        'Típica de 1 a 5 anos após puxão pela mão. Edema, deformidade, trauma por queda ou dor persistente após a redução exigem avaliação médica e imagem.'),
      C('tendinopatia_triceps_distal', 'Tendinopatia Distal do Tríceps',
        ['triceps', 'tendao do triceps', 'acima do olecrano'],
        ['Palpação da inserção do tríceps no olécrano',
          'Extensão resistida do cotovelo e carga em fim de amplitude',
          'Diferenciar de bursite do olécrano e de impacto posterior'],
        'Comum em musculação (supino, mergulho, tríceps testa) e arremesso. Dor súbita com perda de extensão ativa sugere ruptura.')
    ],
    punho_mao: [
      // Escafoide e canal de Guyon já existem no módulo de punho (punho_escafoide, punho_ulnar_guyon): não duplicar.
      C('lesao_lcu_polegar', 'Lesão do Ligamento Colateral Ulnar do Polegar (polegar do esquiador)',
        ['colateral ulnar do polegar', 'polegar do esquiador', 'polegar do goleiro', 'polegar abriu', 'polegar para fora'],
        ['Estresse em valgo da MCF do polegar em extensão e a 30° de flexão (comparar com o lado oposto)',
          'Palpação ulnar da MCF do polegar', 'Força de pinça lateral'],
        'Mecanismo de abdução forçada do polegar (queda com bastão, bola). Frouxidão sem ponto final firme sugere ruptura completa e indica avaliação especializada.', 'trauma_ligamentar'),
      C('cisto_sinovial_punho', 'Cisto Sinovial (Ganglion) do Punho',
        ['cisto sinovial', 'ganglion', 'caroco no punho', 'bolinha no punho', 'cisto no punho'],
        ['Inspeção e palpação do nódulo (dorsal ou volar), transiluminação',
          'Dor em extensão do punho com carga', 'Sinais de compressão neural associada'],
        'Nódulo benigno mais comum da mão. Dor geralmente leve; dor desproporcional ou nódulo endurecido e crescente merece avaliação médica.'),
      C('sindrome_interseccao', 'Síndrome da Intersecção',
        ['sindrome da interseccao', 'crepitacao no antebraco', 'rangido no antebraco'],
        ['Palpação 4–6 cm proximal ao punho, dorso-radial', 'Crepitação à flexoextensão do punho',
          'Diferenciar de De Quervain (dor mais distal, no estiloide)'],
        'Atrito entre 1º e 2º compartimentos extensores; comum em remo, musculação e esportes de raquete.'),
      C('tendinopatia_ecu', 'Tendinopatia / Instabilidade do Extensor Ulnar do Carpo',
        ['extensor ulnar do carpo', 'ecu', 'estalo no lado do mindinho'],
        ['ECU synergy test', 'Palpação do sulco do ECU', 'Supinação com desvio ulnar: subluxação dolorosa?',
          'Diferenciar de lesão do complexo da fibrocartilagem triangular'],
        'Dor ulnar dorsal em tenistas, golfistas e levantamento; estalo à rotação sugere instabilidade do tendão.')
    ],
    quadril: [
      C('tendinopatia_iliopsoas', 'Tendinopatia / Síndrome do Iliopsoas',
        ['iliopsoas', 'psoas', 'tendinite do psoas'],
        ['Flexão resistida do quadril (sentado e em supino) reproduzindo dor inguinal',
          'Teste de Thomas (encurtamento)', 'Palpação do iliopsoas abaixo do ligamento inguinal',
          'Diferenciar de impacto femoroacetabular e lesão do adutor'],
        'Dor inguinal anterior com flexão do quadril repetida (chute, corrida, dança). Pode coexistir com ressalto interno.'),
      C('ressalto_quadril', 'Ressalto do Quadril (externo ou interno)',
        ['ressalto do quadril', 'quadril estala', 'snapping hip', 'quadril em ressalto'],
        ['Reproduzir o ressalto: externo (trato iliotibial sobre o trocânter) ou interno (iliopsoas na eminência iliopectínea)',
          'Teste de Ober / Thomas', 'Dor associada ou só ruído?'],
        'Ressalto indolor é achado comum e não precisa tratamento. Tratar quando doloroso ou limitante.'),
      C('tendinopatia_isquiotibiais_proximal', 'Tendinopatia Proximal dos Isquiotibiais',
        ['tendinopatia proximal dos isquiotibiais', 'tendinite dos isquiotibiais', 'dor no osso de sentar'],
        ['Palpação da tuberosidade isquiática', 'Testes de carga progressiva: ponte unilateral, Puranen-Orava, bent-knee stretch',
          'Tolerância a ficar sentado', 'Diferenciar de dor glútea profunda / ciático'],
        'Dor profunda no ísquio com sentar e com corrida em subida/velocidade. Responde a programa de carga progressiva.')
    ],
    tornozelo_pe: [
      C('tendinopatia_fibulares', 'Tendinopatia dos Fibulares',
        ['fibulares', 'tendoes fibulares', 'tendinite dos fibulares', 'atras do maleolo lateral'],
        ['Palpação retromaleolar lateral', 'Eversão resistida com o pé em flexão plantar',
          'Subluxação dos fibulares (eversão + dorsiflexão resistida)', 'Avaliar retropé varo e instabilidade lateral'],
        'Dor retromaleolar lateral; associa-se a instabilidade crônica do tornozelo e a pé cavo-varo.'),
      C('impacto_anterior_tornozelo', 'Impacto Anterior do Tornozelo',
        ['impacto anterior do tornozelo', 'tornozelo do jogador de futebol', 'dor na frente do tornozelo'],
        ['Dorsiflexão em carga (lunge test) reproduzindo dor anterior',
          'Palpação da linha articular anterior / anterolateral', 'Histórico de entorses'],
        'Dor anterior no fim da dorsiflexão (agachar, subir rampa). Frequente após entorses repetidas.'),
      C('impacto_posterior_tornozelo', 'Impacto Posterior do Tornozelo',
        ['impacto posterior do tornozelo', 'os trigonum', 'dor atras do tornozelo na ponta'],
        ['Flexão plantar passiva forçada reproduzindo dor posterior',
          'Palpação posterolateral entre Aquiles e fibulares', 'Flexor longo do hálux (flexão resistida do hálux)'],
        'Típico de bailarinos, futebol (chute) e descida de ladeira. Diferenciar de tendinopatia do Aquiles.'),
      C('fratura_estresse_metatarso', 'Fratura por Estresse de Metatarso',
        ['fratura por estresse', 'fratura de estresse', 'fratura de stress', 'dor no osso do pe'],
        ['Dor óssea focal à palpação do metatarso', 'Salto unipodal / hop test (se tolerado)',
          'Histórico de aumento de carga, baixa disponibilidade energética, ciclo menstrual'],
        'Suspeitar diante de dor óssea focal progressiva após aumento de corrida/marcha. Reduzir carga e considerar imagem; 5º metatarso proximal tem risco maior.', 'investigacao_contextual'),
      C('sesamoidite', 'Sesamoidite / Dor dos Sesamoides do Hálux',
        ['sesamoide', 'sesamoides', 'sesamoidite', 'embaixo do dedao'],
        ['Palpação dos sesamoides com o hálux em dorsiflexão', 'Dorsiflexão passiva da 1ª MTF',
          'Diferenciar de hálux rígido e de instabilidade da placa plantar'],
        'Dor plantar sob a cabeça do 1º metatarso com impulsão (corrida, dança, salto). Fratura de sesamoide é diferencial após trauma.'),
      C('sindrome_seio_tarso', 'Síndrome do Seio do Tarso',
        ['seio do tarso', 'sindrome do seio do tarso'],
        ['Palpação do seio do tarso (depressão anterior ao maléolo lateral)',
          'Dor em inversão/eversão e em terreno irregular', 'Avaliar instabilidade subtalar'],
        'Dor lateral persistente após entorse, pior em piso irregular, com sensação de instabilidade.')
    ],
    lombar: [
      C('coccigodinia', 'Coccigodinia',
        ['coccigodinia', 'dor no coccix', 'coccix'],
        ['Dor ao sentar e na transição sentado→em pé', 'Palpação do cóccix',
          'Investigar queda sentada, parto, tempo sentado'],
        'Dor localizada no cóccix, mais em mulheres; costuma melhorar com redução de carga ao sentar (almofada) e terapia manual/pélvica.')
    ],
    cervical: [
      C('dor_miofascial_cervical', 'Dor Miofascial Cervicoescapular',
        ['dor miofascial', 'ponto gatilho', 'pontos gatilho', 'contratura no trapezio', 'no nas costas'],
        ['Palpação de bandas tensas e pontos dolorosos (trapézio superior, levantador da escápula)',
          'Reprodução da dor referida conhecida à compressão', 'Mobilidade cervical e torácica',
          'Fatores posturais, de carga e de estresse'],
        'Diagnóstico clínico de confiabilidade moderada. Considere junto com dor cervical mecânica; não substitui o rastreio radicular.')
    ],
    coluna_toracica: [
      C('costocondrite', 'Costocondrite / Dor Costocondral',
        ['costocondrite', 'tietze', 'junto ao esterno', 'cartilagem da costela'],
        ['Palpação das junções costocondrais reproduzindo a dor conhecida',
          'Dor com respiração profunda e movimento do tronco', 'Excluir causa cardíaca e pulmonar antes de atribuir à parede torácica'],
        'Dor anterior reproduzível à palpação. É diagnóstico de exclusão quando há fatores de risco cardiovascular.'),
      C('disfuncao_costovertebral', 'Dor Costovertebral Mecânica',
        ['costovertebral', 'costela travada', 'costela saiu do lugar'],
        ['Mola posteroanterior sobre o ângulo costal', 'Rotação/inclinação torácica e respiração profunda',
          'Palpação costotransversa'],
        'Dor paravertebral torácica unilateral que piora com respiração profunda e rotação; responde a mobilização e exercício.')
    ]
  };


  // 3ª rodada de armadilhas (19/12/2026): condições comuns que faltavam (sem neurologia central nem uroginecologia).
  const MAIS = {
    joelho: [
      C('pos_operatorio_lca', 'Pós-operatório de Reconstrução do LCA',
        ['reconstrucao do lca', 'reconstrucao do cruzado', 'plastia do lca', 'ligamentoplastia', 'operou o lca', 'pos operatorio de lca', 'operei o lca', 'operei do lca', 'cirurgia do lca', 'cirurgia de lca', 'cirurgia no lca'],
        ['Data da cirurgia, tipo de enxerto e restrições do protocolo do cirurgião', 'Extensão completa (déficit de extensão) e flexão', 'Derrame articular (teste do abaulamento/stroke test)', 'Ativação do quadríceps / elevação da perna estendida sem lag', 'Critérios funcionais de progressão (força, hop tests na fase tardia)'],
        'Reabilitação guiada por critérios e pelo tempo de enxerto. Prioridades iniciais: extensão completa, controle de derrame e ativação do quadríceps.', 'pos_operatorio'),
      C('pos_operatorio_artroplastia_joelho', 'Pós-operatório de Artroplastia (Prótese) de Joelho',
        ['protese de joelho', 'artroplastia de joelho', 'artroplastia total de joelho', 'atj'],
        ['ADM de flexão e extensão (metas funcionais)', 'Edema, cicatriz e sinais de infecção', 'Força de quadríceps e marcha', 'Sinais de TVP (panturrilha)', 'Levantar da cadeira e escadas'],
        'Prioridade: extensão completa, flexão funcional, controle de edema e marcha. Dor/vermelhidão/febre crescentes exigem contato com o cirurgião.', 'pos_operatorio'),
      C('fratura_patela_pos_operatorio', 'Fratura de Patela — reabilitação',
        ['fratura de patela', 'fratura da patela', 'fratura da rotula'],
        ['Restrições de flexão do protocolo', 'Elevação da perna estendida (mecanismo extensor)', 'Mobilidade patelar e cicatriz', 'ADM e força progressivas'],
        'Respeitar a progressão de flexão definida pelo cirurgião; avaliar integridade do mecanismo extensor.', 'pos_operatorio'),
      C('bursite_prepatelar', 'Bursite Pré-patelar',
        ['bursite pre patelar', 'bursite prepatelar', 'joelho de freira', 'joelho de carpinteiro', 'inchaco em cima da patela'],
        ['Inspeção: tumefação flutuante sobre a patela', 'Calor, rubor e febre (excluir bursite séptica)', 'ADM preservada (diferencia de derrame intra-articular)'],
        'Associada a ajoelhar repetitivo. Bursa quente/vermelha com febre: suspeitar de infecção e encaminhar.'),
      C('osteocondrite_dissecante_joelho', 'Osteocondrite Dissecante do Joelho',
        ['osteocondrite', 'osteocondrite dissecante', 'lesao osteocondral'],
        ['Dor difusa com atividade em adolescente', 'Sinal de Wilson (rotação interna da tíbia em extensão)', 'Sintomas mecânicos (corpo livre)', 'Encaminhar para imagem se suspeita'],
        'Típica de adolescentes ativos; sintomas mecânicos sugerem fragmento instável.'),
      C('sinding_larsen_johansson', 'Apofisite do Polo Inferior da Patela (Sinding-Larsen-Johansson)',
        ['sinding larsen', 'polo inferior da patela'],
        ['Palpação do polo inferior da patela', 'Dor em salto/agachamento', 'Fase de crescimento e volume esportivo'],
        'Equivalente juvenil da tendinopatia patelar (10–14 anos). Gestão de carga.')
    ],
    lombar: [
      C('sindrome_facetaria_lombar', 'Dor Lombar de Padrão Facetário',
        ['facetaria', 'artrose facetaria', 'sindrome facetaria', 'dor ao inclinar para tras'],
        ['Dor à extensão e extensão-rotação (quadrante lombar)', 'Dor paravertebral unilateral sem déficit neurológico', 'Alívio em flexão', 'Exame neurológico normal'],
        'Padrão clínico, não diagnóstico de imagem: dor em extensão/rotação, sem sinais radiculares. A artrose facetária em exame é comum em assintomáticos.'),
      C('dor_discogenica_lombar', 'Dor Lombar de Padrão Discogênico (sem radiculopatia)',
        ['discogenica', 'dor discal', 'discopatia', 'piora ao sentar e inclinar para frente'],
        ['Dor central agravada por flexão e sedestação prolongada', 'Centralização/periferização em movimentos repetidos (MDT)', 'Exame neurológico normal'],
        'Achado de disco na imagem não define a dor. Use a resposta a movimentos repetidos para direcionar a conduta.'),
      C('espondiloartrite_rastreamento', 'Dor Lombar Inflamatória — rastreamento de espondiloartrite',
        ['espondilite', 'espondilite anquilosante', 'espondiloartrite', 'dor lombar inflamatoria', 'sacroileite'],
        ['Critérios de dor inflamatória: início < 40 anos, insidioso, melhora com exercício, não melhora com repouso, dor noturna (melhora ao levantar)', 'Rigidez matinal > 30 min, dor alternante nas nádegas', 'Uveíte, psoríase, doença inflamatória intestinal, entesites', 'Encaminhar para reumatologia (HLA-B27/PCR/imagem)'],
        'Rastreamento: ≥4 de 5 critérios de dor inflamatória justificam avaliação reumatológica. O exercício é parte central do tratamento.', 'rastreamento'),
      C('lesao_muscular_lombar_aguda', 'Lombalgia Aguda Pós-esforço (distensão musculoligamentar)',
        ['mau jeito', 'distensao lombar', 'travou a coluna', 'dor lombar aguda'],
        ['Mecanismo de esforço, dor paravertebral', 'Espasmo protetor e limitação de ADM', 'Exame neurológico normal', 'Bandeiras vermelhas negativas'],
        'Curso geralmente favorável: educação, manter-se ativo e progressão de movimento.'),
      C('dor_cintura_pelvica_gestacional', 'Dor da Cintura Pélvica na Gestação / Pós-parto',
        ['dor pelvica na gestacao', 'dor na pelve gravida', 'sinfise pubica', 'dor no pubis na gravidez', 'cintura pelvica', 'gestante', 'gravidez', 'gestacao', 'gestação', 'pos parto', 'pós-parto'],
        ['Teste P4 (thigh thrust posterior)', 'Elevação ativa da perna estendida (ASLR)', 'Palpação do ligamento sacroilíaco dorsal longo e da sínfise', 'Teste de Patrick-FABER'],
        'Comum a partir do 2º trimestre: dor sacroilíaca/sínfise ao virar na cama, subir escada, ficar num pé só. Estabilização e educação.')
    ],
    coluna_toracica: [
      C('escoliose_idiopatica', 'Escoliose (idiopática do adolescente / degenerativa do adulto)',
        ['escoliose', 'coluna torta', 'desvio da coluna', 'gibosidade'],
        ['Teste de Adams (flexão anterior) e escoliômetro', 'Assimetria de ombros, escápulas e triângulo do talhe', 'Estágio de crescimento (Risser/menarca)', 'Dor + escoliose rígida ou neurológica: investigar'],
        'Escoliose dolorosa em criança não é o padrão idiopático habitual: investigar. Conduta conservadora específica (ex.: Schroth) conforme o ângulo e o crescimento.'),
      C('hipercifose_postural_scheuermann', 'Hipercifose Torácica (postural / Scheuermann)',
        ['hipercifose', 'corcunda', 'cifose', 'scheuermann', 'ombros caidos para frente'],
        ['Cifose corrige ativamente em extensão (postural) ou é rígida (Scheuermann)', 'Mobilidade torácica em extensão', 'Encurtamento de peitoral e isquiotibiais'],
        'Rígida no adolescente sugere Scheuermann (confirmação por imagem). Fortalecimento extensor e mobilidade.')
    ],
    cervical: [
      C('whiplash_wad', 'Distúrbio Associado ao Chicote (Whiplash / WAD)',
        ['chicote', 'whiplash', 'efeito chicote', 'batida de carro por tras', 'acidente de carro'],
        ['Classificação de Quebec (WAD I–IV)', 'Regra canadense da coluna cervical antes do exame físico', 'Dor, ADM, sinais neurológicos', 'Escalas de incapacidade (NDI) e medo do movimento'],
        'Após excluir fratura/instabilidade (regra canadense), manter-se ativo com exercício progressivo. Atenção a fatores psicossociais.'),
      C('tontura_cervicogenica', 'Tontura Cervicogênica',
        ['tontura ao girar o pescoco', 'tontura cervical', 'tontura cervicogenica', 'desequilibrio com dor no pescoco'],
        ['Excluir causas vestibulares (Dix-Hallpike) e vasculares (5 Ds e 3 Ns)', 'Teste de torção do pescoço com tronco rodado', 'Senso de posição articular cervical'],
        'Diagnóstico de exclusão: tontura associada à dor/rigidez cervical. Sinais vasculares exigem encaminhamento.')
    ],
    ombro: [
      C('pos_operatorio_reparo_manguito', 'Pós-operatório de Reparo do Manguito Rotador',
        ['reparo do manguito', 'sutura do manguito', 'operou o manguito', 'cirurgia do manguito', 'reinsercao do manguito'],
        ['Data, tamanho da lesão e restrições (tipoia, ADM passiva/ativa)', 'ADM passiva protegida conforme fase', 'Controle de dor e rigidez', 'Progressão para ativo e força conforme protocolo'],
        'Respeitar a cicatrização do tendão (fases). Rigidez precoce e falha do reparo são os riscos principais.', 'pos_operatorio'),
      C('pos_operatorio_artroplastia_ombro', 'Pós-operatório de Artroplastia de Ombro',
        ['protese de ombro', 'artroplastia de ombro', 'protese reversa'],
        ['Tipo de prótese (anatômica × reversa) e restrições', 'ADM conforme protocolo (evitar extensão/rotação interna na reversa inicial)', 'Força do deltoide'],
        'Na prótese reversa, o deltoide é o motor principal; respeitar precauções de luxação.', 'pos_operatorio'),
      C('fratura_clavicula', 'Fratura de Clavícula — reabilitação',
        ['fratura de clavicula', 'fratura da clavicula', 'quebrou a clavicula'],
        ['Tratamento conservador × cirúrgico e tempo', 'ADM do ombro conforme liberação', 'Força escapular e do manguito', 'Consolidação (dor focal, crepitação)'],
        'Mobilidade precoce protegida; carga progressiva após consolidação.', 'pos_operatorio')
    ],
    punho_mao: [
      C('artrite_reumatoide_mao_rastreamento', 'Sinovite Inflamatória das Mãos — rastreamento',
        ['artrite reumatoide', 'maos inchadas', 'sinovite', 'rigidez matinal nas maos'],
        ['Edema simétrico de MCF/IFP e punhos', 'Rigidez matinal > 1 hora', 'Squeeze test das MCF', 'Encaminhar para reumatologia (janela de oportunidade)'],
        'Sinovite poliarticular simétrica é encaminhamento prioritário; tratamento precoce muda o prognóstico.', 'rastreamento')
    ],
    quadril: [
      // quadril_pelve_gestacao: "pelve" abre a região quadril; mesma condição registrada na lombar.
      C('dor_cintura_pelvica_gestacional', 'Dor da Cintura Pélvica na Gestação / Pós-parto',
        ['dor pelvica na gestacao', 'dor na pelve gravida', 'sinfise pubica', 'dor no pubis na gravidez', 'cintura pelvica', 'gestante', 'gravidez', 'gestacao', 'gestação', 'pos parto', 'pós-parto'],
        ['Teste P4 (thigh thrust posterior)', 'Elevação ativa da perna estendida (ASLR)', 'Palpação do ligamento sacroilíaco dorsal longo e da sínfise', 'Teste de Patrick-FABER'],
        'Comum a partir do 2º trimestre: dor sacroilíaca/sínfise ao virar na cama, subir escada, ficar num pé só. Estabilização e educação.'),
      C('pos_operatorio_artroplastia_quadril', 'Pós-operatório de Artroplastia (Prótese) de Quadril',
        ['protese de quadril', 'artroplastia de quadril', 'artroplastia total de quadril', 'atq'],
        ['Via de acesso e precauções de luxação', 'Marcha e dispositivo auxiliar', 'Força de abdutores (Trendelenburg)', 'Discrepância de membros', 'Sinais de TVP/infecção'],
        'Respeitar precauções conforme a via de acesso; força de abdutores e marcha são prioridades.', 'pos_operatorio'),
      C('osteonecrose_cabeca_femoral', 'Osteonecrose da Cabeça Femoral — suspeita',
        ['osteonecrose', 'necrose avascular', 'necrose da cabeca do femur'],
        ['Dor inguinal profunda, inclusive em repouso/noturna', 'Perda de rotação interna', 'Fatores de risco: corticoide, álcool, anemia falciforme, trauma', 'Encaminhar para ressonância'],
        'Suspeitar diante de fatores de risco e dor inguinal desproporcional. Diagnóstico precoce muda a conduta.', 'seguranca'),
      C('contusao_muscular_coxa', 'Contusão Muscular da Coxa (joelhada / "paulistinha")',
        ['paulistinha', 'joelhada', 'contusao na coxa', 'pancada na coxa'],
        ['Hematoma e dor à palpação', 'Flexão do joelho em prono (gravidade)', 'Evitar massagem/calor agressivos nas primeiras 48–72 h', 'Vigiar miosite ossificante e síndrome compartimental'],
        'Classificar pela flexão do joelho; progressão de ADM indolor.'),
      C('epifisiolise_perthes_alerta', 'Criança/adolescente mancando — doença do quadril (epifisiólise / Perthes)',
        ['epifisiolise', 'perthes', 'crianca mancando', 'adolescente mancando'],
        ['Dor no joelho/coxa pode ser referida do quadril: examinar SEMPRE o quadril', 'Perda de rotação interna, rotação externa obrigatória na flexão (Drehmann)', 'Encaminhar para imagem'],
        'Epifisiólise: 10–16 anos, sobrepeso. Perthes: 4–10 anos. Não liberar carga sem imagem.', 'seguranca')
    ],
    tornozelo_pe: [
      C('sindrome_estresse_tibial_medial', 'Síndrome do Estresse Tibial Medial (canelite)',
        ['canelite', 'shin splints', 'estresse tibial', 'dor na canela ao correr', 'periostite'],
        ['Dor difusa (> 5 cm) na borda posteromedial da tíbia', 'Dor focal e noturna sugere fratura por estresse (teste do salto/hop)', 'Carga de treino, calçado, pisada'],
        'Gestão de carga. Dor focal, noturna ou que impede o apoio: investigar fratura por estresse da tíbia.'),
      C('sindrome_compartimental_esforco', 'Síndrome Compartimental Crônica de Esforço',
        ['sindrome compartimental', 'perna endurece ao correr', 'pressao na perna ao correr'],
        ['Dor/pressão/queimação que surge num volume previsível de exercício e some em minutos de repouso', 'Exame em repouso normal', 'Parestesia no dorso do pé durante o exercício', 'Encaminhar para medida de pressão'],
        'Diferenciar de canelite (dor óssea) e de claudicação vascular (idade/fatores de risco).'),
      C('fratura_quinto_metatarso', 'Fratura da Base do 5º Metatarso (avulsão / Jones)',
        ['quinto metatarso', 'base do quinto', 'fratura de jones', 'fratura do quinto'],
        ['Regra de Ottawa: dor à palpação da base do 5º metatarso', 'Capacidade de apoio', 'RX'],
        'Avulsão costuma consolidar com carga protegida; Jones (zona 2) tem risco de não consolidação.', 'seguranca'),
      C('apofisite_calcaneo_sever', 'Apofisite do Calcâneo (Sever)',
        ['sever', 'apofisite do calcaneo', 'calcanhar de crianca'],
        ['Teste de compressão lateromedial do calcâneo (squeeze)', 'Dor ao correr/saltar, 8–14 anos', 'Encurtamento de tríceps sural'],
        'Autolimitada; gestão de carga, calcanheira e alongamento.'),
      C('haglund_bursite_retrocalcanea', 'Deformidade de Haglund / Bursite Retrocalcânea',
        ['haglund', 'bursite retrocalcanea', 'caroco atras do calcanhar', 'sapato aperta atras do calcanhar'],
        ['Proeminência posterossuperior do calcâneo', 'Teste dos dois dedos (dor anterior ao Aquiles)', 'Diferenciar de tendinopatia insercional do Aquiles'],
        'Ajuste do calçado e carga; evitar alongamento agressivo em dorsiflexão na fase irritável.')
    ]
  };

  // Palavras-chave extras para condições que já existem no banco (bateria de armadilhas, 19/12/2026).
  const PALAVRAS_EXTRAS = {
    ombro: { dor_ombro_relacionada_manguito: ['dor ao dormir de lado', 'dor ao deitar sobre o ombro', 'dor ao deitar de lado', 'dor noturna ao deitar sobre o ombro', 'testes de impacto positivos'] },
    punho_mao: { dedo_martelo_mao: ['nao estica a ponta do dedo', 'ponta do dedo caida', 'ponta do dedo nao estica'], tunel_carpo: ['formigamento nas maos a noite', 'acorda com a mao dormente'] },
    lombar: { dor_sacroiliaca_provocacao: ['dor na pelve ao virar na cama'] },
    tornozelo_pe: { neuropatia_periferica: ['formigamento no pe', 'formigamento nos pes'] }
  };

  // Rodadas 20/12/2026: apofisites só fazem sentido na fase de crescimento. Dentro da faixa,
  // dor infrapatelar ganha estas hipóteses; fora dela (idade conhecida) elas ficam fora do topo.
  const FAIXA_ETARIA = {
    pronacao_dolorosa: { min: 0, max: 6, palavras: [] },
    osgood_schlatter: { min: 8, max: 15, palavras: ['abaixo do joelho', 'abaixo da patela', 'abaixo da rotula'] },
    sinding_larsen_johansson: { min: 8, max: 15, palavras: ['abaixo da patela', 'ponta da patela', 'abaixo da rotula'] }
  };
  [...CONDICOES.joelho, ...MAIS.joelho, ...CONDICOES.cotovelo].forEach(item => {
    const faixa = FAIXA_ETARIA[item.id];
    if (!faixa) return;
    item.idadeFaixaExclusiva = { min: faixa.min, max: faixa.max };
    faixa.palavras.forEach(p => { if (!item.palavrasChaveHMA.includes(p)) item.palavrasChaveHMA.push(p); });
  });

  /* Ampliação de 26/12/2026: condições da rotina clínica e quadros que pedem encaminhamento.
     Testes descrevem o que examinar; nenhum limiar novo foi criado. */
  const ROTINA = {
    joelho: [
      C('tendinopatia_quadricipital', 'Tendinopatia Quadricipital', ['tendao quadricipital', 'tendinopatia quadricipital', 'acima da patela'],
        ['Palpação do polo superior da patela', 'Extensão resistida do joelho', 'Agachamento profundo com carga', 'Diferenciar de tendinopatia patelar e dor patelofemoral'],
        'Dor no polo superior da patela ligada a agachamento profundo e carga.'),
      C('lesao_canto_posterolateral', 'Lesão do Canto Posterolateral', ['canto posterolateral', 'posterolateral do joelho'],
        ['Dial test a 30° e 90°', 'Estresse em varo a 0° e 30°', 'Gaveta posterolateral', 'Exame do nervo fibular comum e pulsos'],
        'Costuma vir associada a lesão do LCP ou LCA. Instabilidade em varo após trauma pede avaliação ortopédica.', 'trauma_ligamentar'),
      C('artrite_inflamatoria_joelho', 'Artrite Inflamatória do Joelho (encaminhar)', ['artrite reumatoide no joelho', 'artrite no joelho', 'joelho quente e inchado'],
        ['Temperatura e derrame comparados', 'Outras articulações com edema', 'Duração da rigidez matinal', 'Febre e estado geral'],
        'Rigidez prolongada, calor e derrame sem trauma pedem avaliação médica. Febre com articulação quente exige excluir artrite séptica no mesmo dia.', 'rastreamento')
    ],
    lombar: [
      C('dor_miofascial_lombar', 'Dor Miofascial Lombar', ['quadrado lombar', 'miofascial lombar', 'ponto gatilho na lombar'],
        ['Palpação de paravertebrais, quadrado lombar e glúteo médio', 'Reprodução da dor referida à compressão', 'Inclinação lateral ativa e resistida', 'Triagem neurológica do membro inferior'],
        'A dor à compressão precisa reproduzir a queixa. Achado comum em pessoas sem dor: correlacionar com a história.'),
      C('dor_nociplastica_lombar', 'Dor Lombar com Características Nociplásticas', ['fibromialgia', 'dor no corpo todo', 'dor generalizada'],
        ['Mapa corporal da dor', 'Sensibilidade à pressão em áreas distantes', 'Sono, fadiga e cognição', 'Resposta ao esforço nas 24 horas seguintes', 'Triagem neurológica e de sinais de alerta'],
        'Dor regional ou difusa por mais de 3 meses, desproporcional ao achado local. Pode coexistir com fonte nociceptiva ou neuropática.'),
      C('dor_referida_quadril_lombar', 'Dor Lombar Associada ao Quadril', ['lombar e virilha', 'quadril e lombar'],
        ['Rotação interna e flexão do quadril comparadas', 'FABER e FADIR', 'Movimentos lombares repetidos', 'Marcha e apoio unipodal'],
        'Dor inguinal e perda de rotação interna sugerem participação do quadril.'),
      C('dor_visceral_lombar', 'Dor Lombar de Origem Visceral (encaminhar)', ['colica renal', 'pedra no rim', 'dor no flanco', 'infeccao urinaria'],
        ['Relação da dor com movimento e postura', 'Percussão lombar', 'Sintomas urinários, febre e náusea', 'Pressão arterial e pulsos'],
        'Dor que não muda com o movimento pede investigação renal, vascular ou abdominal.', 'rastreamento'),
      C('fratura_insuficiencia_sacral', 'Fratura por Insuficiência do Sacro (encaminhar)', ['fratura do sacro', 'fratura por insuficiencia do sacro'],
        ['Palpação do sacro', 'Tolerância ao apoio unipodal', 'Fatores de risco para baixa densidade óssea', 'Déficit energético no atleta'],
        'Dor sacral à descarga de peso com fragilidade óssea ou aumento de corrida. Suspender testes provocativos e encaminhar para imagem.', 'rastreamento')
    ],
    ombro: [
      C('ombro_doloroso_pos_avc', 'Ombro Doloroso Pós-AVC', ['ombro apos avc', 'ombro pos avc', 'hemiplegia', 'hemiparesia', 'depois do avc'],
        ['Palpação do espaço subacromial (subluxação)', 'Rotação externa passiva', 'Tônus (Ashworth modificada)', 'Sensibilidade e negligência', 'Edema e cor da mão (síndrome dolorosa regional complexa)'],
        'Subluxação, espasticidade, capsulite e lesão do manguito podem coexistir. Evitar tração do braço nas transferências.'),
      C('ombro_pos_cirurgia_mama', 'Disfunção do Ombro Pós-cirurgia de Mama', ['mastectomia', 'cirurgia de mama', 'esvaziamento axilar', 'cancer de mama'],
        ['Flexão, abdução e rotação externa', 'Cordão axilar (axillary web)', 'Perimetria do membro superior', 'Controle escapular', 'Cicatriz e sensibilidade'],
        'Dor óssea nova, noturna ou progressiva em quem teve câncer pede avaliação médica antes da conduta.', 'pos_operatorio'),
      C('ruptura_biceps_proximal', 'Ruptura Proximal do Bíceps', ['sinal de popeye', 'biceps caiu', 'ruptura do biceps'],
        ['Inspeção do contorno do bíceps', 'Força de supinação e flexão', 'Testes do manguito rotador', 'Ludington'],
        'Frequentemente associada à lesão do manguito, sobretudo acima dos 50 anos.', 'trauma_tendineo')
    ],
    cotovelo: [
      C('tendinopatia_biceps_distal', 'Tendinopatia Distal do Bíceps', ['biceps distal', 'dor na frente do cotovelo'],
        ['Hook test (integridade)', 'Supinação resistida a 90°', 'Flexão resistida', 'Palpação do tendão distal'],
        'Dor anterior com carga e tendão íntegro. Estalo com hematoma muda a hipótese para ruptura.'),
      C('osteoartrite_cotovelo', 'Osteoartrite do Cotovelo', ['artrose no cotovelo', 'artrose de cotovelo'],
        ['Amplitude de extensão, flexão e prono-supinação', 'Dor nos extremos do movimento', 'Crepitação e bloqueio', 'Nervo ulnar no túnel cubital'],
        'Dor nos extremos do movimento e perda de extensão, comum em trabalho braçal ou após fratura.'),
      C('osteocondrite_capitulo', 'Osteocondrite do Capítulo (encaminhar)', ['osteocondrite do cotovelo', 'cotovelo do arremessador'],
        ['Palpação do capítulo com o cotovelo fletido', 'Compressão radiocapitelar ativa', 'Déficit de extensão', 'Volume de arremessos ou de apoio'],
        'Dor lateral com bloqueio em arremessador ou ginasta jovem: suspender a carga e encaminhar para imagem.', 'rastreamento')
    ],
    punho_mao: [
      C('punho_escafoide', 'Fratura do Escafoide (encaminhar)', ['escafoide', 'tabaqueira anatomica'],
        ['Palpação da tabaqueira anatômica', 'Palpação do tubérculo do escafoide', 'Compressão axial do polegar'],
        'Radiografia inicial pode ser normal. Imobilizar e encaminhar para imagem.', 'fratura'),
      C('punho_ulnar_guyon', 'Neuropatia Ulnar no Canal de Guyon', ['canal de guyon', 'guyon'],
        ['Tinel no canal de Guyon', 'Sensibilidade do dorso ulnar da mão (preservada)', 'Força dos interósseos e Froment', 'Tinel no túnel cubital e triagem cervical'],
        'Dorso ulnar da mão com sensibilidade normal favorece compressão no punho em relação ao cotovelo.', 'neuropatia'),
      C('avulsao_flexor_profundo', 'Avulsão do Flexor Profundo (encaminhar)', ['jersey finger', 'nao dobra a ponta do dedo'],
        ['Flexão ativa isolada da interfalângica distal', 'Cascata digital em repouso', 'Palpação da polpa e da palma'],
        'Reparo depende do tempo de lesão. Encaminhar nos primeiros dias.', 'trauma_tendineo'),
      C('lesao_polia_flexora', 'Lesão de Polia Flexora', ['escalada', 'polia do dedo'],
        ['Palpação das polias A2 e A4', 'Preensão em gancho resistida', 'Arco de corda na flexão ativa', 'Amplitude do dedo'],
        'Arco de corda visível sugere ruptura e pede avaliação do cirurgião de mão.', 'trauma_tendineo'),
      C('doenca_kienbock', 'Doença de Kienböck (encaminhar)', ['kienbock', 'necrose do semilunar'],
        ['Palpação dorsal do semilunar', 'Amplitude de flexo-extensão do punho', 'Força de preensão comparada'],
        'Dor dorsal central com perda de força e sem trauma. Encaminhar para imagem.', 'rastreamento'),
      C('sdrc_mao', 'Síndrome Dolorosa Regional Complexa', ['sdrc', 'distrofia simpatico reflexa', 'dor regional complexa'],
        ['Critérios de Budapeste', 'Temperatura, cor e edema comparados', 'Alodinia e hiperalgesia', 'Amplitude e tremor'],
        'Dor desproporcional ao evento inicial com sinais sensoriais, vasomotores, de edema e motores. Diagnóstico de exclusão.', 'neuropatia')
    ],
    quadril: [
      C('dor_inguinal_pubica', 'Dor Inguinal Relacionada ao Púbis', ['pubalgia', 'osteite pubica', 'dor no pubis'],
        ['Palpação da sínfise púbica', 'Adução resistida a 0° e 45°', 'Abdominal resistido', 'Excluir hérnia inguinal e dor relacionada ao quadril'],
        'Dor na sínfise e no osso adjacente, comum em esportes de chute e mudança de direção.'),
      C('instabilidade_quadril', 'Instabilidade do Quadril', ['displasia do quadril', 'quadril instavel'],
        ['Apreensão anterior', 'Abdução com hiperextensão e rotação externa', 'Critérios de Beighton', 'Rotação interna em flexão'],
        'Mobilidade ampla com apreensão. Displasia é confirmada por imagem.'),
      C('impacto_isquiofemoral', 'Impacto Isquiofemoral', ['isquiofemoral'],
        ['Teste do passo largo', 'Extensão com adução e rotação externa', 'Palpação lateral ao ísquio', 'Diferenciar de tendinopatia proximal dos isquiotibiais'],
        'Dor lateral ao ísquio na extensão do quadril, que reduz com passos curtos.')
    ],
    tornozelo_pe: [
      C('lesao_lisfranc', 'Lesão de Lisfranc (encaminhar)', ['lisfranc', 'peito do pe inchado'],
        ['Hematoma plantar no mediopé', 'Palpação das articulações tarsometatarsais', 'Apoio unipodal na ponta do pé, se tolerado'],
        'Radiografia sem carga pode ser normal. Imobilizar e encaminhar.', 'fratura'),
      C('fratura_estresse_navicular', 'Fratura por Estresse do Navicular (encaminhar)', ['navicular', 'fratura do navicular'],
        ['Palpação do dorso do navicular', 'Salto unipodal, só se a palpação for indolor', 'Histórico de carga e disponibilidade energética'],
        'Alto risco de não consolidação. Retirar impacto e encaminhar para imagem.', 'fratura'),
      C('coalizao_tarsal', 'Coalizão Tarsal', ['coalizao tarsal', 'pe plano rigido'],
        ['Mobilidade subtalar', 'Elevação do calcanhar com varização do retropé', 'Arco na ponta do pé'],
        'Pé plano que não corrige na ponta do pé, com entorses repetidas. Confirmação por imagem.'),
      C('atrofia_coxim_calcaneo', 'Síndrome do Coxim Calcâneo', ['coxim do calcanhar', 'coxim gorduroso'],
        ['Palpação central do calcanhar', 'Compressibilidade do coxim', 'Windlass (costuma ser negativo)', 'Resposta ao calcanhar acolchoado'],
        'Dor central em piso duro, diferente da dor medial aos primeiros passos.'),
      C('gota_halux', 'Artrite por Cristais do Hálux (encaminhar)', ['gota', 'acido urico'],
        ['Calor, rubor e edema da 1ª metatarsofalângica', 'Crises anteriores e outras articulações', 'Febre e porta de entrada cutânea'],
        'Início em horas, com dor ao toque. Febre exige excluir artrite séptica.', 'rastreamento'),
      C('neuroartropatia_charcot', 'Neuroartropatia de Charcot (encaminhar)', ['pe de charcot', 'charcot'],
        ['Temperatura comparada entre os pés', 'Monofilamento de 10 g', 'Pulsos e úlceras', 'Deformidade do mediopé'],
        'Pé quente e edemaciado com neuropatia: retirar carga e encaminhar com urgência.', 'rastreamento')
    ],
    cervical: [
      C('sindrome_facetaria_cervical', 'Dor Facetária Cervical', ['facetaria cervical', 'facetas cervicais'],
        ['Extensão com rotação ipsilateral', 'Palpação segmentar', 'Amplitude de rotação comparada', 'Triagem neurológica do membro superior'],
        'Dor unilateral sem déficit neurológico, com padrão referido para escápula ou occipital.'),
      C('dor_nociplastica_cervical', 'Dor Cervical com Características Nociplásticas', ['dor no corpo todo', 'fibromialgia'],
        ['Mapa corporal da dor', 'Sensibilidade à pressão em áreas distantes', 'Sono, fadiga e cognição', 'Triagem neurológica e de sinais de alerta'],
        'Dor regional ou difusa por mais de 3 meses, desproporcional ao achado local.'),
      C('distonia_cervical', 'Distonia Cervical (encaminhar)', ['distonia', 'torcicolo espasmodico'],
        ['Postura da cabeça em repouso e durante tarefa', 'Truque sensorial', 'Exame neurológico'],
        'Contração involuntária sustentada ou tremor cefálico. Encaminhar ao neurologista.', 'rastreamento')
    ],
    coluna_toracica: [
      C('herpes_zoster_suspeita', 'Herpes Zoster (encaminhar)', ['herpes zoster', 'cobreiro'],
        ['Inspeção da pele no dermátomo', 'Alodinia ao toque leve', 'Data de início das lesões'],
        'O antiviral depende do tempo desde o início das lesões: avaliação médica no mesmo dia.', 'rastreamento'),
      C('dor_miofascial_toracica', 'Dor Miofascial Interescapular', ['pontos gatilho nas costas', 'romboide'],
        ['Palpação de romboides, trapézio médio e paravertebrais', 'Reprodução da dor à compressão', 'Rotação torácica', 'Triagem cervical'],
        'A dor à compressão precisa reproduzir a queixa.')
    ],
    atm: [
      C('trismo_pos_procedimento', 'Limitação da Abertura Pós-procedimento', ['trismo', 'anestesia do dentista', 'extracao do siso'],
        ['Abertura interincisal ativa e passiva', 'Sensação final', 'Palpação do pterigoideo medial e do masseter', 'Febre, edema facial e disfagia'],
        'Febre, edema ou disfagia sugerem infecção e pedem avaliação odontológica ou médica imediata.')
    ],
    cefaleia: [
      C('cefaleia_em_salvas', 'Cefaleia em Salvas (encaminhar)', ['cefaleia em salvas', 'olho lacrimejando com dor de cabeca'],
        ['Duração e número de crises por dia', 'Sinais autonômicos do lado da dor', 'Exame neurológico e das pupilas'],
        'Crises orbitais de 15 a 180 minutos com sinais autonômicos ou inquietação. Encaminhar ao neurologista.', 'rastreamento'),
      C('cefaleia_pos_traumatica', 'Cefaleia Pós-traumática', ['bateu a cabeca', 'concussao', 'apos trauma na cabeca'],
        ['Sinais de alerta após trauma craniano', 'Triagem vestibular e oculomotora', 'Exame cervical', 'Tolerância ao esforço'],
        'Início até 7 dias após o trauma. Piora progressiva, vômitos ou déficit exigem urgência.')
    ]
  };
  Object.entries(ROTINA).forEach(([regiaoId, itens]) => { MAIS[regiaoId] = (MAIS[regiaoId] || []).concat(itens); });

  function instalarBanco(banco) {
    if (!banco || typeof banco !== 'object') return 0;
    let total = 0;
    [...Object.entries(CONDICOES), ...Object.entries(MAIS)].forEach(([regiaoId, itens]) => {
      const reg = banco[regiaoId];
      if (!reg) return;
      reg.diferenciais = Array.isArray(reg.diferenciais) ? reg.diferenciais : [];
      itens.forEach(item => {
        if ([...(reg.clusters || []), ...reg.diferenciais].some(i => i && i.id === item.id)) return;
        reg.diferenciais.push(JSON.parse(JSON.stringify(item)));
        total++;
      });
    });
    Object.entries(PALAVRAS_EXTRAS).forEach(([regiaoId, mapa]) => {
      const reg = banco[regiaoId];
      if (!reg) return;
      [...(reg.clusters || []), ...(reg.diferenciais || [])].forEach(item => {
        const extras = item && mapa[item.id];
        if (!extras) return;
        item.palavrasChaveHMA = Array.isArray(item.palavrasChaveHMA) ? item.palavrasChaveHMA : [];
        extras.forEach(p => { if (!item.palavrasChaveHMA.includes(p)) item.palavrasChaveHMA.push(p); });
      });
    });
    return total;
  }

  root.KineSysCondicoesAmpliadas = Object.freeze({ versao: '1.1.0', condicoes: CONDICOES, mais: MAIS, instalarBanco });
  if (typeof BANCO_MAPEAMENTO_CLINICO !== 'undefined') instalarBanco(BANCO_MAPEAMENTO_CLINICO);
})(typeof window !== 'undefined' ? window : globalThis);
