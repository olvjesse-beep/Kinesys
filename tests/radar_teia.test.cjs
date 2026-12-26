'use strict';
// Teia de decisão do Radar (19/12/2026): cada escolha abre um ramo até fechar um direcionamento com testes ortopédicos.
// 1) Paciente virtual por condição: responde sempre pela opção que mais favorece a condição "verdadeira".
//    A teia precisa fechar (≤ 10 passos) e a condição tem de ser a principal ou um diferencial do direcionamento.
// 2) Alertas por critérios combinados: dor ao mastigar + cefaleia NÃO basta para arterite de células gigantes.
const assert = require('node:assert/strict');
const { carregarMotor } = require('../tools/auditoria-radar/motor.cjs');
const m = carregarMotor();
const Q = m.ambiente.KineSysPerguntasCheck;
const QP = { joelho: 'Dor no joelho.', lombar: 'Dor lombar.', ombro: 'Dor no ombro.', cotovelo: 'Dor no cotovelo.', punho_mao: 'Dor no punho.', quadril: 'Dor no quadril.', tornozelo_pe: 'Dor no tornozelo.', cervical: 'Dor cervical.', coluna_toracica: 'Dor na coluna torácica.', atm: 'Dor na mandíbula.', cefaleia: 'Dor de cabeça.' };
const PISO = 0.97; // fração mínima de condições alcançadas (sobe à medida que a teia melhora; nunca baixar)
let ok = 0, tot = 0, maxPassos = 0; const falhas = [];
for (const [reg, lista] of Object.entries(Q)) {
  const alvos = [...new Set(lista.flatMap((q) => q.opcoes.flatMap((o) => Object.entries(o.efeitos || {}).filter(([, w]) => w > 0).map(([h]) => h))))];
  for (const alvo of alvos) {
    tot++; const resp = []; let t, n = 0;
    while (n < 12) {
      t = m.teia(m.plano(QP[reg], { idade: 45 }, resp)).find((x) => x.regiaoId === reg);
      if (!t || t.estado === 'fechada' || !t.atual) break;
      const base = lista.find((x) => x.id === t.atual.perguntaId);
      const ramoW = (o) => Math.max(0, ...lista.filter((r) => (r.requer || []).includes(base.id + ':' + o.id)).flatMap((r) => r.opcoes.map((x) => Number(x.efeitos?.[alvo] || 0) * 0.7)));
      const best = base.opcoes.map((o) => ({ o, w: Math.max(Number(o.efeitos?.[alvo] || 0), ramoW(o)) })).sort((a, b) => b.w - a.w);
      const neutra = base.opcoes.map((o) => ({ o, s: Object.values(o.efeitos || {}).filter((w) => w > 0).reduce((a, b) => a + b, 0) })).sort((a, b) => a.s - b.s)[0].o;
      let esc = best[0].w > 0 ? [best[0].o.id] : [(base.opcoes.find((o) => o.exclusiva) || neutra).id];
      if (base.tipo === 'multipla' && best[0].w > 0) esc = best.filter((x) => x.w > 0).map((x) => x.o.id).slice(0, 3);
      resp.push({ id: t.atual.id, opcoes: esc }); n++;
    }
    maxPassos = Math.max(maxPassos, n);
    assert(t, `${reg}: teia ausente`);
    assert.equal(t.estado, 'fechada', `${reg}/${alvo}: teia não fechou em ${n} passos`);
    assert(t.direcionamento && t.direcionamento.conduta, `${reg}/${alvo}: sem conduta`);
    assert.equal(t.caminho.length >= 1, true);
    const d = t.direcionamento;
    if (d.principal && (d.principal.id === alvo || d.diferenciais.some((x) => x.id === alvo))) { ok++; if (d.principal.id === alvo) assert(d.testes.length >= 1, `${alvo}: direcionamento sem testes`); }
    else falhas.push(`${reg}/${alvo} -> ${d.principal ? d.principal.id : '—'}`);
  }
}
assert(maxPassos <= 10, 'teia passou de 10 passos');
assert(ok / tot >= PISO, `teia alcançou só ${ok}/${tot}:\n${falhas.join('\n')}`);

// Alertas com critérios combinados (ATM / arterite)
const alertas = (hma, cad, resp) => (m.plano(hma, cad, resp || []).exame.seguranca || []).map((a) => a.titulo).join(' | ');
assert.doesNotMatch(alertas('Dor de cabeça e dor ao mastigar', { idade: 70 }), /arterite/i, 'idade + mastigar não bastam');
assert.doesNotMatch(alertas('Dor na mandíbula ao mastigar', { idade: 72 }, [{ id: 'check:atm:ramo_atm_mastigar', opcoes: ['apos_minutos_cansa'] }]), /arterite/i, 'claudicação isolada não basta');
assert.match(alertas('Dor na mandíbula ao mastigar', { idade: 72 }, [{ id: 'check:atm:ramo_atm_mastigar', opcoes: ['apos_minutos_cansa'] }, { id: 'check:atm:ramo_arterite', opcoes: ['visao'] }]), /arterite/i, 'claudicação + idade + critério extra → alerta');
assert.doesNotMatch(alertas('Dor na mandíbula ao mastigar', { idade: 30 }, [{ id: 'check:atm:ramo_atm_mastigar', opcoes: ['apos_minutos_cansa'] }, { id: 'check:atm:ramo_arterite', opcoes: ['visao'] }]), /arterite/i, 'jovem: não sugerir arterite');
// 3) Paciente que só responde "não sei/nenhum": a teia fecha sem inventar diagnóstico (joelho e quadril não têm padrão default).
for (const reg of ['joelho', 'quadril']) {
  const resp = []; let t, n = 0;
  while (n < 12) {
    t = m.teia(m.plano(QP[reg], { idade: 45 }, resp)).find((x) => x.regiaoId === reg);
    if (!t || t.estado === 'fechada' || !t.atual) break;
    const ops = t.atual.opcoes;
    const o = ops.find((x) => /^(nao_sabe|nenhum|nao|nenhuma)$/.test(x.id)) || ops.map((x) => ({ x, s: Object.values(x.efeitos || {}).filter((w) => w > 0).reduce((a, b) => a + b, 0) })).sort((a, b) => a.s - b.s)[0].x;
    resp.push({ id: t.atual.id, opcoes: [o.id] }); n++;
  }
  assert.equal(t.estado, 'fechada', reg + ': não fechou');
  assert.equal(t.direcionamento.principal, null, reg + ': respostas vagas não podem apontar condição');
  assert.match(t.direcionamento.conduta, /Completar local exato|triagem da região/);
}
console.log(`Teia: ${ok}/${tot} condições alcançadas, máx ${maxPassos} passos; alertas de ATM só com critérios combinados; "não sei" não vira diagnóstico OK.`);
