'use strict';
// Testes de quebra da avaliação (21/12/2026): casos sintéticos que tentaram fazer o sistema errar.
const assert = require('node:assert/strict');
const { carregarMotor } = require('../tools/auditoria-radar/motor.cjs');
const m = carregarMotor();
const plano = (hma, idade = 40) => m.plano(hma, { idade, ocupacao: 'Administrativo' });
const alertas = (hma, idade) => (plano(hma, idade).hmaResultado?.alertas || []).map((a) => a.nome).join(' | ');
const hipoteses = (hma, idade) => (plano(hma, idade).hipoteses || []).map((h) => h.id);

// Trauma cervical de alta energia (Canadian C-Spine Rule): mecanismo perigoso alerta antes do exame.
assert.match(alertas('Caí de moto ontem a 80 km/h, bati a cabeça e o pescoço, dor leve no pescoço e formigamento nos dois braços.'), /Trauma cervical de alta energia/);
assert.match(alertas('Acidente de carro há 3 dias, dor na nuca.'), /Trauma cervical de alta energia/);
// Pancada leve não é mecanismo perigoso; dor cervical postural também não.
assert.doesNotMatch(alertas('Bateu a cabeça na porta do armário e está com dor no pescoço.'), /Trauma cervical/);
assert.doesNotMatch(alertas('Dor no pescoço há 2 semanas por postura no computador.'), /Trauma cervical/);

// Gestação: precaução e dor da cintura pélvica, mesmo com duas regiões; negação não dispara.
const gestante = 'Estou grávida de 7 meses, dor na lombar e no glúteo direito ao virar na cama.';
assert.match(alertas(gestante, 31), /Gestação/);
assert.ok(hipoteses(gestante, 31).includes('dor_cintura_pelvica_gestacional'));
assert.doesNotMatch(alertas('Nega gravidez. Dor na lombar e no glúteo direito.', 31), /Gestação/);
assert.ok(!hipoteses('Nega gravidez. Dor na lombar e no glúteo direito.', 31).includes('dor_cintura_pelvica_gestacional'));
assert.doesNotMatch(alertas('Não estou grávida, dor na lombar e no glúteo.', 31), /Gestação/);
assert.ok(!hipoteses('Não estou grávida, dor na lombar e no glúteo.', 31).includes('dor_cintura_pelvica_gestacional'));

// Pronação dolorosa só na criança pequena.
assert.equal(hipoteses('Criança chorando com dor no cotovelo esquerdo depois que puxaram pela mão.', 3)[0], 'pronacao_dolorosa');
assert.ok(!hipoteses('Dor no cotovelo esquerdo depois que o filho puxou pela mão.', 40).slice(0, 3).includes('pronacao_dolorosa'));

console.log('Radar — testes de quebra (trauma de alta energia, gestação, pronação dolorosa) OK');
