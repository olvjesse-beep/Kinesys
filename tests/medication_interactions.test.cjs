'use strict';
// Interações medicamentosas: tabela curada, com fonte em toda regra e sem falso positivo óbvio.
const assert = require('node:assert/strict');
const path = require('node:path');
global.window = undefined;
require(path.join(__dirname, '../src/clinical/medication_interactions-1.0.0.js'));
const api = globalThis.KineSysInteracoesMedicamentosas;
const ids = (textos, marcadores) => api.avaliar(textos, marcadores).map((a) => a.id).sort();

assert.ok(api.regras.length >= 10);
api.regras.forEach((r) => assert.ok(r.fonte && r.fonte.length > 20, 'regra sem fonte: ' + r.id));

assert.deepEqual(ids(['Xarelto (rivaroxabana)', 'Ibuprofeno']), ['sangramento_anticoagulante_aine']);
assert.deepEqual(ids(['Ciprofloxacino 500 mg', 'Prednisona']), ['tendao_fluoroquinolona_corticoide']);
assert.deepEqual(ids(['Levofloxacino']), ['tendao_fluoroquinolona']);
assert.deepEqual(ids(['Levofloxacino'], { corticoide: true }), ['tendao_fluoroquinolona_corticoide']);
assert.deepEqual(ids(['Tramadol', 'Clonazepam']), ['sedacao_opioide_benzo']);
assert.deepEqual(ids(['Tramadol', 'Sertralina']), ['serotoninergica_tramadol']);
assert.ok(ids(['Tramadol', 'Pregabalina', 'Ciclobenzaprina']).includes('snc_tres_ou_mais'));
assert.deepEqual(ids(['Sinvastatina', 'Claritromicina']), ['miopatia_estatina']);
assert.deepEqual(ids(['Losartana', 'Diclofenaco']), ['renal_aine_antihipertensivo']);
assert.ok(ids(['Carbonato de lítio', 'Hidroclorotiazida']).includes('litio'));
assert.ok(ids(['Fluoxetina', 'AAS 100 mg']).includes('sangramento_isrs'));

// Sem combinação, sem alerta; medicamento isolado comum não dispara.
assert.deepEqual(ids(['Ibuprofeno']), []);
assert.deepEqual(ids(['Losartana', 'Sinvastatina', 'Metformina']), []);
assert.deepEqual(ids([]), []);
// Palavra parecida não conta (busca por palavra inteira).
assert.deepEqual(ids(['Paracetamol', 'Dipirona']), []);

console.log('medication_interactions: ok');
