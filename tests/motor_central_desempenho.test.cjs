'use strict';
// Motor central (script-1.18.0): otimizações de desempenho não podem mudar NENHUM resultado do analisador.
// A referência (tests/fixtures/motor_central_referencia.json) guarda o hash da saída completa de
// analisarHMAClinicaKineSys para 199 textos (baterias de armadilhas, cenários e HMAs longas), gerada ANTES das
// otimizações. Se uma mudança clínica intencional alterar a saída, a referência precisa ser regenerada de propósito.
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const ref = require('./fixtures/motor_central_referencia.json');
const { carregarMotor } = require('../tools/auditoria-radar/motor.cjs');
const m = carregarMotor();
const A = m.ambiente.analisarHMAClinicaKineSys.__original || m.ambiente.analisarHMAClinicaKineSys;
const serializar = (r) => JSON.stringify(r, (k, v) => (v instanceof Set ? [...v].sort() : v));
let diferentes = 0;
for (const caso of ref.casos) {
  const h = crypto.createHash('sha256').update(serializar(A(caso.texto, {}))).digest('hex');
  if (h !== caso.sha256) { diferentes++; if (diferentes <= 5) console.error('saída mudou:', caso.texto.slice(0, 90)); }
}
assert.equal(diferentes, 0, diferentes + ' texto(s) com saída diferente da referência');
// Repetir a análise não pode mudar o resultado (caches são puros)
for (const caso of ref.casos.slice(0, 20)) assert.equal(crypto.createHash('sha256').update(serializar(A(caso.texto, {}))).digest('hex'), caso.sha256);
// Desempenho: HMA longa (11 mil caracteres) analisada em menos de 1,5 s (antes: ~4,2 s)
const longa = 'Dor no joelho ao agachar, piora ao subir escada e melhora em repouso. '.repeat(160);
const t0 = Date.now(); A(longa + ' x', {}); const dt = Date.now() - t0;
assert(dt < 1500, 'analisador lento: ' + dt + 'ms');
console.log(`Motor central: ${ref.casos.length} saídas idênticas à referência; HMA de ${longa.length} caracteres em ${dt}ms OK.`);
