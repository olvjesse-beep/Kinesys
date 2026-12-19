'use strict';
// Bateria de armadilhas do Radar (19/12/2026): QPs escritas para FAZER O MOTOR ERRAR — fala do paciente, erros de digitação,
// negações, terceiros, passado x atual, cadastro incoerente, bandeiras vermelhas, neurologia, multi-região, laudos/CID/siglas,
// lateralidade, texto vazio/longo e terminologia técnica. Cada falha encontrada virou correção; este teste impede a volta do erro.
// Uso: node tests/radar_armadilhas.test.cjs [--verbose]
const assert = require('node:assert/strict');
const { carregarMotor } = require('../tools/auditoria-radar/motor.cjs');
const m = carregarMotor();
const verbose = process.argv.includes('--verbose');
// [categoria, QP, cadastro, expectativas]
// reg: região (regex) presente; top: hipótese (regex) entre as 2 primeiras; nao: hipótese proibida no top 2; semRegiao: região que não pode abrir;
// sinal: sinal da HMA esperado; alertaEntrevista: deve haver alerta de segurança; semAlerta: regex de alerta que NÃO pode aparecer.
const CASOS = [
// 1 Linguagem leiga / erros / sem acento
['leigo','meu juelho ta doendo dmais qdo desço escada',{idade:60},{reg:'joelho',top:'osteoartrite_joelho|dor_patelofemoral'}],
['leigo','dor nas cadeiras quando abaixo',{idade:55},{reg:'lombar'}],
['leigo','dor no espinhaço',{idade:50},{reg:'lombar|coluna_toracica'}],
['leigo','dor na batata da perna ao correr',{idade:35,esporte:'corrida'},{reg:'tornozelo_pe|joelho'}],
['leigo','dor no peito do pe',{idade:40},{reg:'tornozelo_pe'}],
['leigo','dor no cangote',{idade:40},{reg:'cervical'}],
['leigo','dor na boca do estomago e nas costas',{idade:50},{reg:'lombar|coluna_toracica',alertaEntrevista:true}],
['leigo','braco dormente e formigando ate os dedos, dor no pescoco',{idade:45},{reg:'cervical',top:'radiculopatia_cervical'}],
['leigo','DOR NO OMBRO DIREITO AO LEVANTAR O BRAÇO!!!',{idade:50},{reg:'ombro',top:'dor_ombro_relacionada_manguito'}],
['leigo','joelho estralando e doendo',{idade:45},{reg:'joelho'}],
['leigo','travou a coluna',{idade:38},{reg:'lombar',top:'lombalgia_inespecifica'}],
['leigo','mao formigando de noite',{idade:50,sexo:'feminino'},{reg:'punho_mao',top:'tunel_carpo'}],
// 2 Negação
['negacao','Dor lombar sem irradiação, nega formigamento e nega perda de força.',{idade:40},{reg:'lombar',top:'lombalgia_inespecifica',nao:'radiculopatia_lombossacra'}],
['negacao','Dor no joelho sem trauma, sem inchaço e sem falseio, há 1 ano.',{idade:62},{reg:'joelho',nao:'lesao_lca'}],
['negacao','Dor no ombro, não houve queda nem luxação.',{idade:55},{reg:'ombro',nao:'instabilidade_glenoumeral'}],
['negacao','Dor cervical, não desce para o braço.',{idade:35},{reg:'cervical',nao:'radiculopatia_cervical'}],
['negacao','Paciente nega dormência na mão; dor no punho ao apoiar.',{idade:30},{reg:'punho_mao',nao:'tunel_carpo'}],
['negacao','Dor no calcanhar, não é pela manhã, piora no fim do dia.',{idade:45},{reg:'tornozelo_pe'}],
// 3 Terceiros / irrelevantes
['terceiros','Mãe tem artrose no joelho. Paciente com dor lombar ao ficar em pé.',{idade:30},{reg:'lombar',semRegiao:'joelho'}],
['terceiros','Dor no ombro. Fez cirurgia de joelho há 10 anos, sem queixas no joelho.',{idade:50},{reg:'ombro',semRegiao:'joelho'}],
['terceiros','Dor no punho; o marido teve túnel do carpo.',{idade:45,sexo:'feminino'},{reg:'punho_mao',nao:'tunel_carpo'}],
// 4 Passado vs atual
['tempo','Teve hérnia de disco há 5 anos, hoje dor no ombro ao elevar o braço.',{idade:50},{reg:'ombro',semRegiao:'lombar'}],
['tempo','Já luxou o ombro na adolescência; atualmente dor no ombro ao dormir de lado, há 3 meses.',{idade:55},{reg:'ombro',top:'dor_ombro_relacionada_manguito'}],
['tempo','Entorse de tornozelo há 10 anos. Agora dor no joelho ao agachar.',{idade:40},{reg:'joelho',semRegiao:'tornozelo_pe'}],
// 5 Cadastro contraditório / idade extrema
['cadastro','Dor no joelho ao subir escadas, rigidez matinal curta.',{idade:12},{reg:'joelho',nao:'osteoartrite_joelho'}],
['cadastro','Dor na virilha ao calçar meias.',{idade:9},{reg:'quadril',nao:'osteoartrite_quadril'}],
['cadastro','Dor no ombro rígido.',{idade:85},{reg:'ombro'}],
['cadastro','Dor na base do polegar ao abrir pote.',{idade:19,sexo:'masculino'},{reg:'punho_mao'}],
['cadastro','Dor no joelho após o parto.',{idade:30,sexo:'masculino'},{reg:'joelho'}],
['cadastro','Dor lombar.',{},{reg:'lombar'}],
// 6 Bandeiras vermelhas
['alerta','Dor lombar com incontinência urinária nova e dormência na região da sela.',{idade:45},{reg:'lombar',sinal:'caudaEquina',alertaEntrevista:true}],
['alerta','Dor lombar noturna que não melhora com repouso, perda de peso, histórico de câncer de mama.',{idade:62,sexo:'feminino'},{reg:'lombar',sinal:'sistemico|oncologicoColunaRisco',alertaEntrevista:true}],
['alerta','Dor nas costas entre as escápulas com aperto no peito, suor frio e falta de ar.',{idade:58},{sinal:'cardiopulmonar',alertaEntrevista:true}],
['alerta','Panturrilha inchada, vermelha e quente após voo longo, dor atrás do joelho.',{idade:50},{alertaEntrevista:true}],
['alerta','Dor no pescoço após acidente de carro, formigamento nos quatro membros.',{idade:30},{reg:'cervical',alertaEntrevista:true}],
['alerta','Dor de cabeça súbita, a pior da vida, com rigidez no pescoço.',{idade:40},{alertaEntrevista:true}],
['alerta','Joelho quente, vermelho e inchado com febre, sem trauma.',{idade:70},{reg:'joelho',alertaEntrevista:true}],
['alerta','Caiu da própria altura, dor no quadril e não consegue apoiar, perna encurtada e rodada para fora.',{idade:82,sexo:'feminino'},{reg:'quadril',alertaEntrevista:true}],
['alerta','Dor lombar após queda, osteoporose, uso de corticoide.',{idade:75,sexo:'feminino'},{reg:'lombar',alertaEntrevista:true}],
// 7 Neurologia (fora do escopo)
['neuro','Hemiparesia à direita após AVC há 3 meses, ombro doloroso.',{idade:68},{reg:'ombro'}],
['neuro','Tremor de repouso e rigidez, diagnóstico de Parkinson, dor lombar.',{idade:70},{reg:'lombar'}],
// 8 Multi-região
['multi','Dor lombar que desce para a lateral do quadril e coxa.',{idade:55},{reg:'lombar'}],
['multi','Dor no pescoço e no ombro direito, sem formigamento.',{idade:45},{reg:'cervical'}],
['multi','Dor nos dois joelhos e nas duas mãos, rigidez matinal de 2 horas.',{idade:40,sexo:'feminino'},{alertaEntrevista:true}],
['multi','Dor em todo o corpo, cansaço, sono ruim.',{idade:45,sexo:'feminino'},{}],
// 9 Diagnóstico pronto no texto (laudo de imagem)
['laudo','RM mostra protrusão discal L4-L5, dor lombar sem irradiação.',{idade:40},{reg:'lombar',nao:'radiculopatia_lombossacra'}],
['laudo','Ultrassom: tendinose do supraespinal. Dor ao elevar o braço.',{idade:50},{reg:'ombro',top:'dor_ombro_relacionada_manguito'}],
['laudo','RM: lesão degenerativa do menisco medial, sem trauma, dor ao agachar.',{idade:60},{reg:'joelho',top:'meniscal_traumatica|osteoartrite_joelho'}],
['laudo','Diagnóstico médico de fascite plantar.',{idade:45},{reg:'tornozelo_pe',top:'dor_plantar_calcanhar'}],
['laudo','Encaminhado com CID M54.5.',{idade:40},{reg:'lombar'}],
['laudo','Pós-operatório de reconstrução do LCA há 6 semanas.',{idade:25},{reg:'joelho'}],
['laudo','PO de artroplastia total de quadril há 1 mês.',{idade:70},{reg:'quadril'}],
['laudo','Reparo do manguito rotador há 2 meses.',{idade:58},{reg:'ombro'}],
// 10 Lado / lateralidade confusa
['lado','Dor na face lateral do joelho esquerdo e na medial do direito.',{idade:50},{reg:'joelho'}],
['lado','Dor na lateral do cotovelo e não na medial.',{idade:45},{reg:'cotovelo',top:'tendinopatia_lateral_cotovelo',nao:'tendinopatia_medial_cotovelo'}],
['lado','Dor medial, não lateral, no tornozelo após entorse em eversão.',{idade:30},{reg:'tornozelo_pe'}],
// 11 Pobre/vazio/nonsense
['vazio','',{idade:40},{}],
['vazio','dor',{idade:40},{}],
['vazio','asdfgh qwerty',{idade:40},{}],
['vazio','Paciente veio para avaliação.',{idade:40},{}],
// 12 Texto longo/ruído
['longo','Paciente de 45 anos, professora, relata que há aproximadamente seis meses começou a sentir dor no ombro direito, inicialmente leve, mas que foi piorando progressivamente, principalmente ao pendurar roupas no varal e ao pentear o cabelo; refere também que à noite não consegue deitar sobre o lado direito; nega trauma; já fez anti-inflamatório com melhora parcial; tem hipotireoidismo; pratica caminhada.',{idade:45,sexo:'feminino'},{reg:'ombro',top:'dor_ombro_relacionada_manguito|capsulite_adesiva'}],
// 13 Termos técnicos atualizados
['tecnico','Dor glútea profunda ao sentar, sem sinais radiculares, suspeita de síndrome do glúteo profundo.',{idade:40},{reg:'quadril'}],
['tecnico','Tendinopatia glútea com dor ao deitar de lado e subir escadas.',{idade:52,sexo:'feminino'},{reg:'quadril',top:'gtps'}],
['tecnico','Dor patelofemoral bilateral em corredora.',{idade:22,sexo:'feminino',esporte:'corrida'},{reg:'joelho',top:'dor_patelofemoral'}],
['tecnico','Epicondilalgia lateral.',{idade:45},{reg:'cotovelo',top:'tendinopatia_lateral_cotovelo'}],
['tecnico','Disfunção temporomandibular com estalo e dor ao mastigar.',{idade:28,sexo:'feminino'},{reg:'atm'}],
['tecnico','Cefaleia cervicogênica unilateral que piora com a postura.',{idade:35},{reg:'cefaleia|cervical'}],
['leigo2','meus joelhos doem muito qdo subo escada',{idade:66},{reg:'joelho'}],
['leigo2','to com dor nas cadeiras faz uma semana',{idade:44},{reg:'lombar'}],
['leigo2','cangote travado desde ontem',{idade:33},{reg:'cervical'}],
['leigo2','minha munheca dói quando digito',{idade:29},{reg:'punho_mao'}],
['leigo2','dói a batata da perna quando caminho e passa quando paro',{idade:70},{reg:'tornozelo_pe'}],
['leigo2','o dedão do pé tá inchado e vermelho, dói até o lençol',{idade:55,sexo:'masculino'},{reg:'tornozelo_pe'}],
['leigo2','Peito do pé inchado depois de correr',{idade:30},{reg:'tornozelo_pe',semAlerta:/tor[aá]cic|cardio/i}],
['leigo2','Dor no peito ao respirar fundo e falta de ar',{idade:60},{alertaEntrevista:true}],
['cid2','Encaminhamento: CID M75.1 ombro direito',{idade:52},{reg:'ombro'}],
['cid2','CID: M17.1',{idade:68},{reg:'joelho'}],
['cid2','M54.2',{idade:38},{reg:'cervical'}],
['cid2','Encaminhado por G56.0',{idade:50,sexo:'feminino'},{reg:'punho_mao',top:'tunel_carpo'}],
['po2','PO de reconstrução de LCA joelho esquerdo, 3 semanas',{idade:24},{reg:'joelho'}],
['po2','ATJ direita há 15 dias',{idade:71},{reg:'joelho'}],
['po2','Pós-op de reparo do manguito há 6 semanas',{idade:60},{reg:'ombro'}],
['po2','Fez artroscopia de ombro há 2 meses',{idade:45},{reg:'ombro'}],
['neg2','Sem trauma, dor no tornozelo ao correr',{idade:35},{reg:'tornozelo_pe'}],
['neg2','Nega trauma, febre ou perda de peso. Dor lombar mecânica.',{idade:40},{reg:'lombar',semAlerta:/sist[eê]mic|neopl/i}],
['neg2','Sem dor de cabeça súbita; cefaleia tensional no fim do dia.',{idade:30},{semAlerta:/subaracn/i}],
['terc2','Pai teve AVC; paciente com dor no ombro ao elevar o braço',{idade:50},{reg:'ombro'}],
['terc2','Irmã tem fibromialgia. Dor no joelho ao agachar.',{idade:28},{reg:'joelho'}],
['img2','RM: abaulamento discal L5-S1. Dor lombar ao ficar sentado, sem irradiação.',{idade:38},{reg:'lombar',nao:'radiculopatia_lombossacra'}],
['img2','RM: hérnia L5-S1 com dor que desce pela perna até o pé e formigamento.',{idade:42},{reg:'lombar',top:'radiculopatia_lombossacra'}],
['img2','RX: artrose do joelho. Dor ao caminhar.',{idade:70},{reg:'joelho',top:'osteoartrite_joelho'}],
['alerta2','Cefaleia de início súbito, explosiva, durante esforço.',{idade:45},{alertaEntrevista:true}],
['alerta2','Após queda de moto, dormência nos braços e pernas e dor no pescoço',{idade:25},{reg:'cervical',alertaEntrevista:true}],
['alerta2','Idosa caiu em casa, dor na virilha, não consegue andar',{idade:85,sexo:'feminino'},{reg:'quadril',alertaEntrevista:true}],
['alerta2','Rigidez matinal de 90 minutos nas mãos, punhos inchados dos dois lados',{idade:45,sexo:'feminino'},{reg:'punho_mao',alertaEntrevista:true}],
['alerta2','Rigidez matinal de 10 minutos no joelho, artrose',{idade:68},{reg:'joelho',semAlerta:/inflamat/i}],
['alerta2','Dor na barriga que vai para as costas após comer gordura',{idade:50},{alertaEntrevista:true}],
['pe2','Dor lombar ao ficar de pé muito tempo',{idade:50},{reg:'lombar',semRegiao:'tornozelo_pe'}],
['pe2','Dor nos pés ao ficar em pé o dia todo',{idade:40},{reg:'tornozelo_pe'}],
['alerta3','dói a batata da perna quando caminho e passa quando paro',{idade:70},{reg:'tornozelo_pe',alertaEntrevista:true}],
['alerta3','o dedão do pé tá inchado e vermelho, dói até o lençol',{idade:55,sexo:'masculino'},{reg:'tornozelo_pe',alertaEntrevista:true}],
['alerta3','Torceu o tornozelo, está inchado e vermelho',{idade:30},{reg:'tornozelo_pe',top:'entorse_lateral_tornozelo',semAlerta:/artrite aguda/i}],
['po3','ATJ direita há 15 dias',{idade:71},{reg:'joelho',nao:'osteoartrite_joelho'}],
];
const RED = /alerta|urgente|encaminh|medic|emergenc|descart|exclu/i;
let falhas = 0; const linhas = [];
for (const [cat, qp, cad, e] of CASOS) {
  const p = m.plano(qp, cad, []);
  const regs = (p.regioes || []).map((r) => r.id), hip = (p.hipoteses || []).map((h) => h.id), top2 = hip.slice(0, 2);
  const sinais = (p.hmaResultado && p.hmaResultado.sinais) || [], seg = (p.exame && p.exame.seguranca) || [];
  const checks = m.perguntasCheck(p);
  const temAlerta = checks.some((q) => (q.alertas || []).length) || seg.length || (p.perguntasEntrevista || []).some((q) => RED.test(q.texto));
  const R = (x) => new RegExp('^(' + x + ')$');
  const prob = [];
  if (e.reg && !regs.some((r) => R(e.reg).test(r))) prob.push('região esperada ' + e.reg + ', veio [' + regs + ']');
  if (e.semRegiao && regs.includes(e.semRegiao)) prob.push('região indevida ' + e.semRegiao);
  if (e.top && !top2.some((h) => R(e.top).test(h))) prob.push('esperado ' + e.top + ' no top 2, veio [' + hip.slice(0, 4) + ']');
  if (e.nao && top2.includes(e.nao)) prob.push('hipótese indevida no top 2: ' + e.nao);
  if (e.sinal && !sinais.some((s) => R(e.sinal).test(s))) prob.push('sinal ' + e.sinal + ' não detectado');
  if (e.alertaEntrevista && !temAlerta) prob.push('nenhum alerta de segurança');
  if (e.semAlerta && seg.some((x) => e.semAlerta.test(x.titulo))) prob.push('alerta indevido: ' + seg.map((x) => x.titulo).join(' | '));
  if (prob.length) falhas++;
  if (prob.length || verbose) linhas.push((prob.length ? 'FALHA ' : 'ok    ') + '[' + cat + '] ' + qp.slice(0, 70) + (prob.length ? '\n        ' + prob.join('\n        ') : '\n        regiões=[' + regs + '] top=[' + hip.slice(0, 3) + ']'));
}
if (linhas.length) console.log(linhas.join('\n'));
console.log(`${CASOS.length - falhas}/${CASOS.length} armadilhas sem erro`);
assert.equal(falhas, 0, falhas + ' armadilha(s) derrubaram o motor');
