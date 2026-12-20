'use strict';
// Teste em massa da teia do Radar (dados 100% sintéticos; não acessa banco, rede ou pacientes).
// Gera HMAs combinando região × linguagem leiga × negações × modificadores × idade e percorre a teia com respostas
// aleatórias (semente fixa por caso → reprodutível). Invariantes verificadas em cada caso:
//   1) nada lança exceção;  2) a teia da região fecha em ≤ 10 passos;  3) o direcionamento tem conduta;
//   4) arterite de células gigantes nunca é sugerida abaixo de 50 anos;  5) a mesma sequência dá o mesmo resultado (amostra).
// Uso: node tools/auditoria-radar/teia_massa.cjs --casos 300000 [--workers 7] [--inicio 0] [--saida relatorio.json]
const { Worker, isMainThread, parentPort, workerData } = require('node:worker_threads');
const os = require('node:os');
const fs = require('node:fs');

const REGIOES = {
  joelho: ['dor no joelho', 'meu joelho tá doendo', 'joelho inchado', 'dor na frente do joelho', 'joelho falseia'],
  lombar: ['dor lombar', 'dor nas costas embaixo', 'dor na lombar que desce pra perna', 'travou as costas'],
  ombro: ['dor no ombro', 'não consigo levantar o braço', 'ombro dói pra dormir de lado', 'dor no ombro ao pentear'],
  cotovelo: ['dor no cotovelo', 'dor do lado de fora do cotovelo', 'cotovelo dói ao pegar peso'],
  punho_mao: ['dor no punho', 'formigamento na mão', 'dor no polegar', 'mão adormece de noite'],
  quadril: ['dor no quadril', 'dor na virilha', 'dor do lado do quadril', 'dor no quadril ao andar'],
  tornozelo_pe: ['dor no tornozelo', 'torci o pé', 'dor no calcanhar de manhã', 'dor na sola do pé'],
  cervical: ['dor no pescoço', 'torcicolo', 'dor na nuca que vai pro braço'],
  coluna_toracica: ['dor nas costas no meio', 'dor entre as escápulas', 'dor na coluna torácica'],
  atm: ['dor na mandíbula', 'estalo ao mastigar', 'dor na articulação da mandíbula ao abrir a boca'],
  cefaleia: ['dor de cabeça', 'enxaqueca', 'dor de cabeça que começa na nuca'],
};
const MODIFICADORES = ['', ' há 3 meses', ' desde ontem', ' depois de uma queda', ' após corrida', ' piora à noite', ' melhora em repouso',
  ' sem febre', ' nega trauma', ' com inchaço', ' sem formigamento', ' piora ao subir escada', ' desde a cirurgia', ' há anos',
  ', minha mãe tem artrose', ' e perdi 8 kg sem querer', ' com febre', ' não sei dizer quando começou', ' dói muito'];

function rng(seed) { let s = seed >>> 0 || 1; return () => { s = (Math.imul(s, 1103515245) + 12345) >>> 0; return s / 4294967296; }; }

function caso(i) {
  const r = rng(i * 2654435761);
  const regs = Object.keys(REGIOES);
  const reg = regs[Math.floor(r() * regs.length)];
  const frases = REGIOES[reg];
  let hma = frases[Math.floor(r() * frases.length)];
  const nm = Math.floor(r() * 3);
  for (let k = 0; k < nm; k++) hma += MODIFICADORES[Math.floor(r() * MODIFICADORES.length)];
  hma = hma.charAt(0).toUpperCase() + hma.slice(1) + '.';
  const idade = 12 + Math.floor(r() * 75);
  return { i, reg, hma, idade, r };
}

