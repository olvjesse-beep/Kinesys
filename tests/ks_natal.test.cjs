'use strict';
/* Decoração de Natal: só visual, com data para acabar, e o Papai Noel não rouba o toque de nenhum controle. */
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const { JSDOM } = require(process.env.JSDOM_MODULE || 'jsdom');
const raiz = path.join(__dirname, '..'), html = fs.readFileSync(path.join(raiz, 'index.html'), 'utf8');
const arq = html.match(/src="(src\/ui\/ks_natal-[\d.]+\.js)\?v=[^"]+"/); assert.ok(arq, 'index.html carrega a decoração com revisão');
assert.equal(html.match(/ks_natal-/g).length, 1, 'uma única versão carregada');
const fonte = fs.readFileSync(path.join(raiz, arq[1]), 'utf8');

for (const n of ['senta', 'lista', 'dorme', 'treno', 'piloto', 'boneco', 'guirlanda', 'laco', 'bola_v', 'bola_o', 'bola_e', 'estrela', 'sino']) assert.ok(fs.statSync(path.join(raiz, 'assets/natal', n + '.webp')).size > 300, 'figura ' + n);
assert.deepEqual(fs.readdirSync(path.join(raiz, 'assets/natal')).length, 13, 'nenhuma figura sem uso');

async function abrir({ data, desligada, cfg, falha } = {}) {
  const dom = new JSDOM('<!doctype html><body><button id="alvo">Salvar</button></body>', { url: 'https://app.exemplo/', runScripts: 'outside-only', pretendToBeVisual: true });
  const w = dom.window; w.__q = []; w.requestAnimationFrame = f => { w.__q.push(f); return 1; }; w.requestIdleCallback = f => { w.__o = (w.__o || []); w.__o.push(f); return 1; };
  w.Image = class { set src(v) { this._s = v; Promise.resolve().then(() => falha ? this.onerror && this.onerror() : this.onload && this.onload()); } };
  w.document.elementFromPoint = () => w.__sob || null; w.Range.prototype.getClientRects = () => [];
  if (desligada) w.localStorage.setItem('natal_off', '1');
  if (cfg) w.NATAL_CFG = cfg;
  if (data) w.eval(`(()=>{const D=Date;window.Date=class extends D{constructor(...a){super(...(a.length?a:['${data}']));}};})()`);
  w.eval(fonte); return new Promise(r => w.document.readyState === 'loading' ? w.addEventListener('load', () => r(w)) : r(w));
}
const espera = () => new Promise(r => setTimeout(r, 5));
const rodar = async w => { for (let k = 0; k < 40 && w.__o && w.__o.length; k++) { w.__o.splice(0).forEach(f => f({ timeRemaining: () => 50 })); await espera(); } };
let relogio = 0;
function quadros(w, n) { for (let i = 0; i < n; i++) { relogio += 16.7; w.__q.splice(0).forEach(f => f(relogio)); } }

