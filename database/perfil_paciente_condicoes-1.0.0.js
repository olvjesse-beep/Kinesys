/* KineSys — perfil clínico das condições (19/12/2026)
 * ---------------------------------------------------------------------------
 * Liga o CADASTRO (idade, sexo, profissão, esporte, comorbidades, cirurgias) e o
 * contexto da QP (trauma, tempo de queixa, achados da história) a cada condição
 * do banco. O profissional não precisa repetir na QP o que já está no cadastro.
 *
 * Campos (todos opcionais):
 *  idade:   [min, max] faixa em que a condição é mais frequente.
 *  sexo:    'f' | 'm' predominância epidemiológica (peso pequeno).
 *  trauma:  'exige' (lesão traumática / pós-trauma) | 'sem' (início tipicamente
 *           insidioso) | 'ambos'.
 *  curso:   'agudo' (< 6 semanas) | 'cronico' (≥ 3 meses).
 *  posOp:   true → só faz sentido com cirurgia relatada (cadastro ou QP).
 *  termos:  nomes técnicos, siglas e termos de laudo (o nome escrito na QP ativa).
 *  historia:[[termos], peso] achados de anamnese que sustentam a condição.
 *  ocupacoes / esportes: palavras-chave de exposição (cadastro ou QP).
 *  comorbidades: chaves do cadastro (diabetico, tabagista, hipertenso, corticoide).
 *  pesoComorbidade: peso quando a comorbidade é fator de risco forte (padrão 0,4).
 *
 * Prioridade de investigação, não probabilidade diagnóstica.
 */
