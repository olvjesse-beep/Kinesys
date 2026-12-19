'use strict';
// Cenários clínicos por região (19/12/2026): QP + cadastro (+ respostas de check) → hipótese esperada entre as 2 primeiras.
// Também confere a pré-marcação do check pela QP. Uso: node tests/radar_check_cenarios.test.cjs [--verbose]
const assert = require('node:assert/strict');
const { carregarMotor } = require('../tools/auditoria-radar/motor.cjs');
const m = carregarMotor();
const verbose = process.argv.includes('--verbose');
const R = (id, ...opcoes) => ({ id: 'check:' + id, opcoes });

// [região, QP, cadastro, respostas, hipótese esperada (top 2), pré-marcas esperadas ['pergunta:opção'], hipóteses proibidas]
const CENARIOS = [
  // JOELHO
  ['joelho', 'Gonalgia bilateral há 2 anos, rigidez matinal de 15 minutos, piora ao subir escadas.', { idade: 67 }, [], 'osteoartrite_joelho', ['rigidez:curta', 'agravantes:escadas'], ['lesao_lca']],
  ['joelho', 'Dor na parte medial do joelho há 6 meses, sem trauma, piora ao agachar e girar.', { idade: 58 }, [], 'meniscal_traumatica', ['local:medial', 'inicio:gradual'], ['lesao_lca', 'lesao_colateral']],
  ['joelho', 'Torci o joelho no futebol há 3 semanas, ouvi um estalo, inchou na hora e agora falseia.', { idade: 24, esporte: 'futebol' }, [], 'lesao_lca', ['derrame:imediato', 'mecanicos:falseio'], []],
  ['joelho', 'Dor na frente do joelho ao descer escadas e ao ficar muito tempo sentada.', { idade: 22, sexo: 'feminino' }, [], 'dor_patelofemoral', ['local:anterior'], ['osteoartrite_joelho']],
  ['joelho', 'Dor logo abaixo da patela ao saltar, joga vôlei.', { idade: 20, esporte: 'volei' }, [], 'tendinopatia_patelar', ['local:infrapatelar', 'agravantes:salto'], []],
  ['joelho', 'Dor lateral no joelho ao correr, começa após 5 km.', { idade: 35, esporte: 'corrida' }, [], 'dor_lateral_corrida', [], []],
  ['joelho', 'Dor no joelho há 4 meses.', { idade: 58 }, [R('joelho:local', 'medial'), R('joelho:mecanicos', 'agarramento')], 'meniscal_traumatica', [], []],
  // LOMBAR
  ['lombar', 'Lombalgia há 3 dias após levantar peso, sem irradiação.', { idade: 35 }, [], 'lombalgia_inespecifica', ['irradiacao:local', 'inicio:esforco'], ['radiculopatia_lombossacra']],
  ['lombar', 'Dor lombar irradiando para a perna esquerda até o pé, com formigamento, piora ao sentar.', { idade: 42 }, [], 'radiculopatia_lombossacra', ['irradiacao:abaixo_joelho', 'neuro:parestesia'], []],
  ['lombar', 'Dor lombar há 1 ano, dor nas duas pernas ao caminhar, melhora ao sentar.', { idade: 72 }, [], 'estenose_lombar', ['irradiacao:duas_pernas', 'comportamento:claudicacao'], []],
  ['lombar', 'Dor lombar há 2 semanas.', { idade: 45 }, [R('lombar:irradiacao', 'abaixo_joelho'), R('lombar:neuro', 'parestesia')], 'radiculopatia_lombossacra', [], []],
  ['lombar', 'Dor na região sacral e nádega direita desde a gestação, piora ao virar na cama.', { idade: 31, sexo: 'feminino' }, [], 'dor_sacroiliaca_provocacao', ['inicio:gestacao'], []],
  // OMBRO
  ['ombro', 'Dor no ombro ao elevar o braço acima da cabeça há 2 meses, pintor.', { idade: 48, ocupacao: 'pintor' }, [], 'dor_ombro_relacionada_manguito', ['sintomas:arco'], ['instabilidade_glenoumeral']],
  ['ombro', 'Dor no ombro há 4 meses, rígido, dor noturna.', { idade: 52, sexo: 'feminino', comorbidades: { diabetico: true } }, [], 'capsulite_adesiva', ['mobilidade:rigido', 'sintomas:noturna'], []],
  ['ombro', 'O ombro saiu do lugar jogando handebol, agora tem medo de levantar o braço.', { idade: 19, esporte: 'handebol' }, [], 'instabilidade_glenoumeral', ['inicio:luxacao'], ['capsulite_adesiva']],
  ['ombro', 'Dor no topo do ombro ao cruzar o braço, faz supino.', { idade: 30, esporte: 'musculacao' }, [], 'dor_acromioclavicular', ['local:topo'], []],
  ['ombro', 'Dor no ombro há 3 meses.', { idade: 66 }, [R('ombro:forca', 'fraqueza'), R('ombro:inicio', 'queda')], 'ruptura_manguito_maior', [], []],
  // COTOVELO
  ['cotovelo', 'Dor na face lateral do cotovelo ao segurar objetos, digitadora.', { idade: 44, ocupacao: 'digitadora' }, [], 'tendinopatia_lateral_cotovelo', ['local:lateral', 'agravantes:preensao'], []],
  ['cotovelo', 'Dor no lado de dentro do cotovelo, joga golfe.', { idade: 50, esporte: 'golfe' }, [], 'tendinopatia_medial_cotovelo', ['local:medial'], []],
  ['cotovelo', 'Formigamento no anelar e mínimo, piora com o cotovelo dobrado usando o celular.', { idade: 40 }, [], 'tunel_cubital', ['neuro:ulnar'], []],
  ['cotovelo', 'Senti um estalo na frente do cotovelo ao levantar uma caixa, ficou roxo.', { idade: 45, sexo: 'masculino' }, [], 'ruptura_biceps_distal', ['inicio:estalo'], []],
  // PUNHO / MÃO
  ['punho_mao', 'Formigamento nos 3 primeiros dedos à noite, acorda e sacode a mão.', { idade: 50, sexo: 'feminino' }, [], 'tunel_carpo', ['sintomas:mediano', 'sintomas:noturno'], []],
  ['punho_mao', 'Dor na base do polegar ao torcer pano, 3 semanas após o parto.', { idade: 29, sexo: 'feminino' }, [], 'dequervain', ['inicio:puerperio', 'agravantes:torcer'], ['instabilidade_escafolunar']],
  ['punho_mao', 'Dor na base do polegar ao abrir pote, há 2 anos.', { idade: 64, sexo: 'feminino' }, [], 'rizartrose', ['local:base_polegar', 'agravantes:abrir_pote'], []],
  ['punho_mao', 'O dedo trava ao dobrar e estala pela manhã.', { idade: 55, comorbidades: { diabetico: true } }, [], 'dedo_gatilho', ['sintomas:gatilho'], []],
  ['punho_mao', 'Dor no lado do mindinho do punho ao girar a mão e apoiar.', { idade: 28 }, [], 'tfcc', ['local:ulnar', 'agravantes:apoiar'], []],
  // QUADRIL
  ['quadril', 'Dor na virilha ao calçar meias e entrar no carro, há 1 ano.', { idade: 67 }, [], 'osteoartrite_quadril', ['local:virilha', 'agravantes:meias'], []],
  ['quadril', 'Dor na lateral do quadril ao deitar de lado, há 5 meses.', { idade: 55, sexo: 'feminino' }, [], 'gtps', ['local:lateral', 'agravantes:deitar_lado'], []],
  ['quadril', 'Dor na virilha ao ficar sentado muito tempo e ao agachar fundo, joga futebol.', { idade: 24, esporte: 'futebol' }, [], 'fai_sindrome', ['local:virilha'], ['osteoartrite_quadril']],
  ['quadril', 'Queimação e dormência na lateral da coxa, usa cinto apertado.', { idade: 45 }, [], 'meralgia_parestetica', ['local:coxa_lateral'], []],
  // TORNOZELO / PÉ
  ['tornozelo_pe', 'Dor no calcanhar nos primeiros passos da manhã há 3 meses.', { idade: 48 }, [], 'dor_plantar_calcanhar', ['local:calcanhar', 'comportamento:primeiros_passos'], []],
  ['tornozelo_pe', 'Entorse de tornozelo há 2 dias, virou o pé, dor lateral, consegue apoiar.', { idade: 26 }, [], 'entorse_lateral_tornozelo', ['inicio:entorse'], []],
  ['tornozelo_pe', 'Dor no primeiro metatarso há 2 meses, piora ao subir na ponta dos pés.', { idade: 52 }, [], 'hallux_rigidus_limitus', ['local:halux', 'comportamento:ponta_pe'], ['entorse_lateral_tornozelo']],
  ['tornozelo_pe', 'Dor entre o terceiro e quarto dedos, parece uma pedra no sapato, alivia ao tirar o sapato.', { idade: 46, sexo: 'feminino' }, [], 'neuroma_morton', ['local:entre_dedos', 'comportamento:sapato'], []],
  ['tornozelo_pe', 'Dor no tendão de Aquiles ao correr, rigidez matinal.', { idade: 40, esporte: 'corrida' }, [], 'tendinopatia_aquiles', ['local:aquiles'], ['ruptura_aquiles_pos_operatorio']],
  ['tornozelo_pe', 'Joanete no pé direito, dói com sapato apertado.', { idade: 58, sexo: 'feminino' }, [], 'hallux_valgus', ['deformidade:joanete'], []],
  ['tornozelo_pe', 'Torce o tornozelo com frequência, entorses repetidas há anos.', { idade: 30 }, [], 'instabilidade_cronica_tornozelo', ['inicio:repetidas'], []],
  // CERVICAL
  ['cervical', 'Dor cervical há 2 semanas, trabalha no computador, piora no fim do dia.', { idade: 34, ocupacao: 'programador' }, [], 'dor_cervical_mecanica', ['comportamento:fim_dia'], ['radiculopatia_cervical']],
  ['cervical', 'Dor no pescoço que desce para o braço até a mão com formigamento.', { idade: 46 }, [], 'radiculopatia_cervical', ['irradiacao:braco', 'neuro:parestesia'], []],
  ['cervical', 'Acordou com torcicolo, não consegue virar o pescoço.', { idade: 30 }, [], 'lesao_muscular_cervical_aguda', ['inicio:acordou'], []],
  // TORÁCICA
  ['coluna_toracica', 'Dor entre as escápulas, trabalha sentado, piora ao girar o tronco.', { idade: 38 }, [], 'dor_toracica_musculoesqueletica', ['local:interescapular'], []],
  // ATM
  ['atm', 'Dor na mandíbula ao mastigar, range os dentes à noite.', { idade: 32, sexo: 'feminino' }, [], 'dtm_dolorosa_muscular', ['comportamento:bruxismo'], []],
  ['atm', 'A mandíbula estala ao abrir a boca.', { idade: 25, sexo: 'feminino' }, [], 'dtm_disco_com_reducao', ['ruidos:estalo'], []],
  // CEFALEIA
  ['cefaleia', 'Dor de cabeça latejante com náusea e a luz incomoda.', { idade: 30, sexo: 'feminino' }, [], 'fenotipo_migranoso_triagem', ['carater:latejante', 'associados:nausea'], []],
  ['cefaleia', 'Dor de cabeça em aperto, em faixa, no fim do dia.', { idade: 40 }, [], 'fenotipo_tensional_triagem', ['carater:aperto'], []],
  // CONDIÇÕES AMPLIADAS E COBERTURA COMPLETA (19/12/2026)
  ['joelho', 'Dor na pata de ganso ao subir escada, há 3 meses.', { idade: 62, sexo: 'feminino' }, [], 'tendinopatia_bursite_anserina', ['local:anserina'], ['lesao_lca']],
  ['joelho', 'Dor abaixo do joelho com calombo na tuberosidade da tíbia, joga basquete.', { idade: 13, esporte: 'basquete' }, [], 'osgood_schlatter', [], ['osteoartrite_joelho']],
  ['joelho', 'Bola atrás do joelho que incomoda ao dobrar.', { idade: 64 }, [], 'cisto_popliteo_baker', ['achados:bola_posterior'], []],
  ['joelho', 'Bateu o joelho no painel do carro, dor atrás do joelho.', { idade: 33 }, [], 'lesao_lcp', ['inicio:painel'], []],
  ['joelho', 'Dor na lateral do joelho há 1 mês, piora ao cruzar as pernas.', { idade: 50 }, [R('joelho:neuro', 'pe_caido')], 'neuropatia_fibular_comum', [], []],
  ['ombro', 'Dor súbita e intensa no ombro, sem trauma, não consegue dormir, tem calcificação no tendão.', { idade: 45, sexo: 'feminino' }, [], 'tendinopatia_calcarea', ['sintomas:calcarea'], []],
  ['ombro', 'Ombro caído e fraqueza para elevar o braço após biópsia no pescoço.', { idade: 50 }, [], 'neuropatia_acessorio_espinal', ['sintomas:ombro_caido'], []],
  ['cotovelo', 'Dor atrás do cotovelo acima do olécrano ao fazer tríceps testa e supino.', { idade: 30, esporte: 'musculacao' }, [], 'tendinopatia_triceps_distal', ['local:triceps'], []],
  ['punho_mao', 'Caiu esquiando com o bastão, o polegar abriu para fora e dói na base.', { idade: 34 }, [], 'lesao_lcu_polegar', ['inicio:polegar_aberto'], ['instabilidade_escafolunar']],
  ['punho_mao', 'Bolinha no punho, cisto sinovial, dói ao apoiar.', { idade: 26, sexo: 'feminino' }, [], 'cisto_sinovial_punho', ['sintomas:caroco'], []],
  ['quadril', 'Quadril estala ao andar, ressalto na lateral, sem dor forte.', { idade: 22, esporte: 'danca' }, [], 'ressalto_quadril', ['outros:ressalto'], []],
  ['quadril', 'Dor no osso de sentar ao ficar sentado e ao correr na subida.', { idade: 38, esporte: 'corrida' }, [], 'tendinopatia_isquiotibiais_proximal', ['local:isquio'], []],
  ['tornozelo_pe', 'Dor atrás do maléolo lateral ao correr em terreno irregular.', { idade: 35, esporte: 'trilha' }, [], 'tendinopatia_fibulares', ['local:fibulares'], []],
  ['tornozelo_pe', 'Dor no osso do pé que piora a cada corrida, aumentou o treino para maratona.', { idade: 28, sexo: 'feminino', esporte: 'corrida' }, [], 'fratura_estresse_metatarso', ['comportamento:osso_focal'], []],
  ['tornozelo_pe', 'Dor na frente do tornozelo ao agachar, já teve várias entorses.', { idade: 27, esporte: 'futebol' }, [], 'impacto_anterior_tornozelo', ['local:frente'], []],
  ['tornozelo_pe', 'Pé cavo com arco alto, dor na lateral do pé.', { idade: 40 }, [], 'pe_cavo_funcional', ['deformidade:arco_alto'], []],
  ['lombar', 'Dor no cóccix ao sentar desde que caiu sentada.', { idade: 41, sexo: 'feminino' }, [], 'coccigodinia', ['comportamento:coccix'], []],
  ['cervical', 'Dor cervical com pontos gatilho no trapézio, piora com estresse.', { idade: 36, sexo: 'feminino' }, [], 'dor_miofascial_cervical', ['comportamento:miofascial'], []],
  ['coluna_toracica', 'Dor junto ao esterno que piora ao respirar fundo e ao apertar.', { idade: 30 }, [], 'costocondrite', ['local:esterno'], []]
];

