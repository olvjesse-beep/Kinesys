/* KineSys · aba Exercícios (Atendimento). Carregada sob demanda pelo screen_loader.
 * Usa o login, o cliente Supabase (_supabase), o seletor de paciente e os avisos do próprio KineSys.
 * Somente a equipe vê esta aba; o paciente só recebe o link exercicios/?t=TOKEN. */
(function () {
  'use strict';
  if (window.KineSysExercicios) return;

  const R2_BASE = 'https://pub-efd8f301781e4f25885aef0bf513da87.r2.dev/';
  const CATALOGO = 'exercicios/catalogo.json?v=20261208-ex-r10';
  const MODELOS = 'exercicios/modelos.json?v=20261209-categorias-r1';
  const CATEGORIAS_MODELO = ['Pós-operatório', 'Artropatia', 'Tendinite', 'Lombalgia', 'Cervicalgia', 'Dorsalgia', 'Hérnia de disco', 'DORT', 'Geral'];
  let categoriaModelo = '', buscaModelo = '';
  const NIVEIS = ['', 'Fácil', 'Médio', 'Difícil'];
  const NOMES_DIA = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
  const POR_PAGINA = 36;
  let programas = [], rascunhos = new Map();
  let programaNotificado = null;
  const enviando = new Set();
  const marcados = new Set();
  const rascunhosEditor = new Map();
  let contextoEditor = '', salvandoPrograma = false;
  let edicao = null, revContagem = 0; // programa já salvo aberto no editor; contagem de ativos do paciente
  const $ = (id) => document.getElementById(id);
  const sb = () => (typeof _supabase !== 'undefined' ? _supabase : null); // cliente do próprio KineSys
  const semAcento = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const ordemPt = (a, b) => a.localeCompare(b, 'pt-BR');
  const avisar = (m, t, ms) => (window.mostrarToastKineSys ? window.mostrarToastKineSys(m, t || 'info', ms) : null);
  /* Confirmação em <dialog> modal: abre NA FRENTE da janela de Acompanhamento (o aviso padrão do KineSys fica atrás dela) */
  function confirmar(texto, o = {}) {
    return new Promise((resolver) => {
      const d = el("dialog", "exe-dlg exe-confirma"); d.setAttribute("aria-labelledby", "exe_confirma_t");
      const t = el("h2", "", o.titulo || "Confirmar ação"); t.id = "exe_confirma_t";
      const acoes = el("div", "exe-dlg-acoes");
      const nao = el("button", "btn-secondary", o.cancelar || "Cancelar"); nao.type = "button";
      const sim = el("button", o.destrutivo ? "btn-danger" : "btn-primary", o.confirmar || "Confirmar"); sim.type = "button";
      acoes.append(nao, sim); d.append(t, el("p", "exe-confirma-texto", texto), acoes);
      let valor = false;
      nao.onclick = () => d.close(); sim.onclick = () => { valor = true; d.close(); };
      d.addEventListener("close", () => { d.remove(); resolver(valor); });
      ($("tela_exercicios") || document.body).appendChild(d);
      d.showModal(); nao.focus();
    });
  }
  const ic = (n, t) => (window.KsIcone ? window.KsIcone(n, t) : document.createElement('span'));

  let clinicaId = null, biblioteca = [], selecao = [], paciente = null, iniciado = false;
  let objetivo = '', regiao = '', especialidade = '', nivel = 0, modelos = null, baseCatalogo = '', pagina = 1, diasSel = [1, 2, 3, 4, 5], novoId = null, revisaoPac = 0;

  function el(tag, cls, txt) { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
  function urlSegura(u) { try { const x = new URL(u); return x.protocol === 'https:' ? x.href : null; } catch (e) { return null; } }
  function urlPaciente(token) { return new URL('exercicios/?t=' + token, document.baseURI).href; }
  function miniatura(url) { return url && url.startsWith(R2_BASE) ? R2_BASE + 'miniaturas/' + url.slice(R2_BASE.length).replace(/\.mp4$/i, '.jpg') : null; }
  function isoDia(d) { return new Date(d.getTime() - 3 * 3600e3).toISOString().slice(0, 10); }
  function dataCurta(iso) { const [y, m, d] = String(iso).split('-'); return `${d}/${m}/${y}`; }
  function horaMsg(iso) { return new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }); }
  function segundosSerie(rep) {
    const t = String(rep || '').toLowerCase();
    const mi = t.match(/(\d+)\s*min/); if (mi) return +mi[1] * 60;
    const sg = t.match(/(\d+)\s*(s|seg)/); if (sg) return +sg[1];
    const n = t.match(/(\d+)/); if (n) return +n[1] * (/cada|lado/.test(t) ? 8 : 4);
    return 45;
  }
  function minutos(itens) {
    let s = 0; itens.forEach((i) => { const sr = i.series || 1; s += sr * segundosSerie(i.repeticoes) + (sr - 1) * (i.descanso_seg ?? 30) + 25; });
    return Math.max(5, Math.ceil(s / 60 / 5) * 5);
  }

  /* ---------------- Paciente: o seletor é o mesmo do KineSys (ks-patient-picker sobre o select) ---------------- */
  async function preencherPacientes() {
    const select = $('exe_paciente_select'); if (!select || typeof obterPacientesBasicos !== 'function') return;
    let lista = [];
    try { lista = await obterPacientesBasicos(); } catch (e) { lista = []; }
    const atual = select.value;
    const frag = document.createDocumentFragment();
    const vazio = el('option', '', '-- Selecione um paciente --'); vazio.value = ''; frag.appendChild(vazio);
    pacientesPorId = new Map(lista.filter((p) => p && p.id).map((p) => [String(p.id), p]));
    lista.filter((p) => p && p.id && p.nome).sort((a, b) => ordemPt(a.nome, b.nome)).forEach((p) => { const o = el('option', '', p.nome); o.value = String(p.id); frag.appendChild(o); });
    select.replaceChildren(frag);
    let alvo = atual;
    if (!alvo) { try { alvo = localStorage.getItem('kinesys_paciente_contexto') || ''; } catch (e) { alvo = ''; } }
    if (alvo && [...select.options].some((o) => o.value === alvo)) { select.value = alvo; if (!paciente || String(paciente.id) !== alvo) aoTrocarPaciente(); }
  }
  function aoTrocarPaciente() {
    const select = $('exe_paciente_select');
    const op = select.selectedOptions[0];
    const identidade = identidadeEditor();
    const id = op && op.value ? String(op.value) : '';
    const chave = identidade && id ? identidade + ':' + id : '';
    const trocou = String(paciente?.id || '') !== id || contextoEditor !== chave;
    if (trocou) {
      if (contextoEditor && identidade && contextoEditor.startsWith(identidade + ':')) rascunhosEditor.set(contextoEditor, fotoEditor());
      paciente = id ? { id, nome: op.textContent.trim() } : null;
      contextoEditor = chave;
      $('exe_link').hidden = true;
      revisaoPac++;
      rascunhos.clear();
      recuperarEditor(chave);
      renderBib(false);
      atualizarContagem();
    }
    atualizarAcompanhamento();
  }

  /* ---------------- Sugestões de paciente no padrão da página Pacientes ---------------- */
  let pacientesPorId = new Map();
  const motion = (e, q, o) => { if (e && e.animate && !matchMedia('(prefers-reduced-motion: reduce)').matches) try { e.animate(q, Object.assign({ easing: 'cubic-bezier(.22,.61,.36,1)', fill: 'backwards' }, o)); } catch (x) {} };
  function metaPaciente(p) {
    const idade = typeof window.idadeNumericaPaciente === 'function' ? window.idadeNumericaPaciente(p) : p.idade;
    return [idade ? String(idade).replace(/\s*anos?/i, '') + ' anos' : '', p.profissao || ''].filter(Boolean).join(' · ') || 'Cadastro administrativo';
  }
  function nomeMarcado(nome, busca) {
    const forte = el('strong'); const q = semAcento(busca).trim();
    let norm = ''; const pos = [];
    for (let k = 0; k < nome.length; k++) { const n = semAcento(nome[k]); for (let j = 0; j < n.length; j++) pos.push(k); norm += n; }
    const ini = q ? norm.indexOf(q) : -1;
    if (ini < 0) { forte.textContent = nome; return forte; }
    const a = pos[ini], b = pos[ini + q.length - 1] + 1;
    const m = el('mark', 'ks-motion-busca-marca', nome.slice(a, b));
    forte.append(nome.slice(0, a), m, nome.slice(b));
    motion(m, [{ backgroundSize: '0% 100%' }, { backgroundSize: '100% 100%' }], { duration: 320, delay: 80 });
    return forte;
  }
  function enriquecerSugestoes() {
    const lista = $('exe_paciente_select_sugestoes'); if (!lista || lista.dataset.exeRico) return;
    lista.dataset.exeRico = '1'; lista.classList.add('exe-sugestoes');
    const aplicar = () => {
      const busca = ($('exe_paciente_select_busca') || {}).value || '';
      [...lista.querySelectorAll('button[role="option"]:not(.exe-sug)')].forEach((b, i) => {
        const p = pacientesPorId.get(b.dataset.value) || [...pacientesPorId.values()].find((x) => x.nome === b.textContent.trim()) || { nome: b.textContent };
        const nome = p.nome || b.textContent;
        b.classList.add('exe-sug'); b.textContent = '';
        const ini = el('span', 'ks-patient-initial', nome.trim().charAt(0).toUpperCase());
        const copy = el('span', 'ks-patient-card-copy'); copy.append(nomeMarcado(nome, busca), el('small', '', metaPaciente(p)));
        b.append(ini, copy);
        const d = Math.min(i * 40, 280);
        motion(ini, [{ opacity: 0, transform: 'scale(.6)' }, { opacity: 1, transform: 'none' }], { duration: 420, delay: d, easing: 'cubic-bezier(.34,1.4,.64,1)' });
        motion(copy, [{ opacity: 0, transform: 'translateX(-6px)' }, { opacity: 1, transform: 'none' }], { duration: 440, delay: d + 70 });
      });
    };
    new MutationObserver(aplicar).observe(lista, { childList: true });
    aplicar();
  }

  /* ---------------- Painel de acompanhamento da clínica (todas as conversas e adesões) ---------------- */
  async function carregarPainel() {
    const box = $('exe_painel_lista'); if (!box) return;
    const rev = ++revisaoPac;
    const desde = isoDia(new Date(Date.now() - 6 * 864e5));
    const r = await sb().from('exercicios_programas')
      .select('id,titulo,paciente_id,dias_semana,vezes_dia,criado_em,valido_ate,pacientes(nome),'
        + 'exercicios_mensagens(id,criado_em),exercicios_retornos(id,criado_em),exercicios_programa_itens(exercicios_execucoes(dia,sessao))')
      .eq('ativo', true)
      .eq('exercicios_mensagens.autor', 'paciente').eq('exercicios_mensagens.lido', false)
      .eq('exercicios_retornos.lido', false)
      .gte('exercicios_programa_itens.exercicios_execucoes.dia', desde)
      .order('criado_em', { ascending: false }).limit(60);
    if (rev !== revisaoPac || !$('exe_acomp_dialog').open) return;
    box.textContent = '';
    if (r.error) { box.appendChild(el('p', 'exe-vazio', 'Não foi possível carregar o acompanhamento agora.')); return; }
    const hoje = isoDia(new Date());
    const linhas = (r.data || []).filter((g) => !g.valido_ate || g.valido_ate >= hoje).map((g) => {
      const novas = (g.exercicios_mensagens || []).length + (g.exercicios_retornos || []).length;
      const execs = (g.exercicios_programa_itens || []).flatMap((i) => i.exercicios_execucoes || []);
      const dias = g.dias_semana || [0, 1, 2, 3, 4, 5, 6], vez = g.vezes_dia || 1;
      let prev = 0, feitas = 0, ultima = '';
      for (let k = 6; k >= 0; k--) {
        const iso = isoDia(new Date(Date.now() - k * 864e5)), dow = new Date(iso + 'T12:00:00Z').getUTCDay();
        const ses = new Set(execs.filter((e) => e.dia === iso).map((e) => e.sessao)).size;
        if (ses) ultima = iso;
        if (dias.includes(dow) && iso >= String(g.criado_em).slice(0, 10)) { prev += vez; feitas += Math.min(ses, vez); }
      }
      return { g, novas, prev, feitas, ultima };
    });
    /* Uma linha por paciente, com quantos programas ativos ele tem */
    const grupos = new Map();
    for (const l of linhas) {
      const k = String(l.g.paciente_id);
      const x = grupos.get(k) || { g: l.g, progs: [], novas: 0, prev: 0, feitas: 0, ultima: '' };
      x.progs.push(l.g); x.novas += l.novas; x.prev += l.prev; x.feitas += l.feitas;
      if (l.ultima > x.ultima) x.ultima = l.ultima;
      grupos.set(k, x);
    }
    const porPaciente = [...grupos.values()].map((x) => ({ ...x, ades: x.prev ? Math.round(x.feitas / x.prev * 100) : null }))
      .sort((a, b) => (b.novas - a.novas) || String(b.ultima).localeCompare(String(a.ultima)));
    const comNovas = porPaciente.filter((l) => l.novas).length;
    $('exe_painel_sub').textContent = linhas.length ? `${porPaciente.length} ${porPaciente.length === 1 ? 'paciente' : 'pacientes'} · ${linhas.length} ${linhas.length === 1 ? 'programa ativo' : 'programas ativos'}${comNovas ? ` · ${comNovas} com mensagem nova` : ''}` : '';
    if (!linhas.length) { box.appendChild(el('p', 'exe-vazio', 'Nenhum programa ativo ainda. Escolha um paciente e monte o primeiro.')); return; }
    porPaciente.forEach((l, i) => {
      const nome = (l.g.pacientes && l.g.pacientes.nome) || 'Paciente';
      const qtd = l.progs.length;
      const b = el('button', 'exe-linha' + (l.novas ? ' tem-novas' : '')); b.type = 'button';
      const ini = el('span', 'ks-patient-initial', nome.trim().charAt(0).toUpperCase());
      const copy = el('span', 'ks-patient-card-copy');
      copy.append(el('strong', '', nome), el('small', '', `${qtd === 1 ? (l.g.titulo || 'Seus exercícios') : qtd + ' programas ativos'} · ${l.ultima ? 'último treino ' + dataCurta(l.ultima).slice(0, 5) : 'sem treino nos últimos 7 dias'}`));
      const lado = el('span', 'exe-linha-lado');
      const chip = el('span', 'exe-qtd-ativos', qtd === 1 ? '1 ativo' : qtd + ' ativos'); chip.title = 'Programas ativos deste paciente'; lado.appendChild(chip);
      if (l.ades != null) { const a = el('span', 'exe-ades' + (l.ades < 50 ? ' baixa' : ''), l.ades + '%'); a.title = 'Adesão nos últimos 7 dias'; lado.appendChild(a); }
      if (l.novas) lado.appendChild(el('span', 'exe-novas', l.novas === 1 ? '1 nova' : `${l.novas} novas`));
      b.append(ini, copy, lado);
      b.onclick = () => abrirPaciente(String(l.g.paciente_id));
      motion(b, [{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: 360, delay: Math.min(i * 40, 280) });
      box.appendChild(b);
    });
  }
  function abrirPaciente(id) {
    const s = $('exe_paciente_select');
    if (![...s.options].some((o) => o.value === id)) return avisar('Paciente não encontrado na sua lista.', 'aviso');
    s.value = id; s.dispatchEvent(new Event('change', { bubbles: true }));
    if (window.definirPacienteContexto) window.definirPacienteContexto(id);

  }

  /* ---------------- Biblioteca e filtros combinados (objetivo + região) ---------------- */
  async function carregarBiblioteca() {
    let catalogo = [];
    try {
      const j = await (await fetch(CATALOGO, { cache: 'force-cache' })).json();
      baseCatalogo = j.base;
      catalogo = j.itens.map((x) => ({ id: 'cat:' + x.v, nome: x.n, regiao: x.g, categoria: x.o, video_url: j.base + x.v, thumb: j.base + j.mini + x.v.replace(/\.mp4$/i, '.jpg'), nivel: x.d || 0, catalogo: true }));
    } catch (e) { catalogo = []; }
    let proprios = [];
    const { data } = await sb().from('exercicios_biblioteca').select('id,nome,regiao,categoria,descricao,video_url').eq('ativo', true).limit(2000);
    const doCatalogo = new Set(catalogo.map((b) => b.video_url));
    proprios = (data || []).filter((b) => !doCatalogo.has(b.video_url)).map((b) => ({ ...b, thumb: miniatura(b.video_url) }));
    biblioteca = catalogo.concat(proprios).sort((a, b) => ordemPt(a.nome, b.nome));
  }
  // Agrupamentos de navegação do catálogo, sem inferir indicação clínica.
  function especialidadesDoExercicio(b) {
    if (!b.catalogo) return ['Sem classificação'];
    if (b.categoria === 'Reabilitação vestibular' || b.regiao === 'Vestibular e equilíbrio') return ['Vestibular'];
    if (b.categoria === 'Condicionamento' || b.categoria === 'Pliometria e agilidade') return ['Esportiva'];
    if (b.categoria === 'Coordenação e motricidade') return ['Neurológica'];
    return ['Ortopédica e musculoesquelética'];
  }
  function passa(b, q) {
    return (!objetivo || b.categoria === objetivo) && (!regiao || b.regiao === regiao)
      && (!especialidade || especialidadesDoExercicio(b).includes(especialidade))
      && (!nivel || b.nivel === nivel) && (!q || semAcento(b.nome).includes(q));
  }
  function opcoesFiltro(id, vazio, valores, selecionado) {
    const select = $(id);
    const opcoes = [[vazio, ''], ...valores].map(([rotulo, valor]) => {
      const o = el('option', '', rotulo); o.value = valor; return o;
    });
    select.replaceChildren(...opcoes);
    select.value = selecionado || '';
  }
  function renderFiltros() {
    const listar = (valores) => Array.from(new Set(valores)).filter(Boolean).sort(ordemPt).map((x) => [x,x]);
    opcoesFiltro('exe_regioes', 'Todas', listar(biblioteca.map((b) => b.regiao)), regiao);
    opcoesFiltro('exe_especialidades', 'Todas', listar(biblioteca.flatMap(especialidadesDoExercicio)), especialidade);
    opcoesFiltro('exe_objetivos', 'Todos', listar(biblioteca.map((b) => b.categoria)), objetivo);
    opcoesFiltro('exe_niveis', 'Todos os níveis', [1,2,3].map((n) => [NIVEIS[n],n]), nivel);
    $('exe_limpar_filtros').hidden = !(objetivo || regiao || especialidade || nivel || $('exe_busca').value.trim());
  }
  function aplicar() { pagina = 1; renderFiltros(); renderBib(true); }
  function escolhido(b) { return selecao.some((s) => s.exercicio.id === b.id); }
  function renderBib(animar) {
    const q = semAcento($('exe_busca').value.trim());
    const lista = biblioteca.filter((b) => passa(b, q));
    previaAtiva?.();
    const box = $('exe_bib'); box.textContent = ''; box.classList.toggle('exe-quieto', !animar);
    $('exe_total').textContent = lista.length + (lista.length === 1 ? ' resultado' : ' resultados');
    if (!lista.length) { box.appendChild(el('p', 'exe-vazio', biblioteca.length ? 'Nenhum exercício com esses filtros.' : 'Carregando biblioteca…')); $('exe_mais').hidden = true; return; }
    lista.slice(0, pagina * POR_PAGINA).forEach((b, k) => box.appendChild(cartaoExercicio(b, k)));
    $('exe_mais').hidden = lista.length <= pagina * POR_PAGINA;
  }
  let previaAtiva = null;
  function criarPreviaExercicio(b, classe, origemHover) {
    const mid = el('span', classe);
    const thumb = urlSegura(b.thumb || miniatura(b.video_url));
    if (thumb) {
      const img = el('img');
      img.src = thumb; img.alt = ''; img.loading = 'lazy'; img.decoding = 'async';
      img.addEventListener('error', () => { img.remove(); mid.prepend(ic('video', 20)); }, { once: true });
      mid.appendChild(img);
    } else mid.appendChild(ic('video', 20));
    const src = urlSegura(b.video_url);
    if (!src) return mid;
    const pv = el('button', 'exe-ex-play');
    pv.type = 'button';
    const rotular = (tocando) => {
      pv.setAttribute('aria-label', (tocando ? 'Pausar vídeo de ' : 'Reproduzir vídeo de ') + b.nome);
      pv.title = tocando ? 'Pausar vídeo' : 'Ver vídeo';
      pv.replaceChildren(ic(tocando ? 'pausa' : 'play', 14));
    };
    let video = null, espera = null, revisao = 0;
    const parar = () => {
      clearTimeout(espera);
      revisao++;
      if (video) {
        video.pause();
        video.removeAttribute('src');
        video.load();
        video.remove();
        video = null;
      }
      mid.classList.remove('tocando');
      rotular(false);
      if (previaAtiva === parar) previaAtiva = null;
    };
    const tocar = async (manual) => {
      if (!mid.isConnected) return;
      if (previaAtiva && previaAtiva !== parar) previaAtiva();
      previaAtiva = parar;
      if (!video || video.error) {
        video?.remove();
        video = el('video');
        video.muted = true; video.defaultMuted = true; video.loop = true;
        video.playsInline = true; video.preload = 'metadata'; video.src = src;
        mid.appendChild(video);
      }
      const chamada = ++revisao;
      try {
        await video.play();
        if (revisao !== chamada || !mid.isConnected) return;
        mid.classList.add('tocando');
        rotular(true);
      } catch (_) {
        if (revisao !== chamada) return;
        parar();
        if (manual) avisar('Não foi possível reproduzir a prévia. Toque em Ver vídeo para tentar novamente.', 'aviso');
      }
    };
    const hover = origemHover || mid;
    hover.addEventListener('pointerenter', (e) => {
      if (e.pointerType !== 'mouse') return;
      espera = setTimeout(() => tocar(false), 100);
    });
    hover.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') parar(); });
    pv.addEventListener('click', (e) => {
      e.preventDefault(); e.stopPropagation();
      clearTimeout(espera);
      if (mid.classList.contains('tocando')) parar();
      else tocar(true);
    });
    rotular(false);
    mid.appendChild(pv);
    return mid;
  }
  function cartaoExercicio(b, k) {
    const card = el('article', 'exe-ex'); card.style.animationDelay = Math.min(k, 12) * 0.03 + 's';
    const c = el('button', 'exe-ex-selecionar'); c.type = 'button';
    const marcar = () => { const ja = escolhido(b); card.classList.toggle('escolhido', ja); c.setAttribute('aria-label', (ja ? 'Já está no programa: ' : 'Adicionar ') + b.nome); c.textContent = 'Adicionar'; };
    const mid = criarPreviaExercicio(b, 'exe-ex-mid', card);
    const ok = el('span', 'exe-ex-ok'); ok.appendChild(ic('check', 16)); mid.appendChild(ok);
    const corpo = el('span', 'exe-ex-corpo');
    corpo.append(el('b', '', b.nome));
    corpo.title = `${b.regiao} · ${b.categoria}${b.nivel ? ' · ' + NIVEIS[b.nivel] : ''}`;
    c.classList.add('btn-secondary');
    card.append(mid, corpo, c);
    c.onclick = () => {
      if (!paciente) {
        avisar('Escolha o paciente antes de montar o programa.', 'aviso', 3500);
        const inp = $('exe_paciente_select_busca'); if (inp) { inp.focus(); inp.closest('.card')?.classList.add('exe-chamar'); setTimeout(() => inp.closest('.card')?.classList.remove('exe-chamar'), 900); }
        return;
      }
      if (escolhido(b)) {   // já está no programa: mostra a linha em vez de duplicar
        const li = document.querySelector('#exe_sel [data-exe-item="' + CSS.escape(String(b.id)) + '"]');
        if (li) { li.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); li.classList.remove('exe-lembrar'); void li.offsetWidth; li.classList.add('exe-lembrar'); }
        avisar(b.nome + ' já está no programa.', 'info', 2500); return;
      }
      selecao.push({ exercicio: b, series: 3, repeticoes: '10', carga: '', descanso_seg: 30, observacao: '' }); novoId = b.id; voar(card, b.nome);
      marcar(); renderSel();
    };
    marcar();
    return card;
  }
  function seloNivel(d) {
    const s = el('span', 'exe-nivel n' + d); s.title = 'Nível estimado: ' + NIVEIS[d].toLowerCase();
    for (let k = 1; k <= 3; k++) s.appendChild(el('i', k <= d ? 'on' : ''));
    s.appendChild(document.createTextNode(NIVEIS[d])); return s;
  }
  function voar(origem, texto) {
    const alvo = $('exe_qtd'); if (!origem || !alvo || matchMedia('(prefers-reduced-motion: reduce)').matches) { pulsar(); return; }
    const a = origem.getBoundingClientRect(), b = alvo.getBoundingClientRect();
    const f = el('div', 'exe-voa', texto.length > 24 ? texto.slice(0, 23) + '…' : texto);
    f.style.left = a.left + 12 + 'px'; f.style.top = a.top + 12 + 'px'; document.body.appendChild(f);
    requestAnimationFrame(() => { f.style.transform = `translate(${b.left - a.left - 12}px, ${b.top - a.top - 12}px) scale(.45)`; f.style.opacity = '0'; });
    setTimeout(() => { f.remove(); pulsar(); }, 560);
  }
  function pulsar() { const q = $('exe_qtd'); q.classList.remove('pulsa'); void q.offsetWidth; q.classList.add('pulsa'); }

  /* ---------------- Programa em montagem ---------------- */
  /* Opções dos campos (modelo de 09/12/2026): o valor salvo continua sendo texto/número livre. */
  const OPC_SERIES = [1, 2, 3, 4, 5, 6];
  const OPC_REPS = ['5', '8', '10', '12', '15', '20', '10 por lado', '15 por lado', '20 s', '30 s', '45 s', '1 min'];
  const OPC_CARGA = ['Sem carga', 'Elástico leve', 'Elástico médio', 'Elástico forte', 'Halter 1 kg', 'Halter 2 kg', 'Halter 3 kg', 'Caneleira 1 kg', 'Caneleira 2 kg', 'Peso corporal'];
  const OPC_DESCANSO = [0, 10, 15, 20, 30, 45, 60, 90, 120, 180];
  const OPC_LADO = [['Bilateral', 'Bilateral (direita e esquerda)'], ['Direito', 'Direito'], ['Esquerdo', 'Esquerdo'], ['Alternado', 'Alternado'], ['', 'Não se aplica']];
  const OPC_SUST = [0, 1, 2, 3, 5, 10, 15, 20, 30, 45, 60];
  const OPC_RITMO = ['Controlado (2–1–2)', 'Lento (3–1–3)', 'Moderado (1–0–1)', 'Excêntrico lento (1–0–4)', 'Rápido e controlado', ''];
  const rotDescanso = (v) => (v ? (v >= 60 && v % 60 === 0 ? v / 60 + ' min' : v + ' s') : 'Sem descanso');
  function chevron(dir) {
    const ns = 'http://www.w3.org/2000/svg', s = document.createElementNS(ns, 'svg'), p = document.createElementNS(ns, 'path');
    s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('width', '16'); s.setAttribute('height', '16'); s.setAttribute('aria-hidden', 'true'); s.classList.add('exe-chev');
    p.setAttribute('d', { baixo: 'M6 9l6 6 6-6', cima: 'M6 15l6-6 6 6', dir: 'M9 6l6 6-6 6' }[dir || 'baixo']);
    p.setAttribute('fill', 'none'); p.setAttribute('stroke', 'currentColor'); p.setAttribute('stroke-width', '2.2'); p.setAttribute('stroke-linecap', 'round'); p.setAttribute('stroke-linejoin', 'round');
    s.appendChild(p); return s;
  }
  function pontos() { const s = el('span', 'exe-pontos'); s.setAttribute('aria-hidden', 'true'); s.append(el('i'), el('i'), el('i')); return s; }
  function opcoes(sel, lista, atual, vazio) {
    sel.textContent = '';
    if (vazio != null) { const o = el('option', '', vazio); o.value = ''; sel.appendChild(o); }
    let tem = false;
    for (const x of lista) {
      const [v, r] = Array.isArray(x) ? x : [x, x];
      if (vazio != null && v === '') continue;
      const o = el('option', '', String(r)); o.value = String(v); sel.appendChild(o); if (String(v) === String(atual ?? '')) tem = true;
    }
    if (!tem && atual != null && atual !== '') { const o = el('option', '', String(atual)); o.value = String(atual); sel.insertBefore(o, sel.options[vazio != null ? 1 : 0] || null); }
    sel.value = String(atual ?? '');
  }
  /* número com setas (séries; repetições quando são só número) */
  function campoSetas(item, chave, rotulo, min, max, aoMudar) {
    const caixa = el('span', 'exe-num');
    const i = el('input'); i.inputMode = 'numeric'; i.value = item[chave] ?? ''; i.setAttribute('aria-label', rotulo + ' de ' + item.exercicio.nome);
    const valor = () => (/^\d+$/.test(String(i.value).trim()) ? Number(i.value) : null);
    const gravar = () => { const v = String(i.value).trim(); item[chave] = chave === 'series' ? (valor() ?? (v === '' ? null : item[chave])) : v; estimar(); aoMudar?.(); };
    i.oninput = gravar;
    const setas = el('span', 'exe-num-setas');
    [['cima', 1], ['baixo', -1]].forEach(([d, k]) => {
      const b = el('button'); b.type = 'button'; b.tabIndex = -1; b.setAttribute('aria-label', (k > 0 ? 'Aumentar ' : 'Diminuir ') + rotulo.toLowerCase());
      b.appendChild(chevron(d));
      b.onclick = () => { const v = valor() ?? (k > 0 ? min - 1 : min + 1); i.value = String(Math.min(max, Math.max(min, v + k))); gravar(); };
      setas.appendChild(b);
    });
    caixa.append(i, setas); return caixa;
  }
  /* texto editável com lista de sugestões (reps por lado/tempo, carga) */
  let comboAberto = null;
  document.addEventListener('pointerdown', (e) => { if (comboAberto && !comboAberto.contains(e.target)) { comboAberto.classList.remove('aberto'); comboAberto = null; } });
  function campoCombo(item, chave, rotulo, lista, placeholder) {
    const caixa = el('span', 'exe-combo');
    const i = el('input'); i.maxLength = 40; i.placeholder = placeholder || ''; i.value = item[chave] ?? '';
    i.setAttribute('aria-label', rotulo + ' de ' + item.exercicio.nome);
    i.oninput = () => { item[chave] = i.value; estimar(); };
    const b = el('button'); b.type = 'button'; b.setAttribute('aria-label', 'Opções de ' + rotulo.toLowerCase()); b.setAttribute('aria-haspopup', 'listbox'); b.appendChild(chevron('baixo'));
    const menu = el('div', 'exe-combo-menu'); menu.setAttribute('role', 'listbox');
    lista.forEach((op) => {
      const o = el('button', '', op); o.type = 'button'; o.setAttribute('role', 'option');
      o.onclick = () => { i.value = op === 'Sem carga' ? '' : op; item[chave] = i.value; caixa.classList.remove('aberto'); comboAberto = null; estimar(); };
      menu.appendChild(o);
    });
    b.onclick = () => { const abrir = !caixa.classList.contains('aberto'); comboAberto?.classList.remove('aberto'); caixa.classList.toggle('aberto', abrir); comboAberto = abrir ? caixa : null; };
    caixa.append(i, b, menu); return caixa;
  }
  /* repetições: setas quando é número puro; lista quando é "por lado" ou tempo */
  function campoReps(item) {
    const box = el('span', 'exe-reps');
    const montar = () => {
      const numero = /^\d*$/.test(String(item.repeticoes ?? '').trim());
      box.replaceChildren(numero ? campoSetas(item, 'repeticoes', 'Repetições', 1, 200, () => { if (!/^\d*$/.test(String(item.repeticoes).trim())) montar(); })
        : campoCombo(item, 'repeticoes', 'Repetições ou tempo', OPC_REPS, '10 ou 30 s'));
      const inp = box.querySelector('input');
      inp.addEventListener('change', () => { const agora = /^\d*$/.test(String(item.repeticoes ?? '').trim()); if (agora !== numero) { montar(); box.querySelector('input').focus(); } });
      if (numero) { const extra = el('button', 'exe-reps-mais'); extra.type = 'button'; extra.textContent = '…'; extra.title = 'Por lado ou por tempo'; extra.setAttribute('aria-label', 'Repetições por lado ou por tempo');
        extra.onclick = () => { item.repeticoes = (item.repeticoes || '10') + ' por lado'; montar(); box.querySelector('.exe-combo > button')?.click(); }; box.querySelector('.exe-num').appendChild(extra); }
    };
    montar(); return box;
  }
  function campoSelect(item, chave, rotulo, lista, numerico) {
    const s = el('select', 'exe-sel'); s.setAttribute('aria-label', rotulo + ' de ' + item.exercicio.nome);
    opcoes(s, lista, item[chave] ?? (numerico ? '' : ''), null);
    s.onchange = () => { item[chave] = numerico ? (s.value === '' ? null : Number(s.value)) : s.value; estimar(); };
    return s;
  }
  function campo(item, chave, rotulo, placeholder) {
    const label = el('label', 'exe-editor-campo');
    label.appendChild(el('span', 'exe-campo-rotulo', rotulo));
    const i = el(chave === 'observacao' ? 'textarea' : 'input');
    i.placeholder = placeholder; i.value = item[chave] ?? '';
    i.setAttribute('aria-label', rotulo + ' de ' + item.exercicio.nome);
    const numerico = chave === 'series' || chave === 'descanso_seg' || chave === 'sustentacao';
    if (numerico) {
      i.type = 'number'; i.inputMode = 'numeric'; i.step = 1;
      i.min = chave === 'descanso_seg' ? 0 : 1; i.max = chave === 'series' ? 20 : 600;
    } else i.maxLength = chave === 'observacao' ? 350 : 40;
    i.oninput = () => {
      item[chave] = numerico ? (i.value === '' ? null : i.valueAsNumber) : i.value;
      estimar();
    };
    label.appendChild(i); return label;
  }
  function textoItem(it) {
    return [it.series ? it.series + ' ×' : '', it.repeticoes, it.descanso_seg != null ? '· ' + it.descanso_seg + ' s' : ''].filter(Boolean).join(' ');
  }
  function observacaoDoItem(it) {
    return [it.lado && 'Lado: ' + it.lado, it.sustentacao && 'Sustentação: ' + it.sustentacao + ' s',
      it.ritmo && 'Ritmo: ' + it.ritmo, it.observacao?.trim()].filter(Boolean).join('\n');
  }
  function estimar() {
    $('exe_qtd').textContent = String(selecao.length);
    $('exe_estimativa').textContent = selecao.length ? 'Duração estimada por sessão: cerca de ' + minutos(selecao) + ' min' : '';
  }
  function atualizarSelecaoEmLote() {
    const todos = $('exe_todos');
    todos.checked = Boolean(selecao.length) && selecao.every((it) => marcados.has(it));
    todos.indeterminate = Boolean(marcados.size) && !todos.checked;
    $('exe_dosagem_aplicar').disabled = !marcados.size;
  }
  function renderSel() {
    previaAtiva?.();
    const ol = $('exe_sel'); ol.textContent = ''; estimar();
    for (const it of marcados) if (!selecao.includes(it)) marcados.delete(it);
    const tem = Boolean(selecao.length);
    $('exe_dosagem').hidden = !tem; $('exe_editor_colunas').hidden = !tem;
    atualizarSelecaoEmLote();
    if (!tem) { ol.appendChild(el('li', 'exe-vazio', paciente ? 'Adicione exercícios pela biblioteca.' : 'Escolha um paciente para montar o programa.')); return; }
    selecao.forEach((it, idx) => {
      const li = el('li', 'exe-esc' + (it.exercicio.id === novoId ? ' novo' : ''));
      li.dataset.exeItem = String(it.exercicio.id);
      const row = el('div', 'exe-editor-grid');
      const principal = el('div', 'exe-editor-item');
      const ck = el('input');
      ck.type = 'checkbox'; ck.checked = marcados.has(it);
      ck.setAttribute('aria-label','Selecionar ' + it.exercicio.nome + ' para aplicar dosagem');
      ck.onchange = () => { if (ck.checked) marcados.add(it); else marcados.delete(it); atualizarSelecaoEmLote(); };
      const detalhes = el('div', 'exe-editor-detalhes'); detalhes.id = 'exe_item_detalhes_' + idx;
      detalhes.hidden = !it.expandido; li.classList.toggle('aberto', Boolean(it.expandido));
      const nome = el('button', 'exe-editor-item-nome');
      nome.append(el('span', 'exe-editor-item-texto', it.exercicio.nome), chevron(it.expandido ? 'cima' : 'baixo'));
      nome.type = 'button'; nome.setAttribute('aria-controls',detalhes.id); nome.setAttribute('aria-expanded',String(!detalhes.hidden));
      nome.title = 'Lado, sustentação, ritmo e orientação';
      nome.onclick = () => { it.expandido = detalhes.hidden; detalhes.hidden = !it.expandido; li.classList.toggle('aberto', it.expandido); nome.setAttribute('aria-expanded',String(it.expandido)); nome.querySelector('.exe-chev').replaceWith(chevron(it.expandido ? 'cima' : 'baixo')); };
      principal.append(ck, criarPreviaExercicio(it.exercicio, 'exe-ex-mid exe-esc-thumb'), nome);
      const acoes = el('details', 'exe-editor-acoes');
      const menu = el('summary', '');
      menu.appendChild(pontos());
      menu.setAttribute('aria-label','Mais opções de ' + it.exercicio.nome); menu.title = 'Mover ou remover';
      const comandos = el('div');
      [['Subir',-1],['Descer',1],['Remover',0]].forEach(([rotulo, d]) => {
        const b = el('button','btn-secondary',rotulo); b.type='button';
        b.disabled = Boolean(d) && (idx+d<0 || idx+d>=selecao.length);
        b.onclick = () => {
          novoId = null;
          if (!d) { selecao.splice(idx,1); renderBib(false); }
          else [selecao[idx],selecao[idx+d]] = [selecao[idx+d],selecao[idx]];
          renderSel();
        };
        comandos.appendChild(b);
      });
      acoes.append(menu, comandos);
      acoes.addEventListener('toggle', () => {   // perto do rodapé fixo, o menu abre para cima
        if (!acoes.open) return;
        const lim = (document.querySelector('#tela_exercicios .exe-editor-rodape')?.getBoundingClientRect().top || innerHeight) - 8;
        acoes.classList.toggle('acima', menu.getBoundingClientRect().bottom + comandos.offsetHeight + 6 > lim);
      });
      const celula = (rot, filho) => { const c = el('label', 'exe-editor-campo'); c.append(el('span', 'exe-campo-rotulo', rot), filho); return c; };
      const carga = campoCombo(it, 'carga', 'Carga', OPC_CARGA, 'Sem carga');
      row.append(principal, celula('Séries', campoSetas(it, 'series', 'Séries', 1, 20)), celula('Reps / tempo', campoReps(it)),
        celula('Carga', carga), celula('Descanso', campoSelect(it, 'descanso_seg', 'Descanso', OPC_DESCANSO.map((v) => [v, rotDescanso(v)]), true)), acoes);
      const par = (rot, filho, cls) => { const r = el('span', 'exe-det-rot' + (cls ? ' ' + cls : ''), rot); const id = 'exe_det_' + idx + '_' + rot.length; filho.id = id; const l = el('label'); l.htmlFor = id; l.appendChild(r); return [l, filho]; };
      const orient = el('textarea'); orient.maxLength = 350; orient.rows = 2; orient.value = it.observacao ?? '';
      orient.placeholder = 'Como fazer, cuidados e o que o paciente deve sentir.'; orient.oninput = () => { it.observacao = orient.value; };
      const ladoSel = campoSelect(it, 'lado', 'Lado', OPC_LADO, false);
      const sust = campoSelect(it, 'sustentacao', 'Sustentação', OPC_SUST.map((v) => [v || '', v ? v + ' s' : 'Nenhuma']), true);
      const ritmo = campoSelect(it, 'ritmo', 'Ritmo', OPC_RITMO.map((v) => [v, v || 'Livre']), false);
      const [l1, c1] = par('Lado', ladoSel), [l2, c2] = par('Sustentação', sust, 'exe-det-rot-meio'), [l3, c3] = par('Ritmo', ritmo), [l4, c4] = par('Orientação ao paciente', orient);
      c1.classList.add('exe-det-lado'); c2.classList.add('exe-det-sust'); c3.classList.add('exe-det-ritmo'); c4.classList.add('exe-det-orient');
      l1.className = 'exe-det-l1'; l2.className = 'exe-det-l2'; l3.className = 'exe-det-l3'; l4.className = 'exe-det-l4';
      detalhes.append(l1, c1, l2, c2, l3, c3, l4, c4);
      li.append(row, detalhes); ol.appendChild(li);
    });
  }
  function opcoesLote() {
    opcoes($('exe_lote_series'), OPC_SERIES, '', 'Séries');
    opcoes($('exe_lote_reps'), OPC_REPS, '', 'Reps / tempo');
    opcoes($('exe_lote_carga'), OPC_CARGA, '', 'Carga');
    opcoes($('exe_lote_descanso'), OPC_DESCANSO.map((v) => [String(v), rotDescanso(v)]), '', 'Descanso');
  }
  function aplicarDosagem() {
    const campos = [['exe_lote_series','series'],['exe_lote_reps','repeticoes'],['exe_lote_carga','carga'],['exe_lote_descanso','descanso_seg']];
    const alteracoes = {};
    for (const [id, chave] of campos) {
      const campo = $(id);
      if (!campo.value.trim()) continue;
      alteracoes[chave] = chave === 'series' || chave === 'descanso_seg' ? Number(campo.value) : (campo.value === 'Sem carga' ? '' : campo.value.trim());
    }
    if (!Object.keys(alteracoes).length) return avisar('Preencha pelo menos um campo de dosagem.', 'aviso');
    marcados.forEach((it) => Object.assign(it, alteracoes));
    opcoesLote(); renderSel();
  }
  /* Arrastar pela alça (mouse e toque). Os botões subir/descer continuam para teclado. */
  function arrastar(e, li) {
    if (e.button > 0 || selecao.length < 2) return;
    e.preventDefault();
    const ol = $('exe_sel'), alca = e.currentTarget;
    try { alca.setPointerCapture(e.pointerId); } catch (x) {}
    li.classList.add('arrastando'); ol.classList.add('reordenando');
    let y0 = e.clientY;
    const mover = (ev) => {
      const irmaos = [...ol.children].filter((x) => x !== li && x.dataset.exeItem);
      const antes = new Map(irmaos.map((x) => [x, x.getBoundingClientRect().top]));
      const alvo = irmaos.find((x) => { const r = x.getBoundingClientRect(); return ev.clientY < r.top + r.height / 2; });
      const pos0 = li.getBoundingClientRect().top;
      if (alvo ? li.nextElementSibling !== alvo : ol.lastElementChild !== li) ol.insertBefore(li, alvo || null);
      const pos1 = li.getBoundingClientRect().top;
      y0 += pos1 - pos0;
      li.style.translate = `0 ${ev.clientY - y0}px`;
      irmaos.forEach((x) => { const d = antes.get(x) - x.getBoundingClientRect().top; if (d) motion(x, [{ transform: `translateY(${d}px)` }, { transform: 'none' }], { duration: 180 }); });
    };
    const soltar = () => {
      alca.removeEventListener('pointermove', mover); alca.removeEventListener('pointerup', soltar); alca.removeEventListener('pointercancel', soltar);
      li.style.translate = ''; li.classList.remove('arrastando'); ol.classList.remove('reordenando');
      const ordem = [...ol.children].map((x) => x.dataset.exeItem).filter(Boolean);
      selecao.sort((a, b) => ordem.indexOf(String(a.exercicio.id)) - ordem.indexOf(String(b.exercicio.id)));
      novoId = null; renderSel();
    };
    alca.addEventListener('pointermove', mover); alca.addEventListener('pointerup', soltar); alca.addEventListener('pointercancel', soltar);
  }

  /* ---------------- Modelos prontos por disfunção e nível ---------------- */
  async function abrirModelos() {
    const painel = $('exe_modelos');
    const abrir = painel.hidden; painel.hidden = !abrir;
    ['exe_modelos_btn', 'exe_modelos_topo'].forEach((id) => $(id)?.setAttribute('aria-expanded', String(abrir)));
    // o painel fica no topo do editor: leva a tela até ele (o atalho também existe no pé da biblioteca)
    const mostrar = () => { painel.scrollIntoView({ block: 'start', behavior: 'smooth' }); painel.querySelector('.exe-modelos-busca')?.focus({ preventScroll: true }); };
    if (!abrir) return;
    if (modelos) { mostrar(); return; }
    painel.textContent = ''; painel.appendChild(el('p', 'exe-vazio', 'Carregando modelos…'));
    try { modelos = (await (await fetch(MODELOS, { cache: 'force-cache' })).json()).modelos || []; }
    catch (e) { modelos = null; painel.textContent = ''; painel.appendChild(el('p', 'exe-vazio', 'Não foi possível carregar os modelos.')); return; }
    painel.textContent = '';
    painel.appendChild(el('p', 'exe-dica', 'Escolha a condição e o nível. Os exercícios entram no programa e você ajusta o que precisar antes de salvar.'));
    // Filtro por categoria clínica + busca pelo nome da condição
    const presentes = CATEGORIAS_MODELO.filter((c) => modelos.some((m) => (m.categoria || 'Geral') === c));
    const chips = el('div', 'exe-chips exe-modelos-cats'); chips.setAttribute('role', 'group'); chips.setAttribute('aria-label', 'Categoria do modelo');
    [['', 'Todos'], ...presentes.map((c) => [c, c])].forEach(([valor, rotulo]) => {
      const b = el('button', 'exe-chip', rotulo); b.type = 'button'; b.dataset.cat = valor;
      b.setAttribute('aria-pressed', String(categoriaModelo === valor));
      b.onclick = () => { categoriaModelo = valor; chips.querySelectorAll('.exe-chip').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.cat === valor))); listarModelos(); };
      chips.appendChild(b);
    });
    const busca = el('input', 'exe-modelos-busca'); busca.type = 'search'; busca.placeholder = 'Buscar condição (ex.: coxartrose, LCA, hérnia)'; busca.setAttribute('aria-label', 'Buscar modelo pela condição'); busca.value = buscaModelo;
    busca.oninput = () => { buscaModelo = busca.value; listarModelos(); };
    const lista = el('div', 'exe-modelos-lista'); lista.setAttribute('aria-live', 'polite');
    painel.append(chips, busca, lista);
    listarModelos(); mostrar();
  }
  function listarModelos() {
    const lista = $('exe_modelos')?.querySelector('.exe-modelos-lista');
    if (!lista || !modelos) return;
    const termo = semAcento(buscaModelo.trim());
    const filtrados = modelos.filter((m) => (!categoriaModelo || (m.categoria || 'Geral') === categoriaModelo)
      && (!termo || semAcento(m.grupo + ' ' + (m.categoria || '') + ' ' + (m.regiao || '')).includes(termo)));
    lista.textContent = '';
    if (!filtrados.length) { lista.appendChild(el('p', 'exe-vazio', 'Nenhum modelo para esse filtro.')); return; }
    const grupos = [...new Set(filtrados.map((m) => m.grupo))];
    grupos.forEach((gr, i) => {
      const linha = el('div', 'exe-modelo');
      linha.appendChild(el('span', 'exe-modelo-nome', gr));
      const nv = el('span', 'exe-modelo-niveis');
      filtrados.filter((m) => m.grupo === gr).sort((a, b) => a.nivel - b.nivel).forEach((m) => {
        const b = el('button', 'exe-modelo-nv n' + m.nivel, (m.categoria === 'Pós-operatório' ? 'Fase ' : 'Nível ') + m.nivel); b.type = 'button';
        b.title = `${m.titulo}: ${m.itens.length} exercícios`; b.onclick = () => aplicarModelo(m);
        nv.appendChild(b);
      });
      linha.appendChild(nv); lista.appendChild(linha);
      motion(linha, [{ opacity: 0, transform: 'translateY(4px)' }, { opacity: 1, transform: 'none' }], { duration: 300, delay: Math.min(i * 30, 280) });
    });
  }
  async function aplicarModelo(m) {
    if (!paciente) { avisar('Escolha o paciente antes de aplicar um modelo.', 'aviso', 3500); $('exe_paciente_select_busca')?.focus(); return; }
    if (!biblioteca.length) return avisar('A biblioteca ainda está carregando.', 'aviso');
    const contexto = contextoEditor, pacienteId = paciente.id;
    if (selecao.length) {
      const ok = await confirmar(`Os ${selecao.length} exercícios escolhidos serão substituídos pelos do modelo.`, { titulo: 'Aplicar ' + m.titulo + '?', confirmar: 'Substituir' });
      if (ok !== true || contexto !== contextoEditor || pacienteId !== paciente?.id) return;
    }
    const porVideo = new Map(biblioteca.filter((b) => b.catalogo).map((b) => [b.video_url, b]));
    selecao = m.itens.map((it) => { const b = porVideo.get(baseCatalogo + it.v); return b && { exercicio: b, series: it.se, repeticoes: it.re, carga: '', descanso_seg: it.de ?? null, observacao: '' }; }).filter(Boolean);
    $('exe_titulo').value = m.titulo.replace(/ · nível \d$/, '') + ' · nível ' + m.nivel;
    $('exe_orient').value = m.orientacoes || '';
    diasSel = (m.dias || [1, 2, 3, 4, 5]).slice(); $('exe_vezes').value = String(m.vezes || 1);
    renderDias(); novoId = null; renderSel(); renderBib(false);
    $('exe_modelos').hidden = true; ['exe_modelos_btn', 'exe_modelos_topo'].forEach((id) => $(id)?.setAttribute('aria-expanded', 'false'));
    [...$('exe_sel').children].forEach((x, i) => motion(x, [{ opacity: 0, transform: 'translateX(10px)' }, { opacity: 1, transform: 'none' }], { duration: 320, delay: Math.min(i * 40, 280) }));
    pulsar();
    avisar(`Modelo aplicado: ${selecao.length} exercícios. Revise e ajuste antes de salvar.`, 'sucesso', 4000);
  }

  /* ---------------- WhatsApp no padrão do CRM do KineSys (web.whatsapp.com, mesma aba nomeada) ---------------- */
  function nomeUsuario() {
    let u = null; try { u = (typeof usuarioLogado !== 'undefined' && usuarioLogado) || window.usuarioLogado; } catch (e) { u = window.usuarioLogado; }
    return String((u && u.nome) || '').trim().split(/\s+/)[0] || '';
  }
  function mensagemPrograma(p, contato, titulo, link) {
    const primeiro = String(p.nome || '').trim().split(/\s+/)[0] || '';
    const prof = nomeUsuario();
    const quem = prof ? `Aqui é ${prof}, da Fisiofix.` : 'Aqui é a equipe da Fisiofix.';
    const abertura = contato.usaResponsavel
      ? `Olá, ${String(contato.nomeDestinatario || '').trim().split(/\s+/)[0] || 'tudo bem'}! ${quem} Preparei o programa de exercícios de ${primeiro} para fazer em casa: *${titulo}*.`
      : `Olá, ${primeiro}! ${quem} Preparei seu programa de exercícios para fazer em casa: *${titulo}*.`;
    return `${abertura}\n\nÉ só abrir o link abaixo no celular. Cada exercício tem vídeo, séries e cronômetro. Ao terminar, marque como feito e conte como se sentiu: eu acompanho por aqui.\n\n${link}\n\nQualquer dúvida, é só escrever pelo próprio link.`;
  }
  function enviarWhats(pacienteId, token, titulo) {
    const p = pacientesPorId.get(String(pacienteId)) || (paciente && String(paciente.id) === String(pacienteId) ? paciente : {});
    const contato = typeof obterContatoPreferencialPaciente === 'function' ? obterContatoPreferencialPaciente(p) : { telefone: p.telefone || '', nomeDestinatario: p.nome, usaResponsavel: false };
    const dig = String(contato.telefone || '').replace(/\D/g, '');
    if (dig.length < 10) {
      avisar(contato.usaResponsavel ? 'O responsável deste paciente não tem telefone cadastrado. Copie o link e envie manualmente.' : 'Este paciente não tem telefone cadastrado. Copie o link e envie manualmente.', 'aviso', 5000);
      return;
    }
    const numero = dig.length >= 12 && dig.startsWith('55') ? dig : '55' + dig;
    const texto = mensagemPrograma(p, contato, titulo || 'Seus exercícios', urlPaciente(token));
    const a = document.createElement('a');
    a.href = 'https://web.whatsapp.com/send?phone=' + numero + '&text=' + encodeURIComponent(texto);
    a.target = 'whatsapp_unico_crm'; a.rel = 'noopener noreferrer'; a.style.display = 'none';
    document.body.appendChild(a); a.click(); a.remove();
  }

  function renderDias() {
    const box = $('exe_dias'); box.textContent = '';
    NOMES_DIA.forEach((n, d) => {
      const b = el('button', 'exe-dia', n); b.type = 'button'; b.setAttribute('aria-pressed', diasSel.includes(d) ? 'true' : 'false');
      b.onclick = () => { diasSel = diasSel.includes(d) ? diasSel.filter((x) => x !== d) : [...diasSel, d].sort(); renderDias(); };
      box.appendChild(b);
    });
    resumoConfig();
  }
  function resumoConfig() {
    const val = $('exe_validade').value;
    const dias = [1,2,3,4,5,6,0].filter((d) => diasSel.includes(d)).map((d) => NOMES_DIA[d]).join(', ');
    $('exe_config_resumo').textContent = (dias || 'Selecione os dias') + ' · ' + $('exe_vezes').value + '× por dia' + (val === 'manter' ? (edicao?.valido_ate ? ' · até ' + dataCurta(edicao.valido_ate).slice(0, 5) : ' · Sem prazo') : val ? ' · '+val+' dias' : ' · Sem prazo');
  }
  function alternarFrequencia(abrir) {
    $('exe_config').hidden = !abrir;
    $('exe_frequencia_btn').setAttribute('aria-expanded', String(abrir));
    if (abrir) $('exe_validade').focus();
  }
  function alternarBiblioteca(abrir) {
    $('exe_biblioteca').hidden = !abrir;
    $('exe_montagem').classList.toggle('exe-bib-recolhida', !abrir);
    $('exe_bib_mostrar').hidden = abrir;
    if (abrir) $('exe_busca').focus();
    else { previaAtiva?.(); $('exe_bib_mostrar').focus(); }
  }
  function identidadeEditor() {
    const u = typeof usuarioLogado !== 'undefined' ? usuarioLogado : window.usuarioLogado;
    return u?.id && u?.clinica_id ? String(u.clinica_id) + ':' + String(u.id) : '';
  }
  function fotoEditor() {
    return {
      titulo: $('exe_titulo').value, orientacoes: $('exe_orient').value, validade: $('exe_validade').value,
      vezes: $('exe_vezes').value, dias: diasSel.slice(),
      itens: selecao.map((it) => ({ ...it, exercicio: { ...it.exercicio } })),
      edicao: edicao ? { ...edicao, itens: edicao.itens.slice() } : null
    };
  }
  function recuperarEditor(chave) {
    let r = chave ? rascunhosEditor.get(chave) : null;
    if (!r && chave) try { r = JSON.parse(sessionStorage.getItem('kinesys:exercicio:rascunho:' + chave)); } catch (_) {}
    edicao = r?.edicao || null; mostrarEdicao();
    $('exe_titulo').value = r?.titulo ?? 'Seus exercícios';
    $('exe_orient').value = r?.orientacoes ?? '';
    $('exe_validade').value = r?.validade ?? (edicao ? 'manter' : '30');
    $('exe_vezes').value = r?.vezes ?? '1';
    diasSel = r?.dias || [1,2,3,4,5];
    selecao = r?.itens || [];
    marcados.clear(); novoId = null;
    renderDias(); renderSel();
  }
  function salvarRascunho() {
    if (!contextoEditor) return avisar('Escolha o paciente para salvar o rascunho.', 'aviso');
    const r = fotoEditor();
    try {
      sessionStorage.setItem('kinesys:exercicio:rascunho:' + contextoEditor, JSON.stringify(r));
      rascunhosEditor.set(contextoEditor, r);
      avisar('Rascunho salvo nesta aba.', 'sucesso');
    } catch (_) { avisar('Não foi possível salvar o rascunho nesta aba.', 'erro'); }
  }
  function mostrarPreviaPaciente() {
    if (!selecao.length) return avisar('Adicione exercícios antes de abrir a prévia.', 'aviso');
    const box = $('exe_previa_conteudo');
    const lista = el('ol', 'exe-editor-previa-lista');
    for (const it of selecao) {
      const li = el('li');
      const texto = el('div');
      texto.append(el('strong','',it.exercicio.nome), el('p','',textoItem(it) + (it.carga ? ' · ' + it.carga : '')));
      const orientacao = observacaoDoItem(it);
      if (orientacao) texto.appendChild(el('p','exe-editor-orientacao',orientacao));
      li.append(criarPreviaExercicio(it.exercicio, 'exe-ex-mid exe-esc-thumb'), texto);
      lista.appendChild(li);
    }
    box.replaceChildren(el('h3','',$('exe_titulo').value || 'Seus exercícios'), el('p','exe-nota',$('exe_config_resumo').textContent));
    if ($('exe_orient').value.trim()) box.appendChild(el('p','exe-editor-orientacao',$('exe_orient').value.trim()));
    box.appendChild(lista);
    $('exe_previa').showModal();
  }
  async function idsNoBanco(exs) {
    const urls = [...new Set(exs.filter((e) => e.catalogo).map((e) => e.video_url))];
    const mapa = new Map();
    if (urls.length) {
      const { data, error } = await sb().from('exercicios_biblioteca').select('id,video_url').eq('clinica_id', clinicaId).in('video_url', urls);
      if (error) throw error;
      (data || []).forEach((r) => mapa.set(r.video_url, r.id));
      const faltam = exs.filter((e, i, arr) => e.catalogo && !mapa.has(e.video_url) && arr.findIndex((x) => x.video_url === e.video_url) === i)
        .map((e) => ({ clinica_id: clinicaId, nome: e.nome.slice(0, 160), regiao: e.regiao, categoria: e.categoria, descricao: '', video_url: e.video_url }));
      if (faltam.length) {
        const { data: novos, error: e2 } = await sb().from('exercicios_biblioteca').insert(faltam).select('id,video_url');
        if (e2) throw e2;
        (novos || []).forEach((r) => mapa.set(r.video_url, r.id));
      }
    }
    return exs.map((e) => (e.catalogo ? mapa.get(e.video_url) : e.id));
  }
  async function salvar() {
    if (!paciente) return avisar('Escolha o paciente.', 'aviso');
    if (!selecao.length) return avisar('Adicione pelo menos um exercício.', 'aviso');
    if (!diasSel.length) { alternarFrequencia(true); return avisar('Escolha pelo menos um dia da semana.', 'aviso'); }
    if (salvandoPrograma) return;
    const invalido = $('exe_sel').querySelector('input:invalid');
    if (invalido) {
      const detalhes = invalido.closest('.exe-editor-detalhes');
      if (detalhes?.hidden) detalhes.closest('li')?.querySelector('.exe-editor-item-nome')?.click();
      invalido.reportValidity(); return;
    }
    const foto = fotoEditor();
    const dono = identidadeEditor(), chave = contextoEditor, pacSalvo = paciente.id;
    if (foto.itens.some((it) => observacaoDoItem(it).length > 500)) return avisar('Reduza a orientação de um exercício para salvar todos os detalhes.', 'aviso');
    salvandoPrograma = true;
    const btn = $('exe_salvar'); btn.disabled = true; btn.textContent = 'Salvando…';
    try {
      let g;
      if (foto.edicao) { g = await salvarEdicao(foto, dono, pacSalvo); if (!g) return; } else {
      const dias = foto.validade;
      const valido = dias ? isoDia(new Date(Date.now() + dias * 864e5)) : null;
      const { data: novo, error } = await sb().from('exercicios_programas').insert({
        clinica_id: clinicaId, paciente_id: pacSalvo, titulo: foto.titulo.trim() || 'Seus exercícios',
        orientacoes: foto.orientacoes.trim(), valido_ate: valido, dias_semana: foto.dias, vezes_dia: parseInt(foto.vezes, 10) || 1
      }).select('id,token').single();
      if (error) throw error;
      g = novo;
      try {
        if (dono !== identidadeEditor()) throw new Error('A sessão mudou durante o salvamento.');
        const ids = await idsNoBanco(foto.itens.map((s) => s.exercicio));
        if (dono !== identidadeEditor()) throw new Error('A sessão mudou durante o salvamento.');
        const itens = foto.itens.map((s, i) => ({ programa_id: g.id, exercicio_id: ids[i], ordem: i, series: s.series || null, repeticoes: s.repeticoes || '',
          carga: s.carga || '', descanso_seg: s.descanso_seg ?? null, frequencia: '', observacao: observacaoDoItem(s) }));
        const { error: e2 } = await sb().from('exercicios_programa_itens').insert(itens);
        if (e2) throw e2;
      } catch (e) { await sb().from('exercicios_programas').delete().eq('id', g.id); throw e; }
      }
      atualizarContagem();
      if (dono !== identidadeEditor() || chave !== contextoEditor || pacSalvo !== paciente?.id) return;
      const url = urlPaciente(g.token);
      $('exe_link_url').textContent = url; $('exe_link').hidden = false;
      const tituloSalvo = foto.titulo.trim() || 'Seus exercícios';
      $('exe_whats').onclick = () => enviarWhats(pacSalvo, g.token, tituloSalvo);
      $('exe_copiar').onclick = () => navigator.clipboard.writeText(url).then(() => avisar('Link copiado.', 'sucesso'));
      avisar(foto.edicao ? 'Alterações salvas. O paciente vê a nova versão no mesmo link.' : 'Programa salvo. O link do paciente está pronto.', 'sucesso', 4500);
      if (JSON.stringify(foto) === JSON.stringify(fotoEditor())) {
        if (chave) {
          rascunhosEditor.delete(chave);
          try { sessionStorage.removeItem('kinesys:exercicio:rascunho:' + chave); } catch (_) {}
        }
        selecao = []; novoId = null; edicao = null; mostrarEdicao(); $('exe_titulo').value = 'Seus exercícios'; $('exe_orient').value = ''; $('exe_validade').value = '30'; renderSel(); renderBib(false);
      }
      carregarProgramas();
    } catch (e) {
      console.error('KineSys exercícios: falha ao salvar', e);
      avisar(foto.edicao ? 'Não foi possível salvar todas as alterações. Abra o programa no Acompanhamento para conferir.' : 'Não foi possível salvar o programa. Nada foi enviado ao paciente.', 'erro', 6000);
    } finally { salvandoPrograma = false; btn.disabled = false; btn.textContent = edicao ? 'Salvar alterações' : 'Salvar e gerar link'; }
  }
  /* Atualiza o programa existente: mesmo link; itens mantidos preservam o histórico de treinos */
  async function salvarEdicao(foto, dono, pacSalvo) {
    const ed = foto.edicao;
    const upd = { titulo: foto.titulo.trim() || 'Seus exercícios', orientacoes: foto.orientacoes.trim(), dias_semana: foto.dias,
      vezes_dia: parseInt(foto.vezes, 10) || 1, atualizado_em: new Date().toISOString() };
    if (foto.validade !== 'manter') upd.valido_ate = foto.validade ? isoDia(new Date(Date.now() + foto.validade * 864e5)) : null;
    const { data: g, error } = await sb().from('exercicios_programas').update(upd).eq('id', ed.id).eq('paciente_id', pacSalvo).select('id,token').maybeSingle();
    if (error) throw error;
    if (!g) {
      if (edicao?.id === ed.id) { edicao = null; mostrarEdicao(); }
      avisar('Este programa não existe mais. Os exercícios continuam no editor: salve como programa novo.', 'aviso', 6000);
      return null;
    }
    if (dono !== identidadeEditor()) throw new Error('A sessão mudou durante o salvamento.');
    const ids = await idsNoBanco(foto.itens.map((s) => s.exercicio));
    const linha = (s, i) => ({ exercicio_id: ids[i], ordem: i, series: s.series || null, repeticoes: s.repeticoes || '', carga: s.carga || '',
      descanso_seg: s.descanso_seg ?? null, frequencia: '', observacao: observacaoDoItem(s) });
    const mantidos = new Set(foto.itens.map((s) => s.item_id).filter(Boolean));
    const remover = ed.itens.filter((id) => !mantidos.has(id));
    if (remover.length) {
      const { error: e1 } = await sb().from('exercicios_programa_itens').delete().eq('programa_id', ed.id).in('id', remover);
      if (e1) throw e1;
    }
    const res = await Promise.all(foto.itens.map((s, i) => (s.item_id
      ? sb().from('exercicios_programa_itens').update(linha(s, i)).eq('id', s.item_id).eq('programa_id', ed.id) : null)).filter(Boolean));
    const falha = res.find((r) => r.error); if (falha) throw falha.error;
    const novos = foto.itens.map((s, i) => (s.item_id ? null : { programa_id: ed.id, ...linha(s, i) })).filter(Boolean);
    if (novos.length) { const { error: e3 } = await sb().from('exercicios_programa_itens').insert(novos); if (e3) throw e3; }
    return g;
  }
  function mostrarEdicao() {
    const sel = $('exe_validade'); if (!sel) return;
    let m = sel.querySelector('option[value="manter"]');
    if (edicao) {
      if (!m) { m = el('option'); m.value = 'manter'; sel.prepend(m); }
      m.textContent = edicao.valido_ate ? 'Manter (até ' + dataCurta(edicao.valido_ate) + ')' : 'Manter (sem prazo)';
      $('exe_edicao_txt').textContent = `Editando "${edicao.titulo}". O paciente continua com o mesmo link.`;
    } else if (m) { if (sel.value === 'manter') sel.value = '30'; m.remove(); }
    $('exe_edicao').hidden = !edicao;
    $('exe_prog_t').textContent = edicao ? 'Editar programa salvo' : 'Editar programa';
    if (!salvandoPrograma) $('exe_salvar').textContent = edicao ? 'Salvar alterações' : 'Salvar e gerar link';
    resumoConfig();
  }
  function lerObservacao(txt) {
    const r = { lado: '', sustentacao: null, ritmo: '', observacao: '' }, resto = [];
    String(txt || '').split('\n').forEach((l) => {
      let m;
      if ((m = l.match(/^Lado: (.+)$/))) r.lado = m[1];
      else if ((m = l.match(/^Sustentação: (\d+) s$/))) r.sustentacao = Number(m[1]);
      else if ((m = l.match(/^Ritmo: (.+)$/))) r.ritmo = m[1];
      else resto.push(l);
    });
    r.observacao = resto.join('\n').trim();
    return r;
  }
  async function editarPrograma(g) {
    if (!biblioteca.length) return avisar('A biblioteca ainda está carregando.', 'aviso');
    const titulo = g.titulo || 'Seus exercícios';
    if (selecao.length && edicao?.id !== g.id) {
      const ok = await confirmar(`Os ${selecao.length} exercícios que estão no editor serão trocados pelos deste programa.`, { titulo: 'Editar ' + titulo + '?', confirmar: 'Editar' });
      if (ok !== true) return;
    }
    const porVideo = new Map(biblioteca.filter((b) => b.video_url).map((b) => [b.video_url, b]));
    const itens = (g.exercicios_programa_itens || []).slice().sort((a, b) => a.ordem - b.ordem);
    selecao = itens.map((i) => {
      const b = i.exercicios_biblioteca || {};
      const ex = biblioteca.find((x) => x.id === i.exercicio_id) || (b.video_url && porVideo.get(b.video_url))
        || { id: i.exercicio_id, nome: b.nome || 'Exercício', regiao: b.regiao || '', categoria: b.categoria || '', descricao: b.descricao || '', video_url: b.video_url || '', thumb: miniatura(b.video_url) };
      return { item_id: i.id, exercicio: ex, series: i.series, repeticoes: i.repeticoes || '', carga: i.carga || '', descanso_seg: i.descanso_seg ?? null, ...lerObservacao(i.observacao) };
    });
    edicao = { id: g.id, titulo, valido_ate: g.valido_ate || null, itens: itens.map((i) => i.id) };
    mostrarEdicao();
    $('exe_titulo').value = titulo; $('exe_orient').value = g.orientacoes || '';
    $('exe_validade').value = 'manter'; $('exe_vezes').value = String(g.vezes_dia || 1);
    diasSel = (g.dias_semana || [0, 1, 2, 3, 4, 5, 6]).slice().sort();
    marcados.clear(); novoId = null; $('exe_link').hidden = true;
    renderDias(); renderSel(); renderBib(false);
    $('exe_acomp_dialog').close();
    $('exe_edicao').scrollIntoView({ behavior: 'smooth', block: 'center' });
    avisar('Programa aberto no editor. Altere o que precisar e clique em "Salvar alterações".', 'info', 4500);
  }
  function cancelarEdicao() {
    edicao = null; selecao = []; marcados.clear(); novoId = null;
    $('exe_titulo').value = 'Seus exercícios'; $('exe_orient').value = ''; $('exe_validade').value = '30'; $('exe_vezes').value = '1'; diasSel = [1, 2, 3, 4, 5];
    if (contextoEditor) { rascunhosEditor.delete(contextoEditor); try { sessionStorage.removeItem('kinesys:exercicio:rascunho:' + contextoEditor); } catch (_) {} }
    mostrarEdicao(); renderDias(); renderSel(); renderBib(false);
  }
  async function apagarPrograma(g) {
    const titulo = g.titulo || 'Seus exercícios';
    const texto = 'Apaga o programa, os treinos registrados, a dor (EVA) e a conversa com o paciente. O link para de funcionar. Não dá para desfazer.';
    const ok = await confirmar(texto, { titulo: `Apagar "${titulo}"?`, confirmar: 'Apagar', destrutivo: true });
    if (ok !== true) return;
    const { data, error } = await sb().from('exercicios_programas').delete().eq('id', g.id).select('id');
    if (error || !data?.length) return avisar('Não foi possível apagar o programa.', 'erro');
    if (edicao?.id === g.id) { edicao = null; mostrarEdicao(); }
    avisar('Programa apagado.', 'sucesso');
    atualizarContagem(); carregarProgramas();
  }
  async function atualizarContagem() {
    const chip = $('exe_ativos_qtd'); if (!chip) return;
    const id = paciente?.id, rev = ++revContagem;
    if (!id || !sb()) { chip.hidden = true; return; }
    const { count, error } = await sb().from('exercicios_programas').select('id', { count: 'exact', head: true })
      .eq('paciente_id', id).eq('ativo', true).or('valido_ate.is.null,valido_ate.gte.' + isoDia(new Date()));
    if (rev !== revContagem) return;
    chip.hidden = Boolean(error) || count == null;
    chip.textContent = count === 1 ? '1 ativo' : count + ' ativos';
    chip.classList.toggle('zero', !count);
    chip.title = 'Programas ativos deste paciente';
  }

  /* ---------------- Programas do paciente ---------------- */
  function atualizarAcompanhamento() {
    if (!$('exe_acomp_dialog')?.open) return;
    $('exe_painel').hidden = Boolean(paciente);
    $('exe_area_progs').hidden = !paciente;
    $('exe_progs_t').textContent = paciente?.nome || 'Programas do paciente';
    if (paciente) return carregarProgramas();
    $('exe_painel_sub').textContent = '';
    $('exe_painel_lista').replaceChildren(el('p', 'exe-vazio', 'Carregando acompanhamento…'));
    return carregarPainel();
  }

  function mostrarPrograma() {
    const programa = programas.find((g) => String(g.id) === $('exe_acomp_prog').value);
    if (programa) $('exe_progs').replaceChildren(cartaoPrograma(programa, 0));
  }

  async function carregarProgramas() {
    if (!$('exe_acomp_dialog').open) return;
    const seletor = $('exe_acomp_prog');
    const alvoNotificado = programaNotificado;
    const anterior = alvoNotificado || seletor.value;
    programaNotificado = null;
    $('exe_prog_label').hidden = true;
    const area = $('exe_area_progs'), box = $('exe_progs'); box.textContent = '';
    area.hidden = !paciente; if (!paciente) return;
    const rev = ++revisaoPac;
    box.appendChild(el('p', 'exe-vazio', 'Carregando programas…'));
    const desde = isoDia(new Date(Date.now() - 13 * 864e5));
    const consultar = () => sb().from('exercicios_programas')
      .select('id,titulo,token,ativo,valido_ate,criado_em,orientacoes,dias_semana,vezes_dia,'
        + 'exercicios_programa_itens(id,ordem,exercicio_id,series,repeticoes,carga,descanso_seg,observacao,exercicios_biblioteca(nome,regiao,categoria,descricao,video_url),exercicios_execucoes(dia,sessao,eva,registrada_em)),'
        + 'exercicios_retornos(id,texto,eva_media,lido,criado_em),exercicios_mensagens(id,autor,autor_nome,texto,lido,criado_em)')
      .eq('paciente_id', paciente.id)
      .gte('exercicios_programa_itens.exercicios_execucoes.dia', desde)
      .order('criado_em', { ascending: false })
      .order('criado_em', { referencedTable: 'exercicios_mensagens', ascending: false }).limit(40, { referencedTable: 'exercicios_mensagens' })
      .order('criado_em', { referencedTable: 'exercicios_retornos', ascending: false }).limit(20, { referencedTable: 'exercicios_retornos' });
    const r = await consultar().limit(10);
    if (!r.error && alvoNotificado && !r.data.some((g) => String(g.id) === alvoNotificado)) {
      const alvo = await consultar().eq('id', alvoNotificado).limit(1);
      if (alvo.error || !alvo.data.length) {
        if (rev === revisaoPac) box.replaceChildren(el('p', 'exe-vazio', 'O programa deste aviso não está disponível.'));
        return;
      }
      r.data.unshift(alvo.data[0]);
    }

    if (rev !== revisaoPac) return;
    box.textContent = '';
    if (r.error) { box.appendChild(el('p', 'exe-vazio', 'Não foi possível carregar os programas agora.')); return; }
    $('exe_progs_qtd').textContent = '';
    if (!r.data.length) { box.appendChild(el('p', 'exe-vazio', 'Este paciente ainda não tem programa. Monte o primeiro abaixo.')); return; }
    programas = r.data;
    const hojeP = isoDia(new Date());
    const nAtivos = programas.filter((g) => g.ativo && !(g.valido_ate && g.valido_ate < hojeP)).length, nOutros = programas.length - nAtivos;
    $('exe_progs_qtd').textContent = (nAtivos === 1 ? '1 programa ativo' : nAtivos + ' programas ativos') + (nOutros ? ` · ${nOutros} ${nOutros === 1 ? 'encerrado ou expirado' : 'encerrados ou expirados'}` : '');
    seletor.replaceChildren(...programas.map((g) => {
      const estado = !g.ativo ? 'Encerrado' : g.valido_ate && g.valido_ate < isoDia(new Date()) ? 'Expirado' : 'Ativo';
      const o = el('option', '', (g.titulo || 'Seus exercícios') + ' · ' + estado);
      o.value = String(g.id);
      return o;
    }));
    if (programas.some((g) => String(g.id) === anterior)) seletor.value = anterior;
    $('exe_prog_label').hidden = false;
    mostrarPrograma();
  }
  function stat(rot, val, sub, cls) { const d = el('div', 'exe-stat'); d.append(el('span', '', rot), el('b', '', val)); if (sub) d.appendChild(el('small', cls || '', sub)); return d; }
  function cartaoPrograma(g, k) {
    const itens = (g.exercicios_programa_itens || []).slice().sort((a, b) => a.ordem - b.ordem);
    const hoje = isoDia(new Date()), expirado = g.valido_ate && g.valido_ate < hoje, ativo = g.ativo && !expirado;
    const dias = g.dias_semana || [0, 1, 2, 3, 4, 5, 6], vez = g.vezes_dia || 1;
    const card = el('article', 'card exe-pcard' + (ativo ? '' : ' encerrado')); card.style.animationDelay = k * 0.05 + 's';
    const topo = el('div', 'exe-pcard-topo');
    topo.append(el('h3', '', g.titulo || 'Seus exercícios'), el('span', 'exe-status' + (ativo ? '' : ' off'), ativo ? 'Ativo' : expirado ? 'Expirado' : 'Encerrado'));
    const gestao = el('div', 'exe-pcard-gestao');
    if (ativo) { const ed = el('button', 'btn-secondary', 'Editar'); ed.type = 'button'; ed.onclick = () => editarPrograma(g); gestao.appendChild(ed); }
    const ap = el('button', 'btn-secondary exe-perigo', 'Apagar'); ap.type = 'button'; ap.onclick = () => apagarPrograma(g);
    gestao.appendChild(ap); topo.appendChild(gestao);
    const acoes = el('div', 'exe-pcard-acoes');
    if (ativo) {
      const url = urlPaciente(g.token);
      const cp = el('button', 'btn-secondary', 'Copiar link'); cp.type = 'button';
      cp.onclick = () => navigator.clipboard.writeText(url).then(() => avisar('Link copiado.', 'sucesso'));
      const ver = el('a', 'btn-secondary', 'Ver como o paciente'); ver.href = url; ver.target = '_blank'; ver.rel = 'noopener';
      const enc = el('button', 'btn-secondary exe-perigo', 'Encerrar'); enc.type = 'button';
      enc.onclick = async () => {
        const ok = await confirmar('O link deixa de funcionar para o paciente.', { titulo: 'Encerrar este programa?', confirmar: 'Encerrar', destrutivo: true });
        if (ok !== true) return;
        const { error } = await sb().from('exercicios_programas').update({ ativo: false, atualizado_em: new Date().toISOString() }).eq('id', g.id);
        if (error) avisar('Não foi possível encerrar.', 'erro'); else { avisar('Programa encerrado.', 'sucesso'); if (edicao?.id === g.id) { edicao = null; mostrarEdicao(); } atualizarContagem(); carregarProgramas(); }
      };
      const wz = el('button', 'btn-primary exe-btn-whats', 'Enviar no WhatsApp'); wz.type = 'button';
      wz.onclick = () => enviarWhats(paciente.id, g.token, g.titulo);
      acoes.append(wz, cp, ver, enc);
    }
    const clinico = el('section', 'exe-acomp-clinico');
    clinico.appendChild(topo);
    const faltam = g.valido_ate ? Math.round((new Date(g.valido_ate + 'T12:00:00') - new Date(hoje + 'T12:00:00')) / 864e5) : null;
    const st = el('div', 'exe-stats');
    st.append(stat('Duração estimada', `~${minutos(itens)} min`), stat('Na semana', `${dias.length}×`, dias.slice().sort().map((d) => NOMES_DIA[d].toLowerCase()).join(' · ')),
      stat('No dia', `${vez}×`), stat('Expira em', g.valido_ate ? dataCurta(g.valido_ate).slice(0, 5) : 'Sem prazo', faltam == null ? '' : faltam < 0 ? 'expirado' : `faltam ${faltam} dias`, faltam != null && faltam <= 7 ? 'aviso' : ''),
      stat('Exercícios', String(itens.length)));

    /* Detalhes ficam recolhidos para a tela não pesar */
    const det = el('details', 'exe-pcard-det'); const sum = el('summary', '', 'Exercícios, adesão e dor'); det.appendChild(sum);
    const corpo = el('div', 'exe-pcard-corpo');
    corpo.append(st, acoes);
    if (g.orientacoes) corpo.appendChild(el('p', 'exe-desc', g.orientacoes));
    const lista = el('div', 'exe-pitens');
    itens.forEach((i) => {
      const b = i.exercicios_biblioteca || {}; const d = el('div', 'exe-pitem');
      const t = miniatura(b.video_url);
      if (t) { const im = document.createElement('img'); im.src = t; im.alt = ''; im.loading = 'lazy'; d.appendChild(im); } else d.appendChild(el('span', 'exe-pitem-sem'));
      const tx = el('div'); tx.append(el('b', '', b.nome || 'Exercício'), el('small', '', textoItem(i))); d.appendChild(tx); lista.appendChild(d);
    });
    corpo.appendChild(lista);
    const execs = itens.flatMap((i) => i.exercicios_execucoes || []);
    const periodo = el('select', 'exe-acomp-periodo');
    periodo.setAttribute('aria-label', 'Período da evolução');
    [7, 14].forEach((n) => { const o = el('option', '', n + ' dias'); o.value = n; periodo.appendChild(o); });
    const evo = el('section', 'exe-acomp-evolucao');
    const tituloEvo = el('div', 'exe-acomp-evo-topo');
    tituloEvo.append(el('h4', '', 'Evolução do programa'), periodo);
    const resumo = el('div');
    const fim = new Date(hoje + 'T12:00:00Z');
    const renderEvolucao = () => {
      let previstas = 0, registradas = 0;
      const pontos = [];
      for (let i = Number(periodo.value) - 1; i >= 0; i--) {
        const data = new Date(Number(fim) - i * 864e5);
        const iso = data.toISOString().slice(0, 10);
        const execDia = execs.filter((e) => e.dia === iso);
        const sessoes = new Set(execDia.map((e) => e.sessao)).size;
        if (ativo && iso >= isoDia(new Date(g.criado_em)) && dias.includes(data.getUTCDay())) {
          previstas += vez;
          registradas += Math.min(vez, sessoes);
        } else if (!ativo) {
          registradas += sessoes;
        }
        const medidas = execDia.filter((e) => e.eva != null && Number(e.eva) >= 0 && Number(e.eva) <= 10);
        pontos.push({ iso, sessoes, valor: medidas.length ? medidas.reduce((s, e) => s + Number(e.eva), 0) / medidas.length : null });
      }
      const ultima = pontos.filter((p) => p.valor !== null).at(-1);
      const retorno = (g.exercicios_retornos || [])[0];
      const indicadores = el('div', 'exe-acomp-indicadores');
      indicadores.append(
        stat('Sessões registradas no período', previstas ? registradas + ' de ' + previstas : String(registradas)),
        stat('Última média EVA no período', ultima ? formatarEva(ultima.valor) + ' / 10' : 'Sem registro'),
        stat('Último retorno', retorno ? horaMsg(retorno.criado_em) : 'Sem retorno')
      );
      const atividade = el('div', 'exe-acomp-atividade');
      atividade.appendChild(el('h4', '', 'Atividade recente'));
      const sessoesRecentes = new Map();
      const datas = new Set(pontos.map((p) => p.iso));
      for (const e of execs) {
        if (!datas.has(e.dia)) continue;
        const chave = e.dia + ':' + e.sessao;
        const sessao = sessoesRecentes.get(chave) || { dia: e.dia, numero: e.sessao, hora: '', evas: [] };
        if (e.registrada_em && e.registrada_em > sessao.hora) sessao.hora = e.registrada_em;
        if (e.eva !== null && e.eva !== undefined) sessao.evas.push(Number(e.eva));
        sessoesRecentes.set(chave, sessao);
      }
      const recentes = Array.from(sessoesRecentes.values()).sort((a, b) => b.dia.localeCompare(a.dia) || b.numero - a.numero).slice(0, 3);
      for (const s of recentes) {
        const hora = s.hora ? new Date(s.hora).toLocaleTimeString('pt-BR', {hour:'2-digit',minute:'2-digit',timeZone:'America/Sao_Paulo'}) : 'Horário não registrado';
        const eva = s.evas.length ? 'EVA média ' + formatarEva(s.evas.reduce((a, b) => a + b, 0) / s.evas.length) : 'EVA sem registro';
        atividade.append(el('p', '', dataCurta(s.dia) + ' · ' + hora + ' · Sessão ' + s.numero + ' · ' + eva));
      }
      if (!recentes.length) atividade.append(el('p', 'exe-nota', 'Nenhuma sessão registrada no período.'));
      resumo.replaceChildren(indicadores, graficoEva(pontos), atividade);
      motion(resumo, [{ opacity: .55, transform: 'translateY(4px)' }, { opacity: 1, transform: 'none' }], { duration: 190 });
    };
    periodo.onchange = renderEvolucao;
    renderEvolucao();
    evo.append(tituloEvo, resumo);
    det.querySelector('summary').textContent = 'Descrição e exercícios do programa';
    det.appendChild(corpo); clinico.append(evo, det);
    const chat = conversa(g, ativo);
    chat.open = true;
    card.append(clinico, chat);
    return card;
  }
  const formatarEva = (valor) => valor.toFixed(1).replace('.', ',');

  function graficoEva(pontos) {
    const box = el('section', 'exe-acomp-grafico');
    box.appendChild(el('h4', '', 'Dor autorrelatada (EVA)'));
    if (!pontos.some((p) => p.valor !== null)) {
      box.appendChild(el('p', 'exe-nota', 'Sem dor registrada no período.'));
      return box;
    }
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    const desenhar = (nome, attrs, texto) => {
      const no = document.createElementNS(svg.namespaceURI, nome);
      Object.entries(attrs).forEach(([k, v]) => no.setAttribute(k, v));
      if (texto != null) no.textContent = texto;
      svg.appendChild(no);
    };
    svg.setAttribute('viewBox', '0 0 480 160');
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', 'Média diária da dor, de 0 a 10. Valores disponíveis na lista por data.');
    const x = (i) => 34 + i * 420 / (pontos.length - 1);
    const y = (v) => 130 - v * 11;
    for (let v = 0; v <= 10; v += 2) {
      desenhar('line', { x1: 30, y1: y(v), x2: 462, y2: y(v), class: 'exe-eva-grade' });
      desenhar('text', { x: 5, y: y(v) + 4 }, v);
    }
    const lista = el('details', 'exe-acomp-valores');
    lista.appendChild(el('summary', '', 'Ver valores por data'));
    const dias = el('ul');
    pontos.forEach(({ iso, valor }, i) => {
      if (pontos.length === 7 || (i % 3 === 0 && i < pontos.length - 2) || i === pontos.length - 1) {
        desenhar('text', { x: x(i), y: 151, 'text-anchor': 'middle' }, dataCurta(iso).slice(0, 5));
      }
      dias.appendChild(el('li', '', dataCurta(iso) + ' · ' + (valor === null ? 'Sem registro' : formatarEva(valor))));
      if (valor === null) return;
      const anterior = pontos[i - 1]?.valor;
      if (anterior != null) desenhar('line', { x1: x(i - 1), y1: y(anterior), x2: x(i), y2: y(valor), class: 'exe-eva-traco' });
      desenhar('circle', { cx: x(i), cy: y(valor), r: 4.4, class: 'exe-eva-ponto' });
    });
    lista.appendChild(dias);
    box.append(svg, lista);
    return box;
  }

  function conversa(g, ativo) {
    const pacienteNome = paciente?.nome || 'Paciente';
    const msgs = [
      ...(g.exercicios_mensagens || []).map((m) => ({ tipo: 'm', id: m.id, a: m.autor, nome: m.autor_nome, t: m.texto, em: m.criado_em, lido: m.lido })),
      ...(g.exercicios_retornos || []).map((r) => ({ tipo: 'r', id: r.id, a: 'paciente', t: r.texto || 'Sessão concluída, sem comentário.', em: r.criado_em, lido: r.lido, eva: r.eva_media }))
    ].sort((a, b) => a.em.localeCompare(b.em));
    const novas = msgs.filter((m) => m.a === 'paciente' && !m.lido);
    const det = el('details', 'exe-conversa');
    const sum = el('summary'); sum.appendChild(el('span', '', 'Conversa com o paciente'));
    if (novas.length) sum.appendChild(el('span', 'exe-novas', novas.length === 1 ? '1 nova' : `${novas.length} novas`));
    else if (msgs.length) sum.appendChild(el('small', 'exe-nota', `${msgs.length} mensagens`));
    det.appendChild(sum);
    const lista = el('div', 'exe-chat');
    const pintar = () => {
      lista.textContent = '';
      if (!msgs.length) lista.appendChild(el('p', 'exe-vazio', 'Nenhuma mensagem ainda. O paciente vê esta conversa no link.'));
      msgs.forEach((m) => {
        const b = el('div', 'exe-bolha ' + (m.a === 'equipe' ? 'equipe' : 'paciente') + (m.a === 'paciente' && !m.lido ? ' nova' : ''));
        if (m.tipo === 'r') b.appendChild(el('small', 'exe-bolha-tag', 'Retorno da sessão' + (m.eva != null ? ` · dor média ${String(m.eva).replace('.', ',')}` : '')));
        b.appendChild(el('span', '', m.t));
        b.appendChild(el('small', 'exe-bolha-hora', `${m.a === 'equipe' ? m.nome || 'Equipe' : pacienteNome} · ${horaMsg(m.em)}`));
        lista.appendChild(b);
      });
      lista.scrollTop = lista.scrollHeight;
    };
    const marcarLidas = () => {
      if (!novas.length || !det.isConnected || !det.open || !$('exe_acomp_dialog').open) return;
      const ids = (t) => novas.filter((m) => m.tipo === t).map((m) => m.id);
      if (ids('m').length) sb().from('exercicios_mensagens').update({ lido: true }).in('id', ids('m')).then(() => {});
      if (ids('r').length) sb().from('exercicios_retornos').update({ lido: true }).in('id', ids('r')).then(() => {});
      novas.forEach((m) => { m.lido = true; }); novas.length = 0; sum.querySelector('.exe-novas')?.remove();
    };
    det.addEventListener('toggle', () => { if (det.open) { pintar(); setTimeout(marcarLidas, 1200); } });
    lista.setAttribute('role', 'log');
    lista.setAttribute('aria-label', 'Mensagens do programa');
    pintar();
    det.appendChild(lista);
    if (ativo) {
      const form = el('form', 'exe-chat-form');
      const ta = el('textarea'); ta.rows = 1; ta.maxLength = 1000; ta.placeholder = 'Responder ao paciente…'; ta.setAttribute('aria-label', 'Responder ao paciente');
      const chave = String(g.id);
      const contexto = paciente?.id;
      ta.value = rascunhos.get(chave) || '';
      ta.oninput = () => { rascunhos.set(chave, ta.value); ta.style.height = ''; ta.style.height = Math.min(ta.scrollHeight, 140) + 'px'; };
      const env = el('button', 'btn-primary', 'Enviar'); env.type = 'submit';
      form.onsubmit = async (ev) => {
        ev.preventDefault(); const texto = ta.value.trim(); if (!texto || enviando.has(chave) || contexto !== paciente?.id || !$('exe_acomp_dialog').open || !form.isConnected) return;
        env.disabled = true;
        enviando.add(chave);
        let autoria;
        try {
          const { data, error } = await sb().from('exercicios_mensagens').insert({ programa_id: g.id, autor: 'equipe', texto: texto.slice(0, 1000) }).select('autor_nome,criado_em').single();
          if (error) throw error;
          autoria = data;
        } catch (erro) {
          avisar('Não foi possível enviar a mensagem.', 'erro');
          return;
        } finally {
          env.disabled = false;
          enviando.delete(chave);
        }
        const enviada = { autor: 'equipe', autor_nome: autoria?.autor_nome, texto, criado_em: autoria?.criado_em || new Date().toISOString(), lido: true };
        (g.exercicios_mensagens ||= []).push(enviada);
        if (contexto === paciente?.id && rascunhos.get(chave)?.trim() === texto) rascunhos.delete(chave);
        msgs.push({ tipo: 'm', a: 'equipe', nome: enviada.autor_nome, t: texto, em: enviada.criado_em, lido: true }); ta.value = ''; ta.style.height = ''; pintar();
      };
      form.append(ta, env); det.appendChild(form);
    }
    if (!ativo) det.appendChild(el('p', 'exe-nota', 'Histórico de conversa. Este programa está inativo.'));
    return det;
  }

  /* ---------------- Cadastro de exercício próprio ---------------- */
  function instalarCadastro() {
    const dlg = $('exe_dlg');
    $('exe_novo').onclick = () => { $('exe_form').reset(); dlg.showModal(); };
    dlg.addEventListener('close', async () => {
      if (dlg.returnValue !== 'salvar') return;
      const f = new FormData($('exe_form'));
      const novo = { nome: String(f.get('nome') || '').trim(), regiao: String(f.get('regiao') || 'Corpo inteiro'), categoria: String(f.get('categoria') || 'Fortalecimento'),
        descricao: String(f.get('descricao') || '').trim(), video_url: urlSegura(String(f.get('video_url') || '')) };
      if (novo.nome.length < 2) return;
      const { data, error } = await sb().from('exercicios_biblioteca').insert({ clinica_id: clinicaId, ...novo }).select('id,nome,regiao,categoria,descricao,video_url').single();
      if (error) { avisar('Não foi possível cadastrar o exercício.', 'erro'); return; }
      biblioteca.push({ ...data, thumb: miniatura(data.video_url) }); biblioteca.sort((a, b) => ordemPt(a.nome, b.nome));
      aplicar(); avisar('Exercício cadastrado.', 'sucesso');
    });
  }

  async function abrirNotificacao(pacienteId, programaId) {
    await iniciar();
    const select = $('exe_paciente_select');
    if (!select || !$('tela_exercicios')?.classList.contains('ativa')) return false;
    if (!Array.from(select.options).some((o) => o.value === pacienteId)) return false;
    const dialogo = $('exe_acomp_dialog');
    if (dialogo.open) dialogo.close();
    if (await window.definirPacienteContexto?.(pacienteId) === false) return false;
    if (!$('tela_exercicios')?.classList.contains('ativa')) return false;
    select.value = pacienteId;
    if (String(paciente?.id || '') !== pacienteId) select.dispatchEvent(new Event('change', { bubbles:true }));
    programaNotificado = programaId;
    dialogo.showModal();
    await atualizarAcompanhamento();
    return true;
  }

  function sincronizarAtalho() {
    const botao = $('exe_acomp_abrir');
    if (!botao) return;
    const barra = $('ks_patient_context');
    const exercicios = barra && !barra.hidden && barra.dataset.exePaciente
      ? barra.querySelector('.ks-patient-tabs [data-patient-target="tela_exercicios"]:not([hidden])') : null;
    const noCabecalho = exercicios ? barra.dataset.exePaciente : '';
    if (exercicios) {
      if (botao.previousElementSibling !== exercicios) exercicios.after(botao);
    } else {
      const seletor = $('exe_paciente_select')?.closest('.exe-paciente-card');
      if (seletor && botao.parentElement !== seletor) seletor.appendChild(botao);
    }
    botao.classList.toggle('btn-secondary', !exercicios);
    const select = $('exe_paciente_select');
    const atual = noCabecalho || select?.value || '';
    if ($('exe_acomp_dialog')?.open && String(paciente?.id || '') !== String(atual)) $('exe_acomp_dialog').close();
    if (!noCabecalho && select && !select.value && paciente) aoTrocarPaciente();
  }

  /* ---------------- Ciclo de vida da aba ---------------- */
  async function iniciar() {
    if (!$('exe_paciente_select')) return;
    if (iniciado) { sincronizarAtalho(); await preencherPacientes(); enriquecerSugestoes(); return; }
    iniciado = true;
    if (!sb()) { avisar('Conexão com o banco indisponível.', 'erro'); return; }
    $('exe_paciente_select').addEventListener('change', aoTrocarPaciente);
    $('exe_regioes').onchange = (e) => { regiao = e.target.value; aplicar(); };
    $('exe_especialidades').onchange = (e) => { especialidade = e.target.value; aplicar(); };
    $('exe_objetivos').onchange = (e) => { objetivo = e.target.value; aplicar(); };
    $('exe_niveis').onchange = (e) => { nivel = Number(e.target.value); aplicar(); };
    $('exe_limpar_filtros').onclick = () => {
      regiao = ''; especialidade = ''; objetivo = ''; nivel = 0; $('exe_busca').value = ''; aplicar();
    };
    $('exe_frequencia_btn').onclick = () => alternarFrequencia($('exe_config').hidden);
    $('exe_bib_recolher').onclick = () => alternarBiblioteca(false);
    $('exe_bib_mostrar').onclick = () => alternarBiblioteca(true);
    $('exe_dosagem_aplicar').onclick = aplicarDosagem;
    $('exe_todos').onchange = (e) => {
      if (e.target.checked) selecao.forEach((it) => marcados.add(it));
      else marcados.clear();
      renderSel();
    };
    $('exe_rascunho').onclick = salvarRascunho;
    $('exe_prever').onclick = mostrarPreviaPaciente;
    $('exe_previa').addEventListener('close', () => previaAtiva?.());
    let t = null; $('exe_busca').oninput = () => { clearTimeout(t); t = setTimeout(() => { pagina = 1; renderFiltros(); renderBib(false); }, 120); };
    $('exe_mais').onclick = () => { pagina++; renderBib(false); };
    $('exe_salvar').onclick = salvar;
    $('exe_edicao_cancelar').onclick = cancelarEdicao;
    const acompanhamento = $('exe_acomp_dialog');
    $('exe_acomp_abrir').onclick = () => {
      if (acompanhamento.open) return;
      const barra = $('ks_patient_context');
      const id = barra && !barra.hidden ? barra.dataset.exePaciente : '';
      if (id && String(paciente?.id || '') !== id) {
        const select = $('exe_paciente_select');
        if (!Array.from(select.options).some((opcao) => opcao.value === id)) {
          avisar('Aguarde o carregamento do prontuário para abrir o acompanhamento.', 'aviso');
          return;
        }
        select.value = id;
        select.dispatchEvent(new Event('change', { bubbles: true }));
      }
      acompanhamento.showModal();
      atualizarAcompanhamento();
    };
    sincronizarAtalho();
    $('exe_acomp_fechar').onclick = () => acompanhamento.close();
    $('exe_acomp_prog').onchange = mostrarPrograma;
    acompanhamento.addEventListener('close', () => {
      if (acompanhamento.open) return;
      revisaoPac++;
      programas = [];
      $('exe_progs').replaceChildren();
      if ($('tela_exercicios').getClientRects().length) $('exe_acomp_abrir').focus();
    });
    $('exe_modelos_btn').onclick = abrirModelos;
    if ($('exe_modelos_topo')) $('exe_modelos_topo').onclick = abrirModelos;
    $('exe_validade').onchange = resumoConfig; $('exe_vezes').onchange = resumoConfig;
    instalarCadastro(); renderDias(); opcoesLote(); renderSel(); renderBib(false);
    const [, clin] = await Promise.all([preencherPacientes(), sb().rpc('kinesys_exercicios_clinica')]);
    enriquecerSugestoes(); setTimeout(enriquecerSugestoes, 400);
    clinicaId = clin && clin.data;
    if (!clinicaId) avisar('Seu acesso não está ligado a uma clínica; não é possível salvar programas.', 'erro', 6000);
    await carregarBiblioteca(); renderFiltros(); renderBib(true);
  }
  document.addEventListener('kinesys:tela-ativada', (e) => { if (e.detail && e.detail.id === 'tela_exercicios') iniciar(); });
  document.addEventListener('kinesys:tela-desativada', (e) => {
    if (e.detail?.id === 'tela_exercicios') { previaAtiva?.(); if ($('exe_previa')?.open) $('exe_previa').close(); }
    if (e.detail?.id === 'tela_exercicios' && $('exe_acomp_dialog')?.open) $('exe_acomp_dialog').close();
  });
  document.addEventListener('kinesys:tela-ativada', (e) => {
    if (e.detail?.id !== 'tela_login') return;
    rascunhosEditor.clear(); contextoEditor = '';
    paciente = null; selecao = []; marcados.clear(); edicao = null;
    if ($('exe_sel')) recuperarEditor('');
  });
  window.KineSysExercicios = Object.freeze({ iniciar, sincronizarAtalho, abrirNotificacao });
})();
