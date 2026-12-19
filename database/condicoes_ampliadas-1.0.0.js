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
      C('tendinopatia_triceps_distal', 'Tendinopatia Distal do Tríceps',
        ['triceps', 'tendao do triceps', 'acima do olecrano'],
        ['Palpação da inserção do tríceps no olécrano',
          'Extensão resistida do cotovelo e carga em fim de amplitude',
          'Diferenciar de bursite do olécrano e de impacto posterior'],
        'Comum em musculação (supino, mergulho, tríceps testa) e arremesso. Dor súbita com perda de extensão ativa sugere ruptura.')
    ],
    punho_mao: [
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

  // Palavras-chave extras para condições que já existem no banco (bateria de armadilhas, 19/12/2026).
  const PALAVRAS_EXTRAS = {
    ombro: { dor_ombro_relacionada_manguito: ['dor ao dormir de lado', 'dor ao deitar sobre o ombro', 'dor ao deitar de lado', 'dor noturna ao deitar sobre o ombro'] }
  };

  function instalarBanco(banco) {
    if (!banco || typeof banco !== 'object') return 0;
    let total = 0;
    Object.entries(CONDICOES).forEach(([regiaoId, itens]) => {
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

  root.KineSysCondicoesAmpliadas = Object.freeze({ versao: '1.0.0', condicoes: CONDICOES, instalarBanco });
  if (typeof BANCO_MAPEAMENTO_CLINICO !== 'undefined') instalarBanco(BANCO_MAPEAMENTO_CLINICO);
})(typeof window !== 'undefined' ? window : globalThis);
