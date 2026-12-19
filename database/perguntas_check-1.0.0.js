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
 * Opção pré-marcada pela QP não soma de novo: o texto da QP já foi pontuado.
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
          efeitos: { artrofibrose_joelho: 1 } }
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
  };
  root.KineSysPerguntasCheck = Object.freeze(Q);
})(typeof window !== 'undefined' ? window : globalThis);
