'use strict';
// Invariantes da teia de decisão do Radar: protegem contra ajustes de peso/ramo que desequilibram uma região.
// 1) Estrutura: ids únicos, ≥2 opções, no máximo uma opção exclusiva, todo `requer` aponta para pergunta:opção existente,
//    grafo de ramos sem ciclos, pesos dentro de faixa.
// 2) Opção decisiva > opção genérica: nenhuma opção "guarda-chuva" (efeito positivo em muitas condições) pode dar a uma
//    condição peso maior que a opção mais específica dessa mesma condição na mesma pergunta.
// 3) Fuzz com semente fixa: qualquer sequência de respostas fecha em ≤ 10 passos, nunca quebra, e é determinística.
const assert = require('node:assert/strict');
const { carregarMotor } = require('../tools/auditoria-radar/motor.cjs');
const m = carregarMotor();
const Q = m.ambiente.KineSysPerguntasCheck;
const QP = { joelho: 'Dor no joelho.', lombar: 'Dor lombar.', ombro: 'Dor no ombro.', cotovelo: 'Dor no cotovelo.', punho_mao: 'Dor no punho.', quadril: 'Dor no quadril.', tornozelo_pe: 'Dor no tornozelo.', cervical: 'Dor cervical.', coluna_toracica: 'Dor na coluna torácica.', atm: 'Dor na mandíbula.', cefaleia: 'Dor de cabeça.' };
const PESO_MAX = 3;
const problemas = [];

for (const [reg, lista] of Object.entries(Q)) {
  assert(QP[reg], `região sem QP de teste: ${reg}`);
  const ids = new Set();
  const chaves = new Set();
  for (const q of lista) {
    if (ids.has(q.id)) problemas.push(`${reg}: pergunta duplicada ${q.id}`);
    ids.add(q.id);
    if (!Array.isArray(q.opcoes) || q.opcoes.length < 2) problemas.push(`${reg}/${q.id}: menos de 2 opções`);
    const ops = new Set();
    for (const o of q.opcoes || []) {
      if (ops.has(o.id)) problemas.push(`${reg}/${q.id}: opção duplicada ${o.id}`);
      ops.add(o.id); chaves.add(q.id + ':' + o.id);
      for (const [h, w] of Object.entries(o.efeitos || {})) {
        if (!Number.isFinite(w) || Math.abs(w) > PESO_MAX) problemas.push(`${reg}/${q.id}:${o.id} peso fora da faixa ${h}=${w}`);
      }
    }
    if ((q.opcoes || []).filter((o) => o.exclusiva).length > 1) problemas.push(`${reg}/${q.id}: mais de uma opção exclusiva`);
  }
  // requer válido + grafo acíclico
  const pais = new Map();
  for (const q of lista) for (const r of q.requer || []) {
    if (!chaves.has(r)) problemas.push(`${reg}/${q.id}: requer inexistente ${r}`);
    const pai = r.split(':')[0];
    if (!pais.has(q.id)) pais.set(q.id, new Set());
    pais.get(q.id).add(pai);
  }
  const visita = (id, pilha) => {
    if (pilha.includes(id)) { problemas.push(`${reg}: ciclo de ramos ${[...pilha, id].join(' > ')}`); return; }
    for (const p of pais.get(id) || []) visita(p, [...pilha, id]);
  };
  for (const id of pais.keys()) visita(id, []);
  // decisiva > guarda-chuva (opção com efeito positivo em ≥ 5 condições é "genérica")
  for (const q of lista) {
    const opsPos = (q.opcoes || []).map((o) => ({ o, pos: Object.entries(o.efeitos || {}).filter(([, w]) => w > 0) }));
    for (const { o, pos } of opsPos) {
      if (pos.length < 5) continue;
      for (const [h, w] of pos) {
        const especifica = opsPos.filter((x) => x.o !== o && x.pos.length < 5 && x.pos.some(([hh]) => hh === h));
        const melhor = Math.max(-Infinity, ...especifica.map((x) => x.o.efeitos[h]));
        if (especifica.length && w > melhor) problemas.push(`${reg}/${q.id}: opção genérica ${o.id} dá ${h}=${w} > específica (${melhor})`);
      }
    }
  }
}
assert.deepEqual(problemas, [], 'invariantes da teia:\n' + problemas.join('\n'));

