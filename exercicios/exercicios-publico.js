/* KineSys — página do paciente: abertura → execução guiada → concluído + retorno. Sem login.
   Rede mínima: sem supabase-js, cache no aparelho, versão do programa e um envio por sessão. */
(function () {
  'use strict';
  const SUPABASE_URL = 'https://yulkylvkofeisbjwnxhe.supabase.co';
  const SUPABASE_KEY = 'sb_publishable_STAVKxWe_UAlyADqxyQxjQ_c3NP5npE';
  const $ = (id) => document.getElementById(id);
  const params = new URLSearchParams(location.search);
  const token = (params.get('t') || '').trim();
  const demo = params.get('demo') === '1';
  const NOMES_DIA = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
  const CORES_EVA = ['#43B97F', '#4DBB7C', '#7FC46E', '#A8CF62', '#CBD157', '#F0CE4B', '#F2B544', '#EE9A3E', '#E57A38', '#D9573A', '#C23B35'];
  const TEXTO_EVA = ['Sem dor', 'Dor mínima', 'Dor leve', 'Dor leve', 'Dor moderada', 'Dor moderada', 'Dor moderada', 'Dor forte', 'Dor forte', 'Dor muito forte', 'Pior dor possível'];
  const ic = (n, t) => window.KsIcone(n, t);
  let prog = null, sessao = 1, idx = 0, serie = 0, evaAtual = null;
  let inicioSessao = 0, registros = [], timer = null;

  const DEMO = {
    titulo: 'Programa para dor lombar', clinica: 'FisioFix Fisioterapia', paciente: 'Maria', hoje: hojeISO(),
    valido_ate: new Date(Date.now() + 30 * 864e5).toISOString().slice(0, 10), dias_semana: [1, 3, 5], vezes_dia: 2,
    orientacoes: 'Faça de preferência pela manhã e no fim da tarde.\nRespire de forma tranquila durante os exercícios.',
    itens: [
      { id: 'a', nome: 'Ponte de glúteos', regiao: 'Lombar', descricao: 'Deitado de barriga para cima, joelhos dobrados. Eleve o quadril e segure 2 segundos.', series: 3, repeticoes: '12', carga: '', descanso_seg: 30, observacao: '', video_url: null, hoje_sessoes: [] },
      { id: 'b', nome: 'Alongamento joelhos ao peito', regiao: 'Lombar', descricao: 'Abrace os joelhos e segure, respirando devagar.', series: 3, repeticoes: '30 s', carga: '', descanso_seg: 15, observacao: 'Não force se aparecer formigamento na perna.', video_url: null, hoje_sessoes: [] },
      { id: 'c', nome: 'Prancha frontal', regiao: 'Core', descricao: 'Apoie antebraços e joelhos, mantenha o abdome firme.', series: 3, repeticoes: '20 s', carga: '', descanso_seg: 45, observacao: '', video_url: null, hoje_sessoes: [] },
      { id: 'd', nome: 'Bird dog (quatro apoios)', regiao: 'Core', descricao: 'Em quatro apoios, estenda braço e perna opostos, alternando.', series: 2, repeticoes: '10 cada lado', carga: '', descanso_seg: null, observacao: '', video_url: null, hoje_sessoes: [] }
    ]
  };

  function hojeISO() { return new Date(Date.now() - 3 * 3600 * 1000).toISOString().slice(0, 10); }
  function el(tag, cls, txt) { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
  function urlSegura(u) { try { const x = new URL(u); return x.protocol === 'https:' ? x.href : null; } catch (e) { return null; } }
  function mostrar(id) {
    ['ex_loading', 'ex_erro', 'ex_offline', 'v_inicio', 'v_exec', 'v_fim'].forEach((v) => { $(v).hidden = v !== id; });
    $(id).querySelectorAll('.ex-anima, .ex-fim-icone, .ex-dia').forEach((n) => { n.style.animation = 'none'; void n.offsetWidth; n.style.animation = ''; });
    window.scrollTo(0, 0);
  }
  function dataBR(iso) { if (!iso) return 'Sem prazo'; const [y, m, d] = iso.split('-'); return `${d}/${m}/${y}`; }
  function mmss(s) { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }
  function chip(icone, texto) { const c = el('span', 'ex-chip'); c.append(ic(icone, 16), document.createTextNode(texto)); return c; }
  function textoReps(r) { return /\D/.test(r || '') ? r : (r ? `${r} repetições` : ''); }
  function contar(elm, alvo, sufixo, dec) {
    const t0 = performance.now(), dur = 900;
    const passo = (t) => { const k = Math.min(1, (t - t0) / dur), v = alvo * (1 - Math.pow(1 - k, 3));
      elm.textContent = (dec ? v.toFixed(1).replace('.', ',') : Math.round(v)) + (sufixo || ''); if (k < 1) requestAnimationFrame(passo); };
    requestAnimationFrame(passo);
  }

  /* Duração estimada: séries + descansos + troca de exercício */
  function segundosSerie(rep) {
    const t = String(rep || '').toLowerCase();
    const mi = t.match(/(\d+)\s*min/); if (mi) return +mi[1] * 60;
    const sg = t.match(/(\d+)\s*(s|seg)/); if (sg) return +sg[1];
    const n = t.match(/(\d+)/); if (n) return +n[1] * (/cada|lado/.test(t) ? 8 : 4);
    return 45;
  }
  function estimativaMin(itens) {
    let s = 0; itens.forEach((i) => { const sr = i.series || 1; s += sr * segundosSerie(i.repeticoes) + (sr - 1) * (i.descanso_seg ?? 30) + 25; });
    return Math.max(5, Math.ceil(s / 60 / 5) * 5);
  }
  function sessaoAtual() {
    for (let s = 1; s <= (prog.vezes_dia || 1); s++) if (!prog.itens.every((i) => (i.hoje_sessoes || []).includes(s))) return s;
    return null;
  }

  /* ---------- 1. Abertura ---------- */
  function renderInicio() {
    const nomeClinica = String(prog.clinica || '').trim();
    const nomeNormalizado = nomeClinica.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').toLowerCase();
    const marcaFisioFix = demo || (location.hostname === 'app.fisiofixfisioterapia.com'
      && ['apta fisioterapia', 'fisiofix fisioterapia', 'fisiofix'].includes(nomeNormalizado));
    $('i_logo_fisiofix').hidden = !marcaFisioFix;
    $('i_marca_clinica').hidden = marcaFisioFix;
    $('i_clinica').textContent = nomeClinica || 'KineSys';
    $('i_ola').textContent = prog.paciente ? `Olá, ${prog.paciente}!` : 'Olá!';
    $('i_titulo').textContent = prog.titulo || 'Seus exercícios';
    document.title = prog.titulo || 'Seus exercícios';
    mostrarSequencia('i_seq', sequencia(), false);
    $('i_duracao').textContent = `≈ ${estimativaMin(prog.itens)} min`;
    $('i_qtd').textContent = prog.itens.length;
    $('i_vezes').textContent = `${prog.vezes_dia || 1}x`;
    $('i_validade').textContent = dataBR(prog.valido_ate);
    const dias = prog.dias_semana || [0, 1, 2, 3, 4, 5, 6];
    const hojeDow = new Date(prog.hoje + 'T12:00:00Z').getUTCDay();
    const box = $('i_dias'); box.textContent = '';
    NOMES_DIA.forEach((n, d) => {
      const s = el('span', 'ex-dia' + (dias.includes(d) ? ' on' : '') + (d === hojeDow ? ' hoje' : ''));
      s.append(document.createTextNode(n), el('i'));
      s.setAttribute('aria-label', `${n}${dias.includes(d) ? ': fazer' : ': descanso'}${d === hojeDow ? ' (hoje)' : ''}`);
      box.appendChild(s);
    });
    $('i_aviso').hidden = dias.includes(hojeDow);
    $('i_orient').hidden = !prog.orientacoes; $('i_orient_txt').textContent = prog.orientacoes || '';
    sessao = sessaoAtual();
    const vez = prog.vezes_dia || 1, ses = $('i_sessao'); ses.textContent = '';
    const pontos = el('span', 'ex-sessao-pontos');
    for (let s = 1; s <= vez; s++) {
      const feita = prog.itens.every((i) => (i.hoje_sessoes || []).includes(s));
      pontos.appendChild(el('b', feita ? 'ok' : (s === sessao ? 'atual' : '')));
    }
    const lbl = $('i_iniciar').querySelector('span');
    if (sessao === null) {
      ses.className = 'ex-sessao ok'; ses.append(ic('checkCirculo', 18), document.createTextNode(vez > 1 ? ` Você já fez as ${vez} sessões de hoje` : ' Você já fez os exercícios de hoje'));
      lbl.textContent = 'Fazer novamente'; sessao = vez;
    } else {
      ses.className = 'ex-sessao'; ses.append(pontos, document.createTextNode(vez > 1 ? `Hoje: sessão ${sessao} de ${vez}` : 'Hoje: ainda não realizado'));
      lbl.textContent = 'Iniciar exercícios';
    }
    const ol = $('i_lista'); ol.textContent = '';
    prog.itens.forEach((i, k) => {
      const li = el('li', (i.hoje_sessoes || []).includes(sessao) ? 'feito' : '');
      li.appendChild(el('span', 'ex-mini-n', String(k + 1)));
      const t = el('div'); t.appendChild(el('b', '', i.nome));
      t.appendChild(el('span', '', [i.series ? `${i.series} séries` : '', textoReps(i.repeticoes)].filter(Boolean).join(' · ')));
      li.appendChild(t); ol.appendChild(li);
    });
    mostrar('v_inicio');
    if (!conversaCarregada) carregarConversa(); else pintarResumo();
  }

  /* ---------- 2. Execução ---------- */
  function iniciar() { idx = 0; registros = []; inicioSessao = Date.now(); mostrar('v_exec'); abrirExercicio(); }
  function trocarPalco(fn) {
    const p = $('e_palco'); p.classList.add('sai');
    setTimeout(() => { fn(); p.classList.remove('sai'); p.style.animation = 'none'; void p.offsetWidth; p.style.animation = ''; window.scrollTo(0, 0); }, 200);
  }
  function abrirExercicio() {
    const it = prog.itens[idx]; serie = 0; evaAtual = null;
    $('e_passo').textContent = `Exercício ${idx + 1} de ${prog.itens.length}`;
    const pts = $('e_pontos'); pts.textContent = '';
    prog.itens.forEach((_, k) => pts.appendChild(el('b', k < idx ? 'ok' : k === idx ? 'atual' : '')));
    const v = $('e_video'); v.textContent = '';
    const src = urlSegura(it.video_url);
    if (src) {
      const vid = document.createElement('video');
      Object.assign(vid, { src, controls: true, loop: true, muted: true, autoplay: true, playsInline: true, preload: 'auto' });
      vid.setAttribute('playsinline', ''); vid.setAttribute('controlslist', 'nodownload');
      /* Miniatura do Cloudflare R2 como capa enquanto o vídeo carrega */
      const R2 = 'https://pub-efd8f301781e4f25885aef0bf513da87.r2.dev/';
      const capa = urlSegura(it.capa_url) || (src.startsWith(R2) && !src.startsWith(R2 + 'miniaturas/') ? R2 + 'miniaturas/' + src.slice(R2.length).replace(/\.mp4$/i, '.jpg') : null);
      if (capa) vid.poster = capa;
      v.appendChild(vid);
      if ((document.fullscreenEnabled && typeof vid.requestFullscreen === 'function') || typeof vid.webkitEnterFullscreen === 'function') {
        const telaCheia = el('button', 'ex-video-ampliar', 'Tela cheia');
        telaCheia.type = 'button';
        telaCheia.setAttribute('aria-label', 'Assistir ao vídeo em tela cheia');
        const aviso = el('span', 'ex-sr');
        aviso.setAttribute('aria-live', 'polite');
        telaCheia.onclick = async () => {
          try {
            if (document.fullscreenEnabled && typeof vid.requestFullscreen === 'function') {
              await vid.requestFullscreen();
              return;
            }
            vid.webkitEnterFullscreen();
          } catch (erro) {
            aviso.textContent = 'Não foi possível abrir a tela cheia agora. Tente novamente depois que o vídeo carregar.';
          }
        };
        v.append(telaCheia, aviso);
      }
      vid.play().catch(() => {});
    } else { const s = el('div', 'ex-sem-video'); s.append(ic('video', 38), document.createTextNode('Vídeo em breve')); v.appendChild(s); }
    $('e_regiao').textContent = it.regiao || 'Exercício';
    $('e_nome').textContent = it.nome;
    const dose = $('e_dose'); dose.textContent = '';
    if (it.series) dose.appendChild(chip('repetir', `${it.series} séries`));
    if (it.repeticoes) dose.appendChild(chip('alvo', textoReps(it.repeticoes)));
    if (it.carga) dose.appendChild(chip('halter', it.carga));
    if (it.descanso_seg) dose.appendChild(chip('relogio', `Descanso ${it.descanso_seg} s`));
    $('e_desc').textContent = it.descricao || ''; $('e_desc').hidden = !it.descricao;
    $('e_obs').hidden = !it.observacao; $('e_obs_txt').textContent = it.observacao || '';
    $('e_series_box').hidden = false; $('e_eva_box').hidden = true; $('e_pular').hidden = false;
    pintarSeries();
  }
  function totalSeries() { return prog.itens[idx].series || 1; }
  function pintarSeries(animarUltima) {
    const box = $('e_series'); box.textContent = '';
    for (let s = 0; s < totalSeries(); s++) {
      const b = el('span', 'ex-serie' + (s < serie ? ' ok' : s === serie ? ' atual' : ''));
      if (s < serie) { b.appendChild(ic('check', 24)); if (!(animarUltima && s === serie - 1)) b.style.animation = 'none'; }
      else b.textContent = String(s + 1);
      box.appendChild(b);
    }
    $('e_serie_txt').textContent = `Concluí a série ${Math.min(serie + 1, totalSeries())} de ${totalSeries()}`;
  }
  function concluirSerie() {
    const btn = $('e_serie_btn'); if (btn.disabled) return;
    btn.disabled = true; setTimeout(() => { btn.disabled = false; }, 400);
    serie++;
    pintarSeries(true);
    if (navigator.vibrate) try { navigator.vibrate(30); } catch (e) {}
    if (serie >= totalSeries()) { setTimeout(pedirEva, 350); return; }
    const d = prog.itens[idx].descanso_seg;
    if (d) setTimeout(() => descansar(d, `A seguir: série ${serie + 1} de ${totalSeries()}`), 300);
  }
  function descansar(seg, texto) {
    const fim = Date.now() + seg * 1000, anel = $('e_anel'), C = 2 * Math.PI * 52;
    anel.style.strokeDasharray = C; anel.style.strokeDashoffset = 0;
    $('e_desc_prox').textContent = texto; $('e_descanso').hidden = false;
    const tick = () => { const r = (fim - Date.now()) / 1000; $('e_desc_tempo').textContent = mmss(r); anel.style.strokeDashoffset = C * (1 - Math.max(0, r) / seg); if (r <= 0) pararDescanso(true); };
    tick(); clearInterval(timer); timer = setInterval(tick, 200);
  }
  function pararDescanso(acabou) {
    clearInterval(timer); timer = null; $('e_descanso').hidden = true;
    if (acabou && navigator.vibrate) try { navigator.vibrate([200, 80, 200]); } catch (e) {}
  }
  function escalaEva(box, txt, aoEscolher, inicial) {
    box.textContent = ''; txt.textContent = 'Toque em um número'; txt.style.color = '';
    const marcar = (n) => {
      [...box.children].forEach((c, i) => { c.classList.toggle('sel', i === n); c.setAttribute('aria-checked', i === n ? 'true' : 'false'); c.style.animation = 'none'; });
      txt.textContent = TEXTO_EVA[n]; txt.style.color = CORES_EVA[n]; txt.classList.remove('muda'); void txt.offsetWidth; txt.classList.add('muda');
    };
    for (let n = 0; n <= 10; n++) {
      const b = el('button', 'ex-eva-n', String(n)); b.type = 'button'; b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', 'false');
      b.setAttribute('aria-label', `${n}: ${TEXTO_EVA[n]}`); b.style.setProperty('--eva', CORES_EVA[n]);
      b.style.animation = `ex-pop .4s var(--ex-mola) ${n * 0.03}s both`;
      b.onclick = () => { marcar(n); aoEscolher(n); };
      box.appendChild(b);
    }
    if (inicial != null) marcar(inicial);
  }
  function pedirEva() {
    $('e_series_box').hidden = true; $('e_eva_box').hidden = false; $('e_pular').hidden = true;
    $('e_proximo').disabled = true;
    $('e_prox_txt').textContent = idx + 1 < prog.itens.length ? 'Próximo exercício' : 'Finalizar';
    const txt = $('e_eva_txt'); txt.textContent = 'Toque em um número'; txt.style.color = '';
    const box = $('e_eva'); box.textContent = '';
    for (let n = 0; n <= 10; n++) {
      const b = el('button', 'ex-eva-n', String(n)); b.type = 'button'; b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', 'false');
      b.setAttribute('aria-label', `${n}: ${TEXTO_EVA[n]}`); b.style.setProperty('--eva', CORES_EVA[n]);
      b.style.animation = `ex-pop .4s var(--ex-mola) ${n * 0.03}s both`;
      b.onclick = () => {
        evaAtual = n;
        [...box.children].forEach((c, i) => { c.classList.toggle('sel', i === n); c.setAttribute('aria-checked', i === n ? 'true' : 'false'); c.style.animation = 'none'; });
        txt.textContent = TEXTO_EVA[n]; txt.style.color = CORES_EVA[n]; txt.classList.remove('muda'); void txt.offsetWidth; txt.classList.add('muda');
        $('e_proximo').disabled = false;
      };
      box.appendChild(b);
    }
    $('e_eva_box').scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  /* ---------- Dor da queixa no dia a dia (uma por dia; reenviada se estiver sem conexão) ---------- */
  const K_QUEIXA = 'ksexq:' + token;
  async function enviarQueixa() {
    const q = lerLS(K_QUEIXA);
    if (demo || !q || q.enviado) return true;
    try { const ok = await rpc('kinesys_exercicios_eva_queixa', { p_token: token, p_eva: q.e, p_dia: q.d }) === true; if (ok) gravarLS(K_QUEIXA, { ...q, enviado: true }); return ok; }
    catch (e) { return false; }
  }
  function pedirQueixa() {
    const q = lerLS(K_QUEIXA);
    escalaEva($('f_queixa_eva'), $('f_queixa_txt'), (n) => {
      gravarLS(K_QUEIXA, { e: n, d: prog.hoje, enviado: false });
      enviarQueixa();
    }, q && q.d === prog.hoje ? q.e : null);
  }

  /* ---------- Rede mínima ---------- */
  const K_CACHE = 'ksex:' + token, K_PEND = 'ksexp:' + token;
  function lerLS(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }
  function gravarLS(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  async function rpc(nome, corpo) {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${nome}`, { method: 'POST', headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) });
    if (!r.ok) throw new Error('rpc ' + r.status);
    return r.json();
  }
  function normalizar(it) {
    return { id: it.id, nome: it.n, regiao: it.r, descricao: it.d || '', video_url: it.u || null, capa_url: it.c || null,
      series: it.se || null, repeticoes: it.re || '', carga: it.ca || '', descanso_seg: it.de ?? null, observacao: it.ob || '', hoje_sessoes: [] };
  }
  function aplicarSessoes(s) { prog.itens.forEach((i) => { i.hoje_sessoes = (s && s[i.id]) || []; }); }
  function salvarCache() {
    if (demo) return;
    const s = {}; prog.itens.forEach((i) => { if (i.hoje_sessoes.length) s[i.id] = i.hoje_sessoes; });
    gravarLS(K_CACHE, { v: prog.v, dia: prog.hoje, prog: { ...prog, itens: prog.itens.map((i) => ({ ...i, hoje_sessoes: [] })) }, s });
  }
  function anotar(it, eva) {
    const ant = lerLS(K_PEND);
    const pend = { sessao, regs: (ant && ant.sessao === sessao) ? ant.regs : [] };
    pend.regs = pend.regs.filter((r) => r.i !== it.id); pend.regs.push({ i: it.id, e: eva, d: prog.hoje, t: new Date().toISOString() });
    if (!demo) gravarLS(K_PEND, pend);
  }
  async function enviarPendentes(texto) {
    if (demo) return true;
    const pend = lerLS(K_PEND);
    if (!pend && !texto) return true;
    try { const salvo = await rpc('kinesys_exercicios_sessao', { p_token: token, p_sessao: (pend && pend.sessao) || sessao, p_registros: (pend && pend.regs) || [], p_texto: texto || null }); if (salvo !== true) return false; gravarLS(K_PEND, null); return true; }
    catch (e) { return false; }
  }
  function proximo(pulou) {
    const it = prog.itens[idx];
    if (!pulou) {
      anotar(it, evaAtual); registros.push({ id: it.id, eva: evaAtual });
      it.hoje_sessoes = Array.from(new Set([...(it.hoje_sessoes || []), sessao])); salvarCache();
    }
    idx++;
    if (idx < prog.itens.length) trocarPalco(abrirExercicio); else concluir();
  }

  /* ---------- Sequência (dias seguidos cumprindo o programa; guardada no celular) ---------- */
  const K_DIAS = 'ksexd:' + token;
  function diasFeitos() { const d = lerLS(K_DIAS); return Array.isArray(d) ? d : []; }
  function marcarDiaFeito(iso) { const d = new Set(diasFeitos()); d.add(iso); gravarLS(K_DIAS, [...d].sort().slice(-120)); }
  function sequencia() {
    const feitos = new Set(diasFeitos());
    if (prog.itens.some((i) => (i.hoje_sessoes || []).length)) feitos.add(prog.hoje);
    const previstos = prog.dias_semana && prog.dias_semana.length ? prog.dias_semana : [0, 1, 2, 3, 4, 5, 6];
    let n = 0; const base = new Date(prog.hoje + 'T12:00:00Z');
    for (let k = 0; k < 120; k++) {
      const d = new Date(base.getTime() - k * 864e5), iso = d.toISOString().slice(0, 10);
      if (feitos.has(iso)) { n++; continue; }
      if (k === 0) continue;                       /* hoje ainda pode ser feito */
      if (!previstos.includes(d.getUTCDay())) continue; /* dia de descanso não quebra a sequência */
      break;
    }
    return n;
  }
  function frasesSequencia(n) {
    if (n >= 30) return ['Um mês inteiro!', 'Você transformou os exercícios em hábito. Isso faz toda a diferença na recuperação.'];
    if (n >= 21) return ['Três semanas seguidas!', 'Constância assim é o que traz resultado de verdade.'];
    if (n >= 14) return ['Duas semanas sem falhar!', 'Seu corpo agradece cada dia.'];
    if (n >= 7) return ['Uma semana completa!', 'Você não pulou nenhum dia previsto. Continue assim!'];
    if (n >= 5) return [`${n} dias seguidos!`, 'Que constância! Está virando rotina.'];
    if (n >= 3) return [`${n} dias seguidos!`, 'Você está pegando o ritmo.'];
    return [`${n} dias seguidos`, 'Bom começo! Amanhã tem mais.'];
  }
  function mostrarSequencia(alvo, n, festa) {
    const box = $(alvo); if (!box) return;
    box.hidden = n < 2; if (n < 2) return;
    const [tit, txt] = frasesSequencia(n);
    box.textContent = '';
    const ic2 = el('span', 'ex-seq-ic'); ic2.appendChild(ic(n >= 7 ? 'estrela' : 'raio', 22));
    const tx = el('span', 'ex-seq-tx'); tx.append(el('b', '', tit), el('small', '', txt));
    const marcos = el('span', 'ex-seq-marcos');
    [3, 7, 14, 30].forEach((m) => { const p = el('i', n >= m ? 'on' : ''); p.title = m + ' dias'; marcos.appendChild(p); });
    box.append(ic2, tx, marcos);
    box.classList.remove('festa'); void box.offsetWidth; if (festa) box.classList.add('festa');
  }

  /* ---------- 3. Concluído ---------- */
  function confetes() {
    const box = el('div', 'ex-confetes'); document.body.appendChild(box);
    const cores = ['#7FD4C9', '#1E756F', '#F0CE4B', '#43B97F', '#EE9A3E', '#ffffff'];
    for (let k = 0; k < 46; k++) {
      const c = el('i'); const ang = Math.random() * Math.PI * 2, dist = 90 + Math.random() * 170;
      c.style.background = cores[k % cores.length];
      c.style.setProperty('--dx', Math.cos(ang) * dist + 'px'); c.style.setProperty('--dy', Math.sin(ang) * dist + 140 + 'px');
      c.style.setProperty('--rot', (Math.random() * 720 - 360) + 'deg'); c.style.animationDelay = (Math.random() * 0.15) + 's';
      box.appendChild(c);
    }
    setTimeout(() => box.remove(), 1800);
  }
  async function concluir() {
    const evas = registros.map((r) => r.eva).filter((e) => e != null);
    const min = Math.max(1, Math.round((Date.now() - inicioSessao) / 60000));
    const vez = prog.vezes_dia || 1;
    $('f_resumo').textContent = vez > 1 ? `Sessão ${sessao} de ${vez} de hoje finalizada. Ótimo trabalho, ${prog.paciente || ''}!` : `Ótimo trabalho, ${prog.paciente || ''}! Seus exercícios de hoje estão registrados.`;
    $('f_form').hidden = false; $('f_ok').hidden = true; $('f_texto').value = ''; $('f_msg').textContent = '';
    mostrar('v_fim');
    $('f_feitos').textContent = `${registros.length} de ${prog.itens.length}`;
    contar($('f_tempo'), min, ' min');
    if (evas.length) contar($('f_eva'), evas.reduce((a, b) => a + b, 0) / evas.length, '', true); else $('f_eva').textContent = '—';
    marcarDiaFeito(prog.hoje);
    pedirQueixa();
    const seq = sequencia();
    mostrarSequencia('f_seq', seq, true);
    setTimeout(confetes, 250);
    if ([3, 5, 7, 14, 21, 30].includes(seq)) setTimeout(confetes, 1100);
    if (navigator.vibrate) try { navigator.vibrate([60, 60, 120]); } catch (e) {}
    const ok = await enviarPendentes(null);
    if (!ok) $('f_msg').textContent = 'Sem conexão agora: seus exercícios ficaram guardados no celular e serão enviados na próxima vez que abrir o link.';
  }
  async function enviarRetorno(ev) {
    ev.preventDefault();
    const texto = $('f_texto').value.trim();
    if (!texto) { $('f_msg').textContent = 'Escreva seu retorno antes de enviar.'; $('f_texto').focus(); return; }
    const btn = $('f_enviar'), lbl = btn.querySelector('span'); btn.disabled = true; lbl.textContent = 'Enviando…';
    const ok = await enviarPendentes(texto);
    btn.disabled = false; lbl.textContent = 'Enviar retorno';
    if (ok) { $('f_form').hidden = true; $('f_ok').hidden = false; $('f_msg').textContent = ''; conversaCarregada = false; }
    else $('f_msg').textContent = 'Não foi possível enviar. Tente de novo.';
  }

  /* ---------- Conversa com o fisioterapeuta (minimizada; abre ao tocar) ----------
     Só fala com o banco por kinesys_exercicios_conversa / kinesys_exercicios_mensagem, sempre com o token do link. */
  const K_VISTO = 'ksexv:' + token;
  let conversa = [], conversaAberta = false, conversaCarregada = false, consultaConversa = null;
  let ultimaAnimada = '', vistoNestaPagina = '';
  const DEMO_CONVERSA = [
    { a: 'equipe', nome: 'Jessé Gonçalves', t: 'Comece leve. No isométrico, segure só até sentir o músculo trabalhar.', em: new Date(Date.now() - 3 * 864e5).toISOString() },
    { a: 'paciente', t: 'Consegui fazer tudo. A ponte incomodou um pouco no final.', em: new Date(Date.now() - 2 * 864e5).toISOString(), eva: 3, s: true },
    { a: 'equipe', nome: 'Jessé Gonçalves', t: 'Reduzi para 2 séries de 10 nesse. Me conte como foi na próxima.', em: new Date(Date.now() - 864e5).toISOString() }
  ];
  function horaCurta(iso) {
    const d = new Date(iso); if (isNaN(d)) return '';
    return d.toLocaleString('pt-BR', { weekday: 'short', hour: '2-digit', minute: '2-digit' }).replace('.', '');
  }
  function nomeNaConversa(m) {
    const nome = m.a === 'equipe' ? m.nome : prog?.paciente;
    return (typeof nome === 'string' && nome.trim()) || (m.a === 'equipe' ? 'Fisioterapeuta' : 'Paciente');
  }
  function marcarEquipeVista() {
    const ultima = conversa.reduce((v, m) => m.a === 'equipe' && typeof m.em === 'string' && m.em > v ? m.em : v, vistoNestaPagina);
    if (ultima === vistoNestaPagina) return;
    vistoNestaPagina = ultima;
    if (!demo && ultima > (lerLS(K_VISTO) || '')) gravarLS(K_VISTO, ultima);
  }
  function pintarResumo() {
    const salvo = lerLS(K_VISTO) || '';
    const visto = salvo > vistoNestaPagina ? salvo : vistoNestaPagina;
    const novas = conversa.filter((m) => m.a === 'equipe' && typeof m.em === 'string' && m.em > visto);
    const aviso = $('c_resposta_aviso'), status = $('c_resposta_status');
    const mostrarAviso = !conversaAberta && novas.length > 0;
    aviso.hidden = !mostrarAviso;
    const rotulo = !mostrarAviso ? '' : novas.length === 1 ? 'Nova mensagem do fisioterapeuta'
      : `${novas.length} novas mensagens do fisioterapeuta`;
    aviso.setAttribute('aria-label', rotulo ? rotulo + '. Abrir conversa' : 'Abrir conversa');
    if (status.textContent !== rotulo) status.textContent = rotulo;
    if (!mostrarAviso) {
      aviso.classList.remove('ex-resposta-anima');
      ultimaAnimada = '';
      return;
    }
    const maisRecente = novas.reduce((v, m) => m.em > v ? m.em : v, '');
    if (maisRecente !== ultimaAnimada) {
      ultimaAnimada = maisRecente;
      aviso.classList.remove('ex-resposta-anima');
      void aviso.offsetWidth;
      aviso.classList.add('ex-resposta-anima');
    }
  }
  function pintarConversa() {
    const box = $('c_lista'); box.textContent = '';
    if (!conversa.length) box.appendChild(el('p', 'ex-chat-vazio', 'Nenhuma mensagem ainda. Escreva se tiver dúvida ou sentir algo diferente.'));
    conversa.forEach((m) => {
      const b = el('div', 'ex-bolha ' + (m.a === 'equipe' ? 'equipe' : 'eu'));
      if (m.s) b.appendChild(el('small', 'ex-bolha-tag', 'Retorno da sessão' + (m.eva != null ? ` · dor ${String(m.eva).replace('.', ',')}` : '')));
      b.appendChild(el('span', '', m.t));
      const assinatura = el('small', 'ex-bolha-hora');
      assinatura.appendChild(el('strong', '', nomeNaConversa(m)));
      const hora = horaCurta(m.em);
      if (hora) assinatura.appendChild(document.createTextNode(' · ' + hora));
      b.appendChild(assinatura);
      box.appendChild(b);
    });
    box.scrollTop = box.scrollHeight;
  }
  async function carregarConversa() {
    if (demo) { conversa = DEMO_CONVERSA.slice(); conversaCarregada = true; $('c_box').hidden = false; pintarResumo(); return; }
    if (consultaConversa) return consultaConversa;
    consultaConversa = (async () => {
      try {
        const d = await rpc('kinesys_exercicios_conversa', { p_token: token });
        if (!Array.isArray(d)) return;
        const novas = d.filter((m) => m && typeof m.t === 'string' && (m.a === 'equipe' || m.a === 'paciente'));
        const mudou = JSON.stringify(novas) !== JSON.stringify(conversa);
        conversa = novas;
        conversaCarregada = true;
        $('c_box').hidden = false;
        if (conversaAberta && mudou) {
          marcarEquipeVista();
          pintarConversa();
        }
        pintarResumo();
      } catch (_) { /* A conversa existente permanece disponível após falha de rede. */ }
    })();
    try { return await consultaConversa; } finally { consultaConversa = null; }
  }
  function alternarConversa() {
    conversaAberta = !conversaAberta;
    $('c_topo').setAttribute('aria-expanded', String(conversaAberta));
    $('c_box').classList.toggle('aberta', conversaAberta);
    $('c_corpo').hidden = !conversaAberta;
    if (conversaAberta) {
      pintarConversa();
      marcarEquipeVista();
      if (!demo) carregarConversa();
    }
    pintarResumo();
  }
  async function enviarMensagem(ev) {
    ev.preventDefault();
    const campo = $('c_texto'), texto = campo.value.trim(); $('c_msg').textContent = '';
    if (!texto) { campo.focus(); return; }
    const btn = $('c_enviar'); btn.disabled = true;
    let ok = false;
    if (demo) ok = true; else { try { ok = await rpc('kinesys_exercicios_mensagem', { p_token: token, p_texto: texto }) === true; } catch (e) { ok = false; } }
    btn.disabled = false;
    if (!ok) { $('c_msg').textContent = 'Não foi possível enviar agora. Tente de novo em instantes.'; return; }
    campo.value = ''; campo.style.height = '';
    conversa.push({ a: 'paciente', t: texto, em: new Date().toISOString() }); pintarConversa(); pintarResumo();
    if (!demo) carregarConversa();
  }
  $('c_topo').onclick = alternarConversa;
  $('c_resposta_aviso').onclick = () => {
    if (!conversaAberta) alternarConversa();
    $('c_topo').focus({preventScroll:true});
    $('c_box').scrollIntoView({block:'start'});
  };
  const atualizarConversaVisivel = () => {
    if (prog && !demo && document.visibilityState === 'visible' && !$('v_inicio').hidden) carregarConversa();
  };
  setInterval(atualizarConversaVisivel, 30000);
  document.addEventListener('visibilitychange', atualizarConversaVisivel);
  $('c_form').onsubmit = enviarMensagem;
  $('c_texto').oninput = function () { this.style.height = ''; this.style.height = Math.min(this.scrollHeight, 140) + 'px'; };

  /* ---------- Eventos e início ---------- */
  $('i_iniciar').onclick = iniciar;
  $('e_serie_btn').onclick = concluirSerie;
  $('e_proximo').onclick = () => proximo(false);
  $('e_pular').onclick = () => proximo(true);
  $('e_desc_pular').onclick = () => pararDescanso(false);
  $('e_sair').onclick = () => {
    if (!demo && (idx > 0 || serie > 0) && !window.confirm('Sair agora? Os exercícios já concluídos ficam registrados.')) return;
    pararDescanso(false); if (registros.length) enviarPendentes(null); renderInicio();
  };
  $('f_form').onsubmit = enviarRetorno;
  $('f_voltar').onclick = renderInicio;

  async function carregar() {
    if (demo) { $('ex_demo').hidden = false; prog = DEMO; return renderInicio(); }
    /* Link copiado pela metade (texto quebrado em linhas) não é programa encerrado. Os links gerados têm 32 caracteres. */
    const linkIncompleto = () => { $('ex_erro').querySelector('p').textContent = 'Este link está incompleto. Abra o link completo da mensagem do seu fisioterapeuta, tocando direto nele.'; return mostrar('ex_erro'); };
    if (!/^[a-f0-9]{20,}$/i.test(token)) return linkIncompleto();
    const cache = lerLS(K_CACHE), hoje = hojeISO();
    if (cache && cache.dia === hoje && !lerLS(K_PEND)) { prog = cache.prog; prog.hoje = hoje; aplicarSessoes(cache.s); return renderInicio(); }
    await enviarPendentes(null);
    enviarQueixa();
    try {
      const data = await rpc('kinesys_exercicios_publico', { p_token: token, p_versao: cache && cache.v ? cache.v : null });
      if (!data) { gravarLS(K_CACHE, null); return token.length < 32 ? linkIncompleto() : mostrar('ex_erro'); }
      if (data.itens) { prog = data; prog.itens = data.itens.map(normalizar); }
      else if (cache) { prog = cache.prog; prog.v = data.v; }
      else return mostrar('ex_erro');
      prog.hoje = data.hoje; aplicarSessoes(data.s); salvarCache(); renderInicio();
    } catch (e) {
      if (cache) { prog = cache.prog; prog.hoje = hoje; aplicarSessoes(cache.dia === hoje ? cache.s : {}); return renderInicio(); }
      /* Falha de rede não é link vencido: tenta mais uma vez e, se falhar, oferece tentar de novo */
      if (!carregar.tentou) { carregar.tentou = true; await new Promise((r) => setTimeout(r, 1500)); return carregar(); }
      mostrar('ex_offline');
    }
  }
  $('ex_tentar').onclick = () => { carregar.tentou = false; mostrar('ex_loading'); carregar(); };
  window.addEventListener('online', () => { if (!$('ex_offline').hidden) $('ex_tentar').click(); });
  carregar();
})();