(async () => {
  // período e botão de desligar
  for (const d of ['2026-11-30T23:59:00', '2027-01-01T00:00:00', '2026-07-10T12:00:00', '2030-11-30T12:00:00', '2031-01-01T00:00:00']) assert.equal((await abrir({ data: d })).document.querySelector('.natal-raiz'), null, 'fora do período: ' + d);
  for (const d of ['2026-12-01T00:00:00', '2026-12-31T23:59:00', '2030-12-01T00:00:00']) assert.ok((await abrir({ data: d })).document.querySelector('.natal-raiz'), 'no período: ' + d);
  assert.equal((await abrir({ data: '2026-12-20T12:00:00', desligada: true })).document.querySelector('.natal-raiz'), null, 'natal_off desliga');
  // página aberta na virada do ano: sai sozinha
  let v = await abrir({ data: '2026-12-31T23:59:50' }); await rodar(v); await espera(); quadros(v, 20); assert.ok(v.document.querySelector('.natal-raiz'));
  v.eval("(()=>{const D=Date;window.Date=class extends D{constructor(...a){super(...(a.length?a:['2027-01-01T00:00:01']));}};})()"); relogio += 6000; await new Promise(r => setTimeout(r, 700)); quadros(v, 3); assert.equal(v.document.querySelector('.natal-raiz'), null, 'some em 01/01 sem recarregar'); quadros(v, 5);
  // sem alguma figura, nada aparece pela metade
  let w = await abrir({ cfg: { forcar: true }, falha: true }); await rodar(w); await espera(); assert.equal(w.document.querySelector('.natal-raiz'), null);

  w = await abrir({ cfg: { forcar: true, teste: true, seed: 3 } }); await rodar(w); await espera();
  const D = w.document, r = D.querySelector('.natal-raiz'), N = w.NATAL, pega = D.querySelector('.natal-pega');
  assert.equal(r.getAttribute('aria-hidden'), 'true'); assert.equal(r.querySelectorAll('button,a,input,[tabindex]').length, 0, 'nada recebe foco de teclado');
  const css = [...D.querySelectorAll('style')].map(s => s.textContent).join(''); assert.match(css, /@media print\{\.natal-raiz\{display:none!important\}\}/); assert.match(css, /\.natal-raiz\{[^}]*pointer-events:none/);

  const P = N.P, H = w.innerHeight, W = w.innerWidth;
  const emPe = () => { Object.assign(P, { est: 'lugar', ativ: 'pe', tempo: 1e9, visita: 1e9, x: 400, y: H - 2, vista: P.vista, plat: { el: null, x1: 46, x2: W - 46, y: H - 2 } }); };
  emPe(); quadros(w, 30);
  // anda com os pés no ritmo do deslocamento
  N.atividade('andar'); P.dir = 1; P.tempo = 1e9; const x0 = P.x; quadros(w, 60); assert.ok(P.x > x0 + 20, 'andou');

  const ev = (tipo, x, y) => { const e = new w.MouseEvent(tipo, { bubbles: true, clientX: x, clientY: y, button: 0 }); Object.defineProperty(e, 'pointerId', { value: 1 }); pega.dispatchEvent(e); };
  // salta para um botão acima e pousa nele
  emPe(); quadros(w, 2); P.est = 'impulso'; P.tempo = .1; P.salto = [0, -700]; quadros(w, 200); assert.equal(P.est, 'lugar', 'pousou'); assert.ok(Math.abs(P.y - (H - 2)) < 1);
  // toque simples: o controle de baixo é quem recebe
  emPe(); quadros(w, 5); const alvo = D.getElementById('alvo'); let cliques = 0; alvo.addEventListener('click', () => cliques++); w.__sob = alvo; ev('pointerdown', 400, H - 60); ev('pointerup', 400, H - 60); assert.equal(cliques, 1, 'o toque chega ao botão');
  w.__sob = null; ev('pointerdown', 400, H - 60); ev('pointerup', 400, H - 60); assert.equal(P.ativ, 'ri', 'sem controle embaixo, ele reage');

  // agarrado: cada parte se move por conta própria e os ossos não esticam
  emPe(); quadros(w, 5); ev('pointerdown', 400, H - 70);
  const antes = Object.assign({}, N.A), variou = {}; let esticou = 0;
  const comp = () => { const f = N.forcas(); return Math.hypot(f.j1.x - f.f1.x, f.j1.y - f.f1.y) / Math.hypot(f.o1.x - f.e1.x, f.o1.y - f.e1.y); };
  for (let i = 0; i < 60; i++) { ev('pointermove', 400 + Math.sin(i / 5) * 160, H - 70 - i * 5); quadros(w, 1); if (i > 3) { esticou = Math.max(esticou, Math.abs(comp() / (209 / 101) - 1)); for (const k of Object.keys(antes)) variou[k] = Math.max(variou[k] || 0, Math.abs(N.A[k] - antes[k])); } }
  assert.equal(P.est, 'preso'); assert.equal(cliques, 1, 'arrastar não clica');
  for (const k of ['T', 'C', 'b1', 'a1', 'b2', 'a2', 'c1', 'p1', 'c2', 'p2']) assert.ok(variou[k] > 6, 'parte solta reage: ' + k + ' ' + variou[k]);
  assert.ok(esticou < .12, 'ossos mantêm o tamanho: ' + esticou);
  // arremessado: fica dentro da tela, cai, levanta e volta a ficar de pé
  ev('pointermove', 700, 200); quadros(w, 2); ev('pointerup', 700, 200); assert.equal(P.est, 'voa');
  const passou = new Set(); for (let i = 0; i < 900 && P.est !== 'lugar'; i++) { quadros(w, 1); passou.add(P.est); if (P.est === 'voa') for (const p of Object.values(N.forcas())) assert.ok(p.x > -2 && p.x < W + 2 && p.y < H + 2 && Number.isFinite(p.x + p.y), 'dentro da tela'); }
  assert.ok(passou.has('caido') && passou.has('levanta'), [...passou].join()); assert.equal(P.est, 'lugar'); quadros(w, 60); assert.ok(Math.abs(N.A.T) < 6, 'de pé: ' + N.A.T);
  console.log('ks_natal: período, desligar, toque livre, caminhada e corpo articulado OK');
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