// Fuzz determinístico
let semente = 20261219;
const rnd = () => { semente = (semente * 1103515245 + 12345) % 2147483648; return semente / 2147483648; };
const percorrer = (reg, escolher) => {
  const resp = []; let t, n = 0;
  while (n < 14) {
    t = m.teia(m.plano(QP[reg], { idade: 45 }, resp)).find((x) => x.regiaoId === reg);
    if (!t || t.estado === 'fechada' || !t.atual) break;
    resp.push({ id: t.atual.id, opcoes: escolher(t.atual) }); n++;
  }
  return { t, n, resp };
};
let caminhos = 0;
for (const reg of Object.keys(Q)) {
  for (let i = 0; i < 12; i++) {
    const { t, n, resp } = percorrer(reg, (q) => {
      const ops = q.opcoes.map((o) => o.id);
      if (q.tipo === 'multipla') { const k = 1 + Math.floor(rnd() * Math.min(3, ops.length)); return [...new Set(Array.from({ length: k }, () => ops[Math.floor(rnd() * ops.length)]))]; }
      return [ops[Math.floor(rnd() * ops.length)]];
    });
    caminhos++;
    assert(t, `${reg}: teia ausente no fuzz`);
    assert.equal(t.estado, 'fechada', `${reg}: caminho aleatório não fechou (${n} passos)`);
    assert(n <= 10, `${reg}: caminho aleatório passou de 10 passos`);
    assert(t.direcionamento && typeof t.direcionamento.conduta === 'string' && t.direcionamento.conduta.length > 10, `${reg}: sem conduta`);
    // determinismo: repetir as mesmas respostas leva ao mesmo direcionamento
    const t2 = m.teia(m.plano(QP[reg], { idade: 45 }, resp)).find((x) => x.regiaoId === reg);
    assert.equal(JSON.stringify(t2.direcionamento), JSON.stringify(t.direcionamento), `${reg}: direcionamento não determinístico`);
  }
}
console.log(`Teia: invariantes estruturais OK em ${Object.keys(Q).length} regiões; ${caminhos} caminhos aleatórios fecham em ≤ 10 passos de forma determinística OK.`);

// Entrada única do texto do paciente: os motores regionais leem a HMA já traduzida (KineSysVocabularioPaciente.textoClinico).
// "dedão do pé" não pode abrir o motor de punho/mão (antes ele lia "dedão" cru como polegar).
const planoPe = m.plano('o dedão do pé tá inchado e vermelho, dói até o lençol', { idade: 45 }, []);
assert.equal(planoPe.exame.perguntasDirigidasPunhoMao, undefined, 'dedão do pé não pode acionar o motor de punho/mão');
assert.equal(typeof m.ambiente.KineSysVocabularioPaciente.textoClinico, 'function');
console.log('Entrada única do texto do paciente nos motores regionais OK.');

// Linguagem leiga que não abria a região (achado do teste em massa, 19/12/2026)
for (const [hma, reg] of [['Torci o pé.', 'tornozelo_pe'], ['Torcicolo.', 'cervical'], ['Dor nas costas no meio.', 'coluna_toracica'], ['Estalo ao mastigar.', 'atm'], ['Enxaqueca.', 'cefaleia']]) {
  assert(m.teia(m.plano(hma, { idade: 45 }, [])).some((t) => t.regiaoId === reg), `"${hma}" deve abrir ${reg}`);
}
assert(m.teia(m.plano('Dor nas cadeiras.', { idade: 45 }, [])).some((t) => t.regiaoId === 'lombar'), '"cadeiras" continua sendo lombar');
console.log('Linguagem leiga (torci o pé, torcicolo, meio das costas, estalo ao mastigar, enxaqueca) abre a região certa OK.');
