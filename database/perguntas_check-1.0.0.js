/* KineSys — perguntas dirigidas com opções (check) — 19/12/2026
 * ---------------------------------------------------------------------------
 * Cada pergunta tem opções para marcar. Cada opção:
 *   efeitos: { idDaCondicao: peso }  → soma (+) ou subtrai (−) prioridade de investigação
 *   qp:      termos que, presentes na QP/HMA, PRÉ-MARCAM a opção (sugestão "da QP")
 *   qpNegado:termos que, NEGADOS na QP, pré-marcam a opção (ex.: "nega falseio" → Nenhum)
 * Pergunta:
 *   tipo: 'unica' | 'multipla'
 *   sempre: true → aparece sempre que a região está ativa (localização, início)
 *   quando: 'trauma' | 'sem_trauma' → só quando o perfil do caso combina
 * Pesos pequenos e somados ao raciocínio já existente; não são probabilidades.
 * Opção pré-marcada pela QP soma metade do peso (a QP já foi lida pelo motor; a metade cobre
 * condições cujo termo técnico não aparece no relato).
 */
(function (root) {
  'use strict';
  var Q = {
    joelho: [
      { id: 'local', texto: 'Onde dói mais?', tipo: 'multipla', sempre: true, opcoes: [
        { id: 'anterior', rotulo: 'Frente / ao redor da patela', qp: ['anterior', 'frente do joelho', 'ao redor da patela', 'peripatelar', 'retropatelar', 'atras da patela'],
          efeitos: { dor_patelofemoral: 1, tendinopatia_patelar: 0.3, osteoartrite_joelho: 0.2 } },
        { id: 'infrapatelar', rotulo: 'Logo abaixo da patela (tendão)', qp: ['abaixo da patela', 'tendao patelar', 'polo inferior', 'embaixo da rotula'],
          efeitos: { tendinopatia_patelar: 1.2, dor_patelofemoral: 0.3 } },
        { id: 'medial', rotulo: 'Interlinha medial (lado de dentro)', qp: ['medial', 'parte interna', 'lado de dentro', 'interlinha medial', 'parte de dentro'],
          efeitos: { meniscal_traumatica: 1, osteoartrite_joelho: 0.5, lesao_colateral: 0.3, dor_patelofemoral: -0.3 } },
        { id: 'lateral_interlinha', rotulo: 'Interlinha lateral', qp: ['interlinha lateral'],
          efeitos: { meniscal_traumatica: 0.8, osteoartrite_joelho: 0.3 } },
        { id: 'lateral', rotulo: 'Lateral, acima da interlinha (trato iliotibial)', qp: ['lado de fora', 'parte externa', 'face lateral', 'lateral do joelho'],
          efeitos: { dor_lateral_corrida: 1.2, meniscal_traumatica: 0.2 } },
        { id: 'posterior', rotulo: 'Atrás do joelho', qp: ['posterior', 'atras do joelho', 'poplitea', 'fossa poplitea'],
          efeitos: { meniscal_traumatica: 0.4, osteoartrite_joelho: 0.2 } },
        { id: 'difusa', rotulo: 'Difusa / joelho todo', qp: ['joelho todo', 'difusa', 'generalizada'],
          efeitos: { osteoartrite_joelho: 0.5, dor_patelofemoral: 0.2 } }
      ] },
      { id: 'inicio', texto: 'Como começou?', tipo: 'unica', sempre: true, opcoes: [
        { id: 'entorse', rotulo: 'Entorse / torção com o pé fixo', qp: ['torceu', 'entorse', 'pe fixo', 'girou o joelho'],
          efeitos: { lesao_lca: 1, meniscal_traumatica: 0.8, lesao_colateral: 0.6, osteoartrite_joelho: -0.5, dor_patelofemoral: -0.5, tendinopatia_patelar: -0.5 } },
        { id: 'pancada', rotulo: 'Pancada direta / trauma no joelho', qp: ['pancada', 'batida', 'trauma direto', 'bateu o joelho', 'caiu de joelho'],
          efeitos: { lesao_colateral: 0.8, ruptura_mecanismo_extensor: 0.3, dor_patelofemoral: 0.2 } },
        { id: 'luxacao_patela', rotulo: 'A patela saiu do lugar', qp: ['patela saiu', 'rotula saiu', 'luxou a patela', 'patela deslocou', 'rotula deslocou'],
          efeitos: { instabilidade_patelar: 1.6 } },
        { id: 'carga', rotulo: 'Após aumento de treino / carga', qp: ['aumentou o treino', 'aumento de treino', 'aumento de carga', 'comecou a correr', 'aumentou a quilometragem'],
          efeitos: { tendinopatia_patelar: 0.8, dor_patelofemoral: 0.6, dor_lateral_corrida: 0.8, lesao_lca: -1 } },
        { id: 'gradual', rotulo: 'Gradual, sem trauma', qp: ['sem trauma', 'insidioso', 'aos poucos', 'gradual', 'do nada', 'sem causa aparente'],
          efeitos: { osteoartrite_joelho: 0.6, dor_patelofemoral: 0.5, tendinopatia_patelar: 0.4, meniscal_traumatica: 0.2, lesao_lca: -1.5, lesao_colateral: -1.2, lesao_muscular_quadriceps: -1 } },
        { id: 'pos_cirurgia', rotulo: 'Depois de cirurgia no joelho', qp: ['apos cirurgia', 'pos operatorio', 'artroscopia', 'reconstrucao', 'protese'],
          efeitos: { artrofibrose_joelho: 1, fratura_planalto_tibial_pos_operatorio: 0.6 } }
      ] },
      { id: 'mecanicos', texto: 'Sintomas mecânicos', tipo: 'multipla', opcoes: [
        { id: 'agarramento', rotulo: 'Agarra / prende ao agachar ou girar', qp: ['agarramento', 'agarra', 'prende', 'enrosca'],
          efeitos: { meniscal_traumatica: 1 } },
        { id: 'bloqueio', rotulo: 'Bloqueio verdadeiro (não estica)', qp: ['bloqueou', 'travou', 'nao estica', 'bloqueio'],
          efeitos: { meniscal_traumatica: 1.2, lesao_lca: 0.2 } },
        { id: 'falseio', rotulo: 'Falseio / o joelho "sai"', qp: ['falseou', 'falseio', 'joelho sai', 'instabilidade', 'joelho cede'],
          efeitos: { lesao_lca: 1.2, instabilidade_patelar: 0.6, meniscal_traumatica: 0.2 } },
        { id: 'crepitacao', rotulo: 'Crepitação / estalos', qp: ['crepitacao', 'estalos', 'estalou', 'rangido', 'areia'],
          efeitos: { osteoartrite_joelho: 0.6, dor_patelofemoral: 0.3 } },
        { id: 'nenhum', rotulo: 'Nenhum', exclusiva: true, qpNegado: ['travamento', 'falseio', 'travou', 'bloqueio'],
          efeitos: { meniscal_traumatica: -0.6, lesao_lca: -0.6 } }
      ] },
      { id: 'derrame', texto: 'Inchaço', tipo: 'unica', opcoes: [
        { id: 'imediato', rotulo: 'Inchou em poucas horas após o trauma', qp: ['inchou na hora', 'inchou rapido', 'inchou logo', 'hemartrose'],
          efeitos: { lesao_lca: 1.2, meniscal_traumatica: 0.3, instabilidade_patelar: 0.4 } },
        { id: 'tardio', rotulo: 'Incha no dia seguinte / após esforço', qp: ['incha depois', 'incha apos', 'inchou no dia seguinte', 'incha quando'],
          efeitos: { meniscal_traumatica: 0.6, osteoartrite_joelho: 0.6 } },
        { id: 'nao', rotulo: 'Não incha', qpNegado: ['inchaco', 'derrame', 'edema', 'inchou'],
          efeitos: { lesao_lca: -0.6 } }
      ] },
      { id: 'agravantes', texto: 'O que piora?', tipo: 'multipla', opcoes: [
        { id: 'escadas', rotulo: 'Subir / descer escadas', qp: ['escadas', 'escada', 'subir escada', 'descer escada'],
          efeitos: { dor_patelofemoral: 0.6, osteoartrite_joelho: 0.4 } },
        { id: 'sentado', rotulo: 'Muito tempo sentado com o joelho dobrado', qp: ['sentado muito tempo', 'cinema', 'apos ficar sentado', 'ficar sentado'],
          efeitos: { dor_patelofemoral: 1 } },
        { id: 'salto', rotulo: 'Saltar / aterrissar', qp: ['saltar', 'salto', 'pular', 'aterrissagem'],
          efeitos: { tendinopatia_patelar: 1 } },
        { id: 'agachar_girar', rotulo: 'Agachar fundo / girar', qp: ['agachar', 'agachamento', 'girar', 'cocoras'],
          efeitos: { meniscal_traumatica: 0.6, dor_patelofemoral: 0.3 } },
        { id: 'corrida', rotulo: 'Correr (após alguns km / descidas)', qp: ['correr', 'corrida', 'apos alguns km', 'descida'],
          efeitos: { dor_lateral_corrida: 1, dor_patelofemoral: 0.3 } },
        { id: 'caminhar', rotulo: 'Caminhar longas distâncias / levantar da cadeira', qp: ['caminhar', 'levantar da cadeira', 'caminhada'],
          efeitos: { osteoartrite_joelho: 0.6 } }
      ] },
      { id: 'rigidez', texto: 'Rigidez ao levantar ou após repouso', tipo: 'unica', quando: 'sem_trauma', opcoes: [
        { id: 'curta', rotulo: 'Sim, menos de 30 minutos', qp: ['rigidez matinal', 'rigidez ao levantar', 'rigidez apos repouso'],
          efeitos: { osteoartrite_joelho: 1 } },
        { id: 'longa', rotulo: 'Mais de 30 min, com calor ou outras articulações', qp: ['rigidez prolongada', 'varias articulacoes', 'maos e joelhos inchados'],
          alerta: 'Rigidez prolongada com sinais inflamatórios: considerar artropatia inflamatória e encaminhamento médico.',
          efeitos: { osteoartrite_joelho: -0.6 } },
        { id: 'nao', rotulo: 'Não', qpNegado: ['rigidez'],
          efeitos: { osteoartrite_joelho: -0.3 } }
      ] }
    ],

    lombar: [
      { id: 'irradiacao', texto: 'Até onde vai a dor?', tipo: 'unica', sempre: true, opcoes: [
        { id: 'local', rotulo: 'Só lombar / nádega', qp: ['sem irradiacao', 'nao irradia', 'localizada', 'so na lombar'], qpNegado: ['irradiacao', 'irradia'],
          efeitos: { lombalgia_inespecifica: 0.8, dor_sacroiliaca_provocacao: 0.3, radiculopatia_lombossacra: -0.8 } },
        { id: 'coxa', rotulo: 'Desce até a coxa, sem passar do joelho', qp: ['ate a coxa', 'para a coxa', 'parte de tras da coxa'],
          efeitos: { lombalgia_inespecifica: 0.3, dor_sacroiliaca_provocacao: 0.4 } },
        { id: 'abaixo_joelho', rotulo: 'Abaixo do joelho, até pé / dedos', qp: ['abaixo do joelho', 'ate o pe', 'ate os dedos', 'perna toda', 'ate o tornozelo', 'ciatica', 'ciatalgia'],
          efeitos: { radiculopatia_lombossacra: 1.4, lombalgia_inespecifica: -0.3 } },
        { id: 'duas_pernas', rotulo: 'As duas pernas ao caminhar', qp: ['duas pernas', 'ambas as pernas', 'pernas pesadas'],
          efeitos: { estenose_lombar: 1.2 } }
      ] },
      { id: 'neuro', texto: 'Sintomas na perna', tipo: 'multipla', opcoes: [
        { id: 'parestesia', rotulo: 'Formigamento / dormência', qp: ['formigamento', 'dormencia', 'parestesia', 'adormecida'],
          efeitos: { radiculopatia_lombossacra: 0.8, estenose_lombar: 0.3 } },
        { id: 'fraqueza', rotulo: 'Fraqueza no pé ou na perna', qp: ['fraqueza', 'perda de forca', 'pe caindo', 'tropeca'],
          alerta: 'Fraqueza relatada: examinar miótomos e reflexos; perda progressiva de força é sinal de alerta.',
          efeitos: { radiculopatia_lombossacra: 0.8 } },
        { id: 'choque', rotulo: 'Choque / queimação descendo', qp: ['choque', 'queimacao', 'descarga eletrica'],
          efeitos: { radiculopatia_lombossacra: 0.8 } },
        { id: 'nenhum', rotulo: 'Nenhum', exclusiva: true, qpNegado: ['formigamento', 'dormencia', 'parestesia', 'fraqueza'],
          efeitos: { radiculopatia_lombossacra: -0.5 } }
      ] },
      { id: 'comportamento', texto: 'Como a dor se comporta?', tipo: 'multipla', opcoes: [
        { id: 'flexao', rotulo: 'Piora sentado / ao se inclinar para frente', qp: ['piora ao sentar', 'sentado', 'inclinar para frente', 'abaixar', 'tossir', 'espirrar'],
          efeitos: { radiculopatia_lombossacra: 0.4, lombalgia_inespecifica: 0.3 } },
        { id: 'claudicacao', rotulo: 'Piora andando ou em pé; melhora sentado ou inclinado', qp: ['melhora ao sentar', 'para de andar', 'precisa sentar', 'carrinho de supermercado', 'claudicacao'],
          efeitos: { estenose_lombar: 1.2 } },
        { id: 'extensao', rotulo: 'Piora ao arquear / estender a coluna', qp: ['extensao', 'arquear', 'inclinar para tras'],
          efeitos: { espondilolise_espondilolistese: 0.8, estenose_lombar: 0.3 } },
        { id: 'sacroiliaca', rotulo: 'Piora ao virar na cama / subir escada, aponta a nádega', qp: ['virar na cama', 'nadega', 'abaixo da cintura', 'sacro'],
          efeitos: { dor_sacroiliaca_provocacao: 0.8 } },
        { id: 'mecanica', rotulo: 'Melhora em movimento, piora parado', qp: ['melhora com movimento', 'piora parado', 'fim do dia'],
          efeitos: { lombalgia_inespecifica: 0.4 } }
      ] },
      { id: 'inicio', texto: 'Como começou?', tipo: 'unica', sempre: true, opcoes: [
        { id: 'esforco', rotulo: 'Após levantar peso / esforço', qp: ['levantar peso', 'pegar peso', 'carregar peso', 'esforco'],
          efeitos: { lombalgia_inespecifica: 0.6, radiculopatia_lombossacra: 0.3 } },
        { id: 'gradual', rotulo: 'Gradual, sem causa', qp: ['sem trauma', 'aos poucos', 'gradual', 'do nada', 'sem causa aparente'],
          efeitos: { lombalgia_inespecifica: 0.3, estenose_lombar: 0.3 } },
        { id: 'queda', rotulo: 'Queda ou dor súbita com osteoporose', qp: ['queda', 'caiu', 'osteoporose'],
          alerta: 'Queda/dor súbita com osteoporose ou idade avançada: considerar fratura por compressão antes de testes provocativos.',
          efeitos: { fratura_compressao_vertebral: 1.2 } },
        { id: 'cirurgia', rotulo: 'Após cirurgia lombar', qp: ['artrodese', 'discectomia', 'microdiscectomia', 'laminectomia', 'cirurgia na coluna'],
          efeitos: { pos_operatorio_lombar: 1.6 } },
        { id: 'gestacao', rotulo: 'Gestação / pós-parto', qp: ['gestacao', 'gravidez', 'gravida', 'pos parto', 'puerperio'],
          efeitos: { dor_sacroiliaca_provocacao: 1 } }
      ] },
      { id: 'episodios', texto: 'Episódios anteriores', tipo: 'unica', opcoes: [
        { id: 'primeiro', rotulo: 'Primeiro episódio', qp: ['primeira vez', 'primeiro episodio', 'nunca teve'],
          efeitos: {} },
        { id: 'recorrente', rotulo: 'Crises repetidas, "trava" com movimentos simples', qp: ['crises frequentes', 'episodios recorrentes', 'trava a lombar', 'toda hora trava'],
          efeitos: { instabilidade_lombar: 0.8, lombalgia_inespecifica: 0.3 } }
      ] }
    ]
    ,
    ombro: [
      { id: 'local', texto: 'Onde dói mais?', tipo: 'multipla', sempre: true, opcoes: [
        { id: 'lateral', rotulo: 'Lateral do braço (deltoide)', qp: ['lateral do braco', 'deltoide', 'lado do braco', 'lateral do ombro'], efeitos: { dor_ombro_relacionada_manguito: 1, ruptura_manguito_maior: 0.3 } },
        { id: 'topo', rotulo: 'Topo do ombro (acromioclavicular)', qp: ['topo do ombro', 'em cima do ombro', 'acromioclavicular', 'clavicula'], efeitos: { dor_acromioclavicular: 1.2 } },
        { id: 'anterior', rotulo: 'Frente do ombro', qp: ['frente do ombro', 'anterior do ombro', 'sulco bicipital'], efeitos: { tendinopatia_biceps_longa: 1, lesao_labral_slap: 0.3, dor_ombro_relacionada_manguito: 0.2 } },
        { id: 'profunda', rotulo: 'Profunda / difusa', qp: ['profunda', 'dentro do ombro', 'difusa'], efeitos: { capsulite_adesiva: 0.6, osteoartrite_glenoumeral: 0.5, lesao_labral_slap: 0.3 } },
        { id: 'posterior', rotulo: 'Atrás / escápula', qp: ['escapula', 'atras do ombro', 'posterior do ombro', 'omoplata'], efeitos: { dor_referida_cervical: 0.6, sindrome_escapula_crepitante: 0.3, neuropatia_supraescapular: 0.3 } },
        { id: 'pescoco', rotulo: 'Começa no pescoço e desce', qp: ['comeca no pescoco', 'desce do pescoco', 'vem do pescoco'], efeitos: { dor_referida_cervical: 1.2, dor_ombro_relacionada_manguito: -0.4 } }
      ] },
      { id: 'inicio', texto: 'Como começou?', tipo: 'unica', sempre: true, opcoes: [
        { id: 'gradual', rotulo: 'Gradual, sem trauma', qp: ['sem trauma', 'aos poucos', 'gradual', 'do nada', 'sem causa aparente'], efeitos: { dor_ombro_relacionada_manguito: 0.5, capsulite_adesiva: 0.5, osteoartrite_glenoumeral: 0.4, instabilidade_glenoumeral: -0.6, ruptura_peitoral_maior: -1, fratura_proximal_umero_pos_operatorio: -1 } },
        { id: 'carga', rotulo: 'Após aumento de carga / trabalho acima da cabeça', qp: ['acima da cabeca', 'aumento de carga', 'aumentou o treino', 'pintando', 'arremesso'], efeitos: { dor_ombro_relacionada_manguito: 0.8, tendinopatia_biceps_longa: 0.4, lesao_labral_slap: 0.3 } },
        { id: 'queda', rotulo: 'Queda / trauma', qp: ['queda', 'caiu', 'trauma', 'pancada'], efeitos: { ruptura_manguito_maior: 0.8, dor_acromioclavicular: 0.5, instabilidade_glenoumeral: 0.4, fratura_proximal_umero_pos_operatorio: 0.4 } },
        { id: 'luxacao', rotulo: 'O ombro saiu do lugar', qp: ['ombro saiu', 'luxou', 'luxacao', 'deslocou'], efeitos: { instabilidade_glenoumeral: 1.6, lesao_labral_slap: 0.4 } },
        { id: 'estalo_esforco', rotulo: 'Estalo em esforço (ex.: supino)', qp: ['supino', 'estalo no peito'], efeitos: { ruptura_peitoral_maior: 1.4, ruptura_manguito_maior: 0.3 } }
      ] },
      { id: 'mobilidade', texto: 'Movimento', tipo: 'unica', opcoes: [
        { id: 'rigido', rotulo: 'Rígido mesmo quando outra pessoa move o braço', qp: ['rigido', 'ombro congelado', 'nao gira', 'perda de rotacao externa'], efeitos: { capsulite_adesiva: 1.4, osteoartrite_glenoumeral: 0.8, dor_ombro_relacionada_manguito: -0.4 } },
        { id: 'ativo', rotulo: 'Limitado pela dor ou fraqueza; passivo preservado', qp: ['nao consegue levantar o braco'], efeitos: { dor_ombro_relacionada_manguito: 0.8, ruptura_manguito_maior: 0.6, capsulite_adesiva: -1 } },
        { id: 'completo', rotulo: 'Movimento completo, dor em certas posições', qp: [], efeitos: { dor_ombro_relacionada_manguito: 0.4, instabilidade_glenoumeral: 0.3, capsulite_adesiva: -1 } }
      ] },
      { id: 'forca', texto: 'Força para elevar / rodar o braço', tipo: 'unica', opcoes: [
        { id: 'fraqueza', rotulo: 'Fraqueza importante', qp: ['perda de forca', 'fraqueza para elevar', 'fraqueza no braco'], efeitos: { ruptura_manguito_maior: 1.2, dor_ombro_relacionada_manguito: 0.3, neuropatia_supraescapular: 0.4, amiotrofia_neuralgica: 0.3 } },
        { id: 'preservada', rotulo: 'Preservada ou limitada só pela dor', qp: [], efeitos: { ruptura_manguito_maior: -0.5 } }
      ] },
      { id: 'sintomas', texto: 'Outros sintomas', tipo: 'multipla', opcoes: [
        { id: 'noturna', rotulo: 'Dor à noite / ao deitar sobre o ombro', qp: ['dor noturna', 'acorda a noite', 'deitar sobre', 'deitar de lado'], efeitos: { dor_ombro_relacionada_manguito: 0.4, capsulite_adesiva: 0.5, osteoartrite_glenoumeral: 0.3 } },
        { id: 'arco', rotulo: 'Arco doloroso ao elevar', qp: ['arco doloroso', 'ao elevar o braco', 'elevar o braco'], efeitos: { dor_ombro_relacionada_manguito: 0.8 } },
        { id: 'instabilidade', rotulo: 'Apreensão / instabilidade / "braço morto"', qp: ['apreensao', 'instabilidade', 'braco morto'], efeitos: { instabilidade_glenoumeral: 1.2, lesao_labral_slap: 0.4 } },
        { id: 'clique', rotulo: 'Clique profundo / algo prendendo', qp: ['clique', 'prendendo', 'estalo dentro do ombro'], efeitos: { lesao_labral_slap: 0.8, osteoartrite_glenoumeral: 0.2 } },
        { id: 'crepitacao', rotulo: 'Crepitação', qp: ['crepitacao', 'rangido', 'areia'], efeitos: { osteoartrite_glenoumeral: 0.6, sindrome_escapula_crepitante: 0.5 } },
        { id: 'irradia', rotulo: 'Formigamento / dor abaixo do cotovelo', qp: ['ate a mao', 'abaixo do cotovelo', 'formigamento', 'dormencia'], efeitos: { dor_referida_cervical: 1, thoracic_outlet: 0.5 } },
        { id: 'polimialgia', rotulo: 'Rigidez matinal longa nos dois ombros / quadris', qp: ['ambos os ombros', 'os dois ombros', 'rigidez matinal prolongada'],
          alerta: 'Rigidez matinal prolongada bilateral em cinturas, sobretudo após os 50 anos: rastrear polimialgia reumática (avaliação médica).', efeitos: { polimialgia_reumatica_rastreamento: 1.4 } }
      ] }
    ],

    cotovelo: [
      { id: 'local', texto: 'Onde dói mais?', tipo: 'multipla', sempre: true, opcoes: [
        { id: 'lateral', rotulo: 'Lateral (epicôndilo lateral)', qp: ['lateral do cotovelo', 'lado de fora do cotovelo', 'epicondilo lateral', 'face lateral'], efeitos: { tendinopatia_lateral_cotovelo: 1.2, radial_tunnel: 0.4 } },
        { id: 'medial', rotulo: 'Medial (epicôndilo medial)', qp: ['medial do cotovelo', 'lado de dentro do cotovelo', 'epicondilo medial', 'epitroclea'], efeitos: { tendinopatia_medial_cotovelo: 1, instabilidade_ucl: 0.4, tunel_cubital: 0.3 } },
        { id: 'anterior', rotulo: 'Frente / prega do cotovelo', qp: ['frente do cotovelo', 'prega do cotovelo', 'fossa cubital'], efeitos: { ruptura_biceps_distal: 1, pronador_mediano: 0.3 } },
        { id: 'olecrano', rotulo: 'Ponta do cotovelo (olécrano)', qp: ['ponta do cotovelo', 'olecrano'], efeitos: { bursite_olecrano: 1 } },
        { id: 'antebraco', rotulo: 'Antebraço, abaixo do epicôndilo lateral', qp: ['antebraco'], efeitos: { radial_tunnel: 1, tendinopatia_lateral_cotovelo: 0.2 } }
      ] },
      { id: 'inicio', texto: 'Como começou?', tipo: 'unica', sempre: true, opcoes: [
        { id: 'gradual', rotulo: 'Gradual / uso repetitivo', qp: ['sem trauma', 'aos poucos', 'gradual', 'repetitivo'], efeitos: { tendinopatia_lateral_cotovelo: 0.5, tendinopatia_medial_cotovelo: 0.5, ruptura_biceps_distal: -1, fratura_cotovelo_pos_operatorio: -1 } },
        { id: 'estalo', rotulo: 'Estalo ao levantar peso com o cotovelo dobrado', qp: ['estalo', 'popeye'], efeitos: { ruptura_biceps_distal: 1.6 } },
        { id: 'queda', rotulo: 'Queda / trauma', qp: ['queda', 'caiu', 'trauma', 'pancada'], efeitos: { fratura_cotovelo_pos_operatorio: 0.6, rigidez_cotovelo_pos_traumatica: 0.5, instabilidade_ucl: 0.3 } },
        { id: 'imobilizacao', rotulo: 'Após imobilização / cirurgia', qp: ['gesso', 'imobilizacao', 'apos cirurgia', 'tala'], efeitos: { rigidez_cotovelo_pos_traumatica: 1.2 } }
      ] },
      { id: 'agravantes', texto: 'O que piora?', tipo: 'multipla', opcoes: [
        { id: 'preensao', rotulo: 'Segurar / apertar objetos, estender o punho', qp: ['segurar', 'apertar', 'xicara', 'mouse', 'chave de fenda'], efeitos: { tendinopatia_lateral_cotovelo: 1 } },
        { id: 'flexao_punho', rotulo: 'Flexionar o punho / pronar com força', qp: ['flexionar o punho', 'pronar'], efeitos: { tendinopatia_medial_cotovelo: 1, pronador_mediano: 0.3 } },
        { id: 'arremesso', rotulo: 'Arremessar', qp: ['arremesso', 'arremessar', 'lancar'], efeitos: { instabilidade_ucl: 1.2, tendinopatia_medial_cotovelo: 0.3 } },
        { id: 'apoiar', rotulo: 'Apoiar o cotovelo', qp: ['apoiar o cotovelo', 'apoiado'], efeitos: { bursite_olecrano: 0.6, tunel_cubital: 0.5 } },
        { id: 'dobrado', rotulo: 'Cotovelo dobrado por muito tempo (celular, dormir)', qp: ['cotovelo dobrado', 'celular', 'dormir com o braco dobrado'], efeitos: { tunel_cubital: 1 } }
      ] },
      { id: 'neuro', texto: 'Formigamento', tipo: 'multipla', opcoes: [
        { id: 'ulnar', rotulo: 'Anelar e mínimo', qp: ['anelar', 'minimo', 'quarto e quinto dedos', 'dedo minimo'], efeitos: { tunel_cubital: 1.4 } },
        { id: 'mediano', rotulo: 'Polegar, indicador e médio', qp: ['polegar', 'indicador', 'tres primeiros dedos'], efeitos: { pronador_mediano: 0.8 } },
        { id: 'fraqueza', rotulo: 'Fraqueza na mão', qp: ['fraqueza na mao', 'deixa cair'], efeitos: { tunel_cubital: 0.4, radial_tunnel: 0.3 } },
        { id: 'nenhum', rotulo: 'Nenhum', exclusiva: true, qpNegado: ['formigamento', 'dormencia'], efeitos: { tunel_cubital: -0.5, pronador_mediano: -0.5 } }
      ] },
      { id: 'sinais', texto: 'Sinais', tipo: 'multipla', opcoes: [
        { id: 'bolsa', rotulo: 'Inchaço na ponta do cotovelo', qp: ['bola no cotovelo', 'inchaco na ponta'], alerta: 'Bursa olecraniana quente, vermelha ou com febre: considerar bursite séptica e avaliação médica.', efeitos: { bursite_olecrano: 1.2 } },
        { id: 'extensao', rotulo: 'Perda de extensão / rigidez', qp: ['nao estica', 'rigidez', 'perda de extensao'], efeitos: { rigidez_cotovelo_pos_traumatica: 1, fratura_cotovelo_pos_operatorio: 0.3 } },
        { id: 'hematoma', rotulo: 'Hematoma na frente / "Popeye"', qp: ['hematoma', 'popeye'], efeitos: { ruptura_biceps_distal: 1.2 } }
      ] }
    ],

    punho_mao: [
      { id: 'local', texto: 'Onde está o sintoma?', tipo: 'multipla', sempre: true, opcoes: [
        { id: 'radial', rotulo: 'Lado do polegar do punho', qp: ['estiloide radial', 'lado do polegar', 'radial do punho'], efeitos: { dequervain: 1.2 } },
        { id: 'base_polegar', rotulo: 'Base do polegar', qp: ['base do polegar'], efeitos: { rizartrose: 1.2, dequervain: 0.4 } },
        { id: 'ulnar', rotulo: 'Lado do mindinho do punho', qp: ['lado do mindinho', 'ulnar do punho'], efeitos: { tfcc: 1.2 } },
        { id: 'dorso', rotulo: 'Dorso do punho', qp: ['dorso do punho', 'costas da mao'], efeitos: { instabilidade_escafolunar: 0.8, rigidez_punho_pos_traumatica: 0.3 } },
        { id: 'palma', rotulo: 'Palma / base dos dedos', qp: ['palma', 'base do dedo'], efeitos: { dedo_gatilho: 0.8, contratura_dupuytren: 0.6 } },
        { id: 'articulacoes', rotulo: 'Articulações dos dedos', qp: ['juntas dos dedos', 'articulacoes dos dedos', 'nodulos'], efeitos: { osteoartrite_interfalangica_mao: 1, rigidez_digital_pos_traumatica: 0.4 } },
        { id: 'dedos', rotulo: 'Dedos (formigamento, sem ponto de dor)', qp: ['formigamento nos dedos', 'dormencia nos dedos'], efeitos: { tunel_carpo: 0.6, radiculopatia_neuropatia_proximal: 0.3 } }
      ] },
      { id: 'inicio', texto: 'Como começou?', tipo: 'unica', sempre: true, opcoes: [
        { id: 'gradual', rotulo: 'Gradual, sem trauma', qp: ['sem trauma', 'aos poucos', 'gradual', 'do nada'], efeitos: { tunel_carpo: 0.3, rizartrose: 0.3, dequervain: 0.3, osteoartrite_interfalangica_mao: 0.3, instabilidade_escafolunar: -1, fratura_radio_distal_reabilitacao: -1 } },
        { id: 'queda', rotulo: 'Queda sobre a mão', qp: ['queda sobre a mao', 'caiu com a mao', 'caiu apoiando'], efeitos: { fratura_radio_distal_reabilitacao: 1, instabilidade_escafolunar: 1, tfcc: 0.5 } },
        { id: 'bolada', rotulo: 'Bolada / pancada na ponta do dedo', qp: ['bolada', 'ponta do dedo'], efeitos: { dedo_martelo_mao: 1.4, deformidade_boutonniere: 0.5 } },
        { id: 'pos_imobilizacao', rotulo: 'Após gesso / imobilização / cirurgia', qp: ['gesso', 'imobilizacao', 'apos cirurgia', 'tala'], efeitos: { rigidez_punho_pos_traumatica: 0.8, rigidez_digital_pos_traumatica: 0.6, fratura_radio_distal_reabilitacao: 0.6, pos_operatorio_tendao_mao: 0.6 } },
        { id: 'puerperio', rotulo: 'Pós-parto / cuidando de bebê', qp: ['pos parto', 'apos o parto', 'puerperio', 'bebe', 'amamentando'], efeitos: { dequervain: 1.2, instabilidade_escafolunar: -0.8 } }
      ] },
      { id: 'sintomas', texto: 'Sintomas', tipo: 'multipla', opcoes: [
        { id: 'mediano', rotulo: 'Formigamento: polegar, indicador e médio', qp: ['tres primeiros dedos', '3 primeiros dedos', 'polegar indicador e medio', 'indicador e medio'], efeitos: { tunel_carpo: 1.4 } },
        { id: 'noturno', rotulo: 'Acorda à noite e sacode a mão', qp: ['a noite', 'acorda', 'sacudir a mao', 'chacoalhar'], efeitos: { tunel_carpo: 1.2 } },
        { id: 'gatilho', rotulo: 'Dedo trava ao dobrar / estala', qp: ['dedo travou', 'gatilho', 'estalou ao dobrar', 'fica preso'], efeitos: { dedo_gatilho: 1.4 } },
        { id: 'corda', rotulo: 'Nódulo / corda na palma, dedo não estica', qp: ['corda na palma', 'nodulo na palma', 'dedo nao estica'], efeitos: { contratura_dupuytren: 1.4 } },
        { id: 'pinca', rotulo: 'Fraqueza de pinça / deixa cair objetos', qp: ['deixa cair', 'fraqueza na mao', 'perda de forca'], efeitos: { tunel_carpo: 0.4, rizartrose: 0.3 } },
        { id: 'pescoco', rotulo: 'Pescoço ou ombro mudam os sintomas', qp: ['pescoco', 'cervical'], efeitos: { radiculopatia_neuropatia_proximal: 1 } }
      ] },
      { id: 'agravantes', texto: 'O que piora?', tipo: 'multipla', opcoes: [
        { id: 'torcer', rotulo: 'Torcer pano / pinça com o polegar', qp: ['torcer pano', 'torcer roupa', 'pinca'], efeitos: { dequervain: 1, rizartrose: 0.5 } },
        { id: 'abrir_pote', rotulo: 'Abrir pote / girar chave', qp: ['abrir pote', 'girar chave', 'abrir garrafa'], efeitos: { rizartrose: 0.8, tfcc: 0.4 } },
        { id: 'apoiar', rotulo: 'Girar o antebraço / apoiar a mão', qp: ['apoiar a mao', 'girar a mao', 'flexao de braco'], efeitos: { tfcc: 1 } },
        { id: 'repetitivo', rotulo: 'Digitar / movimentos repetitivos', qp: ['digitar', 'computador', 'repetitivo', 'mouse'], efeitos: { tunel_carpo: 0.4, dequervain: 0.3 } }
      ] }
    ],

    quadril: [
      { id: 'local', texto: 'Onde dói mais?', tipo: 'multipla', sempre: true, opcoes: [
        { id: 'virilha', rotulo: 'Virilha', qp: ['virilha', 'inguinal'], efeitos: { osteoartrite_quadril: 1, fai_sindrome: 1, lesao_adutores: 0.5, fratura_estresse_colo_femur: 0.4 } },
        { id: 'lateral', rotulo: 'Lateral do quadril (trocânter)', qp: ['lateral do quadril', 'lado de fora do quadril', 'trocanter'], efeitos: { gtps: 1.4 } },
        { id: 'nadega', rotulo: 'Nádega profunda', qp: ['nadega', 'gluteo', 'gluteos'], efeitos: { deep_gluteal: 1, dor_referida_lombar_quadril: 0.5 } },
        { id: 'isquio', rotulo: 'Osso de sentar (ísquio)', qp: ['osso de sentar', 'isquio', 'tuberosidade isquiatica'], efeitos: { hamstring_proximal_neural: 1.2, lesao_isquiotibiais: 0.5 } },
        { id: 'coxa_lateral', rotulo: 'Coxa lateral com queimação / dormência', qp: ['queimacao na lateral da coxa', 'dormencia na lateral da coxa'], efeitos: { meralgia_parestetica: 1.4 } },
        { id: 'pubis', rotulo: 'Púbis / adutores', qp: ['pubis', 'adutores', 'pubalgia'], efeitos: { dor_inguinal_adutor: 1, lesao_adutores: 0.6 } }
      ] },
      { id: 'inicio', texto: 'Como começou?', tipo: 'unica', sempre: true, opcoes: [
        { id: 'gradual', rotulo: 'Gradual, sem trauma', qp: ['sem trauma', 'aos poucos', 'gradual', 'do nada'], efeitos: { osteoartrite_quadril: 0.4, fai_sindrome: 0.3, gtps: 0.4, lesao_adutores: -1, lesao_isquiotibiais: -1 } },
        { id: 'fisgada', rotulo: 'Fisgada em arrancada / chute', qp: ['fisgada', 'arrancada', 'chute', 'sprint'], efeitos: { lesao_adutores: 1, lesao_isquiotibiais: 1 } },
        { id: 'queda', rotulo: 'Queda', qp: ['queda', 'caiu'], alerta: 'Queda com dor para apoiar, sobretudo em idosos: excluir fratura do fêmur proximal antes de carga e testes.', efeitos: { fratura_quadril_pos_operatorio: 0.6 } },
        { id: 'treino', rotulo: 'Aumento de corrida / treino', qp: ['aumentou o treino', 'aumento de treino', 'aumentou a quilometragem'], alerta: 'Dor na virilha com aumento de carga de corrida: considerar fratura por estresse do colo femoral (dor ao apoiar, dor noturna).', efeitos: { fratura_estresse_colo_femur: 1, dor_inguinal_adutor: 0.4, gtps: 0.3 } }
      ] },
      { id: 'agravantes', texto: 'O que piora?', tipo: 'multipla', opcoes: [
        { id: 'meias', rotulo: 'Calçar meias / sapato, entrar no carro', qp: ['calcar meia', 'calcar meias', 'calcar sapato', 'entrar no carro', 'cortar unha'], efeitos: { osteoartrite_quadril: 1, fai_sindrome: 0.4 } },
        { id: 'sentado', rotulo: 'Ficar sentado / flexão profunda', qp: ['sentado', 'agachamento profundo'], efeitos: { fai_sindrome: 0.8, deep_gluteal: 0.5, hamstring_proximal_neural: 0.6 } },
        { id: 'deitar_lado', rotulo: 'Deitar sobre o lado', qp: ['deitar de lado', 'deitar sobre o lado', 'dormir de lado'], efeitos: { gtps: 1.2 } },
        { id: 'escada', rotulo: 'Subir escada / ficar em pé numa perna', qp: ['subir escada', 'numa perna so'], efeitos: { gtps: 0.6, osteoartrite_quadril: 0.3 } },
        { id: 'chutar', rotulo: 'Correr / chutar', qp: ['correr', 'chutar', 'corrida'], efeitos: { dor_inguinal_adutor: 0.6, lesao_adutores: 0.4 } },
        { id: 'apoio', rotulo: 'Pisar / apoiar o peso', qp: ['ao apoiar', 'ao pisar', 'mancando'], efeitos: { fratura_estresse_colo_femur: 0.8, osteoartrite_quadril: 0.3 } }
      ] },
      { id: 'outros', texto: 'Outros achados', tipo: 'multipla', opcoes: [
        { id: 'rigidez', rotulo: 'Rigidez matinal curta', qp: ['rigidez matinal', 'rigidez ao levantar'], efeitos: { osteoartrite_quadril: 0.8, rigidez_capsular_quadril: 0.4 } },
        { id: 'clique', rotulo: 'Clique / estalo na virilha', qp: ['estalo no quadril', 'clique'], efeitos: { fai_sindrome: 0.6 } },
        { id: 'lombar', rotulo: 'Dor lombar junto / desce abaixo do joelho', qp: ['dor lombar', 'abaixo do joelho', 'lombar'], efeitos: { dor_referida_lombar_quadril: 1.2 } },
        { id: 'nenhum', rotulo: 'Nenhum', exclusiva: true, efeitos: {} }
      ] }
    ],

    tornozelo_pe: [
      { id: 'local', texto: 'Onde dói mais?', tipo: 'multipla', sempre: true, opcoes: [
        { id: 'lateral', rotulo: 'Lateral do tornozelo', qp: ['lateral do tornozelo', 'lado de fora do tornozelo', 'maleolo lateral'], efeitos: { entorse_lateral_tornozelo: 1, instabilidade_cronica_tornozelo: 0.5 } },
        { id: 'sindesmose', rotulo: 'Acima do tornozelo, entre tíbia e fíbula', qp: ['acima do tornozelo'], efeitos: { lesao_sindesmose: 1.2 } },
        { id: 'aquiles', rotulo: 'Tendão de Aquiles', qp: ['aquiles', 'atras do calcanhar', 'tendao do calcanhar'], efeitos: { tendinopatia_aquiles: 1.2, ruptura_aquiles: 0.4 } },
        { id: 'calcanhar', rotulo: 'Embaixo do calcanhar', qp: ['embaixo do calcanhar', 'calcanhar', 'sola do pe', 'planta do pe'], efeitos: { dor_plantar_calcanhar: 1.4 } },
        { id: 'medial', rotulo: 'Medial do tornozelo / arco', qp: ['medial do tornozelo', 'maleolo medial', 'arco do pe'], efeitos: { tendinopatia_tibial_posterior: 1.2, tunel_tarsal_neural: 0.4 } },
        { id: 'halux', rotulo: 'Dedão / 1º metatarso', qp: ['dedao do pe', 'primeiro metatarso', 'halux', 'base do dedao'], efeitos: { hallux_rigidus_limitus: 1, hallux_valgus: 0.8, metatarsalgia_mecanica: 0.4 } },
        { id: 'antepe', rotulo: 'Planta do antepé (cabeça dos metatarsos)', qp: ['antepe', 'planta do antepe', 'cabeca dos metatarsos', 'sesamoide', 'embaixo do dedao'], efeitos: { metatarsalgia_mecanica: 1.2, instabilidade_placa_plantar_mtf: 0.6 } },
        { id: 'entre_dedos', rotulo: 'Entre os dedos (3º–4º)', qp: ['entre os dedos', 'terceiro e quarto'], efeitos: { neuroma_morton: 1.4 } },
        { id: 'quinto', rotulo: 'Lateral do antepé / 5º dedo', qp: ['quinto dedo', 'dedinho do pe', 'quinto metatarso'], efeitos: { bunionette_quinto_metatarso: 1.2 } },
        { id: 'panturrilha', rotulo: 'Panturrilha', qp: ['panturrilha'], efeitos: { lesao_muscular_panturrilha: 1.2 } }
      ] },
      { id: 'inicio', texto: 'Como começou?', tipo: 'unica', sempre: true, opcoes: [
        { id: 'entorse', rotulo: 'Entorse / virou o pé', qp: ['entorse', 'virou o pe', 'torceu o tornozelo', 'pisou em falso'], efeitos: { entorse_lateral_tornozelo: 1.2, lesao_sindesmose: 0.5, instabilidade_cronica_tornozelo: 0.4, dor_plantar_calcanhar: -0.6, hallux_rigidus_limitus: -0.5 } },
        { id: 'pedrada', rotulo: 'Estalo / "pedrada" na panturrilha ou Aquiles', qp: ['pedrada', 'chute na panturrilha', 'estalo no calcanhar'], efeitos: { ruptura_aquiles: 1.6, lesao_muscular_panturrilha: 1 } },
        { id: 'gradual', rotulo: 'Gradual, sem trauma', qp: ['sem trauma', 'aos poucos', 'gradual', 'do nada', 'sem causa aparente'], efeitos: { dor_plantar_calcanhar: 0.4, tendinopatia_aquiles: 0.4, tendinopatia_tibial_posterior: 0.4, hallux_rigidus_limitus: 0.4, metatarsalgia_mecanica: 0.4, neuroma_morton: 0.3, entorse_lateral_tornozelo: -1.2, lesao_sindesmose: -1 } },
        { id: 'treino', rotulo: 'Aumento de treino / corrida', qp: ['aumentou o treino', 'aumento de treino', 'comecou a correr'], efeitos: { tendinopatia_aquiles: 0.6, dor_plantar_calcanhar: 0.4, metatarsalgia_mecanica: 0.3 } },
        { id: 'pos_op', rotulo: 'Após fratura / cirurgia (tornozelo ou Aquiles)', qp: ['apos cirurgia', 'pos operatorio', 'osteossintese', 'placa e parafusos', 'tenorrafia'], efeitos: { fratura_tornozelo_pos_operatorio: 1, ruptura_aquiles_pos_operatorio: 0.8 } },
        { id: 'repetidas', rotulo: 'Entorses repetidas', qp: ['entorses repetidas', 'vive torcendo', 'torce com frequencia'], efeitos: { instabilidade_cronica_tornozelo: 1.4 } }
      ] },
      { id: 'apoio', texto: 'Após o trauma, conseguiu apoiar e dar quatro passos?', tipo: 'unica', quando: 'trauma', opcoes: [
        { id: 'sim', rotulo: 'Sim', qp: ['consegue apoiar', 'conseguiu apoiar'], efeitos: {} },
        { id: 'nao', rotulo: 'Não', qpNegado: ['apoiar'], alerta: 'Incapacidade de apoiar após trauma: aplicar regras de Ottawa e considerar radiografia.', efeitos: {} }
      ] },
      { id: 'comportamento', texto: 'Como se comporta?', tipo: 'multipla', opcoes: [
        { id: 'primeiros_passos', rotulo: 'Dor nos primeiros passos da manhã', qp: ['primeiros passos', 'ao levantar da cama', 'pela manha'], efeitos: { dor_plantar_calcanhar: 1.2, tendinopatia_aquiles: 0.5 } },
        { id: 'ponta_pe', rotulo: 'Piora na ponta dos pés / impulsão', qp: ['ponta do pe', 'ponta dos pes', 'impulsao'], efeitos: { hallux_rigidus_limitus: 0.8, tendinopatia_aquiles: 0.5, instabilidade_placa_plantar_mtf: 0.3 } },
        { id: 'sapato', rotulo: 'Piora com sapato apertado / salto; alivia ao tirar', qp: ['sapato apertado', 'salto alto', 'alivia ao tirar'], efeitos: { neuroma_morton: 1, hallux_valgus: 0.6, metatarsalgia_mecanica: 0.4 } },
        { id: 'falseio', rotulo: 'Falseio / torce com frequência', qp: ['falseou', 'torce com frequencia'], efeitos: { instabilidade_cronica_tornozelo: 1.2 } },
        { id: 'queimacao', rotulo: 'Queimação / formigamento na planta', qp: ['queimacao', 'formigamento na sola', 'dormencia nos pes'], efeitos: { tunel_tarsal_neural: 1, neuropatia_periferica: 0.8, neuroma_morton: 0.3 } },
        { id: 'arco', rotulo: 'Arco do pé abaixando', qp: ['arco caindo', 'pe achatando', 'pe chato'], efeitos: { tendinopatia_tibial_posterior: 1, pe_planovalgo_funcional: 0.6 } }
      ] },
      { id: 'deformidade', texto: 'Deformidades', tipo: 'multipla', opcoes: [
        { id: 'joanete', rotulo: 'Joanete (dedão desviado)', qp: ['joanete', 'dedao desviado'], efeitos: { hallux_valgus: 1.4 } },
        { id: 'dedao_duro', rotulo: 'Dedão duro / bico em cima da articulação', qp: ['dedao duro', 'calo dorsal', 'bico dorsal'], efeitos: { hallux_rigidus_limitus: 1.2 } },
        { id: 'garra', rotulo: 'Dedos em garra / martelo', qp: ['garra', 'martelo'], efeitos: { dedo_garra_pe: 0.8, dedo_martelo_pe: 0.8 } },
        { id: 'cruzando', rotulo: 'Dedo levantando / cruzando', qp: ['dedo levantando', 'dedo cruzando'], efeitos: { instabilidade_placa_plantar_mtf: 1.2 } },
        { id: 'nenhuma', rotulo: 'Nenhuma', exclusiva: true, efeitos: {} }
      ] }
    ],

    cervical: [
      { id: 'irradiacao', texto: 'Até onde vai a dor?', tipo: 'unica', sempre: true, opcoes: [
        { id: 'local', rotulo: 'Só pescoço / nuca', qp: ['sem irradiacao', 'nao irradia', 'so no pescoco'], efeitos: { dor_cervical_mecanica: 1, radiculopatia_cervical: -0.8 } },
        { id: 'escapula', rotulo: 'Até escápula / ombro', qp: ['escapula', 'ombro', 'trapezio'], efeitos: { dor_cervical_padrao_irradiado: 0.8, dor_cervical_mecanica: 0.3 } },
        { id: 'braco', rotulo: 'Braço abaixo do cotovelo / mão', qp: ['ate a mao', 'abaixo do cotovelo', 'desce para o braco', 'irradia para o braco'], efeitos: { radiculopatia_cervical: 1.4 } },
        { id: 'cabeca', rotulo: 'Sobe para a cabeça (um lado)', qp: ['dor de cabeca', 'cefaleia', 'sobe para a cabeca'], efeitos: { cefaleia_cervicogenica: 1.2 } }
      ] },
      { id: 'neuro', texto: 'Sintomas neurológicos', tipo: 'multipla', opcoes: [
        { id: 'parestesia', rotulo: 'Formigamento / dormência nos dedos', qp: ['formigamento', 'dormencia', 'parestesia'], efeitos: { radiculopatia_cervical: 1 } },
        { id: 'fraqueza', rotulo: 'Fraqueza no braço', qp: ['fraqueza no braco', 'perda de forca'], efeitos: { radiculopatia_cervical: 0.8 } },
        { id: 'mielopatia', rotulo: 'Mãos desajeitadas / desequilíbrio', qp: ['maos desajeitadas', 'derruba objetos', 'desequilibrio', 'dificuldade para abotoar'],
          alerta: 'Perda de destreza das mãos ou alteração de marcha: suspeita de mielopatia cervical — exame neurológico e encaminhamento.', efeitos: { mielopatia_cervical_suspeita: 1.6 } },
        { id: 'nenhum', rotulo: 'Nenhum', exclusiva: true, qpNegado: ['formigamento', 'dormencia', 'fraqueza'], efeitos: { radiculopatia_cervical: -0.5 } }
      ] },
      { id: 'inicio', texto: 'Como começou?', tipo: 'unica', sempre: true, opcoes: [
        { id: 'acordou', rotulo: 'Acordou com a dor / movimento brusco', qp: ['acordou com', 'dormiu de mau jeito', 'movimento brusco', 'torcicolo'], efeitos: { lesao_muscular_cervical_aguda: 1.2, dor_cervical_mecanica: 0.3 } },
        { id: 'chicote', rotulo: 'Acidente / efeito chicote', qp: ['acidente', 'colisao', 'chicote', 'batida de carro'], alerta: 'Trauma cervical: aplicar regra canadense da coluna cervical antes de mobilizar/testar.', efeitos: { dor_cervical_coordenacao_movimento: 1.4 } },
        { id: 'gradual', rotulo: 'Gradual / postura / trabalho', qp: ['computador', 'postura', 'aos poucos', 'gradual', 'sem trauma'], efeitos: { dor_cervical_mecanica: 0.8 } },
        { id: 'cirurgia', rotulo: 'Após cirurgia cervical', qp: ['artrodese', 'cirurgia cervical'], efeitos: { pos_operatorio_cervical: 1.6 } }
      ] },
      { id: 'comportamento', texto: 'Como se comporta?', tipo: 'multipla', opcoes: [
        { id: 'fim_dia', rotulo: 'Piora no fim do dia / no computador', qp: ['fim do dia', 'computador', 'celular'], efeitos: { dor_cervical_mecanica: 0.6 } },
        { id: 'reproduz_braco', rotulo: 'Mexer o pescoço reproduz os sintomas do braço', qp: ['piora ao virar o pescoco'], efeitos: { radiculopatia_cervical: 0.8 } },
        { id: 'cefaleia_mov', rotulo: 'Dor de cabeça piora com o pescoço', qp: ['piora com movimento do pescoco'], efeitos: { cefaleia_cervicogenica: 0.8 } },
        { id: 'rigidez', rotulo: 'Rigidez, não consegue virar', qp: ['nao consegue virar', 'rigidez', 'travado'], efeitos: { dor_cervical_mecanica: 0.4, lesao_muscular_cervical_aguda: 0.6 } }
      ] }
    ],

    coluna_toracica: [
      { id: 'local', texto: 'Onde dói?', tipo: 'multipla', sempre: true, opcoes: [
        { id: 'interescapular', rotulo: 'Entre as escápulas', qp: ['entre as escapulas', 'interescapular', 'meio das costas'], efeitos: { dor_toracica_musculoesqueletica: 1 } },
        { id: 'costelas', rotulo: 'Costelas (lateral)', qp: ['costela', 'costelas'], efeitos: { lesao_intercostal: 0.8, lesao_costal_traumatica: 0.5 } },
        { id: 'faixa', rotulo: 'Em faixa até a frente do tórax', qp: ['em faixa', 'cinturao', 'volta para a frente'], efeitos: { radiculopatia_toracica: 1.2, neuralgia_intercostal: 0.8 } }
      ] },
      { id: 'inicio', texto: 'Como começou?', tipo: 'unica', sempre: true, opcoes: [
        { id: 'postura', rotulo: 'Postura / trabalho sentado', qp: ['postura', 'computador', 'sentado'], efeitos: { dor_toracica_musculoesqueletica: 0.8 } },
        { id: 'pancada', rotulo: 'Pancada / queda no tórax', qp: ['pancada', 'queda', 'batida'], efeitos: { lesao_costal_traumatica: 1.2, fratura_costela_reabilitacao: 0.6 } },
        { id: 'tosse', rotulo: 'Tosse, espirro ou giro esportivo', qp: ['tosse', 'espirro', 'girar o tronco'], efeitos: { lesao_intercostal: 1 } },
        { id: 'subita_osteoporose', rotulo: 'Dor súbita com osteoporose', qp: ['osteoporose'], alerta: 'Dor torácica súbita com osteoporose: considerar fratura por compressão.', efeitos: { fratura_toracica_compressao: 1.2 } }
      ] },
      { id: 'comportamento', texto: 'Como se comporta?', tipo: 'multipla', opcoes: [
        { id: 'movimento', rotulo: 'Piora ao girar / inclinar o tronco', qp: ['girar', 'inclinar', 'movimento do tronco'], efeitos: { dor_toracica_musculoesqueletica: 0.8, lesao_intercostal: 0.4 } },
        { id: 'respiracao', rotulo: 'Piora ao respirar fundo / tossir', qp: ['respirar fundo', 'tossir'], efeitos: { lesao_intercostal: 0.6, lesao_costal_traumatica: 0.6 } },
        { id: 'pele', rotulo: 'Queimação / bolhas na pele', qp: ['vesiculas', 'bolhas', 'herpes'], alerta: 'Dor em faixa com vesículas: suspeita de herpes-zóster — avaliação médica.', efeitos: { neuralgia_intercostal: 1.4 } },
        { id: 'visceral', rotulo: 'Não muda com movimento; falta de ar, suor ou aperto no peito', qp: ['falta de ar', 'aperto no peito', 'suor frio'],
          alerta: 'Dor torácica sem relação mecânica, com dispneia/sudorese/aperto: encaminhar para avaliação médica imediata.', efeitos: { dor_visceral_toracica: 1.6 } }
      ] }
    ],

    atm: [
      { id: 'local', texto: 'Onde dói?', tipo: 'multipla', sempre: true, opcoes: [
        { id: 'musculos', rotulo: 'Músculos da face / têmpora', qp: ['tempora', 'masseter', 'rosto', 'face'], efeitos: { dtm_dolorosa_muscular: 1, cefaleia_atribuida_dtm: 0.4 } },
        { id: 'articulacao', rotulo: 'Na frente do ouvido (articulação)', qp: ['frente do ouvido', 'atm', 'articulacao da mandibula'], efeitos: { dtm_artralgia: 1.2 } },
        { id: 'dente_ouvido', rotulo: 'Dente ou dentro do ouvido', qp: ['dente', 'ouvido'], efeitos: { origem_dentaria_otologica: 1 } },
        { id: 'choque', rotulo: 'Choques na face, crises de segundos', qp: ['choque na face', 'choque no rosto'], alerta: 'Dor em choque, paroxística, desencadeada por toque leve: diferencial de neuralgia do trigêmeo — avaliação médica.', efeitos: { neuralgia_trigeminal_diferencial: 1.4 } }
      ] },
      { id: 'ruidos', texto: 'Ruídos na articulação', tipo: 'unica', opcoes: [
        { id: 'estalo', rotulo: 'Estalo ao abrir / fechar', qp: ['estalo', 'estalou', 'clique'], efeitos: { dtm_disco_com_reducao: 1.2 } },
        { id: 'crepitacao', rotulo: 'Crepitação / areia', qp: ['crepitacao', 'areia'], efeitos: { dtm_doenca_articular_degenerativa: 1.2 } },
        { id: 'parou', rotulo: 'Estalava, parou e não abre mais', qp: ['parou de estalar'], efeitos: { dtm_disco_sem_reducao_limitacao: 1.4 } },
        { id: 'nenhum', rotulo: 'Nenhum', qpNegado: ['estalo', 'ruido'], efeitos: { dtm_disco_com_reducao: -0.4 } }
      ] },
      { id: 'abertura', texto: 'Abertura da boca', tipo: 'unica', sempre: true, opcoes: [
        { id: 'normal', rotulo: 'Normal', qp: [], efeitos: { dtm_disco_sem_reducao_limitacao: -0.6 } },
        { id: 'limitada', rotulo: 'Limitada', qp: ['nao abre a boca', 'abre pouco', 'limitada'], efeitos: { dtm_disco_sem_reducao_limitacao: 0.8, dtm_dolorosa_muscular: 0.4 } },
        { id: 'trava_aberta', rotulo: 'Trava aberta / não fecha', qp: ['travou aberta', 'nao fecha a boca'], efeitos: { dtm_subluxacao: 1.6 } }
      ] },
      { id: 'comportamento', texto: 'Como se comporta?', tipo: 'multipla', opcoes: [
        { id: 'mastigar', rotulo: 'Piora ao mastigar', qp: ['mastigar', 'mastigacao'], efeitos: { dtm_artralgia: 0.6, dtm_dolorosa_muscular: 0.6 } },
        { id: 'bruxismo', rotulo: 'Aperta / range os dentes', qp: ['bruxismo', 'ranger os dentes', 'range os dentes', 'apertar os dentes', 'aperta os dentes'], efeitos: { dtm_dolorosa_muscular: 1 } },
        { id: 'cefaleia', rotulo: 'Dor de cabeça na têmpora', qp: ['dor de cabeca', 'cefaleia'], efeitos: { cefaleia_atribuida_dtm: 1 } },
        { id: 'pescoco', rotulo: 'Pescoço modifica a dor', qp: ['pescoco', 'cervical'], efeitos: { dor_orofacial_referida_cervical: 1 } }
      ] }
    ],

    cefaleia: [
      { id: 'carater', texto: 'Como é a dor?', tipo: 'unica', sempre: true, opcoes: [
        { id: 'aperto', rotulo: 'Aperto / pressão, em faixa', qp: ['aperto', 'pressao', 'em faixa'], efeitos: { fenotipo_tensional_triagem: 1.2 } },
        { id: 'latejante', rotulo: 'Latejante / pulsátil', qp: ['latejante', 'pulsatil', 'lateja'], efeitos: { fenotipo_migranoso_triagem: 1.2 } },
        { id: 'nuca', rotulo: 'Começa na nuca, de um lado', qp: ['comeca na nuca', 'da nuca para a cabeca', 'nuca'], efeitos: { cefaleia_cervicogenica_triagem: 1.2, neuralgia_occipital: 0.4 } },
        { id: 'choque', rotulo: 'Choques na nuca / couro cabeludo', qp: ['choque na nuca', 'choque na cabeca'], efeitos: { neuralgia_occipital: 1.4 } }
      ] },
      { id: 'associados', texto: 'Junto com a dor', tipo: 'multipla', opcoes: [
        { id: 'nausea', rotulo: 'Náusea / luz ou barulho incomodam', qp: ['nausea', 'enjoo', 'luz incomoda', 'fotofobia'], efeitos: { fenotipo_migranoso_triagem: 1 } },
        { id: 'aura', rotulo: 'Aura (alteração visual antes)', qp: ['aura', 'pontos brilhantes'], efeitos: { fenotipo_migranoso_triagem: 0.8 } },
        { id: 'pescoco', rotulo: 'Piora com movimento do pescoço', qp: ['movimento do pescoco', 'virar o pescoco'], efeitos: { cefaleia_cervicogenica_triagem: 1 } },
        { id: 'mandibula', rotulo: 'Dor na mandíbula / ao mastigar', qp: ['mandibula', 'mastigar'], efeitos: { cefaleia_atribuida_dtm_triagem: 1.2 } },
        { id: 'nasal', rotulo: 'Congestão nasal / dor na face', qp: ['sinusite', 'congestao nasal', 'nariz entupido'], efeitos: { cefaleia_rinossinusal_secundaria: 1.2 } },
        { id: 'nenhum', rotulo: 'Nenhum', exclusiva: true, efeitos: {} }
      ] },
      { id: 'medicacao', texto: 'Uso de analgésico', tipo: 'unica', opcoes: [
        { id: 'frequente', rotulo: '10 ou mais dias por mês', qp: ['todo dia', 'quase todo dia', 'analgesico todo dia'], alerta: 'Analgésico em ≥10–15 dias/mês: possível cefaleia por uso excessivo de medicação — orientar e encaminhar.', efeitos: { cefaleia_uso_excessivo_medicacao: 1.6 } },
        { id: 'ocasional', rotulo: 'Ocasional', qp: [], efeitos: { cefaleia_uso_excessivo_medicacao: -0.5 } }
      ] }
    ]
  };
  /* ---- Complementos (19/12/2026): opções para condições sem pergunta e para database/condicoes_ampliadas ----
   * novas: opções acrescentadas ao fim da pergunta; efeitos: pesos somados a opções existentes;
   * perguntas: perguntas novas acrescentadas ao fim da região. */
  const COMPLEMENTOS = {
    joelho: {
      novas: {
        local: [{ id: 'anserina', rotulo: 'Medial, abaixo da interlinha (pata de ganso)', qp: ['pata de ganso', 'anserina', 'abaixo da interlinha medial'], efeitos: { tendinopatia_bursite_anserina: 1.4, osteoartrite_joelho: 0.2 } }],
        inicio: [{ id: 'painel', rotulo: 'Pancada na frente da tíbia com joelho dobrado (painel, queda de joelho)', qp: ['painel', 'bateu o joelho no painel', 'joelho no painel do carro', 'caiu de joelho', 'queda sobre o joelho dobrado'], efeitos: { lesao_lcp: 1.4 } }],
        agravantes: [
          { id: 'hiperextensao', rotulo: 'Estender totalmente / ficar em pé com joelho travado', qp: ['estender o joelho', 'hiperextensao', 'joelho esticado'], efeitos: { sindrome_gordura_hoffa: 1.2 } },
          { id: 'ajoelhar', rotulo: 'Ajoelhar', qp: ['ajoelhar', 'ajoelhado'], efeitos: { osgood_schlatter: 0.6, sindrome_gordura_hoffa: 0.3, dor_patelofemoral: 0.3, tendinopatia_patelar: 0.2 } }
        ]
      },
      efeitos: {
        'local:posterior': { cisto_popliteo_baker: 0.8, lesao_lcp: 0.3 },
        'local:infrapatelar': { sindrome_gordura_hoffa: 0.6, osgood_schlatter: 0.6 },
        'inicio:pos_cirurgia': { fratura_planalto_tibial_pos_operatorio: 0.4 }
      },
      perguntas: [
        { id: 'achados', texto: 'Outros achados', tipo: 'multipla', opcoes: [
          { id: 'bola_posterior', rotulo: 'Volume / bola atrás do joelho', qp: ['bola atras do joelho', 'caroco atras do joelho', 'cisto de baker', 'cisto popliteo'],
            alerta: 'Panturrilha inchada, quente e dolorosa: excluir trombose venosa profunda ou ruptura do cisto antes de tratar.', efeitos: { cisto_popliteo_baker: 1.4 } },
          { id: 'plica', rotulo: 'Estalido doloroso medial à patela ao dobrar', qp: ['estalido medial', 'ressalto na patela', 'plica'], efeitos: { plica_sinovial_medial: 1.2, dor_patelofemoral: 0.2 } },
          { id: 'crescimento', rotulo: 'Adolescente em crescimento, calombo doloroso na tuberosidade da tíbia', qp: ['calombo abaixo do joelho', 'osgood', 'tuberosidade da tibia'], efeitos: { osgood_schlatter: 1.4 } },
          { id: 'nenhum', rotulo: 'Nenhum', exclusiva: true, efeitos: {} }
        ] },
        { id: 'neuro', texto: 'Formigamento ou fraqueza na perna', tipo: 'multipla', opcoes: [
          { id: 'medial_perna', rotulo: 'Face medial da perna / joelho (sem dor articular)', qp: ['formigamento na parte de dentro da perna', 'dormencia medial'], efeitos: { neuropatia_safeno: 1.2 } },
          { id: 'pe_caido', rotulo: 'Lateral da perna / dorso do pé, ou pé caído', qp: ['pe caido', 'tropeca', 'arrasta o pe', 'dormencia no dorso do pe'],
            alerta: 'Fraqueza de dorsiflexores (pé caído): exame neurológico; se progressiva ou súbita, encaminhar.', efeitos: { neuropatia_fibular_comum: 1.4 } },
          { id: 'nenhum', rotulo: 'Nenhum', exclusiva: true, qpNegado: ['formigamento', 'dormencia'], efeitos: { neuropatia_safeno: -0.5, neuropatia_fibular_comum: -0.5 } }
        ] }
      ]
    },
    lombar: {
      novas: { comportamento: [{ id: 'coccix', rotulo: 'Dor no cóccix ao sentar / ao levantar da cadeira', qp: ['coccix', 'dor no coccix', 'coccigodinia'], efeitos: { coccigodinia: 1.6, lombalgia_inespecifica: -0.3 } }] },
      efeitos: { 'inicio:queda': { coccigodinia: 0.4 }, 'inicio:gestacao': { coccigodinia: 0.2 } }
    },
    ombro: {
      novas: {
        sintomas: [
          { id: 'calcarea', rotulo: 'Dor súbita e muito intensa, sem trauma, que impede dormir', qp: ['calcificacao', 'tendinite calcarea', 'calcarea', 'dor subita e intensa'], efeitos: { tendinopatia_calcarea: 1.4, capsulite_adesiva: 0.2 } },
          { id: 'alada', rotulo: 'Escápula saliente (alada) ao empurrar ou elevar', qp: ['escapula alada', 'escapula saliente'], efeitos: { neuropatia_toracico_longo: 1, discinesia_escapular: 0.8 } },
          { id: 'ombro_caido', rotulo: 'Ombro caído / fraqueza do trapézio após cirurgia ou biópsia no pescoço', qp: ['ombro caido', 'biopsia no pescoco', 'cirurgia no pescoco', 'linfonodo'], efeitos: { neuropatia_acessorio_espinal: 1.4 } },
          { id: 'borda_medial', rotulo: 'Dor na borda medial da escápula', qp: ['borda medial da escapula', 'entre a escapula e a coluna'], efeitos: { neuropatia_dorsal_escapular: 0.8, dor_referida_cervical: 0.4, discinesia_escapular: 0.3 } }
        ]
      },
      efeitos: { 'local:posterior': { neuropatia_dorsal_escapular: 0.3, discinesia_escapular: 0.4 }, 'inicio:carga': { discinesia_escapular: 0.3 } }
    },
    cotovelo: {
      novas: {
        local: [{ id: 'triceps', rotulo: 'Atrás, logo acima do olécrano (tríceps)', qp: ['triceps', 'acima do olecrano'], efeitos: { tendinopatia_triceps_distal: 1.2, bursite_olecrano: 0.2 } }],
        agravantes: [{ id: 'extensao_carga', rotulo: 'Estender o cotovelo com carga (supino, mergulho, tríceps)', qp: ['mergulho', 'paralela', 'triceps testa', 'supino'], efeitos: { tendinopatia_triceps_distal: 1 } }]
      }
    },
    punho_mao: {
      novas: {
        inicio: [{ id: 'polegar_aberto', rotulo: 'Polegar forçado para fora (queda com bastão, bolada)', qp: ['polegar abriu', 'polegar para fora', 'polegar dobrou', 'esquiador', 'goleiro'], efeitos: { lesao_lcu_polegar: 1.6, instabilidade_escafolunar: -0.6 } }],
        sintomas: [
          { id: 'caroco', rotulo: 'Nódulo / cisto no punho', qp: ['caroco no punho', 'cisto no punho', 'bolinha no punho', 'ganglion', 'cisto sinovial'], efeitos: { cisto_sinovial_punho: 1.4 } },
          { id: 'estalo_ulnar', rotulo: 'Estalo no lado do mindinho ao girar o punho', qp: ['estalo no lado do mindinho', 'estala ao girar'], efeitos: { tendinopatia_ecu: 1, tfcc: 0.5 } }
        ],
        agravantes: [{ id: 'remo', rotulo: 'Remo / musculação, com rangido no antebraço', qp: ['remo', 'crepitacao no antebraco', 'rangido no antebraco'], efeitos: { sindrome_interseccao: 1.2, dequervain: 0.3 } }]
      },
      efeitos: {
        'local:dorso': { cisto_sinovial_punho: 0.5, sindrome_interseccao: 0.3 },
        'local:ulnar': { tendinopatia_ecu: 0.6 },
        'local:base_polegar': { lesao_lcu_polegar: 0.3 },
        'inicio:gradual': { lesao_lcu_polegar: -0.8 },
        'inicio:puerperio': { lesao_lcu_polegar: -0.5 }
      }
    },
    quadril: {
      novas: {
        agravantes: [{ id: 'elevar_perna', rotulo: 'Elevar a perna / flexionar o quadril contra resistência', qp: ['levantar a perna', 'elevar a perna'], efeitos: { tendinopatia_iliopsoas: 1, fai_sindrome: 0.3 } }],
        outros: [
          { id: 'ressalto', rotulo: 'Ressalto / estalo audível ao andar ou levantar a perna', qp: ['ressalto', 'quadril estala', 'estala ao andar', 'snapping'], efeitos: { ressalto_quadril: 1.4, tendinopatia_iliopsoas: 0.4 } },
          { id: 'coxa_frente', rotulo: 'Formigamento na frente da coxa / joelho cede por fraqueza', qp: ['frente da coxa formig', 'joelho cede', 'fraqueza no quadriceps'],
            alerta: 'Fraqueza do quadríceps com alteração sensitiva: exame neurológico (L3–L4 / nervo femoral).', efeitos: { neuropatia_femoral: 1.2, dor_referida_lombar_quadril: 0.3 } },
          { id: 'coxa_medial', rotulo: 'Dor ou formigamento na face interna da coxa', qp: ['parte interna da coxa', 'face interna da coxa'], efeitos: { neuropatia_obturatoria: 1, lesao_adutores: 0.3 } }
        ]
      },
      efeitos: {
        'local:virilha': { tendinopatia_iliopsoas: 0.5 },
        'local:isquio': { tendinopatia_isquiotibiais_proximal: 1 },
        'agravantes:sentado': { tendinopatia_isquiotibiais_proximal: 0.6 },
        'agravantes:chutar': { tendinopatia_iliopsoas: 0.4 }
      }
    },
    tornozelo_pe: {
      novas: {
        local: [
          { id: 'fibulares', rotulo: 'Atrás / abaixo do maléolo lateral', qp: ['atras do maleolo lateral', 'abaixo do maleolo lateral', 'fibulares'], efeitos: { tendinopatia_fibulares: 1.4 } },
          { id: 'frente', rotulo: 'Frente do tornozelo', qp: ['frente do tornozelo', 'peito do pe'], efeitos: { impacto_anterior_tornozelo: 1.2, limitacao_dorsiflexao_tornozelo_equinismo: 0.3 } },
          { id: 'seio_tarso', rotulo: 'Depressão lateral à frente do maléolo (seio do tarso)', qp: ['seio do tarso'], efeitos: { sindrome_seio_tarso: 1.4 } }
        ],
        comportamento: [
          { id: 'meia_ponta', rotulo: 'Dor atrás do tornozelo na ponta máxima (balé, chute)', qp: ['meia ponta', 'ponta maxima', 'bale'], efeitos: { impacto_posterior_tornozelo: 1.2 } },
          { id: 'agachar', rotulo: 'Dor na frente ao agachar / tornozelo não dobra', qp: ['ao agachar', 'nao dobra o tornozelo', 'subir rampa'], efeitos: { impacto_anterior_tornozelo: 0.8, limitacao_dorsiflexao_tornozelo_equinismo: 1 } },
          { id: 'osso_focal', rotulo: 'Dor no osso do meio do pé que piora a cada corrida', qp: ['dor no osso do pe', 'fratura por estresse', 'fratura de estresse'],
            alerta: 'Dor óssea focal em metatarso após aumento de carga: suspeita de fratura por estresse — reduzir carga e considerar imagem.', efeitos: { fratura_estresse_metatarso: 1.4, metatarsalgia_mecanica: 0.2 } },
          { id: 'dorso_formiga', rotulo: 'Formigamento no dorso do pé', qp: ['formigamento no dorso do pe', 'dormencia no dorso do pe'], efeitos: { fibular_superficial: 1.2 } },
          { id: 'primeiro_espaco', rotulo: 'Formigamento entre o hálux e o 2º dedo', qp: ['entre o dedao e o segundo dedo'], efeitos: { fibular_profundo: 1.2 } },
          { id: 'borda_lateral', rotulo: 'Formigamento na borda lateral do pé', qp: ['borda lateral do pe'], efeitos: { neuropatia_sural: 1.2 } }
        ],
        deformidade: [{ id: 'arco_alto', rotulo: 'Arco alto (pé cavo)', qp: ['pe cavo', 'arco alto'], efeitos: { pe_cavo_funcional: 1.4, instabilidade_cronica_tornozelo: 0.3, tendinopatia_fibulares: 0.3 } }]
      },
      efeitos: {
        'local:antepe': { sesamoidite: 0.5, fratura_estresse_metatarso: 0.3 },
        'local:halux': { sesamoidite: 0.2 },
        'local:lateral': { sindrome_seio_tarso: 0.3, tendinopatia_fibulares: 0.3 },
        'local:aquiles': { impacto_posterior_tornozelo: 0.3 },
        'inicio:treino': { fratura_estresse_metatarso: 0.6, sesamoidite: 0.2 },
        'inicio:repetidas': { impacto_anterior_tornozelo: 0.4, tendinopatia_fibulares: 0.3 },
        'comportamento:ponta_pe': { sesamoidite: 0.5 }
      }
    },
    cervical: {
      novas: {
        comportamento: [{ id: 'miofascial', rotulo: 'Pontos dolorosos no trapézio / levantador que irradiam ao apertar', qp: ['ponto gatilho', 'pontos gatilho', 'no trapezio', 'contratura no trapezio'], efeitos: { dor_miofascial_cervical: 1.2 } }],
        neuro: [{ id: 'craniocervical', rotulo: 'Tontura, visão dupla, dificuldade para engolir ou sintomas ao mover a cabeça', qp: ['visao dupla', 'dificuldade para engolir', 'tontura ao mexer o pescoco'],
          alerta: 'Possível insuficiência/instabilidade craniocervical (artrite reumatoide, síndrome de Down, trauma, pós-operatório): não mobilizar nem manipular; avaliação médica.', efeitos: { instabilidade_craniocervical: 1.6 } }]
      },
      efeitos: { 'irradiacao:escapula': { dor_miofascial_cervical: 0.4 }, 'inicio:gradual': { dor_miofascial_cervical: 0.3 } }
    },
    coluna_toracica: {
      novas: {
        local: [{ id: 'esterno', rotulo: 'Na frente, junto ao esterno', qp: ['junto ao esterno', 'esterno', 'costocondral'],
          alerta: 'Dor torácica anterior: confirme que a palpação reproduz a dor e exclua causa cardíaca/pulmonar antes de atribuir à costocondrite.', efeitos: { costocondrite: 1.4 } }]
      },
      efeitos: {
        'local:interescapular': { disfuncao_costovertebral: 0.5 },
        'local:costelas': { disfuncao_costovertebral: 0.4 },
        'comportamento:respiracao': { disfuncao_costovertebral: 0.5, costocondrite: 0.4 },
        'inicio:subita_osteoporose': { fratura_compressao_toracica_diferencial: 1 }
      }
    }
  };
  Object.entries(COMPLEMENTOS).forEach(([regiao, c]) => {
    const lista = Q[regiao]; if (!lista) return;
    const pergunta = id => lista.find(p => p.id === id);
    Object.entries(c.novas || {}).forEach(([pid, opcoes]) => {
      const p = pergunta(pid); if (!p) return;
      // "Nenhum"/exclusiva continua no fim da lista
      const fim = p.opcoes.findIndex(o => o.exclusiva);
      p.opcoes.splice(fim < 0 ? p.opcoes.length : fim, 0, ...opcoes);
    });
    Object.entries(c.efeitos || {}).forEach(([chave, efeitos]) => {
      const [pid, oid] = chave.split(':');
      const o = pergunta(pid)?.opcoes.find(x => x.id === oid); if (!o) return;
      o.efeitos = Object.assign({}, o.efeitos, efeitos);
    });
    (c.perguntas || []).forEach(p => { if (!pergunta(p.id)) lista.push(p); });
  });
  root.KineSysPerguntasCheck = Object.freeze(Q);
})(typeof window !== 'undefined' ? window : globalThis);
