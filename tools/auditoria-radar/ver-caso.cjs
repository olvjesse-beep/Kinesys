// Mostra o que o motor faz com uma QP/HMA: hipóteses, perguntas (com tipo/opções) e testes sugeridos.
// Uso: node tools/auditoria-radar/ver-caso.cjs [--cadastro {"idade":58,"ocupacao":"pedreiro"}] "QP 1" "QP 2" ...
const { carregarMotor } = require('./motor.cjs');
const m = carregarMotor();
const args = process.argv.slice(2); let cadastro = {};
if (args[0] === "--cadastro") { cadastro = JSON.parse(args[1]); args.splice(0, 2); }
for (const t of args) {
  const p = m.plano(t, cadastro), q = m.perguntas(p);
  console.log('\n■ ' + t);
  console.log('  regiões: ' + (p.regioes.map((r) => r.id).join(', ') || '—') + (p.insuficiente ? ' (insuficiente)' : ''));
  console.log('  hipóteses: ' + (p.hipoteses.map((h) => h.nome).join(' | ') || 'NENHUMA'));
  console.log('  alertas: ' + ((p.hmaResultado && p.hmaResultado.alertas || []).map((a) => a.nome).join(' | ') || '—'));
  q.forEach((x) => console.log('  ? [' + x.origem + '] ' + x.texto + (x.opcoes ? '  opções=' + JSON.stringify(x.opcoes) : '') + (x.hipoteseIds ? '  → ' + x.hipoteseIds.join(',') : '')));
  (p.exame.testesPrioritarios || []).slice(0, 6).forEach((x) => console.log('  ✓ [' + x.natureza + '] ' + x.texto));
}
