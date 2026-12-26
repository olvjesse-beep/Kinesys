/* KineSys — curadoria da entrevista clínica (26/12/2026)
   Camada única aplicada sobre perguntas_check, perguntas_teia e perguntas_redacao:
   TEXTOS  título da pergunta e rótulo da opção, em linguagem de prontuário. Um achado por opção.
           [rótulo, redação] quando o sentido do rótulo mudou; idade e sexo vêm do cadastro, nunca da opção.
   NOVAS   opções que levam a condições sem caminho próprio: [id, rótulo, redação, efeitos, extra].
   PERFIL  opções que só existem para parte das pessoas (idade/sexo do cadastro; sem o dado, a opção aparece).
   FORA    opções repetidas (a equivalente fica). Os ids mantidos não mudam: avaliações salvas continuam legíveis. */
(function (root) {
  'use strict';
  const NENHUMA = 'Nenhuma destas';
  // Local, distribuição e início sempre têm resposta; o apoio após trauma é sim ou não.
  const SEM_SAIDA = ['local', 'irradiacao', 'inicio', 'apoio'];
  const TEXTOS = {
    joelho: {
      local: ['Local da dor', { anterior: 'Anterior, peripatelar', infrapatelar: 'Infrapatelar, no tendão', medial: 'Interlinha medial', lateral_interlinha: 'Interlinha lateral', lateral: 'Lateral, no trato iliotibial', posterior: 'Posterior, fossa poplítea', difusa: 'Difusa', anserina: 'Medial, na pata de ganso' }],
      inicio: ['Início', { entorse: 'Entorse', pancada: 'Trauma direto', luxacao_patela: 'Luxação da patela', carga: 'Aumento de treino ou carga', gradual: 'Gradual, sem trauma', pos_cirurgia: 'Após cirurgia', painel: 'Impacto na tíbia com o joelho fletido' }],
      mecanicos: ['Sintomas mecânicos', { agarramento: 'Agarramento', bloqueio: 'Bloqueio da extensão', falseio: 'Falseio', crepitacao: 'Crepitação', nenhum: 'Ausentes' }],
      derrame: ['Edema', { imediato: 'Nas primeiras horas após o trauma', tardio: 'No dia seguinte ou após esforço', nao: 'Ausente' }],
      agravantes: ['Fatores de piora', { escadas: 'Escadas', sentado: 'Sentado por muito tempo', salto: 'Salto e aterrissagem', agachar_girar: 'Agachamento profundo ou giro', corrida: 'Corrida', caminhar: 'Caminhada longa ou levantar da cadeira', hiperextensao: 'Extensão completa', ajoelhar: 'Ajoelhar' }],
      rigidez: ['Rigidez matinal ou após repouso', { curta: 'Até 30 minutos', longa: 'Mais de 30 minutos', nao: 'Ausente' }],
      achados: ['Outros achados', { bola_posterior: 'Volume na fossa poplítea', plica: 'Estalido medial à patela', crescimento: ['Proeminência dolorosa na tuberosidade da tíbia', 'proeminência dolorosa na tuberosidade da tíbia'], nenhum: 'Nenhum' }],
      neuro: ['Parestesia ou fraqueza na perna', { medial_perna: 'Face medial da perna', pe_caido: 'Dorso do pé ou pé caído', nenhum: 'Ausente' }],
      ramo_entorse: ['Mecanismo do trauma', { pe_fixo_giro: 'Rotação com o pé fixo, sem contato', valgo_contato: 'Valgo por contato', hiperext: 'Hiperextensão', patela_saiu: 'Patela luxou e reduziu', fisgada_coxa: 'Fisgada anterior na coxa ao chutar ou arrancar' }],
      ramo_apoio_extensao: ['Extensão ativa do joelho', { nao_estende: 'Não consegue', estende_dor: 'Consegue com dor', estende_normal: 'Preservada' }],
      ramo_medial_cronico: ['Ponto de maior dor na face medial', { interlinha: 'Interlinha articular', abaixo_interlinha: '3 a 5 cm abaixo da interlinha', acima_patela_medial: 'Borda medial da patela', ligamento: 'Trajeto do colateral, ao estresse em valgo' }],
      ramo_mecanico: ['Característica do bloqueio', { trava_estendido: 'Só estende após manobra', agarra_girar: 'Agarra ao girar ou agachar', estalo_patela: 'Estalido anterior, sem bloqueio', rigido_pos_op: 'Rigidez após cirurgia ou imobilização', adolescente_corpo_livre: ['Bloqueio intermitente com dor difusa', 'Há bloqueio intermitente, com dor difusa.'] }],
      ramo_anterior: ['Dor anterior: o que mais reproduz', { carga_tendao: 'Salto, com dor no tendão patelar', agachar_sentado: 'Agachar, descer escadas, ficar sentado', hiperext_gordura: 'Hiperextensão', tuberosidade: ['Impacto, com dor na tuberosidade da tíbia', 'A dor situa-se na tuberosidade da tíbia e piora com impacto.'], ajoelhar_frente: 'Ajoelhar, com edema suprapatelar', polo_inferior_crianca: ['Salto, com dor no polo inferior da patela', 'A dor concentra-se no polo inferior da patela e piora com saltos.'], bolsa_frente: 'Ajoelhar, com edema mole pré-patelar' }],
      ramo_lateral: ['Dor lateral: quando aparece', { trato_corrida: 'Após certa distância de corrida ou em descidas', interlinha_giro: 'Ao girar ou agachar, na interlinha', formiga_pe: 'Com parestesia ou fraqueza do pé' }],
      ramo_degenerativo: ['Evolução da dor', { anos_progressivo: ['Anos, com piora progressiva e crepitação', 'O quadro evolui há anos, com piora progressiva e crepitação.'], meses_sem_crepitar: 'Meses, ligada ao esporte, sem crepitação', inflamatorio: 'Rigidez prolongada, calor e outras articulações' }],
      ramo_posterior: ['Achado posterior', { bola_dobrar: 'Volume que incomoda na flexão', painel_gaveta: 'Dor após impacto na tíbia', panturrilha_quente: 'Panturrilha edemaciada, quente ou dolorosa' }],
      ramo_neural_joelho: ['Trajeto da parestesia', { face_medial: 'Face medial da perna até o tornozelo', dorso_pe: 'Lateral da perna e dorso do pé', desce_lombar: 'Desde a lombar ou o glúteo' }],
      ramo_pos_op: ['Procedimento ou lesão tratada', { fratura_planalto: 'Fratura do planalto tibial', lca_reconstr: 'Reconstrução do LCA', protese: 'Artroplastia', menisco_op: 'Sutura ou meniscectomia', fratura_patela: 'Fratura da patela' }]
    },
    lombar: {
      irradiacao: ['Distribuição da dor', { local: 'Lombar ou glútea', coxa: 'Até a coxa', abaixo_joelho: 'Abaixo do joelho', duas_pernas: 'Nas duas pernas ao caminhar' }],
      neuro: ['Sintomas no membro inferior', { parestesia: 'Parestesia', fraqueza: 'Fraqueza', choque: 'Choque ou queimação', nenhum: 'Ausentes' }],
      comportamento: ['Fatores de piora e alívio', { flexao: 'Piora sentado ou em flexão', claudicacao: 'Piora em pé ou andando, alivia sentado', extensao: 'Piora em extensão', sacroiliaca: 'Piora ao virar na cama ou subir escada', mecanica: 'Piora parado, melhora em movimento', coccix: 'Dor no cóccix ao sentar ou levantar' }],
      inicio: ['Início', { esforco: 'Esforço ou levantamento de peso', gradual: 'Gradual', queda: ['Queda', 'após queda'], cirurgia: 'Após cirurgia lombar', gestacao: 'Gestação ou pós-parto' }],
      episodios: ['Episódios anteriores', { primeiro: 'Primeiro episódio', recorrente: 'Crises recorrentes' }],
      ramo_irradiada: ['Característica da dor irradiada', { dermatomo: 'Trajeto definido até o pé, piora com tosse ou espirro', difusa_coxa: 'Difusa, sem parestesia', caminhar_sentar_alivia: 'Surge ao caminhar e cessa ao sentar' }],
      ramo_mecanico_lombar: ['O que mais reproduz a dor', { trava_transicao: 'Retorno da flexão, com sensação de falha', jovem_extensao_esporte: ['Esporte com hiperextensão repetida', 'Pratica esporte com hiperextensão repetida da coluna, que reproduz a dor.'], inflamatoria: ['Repouso: rigidez matinal acima de 30 minutos, melhora com exercício', 'A dor piora no repouso, com rigidez matinal superior a 30 minutos, e melhora com exercício.'], extensao_unilateral_idoso: ['Extensão com rotação, dor unilateral', 'A dor é unilateral e reproduzida na extensão com rotação, sem irradiação.'], sentar_flexao_central: 'Flexão e postura sentada, dor central', esforco_agudo: ['Contração ou alongamento, com espasmo após o esforço', 'Após o esforço, há espasmo e dor à contração e ao alongamento da musculatura lombar.'] }],
      ramo_pelve: ['Dor pélvica ou sacral', { unilateral_virar: 'Unilateral, ao virar na cama ou no apoio unipodal', coccix_sentar: 'No cóccix, ao sentar e levantar', irradia_baixo_joelho: 'Glútea, com irradiação abaixo do joelho', gestante_pelve: 'Púbica ou sacral na gestação ou no pós-parto' }],
      ramo_seguranca_lombar: ['Sinais de alerta', { osteoporose: ['Osteoporose ou uso de corticoide', 'osteoporose ou uso de corticoide'], sela_urina: 'Anestesia em sela ou alteração esfincteriana', fraqueza_progressiva: 'Fraqueza progressiva', cancer_febre: 'Câncer prévio, febre ou perda de peso', nenhum: 'Nenhum' }],
      ramo_cirurgia_lombar: ['Procedimento realizado', { artrodese: 'Artrodese', discectomia: 'Discectomia' }]
    },
    ombro: {
      local: ['Local da dor', { lateral: 'Lateral, no deltoide', topo: 'Superior, na acromioclavicular', anterior: 'Anterior', profunda: 'Profunda ou difusa', posterior: 'Posterior ou escapular', pescoco: 'Desce do pescoço' }],
      inicio: ['Início', { gradual: 'Gradual, sem trauma', carga: 'Aumento de carga ou trabalho acima da cabeça', queda: 'Queda ou trauma', luxacao: 'Luxação', estalo_esforco: 'Estalo durante esforço', cirurgia: 'Após cirurgia ou fratura' }],
      mobilidade: ['Mobilidade', { rigido: 'Limitação ativa e passiva', ativo: 'Limitação ativa, passiva preservada', completo: 'Amplitude completa' }],
      forca: ['Força na elevação e na rotação', { fraqueza: 'Fraqueza importante', preservada: 'Preservada ou limitada pela dor' }],
      sintomas: ['Sintomas associados', { noturna: 'Dor noturna ou ao deitar sobre o ombro', arco: 'Arco doloroso', instabilidade: 'Apreensão ou instabilidade', clique: 'Clique profundo', crepitacao: 'Crepitação', irradia: 'Dor ou parestesia abaixo do cotovelo', polimialgia: 'Rigidez matinal nos dois ombros e quadris', calcarea: 'Crise súbita e intensa, sem trauma', alada: 'Escápula alada', ombro_caido: 'Ombro caído', borda_medial: 'Dor na borda medial da escápula' }],
      ramo_elevacao: ['Dor na elevação do braço', { arco_meio: 'Entre 60 e 120°', final_topo: 'No final do arco, superior', frente_biceps: 'Anterior, piora ao carregar peso', nao_levanta: 'Não eleva ativamente, passiva preservada', travado_todos: 'Limitada em todas as direções' }],
      ramo_rigidez_ombro: ['Origem da rigidez', { meia_idade_noturna: ['Progressiva, com dor noturna e perda da rotação externa', 'A rigidez é progressiva, com dor noturna intensa e perda da rotação externa.'], idoso_crepita: ['Anos de evolução, com crepitação', 'A rigidez evolui há anos, com crepitação e dor profunda ao movimento.'], pos_fratura: 'Após fratura ou cirurgia', dois_ombros_quadril: ['Bilateral, com quadris e rigidez matinal prolongada', 'A rigidez matinal prolongada atinge os dois ombros e os quadris.'] }],
      ramo_trauma_ombro: ['Trauma ou cirurgia', { saiu_lugar: 'Luxação ou subluxação', queda_topo: 'Impacto superior, com degrau acromioclavicular', perdeu_forca: ['Perda da elevação ativa após o trauma', 'Após o trauma, não consegue elevar o braço ativamente.'], estalo_peito: 'Estalo peitoral ou axilar com hematoma', fratura: ['Fratura do úmero', 'Houve fratura do úmero proximal.'], reparo_manguito: 'Reparo do manguito rotador', protese_ombro: 'Artroplastia', clavicula: 'Fratura da clavícula' }],
      ramo_profunda: ['Dor profunda ou clique', { arremesso: 'Arremesso ou abdução com rotação externa', apreensao: 'Apreensão em posições de risco', crepita_escapula: 'Crepitação escapulotorácica' }],
      ramo_escapula: ['Achado escapular', { alada_parede: 'Alada ao empurrar a parede', ombro_cai_cirurgia: 'Ombro caído após cirurgia cervical', borda_queimacao: 'Queimação na borda medial', atrofia_posterior: 'Atrofia posterior e fraqueza da rotação externa', movimento_alterado: 'Assimetria de movimento, sem fraqueza' }],
      ramo_neural_ombro: ['O que reproduz o sintoma no braço', { pescoco_reproduz: 'Movimento cervical', braco_acima_formiga: 'Braços elevados', dor_subita_fraqueza: 'Início com dor intensa, seguida de fraqueza' }],
      ramo_calcarea: ['Padrão da dor noturna ou intensa', { subita_intensa: 'Crise súbita, sem trauma', noturna_deitar: 'Ao deitar sobre o ombro', noturna_repouso: 'Em qualquer posição, com febre ou perda de peso' }]
    },
    cotovelo: {
      local: ['Local da dor', { lateral: 'Epicôndilo lateral', medial: 'Epicôndilo medial', anterior: 'Anterior, na prega', olecrano: 'Olécrano', antebraco: 'Antebraço proximal, dorsal', triceps: 'Inserção do tríceps' }],
      inicio: ['Início', { gradual: 'Gradual ou uso repetitivo', estalo: 'Estalo ao levantar peso', queda: 'Queda ou trauma', imobilizacao: 'Após imobilização ou cirurgia' }],
      agravantes: ['Fatores de piora', { preensao: 'Preensão ou extensão do punho', flexao_punho: 'Flexão do punho ou pronação', arremesso: 'Arremesso', apoiar: 'Apoio do cotovelo', dobrado: 'Flexão mantida', extensao_carga: 'Extensão com carga' }],
      neuro: ['Parestesia ou fraqueza', { ulnar: 'Anelar e mínimo', mediano: 'Polegar, indicador e médio', fraqueza: 'Fraqueza da mão', nenhum: 'Ausente' }],
      sinais: ['Sinais associados', { bolsa: 'Edema no olécrano', extensao: 'Perda de extensão', hematoma: 'Hematoma anterior ou alteração do bíceps' }],
      ramo_lateral_cot: ['Ponto de dor lateral', { epicondilo: 'Epicôndilo, à preensão', abaixo_epicondilo: '3 a 5 cm distal, à supinação resistida' }],
      ramo_medial_cot: ['O que reproduz a dor medial', { epitroclea: 'Preensão ou flexão do punho', arremesso_valgo: 'Fase de armação do arremesso', formiga_mindinho: 'Flexão mantida, com parestesia no 4º e 5º dedos' }],
      ramo_antebraco_neuro: ['O que reproduz a parestesia', { mediano_antebraco: 'Pronação repetida, sem piora noturna', noturno_punho: 'Período noturno, alivia ao sacudir a mão' }],
      ramo_trauma_cot: ['Lesão ou limitação após o trauma', { fratura_op: 'Fratura tratada', nao_estica: 'Limitação de amplitude persistente', estalo_biceps: 'Estalo anterior com hematoma' }],
      ramo_posterior_cot: ['Achado posterior', { bolsa_apoio: 'Edema mole, piora ao apoiar', bolsa_quente: 'Edema quente, vermelho ou com febre', triceps_carga: 'Dor à extensão resistida' }]
    },
    cervical: {
      irradiacao: ['Distribuição da dor', { local: 'Cervical ou nuca', escapula: 'Até escápula ou ombro', braco: 'Abaixo do cotovelo', cabeca: 'Para a cabeça, unilateral' }],
      neuro: ['Sintomas neurológicos', { parestesia: 'Parestesia nos dedos', fraqueza: 'Fraqueza no braço', mielopatia: 'Perda de destreza ou desequilíbrio', craniocervical: 'Tontura, diplopia ou disfagia', nenhum: 'Ausentes' }],
      inicio: ['Início', { acordou: 'Ao acordar ou movimento brusco', chicote: 'Acidente ou trauma em chicote', gradual: 'Gradual', cirurgia: 'Após cirurgia cervical' }],
      comportamento: ['Comportamento da dor', { fim_dia: 'Piora no fim do dia ou ao computador', reproduz_braco: 'Movimento cervical reproduz sintoma no braço', cefaleia_mov: 'Cefaleia muda com o movimento cervical', rigidez: 'Rigidez à rotação', miofascial: 'Pontos dolorosos que irradiam à compressão' }],
      ramo_irradiada_cerv: ['Característica do sintoma no braço', { dermatomo_braco: 'Trajeto até a mão, com parestesia', referida_sem_formiga: 'Difusa, sem parestesia', maos_desajeitadas: 'Perda de destreza ou marcha instável' }],
      ramo_mecanica_cerv: ['O que mais caracteriza a dor cervical', { postura_fim_dia: 'Postura mantida, melhora com movimento', pontos_gatilho: ['Pontos dolorosos no trapézio', 'Há pontos dolorosos no trapézio que irradiam à compressão.'], acordou_travado: 'Bloqueio unilateral ao acordar', chicote_carro: 'Início após trauma em chicote', tontura_girar: 'Tontura à rotação cervical' }],
      ramo_cabeca_cerv: ['Característica da cefaleia', { unilateral_mov: 'Unilateral, muda com movimento ou postura', choque_nuca: 'Choques na região occipital' }],
      ramo_seguranca_cerv: ['Sinais de alerta', { trauma_membros: 'Trauma com déficit em braços e pernas', '5d': 'Diplopia, disartria, disfagia ou queda súbita', reumatoide_down: 'Artrite reumatoide, síndrome de Down ou trauma cervical alto', nenhum: 'Nenhum' }],
      ramo_cirurgia_cerv: ['Procedimento realizado', { artrodese_cerv: 'Artrodese ou prótese discal' }]
    },
    punho_mao: {
      local: ['Local do sintoma', { radial: 'Punho radial', base_polegar: 'Base do polegar', ulnar: 'Punho ulnar', dorso: 'Dorso do punho', palma: 'Palma', articulacoes: 'Articulações dos dedos', dedos: 'Dedos, parestesia' }],
      inicio: ['Início', { gradual: 'Gradual, sem trauma', queda: 'Queda sobre a mão', bolada: 'Impacto na ponta do dedo', pos_imobilizacao: 'Após imobilização ou cirurgia', puerperio: 'Pós-parto ou cuidado com bebê', polegar_aberto: 'Abdução forçada do polegar' }],
      sintomas: ['Sintomas associados', { mediano: 'Parestesia no polegar, indicador e médio', noturno: 'Despertar noturno, sacode a mão', gatilho: 'Travamento ou ressalto do dedo', corda: 'Nódulo ou corda palmar', pinca: 'Fraqueza de pinça', pescoco: 'Muda com o movimento cervical', caroco: 'Nódulo no punho', estalo_ulnar: 'Estalo ulnar à rotação' }],
      agravantes: ['Fatores de piora', { torcer: 'Torcer pano ou pinça', abrir_pote: 'Abrir pote ou girar chave', apoiar: 'Apoio da mão ou rotação do antebraço', repetitivo: 'Digitação ou movimento repetitivo', remo: 'Remo ou musculação, com crepitação' }],
      ramo_radial: ['Ponto de dor radial', { estiloide_torcer: 'Estiloide do rádio', base_pinca: ['Trapézio-metacarpal, à pinça', 'A dor na base do polegar surge ao fazer pinça ou abrir pote.'], acima_rangido: '4 a 8 cm proximal ao punho, com crepitação', polegar_forcado: 'Metacarpofalângica do polegar, após abdução forçada', tabaqueira_queda: 'Tabaqueira anatômica, após queda' }],
      ramo_ulnar: ['O que caracteriza o sintoma ulnar', { apoiar_girar: 'Dor no apoio com rotação', tendao_dorso_ulnar: 'Dor ou ressalto do tendão dorsal', guyon_palma: 'Parestesia no 4º e 5º dedos ao apoiar a palma' }],
      ramo_neural_mao: ['Padrão da parestesia', { noturno_sacode: 'Noturna, alivia ao sacudir a mão', do_pescoco: 'Muda com o movimento cervical', gestante: 'Início na gestação', duas_maos_destreza: 'Bilateral, com perda de destreza' }],
      ramo_dedos: ['Achado no dedo', { trava_estala: 'Trava na flexão e estala na extensão', corda_palma: 'Corda palmar com déficit de extensão', ponta_cai: 'Ponta caída, sem extensão ativa', meio_dobrado: 'Interfalângica proximal em flexão', nodulos_idade: ['Nódulos duros interfalângicos', 'Há nódulos duros nas articulações dos dedos.'], rigido_pos_trauma: 'Rigidez após trauma ou imobilização', inchacos_simetricos: 'Edema simétrico em várias articulações' }],
      ramo_pos_imob: ['Lesão tratada ou suspeita', { radio_distal: 'Fratura distal do rádio', tendao_operado: 'Tenorrafia', punho_rigido: 'Rigidez do punho, sem fratura', estalo_dorsal: 'Estalo ou fraqueza dorsal', tabaqueira: 'Dor na tabaqueira anatômica' }],
      ramo_dorso: ['Achado dorsal', { bolinha: 'Nódulo de tamanho variável', apoio_flexao: 'Dor no apoio em extensão' }]
    },
    quadril: {
      local: ['Local da dor', { virilha: 'Inguinal', lateral: 'Trocantérica', nadega: 'Glútea profunda', isquio: 'Isquiática', coxa_lateral: 'Face lateral da coxa', pubis: 'Púbis ou adutores', coxa_frente: 'Face anterior da coxa' }],
      inicio: ['Início', { gradual: 'Gradual, sem trauma', fisgada: 'Fisgada em arrancada ou chute', queda: 'Queda', treino: 'Aumento de treino', cirurgia: 'Após cirurgia ou fratura' }],
      agravantes: ['Fatores de piora', { meias: 'Calçar meias ou entrar no carro', sentado: 'Sentado ou em flexão profunda', deitar_lado: 'Decúbito lateral', escada: 'Escada ou apoio unipodal', chutar: 'Corrida ou chute', apoio: 'Descarga de peso', elevar_perna: 'Flexão resistida do quadril' }],
      outros: ['Achados associados', { rigidez: 'Rigidez matinal curta', clique: 'Clique inguinal', lombar: 'Dor lombar ou irradiação abaixo do joelho', ressalto: 'Ressalto audível', coxa_frente: 'Parestesia anterior ou falseio do joelho', coxa_medial: 'Dor ou parestesia medial da coxa', nenhum: 'Nenhum' }],
      ramo_virilha: ['Característica da dor inguinal', { idoso_rigido: ['Rigidez, dificuldade para calçar meias', 'Há rigidez e dificuldade para calçar meias e cortar as unhas do pé.'], jovem_flexao: 'Flexão profunda ou giro, com pinçamento', estala_frente: 'Ressalto anterior, dor no flexor', perdeu_rotacao: 'Perda de rotação interna, pouca dor', corredor_noturna: 'Dor profunda noturna após aumento de corrida', apos_imobilizacao: 'Rigidez após imobilização', gestante_pelve_q: 'Dor púbica na gestação ou no pós-parto', fatores_necrose: 'Dor em repouso, com corticoide, álcool ou anemia falciforme', crianca_mancando: ['Marcha claudicante', 'Apresenta claudicação, com dor na virilha, na coxa ou no joelho.'] }],
      ramo_atleta_virilha: ['O que reproduz a dor', { chute_adutor: 'Chute ou adução resistida', pubis_abdominal: 'Abdominal ou tosse, com dor no púbis', formiga_medial: 'Parestesia medial da coxa' }],
      ramo_lateral_quad: ['Característica da dor lateral', { deitar_lado: 'Decúbito lateral ou apoio unipodal', estala_lateral: 'Ressalto lateral ao andar', formiga_coxa: 'Queimação ou dormência, sem dor ao movimento', desce_lombar: 'Desce da lombar' }],
      ramo_nadega: ['Característica da dor posterior', { osso_sentar: 'No ísquio, sentado ou em corrida', fisgada_corrida: 'Fisgada posterior na corrida', profunda_sentado_formiga: 'Glútea sentado, com parestesia', formiga_alongar: 'Parestesia posterior ao alongar', lombar_reproduz: 'Reproduzida pela lombar' }],
      ramo_coxa_frente: ['Característica na face anterior', { fraqueza_joelho_cede: 'Fraqueza de extensão e dormência', joelhada: ['Contusão com hematoma', 'Houve contusão na coxa, com hematoma e endurecimento.'] }],
      ramo_quadril_trauma: ['Situação após queda ou cirurgia', { operado: 'Fratura operada', nao_apoia: 'Não descarrega peso ou membro encurtado', apoia_dor: 'Descarrega peso com dor', protese_quadril: 'Artroplastia' }]
    },
    tornozelo_pe: {
      local: ['Local da dor', { lateral: 'Tornozelo lateral', sindesmose: 'Sindesmose', aquiles: 'Tendão de Aquiles', calcanhar: 'Calcanhar plantar', medial: 'Tornozelo medial ou arco', halux: 'Hálux ou 1º metatarso', antepe: 'Antepé plantar', entre_dedos: 'Entre 3º e 4º dedos', quinto: '5º metatarso ou 5º dedo', panturrilha: 'Panturrilha ou canela', fibulares: 'Retromaleolar lateral', frente: 'Tornozelo anterior', seio_tarso: 'Seio do tarso' }],
      inicio: ['Início', { entorse: 'Entorse', pedrada: 'Estalo na panturrilha ou no Aquiles', gradual: 'Gradual, sem trauma', treino: 'Aumento de treino', pos_op: 'Após fratura ou cirurgia', repetidas: 'Entorses de repetição' }],
      apoio: ['Quatro passos após o trauma', { sim: 'Conseguiu', nao: 'Não conseguiu' }],
      comportamento: ['Comportamento do sintoma', { primeiros_passos: 'Primeiros passos da manhã', ponta_pe: 'Impulsão ou ponta do pé', sapato: 'Calçado apertado ou salto', falseio: 'Falseio', queimacao: 'Queimação ou parestesia plantar', arco: 'Queda do arco', meia_ponta: 'Flexão plantar máxima', agachar: 'Dorsiflexão, ao agachar', osso_focal: 'Dor óssea focal na corrida', dorso_formiga: 'Parestesia no dorso', primeiro_espaco: 'Parestesia no 1º espaço', borda_lateral: 'Parestesia na borda lateral' }],
      deformidade: ['Deformidades', { joanete: 'Hálux valgo', dedao_duro: 'Hálux rígido', garra: 'Dedos em garra ou martelo', cruzando: 'Dedo elevado ou cruzado', arco_alto: 'Pé cavo', nenhuma: 'Ausentes' }],
      ramo_entorse_tz: ['Mecanismo e consequência da entorse', { inversao_lateral: 'Inversão, dor e hematoma laterais', rotacao_externa_alta: 'Rotação externa, dor na sindesmose', falseia_repetido: 'Falseio recorrente', estala_atras_maleolo: 'Ressalto retromaleolar lateral', nao_apoia_4_passos: 'Sem apoio ou dor óssea focal' }],
      ramo_posterior_tz: ['Característica da dor posterior', { tendao_manha: 'Tendão, 2 a 6 cm acima do calcâneo', pedrada_nao_ponta: 'Estalo, sem elevação do calcanhar', fundo_ponta_pe: 'Profunda, em flexão plantar', fisgada_panturrilha: 'Fisgada na panturrilha', operado_aquiles: 'Aquiles operado', caminhar_para: 'Ao caminhar, cessa ao parar', caroco_sapato: 'Saliência posterior do calcâneo' }],
      ramo_calcanhar: ['Característica da dor no calcanhar', { plantar_manha: 'Plantar medial, primeiros passos', queima_formiga_plantar: 'Queimação plantar em pé', sever: ['À compressão lateral do calcâneo', 'Há dor à compressão lateral do calcâneo.'] }],
      ramo_medial_tz: ['Característica da dor medial', { arco_cai: 'Retromaleolar, sem elevação unipodal', pe_plano_cansa: 'Pé plano flexível, com fadiga', formiga_sola: 'Parestesia plantar' }],
      ramo_antepe: ['Característica da dor no antepé', { pedra_sapato: 'Choque entre 3º e 4º dedos', sob_cabeca_mt: 'Sob a cabeça dos metatarsos', dedo_sobe_cruza: 'Dedo que se eleva ou cruza', osso_aumento_carga: 'Óssea, após aumento de carga', sob_halux: 'Sob o hálux, na impulsão', dedao_rigido: 'Hálux rígido na extensão', quinto_lateral: 'Lateral do 5º dedo', dedao_vermelho: 'Hálux quente e vermelho, início súbito' }],
      ramo_dedos_pe: ['Deformidade predominante', { martelo: 'Flexão da interfalângica proximal', garra: 'Garra', joanete_dor: 'Hálux valgo doloroso' }],
      ramo_frente_tz: ['Achado anterior', { agachar_bloqueia: 'Dor ou bloqueio na dorsiflexão', pouca_dorsiflexao: 'Dorsiflexão limitada, sem dor', formiga_dorso: 'Parestesia no dorso', formiga_1_espaco: 'Parestesia no 1º espaço', formiga_lateral_pe: 'Parestesia na borda lateral' }],
      ramo_pe_neural: ['Distribuição da parestesia', { meia_bilateral: ['Bilateral, em meia', 'A dormência atinge os dois pés, em distribuição de meia.'], um_pe_trajeto: 'Unilateral, em trajeto' }],
      ramo_pos_op_tz: ['Procedimento ou lesão tratada', { fratura_tornozelo: 'Fratura do tornozelo', aquiles: 'Tendão de Aquiles', ligamento: 'Ligamento lateral' }],
      ramo_lateral_pe: ['Característica da dor lateral do pé', { seio_tarso_instavel: 'Seio do tarso, instável em terreno irregular', fibulares_corrida: 'Retromaleolar, em terreno irregular', arco_alto: 'Apoio na borda lateral, pé cavo', base_5mt: 'Base do 5º metatarso, após torção' }],
      ramo_canela: ['Dor na perna ao esforço', { borda_difusa: 'Borda medial da tíbia, difusa', ponto_osso_noturna: 'Ponto ósseo, piora progressiva e à noite', pressao_some_parar: 'Pressão em tempo previsível, cessa em minutos', idoso_caminhar: ['Panturrilha ao caminhar, cessa ao parar em pé', 'A dor na panturrilha surge ao caminhar e cessa ao parar em pé.'] }]
    },
    coluna_toracica: {
      local: ['Local da dor', { interescapular: 'Interescapular', costelas: 'Costal lateral', faixa: 'Em faixa', esterno: 'Esternal' }],
      inicio: ['Início', { postura: 'Postura mantida', pancada: 'Trauma no tórax', tosse: 'Tosse, espirro ou rotação', subita_osteoporose: ['Súbito, sem trauma', 'súbito, sem trauma'] }],
      comportamento: ['Comportamento da dor', { movimento: 'Rotação ou inclinação', respiracao: 'Inspiração profunda ou tosse', pele: 'Queimação ou lesão de pele', visceral: 'Não muda com movimento, ou dispneia e sudorese' }],
      ramo_toracica_local: ['Característica da dor', { mecanica_postura: 'Alivia ao mudar de posição', faixa_formiga: 'Em faixa, com parestesia', vesiculas: 'Em faixa, com vesículas', ponto_costela_respira: 'Costovertebral, à inspiração', desvio_assimetria: 'Com desvio lateral da coluna', curvado_cifose: 'Com cifose e fadiga' }],
      ramo_costelas: ['Característica da dor costal', { juncao_esterno_aperta: 'Costocondral, à palpação', pancada_costela: 'Após trauma, à respiração', fratura_conhecida: 'Fratura diagnosticada', tosse_fisgada: 'Intercostal, após tosse ou esforço', esforco_falta_ar: 'Aperto ao esforço, dispneia ou sudorese' }],
      ramo_fratura_tor: ['Antecedentes na dor súbita', { osteoporose_confirmada: 'Osteoporose ou fratura vertebral prévia', sem_trauma_idoso: ['Sem trauma, dor ao virar na cama', 'Sem trauma, há dor ao virar na cama.'], cancer: 'Câncer prévio' }],
      ramo_visceral_tor: ['Relação da dor', { alimentacao: 'Refeições, azia ou náusea', nao_muda_movimento: 'Independe de movimento e postura' }]
    },
    atm: {
      local: ['Local da dor', { musculos: 'Masseter ou temporal', articulacao: 'Pré-auricular', dente_ouvido: 'Dente ou ouvido', choque: 'Face, em choques' }],
      ruidos: ['Ruído articular', { estalo: 'Estalido', crepitacao: 'Crepitação', parou: 'Estalido que cessou', nenhum: 'Ausente' }],
      abertura: ['Abertura bucal', { normal: 'Preservada', limitada: 'Limitada', trava_aberta: 'Travamento aberto' }],
      comportamento: ['Comportamento da dor', { mastigar: 'Mastigação', bruxismo: 'Apertamento ou bruxismo', cefaleia: 'Cefaleia temporal', pescoco: 'Movimento cervical' }],
      ramo_atm_dor: ['O que reproduz a dor facial', { musculo_masseter: 'Mastigação, dor muscular', na_articulacao: 'Abertura, dor pré-auricular', pescoco_reproduz: 'Movimento cervical', dente_ouvido_frio: 'Frio, doce ou sintoma no ouvido', choque_face: 'Toque no rosto, em choques', cefaleia_temporal: 'Mastigação, com cefaleia temporal' }],
      ramo_atm_ruido: ['Relação do ruído com a abertura', { estalo_abrir_fechar: 'Estalido na abertura e no fechamento', parou_estalar_travou: 'Estalido cessou e a abertura reduziu', areia_idoso: ['Crepitação', 'Há crepitação na articulação.'], trava_aberta: 'Travamento aberto, exige manobra' }],
      ramo_atm_mastigar: ['Momento da dor na mastigação', { desde_primeira: 'Desde as primeiras mordidas', apos_minutos_cansa: 'Após minutos, cessa ao parar' }],
      ramo_arterite: ['Sinais associados', { cefaleia_nova: 'Cefaleia nova', visao: 'Alteração visual', couro_cabeludo: 'Sensibilidade no couro cabeludo', sistemico: 'Febre, fadiga ou perda de peso', cinturas: 'Rigidez matinal em ombros e quadris', nenhum: 'Nenhum' }]
    },
    cefaleia: {
      carater: ['Característica da dor', { aperto: 'Pressão ou aperto', latejante: 'Pulsátil', nuca: 'Início na nuca, unilateral', choque: 'Choques occipitais' }],
      associados: ['Sintomas associados', { nausea: 'Náusea, foto ou fonofobia', aura: 'Aura', pescoco: 'Piora com movimento cervical', mandibula: 'Dor mandibular', nasal: 'Congestão nasal ou dor facial', nenhum: 'Ausentes' }],
      medicacao: ['Uso de analgésico', { frequente: '10 dias ou mais por mês', ocasional: 'Ocasional' }],
      ramo_cefaleia_padrao: ['Padrão das crises', { faixa_bilateral: 'Bilateral, não piora com atividade', latejante_unilateral: 'Pulsátil, piora com atividade ou luz', pescoco_um_lado: 'Unilateral fixa, a partir do pescoço', face_seio: 'Facial, com secreção nasal', mandibula: 'Com dor mandibular', analgesico_frequente: 'Mais frequente com analgésico quase diário' }],
      ramo_cefaleia_medicacao: ['Tempo de uso do analgésico', { '15_dias': 'Mais de 3 meses', menos: 'Até 3 meses' }],
      ramo_cefaleia_seguranca: ['Sinais de alerta', { subita_pior: 'Início súbito, pico em segundos', deficit: 'Déficit neurológico ou confusão', febre_rigidez: 'Febre e rigidez de nuca', nova_50: ['Cefaleia inédita', 'dor de cabeça que nunca havia ocorrido'], piora_progressiva: 'Piora progressiva, pior ao acordar ou ao esforço', nenhum: 'Nenhum' }]
    }
  };

  const ENC = 'avaliação médica';
  const NOVAS = {
    joelho: {
      ramo_anterior: [['polo_superior', 'Agachamento com carga, dor no tendão quadricipital', 'A dor situa-se acima da patela, no tendão quadricipital, e piora ao agachar com carga.', { tendinopatia_quadricipital: 2, dor_patelofemoral: -.4, tendinopatia_patelar: -.4 }]],
      ramo_entorse: [['varo_posterolateral', 'Varo ou hiperextensão com dor posterolateral', 'o joelho foi forçado em varo ou hiperextensão, com dor posterolateral', { lesao_canto_posterolateral: 2, lesao_colateral: .6, lesao_lca: .3 }]]
    },
    lombar: {
      ramo_mecanico_lombar: [
        ['sacro_insuficiencia', 'Sacral ao apoiar, com osteoporose ou aumento de corrida', 'A dor sacral surge ao apoiar o peso, com osteoporose ou aumento recente de corrida.', { fratura_insuficiencia_sacral: 2, dor_sacroiliaca_provocacao: -.3 }, { alerta: 'Suspeita de fratura por insuficiência do sacro: ' + ENC + ' e imagem.' }],
        ['ponto_quadrado', 'Compressão de ponto muscular, sem relação com um movimento', 'A dor é reproduzida pela compressão de ponto muscular paravertebral ou do quadrado lombar.', { dor_miofascial_lombar: 2, lombalgia_inespecifica: -.3 }],
        ['difusa_corpo', 'Nenhum movimento em especial: dor em várias regiões, sono ruim e fadiga', 'A dor atinge várias regiões do corpo, sem um movimento que a reproduza, com sono ruim e fadiga.', { dor_nociplastica_lombar: 2, lombalgia_inespecifica: -.4 }],
        ['quadril_junto', 'Rotação do quadril, com dor inguinal', 'A dor é reproduzida pela rotação do quadril e acompanha dor inguinal.', { dor_referida_quadril_lombar: 2, lombalgia_inespecifica: -.3 }],
        ['flanco_colica', 'Nenhum: cólica no flanco ou sintoma urinário', 'A dor no flanco é em cólica, não muda com o movimento e acompanha sintoma urinário.', { dor_visceral_lombar: 2.2, lombalgia_inespecifica: -.6 }, { alerta: 'Dor em cólica ou sintoma urinário: investigar origem renal — ' + ENC + '.' }]],
      ramo_pelve: [['sacro_insuficiencia', 'Sacral ao apoiar, com osteoporose ou aumento de corrida', 'A dor sacral surge ao apoiar o peso, com osteoporose ou aumento recente de corrida.', { fratura_insuficiencia_sacral: 2, dor_sacroiliaca_provocacao: -.3 }, { alerta: 'Suspeita de fratura por insuficiência do sacro: ' + ENC + ' e imagem.' }]],
      ramo_seguranca_lombar: [['massa_pulsatil', 'Dor abdominal pulsátil', 'dor abdominal pulsátil', { dor_visceral_lombar: 1.6 }, { alerta: 'Dor abdominal pulsátil com lombalgia: excluir aneurisma de aorta — encaminhamento urgente.' }]]
    },
    ombro: {
      inicio: [['subito_intenso', 'Súbito e intenso, sem trauma', 'de forma súbita e intensa, sem trauma', { tendinopatia_calcarea: 1.4, amiotrofia_neuralgica: .6, capsulite_adesiva: -.4 }], ['pos_avc', 'Após AVC', 'após AVC', { ombro_doloroso_pos_avc: 2.2, dor_ombro_relacionada_manguito: -.3 }]],
      ramo_trauma_ombro: [
        ['cirurgia_mama', 'Cirurgia de mama ou axila', 'Foi realizada cirurgia de mama ou axila.', { ombro_pos_cirurgia_mama: 2.2, capsulite_adesiva: .3, instabilidade_glenoumeral: -.6 }],
        ['popeye', 'Estalo anterior com alteração do contorno do bíceps', 'Houve estalo na frente do ombro, com alteração do contorno do bíceps.', { ruptura_biceps_proximal: 2.2, ruptura_peitoral_maior: -.4 }]]
    },
    cotovelo: {
      inicio: [['puxao', 'Tração súbita do braço', 'após tração súbita do braço', { pronacao_dolorosa: 2.4, tendinopatia_lateral_cotovelo: -.8 }, { perfil: { idade: [0, 7] } }]],
      ramo_trauma_cot: [['trava_crepita', 'Dor nos extremos do movimento, com crepitação ou bloqueio', 'Há dor nos extremos do movimento, com crepitação ou bloqueio.', { osteoartrite_cotovelo: 2, rigidez_cotovelo_pos_traumatica: .3 }]],
      ramo_lateral_cot: [['arremesso_lateral', 'Arremesso ou ginástica, com bloqueio', 'A dor lateral surge no arremesso ou no apoio, com bloqueio.', { osteocondrite_capitulo: 2, tendinopatia_lateral_cotovelo: -.6 }, { perfil: { idade: [8, 25] }, alerta: 'Dor lateral com bloqueio em jovem que arremessa ou apoia: suspeita de osteocondrite do capítulo — ' + ENC + ' e imagem.' }]]
    },
    punho_mao: {
      inicio: [['agarre_dedo', 'Extensão forçada do dedo durante a preensão', 'após extensão forçada do dedo durante a preensão', { avulsao_flexor_profundo: 1.4, lesao_polia_flexora: 1 }]],
      ramo_dedos: [
        ['nao_flete_ponta', 'Sem flexão ativa da ponta', 'Não consegue flexionar ativamente a ponta do dedo.', { avulsao_flexor_profundo: 2.2, dedo_gatilho: -.6 }, { alerta: 'Sem flexão ativa da falange distal após trauma: suspeita de avulsão do flexor profundo — ' + ENC + ' nos primeiros dias.' }],
        ['polia_escalada', 'Dor na base do dedo na preensão em gancho', 'A dor na base do dedo surge na preensão em gancho.', { lesao_polia_flexora: 2.2, dedo_gatilho: -.4 }]],
      ramo_pos_imob: [['dor_desproporcional', 'Dor desproporcional, edema e mudança de cor ou temperatura', 'A dor é desproporcional à lesão, com edema e mudança de cor ou temperatura.', { sdrc_mao: 2.4, punho_escafoide: -.4 }, { alerta: 'Dor desproporcional com alteração de cor, temperatura ou edema: aplicar critérios de Budapeste e discutir com a equipe médica.' }]],
      ramo_dorso: [['semilunar', 'Dor central com perda de força, sem trauma', 'A dor é central no dorso do punho, com perda de força e sem trauma.', { doenca_kienbock: 2, cisto_sinovial_punho: -.4 }, { alerta: 'Dor dorsal central persistente com perda de força: investigar necrose do semilunar com imagem — ' + ENC + '.' }]]
    },
    quadril: {
      ramo_virilha: [['falha_hipermovel', 'Sensação de instabilidade, com hipermobilidade', 'Há sensação de instabilidade no quadril, com hipermobilidade.', { instabilidade_quadril: 2, fai_sindrome: -.3 }]],
      ramo_atleta_virilha: [['fisgada_medial', 'Fisgada medial na coxa, com hematoma ou perda de força', 'Houve fisgada na face medial da coxa, com hematoma ou perda de força.', { lesao_adutores: 2, dor_inguinal_adutor: -.4 }]],
      ramo_nadega: [['passo_largo', 'Passada longa ou extensão do quadril', 'A dor posterior surge na passada longa ou na extensão do quadril.', { impacto_isquiofemoral: 2, tendinopatia_isquiotibiais_proximal: .2, deep_gluteal: -.2 }]]
    },
    tornozelo_pe: {
      local: [['mediope', 'Dorso do mediopé', 'no dorso do mediopé', { lesao_lisfranc: 1, fratura_estresse_navicular: 1, coalizao_tarsal: .4 }]],
      ramo_entorse_tz: [['profunda_persistente', 'Dor profunda e edema meses após a entorse', 'Há dor profunda e edema que persistem meses após a entorse.', { lesao_osteocondral_talus: 2.2, instabilidade_cronica_tornozelo: .3, entorse_lateral_tornozelo: -.6 }]],
      ramo_calcanhar: [['centro_piso_duro', 'Central, em piso duro ou descalço', 'A dor é central no calcanhar e piora em piso duro ou descalço.', { atrofia_coxim_calcaneo: 2, dor_plantar_calcanhar: -.4 }]],
      ramo_pe_neural: [['quente_inchado', 'Pé quente e edemaciado, com perda de sensibilidade', 'O pé está quente e edemaciado, com perda de sensibilidade.', { neuroartropatia_charcot: 2.4, neuropatia_periferica: .4 }, { alerta: 'Pé quente e edemaciado com perda de sensibilidade: suspeita de Charcot — retirar carga e encaminhamento urgente.' }]]
    },
    coluna_toracica: {
      ramo_toracica_local: [['ponto_muscular', 'Ponto muscular que irradia à compressão', 'A dor é reproduzida pela compressão de ponto muscular interescapular.', { dor_miofascial_toracica: 2, dor_toracica_musculoesqueletica: -.2 }]]
    },
    cervical: {
      ramo_mecanica_cerv: [
        ['extensao_rotacao_ipsi', 'Extensão com rotação, dor unilateral', 'A dor é unilateral e reproduzida na extensão com rotação para o mesmo lado.', { sindrome_facetaria_cervical: 2, dor_cervical_mecanica: -.2 }],
        ['difusa_corpo_cerv', 'Dor em várias regiões, sono ruim e fadiga', 'A dor atinge várias regiões do corpo, com sono ruim e fadiga.', { dor_nociplastica_cervical: 2, dor_cervical_mecanica: -.4 }],
        ['controle_motor', 'Fadiga ou dificuldade para sustentar a cabeça', 'Há fadiga ou dificuldade para sustentar a cabeça.', { dor_cervical_coordenacao_movimento: 2, dor_cervical_mecanica: -.2 }],
        ['desvio_involuntario', 'Desvio ou tremor involuntário da cabeça', 'Há desvio ou tremor involuntário da cabeça.', { distonia_cervical: 2.4, lesao_muscular_cervical_aguda: -.6 }, { alerta: 'Contração involuntária persistente: suspeita de distonia cervical — avaliação neurológica.' }]]
    },
    atm: {
      ramo_atm_ruido: [['pos_dentista', 'Limitação após procedimento dentário ou anestesia', 'A limitação da abertura começou após procedimento dentário ou anestesia.', { trismo_pos_procedimento: 2.4, dtm_disco_sem_reducao_limitacao: -.6 }]]
    },
    cefaleia: {
      associados: [['autonomico', 'Lacrimejamento, olho vermelho ou inquietação', 'lacrimejamento, olho vermelho ou inquietação', { cefaleia_em_salvas: 1.6, fenotipo_migranoso_triagem: -.2 }]],
      ramo_cefaleia_padrao: [
        ['salvas_orbital', 'Orbital, crises de 15 minutos a 3 horas', 'A dor é orbital, em crises de 15 minutos a 3 horas.', { cefaleia_em_salvas: 2.2, fenotipo_migranoso_triagem: -.6 }, { alerta: 'Padrão compatível com cefaleia em salvas: avaliação neurológica.' }],
        ['pos_trauma_cabeca', 'Início até 7 dias após trauma na cabeça', 'A dor começou até 7 dias após trauma na cabeça.', { cefaleia_pos_traumatica: 2.4 }, { alerta: 'Cefaleia após trauma: pesquisar sinais de concussão e de piora neurológica — ' + ENC + '.' }]]
    }
  };
  // Pergunta nova para um local que não tinha desdobramento.
  const PERGUNTAS = {
    tornozelo_pe: [{ id: 'ramo_mediope', texto: 'Característica da dor no mediopé', tipo: 'unica', requer: ['local:mediope'], ops: [
      ['torcao_nao_apoia', 'Após torção ou queda, sem apoio, hematoma plantar', 'Após torção ou queda, não consegue apoiar o pé e há hematoma plantar.', { lesao_lisfranc: 2.2 }, { alerta: 'Dor no mediopé após trauma com incapacidade de apoio: suspeita de lesão de Lisfranc — imobilizar e encaminhar para imagem.' }],
      ['navicular_corrida', 'Dorso medial, piora progressiva com corrida ou salto', 'A dor no dorso medial do pé piora progressivamente com corrida ou salto.', { fratura_estresse_navicular: 2.2 }, { alerta: 'Dor focal no navicular ligada à carga: suspeita de fratura por estresse — retirar impacto e encaminhar para imagem.' }],
      ['pe_rigido', 'Pé plano rígido, com entorses repetidas', 'O pé é plano e rígido, com entorses repetidas.', { coalizao_tarsal: 2.2 }]] }],
    cotovelo: [{ id: 'ramo_anterior_cot', texto: 'Característica da dor anterior', tipo: 'unica', requer: ['local:anterior'], ops: [
      ['supinacao_carga', 'Flexão ou supinação com carga, sem estalo', 'A dor anterior surge na flexão ou supinação com carga, sem estalo.', { tendinopatia_biceps_distal: 2, ruptura_biceps_distal: -.4 }],
      ['estalo_hematoma', 'Estalo com hematoma', 'Houve estalo na frente do cotovelo, com hematoma.', { ruptura_biceps_distal: 2 }]] }]
  };
  // Efeitos que faltavam em opções já existentes.
  const EFEITOS = {
    joelho: { 'ramo_degenerativo:inflamatorio': { artrite_inflamatoria_joelho: 2, osteoartrite_joelho: -.4 }, 'rigidez:longa': { artrite_inflamatoria_joelho: 1 }, 'neuro:medial_perna': { dor_patelofemoral: -.4 } },
    punho_mao: { 'ramo_radial:tabaqueira_queda': { punho_escafoide: 2.2, dequervain: -.8 }, 'ramo_pos_imob:tabaqueira': { punho_escafoide: 2.2 }, 'ramo_radial:acima_rangido': { sindrome_interseccao: 2 }, 'ramo_neural_mao:do_pescoco': { radiculopatia_neuropatia_proximal: 2 } },
    quadril: { 'ramo_atleta_virilha:pubis_abdominal': { dor_inguinal_pubica: 2, dor_inguinal_adutor: .4 }, 'local:pubis': { dor_inguinal_pubica: .6 }, 'inicio:fisgada': { lesao_adutores: .6 }, 'ramo_atleta_virilha:chute_adutor': { dor_inguinal_adutor: 1.6 } },
    tornozelo_pe: { 'ramo_antepe:dedao_vermelho': { gota_halux: 2.4, hallux_rigidus_limitus: -.6 }, 'ramo_entorse_tz:estala_atras_maleolo': { instabilidade_tendoes_fibulares: 2.4, tendinopatia_fibulares: .3 } },
    coluna_toracica: { 'ramo_toracica_local:vesiculas': { herpes_zoster_suspeita: 2.4, neuralgia_intercostal: .4 }, 'ramo_toracica_local:faixa_formiga': { radiculopatia_toracica: 1.4, neuralgia_intercostal: 1.4 }, 'comportamento:pele': { herpes_zoster_suspeita: .8 } }
  };
  const FERTIL = { sexo: 'f', idade: [11, 58] };
  const PERFIL = {
    joelho: { 'achados:crescimento': { idade: [7, 19] }, 'ramo_anterior:tuberosidade': { idade: [7, 19] }, 'ramo_anterior:polo_inferior_crianca': { idade: [7, 16] } },
    lombar: { 'inicio:gestacao': FERTIL, 'ramo_pelve:gestante_pelve': FERTIL },
    punho_mao: { 'ramo_neural_mao:gestante': FERTIL },
    quadril: { 'ramo_virilha:gestante_pelve_q': FERTIL, 'ramo_virilha:crianca_mancando': { idade: [1, 17] } },
    tornozelo_pe: { 'ramo_calcanhar:sever': { idade: [6, 17] } },
    cefaleia: { 'ramo_cefaleia_seguranca:nova_50': { idade: [50, 120] } }
  };
  const FORA = {
    lombar: ['ramo_mecanico_lombar:extensao_rotacao', 'ramo_mecanico_lombar:flexao_sentado'], cervical: ['ramo_mecanica_cerv:pos_chicote'],
    quadril: ['ramo_coxa_frente:pancada_coxa'], tornozelo_pe: ['ramo_calcanhar:crianca_esporte', 'ramo_lateral_pe:base_5mt_torcao'], punho_mao: ['ramo_ulnar:formiga_4_5_ciclista']
  };

  const aplicados = new WeakSet();
  function criar(def) {
    const [id, rotulo, , efeitos, extra] = def;
    return Object.assign({ id, rotulo, efeitos: Object.assign({}, efeitos) }, extra || {});
  }
  function instalar(Q, R) {
    if (!Q || aplicados.has(Q)) return false;
    const pergunta = (reg, id) => (Q[reg] || []).find((q) => q.id === id);
    const opcao = (reg, chave) => { const [q, o] = chave.split(':'); return pergunta(reg, q)?.opcoes.find((x) => x.id === o); };
    const redigir = (reg, q, id, frase) => { if (!R || !frase) return; const r = R[reg] = R[reg] || {}; r[q] = r[q] || ['{}', {}]; r[q][1][id] = frase; };
    Object.entries(PERGUNTAS).forEach(([reg, lista]) => lista.forEach((p) => {
      if (!Q[reg] || pergunta(reg, p.id)) return;
      Q[reg].push({ id: p.id, texto: p.texto, tipo: p.tipo, requer: p.requer.slice(), opcoes: [...p.ops.map(criar), { id: 'nao_sabe', rotulo: NENHUMA, efeitos: {}, exclusiva: true }] });
      p.ops.forEach((o) => redigir(reg, p.id, o[0], o[2]));
    }));
    Object.entries(NOVAS).forEach(([reg, mapa]) => Object.entries(mapa).forEach(([pid, ops]) => {
      const q = pergunta(reg, pid); if (!q) return;
      ops.forEach((def) => {
        if (q.opcoes.some((o) => o.id === def[0])) return;
        const i = q.opcoes.findIndex((o) => o.exclusiva); q.opcoes.splice(i < 0 ? q.opcoes.length : i, 0, criar(def)); redigir(reg, pid, def[0], def[2]);
      });
    }));
    Object.entries(EFEITOS).forEach(([reg, mapa]) => Object.entries(mapa).forEach(([k, ef]) => { const o = opcao(reg, k); if (o) o.efeitos = Object.assign({}, o.efeitos, ef); }));
    Object.entries(PERFIL).forEach(([reg, mapa]) => Object.entries(mapa).forEach(([k, p]) => { const o = opcao(reg, k); if (o) o.perfil = p; }));
    Object.entries(FORA).forEach(([reg, ks]) => ks.forEach((k) => { const [pid, oid] = k.split(':'), q = pergunta(reg, pid); if (q) q.opcoes = q.opcoes.filter((o) => o.id !== oid); }));
    Object.entries(TEXTOS).forEach(([reg, mapa]) => Object.entries(mapa).forEach(([pid, [titulo, ops]]) => {
      const q = pergunta(reg, pid); if (!q) return; q.texto = titulo;
      Object.entries(ops).forEach(([oid, t]) => { const o = q.opcoes.find((x) => x.id === oid); if (!o) return; o.rotulo = Array.isArray(t) ? t[0] : t; if (Array.isArray(t)) redigir(reg, pid, oid, t[1]); });
    }));
    // Toda pergunta tem saída: sem achado compatível, ninguém precisa marcar o que o paciente não disse.
    Object.values(Q).forEach((lista) => Array.isArray(lista) && lista.forEach((q) => {
      if (SEM_SAIDA.includes(q.id) || q.opcoes.some((o) => o.exclusiva || ['nenhum', 'nenhuma', 'nao', 'nao_sabe'].includes(o.id))) return;
      q.opcoes.push({ id: 'nao_sabe', rotulo: NENHUMA, efeitos: {}, exclusiva: true });
    }));
    const naoInformado = ['episodios', 'mobilidade', 'forca', 'medicacao', 'abertura', 'ramo_cefaleia_medicacao'];
    Object.keys(Q).forEach((reg) => Array.isArray(Q[reg]) && Q[reg].forEach((q) => q.opcoes.forEach((o) => { if (o.id === 'nao_sabe') o.rotulo = naoInformado.includes(q.id) ? 'Não informado' : NENHUMA; })));
    aplicados.add(Q);
    return true;
  }
  // Mesma condição cadastrada duas vezes no banco histórico: a entrevista usa um id só.
  const EQUIVALENTES = Object.freeze({ patologia_tendoes_fibulares: 'tendinopatia_fibulares', dor_sinus_tarsi: 'sindrome_seio_tarso' });
  // Condições cuja suspeita pede encaminhamento, com o destino. A conduta e o relatório leem daqui.
  const NEURO = 'avaliação neurológica';
  const ENCAMINHAR = Object.freeze({
    artrite_inflamatoria_joelho: ENC, dor_visceral_lombar: ENC, fratura_insuficiencia_sacral: ENC, osteocondrite_capitulo: ENC, punho_escafoide: ENC,
    avulsao_flexor_profundo: ENC, doenca_kienbock: ENC, lesao_lisfranc: ENC, fratura_estresse_navicular: ENC, gota_halux: ENC, neuroartropatia_charcot: ENC,
    herpes_zoster_suspeita: ENC, distonia_cervical: NEURO, cefaleia_em_salvas: NEURO, origem_dentaria_otologica: 'avaliação odontológica ou médica',
    mielopatia_cervical_suspeita: ENC, dor_visceral_toracica: ENC, epifisiolise_perthes_alerta: ENC, osteonecrose_cabeca_femoral: ENC,
    fratura_estresse_colo_femur: ENC, ruptura_aquiles: ENC, instabilidade_craniocervical: ENC,
    ruptura_mecanismo_extensor: ENC, ruptura_peitoral_maior: ENC, ruptura_biceps_distal: ENC, polimialgia_reumatica_rastreamento: ENC,
    fratura_compressao_vertebral: ENC, fratura_toracica_compressao: ENC, fratura_compressao_toracica_diferencial: ENC
  });
  // Não pedem encaminhamento pela suspeita, mas não podem sumir quando a entrevista não esclareceu.
  const DESCARTAR = Object.freeze(['espondilolise_espondilolistese', 'sindrome_compartimental_esforco', 'fratura_quinto_metatarso', 'fratura_costela_reabilitacao', 'fratura_cotovelo_pos_operatorio']);
  root.KineSysEntrevistaClinica = Object.freeze({ versao: '1.0.0', instalar, equivalentes: EQUIVALENTES, encaminhar: ENCAMINHAR, descartar: DESCARTAR, textos: TEXTOS });
  instalar(root.KineSysPerguntasCheck, root.KineSysPerguntasRedacao);
})(typeof window !== 'undefined' ? window : globalThis);
