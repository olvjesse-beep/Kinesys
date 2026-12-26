/* KineSys — tema de Natal 2.0.0 (26/12/2026)
 * Guirlanda de pinheiro com luzes e enfeites, trenó com renas e um Papai Noel realista que anda pela tela.
 * Ele passeia pelos botões e pelo rodapé, senta, lê a lista, cochila, acena, olha para o cursor e pode ser
 * agarrado, balançado e arremessado; depois vai embora no trenó.
 * O corpo é um boneco articulado (cabeça, tronco, braços, antebraços, coxas, pernas e pés). Só visual: assets/natal movidos por transform. Medições só com o navegador ocioso.
 * Todo ano, entra sozinha em 01/12 e sai em 01/01, inclusive com a página aberta. Desliga: localStorage natal_off=1. Some na impressão. Toque simples passa para o botão de baixo.
 */
(function () {
  'use strict';
  if (window.__natalAtivo) return; window.__natalAtivo = true;
  var CFG = Object.assign({ alvos: 'button', forcar: false, seed: 0, visita: [75, 170], intervalo: [30, 75], primeira: 4, base: 'assets/natal/' }, window.NATAL_CFG || {});
  function noPeriodo(d) { return d.getMonth() === 11; } // só dezembro, todo ano: entra em 01/12 e sai em 01/01
  if (!CFG.forcar && !noPeriodo(new Date())) return;
  try { if (localStorage.getItem('natal_off') === '1') return; } catch (e) { }

  var REV = '?v=20261226-r1';
  var semente = CFG.seed || (Date.now() % 100000);
  function rnd() { semente = (semente + 0x6D2B79F5) | 0; var q = Math.imul(semente ^ (semente >>> 15), 1 | semente); q = (q + Math.imul(q ^ (q >>> 7), 61 | q)) ^ q; return ((q ^ (q >>> 14)) >>> 0) / 4294967296; }
  function entre(a) { return a[0] + rnd() * (a[1] - a[0]); }
  function limitar(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function agora() { return performance.now(); }
  function url(n) { return CFG.base + n + '.webp' + REV; }
  function no(classe, pai) { var d = document.createElement('div'); d.className = classe; if (pai) pai.appendChild(d); return d; }

  /* figuras inteiras: [largura, altura, quadros, eixo x dos pés] em pixels do arquivo */
  var FIG = { senta: [143, 296, 1, 71], lista: [147, 300, 1, 55], dorme: [205, 242, 1, 102], treno: [860, 231, 6, 0], piloto: [129, 161, 1, 0] };
  /* boneco articulado: [x, y, largura, altura, junta x, junta y] dentro de boneco.webp; f_ = de frente, l_ = de lado, _e = lado de trás */
  var FOLHA = [420, 316], PEC = {
    f_tronco: [0, 0, 131, 147, 65.7, 118.1],
    l_tronco: [133, 0, 117, 147, 57.9, 118.1],
    f_perna: [252, 0, 47, 106, 25.4, 23.5],
    ant_aberta: [301, 0, 43, 102, 19.9, 86.8],
    l_coxa: [346, 0, 43, 94, 21.1, 24.3],
    l_coxa_e: [0, 149, 43, 94, 21.1, 24.3],
    f_coxa: [45, 149, 45, 92, 21.9, 25.8],
    l_perna: [92, 149, 39, 89, 19.6, 21.5],
    l_perna_e: [133, 149, 39, 89, 19.6, 21.5],
    ant_solta: [174, 149, 35, 89, 14.5, 15.3],
    ant_solta_e: [211, 149, 35, 89, 14.5, 15.3],
    l_cabeca: [248, 149, 72, 85, 30.5, 65.3],
    f_cabeca: [322, 149, 76, 83, 34.0, 63.0],
    braco: [0, 245, 36, 71, 16.8, 16.8],
    braco_e: [38, 245, 36, 71, 16.8, 16.8],
    l_pe: [76, 245, 51, 33, 11.3, 9.4],
    l_pe_e: [129, 245, 51, 33, 11.3, 9.4]
  };
  /* marcha, a cada 5% do ciclo: coxa, perna, pé (graus) e altura do quadril. O pé de apoio fica parado no chão. */
  var MARCHA = [[36.1,14.3,16.0,305.5],[37.7,9.0,6.5,304.2],[34.7,5.7,0.0,307.1],[30.4,1.2,0.0,313.1],[23.7,-1.4,0.0,319.8],[17.0,-3.7,0.0,324.8],[12.8,-8.0,0.0,326.0],[11.6,-14.8,0.0,323.2],[14.3,-24.4,-2.7,317.2],[18.8,-34.2,-9.4,310.4],[22.1,-42.0,-18.3,305.5],[23.6,-46.9,-28.1,304.2],[22.2,-49.8,-36.0,307.1],[21.0,-49.1,-37.9,313.1],[24.6,-43.0,-34.0,319.8],[29.4,-32.1,-24.0,324.8],[32.4,-18.2,-13.1,326.0],[28.4,-0.1,-1.8,323.2],[30.4,10.8,9.4,317.2],[31.4,17.8,14.2,310.4]], PASSADA = 400;
  var CURVA_LUZ = [[.08, .456], [.15, .281], [.22, .619], [.29, .46], [.36, .799], [.43, .561], [.5, .808], [.57, .558], [.64, .753], [.71, .467], [.78, .682], [.85, .282], [.92, .43]];
  var W = 0, H = 0, t = 0, ESC = .43, ESCT = .5;

  var estilo = document.createElement('style');
  estilo.textContent =
    '.natal-raiz{position:fixed;inset:0;pointer-events:none;z-index:2147482999;overflow:hidden;contain:strict;-webkit-user-select:none;user-select:none}' +
    '.natal-raiz *{position:absolute;pointer-events:none;box-sizing:border-box}' +
    '.natal-guirlanda{left:0;top:0;transition:opacity .35s}' +
    '.natal-arco{background:center/100% 100% no-repeat;filter:drop-shadow(0 3px 3px rgba(10,40,35,.22))}' +
    '.natal-luz{border-radius:50%;background:radial-gradient(circle,#fffbe8 0 13%,rgba(255,214,120,.85) 22%,rgba(255,180,70,.32) 45%,rgba(255,170,60,0) 70%);animation:natal-pisca 3.4s ease-in-out infinite}' +
    '.natal-enfeite{transform-origin:50% 0;animation:natal-balanca 4.6s ease-in-out infinite;filter:drop-shadow(0 3px 2px rgba(10,40,35,.25))}' +
    '.natal-enfeite i{left:50%;top:0;width:1px;margin-left:-.5px;background:linear-gradient(#c9a35a,#8a6a2c)}' +
    '.natal-enfeite b{left:0;background:center/contain no-repeat}' +
    '.natal-laco{background:center/contain no-repeat;filter:drop-shadow(0 2px 2px rgba(10,40,35,.3))}' +
    '.natal-treno,.natal-noel,.natal-boneco,.natal-pega{left:0;top:0;will-change:transform;visibility:hidden}' +
    '.natal-treno>div,.natal-pose{background-repeat:no-repeat}' +
    '.natal-treno{filter:drop-shadow(0 6px 5px rgba(10,30,30,.18))}' +
    '.natal-noel{width:0;height:0}' +
    '.natal-boneco{width:0;height:0}.natal-vista{left:0;top:0;width:0;height:0;opacity:0;transition:opacity .14s linear}.natal-vista.ativa{opacity:1}.natal-vista div{background-repeat:no-repeat;will-change:transform}' +
    '.natal-corpo{width:0;height:0;left:0;top:0}' +
    '.natal-pose{opacity:0;transition:opacity .16s linear}' +
    '.natal-pose.ativa{opacity:1}' +
    '.natal-pega{pointer-events:auto!important;cursor:grab;touch-action:none;border-radius:45%}' +
    '.natal-pega.segurando{cursor:grabbing}' +
    '.natal-sombra{border-radius:50%;background:radial-gradient(closest-side,rgba(15,35,35,.34),rgba(15,35,35,0));transition:opacity .2s}' +
    '.natal-brilho{width:7px;height:7px;margin:-3px;border-radius:50%;background:radial-gradient(circle,#fff 0 20%,#ffd978 40%,rgba(255,200,80,0) 72%);animation:natal-some .9s ease-out forwards}' +
    '.natal-balao{left:0;top:0;max-width:210px;padding:8px 12px;border-radius:12px;background:#fff;color:#5c1018;font:600 13px/1.3 inherit;font-family:inherit;box-shadow:0 6px 20px rgba(15,35,35,.22);text-align:center;opacity:0;transition:opacity .16s;will-change:transform}' +
    '.natal-balao.ativo{opacity:1}' +
    '@keyframes natal-pisca{0%,100%{opacity:.95}50%{opacity:.28}}' +
    '@keyframes natal-balanca{0%,100%{transform:rotate(-2.4deg)}50%{transform:rotate(2.4deg)}}' +
    '@keyframes natal-some{to{opacity:0;transform:translateY(26px) scale(.3)}}' +
    '@media print{.natal-raiz{display:none!important}}';

  var raiz = no('natal-raiz'); raiz.setAttribute('aria-hidden', 'true');
  var elGuir = no('natal-guirlanda', raiz), elTreno = no('natal-treno', raiz), elSombra = no('natal-sombra', raiz), elNoel = no('natal-noel', raiz), balao = no('natal-balao', raiz);
  var elCarro = no('', elTreno), elPiloto = no('', elTreno), elCorpo = no('natal-corpo', elNoel), elBon = no('natal-boneco', raiz), elPega = no('natal-pega', raiz), poses = {};
  ['senta', 'lista', 'dorme'].forEach(function (n) { poses[n] = no('natal-pose', elCorpo); });

  function dimensionar() {
    W = window.innerWidth; H = window.innerHeight;
    ESC = (W < 700 ? 104 : 126) / 300; ESCT = (W < 700 ? 300 : 430) / 860;
    Object.keys(poses).forEach(function (n) { var f = FIG[n], s = poses[n].style; s.width = f[0] * ESC + 'px'; s.height = f[1] * ESC + 'px'; s.backgroundSize = f[0] * f[2] * ESC + 'px 100%'; s.left = -f[3] * ESC + 'px'; s.top = -f[1] * ESC + 'px'; });
    var f = FIG.treno, c = elCarro.style, p = elPiloto.style;
    elTreno.style.width = c.width = f[0] * ESCT + 'px'; elTreno.style.height = c.height = f[1] * ESCT + 'px'; c.backgroundSize = f[0] * f[2] * ESCT + 'px 100%';
    p.left = 106.4 * ESCT + 'px'; p.top = -.5 * ESCT + 'px'; p.width = 129 * ESCT + 'px'; p.height = 161 * ESCT + 'px'; p.backgroundSize = '100% 100%';
    vestirBoneco();
    var lp = 124 * ESC, hp = 292 * ESC; elPega.style.cssText = 'width:' + lp + 'px;height:' + hp + 'px;margin:' + -hp / 2 + 'px 0 0 ' + -lp / 2 + 'px';
    elSombra.style.width = 130 * ESC + 'px'; elSombra.style.height = 20 * ESC + 'px';
  }

  /* ---------------- medição: onde há texto ou controle ---------------- */
  var CLIC = 'button,a,input,select,textarea,label,img,svg,canvas,[role="button"]', memo = new Map();
  function ocupado(x, y) {
    if (x < 0 || y < 0 || x >= W || y >= H) return false;
    var el = document.elementFromPoint(x, y); if (!el || el === document.body || el === document.documentElement) return false;
    if (el === elPega) return false;
    if (el.closest(CLIC + ',#ks_sidebar')) return true;
    var rs = memo.get(el);
    if (!rs) {
      rs = [];
      for (var n = el.firstChild; n; n = n.nextSibling) if (n.nodeType === 3 && n.textContent.trim()) { var g = document.createRange(); g.selectNodeContents(n); rs.push.apply(rs, g.getClientRects()); }
      memo.set(el, rs);
    }
    for (var i = 0; i < rs.length; i++) if (x >= rs[i].left - 8 && x <= rs[i].right + 8 && y >= rs[i].top - 5 && y <= rs[i].bottom + 5) return true;
    return false;
  }
  function areaLivre(x, y) { // cabe o Papai Noel em pé em (x, y) sem cobrir texto?
    var l = 34 * ESC / .42, a = 296 * ESC;
    for (var yy = y - a; yy < y - 3; yy += a / 7) for (var xx = x - l; xx <= x + l; xx += l / 2) if (ocupado(xx, yy)) return false;
    return true;
  }
  var plats = [];
  function medirBotoes() {
    var lista = [], els = document.querySelectorAll(CFG.alvos);
    for (var i = 0; i < els.length && lista.length < 60; i++) {
      var r = els[i].getBoundingClientRect();
      if (r.width < 34 || r.height < 14 || r.top < 130 || r.bottom > H - 4 || r.left < 0 || r.right > W) continue;
      if (els[i].closest('table,dialog,[role="dialog"],#ks_sidebar')) continue;
      lista.push({ el: els[i], x1: r.left + 6, x2: r.right - 6, y: r.top + 1 });
    }
    if (P.plat && P.plat.el) {
      var novo = lista.filter(function (p) { return p.el === P.plat.el; })[0];
      if (novo) { P.x += novo.x1 - P.plat.x1; P.y += novo.y - P.plat.y; P.plat = novo; } else if (P.est === 'lugar') cair(0, 0);
    }
    plats = lista;
  }
  function chao() { return { el: null, x1: 46, x2: W - 46, y: H - 2 }; }

  /* ---------------- guirlanda: ocupa só o vão livre do topo ---------------- */
  var ENFEITES = [['bola_v', 25, 29], ['estrela', 25, 27], ['bola_o', 23, 27], ['sino', 24, 28], ['bola_e', 24, 27]], assinatura = '', colunas = [], tarefas = [], PC = 14;
  function curva(u) { u = u * 2 - 1; return .25 + .45 * (1 - u * u * 1.21); }
  function planejar() {
    var trechos = [], ini = -1;
    for (var k = 0; k <= colunas.length; k++) {
      var ok = k < colunas.length && colunas[k] >= 58;
      if (ok && ini < 0) ini = k;
      if (!ok && ini >= 0) { var a = ini * PC, b = Math.min(W, (k - 1) * PC); if (a <= PC) a = 0; if (b >= W - 2 * PC) b = W; if (b - a >= 56) trechos.push([a, b]); ini = -1; }
    }
    return trechos;
  }
  function montarGuirlanda() {
    var trechos = planejar(), livres = colunas.slice(), chave = W + '|' + trechos.join(';') + '|' + livres.map(function (v) { return v > 92 ? 1 : 0; }).join('');
    if (chave === assinatura) { elGuir.style.opacity = 1; return; }
    assinatura = chave; elGuir.textContent = '';
    var ie = 0;
    function laco(x) { no('natal-laco', elGuir).style.cssText = 'width:40px;height:36px;left:' + (x - 20) + 'px;top:-3px;background-image:url("' + url('laco') + '")'; }
    function pendurar(x, y, fio) {
      var tipo = ENFEITES[ie++ % ENFEITES.length], livre = Math.min(livres[Math.floor(x / PC)] || 0, livres[Math.floor(x / PC) + 1] || 99);
      while (fio > 6 && y + fio + tipo[2] > livre - 3) fio -= 4;
      if (y + fio + tipo[2] > livre - 1) return;
      var e = document.createElement('div'), f = document.createElement('i'), b = document.createElement('b'); e.className = 'natal-enfeite'; elGuir.insertBefore(e, elGuir.firstChild);
      e.style.cssText = 'left:' + (x - tipo[1] / 2) + 'px;top:' + y + 'px;width:' + tipo[1] + 'px;height:' + (fio + tipo[2]) + 'px;animation-delay:' + (-rnd() * 4.6).toFixed(2) + 's;animation-duration:' + (4 + rnd() * 1.6).toFixed(2) + 's';
      f.style.height = fio + 2 + 'px'; b.style.cssText = 'top:' + fio + 'px;width:' + tipo[1] + 'px;height:' + tipo[2] + 'px;background-image:url("' + url(tipo[0]) + '")'; e.appendChild(f); e.appendChild(b);
    }
    trechos.forEach(function (tr) {
      var larg = tr[1] - tr[0];
      if (larg < 100) { // vão pequeno: um laço com enfeites no lugar da guirlanda
        var mx = (tr[0] + tr[1]) / 2; [[-14, 12], [0, 24], [14, 15]].forEach(function (d) { pendurar(mx + d[0], 20, d[1]); }); laco(mx); return;
      }
      var n = Math.max(1, Math.round(larg / 260)), w = larg / n, h = Math.min(w, 300) * .209;
      for (var i = 0; i < n; i++) {
        var x0 = tr[0] + i * w, y0 = -h * .16, arco = no('natal-arco', elGuir);
        // enfeites primeiro: ficam atrás dos ramos
        [.17, .335, .5, .665, .83].forEach(function (u, k) {
          if (w < 210 && k % 2) return;
          pendurar(x0 + u * w, y0 + curva(u) * h + 5, [13, 22, 9, 24, 15][k]);
        });
        arco.style.cssText = 'left:' + (x0 - 3) + 'px;top:' + y0 + 'px;width:' + (w + 6) + 'px;height:' + h + 'px;background-image:url("' + url('guirlanda') + '")' + (i % 2 ? ';transform:scaleX(-1)' : '');
        CURVA_LUZ.forEach(function (l, k) { if (w < 210 && k % 2) return; var g = no('natal-luz', elGuir); g.style.cssText = 'width:17px;height:17px;left:' + (x0 + (i % 2 ? 1 - l[0] : l[0]) * w - 8.5) + 'px;top:' + (y0 + l[1] * h - 8.5) + 'px;animation-delay:' + (-(k % 4) * .85 - rnd() * .3).toFixed(2) + 's'; });
      }
      for (var j = 0; j <= n; j++) {
        laco(limitar(tr[0] + j * w, 17, W - 17));
      }
    });
    elGuir.style.opacity = 1;
  }
  var ocioso = window.requestIdleCallback ? function (f) { window.requestIdleCallback(f, { timeout: 1200 }); } : function (f) { setTimeout(function () { f(null); }, 120); };
  function rodarTarefas(d) {
    var fim = agora() + (d && d.timeRemaining ? limitar(d.timeRemaining(), 3, 9) : 5);
    while (tarefas.length && agora() < fim) tarefas.shift()();
    if (tarefas.length) ocioso(rodarTarefas);
  }
  function medir() {
    if (fim || tarefas.length || rolando || document.hidden) return;
    var novas = []; memo = new Map();
    tarefas.push(medirBotoes);
    for (var k = 0; k * PC < W; k++) (function (k) { tarefas.push(function () { var y = 4; while (y < 108 && !ocupado(k * PC, y)) y += 8; novas[k] = y; }); })(k);
    tarefas.push(function () { if (!rolando) { colunas = novas; montarGuirlanda(); } });
    ocioso(rodarTarefas);
  }
  var pedido = 0; function medirLogo(ms) { clearTimeout(pedido); pedido = setTimeout(medir, ms || 60); }

  /* ---------------- trenó ---------------- */
  var TR = { ativo: false, x: 0, y: 0, v: 165, levar: false, piloto: true, cols: {}, mascara: '', quadro: -1 }, proxVisita = 0, PCT = 12;
  function colunaTreno(k, y) { var h = FIG.treno[1] * ESCT; for (var d = 4; d < h; d += h / 7) if (ocupado(k * PCT, y + d)) return true; return false; }
  function partirTreno(levar) {
    memo = new Map(); var melhor = 0, menos = Infinity;
    for (var y = 34; y <= 154; y += 20) { var n = 0; for (var k = 1; k * PCT < W; k += 4) if (colunaTreno(k, y)) n++; if (n < menos) { menos = n; melhor = y; } }
    TR.cols = {}; TR.ativo = true; TR.levar = levar; TR.piloto = !levar; TR.x = -FIG.treno[0] * ESCT - 20; TR.y = melhor; TR.alvo = levar ? 0 : W * (.25 + rnd() * .45);
  }
  function assento() { return [TR.x + 170 * ESCT, TR.y + 150 * ESCT]; }
  function passoTreno(dt) {
    if (!TR.ativo) { if (P.est === 'fora' && t >= proxVisita && prontas) partirTreno(false); return; }
    TR.x += TR.v * dt;
    if (!TR.levar && P.est === 'fora' && TR.piloto && assento()[0] > TR.alvo && !leve) { TR.piloto = false; var a = assento(); P.x = a[0]; P.y = a[1]; P.est = 'desce'; P.dir = 1; P.ang = 0; P.visita = t + entre(CFG.visita); P.alvo = escolherDescida(); vista(''); vista('f'); posar('desce', 1); }
    if (TR.levar && !TR.piloto && P.est === 'espera' && assento()[0] > P.x - 40) { P.est = 'sobe'; P.t0 = t; P.de = [P.x, P.y]; }
    if (TR.x > W + 30) { TR.ativo = false; TR.levar = false; if (P.est === 'fora') proxVisita = t + entre(CFG.intervalo); else if (P.est === 'espera' || P.est === 'sobe') { P.est = 'fora'; proxVisita = t + entre(CFG.intervalo); } }
  }
  function recortarTreno() { // passa por trás de texto e controle: só o trecho sobreposto fica escondido
    var larg = FIG.treno[0] * ESCT, a = Math.floor(TR.x / PCT), b = Math.ceil((TR.x + larg) / PCT), fx = [], ult = null, m = '';
    for (var k = a; k <= b; k++) {
      if (TR.cols[k] === undefined) TR.cols[k] = colunaTreno(k, TR.y);
      if (!TR.cols[k]) continue;
      var i = k * PCT - 12, f = k * PCT + 12; if (ult && i - ult[1] < 70) ult[1] = f; else fx.push(ult = [i, f]);
    }
    if (fx.length) m = 'linear-gradient(90deg,#000 0,' + fx.map(function (f) { var x1 = f[0] - TR.x, x2 = f[1] - TR.x; return '#000 ' + (x1 - 14).toFixed(1) + 'px,transparent ' + x1.toFixed(1) + 'px,transparent ' + x2.toFixed(1) + 'px,#000 ' + (x2 + 14).toFixed(1) + 'px'; }).join(',') + ')';
    if (m !== TR.mascara) { TR.mascara = m; elTreno.style.webkitMaskImage = m; elTreno.style.maskImage = m; }
  }
  function pintarTreno() {
    var v = TR.ativo && !rolando ? 'visible' : 'hidden'; if (elTreno.style.visibility !== v) elTreno.style.visibility = v;
    if (!TR.ativo) return;
    recortarTreno();
    var q = Math.floor(t * 10) % 6; if (q !== TR.quadro) { TR.quadro = q; elCarro.style.backgroundPosition = -q * FIG.treno[0] * ESCT + 'px 0'; }
    elPiloto.style.opacity = TR.piloto ? 1 : 0;
    elTreno.style.transform = 'translate3d(' + TR.x.toFixed(1) + 'px,' + (TR.y + Math.sin(t * 1.7) * 5).toFixed(1) + 'px,0) rotate(' + (Math.sin(t * 1.7 + .9) * .9).toFixed(2) + 'deg)';
  }

  /* ---------------- boneco articulado ---------------- */
  // ângulos absolutos em graus: 0 = para baixo, positivo = para a direita da tela; T = tronco, C = cabeça (0 = reto)
  var A = {}, V = {}, JUNTAS = ['T', 'C', 'b1', 'a1', 'b2', 'a2', 'c1', 'p1', 'c2', 'p2'], pecas = [], vistas = {}, UN = 0, FO = 0;
  JUNTAS.forEach(function (j) { A[j] = V[j] = 0; });
  var RAD = Math.PI / 180;
  function novaPeca(pai, nome, esp) { var p = { el: no('', pai), n: nome, d: PEC[nome], esp: esp ? -1 : 1 }; pecas.push(p); return p; }
  var F = {}, L = {};
  function montarBoneco() {
    var f = vistas.f = no('natal-vista', elBon), l = vistas.l = no('natal-vista', elBon);
    F.c1 = novaPeca(f, 'f_coxa'); F.c2 = novaPeca(f, 'f_coxa', 1); F.p1 = novaPeca(f, 'f_perna'); F.p2 = novaPeca(f, 'f_perna', 1); F.T = novaPeca(f, 'f_tronco');
    F.b1 = novaPeca(f, 'braco', 1); F.b2 = novaPeca(f, 'braco'); F.C = novaPeca(f, 'f_cabeca');
    F.s1 = novaPeca(f, 'ant_solta', 1); F.s2 = novaPeca(f, 'ant_solta'); F.m1 = novaPeca(f, 'ant_aberta'); F.m2 = novaPeca(f, 'ant_aberta', 1);
    L.be = novaPeca(l, 'braco_e'); L.ae = novaPeca(l, 'ant_solta_e'); L.ce = novaPeca(l, 'l_coxa_e'); L.fe = novaPeca(l, 'l_pe_e'); L.pe = novaPeca(l, 'l_perna_e');
    L.c = novaPeca(l, 'l_coxa'); L.f = novaPeca(l, 'l_pe'); L.p = novaPeca(l, 'l_perna'); L.T = novaPeca(l, 'l_tronco'); L.C = novaPeca(l, 'l_cabeca'); L.b = novaPeca(l, 'braco'); L.a = novaPeca(l, 'ant_solta');
  }
  function vestirBoneco() {
    UN = 300 / 767 * ESC; // medidas do corpo (altura 767) → pixels da tela
    pecas.forEach(function (p) { var d = p.d, s = p.el.style; s.width = d[2] * ESC + 'px'; s.height = d[3] * ESC + 'px'; s.left = -d[4] * ESC + 'px'; s.top = -d[5] * ESC + 'px'; s.transformOrigin = d[4] * ESC + 'px ' + d[5] * ESC + 'px'; s.backgroundSize = FOLHA[0] * ESC + 'px ' + FOLHA[1] * ESC + 'px'; s.backgroundPosition = -d[0] * ESC + 'px ' + -d[1] * ESC + 'px'; });
  }
  function por(p, x, y, g) { p.el.style.transform = 'translate(' + x.toFixed(2) + 'px,' + y.toFixed(2) + 'px) rotate(' + g.toFixed(2) + 'deg)' + (p.esp < 0 ? ' scaleX(-1)' : ''); }
  function ponta(o, g, c) { return [o[0] + Math.sin(g * RAD) * c * UN, o[1] + Math.cos(g * RAD) * c * UN]; }
  function girado(o, g, dx, dy) { var c = Math.cos(g * RAD), s = Math.sin(g * RAD); return [o[0] + (c * dx - s * dy) * UN, o[1] + (s * dx + c * dy) * UN]; }
  /* medidas: braço 101, antebraço 100 (mão até 180), coxa 116, perna 209 */
  function esqueleto(q) { // quadril em q; devolve as juntas
    var o = [q[0], q[1]], s = {}; s.q = o; s.n = girado(o, A.T, 0, -272);
    s.o1 = girado(o, A.T, -106, -250); s.o2 = girado(o, A.T, 106, -250); s.e1 = ponta(s.o1, A.b1, 101); s.e2 = ponta(s.o2, A.b2, 101); s.m1 = ponta(s.e1, A.a1, 150); s.m2 = ponta(s.e2, A.a2, 150);
    s.h1 = girado(o, A.T, -66, 0); s.h2 = girado(o, A.T, 66, 0); s.j1 = ponta(s.h1, A.c1, 116); s.j2 = ponta(s.h2, A.c2, 116); s.f1 = ponta(s.j1, A.p1, 209); s.f2 = ponta(s.j2, A.p2, 209);
    s.t = ponta(s.n, 180 - A.T - A.C, 150);
    return s;
  }
  function apoioFrente() { var s = esqueleto([0, 0]); return Math.max(s.f1[1], s.f2[1], s.j1[1] + 48 * UN, s.j2[1] + 48 * UN, s.e1[1] + 34 * UN, s.e2[1] + 34 * UN, s.m1[1] + 20 * UN, s.m2[1] + 20 * UN, s.t[1] + 20 * UN, Math.cos(A.T * RAD) * 74 * UN + Math.abs(Math.sin(A.T * RAD)) * 120 * UN); }
  function pintarFrente(q) {
    var s = esqueleto(q); P.esq = s;
    por(F.c1, s.h1[0], s.h1[1], -A.c1); por(F.c2, s.h2[0], s.h2[1], -A.c2); por(F.p1, s.j1[0], s.j1[1], -A.p1); por(F.p2, s.j2[0], s.j2[1], -A.p2); por(F.T, q[0], q[1], A.T); por(F.C, s.n[0], s.n[1], A.T + A.C);
    por(F.b1, s.o1[0], s.o1[1], -A.b1 - 6); por(F.b2, s.o2[0], s.o2[1], 6 - A.b2);
    [1, 2].forEach(function (i) { // mão relaxada junto ao corpo; aberta quando o braço sobe ou ele está solto no ar
      var g = A['a' + i], h = Math.cos(g * RAD), ab = P.est === 'preso' || P.est === 'voa' || h < .45, a = F['s' + i], b = F['m' + i], e = s['e' + i];
      if (P['ab' + i] !== ab) { P['ab' + i] = ab; a.el.style.opacity = ab ? 0 : 1; b.el.style.opacity = ab ? 1 : 0; }
      por(a, e[0], e[1], -g); por(b, e[0], e[1], 180 - g);
    });
  }
  function pintarLado(x, y) {
    var f = FO * 20, i = Math.floor(f) % 20, u = f - Math.floor(f);
    function am(d) { var a = MARCHA[(i + d) % 20], b = MARCHA[(i + d + 1) % 20]; return a.map(function (v, k) { return v + (b[k] - v) * u; }); }
    var p = am(0), r = am(10), s = Math.cos(FO * 2 * Math.PI), T = 2.5 + Math.cos(FO * 4 * Math.PI) * .8, q = [0, -(p[3] - 0) * UN], tq = [q[0], q[1] + 40 * UN];
    function perna(c, g, pe, m, dx) { var o = [q[0] + dx * UN, q[1]], j = ponta(o, m[0], 128), t = ponta(j, m[1], 148.7); por(c, o[0], o[1], -m[0]); por(g, j[0], j[1], -m[1] - 5.4); por(pe, t[0], t[1], -m[2]); }
    function braco(b, a, dx, g, fl) { var o = girado(tq, T, dx, -248), e = ponta(o, g, 101); por(b, o[0], o[1], 6 - g); por(a, e[0], e[1], -g - fl); }
    perna(L.ce, L.pe, L.fe, r, 10); perna(L.c, L.p, L.f, p, -4); por(L.T, tq[0], tq[1], T); var n = girado(tq, T, -15, -272); por(L.C, n[0], n[1], T * .4 + Math.sin(FO * 4 * Math.PI + .8) * 1.4);
    braco(L.b, L.a, -20, -21 * s - 1, 19 - 9 * s); braco(L.be, L.ae, 34, 21 * s + 2, 19 + 9 * s);
    vistas.l.style.transform = 'translate(' + x.toFixed(2) + 'px,' + y.toFixed(2) + 'px) scaleX(' + P.vira.toFixed(3) + ')';
  }
  /* poses: [T, C, braço 1, antebraço 1, braço 2, antebraço 2, coxa 1, perna 1, coxa 2, perna 2] (1 = esquerda da tela) */
  function alvoPose(n, f) {
    var r = Math.sin(f * 2.1), s = Math.sin, x;
    if (n === 'pe') return [r * .5, s(f * .7) * 2.5, -11 - r, -5 - r * .6, 11 + r, 5 + r * .6, -3, 0, 3, 0];
    if (n === 'aceno') return [-2.5 + r * .6, 5 + s(f * 5) * 2, -13, -6, 128 + s(f * 5) * 5, 172 + s(f * 10) * 23, -4, -1, 4, 1];
    if (n === 'ri') { x = s(f * 26); return [x * 1.3, -7 + x * 2.2, -34 + x * 2, 42 + x * 3, 34 - x * 2, -42 - x * 3, -5, 0, 5, 0]; }
    if (n === 'danca') { x = s(f * 6.2); return [x * 5, -x * 7, -62 - x * 38, -118 - x * 34, 62 - x * 38, 118 - x * 34, -8 - 16 * Math.max(0, x), 1 + 24 * Math.max(0, x), 8 + 16 * Math.max(0, -x), -1 - 24 * Math.max(0, -x)]; }
    if (n === 'agacha') return [0, 4, -38, -18, 38, 18, -40, 22, 40, -22];
    if (n === 'salta') return [P.vx * .02, -4, -128, -158, 128, 158, -28, 14, 28, -14];
    if (n === 'cai') return [P.vx * .025 + s(f * 9) * 3, 6, -118 + s(f * 17) * 26, -150 + s(f * 17 + 1) * 30, 118 + s(f * 15) * 26, 150 + s(f * 15 + 1) * 30, -20 + s(f * 11) * 14, 4 - s(f * 11) * 16, 20 + s(f * 11 + 2) * 14, -4 + s(f * 11 + 2) * 16];
    if (n === 'desce') return [s(f * 2.1) * 4, -s(f * 2.1) * 5, -142 + s(f * 2.1) * 7, -170 + s(f * 2.1 - .5) * 9, 142 + s(f * 2.1) * 7, 170 + s(f * 2.1 - .5) * 9, -8 + s(f * 2.1 - .8) * 8, -2 + s(f * 2.1 - 1.4) * 13, 8 + s(f * 2.1 - .8) * 8, 2 + s(f * 2.1 - 1.4) * 13];
    if (n === 'susto') return [0, -8, -112, -160, 112, 160, -14, -4, 14, 4];
    if (n === 'senta_chao') return [s(f * 3) * 2, s(f * 5) * 12, -26, 22, 26, -22, -64, 52, 64, -52];
    if (n === 'coca') return [-3, 13 + s(f * 4) * 3, -13, -6, 122, 214 + s(f * 15) * 9, -4, 0, 4, 0];
    return alvoPose('pe', f);
  }
  function posar(n, dt, k) { // cada junta segue o alvo por mola: nada muda de posição de uma vez
    var al = alvoPose(n, P.fase); k = k || 150;
    if (n === 'pe' || n === 'aceno') { al[1] += P.olha * 13; al[0] += P.olha * 2; }
    JUNTAS.forEach(function (j, i) {
      var d = al[i] - A[j]; if (dt === 1) { A[j] = al[i]; V[j] = 0; return; }
      d = ((d + 180) % 360 + 360) % 360 - 180; V[j] += (d * k - V[j] * 1.5 * Math.sqrt(k)) * dt; A[j] += V[j] * dt;
    });
  }

  /* ---------------- Papai Noel ---------------- */
  // (x, y) = ponto dos pés
  var P = { x: 0, y: 0, est: 'fora', dir: 1, vira: 1, plat: null, ativ: '', ult: '', tempo: 0, visita: 0, fase: 0, vx: 0, vy: 0, olha: 0, alt: 0, alvo: null, vista: '' }, G = 1500;
  function MEIO() { return 148 * ESC; }
  function vista(n) { // 'f' frente, 'l' de lado (andando) ou uma figura inteira
    if (P.vista === n) return; var a = vistas[P.vista] || poses[P.vista], b = vistas[n] || poses[n]; if (a) a.classList.remove('ativa'); if (b) b.classList.add('ativa');
    if (n === 'f' && P.vista && P.vista !== 'f') posar(P.vista === 'l' ? 'pe' : 'agacha', 1);
    P.vista = n;
  }
  function gesto(n) { if (P.ativ !== n) { P.ativ = n; P.fase = 0; } }
  function escolherDescida() {
    var ops = plats.filter(function (p) { return p.x2 > P.x - 60 && p.x1 < P.x + 380 && p.y > P.y + 60; }), bons = ops.filter(function (p) { return areaLivre((p.x1 + p.x2) / 2, p.y); });
    if (bons.length) ops = bons; return ops.length ? ops[Math.floor(rnd() * ops.length)] : null;
  }
  function superficie(y0, y1) { var m = null; plats.concat([chao()]).forEach(function (p) { if (P.x >= p.x1 - 8 && P.x <= p.x2 + 8 && y0 <= p.y + 2 && y1 >= p.y - 1 && (!m || p.y < m.y)) m = p; }); return m; }
  function cair(vx, vy) { P.est = 'pulo'; P.plat = null; P.vx = vx; P.vy = vy; P.fase = 0; }
  function pular() {
    memo = new Map();
    var ops = plats.concat([chao()]).filter(function (p) { var dy = P.y - p.y, dx = P.x < p.x1 ? p.x1 - P.x : P.x > p.x2 ? P.x - p.x2 : 0; return !(P.plat && p.el === P.plat.el) && dy > -460 && dy < 340 && dx < 420; });
    if (!ops.length) return false;
    var bons = ops.filter(function (p) { return areaLivre(limitar(P.x, p.x1, p.x2), p.y); }); if (bons.length && rnd() < .8) ops = bons;
    var p = ops[Math.floor(rnd() * ops.length)], tx = limitar(P.x + (rnd() - .5) * 120, p.x1, p.x2), dy = p.y - P.y, T = .62 + Math.min(.45, Math.abs(tx - P.x) / 800) + (dy > 0 ? 0 : -dy / 760);
    P.salto = [(tx - P.x) / T, (dy - .5 * G * T * T) / T]; if (Math.abs(P.salto[0]) > 12) P.dir = P.salto[0] > 0 ? 1 : -1; P.est = 'impulso'; P.tempo = .26; P.fase = 0; return true;
  }
  var ATIV = [['andar', 8, [4, 9]], ['pular', 5, [0, 0]], ['senta', 3, [6, 12]], ['dorme', 2, [8, 13]], ['lista', 2, [5, 8]], ['aceno', 3, [2.6, 3.8]], ['pe', 2, [2.5, 4.5]], ['coca', 1, [2.4, 3.4]], ['danca', 2, [3.5, 5.5]]];
  function novaAtividade(forcada) {
    memo = new Map();
    var aqui = areaLivre(P.x, P.y), ops = ATIV.filter(function (a) { return a[0] !== P.ult && (aqui || a[0] === 'andar' || a[0] === 'pular'); }), tot = 0; // só para onde não cobre texto
    ops.forEach(function (a) { tot += a[1]; }); var r = rnd() * tot, a = ops[0];
    for (var i = 0; i < ops.length; i++) { r -= ops[i][1]; if (r <= 0) { a = ops[i]; break; } }
    if (forcada) a = ATIV.filter(function (x) { return x[0] === forcada; })[0];
    if (a[0] === 'pular') { P.ult = 'pular'; if (pular()) return; a = ATIV[0]; }
    gesto(a[0]); P.ult = a[0]; P.tempo = entre(a[2]);
    if (a[0] === 'andar') { if (P.plat && P.x > P.plat.x2 - 20) P.dir = -1; else if (P.plat && P.x < P.plat.x1 + 20) P.dir = 1; else P.dir = rnd() < .5 ? -1 : 1; P.vira = P.dir; FO = .05; }
  }
  function pousou(p) { P.y = p.y; P.plat = p; P.vx = P.vy = 0; P.est = 'pouso'; P.tempo = .2; P.fase = 0; P.ult = 'pe'; }
  function passoNoel(dt) {
    P.fase += dt; var y0 = P.y, al = P.est === 'lugar' && !mao && Math.hypot(cur.x - P.x, cur.y - P.y + MEIO()) < 260 ? limitar((cur.x - P.x) / 160, -1, 1) : 0; P.olha += (al - P.olha) * Math.min(1, dt * 6);
    if (P.est === 'preso' || P.est === 'voa') { passoFisica(dt); return; }
    if (P.est === 'lugar' && P.ativ === 'andar') {
      var pl = P.plat, v = PASSADA * UN / 1.2, d = v * dt; vista('l'); FO = (FO + d / (PASSADA * UN)) % 1; P.x += P.dir * d; P.vira += (P.dir - P.vira) * Math.min(1, dt * 9);
      if (pl && (P.x < pl.x1 || P.x > pl.x2)) { if (!pl.el || rnd() < .5) { P.dir *= -1; P.x = limitar(P.x, pl.x1, pl.x2); } else { vista('f'); cair(P.dir * 80, -170); return; } }
    } else if (P.est === 'lugar' && poses[P.ativ]) vista(P.ativ); else vista('f');
    if (P.est === 'desce') {
      P.y += 92 * dt; P.x += Math.sin(t * 2.1) * 14 * dt; if (P.alvo) P.x += limitar((P.alvo.x1 + P.alvo.x2) / 2 - P.x, -60, 60) * dt * 1.6; P.x = limitar(P.x, 50, W - 50);
      posar('desce', dt); brilhar(P.x, P.y - MEIO() * 2, .30);
      var s = P.y > TR.y + 130 * ESCT + 40 && superficie(y0, P.y); if (s) { pousou(s); P.depois = ['aceno', 2.8, CHEGA]; }
    } else if (P.est === 'sobe') {
      posar('desce', dt); var k = Math.min(1, (t - P.t0) / .75), a = assento(), e = k * k * (3 - 2 * k); P.x = P.de[0] + (a[0] - P.de[0]) * e; P.y = P.de[1] + (a[1] - P.de[1]) * e - Math.sin(k * Math.PI) * 46; brilhar(P.x, P.y - MEIO(), .8);
      if (k >= 1) { P.est = 'fora'; P.plat = null; TR.piloto = true; proxVisita = t + entre(CFG.intervalo) + 6; }
    } else if (P.est === 'impulso') { posar('agacha', dt, 420); P.tempo -= dt; if (P.tempo <= 0) cair(P.salto[0], P.salto[1]); }
    else if (P.est === 'pulo') {
      P.vy += G * dt; P.x = limitar(P.x + P.vx * dt, 40, W - 40); P.y += P.vy * dt; posar(P.vy > 420 ? 'cai' : 'salta', dt, 190);
      if (P.vy > 0) { var q = superficie(y0, P.y) || (P.y > H ? chao() : null); if (q) pousou(q); }
    } else if (P.est === 'pouso') { posar('agacha', dt, 380); P.tempo -= dt; if (P.tempo <= 0) { P.est = 'lugar'; var dp = P.depois; P.depois = null; gesto(dp ? dp[0] : 'pe'); P.tempo = dp ? dp[1] : .6 + rnd() * .6; if (dp && dp[2]) falar(dp[2]); } }
    else if (P.est === 'caido') { P.tempo -= dt; if (P.tempo <= 0) { P.est = 'levanta'; P.tempo = 2.1; P.fase = 0; } }
    else if (P.est === 'levanta') { P.tempo -= dt; posar(P.tempo > .85 ? 'senta_chao' : P.tempo > .45 ? 'agacha' : 'pe', dt, P.tempo > .85 ? 45 : 90); if (P.tempo <= 0) { P.est = 'lugar'; gesto('coca'); P.ult = 'pe'; P.tempo = 2; falar(LEVANTA); P.visita = Math.max(P.visita, t + 25); } }
    else if (P.est === 'espera') posar('aceno', dt);
    else if (P.est === 'lugar') {
      if (P.vista === 'f') posar(P.ativ, dt); P.tempo -= dt;
      if (P.tempo <= 0) { if (t > P.visita && !TR.ativo) { P.est = 'espera'; P.fase = 0; partirTreno(true); if (P.y > 170) falar(TCHAU); } else novaAtividade(); }
    }
  }
  var ultBrilho = 0;
  function brilhar(x, y, taxa) { if (t - ultBrilho < .07 / taxa * .5) return; ultBrilho = t; var b = no('natal-brilho', raiz); b.style.left = x + (rnd() - .5) * 60 + 'px'; b.style.top = y + (rnd() - .5) * 40 + 'px'; setTimeout(function () { b.remove(); }, 900); }
  function pintarNoel() {
    var vis = P.est !== 'fora' && !rolando; if (P.vis !== vis) { P.vis = vis; elNoel.style.visibility = elBon.style.visibility = elPega.style.visibility = vis ? 'visible' : 'hidden'; elPega.style.display = vis ? 'block' : 'none'; }
    if (!vis) { elSombra.style.opacity = 0; if (P.est === 'fora') balao.classList.remove('ativo'); return; }
    var solto = P.est === 'preso' || P.est === 'voa', noAr = solto || P.est === 'pulo' || P.est === 'desce' || P.est === 'sobe', cy = P.y - MEIO(), topo = P.y - 300 * ESC;
    if (P.vista === 'f') {
      var q; if (solto || P.est === 'caido') q = P.q; else { var ap = noAr ? 318 * UN : apoioFrente(); if (P.vis2 !== 'f') P.alt = ap; P.alt += (ap - P.alt) * (noAr ? .12 : P.est === 'levanta' ? .3 : .55); q = [P.x, P.y - P.alt]; }
      pintarFrente(q); cy = (q[1] + P.esq.n[1]) / 2; topo = solto || P.est === 'caido' ? Infinity : P.esq.t[1]; if (topo === Infinity) Object.keys(RAIO).forEach(function (k) { topo = Math.min(topo, P.esq[k][1] - 20 * UN); });
      if (solto || P.est === 'caido') { P.cx = q[0]; }
    } else if (P.vista === 'l') pintarLado(P.x, P.y);
    else { var r = Math.sin(P.fase * (P.vista === 'dorme' ? 1.5 : 2.3)); elNoel.style.transform = 'translate3d(' + P.x.toFixed(1) + 'px,' + P.y.toFixed(1) + 'px,0)'; elCorpo.style.transform = 'scale(' + P.dir * (1 - r * .004) + ',' + (1 + r * (P.vista === 'dorme' ? .011 : .006)).toFixed(4) + ')'; }
    P.vis2 = P.vista;
    var ex = solto || P.est === 'caido' ? (P.esq.q[0] + P.esq.n[0]) / 2 : P.x; elPega.style.transform = 'translate3d(' + ex.toFixed(1) + 'px,' + cy.toFixed(1) + 'px,0)' + (P.vista === 'f' ? ' rotate(' + A.T.toFixed(1) + 'deg)' : '');
    elSombra.style.opacity = noAr ? 0 : 1; if (!noAr) elSombra.style.transform = 'translate3d(' + (ex - 65 * ESC) + 'px,' + (P.y - 11 * ESC) + 'px,0)';
    if (balao.classList.contains('ativo')) { if (t > balaoAte) balao.classList.remove('ativo'); else balao.style.transform = 'translate3d(' + limitar(ex - lbal / 2, 6, W - lbal - 6).toFixed(0) + 'px,' + limitar(topo - abal - 12, 6, H - abal - 6).toFixed(0) + 'px,0)'; }
  }

  /* ---------------- falas ---------------- */
  var CHEGA = ['Ho ho ho! Cheguei!', 'Feliz Natal!', 'Ho ho ho! Bom trabalho, equipe!'], TCHAU = ['Até a próxima!', 'Meu trenó chegou. Feliz Natal!'], CARINHO = ['Ho ho ho!', 'Ho ho ho! Que cócegas!', 'Feliz Natal!', 'Você está na lista dos bonzinhos!'], ACORDA = ['Hã? Já é Natal?', 'Eu só estava descansando os olhos...'];
  var PEGA = ['Ei! Me solta!', 'Ho-ho-NÃO!', 'Cuidado com a minha lista!', 'Isso é jeito de tratar o Papai Noel?', 'Socorro, Rudolph!', 'Tô ficando tonto!', 'Me põe no chão!', 'Olha a minha barba!'];
  var JOGA = ['Aiii, minhas costas!', 'Vai pra lista dos malcomportados!', 'Ho-ho-hoouch!', 'Isso vai ter volta!', 'Meu gorro!', 'Que falta de espírito natalino!', 'Vou contar pra Mamãe Noel!'];
  var LEVANTA = ['Hmpf!', 'Tá bom, tá bom...', 'Onde é que eu estava?', 'Ainda tô vendo estrelinhas...'];
  var balaoAte = 0, ultFrase = '', lbal = 0, abal = 0;
  function falar(l) { var f; do f = l[Math.floor(rnd() * l.length)]; while (f === ultFrase && l.length > 1); ultFrase = f; balao.textContent = f; lbal = balao.offsetWidth; abal = balao.offsetHeight; balao.classList.add('ativo'); balaoAte = t + 2.6; }

  /* ---------------- agarrar, balançar e arremessar: corpo solto, juntas presas ---------------- */
  // pontos com posição e posição anterior (Verlet); as hastes mantêm o comprimento dos ossos
  var mao = null, pts = null, hastes = [], RAIO = { t: 74, o1: 46, o2: 46, h1: 78, h2: 78, e1: 40, e2: 40, m1: 40, m2: 40, j1: 54, j2: 54, f1: 14, f2: 14 };
  function soltarCorpo() { // a física começa exatamente da posição em que ele estava
    var f = P.vista === 'f'; if (!f) { vista('f'); P.q = [P.x, P.y - apoioFrente()]; } else P.q = P.esq ? P.esq.q : [P.x, P.y - 320 * UN];
    var s = esqueleto(P.q); pts = {}; Object.keys(RAIO).forEach(function (k) { pts[k] = { x: s[k][0], y: s[k][1], px: s[k][0], py: s[k][1], m: /^[ohT]/.test(k) ? .35 : k === 't' ? .7 : 1 }; });
    hastes = [];
    function h(a, b, min, max) { hastes.push([pts[a], pts[b], min * UN, (max || min) * UN]); }
    var diag = Math.hypot(172, 250), lado = Math.hypot(40, 250), cab = Math.hypot(106, 172);
    h('o1', 'o2', 212); h('h1', 'h2', 132); h('o1', 'h1', lado); h('o2', 'h2', lado); h('o1', 'h2', diag); h('o2', 'h1', diag);
    h('t', 'o1', cab * .74, cab * 1.2); h('t', 'o2', cab * .74, cab * 1.2); h('t', 'h1', 372, 450); h('t', 'h2', 372, 450);
    [1, 2].forEach(function (i) { h('o' + i, 'e' + i, 101); h('e' + i, 'm' + i, 150); h('o' + i, 'm' + i, 105, 251); h('h' + i, 'j' + i, 116); h('j' + i, 'f' + i, 209); h('h' + i, 'f' + i, 178, 325); h('o' + i, 'j' + i, 236, 400); });
    h('j1', 'j2', 88, 300); h('f1', 'f2', 40, 600);
  }
  function pegarPonto(x, y) { // osso mais próximo do cursor e onde nele
    var ossos = [['t', 'o1', 'o2'], ['o1', 'e1'], ['e1', 'm1'], ['o2', 'e2'], ['e2', 'm2'], ['h1', 'j1'], ['j1', 'f1'], ['h2', 'j2'], ['j2', 'f2'], ['o1', 'o2'], ['h1', 'h2'], ['o1', 'h1'], ['o2', 'h2']], m = null;
    ossos.forEach(function (o) {
      var a = pts[o[0]], b = o[2] ? { x: (pts[o[1]].x + pts[o[2]].x) / 2, y: (pts[o[1]].y + pts[o[2]].y) / 2 } : pts[o[1]], dx = b.x - a.x, dy = b.y - a.y, u = limitar(((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy), 0, o[2] ? .7 : 1), d = Math.hypot(x - a.x - u * dx, y - a.y - u * dy);
      if (!m || d < m.d) m = { d: d, l: o[2] ? [[pts[o[0]], 1 - u], [pts[o[1]], u / 2], [pts[o[2]], u / 2]] : [[pts[o[0]], 1 - u], [pts[o[1]], u]] };
    });
    m.ox = x; m.oy = y; m.l.forEach(function (k) { m.ox -= k[0].x * k[1]; m.oy -= k[0].y * k[1]; }); m.q = 0; m.l.forEach(function (k) { m.q += k[1] * k[1]; });
    return m;
  }
  var RESTO = 0;
  function passoFisica(dt) {
    var h = 1 / 240, k, i, p; RESTO += dt;
    while (RESTO >= h) {
      RESTO -= h;
      if (mao && mao.pega) { var u = Math.min(1, h * 42); mao.sx += (mao.x - mao.sx) * u; mao.sy += (mao.y - mao.sy) * u; }
      for (k in pts) { p = pts[k]; var vx = (p.x - p.px) * .9985, vy = (p.y - p.py) * .9985; p.px = p.x; p.py = p.y; p.x += vx; p.y += vy + 2300 * h * h; }
      for (i = 0; i < 8; i++) {
        hastes.forEach(function (c) { var a = c[0], b = c[1], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || .01, al = d < c[2] ? c[2] : d > c[3] ? c[3] : d; if (al === d) return; var g = (d - al) / d / (a.m + b.m); a.x += dx * g * a.m; a.y += dy * g * a.m; b.x -= dx * g * b.m; b.y -= dy * g * b.m; });
        if (mao && mao.pega) { var m = mao.pega, x = mao.sx - m.ox, y = mao.sy - m.oy; m.l.forEach(function (o) { x -= o[0].x * o[1]; y -= o[0].y * o[1]; }); m.l.forEach(function (o) { o[0].x += x * o[1] / m.q; o[0].y += y * o[1] / m.q; }); m.ox *= .9995; m.oy *= .9995; }
        for (k in pts) { // paredes, teto e chão
          p = pts[k]; var r = RAIO[k] * UN, q;
          if (p.y > H - 2 - r) { q = p.y - p.py; p.y = H - 2 - r; if (!i) { impacto(q / h); p.py = p.y + q * .34; p.px += (p.x - p.px) * .16; } }
          if (p.y < r) { p.y = r; }
          if (p.x < r) { q = p.x - p.px; p.x = r; if (!i) { impacto(-q / h); p.px = p.x + q * .5; } } else if (p.x > W - r) { q = p.x - p.px; p.x = W - r; if (!i) { impacto(q / h); p.px = p.x + q * .5; } }
        }
      }
    }
    lerCorpo();
    if (P.est === 'voa') {
      var e = 0, n = 0, baixo = 0; for (k in pts) { p = pts[k]; e += Math.hypot(p.x - p.px, p.y - p.py) / h; n++; baixo = Math.max(baixo, p.y + RAIO[k] * UN); }
      P.quieto = e / n < 42 && baixo > H - 6 ? P.quieto + dt : 0; P.voo += dt;
      if (P.quieto > .25 || P.voo > 7) { P.x = limitar(P.q[0], 46, W - 46); P.y = H - 2; P.plat = chao(); P.est = 'caido'; P.tempo = P.bateu ? 1.3 : .35; JUNTAS.forEach(function (j) { V[j] = 0; }); P.alt = P.y - P.q[1]; }
    }
  }
  function impacto(v) { if (P.est === 'voa' && v > 620 && !P.bateu) { P.bateu = true; falar(JOGA); } }
  function lerCorpo() { // pontos → ângulos das peças
    var s = pts; function g(a, b) { return Math.atan2(b.x - a.x, b.y - a.y) / RAD; }
    var n = { x: (s.o1.x + s.o2.x) / 2, y: (s.o1.y + s.o2.y) / 2 }, q = { x: (s.h1.x + s.h2.x) / 2, y: (s.h1.y + s.h2.y) / 2 }; P.q = [q.x, q.y];
    A.T = -g(n, q); var c = 180 - g(n, s.t); A.C = limitar(((c - A.T + 180) % 360 + 360) % 360 - 180, -48, 48);
    [1, 2].forEach(function (i) { A['b' + i] = g(s['o' + i], s['e' + i]); A['a' + i] = g(s['e' + i], s['m' + i]); A['c' + i] = g(s['h' + i], s['j' + i]); A['p' + i] = g(s['j' + i], s['f' + i]); });
  }
  function agarrar(e) {
    if (e.button) return; e.preventDefault(); e.stopPropagation();
    try { elPega.setPointerCapture(e.pointerId); } catch (x) { }
    mao = { id: e.pointerId, x: e.clientX, y: e.clientY, ix: e.clientX, iy: e.clientY, sx: e.clientX, sy: e.clientY, moveu: false };
  }
  function mexer(e) {
    if (!mao || e.pointerId !== mao.id) return; e.stopPropagation(); mao.x = e.clientX; mao.y = e.clientY;
    if (!mao.moveu && Math.hypot(mao.x - mao.ix, mao.y - mao.iy) > 6) { mao.moveu = true; soltarCorpo(); mao.pega = pegarPonto(mao.ix, mao.iy); P.est = 'preso'; P.plat = null; P.depois = null; RESTO = 0; elPega.classList.add('segurando'); falar(PEGA); }
  }
  function soltar(e) {
    if (!mao || e.pointerId !== mao.id) return; e.stopPropagation(); var m = mao; mao = null; elPega.classList.remove('segurando');
    if (m.moveu) { // sai com a velocidade que cada parte do corpo já tinha, com teto
      for (var k in pts) { var p = pts[k], vx = p.x - p.px, vy = p.y - p.py, v = Math.hypot(vx, vy), mx = 2300 / 240; if (v > mx) { p.px = p.x - vx * mx / v; p.py = p.y - vy * mx / v; } }
      P.est = 'voa'; P.quieto = P.voo = 0; P.bateu = false; return;
    }
    if (e.type === 'pointercancel') return;
    // toque simples: se há um controle embaixo, o toque é dele; senão o Papai Noel ri
    elPega.style.display = 'none'; var alvo = document.elementFromPoint(e.clientX, e.clientY); elPega.style.display = 'block';
    alvo = alvo && alvo.closest('button,a,input,select,textarea,label,summary,[role="button"],[onclick],[tabindex]');
    if (alvo) { if (/^(INPUT|SELECT|TEXTAREA)$/.test(alvo.tagName) && !/^(checkbox|radio|button|submit)$/.test(alvo.type)) alvo.focus(); else alvo.click(); return; }
    reagir(CARINHO, 'ri');
  }
  function reagir(lista, como) { if (P.est !== 'lugar') return; var dormia = P.ativ === 'dorme'; gesto(dormia ? 'coca' : como || 'aceno'); P.ult = P.ativ; P.tempo = 2.4; falar(dormia ? ACORDA : lista); }
  var ultOi = -99, cur = { x: -999, y: -999, vel: 0, q: 0 };
  function olhar(e) { // percebe o cursor: acompanha com a cabeça e acena quando ele chega perto
    var n = agora(), d = Math.max(8, n - cur.q); cur.vel = Math.hypot(e.clientX - cur.x, e.clientY - cur.y) / d * 1000; cur.x = e.clientX; cur.y = e.clientY; cur.q = n;
    if (P.est !== 'lugar' || mao || e.pointerType === 'touch') return;
    if (Math.hypot(cur.x - P.x, cur.y - (P.y - MEIO())) < 62 && t - ultOi > 9) { ultOi = t; if (P.ativ === 'dorme') reagir(ACORDA); else if (cur.vel > 1500) { vista('f'); posar('susto', 1); cair(0, -330); falar(['Opa! Que susto!']); } else reagir(CARINHO); }
  }

  /* ---------------- laço ---------------- */
  var ultimo = 0, rolando = false, fimRol = 0, lentos = 0, leve = false, prontas = false, ultMed = 0, dorme = 0;
  var fim = false, ultDia = 0;
  function acabou() { // página aberta na virada do ano: a decoração sai sem precisar recarregar
    if (!fim && !CFG.forcar && !noPeriodo(new Date())) { fim = true; tarefas = []; mao = null; raiz.remove(); estilo.remove(); }
    return fim;
  }
  function laco(ts) {
    if (ts - ultDia > 5000 || !ultDia) { ultDia = ts || 1; if (acabou()) return; }
    dorme = 0;
    if (document.hidden) { ultimo = 0; return; }
    var dt = ultimo ? (ts - ultimo) / 1000 : 1 / 60; ultimo = ts;
    if (dt > .09) lentos++; else if (lentos > 0) lentos -= .05; if (lentos > 60) leve = true;
    dt = Math.min(dt, .05); t += dt;
    passoTreno(dt); if (P.est !== 'fora') passoNoel(dt);
    pintarTreno(); pintarNoel();
    if (t - ultMed > 2.5 && P.est !== 'preso') { ultMed = t; medir(); }
    if (P.est === 'fora' && !TR.ativo) { ultimo = 0; dorme = setTimeout(function () { t += .5; ligarLaco(); }, 500); } else requestAnimationFrame(laco); // entre visitas, quase nenhum trabalho
  }
  function ligarLaco() { if (!fim && !document.hidden) requestAnimationFrame(laco); }
  function carregar() {
    var nomes = Object.keys(FIG).concat(['boneco', 'guirlanda', 'laco', 'bola_v', 'bola_o', 'bola_e', 'estrela', 'sino']);
    Promise.all(nomes.map(function (n) { return new Promise(function (ok, erro) { var i = new Image(); i.onload = ok; i.onerror = erro; i.src = url(n); }); })).then(function () {
      Object.keys(poses).forEach(function (n) { poses[n].style.backgroundImage = 'url("' + url(n) + '")'; });
      pecas.forEach(function (p) { p.el.style.backgroundImage = 'url("' + url('boneco') + '")'; });
      elCarro.style.backgroundImage = 'url("' + url('treno') + '")'; elPiloto.style.backgroundImage = 'url("' + url('piloto') + '")';
      prontas = true; proxVisita = CFG.primeira; medirLogo(); ligarLaco();
    }, function () { raiz.remove(); }); // sem as figuras, nada aparece pela metade
  }
  function ligar() {
    if (!document.body) return;
    document.head.appendChild(estilo); document.body.appendChild(raiz); montarBoneco(); dimensionar(); elGuir.style.opacity = 0; elPega.style.display = 'none';
    elPega.addEventListener('pointerdown', agarrar); elPega.addEventListener('pointermove', mexer); elPega.addEventListener('pointerup', soltar); elPega.addEventListener('pointercancel', soltar); elPega.addEventListener('click', function (e) { e.stopPropagation(); });
    window.addEventListener('pointermove', olhar, { passive: true, capture: true });
    var red = 0; window.addEventListener('resize', function () { clearTimeout(red); red = setTimeout(function () { dimensionar(); if (P.plat && !P.plat.el) { P.y = H - 2; P.plat = chao(); P.x = limitar(P.x, 46, W - 46); } TR.quadro = -1; TR.cols = {}; medir(); }, 180); });
    window.addEventListener('scroll', function (e) {
      if (mao || (e.target !== document && e.target.clientHeight < H * .5)) return; // lista pequena rolando não mexe na decoração
      if (!rolando) { rolando = true; tarefas = []; elGuir.style.opacity = 0; }
      clearTimeout(fimRol); fimRol = setTimeout(function () { rolando = false; TR.cols = {}; memo = new Map(); medir(); }, 200);
    }, { passive: true, capture: true });
    document.addEventListener('visibilitychange', function () { ultimo = 0; clearTimeout(dorme); if (!document.hidden && prontas) { ligarLaco(); medirLogo(); } });
    window.addEventListener('hashchange', function () { TR.cols = {}; medirLogo(350); }); document.addEventListener('kinesys:tela-ativada', function () { TR.cols = {}; medirLogo(350); }); window.addEventListener('click', function () { medirLogo(350); }, { passive: true, capture: true });
    if (window.requestIdleCallback) window.requestIdleCallback(carregar, { timeout: 4000 }); else setTimeout(carregar, 1200);
    if (CFG.teste) window.NATAL = { P: P, TR: TR, A: A, forcas: function () { return pts; }, atividade: novaAtividade, chegar: function () { proxVisita = 0; }, estado: function () { return { est: P.est, ativ: P.ativ, pose: P.pose, x: P.x, y: P.y, ang: P.ang, treno: TR.ativo, fala: balao.classList.contains('ativo') ? balao.textContent : '', plats: plats.length }; } };
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ligar); else ligar();
})();
