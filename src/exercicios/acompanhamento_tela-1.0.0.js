/* KineSys · aba Acompanhamento remoto (Atendimento). Carregada sob demanda pelo screen_loader.
 * Lista os pacientes com programa ativo e mostra um programa por vez: evolução, conversa e exercícios.
 * Montar e editar programa continua na aba Exercícios; aqui não há cálculo clínico nem diagnóstico.
 * Usa o login, o cliente Supabase e o contexto de paciente do próprio KineSys. */
(function () {
  'use strict';
  if (window.KineSysAcompanhamento) return;

  const TELA = 'tela_acompanhamento', LIMITE = 200, CURVA = 'cubic-bezier(.22,.61,.36,1)';
  const NOMES_DIA = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
  const ABAS = ['evolucao', 'conversa', 'programa'];
  const $ = (id) => document.getElementById(id);
  const sb = () => (typeof _supabase !== 'undefined' ? _supabase : null);
  const util = () => window.KineSysExercicios.util; // regras compartilhadas com a aba Exercícios
  const avisar = (m, t, ms) => window.mostrarToastKineSys?.(m, t || 'info', ms);
  const semAcento = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const ativa = () => Boolean($(TELA)?.classList.contains('ativa'));
  const formatarEva = (v) => v.toFixed(1).replace('.', ',');
  const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
  const rascunhos = new Map(), enviando = new Set();
  let instalado = false, revisao = 0, dono = '';
  let paciente = null, pacientes = [], filtro = 'todos';
  let programas = [], programa = null, programaAlvo = '', aba = 'evolucao', periodo = 7, leitura = null;

  function el(tag, cls, txt) { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
  function botao(cls, txt, acao) { const b = el('button', cls, txt); b.type = 'button'; b.onclick = acao; return b; }
  function animar(e, quadros, opcoes) {
    try { if (localStorage.getItem('ks_motion_off') === '1') return; } catch (_) { /* sem armazenamento: anima */ }
    e?.animate?.(quadros, { easing: CURVA, fill: 'backwards', ...opcoes });
  }
  const entrar = (e, i = 0) => animar(e, [{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 320, delay: Math.min(i * 40, 280) });
  function vazio(texto, repetir) {
    const d = el('div', 'aco-vazio'); d.appendChild(el('p', '', texto));
    if (repetir) d.appendChild(botao('btn-secondary', 'Tentar novamente', repetir));
    return d;
  }
  async function consultar(q) { try { return await q; } catch (error) { return { data: null, error }; } }
  const vencido = (g) => Boolean(g.valido_ate && g.valido_ate < util().isoDia(new Date()));
  const emVigor = (g) => Boolean(g.ativo) && !vencido(g);
  const estado = (g) => (!g.ativo ? 'Encerrado' : vencido(g) ? 'Expirado' : 'Ativo');
  const execucoes = (g) => (g.exercicios_programa_itens || []).flatMap((i) => i.exercicios_execucoes || []);
  const novasDo = (g) => [...(g.exercicios_mensagens || []).filter((m) => m.autor === 'paciente' && !m.lido), ...(g.exercicios_retornos || []).filter((r) => !r.lido)].length;

  /* ---------------- Lista: uma linha por paciente ---------------- */
  function agrupar(dados) {
    const { isoDia } = util(), grupos = new Map();
    for (const g of dados.filter((x) => !vencido(x))) {
      const execs = execucoes(g), dias = g.dias_semana || [0, 1, 2, 3, 4, 5, 6], vez = g.vezes_dia || 1;
      const x = grupos.get(String(g.paciente_id)) || { id: String(g.paciente_id), nome: g.pacientes?.nome || 'Paciente', titulos: [], novas: 0, previstas: 0, anteriores: 0, feitas: 0, ultima: '' };
      x.titulos.push(g.titulo || 'Seus exercícios');
      x.novas += (g.exercicios_mensagens || []).length + (g.exercicios_retornos || []).length;
      for (let k = 6; k >= 0; k--) {
        const iso = isoDia(new Date(Date.now() - k * 864e5)), semana = new Date(iso + 'T12:00:00Z').getUTCDay();
        const sessoes = new Set(execs.filter((e) => e.dia === iso).map((e) => e.sessao)).size;
        if (sessoes && iso > x.ultima) x.ultima = iso;
        if (dias.includes(semana) && iso >= isoDia(new Date(g.criado_em))) {
          x.previstas += vez; x.feitas += Math.min(sessoes, vez);
          if (k) x.anteriores += vez; // hoje ainda pode ser cumprido: não conta como parado
        }
      }
      grupos.set(x.id, x);
    }
    return [...grupos.values()].map((x) => ({ ...x, parado: !x.ultima && x.anteriores > 0 }))
      .sort((a, b) => b.novas - a.novas || b.ultima.localeCompare(a.ultima) || a.nome.localeCompare(b.nome, 'pt-BR'));
  }
  async function carregarLista() {
    const rev = ++revisao, box = $('aco_linhas');
    pacientes = []; $('aco_resumo').textContent = ''; pintarFiltros();
    box.replaceChildren(vazio('Carregando pacientes…'));
    const desde = util().isoDia(new Date(Date.now() - 6 * 864e5));
    const r = await consultar(sb().from('exercicios_programas')
      .select('id,titulo,paciente_id,dias_semana,vezes_dia,criado_em,valido_ate,pacientes(nome),'
        + 'exercicios_mensagens(id,criado_em),exercicios_retornos(id,criado_em),exercicios_programa_itens(exercicios_execucoes(dia,sessao))')
      .eq('ativo', true)
      .eq('exercicios_mensagens.autor', 'paciente').eq('exercicios_mensagens.lido', false)
      .eq('exercicios_retornos.lido', false)
      .gte('exercicios_programa_itens.exercicios_execucoes.dia', desde)
      .order('criado_em', { ascending: false }).limit(LIMITE));
    if (rev !== revisao || paciente) return;
    if (r.error) { box.replaceChildren(vazio('Não foi possível carregar o acompanhamento agora.', carregarLista)); return; }
    pacientes = agrupar(r.data || []);
    $('aco_resumo').textContent = plural(pacientes.length, 'paciente com programa ativo', 'pacientes com programa ativo')
      + (r.data.length === LIMITE ? ` · mostrando os ${LIMITE} programas mais recentes` : '');
    pintarFiltros(); pintarLista(true);
  }
  const passaFiltro = (p, f) => (f === 'mensagens' ? p.novas > 0 : f === 'parados' ? p.parado : true);
  function pintarFiltros() {
    $('aco_filtros').querySelectorAll('button').forEach((b) => {
      b.dataset.rotulo ||= b.textContent;
      const f = b.dataset.acoFiltro, n = pacientes.filter((p) => passaFiltro(p, f)).length;
      b.setAttribute('aria-pressed', String(f === filtro));
      b.replaceChildren(b.dataset.rotulo, ...(n ? [el('span', 'aco-conta', String(n))] : []));
    });
  }
  function relevancia(nome, q) {
    const n = semAcento(nome);
    return !q ? 0 : n === q ? 0 : n.startsWith(q) ? 1 : n.includes(' ' + q) ? 2 : n.includes(q) ? 3 : -1;
  }
  function pintarLista(comMovimento) {
    const q = semAcento($('aco_busca').value).trim(), box = $('aco_linhas');
    const lista = pacientes.map((p) => ({ p, r: relevancia(p.nome, q) })).filter((x) => x.r >= 0 && passaFiltro(x.p, filtro)).sort((a, b) => a.r - b.r).map((x) => x.p);
    if (!lista.length) {
      box.replaceChildren(vazio(!pacientes.length ? 'Nenhum programa ativo. Monte o primeiro na aba Exercícios.' : q ? 'Nenhum paciente encontrado.'
        : filtro === 'mensagens' ? 'Nenhuma mensagem nova.' : 'Todos treinaram nos últimos 7 dias.'));
      return;
    }
    box.replaceChildren(...lista.map((p, i) => {
      const b = botao('aco-linha', null, () => selecionar(p.id));
      const quem = el('span', 'aco-quem');
      quem.append(el('strong', '', p.nome), el('small', '', p.titulos.length === 1 ? p.titulos[0] : p.titulos.length + ' programas ativos'));
      const treino = el('span', 'aco-treino' + (p.parado ? ' parado' : ''));
      treino.append(el('span', '', p.previstas ? `${p.feitas} de ${plural(p.previstas, 'sessão', 'sessões')}` : 'Sem sessão prevista'),
        el('small', '', p.ultima ? 'Último treino ' + util().dataCurta(p.ultima).slice(0, 5) : p.parado ? 'Sem treino em 7 dias' : 'Ainda sem registro'));
      b.append(el('span', 'ks-patient-initial', p.nome.trim().charAt(0).toUpperCase()), quem, treino);
      if (p.novas) b.appendChild(el('span', 'aco-selo', plural(p.novas, 'nova', 'novas')));
      if (comMovimento) entrar(b, i);
      return b;
    }));
  }

  /* ---------------- Contexto do paciente (o mesmo de todo o KineSys) ---------------- */
  async function selecionar(id) {
    if (await window.definirPacienteContexto?.(id) === false) return;
    abrir(id);
  }
  function mostrarVista(detalhe) {
    $('aco_vista_lista').hidden = detalhe; $('aco_vista_detalhe').hidden = !detalhe;
    entrar($(detalhe ? 'aco_vista_detalhe' : 'aco_vista_lista'));
  }
  function abrir(id) {
    if (!instalado || !ativa()) return;
    if (id && paciente?.id === id && !programaAlvo) return;
    clearTimeout(leitura); programas = []; programa = null;
    if (!id) { const voltou = Boolean(paciente); paciente = null; mostrarVista(false); if (voltou) $('aco_lista_t').focus({ preventScroll: true }); return carregarLista(); }
    if (paciente?.id !== id) aba = 'evolucao';
    paciente = { id, nome: pacientes.find((p) => p.id === id)?.nome || '' };
    mostrarVista(true); $('aco_prog_t').focus({ preventScroll: true });
    return carregarProgramas();
  }
  /* Chamado pela barra do paciente: trocar ou fechar o prontuário reflete aqui. */
  function sincronizarContexto(id) {
    const atual = window.KineSysExercicios?.util.identidade() || '';
    if (atual !== dono) { dono = atual; rascunhos.clear(); pacientes = []; }
    if (instalado && ativa() && String(id || '') !== (paciente?.id || '')) abrir(String(id || ''));
  }

  /* ---------------- Detalhe: um programa e uma seção por vez ---------------- */
  async function carregarProgramas() {
    const rev = ++revisao, id = paciente.id, alvo = programaAlvo || programa?.id || '', avisado = programaAlvo;
    programaAlvo = '';
    $('aco_prog_t').textContent = 'Programa'; $('aco_prog_sub').textContent = '';
    $('aco_acoes').replaceChildren(); $('aco_abas').hidden = true; $('aco_programa_rotulo').hidden = true;
    $('aco_painel').replaceChildren(vazio('Carregando programas…'));
    const desde = util().isoDia(new Date(Date.now() - 13 * 864e5));
    const base = () => sb().from('exercicios_programas')
      .select('id,titulo,token,ativo,valido_ate,criado_em,orientacoes,dias_semana,vezes_dia,'
        + 'exercicios_programa_itens(id,ordem,exercicio_id,series,repeticoes,carga,descanso_seg,observacao,exercicios_biblioteca(nome,regiao,categoria,descricao,video_url),exercicios_execucoes(dia,sessao,eva,registrada_em)),'
        + 'exercicios_retornos(id,texto,eva_media,lido,criado_em),exercicios_mensagens(id,autor,autor_nome,texto,lido,criado_em),pacientes(nome)')
      .eq('paciente_id', id)
      .gte('exercicios_programa_itens.exercicios_execucoes.dia', desde)
      .order('criado_em', { ascending: false })
      .order('criado_em', { referencedTable: 'exercicios_mensagens', ascending: false }).limit(40, { referencedTable: 'exercicios_mensagens' })
      .order('criado_em', { referencedTable: 'exercicios_retornos', ascending: false }).limit(20, { referencedTable: 'exercicios_retornos' });
    const r = await consultar(base().limit(10));
    if (rev !== revisao) return;
    const falha = (texto) => $('aco_painel').replaceChildren(vazio(texto, () => { programaAlvo = avisado; carregarProgramas(); }));
    if (r.error) return falha('Não foi possível carregar os programas agora.');
    programas = r.data || [];
    if (avisado && !programas.some((g) => String(g.id) === avisado)) {
      const x = await consultar(base().eq('id', avisado).limit(1));
      if (rev !== revisao) return;
      if (x.error || !x.data?.length) return falha('O programa deste aviso não está disponível.');
      programas.unshift(x.data[0]);
    }
    if (!programas.length) {
      $('aco_prog_t').textContent = 'Nenhum programa';
      $('aco_painel').replaceChildren(vazio('Este paciente ainda não tem programa de exercícios.'));
      $('aco_acoes').appendChild(botao('btn-primary', 'Montar programa', () => window.navegarPara('tela_exercicios', true)));
      return;
    }
    paciente.nome = programas[0].pacientes?.nome || paciente.nome;
    $('aco_programa').replaceChildren(...programas.map((g) => { const o = el('option', '', `${g.titulo || 'Seus exercícios'} · ${estado(g)}`); o.value = String(g.id); return o; }));
    $('aco_programa_rotulo').hidden = programas.length < 2;
    mostrarPrograma(programas.find((g) => String(g.id) === String(alvo)) || programas.find(emVigor) || programas[0]);
  }
  function mostrarPrograma(g) {
    programa = g; $('aco_programa').value = String(g.id);
    $('aco_prog_t').textContent = g.titulo || 'Seus exercícios';
    $('aco_prog_sub').textContent = [estado(g), g.valido_ate ? (vencido(g) ? 'venceu em ' : 'até ') + util().dataCurta(g.valido_ate) : 'sem prazo'].join(' · ');
    pintarAcoes(g); $('aco_abas').hidden = false; mostrarAba(aba);
  }
  function pintarAcoes(g) {
    const box = $('aco_acoes'), dono_ = paciente.id, vigente = emVigor(g); box.replaceChildren();
    const mais = el('details', 'aco-mais'), menu = el('div', 'aco-menu');
    const item = (rotulo, acao, perigo) => menu.appendChild(botao(perigo ? 'aco-perigo' : '', rotulo, () => { mais.open = false; acao(); }));
    if (vigente) {
      const url = util().urlPaciente(g.token);
      box.appendChild(botao('btn-primary', 'Enviar no WhatsApp', () => enviarLink(g)));
      item('Copiar link do paciente', () => navigator.clipboard.writeText(url).then(() => avisar('Link copiado.', 'sucesso'), () => avisar('Não foi possível copiar o link.', 'erro')));
      item('Ver como o paciente', () => window.open(url, '_blank', 'noopener'));
      item('Editar programa', () => window.KineSysExercicios.abrirParaEdicao(dono_, g));
      item('Encerrar programa', () => encerrar(g), true);
    }
    item('Apagar programa', () => apagar(g), true);
    mais.append(el('summary', 'btn-secondary', 'Mais ações'), menu);
    mais.onkeydown = (e) => { if (e.key === 'Escape' && mais.open) { e.stopPropagation(); mais.open = false; mais.firstChild.focus(); } };
    box.appendChild(mais);
  }
  async function enviarLink(g) {
    const id = paciente.id;
    let cadastro = null;
    try { cadastro = (await obterPacientesBasicos()).find((p) => String(p.id) === id); } catch (_) { cadastro = null; }
    if (paciente?.id !== id || programa !== g) return;
    if (!cadastro) return avisar('Não foi possível carregar o contato do paciente. Copie o link e envie manualmente.', 'aviso');
    util().enviarWhats(id, g.token, g.titulo, cadastro);
  }
  async function encerrar(g) {
    if (await window.confirmarKineSys('O link deixa de funcionar para o paciente.', { titulo: 'Encerrar este programa?', confirmar: 'Encerrar', destrutivo: true }) !== true) return;
    const r = await consultar(sb().from('exercicios_programas').update({ ativo: false, atualizado_em: new Date().toISOString() }).eq('id', g.id).select('id'));
    if (r.error || !r.data?.length) return avisar('Não foi possível encerrar o programa.', 'erro');
    concluir(g, 'Programa encerrado.');
  }
  async function apagar(g) {
    const texto = 'Apaga o programa, os treinos registrados, a dor (EVA) e a conversa com o paciente. O link para de funcionar. Não dá para desfazer.';
    if (await window.confirmarKineSys(texto, { titulo: `Apagar "${g.titulo || 'Seus exercícios'}"?`, confirmar: 'Apagar', destrutivo: true }) !== true) return;
    const r = await consultar(sb().from('exercicios_programas').delete().eq('id', g.id).select('id'));
    if (r.error || !r.data?.length) return avisar('Não foi possível apagar o programa.', 'erro');
    concluir(g, 'Programa apagado.');
  }
  function concluir(g, mensagem) {
    avisar(mensagem, 'sucesso'); rascunhos.delete(String(g.id));
    window.KineSysExercicios.programaInativado(g.id);
    if (programa === g && ativa()) carregarProgramas();
  }
  function mostrarAba(nome) {
    clearTimeout(leitura); aba = nome;
    $('aco_abas').querySelectorAll('[role="tab"]').forEach((b) => { const sel = b.dataset.acoAba === nome; b.setAttribute('aria-selected', String(sel)); b.tabIndex = sel ? 0 : -1; });
    atualizarNovas();
    const painel = $('aco_painel'); painel.setAttribute('aria-labelledby', 'aco_aba_' + nome);
    const conteudo = nome === 'conversa' ? conversa(programa) : nome === 'programa' ? exercicios(programa) : evolucao(programa);
    painel.replaceChildren(conteudo); entrar(conteudo);
    if (nome === 'conversa') { const log = conteudo.querySelector('.aco-chat'); log.scrollTop = log.scrollHeight; leitura = setTimeout(() => marcarLidas(programa), 1200); }
  }
  function atualizarNovas() { const n = novasDo(programa), s = $('aco_novas'); s.hidden = !n; s.textContent = n ? String(n) : ''; s.title = n ? plural(n, 'mensagem nova', 'mensagens novas') : ''; }

  /* Evolução: sessões, dor relatada e últimos registros */
  function indicador(rotulo, valor) { const d = el('div', 'aco-indicador'); d.append(el('span', '', rotulo), el('strong', '', valor)); return d; }
  function evolucao(g) {
    const { isoDia, dataCurta, horaMsg } = util(), raiz = el('div', 'aco-evolucao'), corpo = el('div', 'aco-evolucao-corpo');
    const escolha = el('div', 'aco-filtros aco-periodo'); escolha.setAttribute('role', 'group'); escolha.setAttribute('aria-label', 'Período da evolução');
    const vez = g.vezes_dia || 1, dias = g.dias_semana || [0, 1, 2, 3, 4, 5, 6], vigente = emVigor(g), execs = execucoes(g);
    const pintar = () => {
      const fim = Number(new Date(isoDia(new Date()) + 'T12:00:00Z')), pontos = [], sessoes = new Map();
      let previstas = 0, registradas = 0;
      for (let k = periodo - 1; k >= 0; k--) {
        const data = new Date(fim - k * 864e5), iso = data.toISOString().slice(0, 10), doDia = execs.filter((e) => e.dia === iso);
        const feitas = new Set(doDia.map((e) => e.sessao)).size;
        if (vigente && iso >= isoDia(new Date(g.criado_em)) && dias.includes(data.getUTCDay())) { previstas += vez; registradas += Math.min(vez, feitas); }
        else if (!vigente) registradas += feitas;
        const medidas = doDia.filter((e) => e.eva != null && Number(e.eva) >= 0 && Number(e.eva) <= 10).map((e) => Number(e.eva));
        pontos.push({ iso, valor: medidas.length ? medidas.reduce((a, b) => a + b, 0) / medidas.length : null });
        doDia.forEach((e) => {
          const s = sessoes.get(iso + e.sessao) || { dia: iso, numero: e.sessao, hora: '', evas: [] };
          if (e.registrada_em > s.hora) s.hora = e.registrada_em;
          if (e.eva != null) s.evas.push(Number(e.eva));
          sessoes.set(iso + e.sessao, s);
        });
      }
      const ultima = pontos.filter((p) => p.valor !== null).at(-1), retorno = (g.exercicios_retornos || [])[0];
      const indicadores = el('div', 'aco-indicadores');
      indicadores.append(indicador('Sessões no período', previstas ? `${registradas} de ${previstas}` : String(registradas)),
        indicador('Última dor média (EVA)', ultima ? formatarEva(ultima.valor) + ' / 10' : 'Sem registro'),
        indicador('Último retorno', retorno ? horaMsg(retorno.criado_em) : 'Sem retorno'));
      const recentes = el('section', 'aco-bloco'); recentes.appendChild(el('h3', '', 'Últimas sessões'));
      const lista = [...sessoes.values()].sort((a, b) => b.dia.localeCompare(a.dia) || b.numero - a.numero).slice(0, 5);
      lista.forEach((s) => {
        const linha = el('div', 'aco-sessao');
        const hora = s.hora ? new Date(s.hora).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' }) : 'horário não registrado';
        linha.append(el('span', '', `${dataCurta(s.dia)}, ${hora}`), el('span', '', s.evas.length ? 'EVA ' + formatarEva(s.evas.reduce((a, b) => a + b, 0) / s.evas.length) : 'EVA sem registro'));
        recentes.appendChild(linha);
      });
      if (!lista.length) recentes.appendChild(el('p', 'aco-nota', 'Nenhuma sessão registrada no período.'));
      corpo.replaceChildren(indicadores, grafico(pontos), recentes);
    };
    [7, 14].forEach((n) => {
      const b = botao('', n + ' dias', () => { periodo = n; escolha.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); pintar(); entrar(corpo); });
      b.setAttribute('aria-pressed', String(n === periodo)); escolha.appendChild(b);
    });
    pintar(); raiz.append(escolha, corpo);
    return raiz;
  }
  function grafico(pontos) {
    const box = el('section', 'aco-bloco aco-grafico'); box.appendChild(el('h3', '', 'Dor relatada pelo paciente (EVA)'));
    if (!pontos.some((p) => p.valor !== null)) { box.appendChild(el('p', 'aco-nota', 'Sem dor registrada no período.')); return box; }
    const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg');
    const no = (tag, attrs, texto) => { const n = document.createElementNS(NS, tag); Object.entries(attrs).forEach(([k, v]) => n.setAttribute(k, v)); if (texto != null) n.textContent = texto; svg.appendChild(n); };
    svg.setAttribute('viewBox', '0 0 720 190'); svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', 'Média diária da dor, de 0 a 10. ' + pontos.filter((p) => p.valor !== null).map((p) => `${util().dataCurta(p.iso).slice(0, 5)}: ${formatarEva(p.valor)}`).join('; '));
    const x = (i) => 36 + i * 660 / (pontos.length - 1), y = (v) => 156 - v * 14;
    [0, 5, 10].forEach((v) => { no('line', { x1: 30, y1: y(v), x2: 704, y2: y(v), class: 'aco-grade' }); no('text', { x: 20, y: y(v) + 4, 'text-anchor': 'end' }, v); });
    pontos.forEach((p, i) => {
      if (pontos.length === 7 || i % 2 === 1) no('text', { x: x(i), y: 182, 'text-anchor': 'middle' }, util().dataCurta(p.iso).slice(0, 5));
      if (p.valor === null) return;
      const antes = pontos[i - 1]?.valor;
      if (antes != null) no('line', { x1: x(i - 1), y1: y(antes), x2: x(i), y2: y(p.valor), class: 'aco-traco' });
    });
    pontos.forEach((p, i) => { if (p.valor === null) return; no('circle', { cx: x(i), cy: y(p.valor), r: 4.5, class: 'aco-ponto' }); no('text', { x: x(i), y: y(p.valor) + (p.valor > 9 ? 18 : -10), 'text-anchor': 'middle', class: 'aco-valor' }, formatarEva(p.valor)); });
    animar(svg, [{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0)' }], { duration: 480 });
    box.appendChild(svg);
    return box;
  }

  /* Conversa: mensagens da equipe, do paciente e retornos de sessão */
  function conversa(g) {
    const raiz = el('div', 'aco-conversa'), log = el('div', 'aco-chat'), chave = String(g.id), dePaciente = paciente.id;
    log.setAttribute('role', 'log'); log.setAttribute('aria-label', 'Mensagens do programa');
    const pintar = () => {
      const msgs = [...(g.exercicios_mensagens || []).map((m) => ({ equipe: m.autor === 'equipe', nome: m.autor_nome, texto: m.texto, em: m.criado_em })),
        ...(g.exercicios_retornos || []).map((r) => ({ equipe: false, texto: r.texto || 'Sessão concluída, sem comentário.', em: r.criado_em, tag: 'Retorno da sessão' + (r.eva_media != null ? ' · dor média ' + String(r.eva_media).replace('.', ',') : '') }))]
        .sort((a, b) => String(a.em).localeCompare(String(b.em)));
      log.replaceChildren(...msgs.map((m) => {
        const b = el('div', 'aco-bolha ' + (m.equipe ? 'equipe' : 'paciente'));
        if (m.tag) b.appendChild(el('small', 'aco-tag', m.tag));
        b.append(el('span', '', m.texto), el('small', '', `${m.equipe ? m.nome || 'Equipe' : paciente?.nome || 'Paciente'} · ${util().horaMsg(m.em)}`));
        return b;
      }));
      if (!msgs.length) log.appendChild(vazio('Nenhuma mensagem ainda. O paciente vê esta conversa no link.'));
      log.scrollTop = log.scrollHeight;
    };
    pintar(); raiz.appendChild(log);
    if (!emVigor(g)) { raiz.appendChild(el('p', 'aco-nota', 'Programa inativo: a conversa fica só para consulta.')); return raiz; }
    const form = el('form', 'aco-form'), campo = el('textarea'), enviar = el('button', 'btn-primary', 'Enviar');
    campo.rows = 2; campo.maxLength = 1000; campo.placeholder = 'Responder ao paciente'; campo.setAttribute('aria-label', 'Responder ao paciente');
    campo.value = rascunhos.get(chave) || ''; campo.oninput = () => rascunhos.set(chave, campo.value);
    enviar.type = 'submit'; enviar.disabled = enviando.has(chave);
    form.onsubmit = async (ev) => {
      ev.preventDefault(); const texto = campo.value.trim();
      if (!texto || enviando.has(chave) || paciente?.id !== dePaciente || programa !== g) return;
      enviando.add(chave); enviar.disabled = true;
      const r = await consultar(sb().from('exercicios_mensagens').insert({ programa_id: g.id, autor: 'equipe', texto }).select('id,autor_nome,criado_em').single());
      enviando.delete(chave); enviar.disabled = false;
      if (r.error) return avisar('Não foi possível enviar a mensagem. O texto foi mantido.', 'erro');
      (g.exercicios_mensagens ||= []).push({ autor: 'equipe', texto, lido: true, id: r.data?.id, autor_nome: r.data?.autor_nome, criado_em: r.data?.criado_em || new Date().toISOString() });
      if (campo.value.trim() === texto) campo.value = '';
      if (campo.value) rascunhos.set(chave, campo.value); else rascunhos.delete(chave);
      if (log.isConnected) { pintar(); animar(log.lastElementChild, [{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 260 }); }
    };
    form.append(campo, enviar); raiz.appendChild(form);
    return raiz;
  }
  /* Só marca como lido o que ficou visível na conversa; falha mantém o aviso de mensagem nova. */
  async function marcarLidas(g) {
    if (!ativa() || document.hidden || programa !== g || aba !== 'conversa') return;
    for (const [tabela, lista] of [['exercicios_mensagens', (g.exercicios_mensagens || []).filter((m) => m.autor === 'paciente' && !m.lido)], ['exercicios_retornos', (g.exercicios_retornos || []).filter((m) => !m.lido)]]) {
      if (!lista.length) continue;
      const r = await consultar(sb().from(tabela).update({ lido: true }).in('id', lista.map((m) => m.id)));
      if (!r.error) lista.forEach((m) => { m.lido = true; });
    }
    if (programa === g) atualizarNovas();
  }

  /* Exercícios: consulta do que foi prescrito */
  function exercicios(g) {
    const raiz = el('div', 'aco-programa-corpo'), itens = (g.exercicios_programa_itens || []).slice().sort((a, b) => a.ordem - b.ordem);
    const dias = (g.dias_semana || [0, 1, 2, 3, 4, 5, 6]).slice().sort();
    raiz.appendChild(el('p', 'aco-config', [plural(itens.length, 'exercício', 'exercícios'), `cerca de ${util().minutos(itens)} min`, `${g.vezes_dia || 1}x ao dia`, dias.length === 7 ? 'todos os dias' : dias.map((d) => NOMES_DIA[d]).join(', ')].join(' · ')));
    if (g.orientacoes) raiz.appendChild(el('p', 'aco-orientacao', g.orientacoes));
    const lista = el('ol', 'aco-exercicios');
    itens.forEach((i) => {
      const b = i.exercicios_biblioteca || {}, li = el('li'), foto = util().miniatura(b.video_url), texto = el('div');
      if (foto) { const im = el('img'); im.src = foto; im.alt = ''; im.loading = 'lazy'; im.onerror = () => { im.replaceWith(el('span', 'aco-sem-foto')); }; li.appendChild(im); } else li.appendChild(el('span', 'aco-sem-foto'));
      texto.append(el('strong', '', b.nome || 'Exercício'), el('small', '', [util().textoItem(i), i.carga].filter(Boolean).join(' · ')));
      if (i.observacao) texto.appendChild(el('small', 'aco-obs', i.observacao));
      li.appendChild(texto); lista.appendChild(li);
    });
    raiz.appendChild(lista);
    return raiz;
  }

  /* ---------------- Ciclo de vida ---------------- */
  function instalar() {
    if (instalado) return true;
    if (!$('aco_linhas') || !window.KineSysExercicios) return false;
    if (!sb()) { avisar('Conexão com o banco indisponível.', 'erro'); return false; }
    instalado = true; dono = util().identidade();
    $('aco_busca').oninput = () => { if (pacientes.length) pintarLista(false); };
    $('aco_atualizar').onclick = carregarLista;
    $('aco_filtros').onclick = (e) => { const b = e.target.closest('[data-aco-filtro]'); if (!b) return; filtro = b.dataset.acoFiltro; pintarFiltros(); if (pacientes.length) pintarLista(true); };
    $('aco_voltar').onclick = async () => { if (await window.definirPacienteContexto?.('') !== false) abrir(''); };
    $('aco_programa').onchange = (e) => { const g = programas.find((x) => String(x.id) === e.target.value); if (g) mostrarPrograma(g); };
    $('aco_abas').onclick = (e) => { const b = e.target.closest('[data-aco-aba]'); if (b) mostrarAba(b.dataset.acoAba); };
    $('aco_abas').onkeydown = (e) => {
      const passo = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!passo) return;
      e.preventDefault(); const n = ABAS[(ABAS.indexOf(aba) + passo + ABAS.length) % ABAS.length]; mostrarAba(n); $('aco_aba_' + n).focus();
    };
    document.addEventListener('click', (e) => { const m = document.querySelector('#aco_acoes .aco-mais[open]'); if (m && !m.contains(e.target)) m.open = false; });
    return true;
  }
  function contextoAtual() { try { return localStorage.getItem('kinesys_paciente_contexto') || ''; } catch (_) { return ''; } }
  /* Ao entrar na aba, sempre consulta de novo: nada de fotografia antiga como atual. */
  function iniciar() {
    if (!ativa() || !instalar()) return;
    const id = contextoAtual();
    if (id && paciente?.id === id && !programaAlvo) return carregarProgramas();
    return abrir(id);
  }
  async function abrirNotificacao(pacienteId, programaId) {
    if (!pacienteId || !ativa() || !instalar()) return false;
    programaAlvo = programaId;
    if (await window.definirPacienteContexto?.(pacienteId) === false || !ativa()) { programaAlvo = ''; return false; }
    if (programaAlvo) await abrir(pacienteId);
    return true;
  }
  document.addEventListener('kinesys:tela-ativada', (e) => { if (e.detail?.id === TELA) iniciar(); });
  document.addEventListener('kinesys:tela-desativada', (e) => { if (e.detail?.id === TELA) { revisao++; clearTimeout(leitura); } });
  document.addEventListener('kinesys:tela-ativada', (e) => {
    if (e.detail?.id !== 'tela_login') return;
    revisao++; clearTimeout(leitura); rascunhos.clear(); pacientes = []; programas = []; programa = null; paciente = null; programaAlvo = '';
    if (instalado) { $('aco_linhas').replaceChildren(); $('aco_painel').replaceChildren(); $('aco_acoes').replaceChildren(); $('aco_programa').replaceChildren(); $('aco_prog_t').textContent = 'Programa'; $('aco_busca').value = ''; }
  });
  window.KineSysAcompanhamento = Object.freeze({ iniciar, sincronizarContexto, abrirNotificacao });
})();