let falhas = 0;
const linhas = [];
for (const [regiao, qp, cadastro, respostas, esperada, premarcas, proibidas] of CENARIOS) {
  const p = m.plano(qp, cadastro, respostas);
  const hip = p.hipoteses.filter((h) => h.regiaoId === regiao).map((h) => h.id);
  const checks = m.perguntasCheck(p).filter((q) => q.regiaoId === regiao);
  const marcadas = checks.flatMap((q) => q.opcoes.filter((o) => o.daQP).map((o) => q.perguntaId + ':' + o.id));
  const erros = [];
  if (!p.regioes.some((r) => r.id === regiao)) erros.push('região ' + regiao + ' não reconhecida (' + p.regioes.map((r) => r.id).join(',') + ')');
  if (!hip.slice(0, 2).includes(esperada)) erros.push('esperada ' + esperada + ' no top 2, veio [' + hip.join(', ') + ']');
  for (const x of premarcas) if (!marcadas.includes(x)) erros.push('pré-marca ' + x + ' ausente');
  for (const x of proibidas) if (hip.slice(0, 2).includes(x)) erros.push('hipótese indevida no top 2: ' + x);
  if (!checks.length) erros.push('sem perguntas de check');
  if (erros.length) falhas++;
  linhas.push((erros.length ? 'FALHA ' : 'ok    ') + regiao.padEnd(16) + qp.slice(0, 70) + (erros.length ? '\n        ' + erros.join('\n        ') : ''));
  if (verbose && !erros.length) linhas.push('        top: ' + hip.slice(0, 3).join(', ') + ' | QP marcou: ' + marcadas.join(', '));
}
console.log(linhas.join('\n'));
console.log(`\n${CENARIOS.length - falhas}/${CENARIOS.length} cenários corretos`);
assert.equal(falhas, 0, falhas + ' cenário(s) com falha');