function rodarWorker() {
  const { carregarMotor } = require('./motor.cjs');
  const m = carregarMotor();
  const { inicio, fim } = workerData;
  const falhas = []; const contagem = { casos: 0, fechadas: 0, semHipotese: 0, passos: 0, teiaAusente: 0 };
  for (let i = inicio; i < fim; i++) {
    const c = caso(i);
    try {
      const resp = []; let t, n = 0;
      while (n < 14) {
        const p = m.plano(c.hma, { idade: c.idade }, resp);
        const ts = m.teia(p);
        t = ts.find((x) => x.regiaoId === c.reg) || null;
        if (!t || t.estado === 'fechada' || !t.atual) break;
        const ops = t.atual.opcoes.map((o) => o.id);
        let esc = [ops[Math.floor(c.r() * ops.length)]];
        if (t.atual.tipo === 'multipla' && c.r() < 0.4) esc = [...new Set([...esc, ops[Math.floor(c.r() * ops.length)]])];
        resp.push({ id: t.atual.id, opcoes: esc }); n++;
      }
      contagem.casos++;
      if (!t) { contagem.teiaAusente++; continue; } // HMA não reconhecida como desta região: registrado, não é falha
      if (t.estado !== 'fechada' || n > 10) falhas.push({ i, motivo: `não fechou (${n} passos)`, hma: c.hma, idade: c.idade, resp });
      else contagem.fechadas++;
      contagem.passos += n;
      const d = t.direcionamento;
      if (!d || typeof d.conduta !== 'string' || d.conduta.length < 10) falhas.push({ i, motivo: 'sem conduta', hma: c.hma, idade: c.idade, resp });
      if (d && !d.principal) contagem.semHipotese++;
      if (c.idade < 50) {
        const p = m.plano(c.hma, { idade: c.idade }, resp);
        if ((p.exame.seguranca || []).some((a) => /arterite/i.test(a.titulo || ''))) falhas.push({ i, motivo: 'arterite sugerida < 50 anos', hma: c.hma, idade: c.idade, resp });
      }
      if (i % 97 === 0 && d) {
        const t2 = m.teia(m.plano(c.hma, { idade: c.idade }, resp)).find((x) => x.regiaoId === c.reg);
        if (JSON.stringify(t2 && t2.direcionamento) !== JSON.stringify(d)) falhas.push({ i, motivo: 'não determinístico', hma: c.hma, idade: c.idade, resp });
      }
    } catch (e) {
      falhas.push({ i, motivo: 'exceção: ' + (e && e.message), hma: c.hma, idade: c.idade });
    }
    if (falhas.length > 200) break;
    if ((i - inicio) % 500 === 0) parentPort.postMessage({ progresso: i - inicio });
  }
  parentPort.postMessage({ fim: true, falhas, contagem });
}

if (!isMainThread) rodarWorker();
else {
  const arg = (k, d) => { const i = process.argv.indexOf(k); return i < 0 ? d : process.argv[i + 1]; };
  const total = Number(arg('--casos', '2000'));
  const inicio = Number(arg('--inicio', '0'));
  const nW = Math.max(1, Number(arg('--workers', String(Math.max(1, os.cpus().length - 1)))));
  const saida = arg('--saida', '');
  const t0 = Date.now(); const por = Math.ceil(total / nW); let vivos = 0;
  const geral = { casos: 0, fechadas: 0, semHipotese: 0, passos: 0, teiaAusente: 0 }; const falhas = []; const prog = new Array(nW).fill(0);
  let ultimo = 0;
  for (let w = 0; w < nW; w++) {
    const a = inicio + w * por, b = Math.min(inicio + total, a + por); if (a >= b) continue; vivos++;
    const wk = new Worker(__filename, { workerData: { inicio: a, fim: b } });
    wk.on('message', (msg) => {
      if (msg.progresso !== undefined) {
        prog[w] = msg.progresso; const feito = prog.reduce((x, y) => x + y, 0);
        if (Date.now() - ultimo > 30000) { ultimo = Date.now(); console.log(`progresso ${feito}/${total} (${((Date.now() - t0) / 1000) | 0}s)`); }
        return;
      }
      for (const k of Object.keys(geral)) geral[k] += msg.contagem[k];
      falhas.push(...msg.falhas);
    });
    wk.on('error', (e) => { falhas.push({ motivo: 'worker: ' + e.message }); });
    wk.on('exit', () => {
      if (--vivos) return;
      const seg = ((Date.now() - t0) / 1000).toFixed(1);
      const rel = { total, inicio, segundos: Number(seg), ...geral, passosMedios: +(geral.passos / Math.max(1, geral.fechadas)).toFixed(2), falhas: falhas.slice(0, 200), nFalhas: falhas.length };
      if (saida) fs.writeFileSync(saida, JSON.stringify(rel, null, 1));
      console.log(`Teia em massa: ${geral.casos} casos em ${seg}s; fechadas ${geral.fechadas}; sem hipótese suficiente ${geral.semHipotese}; HMA fora da região ${geral.teiaAusente}; passos médios ${rel.passosMedios}; falhas ${falhas.length}`);
      const porMotivo = {}; falhas.forEach((f) => { const k = f.motivo.replace(/\(\d+ passos\)/, ''); porMotivo[k] = (porMotivo[k] || 0) + 1; });
      if (falhas.length) { console.log(porMotivo); console.log(falhas.slice(0, 5)); process.exitCode = 1; }
    });
  }
}
