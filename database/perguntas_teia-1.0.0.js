/* KineSys — ramos da teia de decisão do Radar (19/12/2026)
   Perguntas condicionais que aprofundam as perguntas de check (database/perguntas_check-1.0.0.js).
   requer: ['pergunta:opcao', ...] — a pergunta só abre depois que UMA dessas opções foi marcada (pela QP ou na entrevista).
   Cada opção move hipóteses (efeitos) como no check. alerta: texto exibido quando marcada.
   Bandeira vermelha só com critérios somados: um achado isolado abre uma pergunta de confirmação, não um alerta.
   Instalação idempotente: acrescenta ao fim da lista da região, sem duplicar id. */
(function (root) {
  'use strict';
  const O = (id, rotulo, efeitos, extra) => Object.assign({ id, rotulo, efeitos: efeitos || {} }, extra || {});
  const NAO = (rotulo) => O('nao_sabe', rotulo || 'Não / não sabe', {}, { exclusiva: true });
  const P = (id, texto, requer, opcoes, tipo) => ({ id, texto, tipo: tipo || 'unica', requer, opcoes });

  const RAMOS = {
    joelho: [
      P('ramo_entorse', 'Na torção: o que aconteceu com o joelho?', ['inicio:entorse', 'derrame:imediato', 'mecanicos:falseio'], [
        O('pe_fixo_giro', 'Pé fixo no chão e o corpo girou (sem contato)', { lesao_lca: 1.4, meniscal_traumatica: .6 }),
        O('valgo_contato', 'Pancada/força de fora para dentro (joelho entrou)', { lesao_colateral: 1.4, lesao_lca: .4 }),
        O('hiperext', 'Joelho foi para trás (hiperextensão)', { lesao_lca: .8, lesao_lcp: .8 }),
        O('patela_saiu', 'A patela saiu do lugar e voltou', { instabilidade_patelar: 1.6, lesao_lca: -.6 }),
        NAO()]),
      P('ramo_apoio_extensao', 'Consegue estender o joelho ativamente (levantar a perna esticada)?', ['inicio:pancada', 'inicio:entorse', 'inicio:carga', 'derrame:imediato'], [
        O('nao_estende', 'Não consegue / a perna cai', { ruptura_mecanismo_extensor: 2, lesao_lca: -.4 }, { alerta: 'Incapacidade de extensão ativa após trauma: suspeita de ruptura do mecanismo extensor — avaliação médica/imagem.' }),
        O('estende_dor', 'Consegue, com dor', { lesao_muscular_quadriceps: .6, tendinopatia_patelar: .3 }),
        O('estende_normal', 'Consegue normalmente', { ruptura_mecanismo_extensor: -1 })]),
      P('ramo_medial_cronico', 'Na dor medial sem trauma: onde exatamente dói mais?', ['local:medial', 'local:anserina'], [
        O('interlinha', 'Na linha da articulação', { meniscal_traumatica: 1, osteoartrite_joelho: .6, tendinopatia_bursite_anserina: -.5 }),
        O('abaixo_interlinha', 'Uns 3–5 cm abaixo da linha, na face interna da tíbia', { tendinopatia_bursite_anserina: 1.4, meniscal_traumatica: -.4 }),
        O('acima_patela_medial', 'Ao lado da patela, por dentro (prega)', { plica_sinovial_medial: 1.2, dor_patelofemoral: .4 }),
        O('ligamento', 'Na face interna, dói ao forçar o joelho para dentro', { lesao_colateral: 1.2 }),
        NAO()]),
      P('ramo_mecanico', 'O travamento ou o agarramento:', ['mecanicos:agarramento', 'mecanicos:bloqueio'], [
        O('trava_estendido', 'Trava e não deixa esticar até manobrar', { meniscal_traumatica: 1.2 }),
        O('agarra_girar', 'Agarra ao girar ou agachar fundo', { meniscal_traumatica: .9, osteoartrite_joelho: .3 }),
        O('estalo_patela', 'Estalo na frente ao dobrar, sem travar', { plica_sinovial_medial: .8, dor_patelofemoral: .5, meniscal_traumatica: -.4 }),
        O('rigido_pos_op', 'Fica rígido, não dobra nem estica por completo (após cirurgia/imobilização)', { artrofibrose_joelho: 1.6 }),
        NAO()]),
      P('ramo_anterior', 'Na dor na frente do joelho, o que mais piora?', ['local:anterior', 'local:infrapatelar', 'agravantes:escadas', 'agravantes:sentado', 'agravantes:salto'], [
        O('carga_tendao', 'Saltar/aterrissar; dói no tendão logo abaixo da patela', { tendinopatia_patelar: 1.2, dor_patelofemoral: -.3 }),
        O('agachar_sentado', 'Agachar, descer escadas, ficar sentado muito tempo', { dor_patelofemoral: 1.2 }),
        O('hiperext_gordura', 'Ficar com o joelho totalmente esticado/hiperestendido', { sindrome_gordura_hoffa: 1.4 }),
        O('tuberosidade', 'Calombo doloroso na tuberosidade da tíbia (adolescente)', { osgood_schlatter: 1.6 }),
        O('ajoelhar_frente', 'Ajoelhar; inchaço mole em cima da patela', { tendinopatia_bursite_anserina: -.2, sindrome_gordura_hoffa: .2 }),
        NAO()]),
      P('ramo_lateral', 'Na dor lateral:', ['local:lateral', 'local:lateral_interlinha', 'agravantes:corrida'], [
        O('trato_corrida', 'Começa após certa distância de corrida/ciclismo e piora em descidas', { dor_lateral_corrida: 1.4, meniscal_traumatica: -.3 }),
        O('interlinha_giro', 'Na linha da articulação, ao girar/agachar', { meniscal_traumatica: 1 }),
        O('formiga_pe', 'Com formigamento/fraqueza para levantar o pé', { neuropatia_fibular_comum: 1.6 }),
        NAO()]),
      P('ramo_degenerativo', 'Rigidez e dor ao caminhar: há quanto tempo e como evolui?', ['rigidez:curta', 'agravantes:caminhar', 'inicio:gradual'], [
        O('anos_progressivo', 'Anos, piora progressiva, crepita, idade acima de 50', { osteoartrite_joelho: 1.3, meniscal_traumatica: .2 }),
        O('meses_sem_crepitar', 'Meses, sem crepitação, piora com esporte', { dor_patelofemoral: .5, tendinopatia_patelar: .3, osteoartrite_joelho: -.4 }),
        O('inflamatorio', 'Rigidez longa (>30 min), inchaço quente, outras articulações', { osteoartrite_joelho: -.6 }, { alerta: 'Rigidez prolongada com inchaço e outras articulações: rastrear artropatia inflamatória antes de tratar como mecânica.' }),
        NAO()]),
      P('ramo_posterior', 'Na dor atrás do joelho:', ['local:posterior', 'achados:bola_posterior', 'inicio:painel'], [
        O('bola_dobrar', 'Bola que incomoda ao dobrar, sem vermelhidão', { cisto_popliteo_baker: 1.4 }),
        O('painel_gaveta', 'Após pancada na frente da tíbia (painel/queda de joelhos)', { lesao_lcp: 1.6 }),
        O('panturrilha_quente', 'Panturrilha inchada, quente ou dolorida ao apertar', { cisto_popliteo_baker: .2 }, { alerta: 'Panturrilha inchada/quente/dolorosa: excluir trombose venosa profunda antes de qualquer conduta.' }),
        NAO()]),
      P('ramo_neural_joelho', 'O formigamento/dormência fica em que região?', ['neuro:medial_perna', 'neuro:pe_caido'], [
        O('face_medial', 'Face interna da perna até o tornozelo', { neuropatia_safeno: 1.6 }),
        O('dorso_pe', 'Dorso do pé e lateral da perna, tropeça', { neuropatia_fibular_comum: 1.6 }),
        O('desce_lombar', 'Vem da lombar/nádega', { neuropatia_safeno: -.6, neuropatia_fibular_comum: -.6 }, { alerta: 'Sintoma que desce da lombar: examinar a coluna lombar (dor referida/radicular).' }),
        NAO()]),
      P('ramo_pos_op', 'Qual cirurgia/lesão foi tratada?', ['inicio:pos_cirurgia'], [
        O('fratura_planalto', 'Fratura da tíbia perto do joelho (planalto)', { fratura_planalto_tibial_pos_operatorio: 1.8 }),
        O('lca_reconstr', 'Reconstrução do ligamento cruzado', { pos_operatorio_lca: 1.8, lesao_lca: .4, artrofibrose_joelho: .3 }),
        O('protese', 'Prótese de joelho', { pos_operatorio_artroplastia_joelho: 1.8, artrofibrose_joelho: .5, osteoartrite_joelho: -2 }),
        O('menisco_op', 'Menisco (sutura/meniscectomia)', { meniscal_traumatica: 1 }),
        NAO()])
    ],
    lombar: [
      P('ramo_irradiada', 'A dor na perna:', ['irradiacao:abaixo_joelho', 'irradiacao:coxa', 'neuro:parestesia', 'neuro:choque'], [
        O('dermatomo', 'Segue uma faixa até o pé, com formigamento; piora ao sentar, tossir ou espirrar', { radiculopatia_lombossacra: 1.5 }),
        O('difusa_coxa', 'Difusa na coxa/nádega, sem formigamento', { dor_sacroiliaca_provocacao: .6, lombalgia_inespecifica: .5, radiculopatia_lombossacra: -.6 }),
        O('caminhar_sentar_alivia', 'Surge ao caminhar e alivia ao sentar ou inclinar para a frente', { estenose_lombar: 1.5 }),
        NAO()]),
      P('ramo_mecanico_lombar', 'Que movimento mais reproduz a dor?', ['irradiacao:local', 'comportamento:mecanica', 'comportamento:flexao', 'comportamento:extensao', 'inicio:esforco'], [
        O('extensao_rotacao', 'Inclinar para trás/girar; dor ao ficar muito tempo em pé', { lombalgia_inespecifica: .5, espondilolise_espondilolistese: .7, estenose_lombar: .3 }),
        O('flexao_sentado', 'Inclinar para a frente e ficar sentado', { lombalgia_inespecifica: .6, radiculopatia_lombossacra: .3 }),
        O('trava_transicao', 'Trava/engasga ao levantar da posição curvada (sensação de "falhar")', { instabilidade_lombar: 1.4 }),
        O('jovem_extensao_esporte', 'Jovem que faz esporte com hiperextensão (ginástica, dança, futebol)', { espondilolise_espondilolistese: 1.4 }),
        O('inflamatoria', 'Menos de 45 anos, rigidez matinal > 30 min, melhora com exercício e não com repouso, acorda na 2ª metade da noite', { espondiloartrite_rastreamento: 1.8, lombalgia_inespecifica: -.4 }, { alerta: 'Padrão de dor lombar inflamatória: rastrear espondiloartrite — encaminhar para reumatologia (não é urgência).' }),
        NAO()]),
      P('ramo_pelve', 'Na dor sacral/nádega:', ['comportamento:sacroiliaca', 'inicio:gestacao'], [
        O('unilateral_virar', 'Um lado, piora ao virar na cama, subir escada ou ficar num pé só', { dor_sacroiliaca_provocacao: 1.4 }),
        O('coccix_sentar', 'Na ponta (cóccix), piora ao sentar e levantar', { coccigodinia: 1.6 }),
        O('irradia_baixo_joelho', 'Desce abaixo do joelho com formigamento', { radiculopatia_lombossacra: 1, dor_sacroiliaca_provocacao: -.4 }),
        NAO()]),
      P('ramo_seguranca_lombar', 'Algum destes junto com a dor lombar?', ['inicio:queda', 'neuro:fraqueza', 'irradiacao:duas_pernas'], [
        O('osteoporose', 'Osteoporose, corticoide ou mais de 70 anos (após queda leve)', { fratura_compressao_vertebral: 1.6 }, { alerta: 'Queda leve + osteoporose/corticoide/idade: suspeita de fratura vertebral por compressão — imagem antes de carga/manipulação.' }),
        O('sela_urina', 'Dormência na região da sela ou mudança nova para urinar/evacuar', {}, { alerta: 'Sintomas de cauda equina: encaminhamento médico de urgência.' }),
        O('fraqueza_progressiva', 'Fraqueza que vem piorando dia a dia', { radiculopatia_lombossacra: .6 }, { alerta: 'Déficit motor progressivo: avaliação médica prioritária.' }),
        O('cancer_febre', 'Câncer prévio, febre ou perda de peso sem explicação', {}, { alerta: 'História oncológica/sinais sistêmicos com lombalgia: investigação médica antes do tratamento.' }),
        O('nenhum', 'Nenhum', {}, { exclusiva: true })], 'multipla'),
      P('ramo_cirurgia_lombar', 'A cirurgia na coluna foi:', ['inicio:cirurgia'], [
        O('artrodese', 'Artrodese/fixação', { pos_operatorio_lombar: 1.4 }),
        O('discectomia', 'Retirada de hérnia (discectomia)', { pos_operatorio_lombar: 1.2, radiculopatia_lombossacra: .3 }),
        NAO()])
    ],
    ombro: [
      P('ramo_elevacao', 'A dor ao elevar o braço:', ['sintomas:arco', 'local:lateral', 'inicio:gradual', 'inicio:carga'], [
        O('arco_meio', 'Dói no meio do movimento (60–120°) e alivia no alto', { dor_ombro_relacionada_manguito: 1.2 }),
        O('final_topo', 'Dói só no final, em cima do ombro', { dor_acromioclavicular: 1.2, dor_ombro_relacionada_manguito: -.2 }),
        O('frente_biceps', 'Dói na frente do ombro, piora ao carregar peso com o braço esticado', { tendinopatia_biceps_longa: 1.4 }),
        O('nao_levanta', 'Não consegue levantar, mas alguém consegue levantar por ele', { ruptura_manguito_maior: 1.4, neuropatia_supraescapular: .6 }),
        O('travado_todos', 'Travado em todas as direções, inclusive passivamente', { capsulite_adesiva: 1.2, osteoartrite_glenoumeral: .8 }),
        NAO()]),
      P('ramo_rigidez_ombro', 'O ombro rígido:', ['mobilidade:rigido'], [
        O('meia_idade_noturna', 'Meia-idade, dor noturna forte, perdeu a rotação externa aos poucos (diabetes/tireoide)', { capsulite_adesiva: 1.5, osteoartrite_glenoumeral: -.4 }),
        O('idoso_crepita', 'Idoso, crepita, dor profunda ao movimentar, piora há anos', { osteoartrite_glenoumeral: 1.5, capsulite_adesiva: -.3 }),
        O('pos_fratura', 'Após fratura do úmero/cirurgia', { fratura_proximal_umero_pos_operatorio: 1.6 }),
        O('dois_ombros_quadril', 'Os dois ombros e quadris, rigidez matinal longa, acima de 50 anos', { polimialgia_reumatica_rastreamento: 1.6 }, { alerta: 'Rigidez matinal bilateral em cinturas escapular/pélvica após os 50: rastrear polimialgia reumática (VHS/PCR) — avaliação médica.' }),
        NAO()]),
      P('ramo_trauma_ombro', 'No trauma do ombro:', ['inicio:queda', 'inicio:luxacao', 'inicio:estalo_esforco'], [
        O('saiu_lugar', 'Saiu do lugar (luxou) / sensação de que vai sair', { instabilidade_glenoumeral: 1.5, lesao_labral_slap: .5 }),
        O('queda_topo', 'Caiu sobre a ponta do ombro; degrau em cima', { dor_acromioclavicular: 1.4 }),
        O('perdeu_forca', 'Depois disso não consegue elevar (acima de 40 anos)', { ruptura_manguito_maior: 1.5 }),
        O('estalo_peito', 'Estalo no peito/axila no supino, roxo', { ruptura_peitoral_maior: 1.8 }),
        O('fratura', 'Teve fratura do úmero/clavícula', { fratura_proximal_umero_pos_operatorio: 1.4 }),
        NAO()]),
      P('ramo_profunda', 'Dor profunda/clique:', ['local:profunda', 'sintomas:clique', 'sintomas:instabilidade'], [
        O('arremesso', 'Ao arremessar ou com o braço acima e para trás', { lesao_labral_slap: 1.3, instabilidade_glenoumeral: .5 }),
        O('apreensao', 'Medo de o ombro sair em certas posições', { instabilidade_glenoumeral: 1.4 }),
        O('crepita_escapula', 'Ruído/raspar na escápula ao mexer', { sindrome_escapula_crepitante: 1.6 }),
        NAO()]),
      P('ramo_escapula', 'Na escápula:', ['sintomas:alada', 'sintomas:borda_medial', 'sintomas:ombro_caido', 'local:posterior'], [
        O('alada_parede', 'Fica "alada" ao empurrar a parede', { neuropatia_toracico_longo: 1.5, discinesia_escapular: .5 }),
        O('ombro_cai_cirurgia', 'Ombro caído após cirurgia/biópsia no pescoço', { neuropatia_acessorio_espinal: 1.6 }),
        O('borda_queimacao', 'Queimação na borda interna da escápula', { neuropatia_dorsal_escapular: 1.4, dor_referida_cervical: .5 }),
        O('atrofia_posterior', 'Atrofia atrás da escápula, fraqueza para girar para fora', { neuropatia_supraescapular: 1.6 }),
        O('movimento_alterado', 'Movimento da escápula assimétrico, sem fraqueza importante', { discinesia_escapular: 1.2 }),
        NAO()]),
      P('ramo_neural_ombro', 'Há sintoma no braço?', ['sintomas:irradia', 'local:pescoco'], [
        O('pescoco_reproduz', 'Mexer o pescoço reproduz; formiga abaixo do cotovelo', { dor_referida_cervical: 1.4, dor_ombro_relacionada_manguito: -.4 }),
        O('braco_acima_formiga', 'Formiga a mão ao manter os braços elevados (pentear, varal)', { thoracic_outlet: 1.5 }),
        O('dor_subita_fraqueza', 'Dor intensa de início súbito por dias e depois fraqueza', { amiotrofia_neuralgica: 1.8 }),
        NAO()]),
      P('ramo_calcarea', 'A dor do ombro:', ['sintomas:calcarea', 'sintomas:noturna'], [
        O('subita_intensa', 'Crise súbita muito intensa, sem trauma (calcificação)', { tendinopatia_calcarea: 1.5 }),
        O('noturna_deitar', 'Piora ao deitar sobre o ombro', { dor_ombro_relacionada_manguito: .8 }),
        O('noturna_repouso', 'Dói em repouso à noite em qualquer posição, com perda de peso/febre', {}, { alerta: 'Dor noturna constante não mecânica com sinais sistêmicos: excluir causa não musculoesquelética (tumor/infecção/visceral).' }),
        NAO()])
    ],
    cotovelo: [
      P('ramo_lateral_cot', 'Na face lateral do cotovelo:', ['local:lateral', 'agravantes:preensao'], [
        O('epicondilo', 'Dor no epicôndilo ao segurar/torcer; aperto de mão dói', { tendinopatia_lateral_cotovelo: 1.3, radial_tunnel: -.2 }),
        O('abaixo_epicondilo', 'Dor 3–5 cm abaixo, no antebraço, profunda, piora ao virar a palma para cima contra resistência', { radial_tunnel: 1.5, tendinopatia_lateral_cotovelo: -.3 }),
        NAO()]),
      P('ramo_medial_cot', 'Na face medial do cotovelo:', ['local:medial', 'agravantes:arremesso', 'neuro:ulnar'], [
        O('epitroclea', 'Dor no epicôndilo medial ao fechar a mão/flexionar o punho', { tendinopatia_medial_cotovelo: 1.3 }),
        O('arremesso_valgo', 'Dor ao arremessar (fase de armar), estalo', { instabilidade_ucl: 1.6, tendinopatia_medial_cotovelo: -.2 }),
        O('formiga_mindinho', 'Formiga 4º e 5º dedos, piora com cotovelo dobrado', { tunel_cubital: 1.6 }),
        NAO()]),
      P('ramo_antebraco_neuro', 'Formigamento na mão:', ['neuro:mediano', 'local:antebraco'], [
        O('mediano_antebraco', 'Polegar/indicador, piora ao girar o antebraço repetidamente; sem piora noturna', { pronador_mediano: 1.5 }),
        O('noturno_punho', 'Piora à noite, sacode a mão', { pronador_mediano: -.6 }, { alerta: 'Padrão noturno do mediano: examinar o punho (túnel do carpo).' }),
        NAO()]),
      P('ramo_trauma_cot', 'No trauma do cotovelo:', ['inicio:queda', 'inicio:imobilizacao', 'inicio:estalo', 'sinais:extensao'], [
        O('fratura_op', 'Fratura operada/imobilizada', { fratura_cotovelo_pos_operatorio: 1.5, rigidez_cotovelo_pos_traumatica: .6 }),
        O('nao_estica', 'Não estica/dobra por completo meses depois', { rigidez_cotovelo_pos_traumatica: 1.5 }),
        O('estalo_biceps', 'Estalo na frente ao carregar peso, "Popeye" invertido, roxo', { ruptura_biceps_distal: 1.8 }),
        NAO()]),
      P('ramo_posterior_cot', 'Atrás do cotovelo:', ['local:olecrano', 'local:triceps', 'sinais:bolsa'], [
        O('bolsa_apoio', 'Bolsa mole que incha ao apoiar o cotovelo', { bursite_olecrano: 1.6 }),
        O('bolsa_quente', 'Bolsa vermelha, quente, com febre', { bursite_olecrano: .6 }, { alerta: 'Bursite olecraniana quente/febril: suspeita de bursite séptica — avaliação médica.' }),
        O('triceps_carga', 'Acima do olécrano ao estender contra carga', { tendinopatia_triceps_distal: 1.5 }),
        NAO()])
    ],
    punho_mao: [
      P('ramo_radial', 'Na dor do lado do polegar:', ['local:radial', 'local:base_polegar', 'agravantes:torcer'], [
        O('estiloide_torcer', 'No processo estiloide do rádio, piora ao torcer pano/pegar bebê', { dequervain: 1.4, rizartrose: -.3 }),
        O('base_pinca', 'Na base do polegar, ao fazer pinça/abrir pote, acima de 50 anos', { rizartrose: 1.4, dequervain: -.3 }),
        O('acima_rangido', '4–8 cm acima do punho, com rangido ao mexer (remo, academia)', { sindrome_interseccao: 1.6 }),
        O('polegar_forcado', 'O polegar foi forçado para fora (queda com bastão/bola)', { lesao_lcu_polegar: 1.6 }),
        O('tabaqueira_queda', 'Na tabaqueira anatômica após queda com a mão espalmada', { instabilidade_escafolunar: .6, fratura_radio_distal_reabilitacao: .4 }, { alerta: 'Dor na tabaqueira após queda sobre a mão: suspeita de fratura do escafoide — imobilizar e encaminhar para imagem (RX pode ser normal no início).' }),
        NAO()]),
      P('ramo_ulnar', 'No lado do mindinho do punho:', ['local:ulnar', 'sintomas:estalo_ulnar'], [
        O('apoiar_girar', 'Dói ao apoiar a mão e girar (abrir maçaneta), estalo', { tfcc: 1.3, tendinopatia_ecu: .3 }),
        O('tendao_dorso_ulnar', 'Tendão no dorso-ulnar dói/estala ao virar a palma para cima e desviar para o mindinho', { tendinopatia_ecu: 1.5, tfcc: -.2 }),
        O('formiga_4_5_ciclista', 'Formiga anelar e mínimo, apoio prolongado no guidão', { radiculopatia_neuropatia_proximal: .6 }, { alerta: 'Parestesia ulnar com compressão na palma (ciclista): considerar canal de Guyon; examinar também cotovelo/cervical.' }),
        NAO()]),
      P('ramo_neural_mao', 'O formigamento da mão:', ['sintomas:mediano', 'sintomas:noturno', 'sintomas:pescoco'], [
        O('noturno_sacode', 'Polegar ao anelar, acorda à noite e sacode', { tunel_carpo: 1.4, radiculopatia_neuropatia_proximal: -.4 }),
        O('do_pescoco', 'Vem do pescoço/braço, mexer o pescoço muda', { radiculopatia_neuropatia_proximal: 1.4, tunel_carpo: -.4 }),
        O('gestante', 'Começou na gestação', { tunel_carpo: 1 }),
        O('duas_maos_destreza', 'Nas duas mãos com perda de destreza/desequilíbrio', {}, { alerta: 'Parestesia bilateral das mãos com perda de destreza/marcha: rastrear mielopatia cervical — avaliação médica.' }),
        NAO()]),
      P('ramo_dedos', 'No dedo:', ['local:dedos', 'local:articulacoes', 'sintomas:gatilho', 'sintomas:corda'], [
        O('trava_estala', 'Trava ao dobrar e estala ao esticar', { dedo_gatilho: 1.5 }),
        O('corda_palma', 'Cordão na palma que puxa o dedo e não estica (indolor)', { contratura_dupuytren: 1.6 }),
        O('ponta_cai', 'A ponta do dedo caiu após bolada, não estica', { dedo_martelo_mao: 1.8 }),
        O('meio_dobrado', 'Articulação do meio dobrada e a ponta esticada para trás', { deformidade_boutonniere: 1.7 }),
        O('nodulos_idade', 'Nódulos duros nas articulações dos dedos, acima de 50 anos', { osteoartrite_interfalangica_mao: 1.4 }),
        O('rigido_pos_trauma', 'Rígido após trauma/imobilização', { rigidez_digital_pos_traumatica: 1.4 }),
        O('inchacos_simetricos', 'Várias articulações inchadas nas duas mãos, rigidez matinal longa', { artrite_reumatoide_mao_rastreamento: 1.8 }, { alerta: 'Sinovite simétrica das mãos com rigidez matinal prolongada: rastrear artrite reumatoide — avaliação médica.' }),
        NAO()]),
      P('ramo_pos_imob', 'Após a fratura/cirurgia:', ['inicio:pos_imobilizacao', 'inicio:queda'], [
        O('radio_distal', 'Fratura do rádio perto do punho', { fratura_radio_distal_reabilitacao: 1.5, rigidez_punho_pos_traumatica: .5 }),
        O('tendao_operado', 'Cirurgia de tendão da mão', { pos_operatorio_tendao_mao: 1.7 }),
        O('punho_rigido', 'Punho rígido, sem fratura', { rigidez_punho_pos_traumatica: 1.4 }),
        O('estalo_dorsal', 'Estalo/fraqueza no dorso do punho após queda', { instabilidade_escafolunar: 1.4 }),
        NAO()]),
      P('ramo_dorso', 'No dorso do punho:', ['local:dorso', 'sintomas:caroco'], [
        O('bolinha', 'Bolinha que muda de tamanho', { cisto_sinovial_punho: 1.5 }),
        O('apoio_flexao', 'Dor ao apoiar com o punho estendido (flexão de braço)', { instabilidade_escafolunar: .8, cisto_sinovial_punho: .3 }),
        NAO()])
    ],
    quadril: [
      P('ramo_virilha', 'Na dor na virilha:', ['local:virilha', 'agravantes:meias', 'agravantes:sentado'], [
        O('idoso_rigido', 'Acima de 50 anos, rigidez, dificuldade para calçar meias e cortar unhas do pé', { osteoartrite_quadril: 1.4, fai_sindrome: -.3 }),
        O('jovem_flexao', 'Jovem/ativo, dor ao agachar fundo, sentar baixo, girar; estalo/pinçamento', { fai_sindrome: 1.4, osteoartrite_quadril: -.4 }),
        O('estala_frente', 'Estala na frente ao elevar/abaixar a perna; flexor do quadril dói', { tendinopatia_iliopsoas: 1.4, ressalto_quadril: .5 }),
        O('perdeu_rotacao', 'Perdeu movimento (sobretudo rotação interna) sem dor forte', { rigidez_capsular_quadril: 1.4, osteoartrite_quadril: .5 }),
        O('corredor_noturna', 'Corredor que aumentou o treino, dor profunda que acorda à noite', { fratura_estresse_colo_femur: 1.6 }, { alerta: 'Dor inguinal progressiva em corredor com aumento de carga e dor noturna: suspeita de fratura por estresse do colo femoral — suspender impacto e encaminhar para imagem.' }),
        NAO()]),
      P('ramo_atleta_virilha', 'No atleta com dor na virilha/púbis:', ['local:pubis', 'agravantes:chutar', 'outros:coxa_medial', 'inicio:fisgada'], [
        O('chute_adutor', 'Dói ao chutar/apertar as pernas; parte interna da coxa', { lesao_adutores: 1.2, dor_inguinal_adutor: 1 }),
        O('pubis_abdominal', 'No púbis, piora com abdominal/tossir, sem hérnia palpável', { dor_inguinal_adutor: 1.3 }),
        O('formiga_medial', 'Formigamento na face interna da coxa', { neuropatia_obturatoria: 1.6 }),
        NAO()]),
      P('ramo_lateral_quad', 'Na dor lateral do quadril:', ['local:lateral', 'agravantes:deitar_lado', 'outros:ressalto'], [
        O('deitar_lado', 'Dói ao deitar de lado, subir escada, ficar num pé só (mulher 40–60)', { gtps: 1.4 }),
        O('estala_lateral', 'Estala/pula por fora ao andar, sem dor forte', { ressalto_quadril: 1.5, gtps: -.2 }),
        O('formiga_coxa', 'Queimação/dormência na lateral da coxa, sem dor no movimento', { meralgia_parestetica: 1.6, gtps: -.4 }),
        O('desce_lombar', 'Vem da lombar e desce pela lateral', { dor_referida_lombar_quadril: 1.4, gtps: -.3 }),
        NAO()]),
      P('ramo_nadega', 'Na dor na nádega/atrás da coxa:', ['local:nadega', 'local:isquio'], [
        O('osso_sentar', 'No osso de sentar, piora sentado e correndo em subida', { tendinopatia_isquiotibiais_proximal: 1.4, lesao_isquiotibiais: .3 }),
        O('fisgada_corrida', 'Fisgada atrás da coxa ao correr/sprint', { lesao_isquiotibiais: 1.6 }),
        O('profunda_sentado_formiga', 'Profunda na nádega ao sentar, com formigamento na perna', { deep_gluteal: 1.3, hamstring_proximal_neural: .6 }),
        O('formiga_alongar', 'Formiga atrás da coxa ao alongar/sentar', { hamstring_proximal_neural: 1.4 }),
        O('lombar_reproduz', 'Mexer a lombar reproduz', { dor_referida_lombar_quadril: 1.4 }),
        NAO()]),
      P('ramo_coxa_frente', 'Na frente da coxa:', ['outros:coxa_frente'], [
        O('fraqueza_joelho_cede', 'Fraqueza para estender o joelho, joelho cede, dormência na frente da coxa', { neuropatia_femoral: 1.7 }, { alerta: 'Fraqueza do quadríceps com alteração sensitiva: lesão do nervo femoral/radicular alta — exame neurológico e avaliação médica.' }),
        O('pancada_coxa', 'Pancada (joelhada) na coxa, roxo e endurecido', { lesao_adutores: -.2 }),
        NAO()]),
      P('ramo_quadril_trauma', 'Após queda/cirurgia do quadril:', ['inicio:queda'], [
        O('operado', 'Foi operado (fratura/prótese)', { fratura_quadril_pos_operatorio: 1.6, osteoartrite_quadril: -1.5 }),
        O('nao_apoia', 'Não consegue apoiar / perna encurtada e rodada', { fratura_quadril_pos_operatorio: .2 }, { alerta: 'Queda com incapacidade de apoio ou membro encurtado/rodado: suspeita de fratura do fêmur proximal — avaliação médica urgente.' }),
        O('apoia_dor', 'Apoia com dor, contusão lateral', { gtps: .6 }),
        NAO()])
    ],
    tornozelo_pe: [
      P('ramo_entorse_tz', 'Na entorse:', ['inicio:entorse', 'inicio:repetidas', 'comportamento:falseio'], [
        O('inversao_lateral', 'Pé virou para dentro, dor e roxo na lateral', { entorse_lateral_tornozelo: 1.2 }),
        O('rotacao_externa_alta', 'Pé girou para fora; dói acima do tornozelo, entre tíbia e fíbula', { lesao_sindesmose: 1.5, entorse_lateral_tornozelo: -.3 }),
        O('falseia_repetido', 'Torce com frequência, sensação de falseio', { instabilidade_cronica_tornozelo: 1.4 }),
        O('estala_atras_maleolo', 'Estalo/tendão saindo atrás do maléolo lateral', { tendinopatia_fibulares: 1.3 }),
        O('nao_apoia_4_passos', 'Não conseguiu dar 4 passos / dor no osso (maléolo ou base do 5º metatarso)', {}, { alerta: 'Regra de Ottawa positiva: incapacidade de 4 passos ou dor óssea à palpação — radiografia antes de reabilitar.' }),
        NAO()]),
      P('ramo_posterior_tz', 'Atrás do tornozelo:', ['local:aquiles', 'local:panturrilha'], [
        O('tendao_manha', 'No tendão, 2–6 cm acima do calcanhar, rigidez matinal, piora ao correr', { tendinopatia_aquiles: 1.3 }),
        O('pedrada_nao_ponta', 'Sensação de pedrada, não fica na ponta do pé', { ruptura_aquiles: 1.8 }, { alerta: 'Suspeita de ruptura do Aquiles (teste de Thompson): encaminhar, não alongar nem carregar.' }),
        O('fundo_ponta_pe', 'Profunda atrás, piora na meia-ponta/chute com o pé esticado (bailarina, jogador)', { impacto_posterior_tornozelo: 1.6 }),
        O('fisgada_panturrilha', 'Fisgada na barriga da perna ao arrancar', { lesao_muscular_panturrilha: 1.6 }),
        O('operado_aquiles', 'Já foi operado do Aquiles', { ruptura_aquiles_pos_operatorio: 1.8 }),
        O('caminhar_para', 'Dor na panturrilha ao caminhar que passa ao parar', {}, { alerta: 'Claudicação: rastrear doença arterial periférica (pulsos, fatores de risco) — avaliação médica.' }),
        NAO()]),
      P('ramo_calcanhar', 'No calcanhar:', ['local:calcanhar', 'comportamento:primeiros_passos'], [
        O('plantar_manha', 'Embaixo, na parte de dentro, primeiros passos da manhã', { dor_plantar_calcanhar: 1.3 }),
        O('queima_formiga_plantar', 'Queimação/formigamento na sola, piora em pé', { tunel_tarsal_neural: 1.5, dor_plantar_calcanhar: -.3 }),
        O('crianca_esporte', 'Criança/adolescente que corre, dói ao apertar os lados do calcanhar', { dor_plantar_calcanhar: -.6 }, { alerta: 'Calcanhar doloroso em criança ativa (8–14 anos): apofisite do calcâneo (Sever) — controlar carga; excluir fratura se trauma.' }),
        NAO()]),
      P('ramo_medial_tz', 'Na parte interna do tornozelo/arco:', ['local:medial', 'comportamento:arco'], [
        O('arco_cai', 'Atrás do maléolo interno, o arco vem caindo, não sobe na ponta de um pé', { tendinopatia_tibial_posterior: 1.5, pe_planovalgo_funcional: .5 }),
        O('pe_plano_cansa', 'Pé plano flexível, cansa, sem dor focal', { pe_planovalgo_funcional: 1.4 }),
        O('formiga_sola', 'Formigamento na sola', { tunel_tarsal_neural: 1.4 }),
        NAO()]),
      P('ramo_antepe', 'No antepé:', ['local:antepe', 'local:entre_dedos', 'local:halux', 'local:quinto'], [
        O('pedra_sapato', 'Pedra no sapato, choque entre 3º e 4º dedos, alivia tirando o sapato', { neuroma_morton: 1.5 }),
        O('sob_cabeca_mt', 'Sob a cabeça dos metatarsos ao andar', { metatarsalgia_mecanica: 1.2 }),
        O('dedo_sobe_cruza', 'Dedo vai subindo/cruzando, dor sob a base dele', { instabilidade_placa_plantar_mtf: 1.6 }),
        O('osso_aumento_carga', 'Dor no osso que piora a cada corrida após aumentar treino', { fratura_estresse_metatarso: 1.6 }),
        O('sob_halux', 'Embaixo do dedão, ao impulsionar/ficar na ponta', { sesamoidite: 1.5 }),
        O('dedao_rigido', 'Dedão rígido, dói ao dobrar para cima', { hallux_rigidus_limitus: 1.4 }),
        O('quinto_lateral', 'Na lateral do 5º dedo (joanete do mindinho)', { bunionette_quinto_metatarso: 1.6 }),
        O('dedao_vermelho', 'Dedão vermelho, quente e inchado de repente', {}, { alerta: 'Hálux agudamente vermelho, quente e inchado: suspeita de gota/artrite aguda — avaliação médica.' }),
        NAO()]),
      P('ramo_dedos_pe', 'Deformidade dos dedos:', ['deformidade:garra', 'deformidade:cruzando', 'deformidade:joanete'], [
        O('martelo', 'Só a articulação do meio dobrada', { dedo_martelo_pe: 1.5 }),
        O('garra', 'Todas as articulações em garra (pensar em neuropatia/pé cavo)', { dedo_garra_pe: 1.5, pe_cavo_funcional: .3 }),
        O('joanete_dor', 'Joanete doloroso no sapato', { hallux_valgus: 1.2 }),
        NAO()]),
      P('ramo_frente_tz', 'Na frente do tornozelo/dorso do pé:', ['local:frente', 'comportamento:agachar', 'comportamento:dorso_formiga', 'comportamento:primeiro_espaco'], [
        O('agachar_bloqueia', 'Dói/bloqueia ao agachar com o joelho à frente (dorsiflexão)', { impacto_anterior_tornozelo: 1.2, limitacao_dorsiflexao_tornozelo_equinismo: .6 }),
        O('pouca_dorsiflexao', 'Pouca dobra do tornozelo sem dor (encurtamento)', { limitacao_dorsiflexao_tornozelo_equinismo: 1.4 }),
        O('formiga_dorso', 'Formiga o dorso do pé', { fibular_superficial: 1.4 }),
        O('formiga_1_espaco', 'Formiga entre dedão e 2º dedo', { fibular_profundo: 1.5 }),
        O('formiga_lateral_pe', 'Formiga a borda lateral do pé', { neuropatia_sural: 1.5 }),
        NAO()]),
      P('ramo_pe_neural', 'A dormência dos pés:', ['comportamento:queimacao'], [
        O('meia_bilateral', 'Nos dois pés, como "meia", diabético/etilista', { neuropatia_periferica: 1.6 }),
        O('um_pe_trajeto', 'Num pé, seguindo um trajeto', { tunel_tarsal_neural: .6, fibular_superficial: .4 }),
        NAO()]),
      P('ramo_pos_op_tz', 'A cirurgia foi:', ['inicio:pos_op'], [
        O('fratura_tornozelo', 'Fratura do tornozelo', { fratura_tornozelo_pos_operatorio: 1.7 }),
        O('aquiles', 'Aquiles', { ruptura_aquiles_pos_operatorio: 1.7 }),
        O('ligamento', 'Ligamento lateral', { instabilidade_cronica_tornozelo: .8 }),
        NAO()]),
      P('ramo_lateral_pe', 'Na lateral do pé/seio do tarso:', ['local:seio_tarso', 'local:fibulares', 'local:quinto', 'comportamento:borda_lateral'], [
        O('seio_tarso_instavel', 'Num buraquinho à frente do maléolo lateral, sensação de instabilidade em terreno irregular', { sindrome_seio_tarso: 1.5 }),
        O('fibulares_corrida', 'Atrás/abaixo do maléolo lateral ao correr em terreno irregular', { tendinopatia_fibulares: 1.3 }),
        O('arco_alto', 'Pé com arco alto, apoia na borda de fora', { pe_cavo_funcional: 1.4 }),
        O('base_5mt_torcao', 'Na base do 5º metatarso após torção', {}, { alerta: 'Dor na base do 5º metatarso após torção: radiografia (fratura de avulsão/Jones) antes de carga plena.' }),
        NAO()])
    ],
    cervical: [
      P('ramo_irradiada_cerv', 'O sintoma no braço:', ['irradiacao:braco', 'neuro:parestesia', 'comportamento:reproduz_braco'], [
        O('dermatomo_braco', 'Faixa até a mão, formigamento; inclinar/girar o pescoço para o lado reproduz', { radiculopatia_cervical: 1.4 }),
        O('referida_sem_formiga', 'Dor difusa até o ombro/braço, sem formigamento', { dor_cervical_padrao_irradiado: 1.3, radiculopatia_cervical: -.5 }),
        O('maos_desajeitadas', 'Mãos desajeitadas, deixa cair objetos, marcha instável', { mielopatia_cervical_suspeita: 1.8 }, { alerta: 'Perda de destreza/marcha: suspeita de mielopatia cervical — avaliação médica antes de manipulação/tração.' }),
        NAO()]),
      P('ramo_mecanica_cerv', 'Na dor cervical sem irradiação:', ['irradiacao:local', 'comportamento:fim_dia', 'comportamento:rigidez', 'comportamento:miofascial'], [
        O('postura_fim_dia', 'Piora no fim do dia/computador, melhora ao mexer', { dor_cervical_mecanica: 1.1 }),
        O('pontos_gatilho', 'Pontos dolorosos no trapézio que irradiam ao apertar; estresse', { dor_miofascial_cervical: 1.4 }),
        O('acordou_travado', 'Acordou travado, um lado, não gira', { lesao_muscular_cervical_aguda: 1.4 }),
        O('pos_chicote', 'Após acidente de carro (chicote), dor e tontura/medo de mexer', { dor_cervical_coordenacao_movimento: 1.4 }),
        NAO()]),
      P('ramo_cabeca_cerv', 'A dor que vai para a cabeça:', ['irradiacao:cabeca', 'comportamento:cefaleia_mov'], [
        O('unilateral_mov', 'De um lado, começa no pescoço, piora com movimento/postura', { cefaleia_cervicogenica: 1.5 }),
        O('choque_nuca', 'Choques na nuca/couro cabeludo de um lado', { cefaleia_cervicogenica: .3 }, { alerta: 'Dor em choque no território occipital: considerar neuralgia occipital (ver Cefaleia).' }),
        NAO()]),
      P('ramo_seguranca_cerv', 'Algum destes?', ['inicio:chicote', 'neuro:craniocervical', 'neuro:fraqueza', 'neuro:mielopatia'], [
        O('trauma_membros', 'Após trauma: formigamento/fraqueza em braços e pernas', {}, { alerta: 'Trauma cervical com sintomas em membros: imobilizar e encaminhar (regra canadense de alto risco).' }),
        O('5d', 'Tontura, visão dupla, dificuldade para falar/engolir, queda súbita', { instabilidade_craniocervical: .6 }, { alerta: 'Sinais vertebrobasilares/craniocervicais: não mobilizar a cervical — avaliação médica.' }),
        O('reumatoide_down', 'Artrite reumatoide, síndrome de Down ou trauma alto; sensação de "cabeça pesada"', { instabilidade_craniocervical: 1.4 }, { alerta: 'Fatores de instabilidade craniocervical: testar ligamentos com cautela e encaminhar se positivo.' }),
        O('nenhum', 'Nenhum', {}, { exclusiva: true })], 'multipla'),
      P('ramo_cirurgia_cerv', 'A cirurgia cervical:', ['inicio:cirurgia'], [
        O('artrodese_cerv', 'Artrodese/prótese discal', { pos_operatorio_cervical: 1.6 }),
        NAO()])
    ],
    coluna_toracica: [
      P('ramo_toracica_local', 'A dor torácica:', ['local:interescapular', 'local:faixa', 'comportamento:movimento'], [
        O('mecanica_postura', 'Piora com postura/rotação, alivia ao mudar de posição', { dor_toracica_musculoesqueletica: 1.2 }),
        O('faixa_formiga', 'Em faixa ao redor do tórax, queimação/formigamento', { radiculopatia_toracica: 1.2, neuralgia_intercostal: 1 }),
        O('vesiculas', 'Faixa com bolhas/vermelhidão na pele', { neuralgia_intercostal: .6 }, { alerta: 'Dor em faixa com vesículas: suspeita de herpes-zóster — avaliação médica.' }),
        O('ponto_costela_respira', 'Num ponto junto à coluna, ao respirar fundo/girar', { disfuncao_costovertebral: 1.4 }),
        NAO()]),
      P('ramo_costelas', 'Nas costelas/esterno:', ['local:costelas', 'local:esterno', 'comportamento:respiracao', 'inicio:tosse', 'inicio:pancada'], [
        O('juncao_esterno_aperta', 'Junto ao esterno, dói ao apertar', { costocondrite: 1.4 }),
        O('pancada_costela', 'Após pancada/queda, dor ao respirar e tossir', { lesao_costal_traumatica: 1.3, fratura_costela_reabilitacao: .6 }),
        O('fratura_conhecida', 'Fratura de costela já diagnosticada', { fratura_costela_reabilitacao: 1.6 }),
        O('tosse_fisgada', 'Fisgada entre as costelas após tosse/esforço', { lesao_intercostal: 1.4 }),
        O('esforco_falta_ar', 'Aperto no peito ao esforço, falta de ar, suor', { dor_visceral_toracica: 1.6 }, { alerta: 'Dor torácica aos esforços com dispneia/sudorese: excluir causa cardíaca — avaliação médica urgente.' }),
        NAO()]),
      P('ramo_fratura_tor', 'Na dor súbita na coluna torácica:', ['inicio:subita_osteoporose'], [
        O('osteoporose_confirmada', 'Osteoporose conhecida/fratura vertebral prévia', { fratura_toracica_compressao: 1.4 }),
        O('sem_trauma_idoso', 'Sem trauma, idoso, dor ao virar na cama', { fratura_compressao_toracica_diferencial: 1.4 }),
        O('cancer', 'Câncer prévio', {}, { alerta: 'Dor vertebral torácica + câncer prévio: excluir metástase — avaliação médica.' }),
        NAO()]),
      P('ramo_visceral_tor', 'A dor:', ['comportamento:visceral'], [
        O('alimentacao', 'Relaciona-se com refeições/azia/náusea', { dor_visceral_toracica: 1.4 }, { alerta: 'Dor torácica/dorsal relacionada a refeições: origem visceral — avaliação médica.' }),
        O('nao_muda_movimento', 'Não muda com movimento nem postura', { dor_visceral_toracica: 1, dor_toracica_musculoesqueletica: -.6 }),
        NAO()])
    ],
    atm: [
      P('ramo_atm_dor', 'A dor na face:', ['local:musculos', 'local:articulacao', 'comportamento:mastigar', 'comportamento:bruxismo'], [
        O('musculo_masseter', 'Nos músculos (masseter/têmpora), piora ao mastigar, aperta os dentes', { dtm_dolorosa_muscular: 1.3 }),
        O('na_articulacao', 'Na frente da orelha, ao abrir/mastigar', { dtm_artralgia: 1.3 }),
        O('pescoco_reproduz', 'Mexer o pescoço reproduz a dor facial', { dor_orofacial_referida_cervical: 1.5 }),
        O('dente_ouvido_frio', 'Dói o dente com frio/doce ou o ouvido entupido/secreção', { origem_dentaria_otologica: 1.6 }),
        O('choque_face', 'Choques fortes de segundos ao tocar o rosto/escovar', { neuralgia_trigeminal_diferencial: 1.8 }, { alerta: 'Dor em choque desencadeada por toque leve: suspeita de neuralgia do trigêmeo — avaliação médica.' }),
        NAO()]),
      P('ramo_atm_ruido', 'O estalo/abertura:', ['ruidos:estalo', 'ruidos:crepitacao', 'ruidos:parou', 'abertura:limitada', 'abertura:trava_aberta'], [
        O('estalo_abrir_fechar', 'Estala ao abrir e ao fechar, abre normalmente', { dtm_disco_com_reducao: 1.4 }),
        O('parou_estalar_travou', 'Estalava e parou; agora não abre bem', { dtm_disco_sem_reducao_limitacao: 1.6 }),
        O('areia_idoso', 'Ruído de areia, acima de 50 anos', { dtm_doenca_articular_degenerativa: 1.4 }),
        O('trava_aberta', 'Às vezes trava aberta e precisa manobrar', { dtm_subluxacao: 1.6 }),
        NAO()]),
      // Arterite temporal: só com critérios somados. Dor ao mastigar sozinha é DTM.
      P('ramo_atm_mastigar', 'A dor ao mastigar:', ['comportamento:mastigar', 'comportamento:cefaleia'], [
        O('desde_primeira', 'Dói desde as primeiras mordidas, ponto muscular/articular', { dtm_dolorosa_muscular: .6, dtm_artralgia: .4 }),
        O('apos_minutos_cansa', 'Aparece depois de mastigar um tempo e passa ao parar (claudicação da mandíbula)', {}),
        NAO()]),
      P('ramo_arterite', 'Acima dos 50 anos, junto com essa dor:', ['ramo_atm_mastigar:apos_minutos_cansa'], [
        O('cefaleia_nova', 'Dor de cabeça NOVA (nunca teve assim)', {}),
        O('visao', 'Alteração visual (embaçado, visão dupla, perda transitória)', {}),
        O('couro_cabeludo', 'Couro cabeludo/têmpora sensível ao pentear', {}),
        O('sistemico', 'Febre, cansaço ou perda de peso', {}),
        O('cinturas', 'Dor e rigidez nos dois ombros/quadris pela manhã', {}),
        O('nenhum', 'Nenhum', {}, { exclusiva: true })], 'multipla')
    ],
    cefaleia: [
      P('ramo_cefaleia_padrao', 'A dor de cabeça:', ['carater:aperto', 'carater:latejante', 'associados:nausea', 'associados:aura'], [
        O('faixa_bilateral', 'Em faixa/aperto dos dois lados, leve-moderada, não piora com atividade', { fenotipo_tensional_triagem: 1.3 }),
        O('latejante_unilateral', 'Latejante, um lado, náusea, piora com luz/barulho/atividade', { fenotipo_migranoso_triagem: 1.4 }),
        O('pescoco_um_lado', 'Um lado fixo, começa no pescoço, piora com postura', { cefaleia_cervicogenica_triagem: 1.4 }),
        O('face_seio', 'Na face/testa, com nariz entupido/secreção', { cefaleia_rinossinusal_secundaria: 1.5 }),
        O('mandibula', 'Junto com dor na mandíbula/apertar os dentes', { cefaleia_atribuida_dtm_triagem: 1.4 }),
        NAO()]),
      P('ramo_cefaleia_medicacao', 'Remédio para dor de cabeça:', ['medicacao:frequente'], [
        O('15_dias', 'Usa 10–15 ou mais dias por mês há mais de 3 meses', { cefaleia_uso_excessivo_medicacao: 1.8 }),
        O('menos', 'Menos que isso', { cefaleia_uso_excessivo_medicacao: -.5 }),
        NAO()]),
      P('ramo_cefaleia_seguranca', 'Algum destes?', ['carater:latejante', 'carater:aperto', 'carater:nuca', 'carater:choque', 'associados:nenhum', 'associados:nausea'], [
        O('subita_pior', 'Começou de repente, a pior da vida, atingiu o máximo em segundos', {}),
        O('deficit', 'Fraqueza, fala enrolada, confusão ou alteração visual nova', {}),
        O('febre_rigidez', 'Febre com rigidez na nuca', {}),
        O('nova_50', 'Dor de cabeça nova após os 50 anos', {}),
        O('piora_progressiva', 'Piora progressiva há semanas, pior ao acordar/ao fazer força', {}),
        O('nenhum', 'Nenhum', {}, { exclusiva: true })], 'multipla')
    ]
  };


  // Opções novas em perguntas existentes (base ou ramo), inseridas antes da opção exclusiva — condições da 3ª rodada.
  const OPCOES_EXTRAS = {
    cefaleia: { ramo_cefaleia_padrao: [O('analgesico_frequente', 'Toma analgésico 10 ou mais dias por mês e a dor ficou mais frequente', { cefaleia_uso_excessivo_medicacao: 2, fenotipo_tensional_triagem: -.4, fenotipo_migranoso_triagem: -.4 })] },
    atm: { ramo_atm_dor: [O('cefaleia_temporal', 'Dor de cabeça nas têmporas que piora ao mastigar ou apertar os dentes', { cefaleia_atribuida_dtm: 2, dtm_dolorosa_muscular: .2 })] },
    joelho: {
      ramo_entorse: [O('fisgada_coxa', 'Fisgada na frente da coxa ao chutar ou arrancar (não no joelho em si)', { lesao_muscular_quadriceps: 2, lesao_lca: -.8, lesao_colateral: -.6 })],
      ramo_pos_op: [O('fratura_patela', 'Fratura da patela', { fratura_patela_pos_operatorio: 1.8 })],
      ramo_anterior: [O('polo_inferior_crianca', 'Polo inferior da patela, criança 9–14 anos que salta', { sinding_larsen_johansson: 1.6, tendinopatia_patelar: -.3 }),
        O('bolsa_frente', 'Bolsa mole na frente da patela, ajoelha muito', { bursite_prepatelar: 1.6 })],
      ramo_mecanico: [O('adolescente_corpo_livre', 'Adolescente com dor difusa e travamento/corpo livre', { osteocondrite_dissecante_joelho: 1.5 })]
    },
    lombar: {
      ramo_mecanico_lombar: [O('extensao_unilateral_idoso', 'Dor de um lado ao inclinar para trás e girar, acima de 40 anos, sem irradiar', { sindrome_facetaria_lombar: 1.6, lombalgia_inespecifica: -.6 }),
        O('sentar_flexao_central', 'Dor central que piora sentado e ao inclinar para a frente', { dor_discogenica_lombar: 1.6, lombalgia_inespecifica: -.6 }),
        O('esforco_agudo', 'Começou de repente num esforço (abaixar/levantar peso)', { lesao_muscular_lombar_aguda: 1.6, lombalgia_inespecifica: -.6 })],
      ramo_pelve: [O('gestante_pelve', 'Gestante/pós-parto: dor na pelve/púbis ao virar na cama, subir escada', { dor_cintura_pelvica_gestacional: 2, dor_sacroiliaca_provocacao: -.3, lombalgia_inespecifica: -.6 })]
    },
    coluna_toracica: {
      ramo_toracica_local: [O('desvio_assimetria', 'Desvio/assimetria da coluna (escoliose)', { escoliose_idiopatica: 1.8, dor_toracica_musculoesqueletica: -.6 }),
        O('curvado_cifose', 'Postura curvada/cifose, cansaço no meio das costas', { hipercifose_postural_scheuermann: 1.8, dor_toracica_musculoesqueletica: -.6 })]
    },
    cervical: {
      ramo_mecanica_cerv: [O('chicote_carro', 'Acidente de carro (batida por trás / chicote)', { whiplash_wad: 1.9, dor_cervical_coordenacao_movimento: .4, dor_cervical_mecanica: -.6 }),
        O('tontura_girar', 'Tontura/desequilíbrio ao girar o pescoço, junto com dor cervical', { tontura_cervicogenica: 1.9, dor_cervical_mecanica: -.6 })]
    },
    ombro: {
      inicio: [O('cirurgia', 'Após cirurgia / fratura no ombro', { fratura_proximal_umero_pos_operatorio: .6, pos_operatorio_reparo_manguito: .6, pos_operatorio_artroplastia_ombro: .6, dor_acromioclavicular: -.6 })],
      ramo_trauma_ombro: [O('reparo_manguito', 'Operou o manguito (reparo/sutura)', { pos_operatorio_reparo_manguito: 2, dor_acromioclavicular: -.6, fratura_proximal_umero_pos_operatorio: -.6 }),
        O('protese_ombro', 'Prótese de ombro', { pos_operatorio_artroplastia_ombro: 2, dor_acromioclavicular: -.6, fratura_proximal_umero_pos_operatorio: -.6 }),
        O('clavicula', 'Fratura da clavícula', { fratura_clavicula: 1.8, fratura_proximal_umero_pos_operatorio: -.6 })]
    },
    punho_mao: {
      ramo_radial: [],
      ramo_ulnar: [O('guyon_palma', 'Formiga anelar/mínimo com apoio na palma (ciclista), dorso da mão normal', { punho_ulnar_guyon: 1.6 })],
      ramo_dedos: [],
      ramo_pos_imob: [O('tabaqueira', 'Dor na tabaqueira após queda com a mão espalmada', { punho_escafoide: 1.8 }, { alerta: 'Dor na tabaqueira após queda: suspeita de fratura do escafoide — imobilizar e encaminhar para imagem.' })]
    },
    quadril: {
      local: [O('coxa_frente', 'Frente da coxa', { neuropatia_femoral: .4, contusao_muscular_coxa: .4, gtps: -.6 })],
      inicio: [O('cirurgia', 'Após cirurgia / fratura no quadril', { fratura_quadril_pos_operatorio: .6, pos_operatorio_artroplastia_quadril: .6, gtps: -.6, osteoartrite_quadril: -.4 })],
      ramo_quadril_trauma: [O('protese_quadril', 'Prótese de quadril', { pos_operatorio_artroplastia_quadril: 2, osteoartrite_quadril: -2, gtps: -.6, fratura_quadril_pos_operatorio: -.6 })],
      ramo_virilha: [O('apos_imobilizacao', 'Ficou rígido após imobilização, cirurgia ou período acamado, sem desgaste conhecido', { rigidez_capsular_quadril: 2, osteoartrite_quadril: -.8 }),
        O('gestante_pelve_q', 'Gestante/pós-parto: dor na pelve/púbis ao virar na cama, subir escada', { dor_cintura_pelvica_gestacional: 1.8 }),
        O('fatores_necrose', 'Dor profunda em repouso/noite com corticoide, álcool ou anemia falciforme', { osteonecrose_cabeca_femoral: 1.6 }, { alerta: 'Dor inguinal com fatores de risco para osteonecrose: encaminhar para ressonância.' }),
        O('crianca_mancando', 'Criança/adolescente mancando (dor na virilha, coxa ou joelho)', { epifisiolise_perthes_alerta: 1.8 }, { alerta: 'Criança/adolescente mancando: examinar o quadril (epifisiólise/Perthes) e encaminhar para imagem antes de carga.' })],
      ramo_coxa_frente: [O('joelhada', 'Joelhada/pancada (paulistinha), roxo e endurecido', { contusao_muscular_coxa: 1.8 })]
    },
    tornozelo_pe: {
      ramo_calcanhar: [O('sever', 'Criança 8–14 anos, dói ao apertar os lados do calcanhar', { apofisite_calcaneo_sever: 1.8, dor_plantar_calcanhar: -.6 })],
      ramo_posterior_tz: [O('caroco_sapato', 'Caroço atrás do calcanhar onde o sapato aperta', { haglund_bursite_retrocalcanea: 1.7, tendinopatia_aquiles: .2 })],
      ramo_lateral_pe: [O('base_5mt', 'Dor no osso da base do 5º metatarso após torção', { fratura_quinto_metatarso: 1.8 }, { alerta: 'Dor na base do 5º metatarso após torção: radiografia antes de carga plena.' })]
    }
  };
  // Ramos novos para as condições da 3ª rodada
  const RAMOS_EXTRAS = {
    tornozelo_pe: [
      P('ramo_canela', 'Na dor na canela/perna ao correr:', ['local:panturrilha', 'inicio:treino', 'comportamento:osso_focal'], [
        O('borda_difusa', 'Difusa na borda interna da tíbia (mais de 5 cm), melhora ao aquecer', { sindrome_estresse_tibial_medial: 1.6 }),
        O('ponto_osso_noturna', 'Num ponto do osso, piora a cada treino e dói à noite', { fratura_estresse_metatarso: .3 }, { alerta: 'Dor óssea focal/noturna na tíbia: suspeita de fratura por estresse — suspender impacto e encaminhar.' }),
        O('pressao_some_parar', 'Pressão/queimação num tempo previsível de corrida, some minutos após parar', { sindrome_compartimental_esforco: 1.7 }),
        O('idoso_caminhar', 'Acima de 50 anos, dói ao caminhar e passa ao parar em pé', {}, { alerta: 'Claudicação: rastrear doença arterial periférica — avaliação médica.' }),
        NAO()])
    ]
  };

  // Ramos que passam a abrir também por outras respostas
  const REQUER_EXTRAS = { ombro: { ramo_trauma_ombro: ['inicio:cirurgia'] }, quadril: { ramo_quadril_trauma: ['inicio:cirurgia'], ramo_coxa_frente: ['local:coxa_frente'] } };
  // Ajuste de pesos (valor final do efeito): a resposta decisiva precisa superar o rótulo genérico e enfraquecer o concorrente direto.
  const EFEITOS_EXTRAS = {
    ombro: { ramo_trauma_ombro: { fratura: { fratura_proximal_umero_pos_operatorio: 2, dor_acromioclavicular: -.6 } } },
    quadril: {
      ramo_quadril_trauma: { operado: { fratura_quadril_pos_operatorio: 2, gtps: -.6 } },
      ramo_coxa_frente: { pancada_coxa: { contusao_muscular_coxa: 1, lesao_adutores: -.2 }, fraqueza_joelho_cede: { neuropatia_femoral: 2 }, joelhada: { contusao_muscular_coxa: 2 } },
      ramo_virilha: { crianca_mancando: { epifisiolise_perthes_alerta: 2.2, fai_sindrome: -.6, osteoartrite_quadril: -1 } }
    },
    cervical: {
      ramo_irradiada_cerv: { referida_sem_formiga: { dor_cervical_padrao_irradiado: 1.9, radiculopatia_cervical: -.8 } },
      ramo_mecanica_cerv: { chicote_carro: { whiplash_wad: 2.2, dor_cervical_mecanica: -.8, dor_miofascial_cervical: -.3 } }
    },
    joelho: {
      ramo_anterior: { bolsa_frente: { bursite_prepatelar: 2, dor_patelofemoral: -.6, tendinopatia_patelar: -.4 }, polo_inferior_crianca: { sinding_larsen_johansson: 2.4, tendinopatia_patelar: -.4, dor_patelofemoral: -.8 } },
      ramo_mecanico: { adolescente_corpo_livre: { osteocondrite_dissecante_joelho: 2, meniscal_traumatica: -.5 } }
    },
    punho_mao: { ramo_ulnar: { guyon_palma: { punho_ulnar_guyon: 2, tfcc: -.6 }, formiga_4_5_ciclista: { punho_ulnar_guyon: .8 } } },
    lombar: { ramo_mecanico_lombar: { jovem_extensao_esporte: { espondilolise_espondilolistese: 1.9, lombalgia_inespecifica: -.5 } } }
  };

  function instalar(Q) {
    if (!Q || typeof Q !== 'object') return 0;
    let n = 0;
    Object.entries(RAMOS).forEach(([regiaoId, lista]) => {
      const alvo = Q[regiaoId];
      if (!Array.isArray(alvo)) return;
      lista.forEach((p) => { if (!alvo.some((x) => x && x.id === p.id)) { alvo.push(JSON.parse(JSON.stringify(p))); n++; } });
    });
    Object.entries(RAMOS_EXTRAS).forEach(([regiaoId, lista]) => {
      const alvo = Q[regiaoId]; if (!Array.isArray(alvo)) return;
      lista.forEach((p) => { if (!alvo.some((x) => x && x.id === p.id)) { alvo.push(JSON.parse(JSON.stringify(p))); n++; } });
    });
    // (EFEITOS_EXTRAS é aplicado no fim, depois das opções extras)
    Object.entries(REQUER_EXTRAS).forEach(([regiaoId, mapa]) => Object.entries(mapa).forEach(([pid, req]) => {
      const q = (Q[regiaoId] || []).find((x) => x && x.id === pid); if (!q) return;
      req.forEach((k) => { if (!(q.requer || []).includes(k)) { q.requer = (q.requer || []).concat([k]); n++; } });
    }));
    Object.entries(OPCOES_EXTRAS).forEach(([regiaoId, mapa]) => {
      const alvo = Q[regiaoId]; if (!Array.isArray(alvo)) return;
      Object.entries(mapa).forEach(([pid, ops]) => {
        const q = alvo.find((x) => x && x.id === pid); if (!q) return;
        ops.forEach((o) => { if (q.opcoes.some((x) => x.id === o.id)) return; const i = q.opcoes.findIndex((x) => x.exclusiva); q.opcoes.splice(i < 0 ? q.opcoes.length : i, 0, JSON.parse(JSON.stringify(o))); n++; });
      });
    });
    Object.entries(EFEITOS_EXTRAS).forEach(([regiaoId, mapa]) => Object.entries(mapa).forEach(([pid, ops]) => {
      const q = (Q[regiaoId] || []).find((x) => x && x.id === pid); if (!q) return;
      Object.entries(ops).forEach(([oid, ef]) => { const o = q.opcoes.find((x) => x.id === oid); if (!o) return; o.efeitos = Object.assign({}, o.efeitos || {}, ef); n++; });
    }));
    return n;
  }
  root.KineSysPerguntasTeia = Object.freeze({ versao: '1.0.0', ramos: RAMOS, instalar });
  if (root.KineSysPerguntasCheck) instalar(root.KineSysPerguntasCheck);
})(typeof window !== 'undefined' ? window : globalThis);
