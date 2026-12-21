'use strict';
/* Gera exercicios/modelos.json a partir do catálogo (21/12/2026).
 * Cada condição lista "papéis" do programa (mobilidade, controle, força, equilíbrio…)
 * por expressão sobre o nome do vídeo e a região. Para cada nível o gerador escolhe,
 * entre os vídeos que cumprem o papel, o de dificuldade mais próxima do nível,
 * preferindo exercícios simples (sem combinações "A + B") e sem repetir vídeo no modelo.
 * Condições já existentes mantêm id, textos e referências; só os exercícios são refeitos.
 * Uso: node tools/exercicios/gerar_modelos.cjs [--check]
 */
const fs = require('fs');
const path = require('path');
const raiz = path.join(__dirname, '..', '..');
const catalogo = JSON.parse(fs.readFileSync(path.join(raiz, 'exercicios/catalogo.json'), 'utf8')).itens;
const arquivo = path.join(raiz, 'exercicios/modelos.json');
const atual = JSON.parse(fs.readFileSync(arquivo, 'utf8'));
const { CONDICOES } = require('./modelos_spec.cjs');

const DOSE = {
  Mobilidade: { se: 2, re: '10', de: 30 },
  Alongamento: { se: 2, re: '30 s', de: 30 },
  'Liberação miofascial': { se: 1, re: '60 s', de: 30 },
  Fortalecimento: [{ se: 2, re: '10', de: 60 }, { se: 3, re: '10', de: 60 }, { se: 3, re: '8 a 12', de: 90 }],
  'Equilíbrio e propriocepção': { se: 3, re: '30 s', de: 30 },
  'Reabilitação vestibular': { se: 3, re: '30 s', de: 30 },
  'Coordenação e motricidade': { se: 2, re: '10', de: 30 },
  'Neurodinâmica': { se: 2, re: '10', de: 30 },
  'Pliometria e agilidade': { se: 3, re: '8', de: 60 },
  Condicionamento: { se: 1, re: '10 min', de: 60 }
};
function dose(item, nivel) {
  const d = DOSE[item.o] || DOSE.Fortalecimento;
  const x = Array.isArray(d) ? d[nivel - 1] : d;
  if (/isom[eé]tric/i.test(item.n)) return { se: nivel === 1 ? 3 : 4, re: '30 s', de: 60 };
  return { ...x };
}
const norm = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
function escolher(papel, nivel, usados, anteriores, teto) {
  const [expr, regiao, tipo] = papel;
  const re = new RegExp(expr, 'i');
  let c = catalogo.filter((e) => re.test(e.n) && (!regiao || norm(e.g).startsWith(norm(regiao))) && (!tipo || e.o === tipo) && !usados.has(e.v));
  if (!c.length) return null;
  if (teto && c.some((e) => e.d <= teto)) c = c.filter((e) => e.d <= teto);
  const extra = /\s\+\s|associad|salto|em dupla|dupla:|olhos fechados/i;
  const pedeExtra = extra.test(expr);
  const peso = (e) => Math.abs(e.d - nivel) * 10 + (!pedeExtra && extra.test(e.n) ? 12 : 0) + (anteriores.has(e.v) ? 3 : 0) + e.n.length / 40;
  c = c.sort((a, b) => peso(a) - peso(b) || a.n.localeCompare(b.n));
  return c[0];
}
const slug = (s) => norm(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const faltas = [];
const modelos = [];
const existentes = new Map();
atual.modelos.forEach((m) => existentes.set(m.grupo + '|' + m.nivel, m));
for (const c of CONDICOES) {
  const anteriores = new Set();
  for (const nivel of [1, 2, 3]) {
    const antigo = existentes.get((c.grupoAntigo || c.grupo) + '|' + nivel);
    const papeis = (c.niveis && c.niveis[nivel - 1]) || c.papeis;
    const usados = new Set();
    const itens = [];
    papeis.forEach((p) => {
      const e = escolher(p, nivel, usados, anteriores, c.teto);
      if (!e) { faltas.push(c.grupo + ' n' + nivel + ': ' + p[0]); return; }
      usados.add(e.v);
      itens.push({ v: e.v, ...dose(e, nivel) });
    });
    itens.forEach((i) => anteriores.add(i.v));
    const base = antigo || {};
    const nomeNivel = c.categoria === 'Pós-operatório' ? 'fase' : 'nível';
    modelos.push({
      id: base.id || slug(c.grupo) + '-' + nivel,
      grupo: c.grupo,
      regiao: c.regiao || base.regiao,
      categoria: c.categoria || base.categoria,
      nivel,
      titulo: c.grupo + ' · ' + nomeNivel + ' ' + nivel,
      orientacoes: c.orientacoes || base.orientacoes,
      dias: c.dias || base.dias || [1, 3, 5],
      vezes: c.vezes || base.vezes || 1,
      objetivoClinico: (c.objetivos && c.objetivos[nivel - 1]) || base.objetivoClinico,
      progressaoClinica: c.progressao || base.progressaoClinica,
      aplicabilidadeClinica: c.aplicabilidade || base.aplicabilidadeClinica,
      referencias: c.referencias || base.referencias,
      itens
    });
  }
}
const curtos = modelos.filter((m) => m.itens.length < 6).map((m) => m.id + ' (' + m.itens.length + ')');
if (faltas.length || curtos.length) {
  console.error('Papéis sem vídeo:\n  ' + faltas.join('\n  ') + (curtos.length ? '\nModelos com menos de 6 exercícios:\n  ' + curtos.join('\n  ') : ''));
  process.exit(1);
}
if (!process.argv.includes('--check')) fs.writeFileSync(arquivo, JSON.stringify({ versao: atual.versao, modelos }) + '\n');
console.log(new Set(modelos.map((m) => m.grupo)).size + ' condições, ' + modelos.length + ' modelos, ' + modelos.reduce((s, m) => s + m.itens.length, 0) + ' exercícios');
