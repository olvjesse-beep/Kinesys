/* KineSys — prescrição de exercícios (profissional logado). Módulo isolado. */
(function () {
  'use strict';
  const SUPABASE_URL = 'https://yulkylvkofeisbjwnxhe.supabase.co';
  const SUPABASE_KEY = 'sb_publishable_STAVKxWe_UAlyADqxyQxjQ_c3NP5npE';
  const $ = (id) => document.getElementById(id);
  const params = new URLSearchParams(location.search);
  const demo = params.get('demo') === '1';
  let client = null, clinicaId = null;
  let biblioteca = [], selecao = [], paciente = null, regiaoAtiva = 'Todas', objetivoAtivo = 'Todos';
  const semAcento = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const ordemPt = (a, b) => a.localeCompare(b, 'pt');
  /* Prévia do vídeo só é carregada quando o cartão aparece na tela (evita baixar centenas de vídeos de uma vez). */
  const observador = 'IntersectionObserver' in window ? new IntersectionObserver((ents) => ents.forEach((e) => {
    if (e.isIntersecting) { const v = e.target; v.src = v.dataset.src + '#t=0.5'; v.preload = 'metadata'; observador.unobserve(v); }
  }), { rootMargin: '200px' }) : null;
  let pacientesCache = [];
  let diasSel = [1, 2, 3, 4, 5];
  const NOMES_DIA = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

  const DEMO_BIB = [
    ['Ponte de glúteos', 'Lombar', 'Fortalecimento'], ['Alongamento joelhos ao peito', 'Lombar', 'Alongamento'],
    ['Prancha frontal', 'Core', 'Fortalecimento'], ['Bird dog (quatro apoios)', 'Core', 'Fortalecimento'],
    ['Rotação externa com elástico', 'Ombro', 'Fortalecimento'], ['Pêndulo de Codman', 'Ombro', 'Mobilidade'],
    ['Agachamento na parede', 'Joelho', 'Fortalecimento'], ['Extensão de joelho sentado', 'Joelho', 'Fortalecimento'],
    ['Elevação de panturrilha', 'Tornozelo e pé', 'Fortalecimento'], ['Equilíbrio unipodal', 'Tornozelo e pé', 'Equilíbrio'],
    ['Retração cervical (queixo para trás)', 'Cervical', 'Mobilidade'], ['Alongamento de trapézio superior', 'Cervical', 'Alongamento']
  ].map((x, i) => ({ id: 'd' + i, nome: x[0], regiao: x[1], categoria: x[2], descricao: '', video_url: null }));
  const DEMO_PAC = [{ id: 'p1', nome: 'Maria Exemplo' }, { id: 'p2', nome: 'João Exemplo' }];

  const ic = (n, t) => window.KsIcone(n, t);
  let novoId = null;
  function el(tag, cls, txt) { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
  function msg(t, tipo) {
    const m = $('pr_msg'); m.textContent = ''; m.className = 'pr-msg'; void m.offsetWidth; m.className = 'pr-msg ' + (tipo || '');
    if (t && tipo) m.appendChild(ic(tipo === 'ok' ? 'checkCirculo' : 'alerta', 18));
    if (t) m.appendChild(document.createTextNode(t));
  }
  function vazio(icone, texto) { const v = el('div', 'pr-vazio'); v.append(ic(icone, 30), document.createTextNode(texto)); return v; }
  function bump() { const q = $('pr_qtd'); q.classList.remove('bump'); void q.offsetWidth; q.classList.add('bump'); }
  /* Animação: o nome do exercício "voa" do cartão até o contador do programa */
  function voar(origem, texto) {
    const alvo = $('pr_qtd'); if (!origem || !alvo) return;
    const a = origem.getBoundingClientRect(), b = alvo.getBoundingClientRect();
    const f = el('div', 'pr-voa', texto.length > 22 ? texto.slice(0, 21) + '…' : texto);
    f.style.left = a.left + 'px'; f.style.top = a.top + 'px'; document.body.appendChild(f);
    requestAnimationFrame(() => { f.style.transform = `translate(${b.left - a.left}px, ${b.top - a.top}px) scale(.4)`; f.style.opacity = '0'; });
    setTimeout(() => { f.remove(); bump(); }, 620);
  }
  function urlPaciente(token) { return new URL('./?t=' + token, location.href).href; }
  function urlSegura(u) { try { const x = new URL(u); return x.protocol === 'https:' ? x.href : null; } catch (e) { return null; } }

  /* ---------- Biblioteca ---------- */
  function botoesFiltro(boxId, todos, valores, ativo, contar, aoEscolher) {
    const box = $(boxId); box.textContent = '';
    [todos, ...valores].forEach((r) => {
      const n = r === todos ? null : contar(r);
      const b = el('button', '', r); b.type = 'button'; b.setAttribute('aria-pressed', r === ativo ? 'true' : 'false');
      if (n != null) b.appendChild(el('span', 'pr-n', String(n)));
      b.onclick = () => aoEscolher(r);
      box.appendChild(b);
    });
  }
  function renderRegioes() {
    const regs = Array.from(new Set(biblioteca.map((b) => b.regiao))).sort(ordemPt);
    botoesFiltro('pr_regioes', 'Todas', regs, regiaoAtiva, (r) => biblioteca.filter((b) => b.regiao === r).length,
      (r) => { regiaoAtiva = r; objetivoAtivo = 'Todos'; renderRegioes(); renderBib(true); });
    /* Objetivos: só os que existem no grupamento escolhido, com a contagem */
    const daRegiao = biblioteca.filter((b) => regiaoAtiva === 'Todas' || b.regiao === regiaoAtiva);
    const objs = Array.from(new Set(daRegiao.map((b) => b.categoria))).sort(ordemPt);
    botoesFiltro('pr_objetivos', 'Todos', objs, objetivoAtivo, (o) => daRegiao.filter((b) => b.categoria === o).length,
      (o) => { objetivoAtivo = o; renderRegioes(); renderBib(true); });
  }
  function renderBib(animar) {
    const q = semAcento($('pr_busca').value.trim());
    const box = $('pr_bib'); box.textContent = ''; box.classList.toggle('quieto', !animar);
    const lista = biblioteca.filter((b) => (regiaoAtiva === 'Todas' || b.regiao === regiaoAtiva)
      && (objetivoAtivo === 'Todos' || b.categoria === objetivoAtivo)
      && (!q || semAcento(b.nome).includes(q)));
    $('pr_total').textContent = lista.length + (lista.length === 1 ? ' exercício' : ' exercícios');
    if (!lista.length) { box.appendChild(vazio(biblioteca.length ? 'busca' : 'video', biblioteca.length ? 'Nenhum exercício encontrado.' : 'Biblioteca vazia. Cadastre o primeiro exercício.')); return; }
    lista.forEach((b, k) => {
      const c = el('div', 'pr-ex'); c.style.animationDelay = Math.min(k, 12) * 0.035 + 's';
      const src = urlSegura(b.video_url);
      if (b.thumb) {
        /* Catálogo: só a miniatura (~6 KB) é baixada; o vídeo toca do Cloudflare ao passar o mouse ou tocar */
        const box = el('div', 'pr-mini'); const img = document.createElement('img');
        img.src = b.thumb; img.alt = ''; img.loading = 'lazy'; img.decoding = 'async'; box.appendChild(img);
        const play = el('span', 'pr-play'); play.appendChild(ic('video', 16)); box.appendChild(play);
        let v = null;
        const tocar = () => { if (!src) return; if (!v) { v = document.createElement('video'); Object.assign(v, { src, muted: true, loop: true, playsInline: true, preload: 'auto' }); box.appendChild(v); }
          box.classList.add('tocando'); v.play().catch(() => {}); };
        const parar = () => { if (v) { v.pause(); box.classList.remove('tocando'); } };
        c.onmouseenter = tocar; c.onmouseleave = parar;
        box.onclick = () => (box.classList.contains('tocando') ? parar() : tocar());
        c.appendChild(box);
      } else if (src) { const v = document.createElement('video'); v.muted = true; v.loop = true; v.playsInline = true; v.preload = 'none';
        if (observador) { v.dataset.src = src; observador.observe(v); } else { v.src = src; v.preload = 'metadata'; }
        c.onmouseenter = () => v.play().catch(() => {}); c.onmouseleave = () => v.pause(); c.appendChild(v); }
      else { const t = el('div', 'pr-thumb'); t.append(ic('video', 26), document.createTextNode('sem vídeo')); c.appendChild(t); }
      const body = el('div', 'pr-ex-body');
      body.appendChild(el('b', '', b.nome));
      body.appendChild(el('small', '', `${b.regiao} · ${b.categoria}`));
      const add = el('button', 'pr-add'); add.type = 'button';
      const pintar = (ja) => { add.textContent = ''; add.append(ic(ja ? 'check' : 'mais', 16), document.createTextNode(ja ? 'No programa' : 'Adicionar')); add.disabled = ja; c.classList.toggle('escolhido', ja); };
      pintar(selecao.some((s) => s.exercicio.id === b.id));
      add.onclick = () => {
        selecao.push({ exercicio: b, series: 3, repeticoes: '10', carga: '', descanso_seg: 30, frequencia: '', observacao: '' });
        novoId = b.id; voar(add, b.nome); pintar(true); renderSel();
      };
      body.appendChild(add); c.appendChild(body); box.appendChild(c);
    });
  }

  /* ---------- Seleção ---------- */
  function campo(item, chave, ph, tipo, min, max) {
    const i = el('input', 'pr-in'); i.placeholder = ph; i.value = item[chave] ?? '';
    if (tipo) { i.type = tipo; i.min = min ?? 1; i.max = max ?? 20; i.inputMode = 'numeric'; }
    i.oninput = () => { const n = parseInt(i.value, 10); item[chave] = tipo ? (Number.isFinite(n) ? n : null) : i.value; estimar(); };
    return i;
  }
  function rotulo(txt, input) { const l = el('label', 'pr-field pr-campo-p'); l.append(document.createTextNode(txt), input); return l; }
  function segundosSerie(rep) {
    const t = String(rep || '').toLowerCase();
    const mi = t.match(/(\d+)\s*min/); if (mi) return +mi[1] * 60;
    const sg = t.match(/(\d+)\s*(s|seg)/); if (sg) return +sg[1];
    const n = t.match(/(\d+)/); if (n) return +n[1] * (/cada|lado/.test(t) ? 8 : 4);
    return 45;
  }
  function estimar() {
    if (!selecao.length) { $('pr_estimativa').textContent = ''; return; }
    const e = $('pr_estimativa');
    let s = 0; selecao.forEach((i) => { const sr = i.series || 1; s += sr * segundosSerie(i.repeticoes) + (sr - 1) * (i.descanso_seg ?? 30) + 25; });
    e.textContent = ''; e.append(ic('relogio', 16), document.createTextNode(`Duração estimada por sessão: ≈ ${Math.max(5, Math.ceil(s / 60 / 5) * 5)} min`));
  }
  function renderDias() {
    const box = $('pr_dias'); box.textContent = '';
    NOMES_DIA.forEach((n, d) => {
      const b = el('button', '', n); b.type = 'button'; b.setAttribute('aria-pressed', diasSel.includes(d) ? 'true' : 'false');
      b.onclick = () => { diasSel = diasSel.includes(d) ? diasSel.filter((x) => x !== d) : [...diasSel, d].sort(); renderDias(); };
      box.appendChild(b);
    });
  }
  function renderSel() {
    const ul = $('pr_sel'); ul.textContent = '';
    $('pr_qtd').textContent = selecao.length; estimar();
    if (!selecao.length) { const li = el('li'); li.appendChild(vazio('halter', 'Adicione exercícios da biblioteca.')); ul.appendChild(li); return; }
    selecao.forEach((it, idx) => {
      const li = el('li', 'pr-item');
      if (it.exercicio.id !== novoId) li.style.animation = 'none';
      const top = el('div', 'pr-item-top');
      top.append(el('span', 'pr-item-n', String(idx + 1)), el('b', '', it.exercicio.nome));
      [['cima', -1, 'Subir'], ['baixo', 1, 'Descer']].forEach(([s, d, l]) => {
        const b = el('button', 'pr-icon'); b.appendChild(ic(s, 18)); b.type = 'button'; b.title = l; b.setAttribute('aria-label', l);
        b.disabled = (idx + d < 0 || idx + d >= selecao.length);
        b.onclick = () => { const t = selecao[idx]; selecao[idx] = selecao[idx + d]; selecao[idx + d] = t; novoId = null; renderSel(); };
        top.appendChild(b);
      });
      const rm = el('button', 'pr-icon perigo'); rm.appendChild(ic('lixeira', 18)); rm.type = 'button'; rm.title = 'Remover'; rm.setAttribute('aria-label', 'Remover');
      rm.onclick = () => { li.classList.add('sai'); setTimeout(() => { selecao.splice(selecao.indexOf(it), 1); novoId = null; renderSel(); renderBib(); bump(); }, 190); };
      top.appendChild(rm); li.appendChild(top);
      const r1 = el('div', 'pr-row');
      r1.append(rotulo('Séries', campo(it, 'series', 'Séries', 'number')), rotulo('Reps ou tempo', campo(it, 'repeticoes', 'Ex.: 12 ou 30 s')), rotulo('Descanso (s)', campo(it, 'descanso_seg', 'Descanso', 'number', 0, 600)), rotulo('Carga', campo(it, 'carga', 'Opcional')));
      li.appendChild(r1);
      li.appendChild(rotulo('Observação (aparece em destaque para o paciente)', campo(it, 'observacao', 'Opcional')));
      ul.appendChild(li);
    });
  }

  /* ---------- Paciente ---------- */
  let buscaTimer = null;
  async function buscarPacientes(q) {
    if (demo) { pacientesCache = DEMO_PAC.filter((p) => p.nome.toLowerCase().includes(q.toLowerCase())); }
    else {
      const { data } = await client.from('pacientes').select('id,nome').ilike('nome', `%${q.replace(/[%_]/g, '')}%`).order('nome').limit(12);
      pacientesCache = data || [];
    }
    const dl = $('pr_pacientes'); dl.textContent = '';
    pacientesCache.forEach((p) => { const o = el('option'); o.value = p.nome; dl.appendChild(o); });
  }
  async function escolherPaciente(p) {
    paciente = p; const ps = $('pr_paciente_sel'); ps.textContent = '';
    if (p) {
      const ini = p.nome.split(/\s+/).filter(Boolean).slice(0, 2).map((x) => x[0].toUpperCase()).join('');
      ps.append(el('span', 'kx-avatar', ini), el('span', '', p.nome));
      $('pr_progs_t').textContent = 'Programas de ' + p.nome.split(' ')[0];
    }
    $('pr_link').hidden = true; await carregarProgramas();
  }

  /* ---------- Programas do paciente: configuração, adesão, dor e conversa (só a equipe vê) ---------- */
  const R2_BASE = 'https://pub-efd8f301781e4f25885aef0bf513da87.r2.dev/';
  function miniatura(url) { return url && url.startsWith(R2_BASE) ? R2_BASE + 'miniaturas/' + url.slice(R2_BASE.length).replace(/\.mp4$/i, '.jpg') : null; }
  function isoDia(d) { return new Date(d.getTime() - 3 * 3600e3).toISOString().slice(0, 10); }
  function dataCurta(iso) { const [y, m, d] = String(iso).split('-'); return `${d}/${m}/${y}`; }
  function corEva(v) { return v <= 1 ? '#43B97F' : v <= 3 ? '#A8CF62' : v <= 5 ? '#F0CE4B' : v <= 7 ? '#EE8B3E' : '#DC4D47'; }
  function horaMsg(iso) { const d = new Date(iso); return d.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }); }
  const DEMO_PROGS = () => {
    const hoje = new Date(); const dia = (k) => isoDia(new Date(hoje.getTime() - k * 864e5));
    return [{ id: 'demo', titulo: 'Seus exercícios · fase 1', token: 'demo', ativo: true, criado_em: new Date(hoje - 6 * 864e5).toISOString(),
      valido_ate: isoDia(new Date(hoje.getTime() + 30 * 864e5)), dias_semana: [1, 3, 5], vezes_dia: 2,
      orientacoes: 'Fortalecer o ombro direito sem dor. Faça de manhã; pare se a dor passar de 5.',
      exercicios_programa_itens: [
        { id: 'i1', ordem: 0, series: 3, repeticoes: '10 s', descanso_seg: 30, exercicios_biblioteca: { nome: 'Abdução de ombro isométrica', video_url: null }, exercicios_execucoes: [{ dia: dia(1), sessao: 1, eva: 3 }, { dia: dia(3), sessao: 1, eva: 5 }, { dia: dia(3), sessao: 2, eva: 4 }] },
        { id: 'i2', ordem: 1, series: 2, repeticoes: '10', descanso_seg: 30, exercicios_biblioteca: { nome: 'Abdução de ombros bilateral em pé', video_url: null }, exercicios_execucoes: [{ dia: dia(1), sessao: 1, eva: 2 }, { dia: dia(3), sessao: 1, eva: 6 }] }],
      exercicios_retornos: [{ id: 'r1', texto: 'Consegui fazer tudo. A abdução em pé incomodou no final.', eva_media: 5, lido: true, criado_em: new Date(hoje - 3 * 864e5).toISOString() }],
      exercicios_mensagens: [
        { id: 'm1', autor: 'equipe', texto: 'Reduzi para 2 séries de 10 nesse. Me conte como foi.', lido: true, criado_em: new Date(hoje - 2.5 * 864e5).toISOString() },
        { id: 'm2', autor: 'paciente', texto: 'Bem melhor hoje, quase sem dor.', lido: false, criado_em: new Date(hoje - 864e5).toISOString() }] }];
  };
  async function carregarProgramas() {
    const box = $('pr_progs'); box.textContent = '';
    $('pr_area_progs').hidden = !paciente;
    if (!paciente) return;
    let data;
    if (demo) data = DEMO_PROGS();
    else {
      const desde = isoDia(new Date(Date.now() - 13 * 864e5));
      const r = await client.from('exercicios_programas')
        .select('id,titulo,token,ativo,valido_ate,criado_em,orientacoes,dias_semana,vezes_dia,'
          + 'exercicios_programa_itens(id,ordem,series,repeticoes,descanso_seg,exercicios_biblioteca(nome,video_url),exercicios_execucoes(dia,sessao,eva)),'
          + 'exercicios_retornos(id,texto,eva_media,lido,criado_em),exercicios_mensagens(id,autor,texto,lido,criado_em)')
        .eq('paciente_id', paciente.id)
        .gte('exercicios_programa_itens.exercicios_execucoes.dia', desde)
        .order('criado_em', { ascending: false })
        .order('criado_em', { referencedTable: 'exercicios_mensagens', ascending: false })
        .limit(40, { referencedTable: 'exercicios_mensagens' })
        .order('criado_em', { referencedTable: 'exercicios_retornos', ascending: false })
        .limit(20, { referencedTable: 'exercicios_retornos' })
        .limit(10);
      if (r.error) { box.appendChild(el('p', 'kx-vazio', 'Não foi possível carregar os programas agora. Atualize a página.')); return; }
      data = r.data || [];
    }
    if (!data.length) { box.appendChild(el('p', 'kx-vazio', 'Este paciente ainda não tem programa. Monte o primeiro abaixo.')); return; }
    data.forEach((g, k) => box.appendChild(cartaoPrograma(g, k)));
  }
  function cartaoPrograma(g, k) {
    const itens = (g.exercicios_programa_itens || []).slice().sort((a, b) => a.ordem - b.ordem);
    const hojeIso = isoDia(new Date());
    const expirado = g.valido_ate && g.valido_ate < hojeIso;
    const ativo = g.ativo && !expirado;
    const card = el('article', 'kx-prog' + (ativo ? '' : ' encerrado')); card.style.animationDelay = (k * 0.06) + 's';
    /* topo */
    const topo = el('div', 'kx-prog-topo');
    topo.append(el('h3', '', g.titulo || 'Seus exercícios'),
      el('span', 'kx-status' + (ativo ? '' : ' off'), ativo ? 'Ativo' : (expirado ? 'Expirado' : 'Encerrado')));
    const acoes = el('div', 'kx-acoes');
    if (ativo) {
      const url = demo ? new URL('./?demo=1', location.href).href : urlPaciente(g.token);
      const cp = el('button', 'kx-btn pri'); cp.type = 'button'; cp.append(ic('copiar', 16), document.createTextNode('Copiar link'));
      cp.onclick = () => navigator.clipboard.writeText(url).then(() => { cp.lastChild.textContent = 'Copiado'; setTimeout(() => { cp.lastChild.textContent = 'Copiar link'; }, 1600); });
      const ab = el('a', 'kx-btn'); ab.href = url; ab.target = '_blank'; ab.rel = 'noopener'; ab.append(ic('video', 16), document.createTextNode('Ver como o paciente'));
      const x = el('button', 'kx-btn perigo'); x.type = 'button'; x.append(ic('parar', 14), document.createTextNode('Encerrar'));
      x.onclick = async () => {
        if (!window.confirm('Encerrar este programa? O link deixa de funcionar para o paciente.')) return;
        if (demo) return;
        const { error } = await client.from('exercicios_programas').update({ ativo: false, atualizado_em: new Date().toISOString() }).eq('id', g.id);
        if (error) window.alert('Não foi possível encerrar.'); else carregarProgramas();
      };
      acoes.append(cp, ab, x);
    }
    topo.appendChild(acoes); card.appendChild(topo);
    /* configuração */
    const dias = g.dias_semana || [0, 1, 2, 3, 4, 5, 6], vez = g.vezes_dia || 1;
    const est = (() => { let s = 0; itens.forEach((i) => { const sr = i.series || 1; s += sr * segundosSerie(i.repeticoes) + (sr - 1) * (i.descanso_seg ?? 30) + 25; }); return Math.max(5, Math.ceil(s / 60 / 5) * 5); })();
    const st = el('div', 'kx-stats');
    const stat = (rot, val, sub, cls) => { const d = el('div', 'kx-stat'); d.append(el('span', '', rot), el('b', '', val)); if (sub) d.appendChild(el('small', cls || '', sub)); return d; };
    const faltam = g.valido_ate ? Math.round((new Date(g.valido_ate + 'T12:00:00') - new Date(hojeIso + 'T12:00:00')) / 864e5) : null;
    st.append(stat('Duração estimada', `~${est} min`), stat('Na semana', `${dias.length}×`, dias.slice().sort().map((d) => NOMES_DIA[d].toLowerCase()).join(' · ')),
      stat('No dia', `${vez}×`), stat('Expira em', g.valido_ate ? dataCurta(g.valido_ate).slice(0, 5) : 'Sem prazo',
        faltam == null ? '' : faltam < 0 ? 'expirado' : `faltam ${faltam} dias`, faltam != null && faltam <= 7 ? 'aviso' : ''),
      stat('Exercícios', String(itens.length), `criado em ${new Date(g.criado_em).toLocaleDateString('pt-BR')}`));
    card.appendChild(st);
    if (g.orientacoes) card.appendChild(el('p', 'kx-desc', g.orientacoes));
    const lista = el('div', 'kx-itens');
    itens.forEach((i) => {
      const b = i.exercicios_biblioteca || {}; const d = el('div', 'kx-item');
      const t = miniatura(b.video_url);
      if (t) { const im = document.createElement('img'); im.src = t; im.alt = ''; im.loading = 'lazy'; d.appendChild(im); } else d.appendChild(el('span', 'kx-sem'));
      const tx = el('div'); tx.append(el('b', '', b.nome || 'Exercício'), el('small', '', [i.series ? `${i.series} ×` : '', i.repeticoes, i.descanso_seg != null ? `· ${i.descanso_seg} s` : ''].filter(Boolean).join(' ')));
      d.appendChild(tx); lista.appendChild(d);
    });
    card.appendChild(lista);
    /* acompanhamento: últimos 7 dias */
    const execs = itens.flatMap((i) => i.exercicios_execucoes || []);
    const acomp = el('div', 'kx-acomp');
    const ad = el('div'); ad.appendChild(el('h4', '', 'Adesão nos últimos 7 dias'));
    const sem = el('div', 'kx-semana'); let previstas = 0, feitas = 0;
    for (let k2 = 6; k2 >= 0; k2--) {
      const dt = new Date(Date.now() - k2 * 864e5), iso = isoDia(dt), dow = new Date(iso + 'T12:00:00Z').getUTCDay();
      const ses = new Set(execs.filter((e) => e.dia === iso).map((e) => e.sessao)).size;
      const prev = dias.includes(dow) && iso >= String(g.criado_em).slice(0, 10);
      if (prev) { previstas += vez; feitas += Math.min(ses, vez); }
      const cls = ses >= vez ? 'feito' : ses > 0 ? 'parcial' : (prev ? 'previsto' : '');
      const c = el('span', 'kx-dia ' + cls); c.append(document.createTextNode(NOMES_DIA[dow]));
      if (ses || prev) c.appendChild(el('small', '', `${ses}/${vez}`));
      c.title = `${dataCurta(iso)}: ${ses} de ${vez} sessões${prev ? '' : ' (dia de descanso)'}`;
      sem.appendChild(c);
    }
    ad.append(sem, el('p', 'kx-nota', previstas ? `${feitas} de ${previstas} sessões previstas (${Math.round(feitas / previstas * 100)}%)` : 'Nenhuma sessão prevista nesses dias.'));
    const dor = el('div'); dor.appendChild(el('h4', '', 'Dor relatada (média por dia)'));
    const barras = el('div', 'kx-barras'); const medias = [];
    for (let k2 = 6; k2 >= 0; k2--) {
      const iso = isoDia(new Date(Date.now() - k2 * 864e5));
      const ev = execs.filter((e) => e.dia === iso && e.eva != null).map((e) => e.eva);
      const sp = el('span', ev.length ? '' : 'vazio');
      if (ev.length) { const m = ev.reduce((a, b) => a + b, 0) / ev.length; medias.push(m); sp.style.height = Math.max(8, m * 10) + '%'; sp.style.background = corEva(m); sp.title = `${dataCurta(iso)}: dor média ${m.toFixed(1).replace('.', ',')}`; }
      else { sp.style.height = '4%'; sp.title = `${dataCurta(iso)}: sem registro`; }
      sp.style.animationDelay = (6 - k2) * 0.05 + 's'; barras.appendChild(sp);
    }
    dor.append(barras, el('p', 'kx-nota', medias.length > 1 ? `De ${medias[0].toFixed(1).replace('.', ',')} para ${medias[medias.length - 1].toFixed(1).replace('.', ',')} no período` : medias.length ? `Média ${medias[0].toFixed(1).replace('.', ',')} (um único registro)` : 'Sem registro de dor no período.'));
    acomp.append(ad, dor); card.appendChild(acomp);
    card.appendChild(conversaPrograma(g, ativo));
    return card;
  }
  function conversaPrograma(g, ativo) {
    const msgs = [
      ...(g.exercicios_mensagens || []).map((m) => ({ tipo: 'm', id: m.id, a: m.autor, t: m.texto, em: m.criado_em, lido: m.lido })),
      ...(g.exercicios_retornos || []).map((r) => ({ tipo: 'r', id: r.id, a: 'paciente', t: r.texto || 'Sessão concluída, sem comentário.', em: r.criado_em, lido: r.lido, eva: r.eva_media }))
    ].sort((a, b) => a.em.localeCompare(b.em));
    const novas = msgs.filter((m) => m.a === 'paciente' && !m.lido);
    const box = el('section', 'kx-conversa' + (novas.length ? ' aberta' : ''));
    const bt = el('button'); bt.type = 'button'; bt.setAttribute('aria-expanded', String(!!novas.length));
    bt.append(ic('mensagem', 18), document.createTextNode(' Conversa com o paciente'));
    if (novas.length) bt.appendChild(el('span', 'kx-novas', novas.length === 1 ? '1 nova' : `${novas.length} novas`));
    const seta = el('span', 'ex-chat-seta'); seta.appendChild(ic('baixo', 18)); bt.appendChild(seta);
    const corpo = el('div', 'kx-conversa-corpo'); corpo.hidden = !novas.length;
    const lista = el('div', 'ex-chat-lista');
    const pintar = () => {
      lista.textContent = '';
      if (!msgs.length) lista.appendChild(el('p', 'ex-chat-vazio', 'Nenhuma mensagem ainda. O paciente vê esta conversa no link.'));
      msgs.forEach((m) => {
        const b = el('div', 'ex-bolha ' + (m.a === 'equipe' ? 'equipe' : 'eu') + (m.a === 'paciente' && !m.lido ? ' novo' : ''));
        if (m.tipo === 'r') b.appendChild(el('small', 'ex-bolha-tag', 'Retorno da sessão' + (m.eva != null ? ` · dor média ${String(m.eva).replace('.', ',')}` : '')));
        b.appendChild(el('span', '', m.t));
        b.appendChild(el('small', 'ex-bolha-hora', `${m.a === 'equipe' ? 'Equipe' : 'Paciente'} · ${horaMsg(m.em)}`));
        lista.appendChild(b);
      });
      lista.scrollTop = lista.scrollHeight;
    };
    const marcarLidas = () => {
      if (demo || !novas.length) return;
      const ids = (t) => novas.filter((m) => m.tipo === t).map((m) => m.id);
      if (ids('m').length) client.from('exercicios_mensagens').update({ lido: true }).in('id', ids('m')).then(() => {});
      if (ids('r').length) client.from('exercicios_retornos').update({ lido: true }).in('id', ids('r')).then(() => {});
      novas.forEach((m) => { m.lido = true; }); const nv = bt.querySelector('.kx-novas'); if (nv) nv.remove();
    };
    bt.onclick = () => { const abre = corpo.hidden; corpo.hidden = !abre; box.classList.toggle('aberta', abre); bt.setAttribute('aria-expanded', String(abre)); if (abre) { pintar(); marcarLidas(); } };
    corpo.appendChild(lista);
    if (ativo) {
      const f = el('form', 'ex-chat-form'); const lb = el('label', 'ex-sr', 'Responder ao paciente'); const tid = 'kx_resp_' + g.id; lb.htmlFor = tid;
      const ta = el('textarea'); ta.id = tid; ta.rows = 1; ta.maxLength = 1000; ta.placeholder = 'Responder ao paciente…';
      ta.oninput = () => { ta.style.height = ''; ta.style.height = Math.min(ta.scrollHeight, 140) + 'px'; };
      const env = el('button', 'ex-chat-enviar'); env.type = 'submit'; env.setAttribute('aria-label', 'Enviar'); env.appendChild(ic('enviar', 18));
      const aviso = el('p', 'ex-chat-msg');
      f.onsubmit = async (ev) => {
        ev.preventDefault(); const texto = ta.value.trim(); aviso.textContent = ''; if (!texto) return;
        env.disabled = true;
        let ok = true;
        if (!demo) { const { error } = await client.from('exercicios_mensagens').insert({ programa_id: g.id, autor: 'equipe', texto: texto.slice(0, 1000) }); ok = !error; }
        env.disabled = false;
        if (!ok) { aviso.textContent = 'Não foi possível enviar. Tente de novo.'; return; }
        msgs.push({ tipo: 'm', a: 'equipe', t: texto, em: new Date().toISOString(), lido: true }); ta.value = ''; ta.style.height = ''; pintar();
      };
      f.append(lb, ta, env); corpo.append(f, aviso);
    } else corpo.appendChild(el('p', 'kx-nota', 'Programa encerrado: o paciente não envia mais mensagens por este link.'));
    if (!corpo.hidden) { pintar(); setTimeout(marcarLidas, 1200); }
    box.append(bt, corpo);
    return box;
  }

  /* ---------- Salvar ---------- */
  async function salvar() {
    if (!paciente) return msg('Escolha o paciente.', 'erro');
    if (!selecao.length) return msg('Adicione pelo menos um exercício.', 'erro');
    if (!diasSel.length) return msg('Escolha pelo menos um dia da semana.', 'erro');
    const btn = $('pr_salvar'); btn.disabled = true; msg('Salvando…');
    try {
      const dias = $('pr_validade').value;
      const valido = dias ? new Date(Date.now() + dias * 864e5).toISOString().slice(0, 10) : null;
      let token;
      if (demo) token = 'demo000000000000000000000000';
      else {
        const { data: g, error } = await client.from('exercicios_programas').insert({
          clinica_id: clinicaId, paciente_id: paciente.id, titulo: $('pr_titulo').value.trim() || 'Seus exercícios',
          orientacoes: $('pr_orient').value.trim(), valido_ate: valido,
          dias_semana: diasSel, vezes_dia: parseInt($('pr_vezes').value, 10) || 1
        }).select('id,token').single();
        if (error) throw error;
        let ids;
        try { ids = await idsNoBanco(selecao.map((s) => s.exercicio)); }
        catch (e) { await client.from('exercicios_programas').delete().eq('id', g.id); throw e; }
        const itens = selecao.map((s, i) => ({ programa_id: g.id, exercicio_id: ids[i], ordem: i, series: s.series || null,
          repeticoes: s.repeticoes || '', carga: s.carga || '', descanso_seg: s.descanso_seg ?? null, frequencia: s.frequencia || '', observacao: s.observacao || '' }));
        const { error: e2 } = await client.from('exercicios_programa_itens').insert(itens);
        if (e2) { await client.from('exercicios_programas').delete().eq('id', g.id); throw e2; }
        token = g.token;
      }
      const url = demo ? new URL('./?demo=1', location.href).href : urlPaciente(token);
      $('pr_link_url').textContent = url; $('pr_link').hidden = false;
      const texto = `Olá, ${paciente.nome.split(' ')[0]}! Aqui estão seus exercícios: ${url}`;
      $('pr_whats').href = 'https://wa.me/?text=' + encodeURIComponent(texto);
      $('pr_copiar').onclick = () => navigator.clipboard.writeText(url).then(() => msg('Link copiado.', 'ok'));
      msg(demo ? 'Prévia: em uso real o programa seria salvo.' : 'Programa salvo.', 'ok');
      carregarProgramas();
    } catch (e) {
      msg('Não foi possível salvar. Nada foi enviado ao paciente.', 'erro');
    } finally { btn.disabled = false; }
  }

  /* ---------- Cadastro de exercício ---------- */
  function abrirCadastro() { $('pr_form').reset(); $('pr_form_msg').textContent = ''; $('pr_dlg').showModal(); }
  $('pr_dlg').addEventListener('close', async () => {
    if ($('pr_dlg').returnValue !== 'salvar') return;
    const f = new FormData($('pr_form'));
    const novo = { nome: String(f.get('nome')).trim(), regiao: String(f.get('regiao') || 'Geral').trim() || 'Geral', categoria: String(f.get('categoria')),
      descricao: String(f.get('descricao') || '').trim(), video_url: urlSegura(String(f.get('video_url') || '')) };
    if (novo.nome.length < 2) return;
    if (demo) { biblioteca.push({ id: 'n' + Date.now(), ...novo }); }
    else {
      const { data, error } = await client.from('exercicios_biblioteca').insert({ clinica_id: clinicaId, ...novo }).select('*').single();
      if (error) { msg('Não foi possível cadastrar o exercício.', 'erro'); return; }
      biblioteca.push(data);
    }
    renderRegioes(); renderBib(); msg('Exercício cadastrado.', 'ok');
  });

  /* ---------- Início ---------- */
  /* A biblioteca vem do catalogo.json (arquivo estático) + exercícios cadastrados à mão no banco.
     Os exercícios do catálogo só entram no banco quando são prescritos (uma linha com nome e link). */
  async function carregarCatalogo() {
    try {
      const r = await fetch('./catalogo.json?v=20261207-ex-r7', { cache: 'force-cache' });
      const j = await r.json();
      return j.itens.map((x) => ({ id: 'cat:' + x.v, nome: x.n, regiao: x.g, categoria: x.o, descricao: '',
        video_url: j.base + x.v, thumb: j.base + j.mini + x.v.replace(/\.mp4$/i, '.jpg'), catalogo: true }));
    } catch (e) { return []; }
  }
  async function carregarBiblioteca() {
    const catalogo = await carregarCatalogo();
    let proprios = [];
    if (demo) proprios = catalogo.length ? [] : DEMO_BIB.slice();
    else {
      const { data } = await client.from('exercicios_biblioteca').select('id,nome,regiao,categoria,descricao,video_url').eq('ativo', true).limit(2000);
      const doCatalogo = new Set(catalogo.map((b) => b.video_url));
      proprios = (data || []).filter((b) => !doCatalogo.has(b.video_url));
    }
    biblioteca = catalogo.concat(proprios).sort((a, b) => ordemPt(a.regiao, b.regiao) || ordemPt(a.categoria, b.categoria) || ordemPt(a.nome, b.nome));
  }
  /* Devolve o id no banco de cada exercício escolhido; cria a linha só para os do catálogo ainda não usados. */
  async function idsNoBanco(exs) {
    const urls = [...new Set(exs.filter((e) => e.catalogo).map((e) => e.video_url))];
    const mapa = new Map();
    if (urls.length) {
      const { data, error } = await client.from('exercicios_biblioteca').select('id,video_url').eq('clinica_id', clinicaId).in('video_url', urls);
      if (error) throw error;
      (data || []).forEach((r) => mapa.set(r.video_url, r.id));
      const faltam = exs.filter((e) => e.catalogo && !mapa.has(e.video_url))
        .filter((e, i, arr) => arr.findIndex((x) => x.video_url === e.video_url) === i)
        .map((e) => ({ clinica_id: clinicaId, nome: e.nome.slice(0, 160), regiao: e.regiao, categoria: e.categoria, descricao: '', video_url: e.video_url }));
      if (faltam.length) {
        const { data: novos, error: e2 } = await client.from('exercicios_biblioteca').insert(faltam).select('id,video_url');
        if (e2) throw e2;
        (novos || []).forEach((r) => mapa.set(r.video_url, r.id));
      }
    }
    return exs.map((e) => (e.catalogo ? mapa.get(e.video_url) : e.id));
  }
  async function iniciar() {
    if (demo) { $('pr_demo').hidden = false; }
    else {
      if (!window.supabase) { $('pr_login').hidden = false; return; }
      client = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
      const { data: s } = await client.auth.getSession();
      if (!s || !s.session) { $('pr_login').hidden = false; return; }
      const { data: c } = await client.rpc('kinesys_exercicios_clinica');
      if (!c) { $('pr_login').hidden = false; return; }
      clinicaId = c;
    }
    $('pr_app').hidden = false;
    await carregarBiblioteca(); renderRegioes(); renderBib(true); renderSel(); renderDias();
    $('pr_busca').oninput = () => renderBib(false);
    $('pr_novo').onclick = abrirCadastro;
    $('pr_salvar').onclick = salvar;
    const inp = $('pr_paciente_busca');
    inp.oninput = () => {
      const exato = pacientesCache.find((p) => p.nome === inp.value);
      if (exato) { escolherPaciente(exato); return; }
      clearTimeout(buscaTimer); if (inp.value.trim().length >= 2) buscaTimer = setTimeout(() => buscarPacientes(inp.value.trim()), 250);
    };
    if (demo) { inp.value = DEMO_PAC[0].nome; escolherPaciente(DEMO_PAC[0]); }
    const pid = params.get('paciente');
    if (pid && !demo) {
      const { data } = await client.from('pacientes').select('id,nome').eq('id', pid).maybeSingle();
      if (data) { inp.value = data.nome; escolherPaciente(data); }
    }
  }
  iniciar();
})();
