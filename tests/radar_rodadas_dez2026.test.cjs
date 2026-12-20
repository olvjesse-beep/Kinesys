'use strict';
// Rodadas de avaliação completas (20/12/2026): falhas encontradas com casos sintéticos.
// Termos leigos de bandeira vermelha, ATM, entorse lateral e pós-operatório de LCA.
const assert = require('node:assert/strict');
const { carregarMotor } = require('../tools/auditoria-radar/motor.cjs');
const m = carregarMotor();
const plano = (hma, idade = 40) => m.plano(hma, { idade, ocupacao: 'Administrativo' });
const alertas = (hma) => (plano(hma).hmaResultado?.alertas || []).map((a) => a.nome).join(' | ');
const regioes = (hma) => (plano(hma).regioes || []).map((r) => r.id).join(',');
const hipoteses = (hma) => (plano(hma).hipoteses || []).map((h) => h.nome);

// Cauda equina descrita em linguagem leiga.
assert.match(alertas('Dor lombar forte há 3 dias irradiando para as duas pernas, com dormência na região genital e dificuldade para urinar desde ontem.'), /neurológicos graves/);
// Dificuldade urinária crônica isolada continua sem alerta (critério combinado preservado).
assert.doesNotMatch(alertas('Dor lombar com dificuldade para urinar há muitos anos, sem anestesia em sela e sem perda de controle urinário.'), /neurológicos graves/);
// Negação não dispara.
assert.doesNotMatch(alertas('Dor lombar, sem dormência na região genital.'), /neurológicos graves/);

// Câncer tratado + emagrecimento sem dieta.
assert.match(alertas('Dor lombar há 2 meses que não melhora com repouso, piora à noite, com perda de 8 kg sem dieta. Já tratei câncer de próstata.'), /sistêmicos/);
// Câncer de familiar não é antecedente do paciente.
assert.doesNotMatch(alertas('Dor lombar. Mãe teve câncer de mama.'), /sistêmicos/);
// Emagrecimento intencional não dispara.
assert.doesNotMatch(alertas('Dor lombar após academia, fiz dieta e perdi 5 kg.'), /sistêmicos/);

// ATM descrita pela localização.
assert.equal(regioes('Dor na frente da orelha esquerda ao mastigar e estalo ao abrir a boca, há 4 meses.'), 'atm');
assert.equal(regioes('Dor na orelha esquerda com secreção.'), '');

// Entorse lateral em linguagem leiga.
assert.equal(hipoteses('Virei o tornozelo direito para dentro descendo escada há 5 dias. Dor e inchaço na parte de fora do tornozelo direito, consigo apoiar com dor.')[0], 'Entorse Lateral de Tornozelo');

// Pós-operatório relatado em primeira pessoa vem antes da lesão.
assert.equal(hipoteses('Operei o LCA do joelho direito há 6 semanas. Dor leve ao dobrar o joelho e dificuldade para descer escadas.')[0], 'Pós-operatório de Reconstrução do LCA');

console.log('radar_rodadas_dez2026: ok');