(function (root) {
  'use strict';
  var H = function (termos, peso) { return [termos, peso || 0.4]; };
  var IMPACTO = ['corrida', 'correr', 'futebol', 'basquete', 'volei', 'handebol', 'salto', 'crossfit', 'atletismo'];
  var PIVO = ['futebol', 'futsal', 'basquete', 'handebol', 'volei', 'tenis', 'ski', 'lutas', 'jiu jitsu', 'judo'];
  var ACIMA_CABECA = ['natacao', 'volei', 'tenis', 'handebol', 'crossfit', 'musculacao', 'beach tennis', 'padel', 'arremesso'];
  var BRACAL = ['pedreiro', 'servente', 'carregador', 'estoquista', 'agricultor', 'mecanico', 'construcao', 'auxiliar de limpeza', 'diarista', 'faxineira', 'repositor', 'motorista de caminhao'];
  var MAO_REPETITIVA = ['digitador', 'digitadora', 'costureira', 'costureiro', 'manicure', 'cabeleireira', 'cabeleireiro', 'caixa', 'secretaria', 'programador', 'escritorio', 'computador', 'dentista', 'musico', 'cozinheira', 'cozinheiro', 'acougueiro'];
  var SENTADO = ['escritorio', 'computador', 'motorista', 'programador', 'secretaria', 'administrativo', 'telemarketing', 'home office', 'estudante', 'bancario'];
  var EM_PE = ['professor', 'professora', 'vendedor', 'vendedora', 'enfermeira', 'enfermeiro', 'tecnica de enfermagem', 'cozinheira', 'garcom', 'balconista', 'cabeleireira', 'seguranca', 'vigilante', 'carteiro'];

  var P = {
    /* ===================== JOELHO ===================== */
    osteoartrite_joelho: { idade: [50, 100], trauma: 'sem', curso: 'cronico',
      termos: ['osteoartrite', 'artrose', 'gonartrose', 'osteoartrose', 'artrose de joelho', 'desgaste articular', 'condropatia avancada', 'kellgren'],
      historia: [H(['rigidez matinal'], 0.6), H(['rigidez ao levantar', 'rigidez apos repouso', 'travado ao levantar'], 0.4), H(['crepitacao', 'estalos', 'rangido', 'areia'], 0.4), H(['bilateral', 'ambos os joelhos', 'os dois joelhos'], 0.3), H(['escadas', 'levantar da cadeira', 'caminhar longas distancias'], 0.3), H(['inchaco'], 0.2), H(['agachar', 'ajoelhar', 'caminhar', 'apos repouso'], 0.2)],
      ocupacoes: BRACAL.concat(['agricultor', 'faxineira']), comorbidades: [] },
    meniscal_traumatica: { trauma: 'ambos',
      termos: ['lesao meniscal', 'menisco', 'meniscopatia', 'rotura meniscal', 'ruptura meniscal', 'lesao degenerativa do menisco', 'alca de balde'],
      historia: [H(['interlinha', 'linha articular'], 0.6), H(['agarramento', 'agarra', 'prende', 'enrosca'], 0.5), H(['travou', 'bloqueou'], 0.5), H(['girar', 'rotacao', 'pivo', 'agachar', 'agachamento', 'cocoras'], 0.4), H(['parte medial', 'lado de dentro', 'parte interna', 'medial'], 0.3)],
      esportes: PIVO, ocupacoes: ['pedreiro', 'agricultor', 'mecanico', 'azulejista', 'eletricista'] },
    lesao_lca: { idade: [14, 45], trauma: 'exige', esportes: PIVO,
      termos: ['lca', 'ligamento cruzado anterior', 'lesao do cruzado', 'ruptura do lca', 'reconstrucao do lca'],
      historia: [H(['estalo', 'ouviu um estalo', 'pop'], 0.6), H(['falseou', 'falseio', 'joelho sai do lugar', 'instabilidade'], 0.6), H(['inchou na hora', 'inchou rapido', 'derrame', 'hemartrose'], 0.5), H(['pivo', 'girou', 'mudanca de direcao', 'aterrissagem'], 0.4)] },
    lesao_colateral: { trauma: 'exige', esportes: PIVO.concat(['lutas', 'ski']),
      termos: ['lcm', 'lcl', 'ligamento colateral', 'colateral medial', 'colateral lateral'],
      historia: [H(['valgo', 'pancada na lateral', 'trauma lateral', 'joelho para dentro'], 0.6), H(['dor medial apos trauma', 'dor no lado de dentro apos'], 0.3)] },
    ruptura_mecanismo_extensor: { idade: [35, 100], trauma: 'exige', curso: 'agudo',
      termos: ['ruptura do tendao quadricipital', 'ruptura do tendao patelar', 'mecanismo extensor'],
      historia: [H(['nao consegue estender', 'nao levanta a perna esticada', 'defeito palpavel', 'gap'], 0.8)] },
    fratura_planalto_tibial_pos_operatorio: { trauma: 'exige', posOp: true, termos: ['planalto tibial', 'plato tibial', 'fratura do planalto'] },
    lesao_muscular_quadriceps: { idade: [15, 45], trauma: 'exige', curso: 'agudo', esportes: ['futebol', 'futsal', 'atletismo', 'corrida', 'velocidade'],
      termos: ['estiramento do quadriceps', 'lesao muscular do quadriceps', 'reto femoral'],
      historia: [H(['chute', 'arrancada', 'sprint', 'pontada na coxa', 'fisgada na coxa'], 0.6), H(['coxa anterior', 'frente da coxa'], 0.4)] },
    dor_patelofemoral: { idade: [12, 45], sexo: 'f', trauma: 'sem', esportes: IMPACTO.concat(['ciclismo', 'musculacao', 'danca']),
      termos: ['dor patelofemoral', 'sindrome patelofemoral', 'condromalacia', 'condromalacia patelar', 'dpf'],
      historia: [H(['anterior', 'frente do joelho', 'ao redor da patela', 'atras da patela', 'retropatelar', 'peripatelar'], 0.5), H(['escadas', 'descer escada', 'agachar', 'agachamento'], 0.4), H(['sentado muito tempo', 'cinema', 'sinal do cinema', 'apos ficar sentado'], 0.6)] },
    tendinopatia_patelar: { idade: [14, 40], sexo: 'm', trauma: 'sem', esportes: ['volei', 'basquete', 'salto', 'futebol', 'handebol', 'atletismo', 'crossfit'],
      termos: ['tendinopatia patelar', 'tendinite patelar', 'joelho de saltador', 'jumper'],
      historia: [H(['abaixo da patela', 'polo inferior', 'tendao patelar', 'embaixo da rotula'], 0.6), H(['salto', 'saltar', 'pular', 'aterrissagem'], 0.5), H(['aquecido melhora', 'melhora ao aquecer'], 0.3)] },
    instabilidade_patelar: { idade: [10, 30], sexo: 'f', trauma: 'ambos',
      termos: ['luxacao patelar', 'subluxacao patelar', 'instabilidade patelar', 'luxacao da patela'],
      historia: [H(['patela saiu', 'rotula saiu', 'rotula deslocou', 'patela deslocou', 'saiu do lugar'], 0.8), H(['apreensao', 'medo de falsear'], 0.3)] },
    dor_lateral_corrida: { idade: [16, 55], trauma: 'sem', esportes: ['corrida', 'correr', 'ciclismo', 'trilha', 'maratona'],
      termos: ['banda iliotibial', 'trato iliotibial', 'sindrome do trato iliotibial', 'tbi'],
      historia: [H(['lateral', 'lado de fora', 'parte externa'], 0.4), H(['apos alguns km', 'depois de', 'descida', 'descer ladeira'], 0.4)] },
    artrofibrose_joelho: { trauma: 'ambos', curso: 'cronico', termos: ['artrofibrose', 'rigidez pos operatoria', 'perda de extensao apos cirurgia'],
      historia: [H(['nao estica', 'nao dobra', 'rigidez', 'perda de movimento'], 0.5), H(['apos cirurgia', 'pos operatorio', 'artroscopia', 'protese', 'reconstrucao'], 0.6)] },
    neuropatia_safeno: { termos: ['neuropatia do safeno', 'nervo safeno', 'safeno'] },
    neuropatia_fibular_comum: { termos: ['nervo fibular', 'neuropatia fibular', 'pe caido'], historia: [H(['pe caido', 'tropeca', 'arrasta o pe'], 0.6), H(['cruzar as pernas', 'perda de peso'], 0.3)] },

    /* ===================== LOMBAR ===================== */
    lombalgia_inespecifica: { idade: [18, 70], trauma: 'ambos',
      termos: ['lombalgia', 'lombalgia inespecifica', 'dor lombar inespecifica', 'lombalgia mecanica', 'dor lombar mecanica', 'lumbago'],
      historia: [H(['levantar peso', 'pegar peso', 'carregar peso', 'abaixar'], 0.4), H(['sem irradiacao', 'nao irradia', 'localizada'], 0.4), H(['sentado', 'em pe muito tempo', 'fim do dia'], 0.2)],
      ocupacoes: BRACAL.concat(SENTADO), esportes: ['musculacao', 'crossfit', 'golfe', 'remo'] },
    radiculopatia_lombossacra: { idade: [25, 65], trauma: 'ambos',
      termos: ['radiculopatia', 'ciatalgia', 'ciatica', 'lombociatalgia', 'hernia de disco', 'hernia discal', 'protrusao discal', 'extrusao discal'],
      historia: [H(['irradia', 'desce para a perna', 'abaixo do joelho', 'ate o pe', 'choque na perna'], 0.6), H(['formigamento', 'dormencia', 'parestesia'], 0.4), H(['piora ao sentar', 'tossir', 'espirrar'], 0.4)],
      ocupacoes: BRACAL.concat(['motorista']) },
    dor_sacroiliaca_provocacao: { idade: [18, 60], sexo: 'f', trauma: 'ambos',
      termos: ['sacroileite', 'disfuncao sacroiliaca', 'dor sacroiliaca', 'sacroiliaca', 'regiao sacral'],
      historia: [H(['nadega', 'gluteo', 'abaixo da cintura', 'covinha', 'sacro'], 0.4), H(['gestacao', 'gravidez', 'pos parto', 'puerperio'], 0.5), H(['queda sentada', 'caiu sentado'], 0.4)] },
    fratura_compressao_vertebral: { idade: [65, 100], sexo: 'f', trauma: 'ambos', comorbidades: ['corticoide'],
      termos: ['fratura vertebral', 'fratura por compressao', 'achatamento vertebral', 'osteoporose'],
      historia: [H(['osteoporose', 'osteopenia'], 0.6), H(['queda', 'abaixou e doeu', 'dor subita'], 0.3)] },
    pos_operatorio_lombar: { posOp: true, termos: ['artrodese lombar', 'discectomia', 'microdiscectomia', 'laminectomia', 'descompressao lombar'] },
    estenose_lombar: { idade: [60, 100], trauma: 'sem', curso: 'cronico',
      termos: ['estenose lombar', 'estenose do canal', 'canal estreito', 'claudicacao neurogenica'],
      historia: [H(['piora ao caminhar', 'para de andar', 'precisa sentar', 'claudicacao'], 0.6), H(['melhora ao sentar', 'melhora inclinando', 'carrinho de supermercado', 'flexao alivia'], 0.6), H(['ambas as pernas', 'pernas pesadas'], 0.3)] },
    espondilolise_espondilolistese: { idade: [10, 25], trauma: 'sem', esportes: ['ginastica', 'ginastica artistica', 'danca', 'balé', 'bale', 'futebol americano', 'levantamento de peso', 'volei', 'remo', 'cricket'],
      termos: ['espondilolise', 'espondilolistese', 'listese'],
      historia: [H(['extensao', 'inclinar para tras', 'arquear'], 0.5)] },
    instabilidade_lombar: { idade: [18, 50], trauma: 'ambos', curso: 'cronico',
      termos: ['instabilidade lombar', 'controle motor lombar'],
      historia: [H(['episodios recorrentes', 'trava a lombar', 'crises frequentes', 'falseia ao voltar da flexao'], 0.5)] },

    /* ===================== QUADRIL ===================== */
    osteoartrite_quadril: { idade: [50, 100], trauma: 'sem', curso: 'cronico',
      termos: ['coxartrose', 'artrose de quadril', 'osteoartrite de quadril', 'artrose do quadril', 'desgaste do quadril'],
      historia: [H(['virilha', 'inguinal'], 0.5), H(['calcar meia', 'calcar sapato', 'cortar unha', 'entrar no carro'], 0.6), H(['rigidez matinal'], 0.4), H(['mancando', 'claudica'], 0.3)] },
    fai_sindrome: { idade: [15, 45], trauma: 'sem', esportes: ['futebol', 'futsal', 'artes marciais', 'lutas', 'hoquei', 'danca', 'ballet', 'musculacao'],
      termos: ['impacto femoroacetabular', 'fai', 'came', 'pincer', 'lesao labral do quadril', 'labrum do quadril'],
      historia: [H(['virilha'], 0.4), H(['sentado muito tempo', 'agachamento profundo', 'flexao do quadril'], 0.4), H(['estalo no quadril', 'clique'], 0.3)] },
    gtps: { idade: [40, 75], sexo: 'f', trauma: 'sem',
      termos: ['bursite trocanterica', 'tendinopatia glutea', 'sindrome da dor trocanterica', 'trocanterite', 'tendinopatia do gluteo medio'],
      historia: [H(['lateral do quadril', 'lado de fora do quadril', 'trocanter'], 0.6), H(['deitar de lado', 'deitar sobre o lado', 'dormir de lado'], 0.6), H(['cruzar as pernas', 'subir escada', 'ficar em pe numa perna'], 0.3)] },
    fratura_quadril_pos_operatorio: { idade: [60, 100], posOp: true, termos: ['fratura de colo', 'fratura do femur', 'protese de quadril', 'artroplastia de quadril', 'dhs', 'haste femoral'] },
    lesao_adutores: { idade: [15, 40], sexo: 'm', trauma: 'exige', curso: 'agudo', esportes: ['futebol', 'futsal', 'hoquei', 'lutas'],
      termos: ['estiramento de adutor', 'lesao de adutor', 'distensao na virilha'], historia: [H(['chute', 'abertura', 'espacate', 'mudanca de direcao'], 0.5)] },
    lesao_isquiotibiais: { idade: [15, 45], trauma: 'exige', curso: 'agudo', esportes: ['futebol', 'futsal', 'atletismo', 'corrida', 'danca', 'velocidade'],
      termos: ['estiramento de isquiotibiais', 'lesao de posterior de coxa', 'distensao posterior da coxa'], historia: [H(['sprint', 'arrancada', 'fisgada atras da coxa', 'posterior da coxa'], 0.6)] },
    dor_referida_lombar_quadril: { idade: [30, 80], termos: [], historia: [H(['dor lombar', 'coluna', 'lombar'], 0.4)] },
    dor_inguinal_adutor: { idade: [15, 40], sexo: 'm', trauma: 'sem', esportes: ['futebol', 'futsal', 'hoquei', 'corrida'],
      termos: ['pubalgia', 'osteite pubica', 'groin pain', 'dor inguinal relacionada aos adutores'], historia: [H(['virilha', 'pubis', 'chute', 'abdominal inferior'], 0.4)] },
    fratura_estresse_colo_femur: { idade: [15, 40], sexo: 'f', trauma: 'sem', esportes: ['corrida', 'maratona', 'militar', 'atletismo'],
      termos: ['fratura por estresse', 'fratura de estresse do colo'], historia: [H(['aumento de volume de treino', 'aumentou a quilometragem', 'dor ao apoiar', 'dor noturna'], 0.5), H(['amenorreia', 'baixa ingesta', 'deficit energetico'], 0.5)] },
    rigidez_capsular_quadril: { idade: [40, 100], curso: 'cronico', termos: ['rigidez do quadril', 'capsulite do quadril'] },
    deep_gluteal: { idade: [25, 65], trauma: 'ambos', termos: ['sindrome do piriforme', 'piriforme', 'sindrome glutea profunda'],
      historia: [H(['sentado', 'carteira no bolso', 'nadega profunda'], 0.4), H(['dor glutea', 'gluteo', 'nadega'], 0.4)] },
    hamstring_proximal_neural: { idade: [20, 55], esportes: ['corrida', 'atletismo'], termos: ['tendinopatia proximal dos isquiotibiais'], historia: [H(['sentado', 'osso de sentar', 'isquio', 'tuberosidade isquiatica'], 0.6)] },
    meralgia_parestetica: { idade: [30, 70], termos: ['meralgia', 'meralgia parestesica', 'cutaneo femoral lateral'],
      historia: [H(['queimacao na lateral da coxa', 'dormencia na lateral da coxa', 'formigamento na lateral da coxa'], 0.8), H(['cinto', 'roupa apertada', 'gestacao', 'ganho de peso'], 0.3)] },
    neuropatia_femoral: { termos: ['neuropatia femoral', 'nervo femoral'] },
    neuropatia_obturatoria: { termos: ['neuropatia obturatoria', 'nervo obturatorio'] },

    /* ===================== TORNOZELO / PÉ ===================== */
    entorse_lateral_tornozelo: { trauma: 'exige', esportes: PIVO.concat(['trilha', 'corrida']),
      termos: ['entorse', 'entorse de tornozelo', 'torcao do tornozelo', 'lesao do lfta', 'ligamento talofibular'],
      historia: [H(['virou o pe', 'inversao', 'pisou em falso', 'torceu o tornozelo'], 0.6), H(['lateral', 'lado de fora', 'abaixo do maleolo lateral'], 0.3)] },
    lesao_sindesmose: { trauma: 'exige', esportes: ['futebol', 'futebol americano', 'ski', 'rugby', 'lutas'], termos: ['sindesmose', 'entorse alta'], historia: [H(['rotacao externa', 'acima do tornozelo', 'pe para fora'], 0.5)] },
    ruptura_aquiles: { idade: [30, 60], sexo: 'm', trauma: 'exige', curso: 'agudo', esportes: ['futebol', 'tenis', 'beach tennis', 'padel', 'basquete', 'volei', 'squash'],
      termos: ['ruptura do aquiles', 'ruptura do tendao de aquiles', 'rotura do aquiles'], historia: [H(['chute na panturrilha', 'pedrada', 'estalo', 'nao fica na ponta do pe'], 0.7)] },
    fratura_tornozelo_pos_operatorio: { trauma: 'exige', posOp: true, termos: ['fratura do tornozelo', 'fratura bimaleolar', 'fratura trimaleolar', 'fratura de maleolo'] },
    lesao_muscular_panturrilha: { idade: [30, 60], trauma: 'exige', curso: 'agudo', esportes: ['tenis', 'beach tennis', 'corrida', 'futebol', 'padel'],
      termos: ['lesao muscular da panturrilha', 'perna de tenista', 'estiramento da panturrilha'], historia: [H(['fisgada na panturrilha', 'pedrada na panturrilha', 'arrancada'], 0.6)] },
    ruptura_aquiles_pos_operatorio: { posOp: true, termos: ['tenorrafia do aquiles', 'sutura do aquiles', 'reparo do aquiles'] },
    dor_plantar_calcanhar: { idade: [35, 70], trauma: 'sem', ocupacoes: EM_PE, esportes: ['corrida', 'caminhada'],
      termos: ['fasciopatia plantar', 'fascite plantar', 'fasceite plantar', 'esporao', 'esporao de calcaneo', 'talalgia'],
      historia: [H(['primeiros passos', 'ao levantar da cama', 'pela manha', 'apos ficar sentado'], 0.7), H(['calcanhar', 'planta do pe', 'sola do pe'], 0.4)] },
    tendinopatia_tibial_posterior: { idade: [40, 80], sexo: 'f', trauma: 'sem', curso: 'cronico',
      termos: ['disfuncao do tibial posterior', 'tendinopatia do tibial posterior', 'pe plano adquirido'], historia: [H(['medial do tornozelo', 'atras do maleolo medial', 'arco caindo', 'pe achatando'], 0.6)] },
    neuroma_morton: { idade: [30, 65], sexo: 'f', trauma: 'sem', termos: ['neuroma de morton', 'morton', 'neuroma interdigital'],
      historia: [H(['entre os dedos', 'terceiro e quarto', 'pedra no sapato', 'choque nos dedos'], 0.7), H(['sapato apertado', 'salto alto', 'alivia ao tirar o sapato'], 0.5)] },
    tendinopatia_aquiles: { idade: [30, 65], trauma: 'sem', esportes: ['corrida', 'caminhada', 'futebol', 'tenis', 'beach tennis'],
      termos: ['tendinopatia do aquiles', 'tendinite do aquiles', 'tendinose do aquiles', 'tendinopatia aquilea', 'aquileia'],
      historia: [H(['rigidez matinal', 'rigidez ao levantar'], 0.5), H(['aumento de treino', 'subida', 'ladeira'], 0.3), H(['tendao', 'aquiles', 'atras do calcanhar'], 0.4)] },
    instabilidade_cronica_tornozelo: { trauma: 'ambos', curso: 'cronico', termos: ['instabilidade cronica do tornozelo', 'entorses de repeticao', 'entorse de repeticao', 'entorses repetidas', 'torce com frequencia'],
      historia: [H(['entorses repetidas', 'vive torcendo', 'torce com frequencia', 'falseia'], 0.7)] },
    neuropatia_periferica: { idade: [45, 100], comorbidades: ['diabetico'], termos: ['neuropatia periferica', 'neuropatia diabetica', 'pe diabetico'],
      historia: [H(['queimacao nos pes', 'dormencia nos pes', 'meia', 'ambos os pes'], 0.6)] },
    hallux_valgus: { idade: [30, 100], sexo: 'f', trauma: 'sem', curso: 'cronico', termos: ['halux valgo', 'hallux valgus', 'joanete'],
      historia: [H(['joanete', 'dedao desviado', 'calo na lateral do dedao', 'sapato aperta'], 0.7), H(['primeiro metatarso', 'dedao do pe', 'halux'], 0.3)] },
    hallux_rigidus_limitus: { idade: [35, 100], trauma: 'sem', curso: 'cronico', termos: ['halux rigido', 'hallux rigidus', 'halux limitus', 'artrose da 1a mtf', 'artrose do dedao'],
      historia: [H(['primeiro metatarso', 'dedao do pe', 'halux', 'primeira mtf', 'base do dedao'], 0.5), H(['ponta do pe', 'impulsao', 'subir na ponta', 'dobrar o dedao'], 0.5), H(['rigidez', 'calo dorsal', 'bico dorsal'], 0.3)] },
    dedo_martelo_pe: { idade: [40, 100], sexo: 'f', termos: ['dedo em martelo do pe'] },
    dedo_garra_pe: { idade: [40, 100], termos: ['dedo em garra'] },
    instabilidade_placa_plantar_mtf: { idade: [40, 80], sexo: 'f', termos: ['placa plantar', 'lesao da placa plantar', 'instabilidade da mtf'],
      historia: [H(['embaixo do segundo dedo', 'segundo metatarso', 'dedo levantando', 'dedo cruzando'], 0.7)] },
    metatarsalgia_mecanica: { idade: [30, 80], sexo: 'f', trauma: 'sem', ocupacoes: EM_PE, esportes: ['corrida', 'danca', 'ballet'],
      termos: ['metatarsalgia', 'sobrecarga do antepe', 'sesamoidite', 'dor nos sesamoides'],
      historia: [H(['planta do antepe', 'cabeca dos metatarsos', 'embaixo do dedao', 'sesamoide', 'antepe'], 0.6), H(['salto alto', 'andar descalco', 'piso duro'], 0.3), H(['primeiro metatarso', 'metatarso'], 0.3)] },
    bunionette_quinto_metatarso: { sexo: 'f', termos: ['bunionette', 'joanete do quinto', 'joanete de alfaiate'], historia: [H(['quinto dedo', 'dedinho do pe', 'lateral do antepe'], 0.6)] },
    pe_planovalgo_funcional: { termos: ['pe plano', 'pe chato', 'pe planovalgo'] },
    pe_cavo_funcional: { termos: ['pe cavo'] },
    limitacao_dorsiflexao_tornozelo_equinismo: { termos: ['equinismo', 'limitacao de dorsiflexao'] },
    tunel_tarsal_neural: { idade: [30, 70], termos: ['tunel do tarso', 'sindrome do tunel tarsal'], historia: [H(['queimacao na planta', 'formigamento na sola', 'medial do tornozelo'], 0.5)] },
    fibular_superficial: { termos: ['nervo fibular superficial'] },
    fibular_profundo: { termos: ['nervo fibular profundo', 'tunel tarsal anterior'] },
    neuropatia_sural: { termos: ['nervo sural'] },

    /* ===================== OMBRO ===================== */
    dor_ombro_relacionada_manguito: { idade: [35, 75], trauma: 'sem', ocupacoes: ['pintor', 'eletricista', 'pedreiro', 'cabeleireira', 'cabeleireiro', 'repositor', 'estoquista', 'professor'], esportes: ACIMA_CABECA,
      termos: ['tendinopatia do manguito', 'tendinite do supraespinal', 'tendinopatia do supraespinal', 'sindrome do impacto', 'impacto subacromial', 'bursite subacromial', 'dor relacionada ao manguito'],
      historia: [H(['elevar o braco', 'acima da cabeca', 'pentear', 'alcancar'], 0.4), H(['deitar sobre', 'deitar de lado', 'dormir sobre o ombro'], 0.3), H(['lateral do braco', 'deltoide'], 0.3)] },
    ruptura_manguito_maior: { idade: [55, 100], trauma: 'ambos',
      termos: ['ruptura do manguito', 'rotura do supraespinal', 'ruptura do supraespinal', 'lesao transfixante', 'ruptura completa do manguito'],
      historia: [H(['perda de forca', 'nao consegue levantar o braco', 'fraqueza para elevar'], 0.7), H(['queda', 'apos queda'], 0.3)] },
    instabilidade_glenoumeral: { idade: [14, 35], sexo: 'm', trauma: 'ambos', esportes: ['volei', 'handebol', 'natacao', 'jiu jitsu', 'lutas', 'rugby', 'basquete'],
      termos: ['luxacao de ombro', 'luxacao glenoumeral', 'instabilidade do ombro', 'bankart', 'subluxacao do ombro'],
      historia: [H(['ombro saiu', 'deslocou', 'saiu do lugar', 'apreensao', 'braco morto'], 0.8)] },
    fratura_proximal_umero_pos_operatorio: { idade: [55, 100], trauma: 'exige', posOp: true, termos: ['fratura do umero', 'fratura proximal do umero', 'fratura do colo do umero'] },
    ruptura_peitoral_maior: { idade: [20, 50], sexo: 'm', trauma: 'exige', curso: 'agudo', esportes: ['musculacao', 'supino'], termos: ['ruptura do peitoral'] },
    capsulite_adesiva: { idade: [40, 65], sexo: 'f', trauma: 'sem', curso: 'cronico', comorbidades: ['diabetico'], pesoComorbidade: 0.8,
      termos: ['capsulite adesiva', 'ombro congelado', 'capsulite'],
      historia: [H(['rigido', 'rigidez', 'travado', 'nao gira', 'perda de rotacao externa', 'nao consegue colocar a mao nas costas'], 0.6), H(['dor noturna', 'acorda a noite'], 0.3), H(['tireoide', 'hipotireoidismo'], 0.3)] },
    tendinopatia_biceps_longa: { idade: [30, 70], trauma: 'sem', esportes: ACIMA_CABECA, termos: ['tendinopatia do biceps', 'tenossinovite do biceps', 'cabeca longa do biceps'],
      historia: [H(['frente do ombro', 'anterior do ombro', 'sulco bicipital'], 0.5)] },
    lesao_labral_slap: { idade: [16, 40], esportes: ['volei', 'handebol', 'beisebol', 'tenis', 'natacao', 'crossfit'], termos: ['slap', 'lesao labral', 'labrum'], historia: [H(['clique profundo', 'estalo dentro do ombro', 'arremesso'], 0.5)] },
    dor_referida_cervical: { idade: [30, 75], termos: [], historia: [H(['pescoco', 'cervical'], 0.5)] },
    osteoartrite_glenoumeral: { idade: [60, 100], trauma: 'sem', curso: 'cronico', termos: ['artrose do ombro', 'artrose glenoumeral', 'omartrose'], historia: [H(['crepitacao', 'rigidez', 'rangido'], 0.4)] },
    dor_acromioclavicular: { idade: [18, 60], trauma: 'ambos', esportes: ['musculacao', 'supino', 'jiu jitsu', 'ciclismo'], termos: ['acromioclavicular', 'artrose ac', 'luxacao acromioclavicular', 'osteolise da clavicula'],
      historia: [H(['topo do ombro', 'em cima do ombro', 'acromioclavicular', 'cruzar o braco'], 0.6)] },
    polimialgia_reumatica_rastreamento: { idade: [50, 100], termos: ['polimialgia'], historia: [H(['ambos os ombros', 'cintura escapular e pelvica', 'rigidez matinal prolongada'], 0.5)] },
    thoracic_outlet: { idade: [20, 50], sexo: 'f', termos: ['desfiladeiro toracico', 'sindrome do desfiladeiro'] },
    neuropatia_dorsal_escapular: { termos: ['nervo dorsal da escapula'] },
    neuropatia_supraescapular: { esportes: ['volei'], termos: ['nervo supraescapular'] },
    neuropatia_toracico_longo: { termos: ['nervo toracico longo', 'escapula alada'] },
    neuropatia_acessorio_espinal: { termos: ['nervo acessorio'] },
    amiotrofia_neuralgica: { termos: ['parsonage turner', 'amiotrofia neuralgica'] },
    sindrome_escapula_crepitante: { termos: ['escapula crepitante'] },

    /* ===================== COTOVELO ===================== */
    tendinopatia_lateral_cotovelo: { idade: [35, 60], trauma: 'sem', ocupacoes: MAO_REPETITIVA.concat(BRACAL), esportes: ['tenis', 'beach tennis', 'padel', 'squash'],
      termos: ['epicondilalgia lateral', 'tendinopatia lateral do cotovelo', 'epicondilite lateral', 'cotovelo de tenista', 'epicondilite'],
      historia: [H(['lateral do cotovelo', 'lado de fora do cotovelo', 'epicondilo lateral'], 0.5), H(['segurar', 'apertar', 'xicara', 'mouse', 'chave de fenda', 'torcer'], 0.4)] },
    tendinopatia_medial_cotovelo: { idade: [35, 60], trauma: 'sem', ocupacoes: BRACAL, esportes: ['golfe', 'arremesso', 'musculacao', 'escalada'],
      termos: ['epicondilalgia medial', 'epicondilite medial', 'cotovelo de golfista', 'epitrocleite'], historia: [H(['medial do cotovelo', 'lado de dentro do cotovelo'], 0.5)] },
    instabilidade_ucl: { idade: [14, 35], esportes: ['beisebol', 'arremesso', 'handebol', 'dardo', 'volei'], termos: ['ligamento colateral ulnar', 'ucl'] },
    ruptura_biceps_distal: { idade: [35, 60], sexo: 'm', trauma: 'exige', curso: 'agudo', termos: ['ruptura do biceps distal'], historia: [H(['estalo', 'popeye', 'hematoma na prega'], 0.6)] },
    fratura_cotovelo_pos_operatorio: { trauma: 'exige', posOp: true, termos: ['fratura do cotovelo', 'fratura da cabeca do radio', 'fratura do olecrano'] },
    tunel_cubital: { idade: [30, 70], termos: ['sindrome do tunel cubital', 'neuropatia ulnar', 'tunel cubital'], historia: [H(['anelar e minimo', 'quarto e quinto dedos', 'dedo minimo', 'cotovelo dobrado'], 0.6)] },
    bursite_olecrano: { termos: ['bursite do olecrano', 'bursite olecraniana'], historia: [H(['bola no cotovelo', 'inchaco na ponta do cotovelo', 'apoiar o cotovelo'], 0.6)] },
    radial_tunnel: { termos: ['tunel radial', 'interosseo posterior'] },
    rigidez_cotovelo_pos_traumatica: { trauma: 'exige', curso: 'cronico', termos: ['rigidez do cotovelo'] },
    pronador_mediano: { termos: ['sindrome do pronador'] },

    /* ===================== PUNHO / MÃO ===================== */
    tunel_carpo: { idade: [40, 70], sexo: 'f', trauma: 'sem', ocupacoes: MAO_REPETITIVA, comorbidades: ['diabetico'],
      termos: ['sindrome do tunel do carpo', 'tunel do carpo', 'stc', 'neuropatia do mediano'],
      historia: [H(['tres primeiros dedos', '3 primeiros dedos', 'polegar indicador e medio', 'indicador e medio'], 0.7), H(['a noite', 'acorda', 'noturno'], 0.5), H(['sacudir a mao', 'chacoalhar'], 0.6), H(['formigamento', 'dormencia', 'parestesia'], 0.3), H(['gestacao', 'gravidez', 'hipotireoidismo', 'menopausa'], 0.3)] },
    dequervain: { idade: [25, 60], sexo: 'f', trauma: 'sem', ocupacoes: MAO_REPETITIVA,
      termos: ['de quervain', 'tenossinovite de de quervain', 'tenossinovite estenosante do primeiro compartimento'],
      historia: [H(['base do polegar', 'lado do polegar do punho', 'estiloide radial', 'radial do punho'], 0.5), H(['pos parto', 'puerperio', 'amamentando', 'carregar o bebe', 'bebe'], 0.7), H(['torcer pano', 'torcer roupa', 'pinca'], 0.4)] },
    fratura_radio_distal_reabilitacao: { trauma: 'exige', termos: ['fratura do radio distal', 'fratura de colles', 'fratura do punho'], historia: [H(['queda sobre a mao', 'caiu com a mao', 'gesso', 'imobilizacao'], 0.6)] },
    pos_operatorio_tendao_mao: { posOp: true, termos: ['tenorrafia', 'reparo de tendao flexor', 'reparo de tendao extensor'] },
    tfcc: { idade: [18, 60], trauma: 'ambos', termos: ['tfcc', 'fibrocartilagem triangular'], historia: [H(['lado do mindinho do punho', 'ulnar do punho', 'girar a mao', 'abrir pote', 'apoiar a mao'], 0.6)] },
    instabilidade_escafolunar: { idade: [18, 50], trauma: 'exige', termos: ['escafolunar', 'instabilidade escafolunar', 'lesao escafolunar'], historia: [H(['queda sobre a mao', 'caiu com a mao estendida', 'clunk', 'dorso do punho'], 0.6)] },
    rizartrose: { idade: [50, 100], sexo: 'f', trauma: 'sem', curso: 'cronico', termos: ['rizartrose', 'artrose trapeziometacarpica', 'artrose da base do polegar', 'artrose cmc'],
      historia: [H(['base do polegar'], 0.5), H(['abrir pote', 'pinca', 'girar chave', 'torcer pano'], 0.4)] },
    radiculopatia_neuropatia_proximal: { idade: [30, 70], termos: [], historia: [H(['pescoco', 'cervical', 'desce do pescoco'], 0.5)] },
    dedo_gatilho: { idade: [40, 70], sexo: 'f', trauma: 'sem', comorbidades: ['diabetico'], termos: ['dedo em gatilho', 'tenossinovite estenosante', 'gatilho'],
      historia: [H(['dedo trava', 'dedo travou', 'estala ao dobrar', 'fica preso dobrado', 'gatilho'], 0.7), H(['pela manha'], 0.2)] },
    contratura_dupuytren: { idade: [50, 100], sexo: 'm', comorbidades: ['diabetico', 'tabagista'], termos: ['dupuytren', 'contratura de dupuytren'], historia: [H(['corda na palma', 'nodulo na palma', 'dedo nao estica'], 0.7)] },
    rigidez_digital_pos_traumatica: { trauma: 'exige', curso: 'cronico', termos: ['rigidez digital'] },
    dedo_martelo_mao: { trauma: 'exige', termos: ['mallet finger', 'dedo em martelo'], historia: [H(['bolada na ponta do dedo', 'ponta do dedo caida'], 0.7)] },
    deformidade_boutonniere: { trauma: 'exige', termos: ['boutonniere', 'botoeira'] },
    osteoartrite_interfalangica_mao: { idade: [50, 100], sexo: 'f', trauma: 'sem', curso: 'cronico', termos: ['artrose das maos', 'nodulos de heberden', 'nodulos de bouchard', 'osteoartrite das maos'],
      historia: [H(['nodulos', 'juntas dos dedos', 'dedos deformados'], 0.5)] },
    rigidez_punho_pos_traumatica: { trauma: 'exige', curso: 'cronico', termos: ['rigidez do punho'] },

    /* ===================== CERVICAL ===================== */
    dor_cervical_mecanica: { idade: [18, 70], trauma: 'sem', ocupacoes: SENTADO.concat(['dentista', 'costureira', 'motorista']),
      termos: ['cervicalgia', 'dor cervical mecanica', 'cervicalgia mecanica', 'torcicolo', 'dor cervical postural'],
      historia: [H(['computador', 'celular', 'fim do dia', 'postura', 'trabalho sentado'], 0.4), H(['rigidez', 'nao consegue virar', 'virar o pescoco'], 0.3)] },
    radiculopatia_cervical: { idade: [35, 65], trauma: 'ambos', termos: ['radiculopatia cervical', 'cervicobraquialgia', 'hernia cervical', 'hernia de disco cervical'],
      historia: [H(['desce para o braco', 'irradia para o braco', 'ate a mao', 'choque no braco'], 0.6), H(['formigamento', 'dormencia', 'fraqueza no braco'], 0.4)] },
    mielopatia_cervical_suspeita: { idade: [50, 100], trauma: 'sem', curso: 'cronico', termos: ['mielopatia', 'mielopatia cervical'],
      historia: [H(['maos desajeitadas', 'derruba objetos', 'dificuldade para abotoar', 'desequilibrio', 'marcha'], 0.7)] },
    pos_operatorio_cervical: { posOp: true, termos: ['artrodese cervical', 'discectomia cervical', 'acdf'] },
    lesao_muscular_cervical_aguda: { trauma: 'ambos', curso: 'agudo', termos: ['torcicolo', 'distensao cervical', 'contratura cervical'], historia: [H(['acordou com', 'dormiu de mau jeito', 'movimento brusco'], 0.6)] },
    cefaleia_cervicogenica: { idade: [25, 65], sexo: 'f', termos: ['cefaleia cervicogenica'], historia: [H(['comeca na nuca', 'da nuca para a cabeca', 'um lado da cabeca', 'piora com movimento do pescoco'], 0.6)] },
    dor_cervical_padrao_irradiado: { termos: [], historia: [H(['irradia', 'escapula', 'ombro'], 0.3)] },
    dor_cervical_coordenacao_movimento: { trauma: 'exige', termos: ['whiplash', 'chicote', 'efeito chicote', 'lesao em chicote'],
      historia: [H(['acidente de carro', 'colisao', 'batida de carro', 'chicote', 'freada'], 0.7)] },
    instabilidade_craniocervical: { trauma: 'ambos', termos: ['instabilidade craniocervical', 'instabilidade atlantoaxial'] },

    /* ===================== COLUNA TORÁCICA ===================== */
    dor_toracica_musculoesqueletica: { idade: [18, 70], trauma: 'ambos', ocupacoes: SENTADO, termos: ['dorsalgia', 'dor toracica mecanica', 'dor nas costas alta'],
      historia: [H(['entre as escapulas', 'meio das costas', 'interescapular', 'postura'], 0.4), H(['piora ao girar', 'respirar fundo doi', 'movimento do tronco'], 0.3)] },
    lesao_costal_traumatica: { trauma: 'exige', termos: ['contusao costal'], historia: [H(['pancada nas costelas', 'queda sobre o torax'], 0.6)] },
    fratura_toracica_compressao: { idade: [65, 100], sexo: 'f', comorbidades: ['corticoide'], termos: ['fratura vertebral toracica', 'achatamento vertebral'], historia: [H(['osteoporose'], 0.5)] },
    fratura_costela_reabilitacao: { trauma: 'exige', termos: ['fratura de costela'] },
    lesao_intercostal: { trauma: 'ambos', esportes: ['remo', 'golfe', 'tenis', 'crossfit'], termos: ['distensao intercostal'], historia: [H(['tosse', 'espirro', 'girar o tronco'], 0.4)] },
    dor_visceral_toracica: { idade: [40, 100], termos: [] },
    radiculopatia_toracica: { termos: ['radiculopatia toracica'], historia: [H(['em faixa', 'cinturao', 'volta para a frente'], 0.6)] },
    fratura_compressao_toracica_diferencial: { idade: [65, 100], termos: [] },
    neuralgia_intercostal: { termos: ['neuralgia intercostal', 'herpes zoster', 'neuralgia pos herpetica'], historia: [H(['em faixa', 'queimacao', 'vesiculas'], 0.4)] },

    /* ===================== ATM ===================== */
    dtm_dolorosa_muscular: { idade: [18, 50], sexo: 'f', trauma: 'sem', termos: ['dtm', 'disfuncao temporomandibular', 'mialgia mastigatoria', 'bruxismo'],
      historia: [H(['apertar os dentes', 'ranger os dentes', 'bruxismo', 'estresse', 'acorda com a mandibula cansada'], 0.5)] },
    dtm_artralgia: { idade: [18, 55], sexo: 'f', termos: ['artralgia da atm'], historia: [H(['dor na frente do ouvido', 'ao abrir a boca', 'mastigar'], 0.4)] },
    dtm_disco_com_reducao: { idade: [15, 45], sexo: 'f', termos: ['deslocamento de disco com reducao'], historia: [H(['estalo ao abrir', 'clique na mandibula', 'estala a mandibula'], 0.6)] },
    dtm_disco_sem_reducao_limitacao: { idade: [15, 50], sexo: 'f', termos: ['deslocamento de disco sem reducao', 'closed lock'], historia: [H(['nao abre a boca', 'boca travada', 'parou de estalar e nao abre'], 0.7)] },
    dtm_doenca_articular_degenerativa: { idade: [40, 100], curso: 'cronico', termos: ['artrose da atm'], historia: [H(['crepitacao', 'areia na atm'], 0.5)] },
    dtm_subluxacao: { termos: ['subluxacao da atm', 'luxacao da mandibula'], historia: [H(['boca travou aberta', 'nao fecha a boca'], 0.8)] },

    /* ===================== CEFALEIA ===================== */
    fenotipo_tensional_triagem: { idade: [18, 65], termos: ['cefaleia tensional', 'cefaleia do tipo tensional'], historia: [H(['aperto', 'pressao', 'em faixa', 'bilateral', 'fim do dia', 'estresse'], 0.4)] },
    fenotipo_migranoso_triagem: { idade: [15, 55], sexo: 'f', termos: ['enxaqueca', 'migranea'], historia: [H(['pulsatil', 'latejante', 'nausea', 'luz incomoda', 'fotofobia', 'aura'], 0.5)] },
    cefaleia_uso_excessivo_medicacao: { termos: ['cefaleia por uso excessivo'], historia: [H(['analgesico todo dia', 'toma remedio quase todo dia'], 0.7)] }
  };

  root.KineSysPerfilCondicoes = Object.freeze(P);
})(typeof window !== 'undefined' ? window : globalThis);
