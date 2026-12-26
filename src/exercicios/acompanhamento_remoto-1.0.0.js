/* KineSys · aba Acompanhamento remoto (Atendimento). Carregada sob demanda pelo screen_loader.
 * Mostra a adesão, a dor (EVA) e a conversa dos programas de exercícios em casa.
 * Antes ficava numa janela dentro da aba Exercícios; agora tem item próprio no menu.
 * Usa o login, o cliente Supabase (_supabase), o seletor de paciente e os avisos do próprio KineSys.
 * Somente a equipe vê esta aba; o paciente só recebe o link exercicios/?t=TOKEN. */
(function () {
  'use strict';
  if (window.KineSysAcompanhamentoRemoto) return;

  const R2_BASE = 'https://pub-efd8f301781e4f25885aef0bf513da87.r2.dev/';
  const NOMES_DIA = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
  const TELA = 'tela_acompanhamento';
  const $ = (id) => document.getElementById(id);
  const sb = () => (typeof _supabase !== 'undefined' ? _supabase : null); // cliente do próprio KineSys
  const ordemPt = (a, b) => a.localeCompare(b, 'pt-BR');
  const avisar = (m, t, ms) => (window.mostrarToastKineSys ? window.mostrarToastKineSys(m, t || 'info', ms) : null);
  const telaAtiva = () => Boolean($(TELA)?.classList.contains('ativa'));
  const motion = (e, q, o) => { if (e && e.animate && !matchMedia('(prefers-reduced-motion: reduce)').matches) try { e.animate(q, Object.assign({ easing: 'cubic-bezier(.22,.61,.36,1)', fill: 'backwards' }, o)); } catch (x) {} };

  let iniciado = false, paciente = null, revisao = 0, programas = [], programaNotificado = null;
  let pacientesPorId = new Map();
  const rascunhos = new Map();
  const enviando = new Set();

  function el(tag, cls, txt) { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
  function urlPaciente(token) { return new URL('exercicios/?t=' + token, document.baseURI).href; }
  function miniatura(url) { return url && url.startsWith(R2_BASE) ? R2_BASE + 'miniaturas/' + url.slice(R2_BASE.length).replace(/\.mp4$/i, '.jpg') : null; }
  function isoDia(d) { return new Date(d.getTime() - 3 * 3600e3).toISOString().slice(0, 10); }
  function dataCurta(iso) { const [y, m, d] = String(iso).split('-'); return `${d}/${m}/${y}`; }
  function horaMsg(iso) { return new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }); }
  const formatarEva = (valor) => valor.toFixed(1).replace('.', ',');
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
  function textoItem(it) {
    return [it.series ? it.series + ' ×' : '', it.repeticoes, it.descanso_seg != null ? '· ' + it.descanso_seg + ' s' : ''].filter(Boolean).join(' ');
  }
  /* Confirmação padrão do KineSys (a tela não é mais uma janela por cima, então o aviso padrão aparece na frente) */
  async function confirmar(texto, o) {
    if (typeof window.confirmarKineSys === 'function') return (await window.confirmarKineSys(texto, o)) === true;
    return false;
  }

  /* ---------------- Paciente: o seletor é o mesmo do KineSys (ks-patient-picker sobre o select) ---------------- */
  async function preencherPacientes() {
    const select = $('acr_paciente_select'); if (!select || typeof obterPacientesBasicos !== 'function') return;
    let lista = [];
    try { lista = await obterPacientesBasicos(); } catch (e) { lista = []; }
    const atual = select.value;
    const frag = document.createDocumentFragment();
    const vazio = el('option', '', '-- Todos os pacientes com programa ativo --'); vazio.value = ''; frag.appendChild(vazio);
    pacientesPorId = new Map(lista.filter((p) => p && p.id).map((p) => [String(p.id), p]));
    lista.filter((p) => p && p.id && p.nome).sort((a, b) => ordemPt(a.nome, b.nome)).forEach((p) => { const o = el('option', '', p.nome); o.value = String(p.id); frag.appendChild(o); });
    select.replaceChildren(frag);
    let alvo = atual;
    if (!alvo) { try { alvo = localStorage.getItem('kinesys_paciente_contexto') || ''; } catch (e) { alvo = ''; } }
    if (alvo && [...select.options].some((o) => o.value === alvo)) select.value = alvo;
    aoTrocarPaciente();
  }
  function aoTrocarPaciente() {
    const select = $('acr_paciente_select'); if (!select) return;
    const op = select.selectedOptions[0];
    const id = op && op.value ? String(op.value) : '';
    if (String(paciente?.id || '') !== id) {
      paciente = id ? { id, nome: op.textContent.trim() } : null;
      rascunhos.clear();
    }
    atualizar();
  }
  function abrirPaciente(id) {
    const s = $('acr_paciente_select');
    if (![...s.options].some((o) => o.value === id)) return avisar('Paciente não encontrado na sua lista.', 'aviso');
    s.value = id; s.dispatchEvent(new Event('change', { bubbles: true })); // o KineSys também põe o paciente em foco
  }
  async function verTodos() {
    if (window.definirPacienteContexto && await window.definirPacienteContexto('') === false) return;
    const s = $('acr_paciente_select'); if (!s) return;
    s.value = '';
    s.dispatchEvent(new Event('change', { bubbles: true }));
  }

  /* ---------------- O que a tela mostra: a clínica inteira ou um paciente ---------------- */
  function atualizar() {
    if (!$('acr_painel')) return;
    $('acr_painel').hidden = Boolean(paciente);
    $('acr_area_progs').hidden = !paciente;
    $('acr_progs_t').textContent = paciente?.nome || 'Programas do paciente';
    if ($('acr_progs_ini')) $('acr_progs_ini').textContent = String(paciente?.nome || '').trim().charAt(0).toUpperCase();
    if (!telaAtiva()) return;
    if (paciente) return carregarProgramas();
    $('acr_painel_sub').textContent = '';
    $('acr_painel_lista').replaceChildren(el('p', 'exe-vazio', 'Carregando acompanhamento…'));
    return carregarPainel();
  }

  function agruparSessoes(itens) {
    const porDia = new Map();
    itens.forEach((item, i) => (item.exercicios_execucoes || []).forEach((e) => {
      if (!porDia.has(e.dia)) porDia.set(e.dia, new Map());
      const dia = porDia.get(e.dia);
      if (!dia.has(e.sessao)) dia.set(e.sessao, new Set());
      dia.get(e.sessao).add(i);
    }));
    return porDia;
  }
  function resumoSessoes(dia, total) {
    const sessoes = [...(dia?.values() || [])];
    const concluidas = total ? sessoes.filter((feitos) => feitos.size === total).length : 0;
    return { concluidas, iniciadas: sessoes.length - concluidas };
  }

  /* ---------------- Painel da clínica (todas as conversas e adesões) ---------------- */
  async function carregarPainel() {
    const box = $('acr_painel_lista'); if (!box || !sb()) return;
    const rev = ++revisao;
    const desde = isoDia(new Date(Date.now() - 6 * 864e5));
    const r = await sb().from('exercicios_programas')
      .select('id,titulo,paciente_id,dias_semana,vezes_dia,criado_em,valido_ate,pacientes(nome),'
        + 'exercicios_mensagens(id,criado_em),exercicios_retornos(id,criado_em),exercicios_programa_itens(exercicios_execucoes(dia,sessao))')
      .eq('ativo', true)
      .eq('exercicios_mensagens.autor', 'paciente').eq('exercicios_mensagens.lido', false)
      .eq('exercicios_retornos.lido', false)
      .gte('exercicios_programa_itens.exercicios_execucoes.dia', desde)
      .order('criado_em', { ascending: false }).limit(60);
    if (rev !== revisao || !telaAtiva() || paciente) return;
    box.textContent = '';
    if (r.error) { box.appendChild(el('p', 'exe-vazio', 'Não foi possível carregar o acompanhamento agora.')); return; }
    const hoje = isoDia(new Date());
    const linhas = (r.data || []).filter((g) => !g.valido_ate || g.valido_ate >= hoje).map((g) => {
      const novas = (g.exercicios_mensagens || []).length + (g.exercicios_retornos || []).length;
      const itens = g.exercicios_programa_itens || [];
      const porDia = agruparSessoes(itens);
      const dias = g.dias_semana || [0, 1, 2, 3, 4, 5, 6], vez = g.vezes_dia || 1;
      let prev = 0, feitas = 0, ultima = '';
      for (let k = 6; k >= 0; k--) {
        const iso = isoDia(new Date(Date.now() - k * 864e5)), dow = new Date(iso + 'T12:00:00Z').getUTCDay();
        const { concluidas: ses, iniciadas } = resumoSessoes(porDia.get(iso), itens.length);
        if (ses || iniciadas) ultima = iso;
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
    $('acr_painel_sub').textContent = linhas.length ? `${porPaciente.length} ${porPaciente.length === 1 ? 'paciente' : 'pacientes'} · ${linhas.length} ${linhas.length === 1 ? 'programa ativo' : 'programas ativos'}${comNovas ? ` · ${comNovas} com mensagem nova` : ''}` : '';
    if (!linhas.length) { box.appendChild(el('p', 'exe-vazio', 'Nenhum programa ativo ainda. Monte o primeiro na aba Exercícios.')); return; }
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

  /* ---------------- Programas do paciente ---------------- */
  function mostrarPrograma() {
    const programa = programas.find((g) => String(g.id) === $('acr_prog').value);
    if (programa) $('acr_progs').replaceChildren(cartaoPrograma(programa, 0));
  }
  async function carregarProgramas() {
    if (!telaAtiva() || !sb()) return;
    const seletor = $('acr_prog');
    const alvoNotificado = programaNotificado;
    const anterior = alvoNotificado || seletor.value;
    programaNotificado = null;
    $('acr_prog_label').hidden = true;
    const area = $('acr_area_progs'), box = $('acr_progs'); box.textContent = '';
    area.hidden = !paciente; if (!paciente) return;
    const rev = ++revisao, pacienteId = paciente.id;
    box.appendChild(el('p', 'exe-vazio', 'Carregando programas…'));
    $('acr_progs_qtd').textContent = '';
    const desde = isoDia(new Date(Date.now() - 13 * 864e5));
    const consultar = () => sb().from('exercicios_programas')
      .select('id,titulo,token,ativo,valido_ate,criado_em,orientacoes,dias_semana,vezes_dia,'
        + 'exercicios_programa_itens(id,ordem,exercicio_id,series,repeticoes,carga,descanso_seg,observacao,exercicios_biblioteca(nome,regiao,categoria,descricao,video_url),exercicios_execucoes(dia,sessao,eva,registrada_em)),'
        + 'exercicios_retornos(id,texto,eva_media,lido,criado_em),exercicios_mensagens(id,autor,autor_nome,texto,lido,criado_em)')
      .eq('paciente_id', pacienteId)
      .gte('exercicios_programa_itens.exercicios_execucoes.dia', desde)
      .order('criado_em', { ascending: false })
      .order('criado_em', { referencedTable: 'exercicios_mensagens', ascending: false }).limit(40, { referencedTable: 'exercicios_mensagens' })
      .order('criado_em', { referencedTable: 'exercicios_retornos', ascending: false }).limit(20, { referencedTable: 'exercicios_retornos' });
    const r = await consultar().limit(10);
    if (!r.error && alvoNotificado && !r.data.some((g) => String(g.id) === alvoNotificado)) {
      const alvo = await consultar().eq('id', alvoNotificado).limit(1);
      if (alvo.error || !alvo.data.length) {
        if (rev === revisao) box.replaceChildren(el('p', 'exe-vazio', 'O programa deste aviso não está disponível.'));
        return;
      }
      r.data.unshift(alvo.data[0]);
    }
    if (rev !== revisao || !telaAtiva() || String(paciente?.id || '') !== pacienteId) return;
    box.textContent = '';
    if (r.error) { box.appendChild(el('p', 'exe-vazio', 'Não foi possível carregar os programas agora.')); return; }
    if (!r.data.length) { programas = []; box.appendChild(el('p', 'exe-vazio', 'Este paciente ainda não tem programa. Monte o primeiro na aba Exercícios.')); return; }
    programas = r.data;
    /* Dor da queixa no dia a dia (tabela nova): se ainda não existir no banco, o resto segue igual */
    try {
      const q = await sb().from('exercicios_eva_queixa').select('programa_id,dia,eva').in('programa_id', programas.map((g) => g.id)).gte('dia', desde);
      if (!q.error) programas.forEach((g) => { g._queixa = (q.data || []).filter((x) => String(x.programa_id) === String(g.id)); });
    } catch (erro) { /* sem dor da queixa */ }
    if (rev !== revisao || !telaAtiva() || String(paciente?.id || '') !== pacienteId) return;
    const hojeP = isoDia(new Date());
    const nAtivos = programas.filter((g) => g.ativo && !(g.valido_ate && g.valido_ate < hojeP)).length, nOutros = programas.length - nAtivos;
    $('acr_progs_qtd').textContent = (nAtivos === 1 ? '1 programa ativo' : nAtivos + ' programas ativos') + (nOutros ? ` · ${nOutros} ${nOutros === 1 ? 'encerrado ou expirado' : 'encerrados ou expirados'}` : '');
    seletor.replaceChildren(...programas.map((g) => {
      const estado = !g.ativo ? 'Encerrado' : g.valido_ate && g.valido_ate < hojeP ? 'Expirado' : 'Ativo';
      const o = el('option', '', (g.titulo || 'Seus exercícios') + ' · ' + estado);
      o.value = String(g.id);
      return o;
    }));
    if (programas.some((g) => String(g.id) === anterior)) seletor.value = anterior;
    /* Com um programa só, o cartão abaixo já mostra qual é: o seletor aparece a partir de dois */
    $('acr_prog_label').hidden = programas.length < 2;
    mostrarPrograma();
  }

  /* Editar abre o programa no editor da aba Exercícios (o editor continua lá) */
  async function editarNoEditor(g) {
    const pacienteId = paciente?.id; if (!pacienteId) return;
    try {
      if (await window.navegarPara('tela_exercicios') === false) return;
      await window.KineSysScreenLoader?.ensure('tela_exercicios');
      if (await window.KineSysExercicios?.abrirEdicao?.(pacienteId, g)) return;
    } catch (erro) {
      console.error('Acompanhamento remoto: não foi possível abrir o programa no editor.', erro);
    }
    avisar('Não foi possível abrir este programa no editor agora.', 'aviso');
  }
  function avisarExercicios(id, acao) {
    document.dispatchEvent(new CustomEvent('kinesys:exercicio-programa-alterado', { detail: { id: String(id), acao } }));
  }
  async function apagarPrograma(g) {
    const titulo = g.titulo || 'Seus exercícios';
    const texto = 'Apaga o programa, os treinos registrados, a dor (EVA) e a conversa com o paciente. O link para de funcionar. Não dá para desfazer.';
    if (!(await confirmar(texto, { titulo: `Apagar "${titulo}"?`, confirmar: 'Apagar', destrutivo: true }))) return;
    const { data, error } = await sb().from('exercicios_programas').delete().eq('id', g.id).select('id');
    if (error || !data?.length) return avisar('Não foi possível apagar o programa.', 'erro');
    avisarExercicios(g.id, 'apagado');
    avisar('Programa apagado.', 'sucesso');
    carregarProgramas();
  }
  async function encerrarPrograma(g) {
    if (!(await confirmar('O link deixa de funcionar para o paciente.', { titulo: 'Encerrar este programa?', confirmar: 'Encerrar', destrutivo: true }))) return;
    const { error } = await sb().from('exercicios_programas').update({ ativo: false, atualizado_em: new Date().toISOString() }).eq('id', g.id);
    if (error) return avisar('Não foi possível encerrar.', 'erro');
    avisarExercicios(g.id, 'encerrado');
    avisar('Programa encerrado.', 'sucesso');
    carregarProgramas();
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
    if (ativo) { const ed = el('button', 'btn-secondary', 'Editar'); ed.type = 'button'; ed.onclick = () => editarNoEditor(g); gestao.appendChild(ed); }
    const ap = el('button', 'btn-secondary exe-perigo', 'Apagar'); ap.type = 'button'; ap.onclick = () => apagarPrograma(g);
    gestao.appendChild(ap); topo.appendChild(gestao);
    const acoes = el('div', 'exe-pcard-acoes');
    if (ativo) {
      const url = urlPaciente(g.token);
      const cp = el('button', 'btn-secondary', 'Copiar link'); cp.type = 'button';
      cp.onclick = () => navigator.clipboard.writeText(url).then(() => avisar('Link copiado.', 'sucesso'));
      const ver = el('a', 'btn-secondary', 'Ver como o paciente'); ver.href = url; ver.target = '_blank'; ver.rel = 'noopener';
      const enc = el('button', 'btn-secondary exe-perigo', 'Encerrar'); enc.type = 'button';
      enc.onclick = () => encerrarPrograma(g);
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
    const det = el('details', 'exe-pcard-det'); det.appendChild(el('summary', '', 'Descrição e exercícios do programa'));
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
    const execs = itens.flatMap((i) => (i.exercicios_execucoes || []).map((e) => ({ ...e, nome: i.exercicios_biblioteca?.nome || 'Exercício' })));
    const queixaPorDia = new Map((g._queixa || []).map((q) => [q.dia, Number(q.eva)]));
    const periodo = el('select', 'exe-acomp-periodo');
    periodo.setAttribute('aria-label', 'Período da evolução');
    [7, 14].forEach((n) => { const o = el('option', '', n + ' dias'); o.value = n; periodo.appendChild(o); });
    const evo = el('section', 'exe-acomp-evolucao');
    const tituloEvo = el('div', 'exe-acomp-evo-topo');
    tituloEvo.append(el('h4', '', 'Evolução do programa'), periodo);
    const resumo = el('div');
    const fim = new Date(hoje + 'T12:00:00Z');
    const porDia = agruparSessoes(itens);
    const renderEvolucao = () => {
      let previstas = 0, registradas = 0, iniciadas = 0;
      const pontos = [];
      for (let i = Number(periodo.value) - 1; i >= 0; i--) {
        const data = new Date(Number(fim) - i * 864e5);
        const iso = data.toISOString().slice(0, 10);
        const execDia = execs.filter((e) => e.dia === iso);
        const { concluidas: sessoes, iniciadas: parciais } = resumoSessoes(porDia.get(iso), itens.length);
        iniciadas += parciais;
        if (ativo && iso >= isoDia(new Date(g.criado_em)) && dias.includes(data.getUTCDay())) {
          previstas += vez;
          registradas += Math.min(vez, sessoes);
        } else if (!ativo) {
          registradas += sessoes;
        }
        const medidas = execDia.filter((e) => e.eva != null && Number(e.eva) >= 0 && Number(e.eva) <= 10);
        pontos.push({ iso, sessoes, valor: medidas.length ? medidas.reduce((s, e) => s + Number(e.eva), 0) / medidas.length : null, queixa: queixaPorDia.has(iso) ? queixaPorDia.get(iso) : null });
      }
      const ultima = pontos.filter((p) => p.valor !== null).at(-1);
      const ultimaQueixa = pontos.filter((p) => p.queixa !== null).at(-1);
      const retorno = (g.exercicios_retornos || [])[0];
      const indicadores = el('div', 'exe-acomp-indicadores');
      indicadores.append(
        stat('Sessões concluídas', previstas ? registradas + ' de ' + previstas : String(registradas)),
        stat('Sessões iniciadas (incompletas)', String(iniciadas)),
        stat('Último retorno', retorno ? horaMsg(retorno.criado_em) : 'Sem retorno'),
        stat('Dor da queixa no dia a dia', ultimaQueixa ? formatarEva(ultimaQueixa.queixa) + ' / 10' : 'Sem registro', ultimaQueixa ? 'em ' + dataCurta(ultimaQueixa.iso).slice(0, 5) : ''),
        stat('Dor nos exercícios (última média)', ultima ? formatarEva(ultima.valor) + ' / 10' : 'Sem registro')
      );
      const atividade = el('div', 'exe-acomp-atividade');
      atividade.appendChild(el('h4', '', 'Atividade recente'));
      const sessoesRecentes = new Map();
      const datas = new Set(pontos.map((p) => p.iso));
      for (const e of execs) {
        if (!datas.has(e.dia)) continue;
        const chave = e.dia + ':' + e.sessao;
        const sessao = sessoesRecentes.get(chave) || { dia: e.dia, numero: e.sessao, hora: '', evas: [], pior: null };
        if (e.registrada_em && e.registrada_em > sessao.hora) sessao.hora = e.registrada_em;
        if (e.eva !== null && e.eva !== undefined) {
          sessao.evas.push(Number(e.eva));
          if (Number(e.eva) > 0 && (!sessao.pior || Number(e.eva) > sessao.pior.eva)) sessao.pior = { nome: e.nome, eva: Number(e.eva) };
        }
        sessoesRecentes.set(chave, sessao);
      }
      const recentes = Array.from(sessoesRecentes.values()).sort((a, b) => b.dia.localeCompare(a.dia) || b.numero - a.numero).slice(0, 3);
      for (const s of recentes) {
        const hora = s.hora ? new Date(s.hora).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' }) : 'Horário não registrado';
        const eva = s.evas.length ? 'EVA média ' + formatarEva(s.evas.reduce((a, b) => a + b, 0) / s.evas.length) : 'EVA sem registro';
        const feitos = porDia.get(s.dia)?.get(s.numero)?.size || 0;
        const status = feitos === itens.length ? 'Concluído' : 'Iniciado';
        const detalhe = el('p', '', dataCurta(s.dia) + ' · ' + hora + ' · Sessão ' + s.numero + ' · ' + eva + ' · ');
        detalhe.append(el('strong', '', status), document.createTextNode(' · ' + feitos + ' de ' + itens.length + ' exercícios'));
        if (s.pior) detalhe.append(document.createTextNode(' · Mais doeu: '), el('strong', 'exe-pior', s.pior.nome + ' (EVA ' + s.pior.eva + ')'));
        atividade.append(detalhe);
      }
      if (!recentes.length) atividade.append(el('p', 'exe-nota', 'Nenhuma sessão registrada no período.'));
      resumo.replaceChildren(indicadores, graficoEva(pontos), dorPorExercicio(execs.filter((e) => datas.has(e.dia))), atividade);
      motion(resumo, [{ opacity: .55, transform: 'translateY(4px)' }, { opacity: 1, transform: 'none' }], { duration: 190 });
    };
    periodo.onchange = renderEvolucao;
    renderEvolucao();
    evo.append(tituloEvo, resumo);
    det.appendChild(corpo); clinico.append(evo, det);
    const chat = conversa(g, ativo);
    chat.open = true;
    card.append(clinico, chat);
    return card;
  }

  /* Quais exercícios provocaram mais dor durante a execução no período */
  function dorPorExercicio(execs) {
    const box = el('section', 'exe-acomp-dorex');
    box.appendChild(el('h4', '', 'Dor durante cada exercício'));
    const porNome = new Map();
    execs.forEach((e) => {
      if (e.eva == null || Number(e.eva) < 0 || Number(e.eva) > 10) return;
      const r = porNome.get(e.nome) || { nome: e.nome, soma: 0, n: 0, max: 0 };
      r.soma += Number(e.eva); r.n++; r.max = Math.max(r.max, Number(e.eva));
      porNome.set(e.nome, r);
    });
    const lista = [...porNome.values()].map((r) => ({ ...r, media: r.soma / r.n })).sort((a, b) => b.media - a.media || b.max - a.max);
    if (!lista.length) { box.appendChild(el('p', 'exe-nota', 'Sem dor registrada nos exercícios no período.')); return box; }
    const ul = el('ul', 'exe-dorex-lista');
    lista.forEach((r, i) => {
      const li = el('li', i === 0 && r.media > 0 ? 'pior' : '');
      const barra = el('span', 'exe-dorex-barra'); barra.style.setProperty('--v', String(r.media / 10));
      barra.setAttribute('aria-hidden', 'true');
      li.append(el('span', 'exe-dorex-nome', r.nome), barra,
        el('span', 'exe-dorex-valor', 'média ' + formatarEva(r.media) + ' · máx. ' + r.max + ' · ' + r.n + (r.n === 1 ? ' registro' : ' registros')));
      ul.appendChild(li);
    });
    box.appendChild(ul);
    return box;
  }

  function graficoEva(pontos) {
    const box = el('section', 'exe-acomp-grafico');
    box.appendChild(el('h4', '', 'Dor autorrelatada (EVA)'));
    if (!pontos.some((p) => p.valor !== null || p.queixa !== null)) {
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
    svg.setAttribute('aria-label', 'Dor da queixa no dia a dia e média da dor durante os exercícios, de 0 a 10. Valores na lista por data.');
    const legenda = el('div', 'exe-eva-legenda');
    legenda.append(el('span', 'queixa', 'Queixa no dia a dia'), el('span', 'programa', 'Média nos exercícios'));
    box.appendChild(legenda);
    const x = (i) => 34 + i * 420 / (pontos.length - 1);
    const y = (v) => 130 - v * 11;
    for (let v = 0; v <= 10; v += 2) {
      desenhar('line', { x1: 30, y1: y(v), x2: 462, y2: y(v), class: 'exe-eva-grade' });
      desenhar('text', { x: 5, y: y(v) + 4 }, v);
    }
    const lista = el('details', 'exe-acomp-valores');
    lista.appendChild(el('summary', '', 'Ver valores por data'));
    const dias = el('ul');
    pontos.forEach(({ iso, queixa }, i) => {
      if (queixa === null) return;
      const anterior = pontos[i - 1]?.queixa;
      if (anterior != null) desenhar('line', { x1: x(i - 1), y1: y(anterior), x2: x(i), y2: y(queixa), class: 'exe-eva-traco queixa' });
      desenhar('rect', { x: x(i) - 4.2, y: y(queixa) - 4.2, width: 8.4, height: 8.4, rx: 2, class: 'exe-eva-ponto queixa' });
    });
    pontos.forEach(({ iso, valor, queixa }, i) => {
      if (pontos.length === 7 || (i % 3 === 0 && i < pontos.length - 2) || i === pontos.length - 1) {
        desenhar('text', { x: x(i), y: 151, 'text-anchor': 'middle' }, dataCurta(iso).slice(0, 5));
      }
      dias.appendChild(el('li', '', dataCurta(iso) + ' · queixa ' + (queixa === null ? 'sem registro' : formatarEva(queixa)) + ' · exercícios ' + (valor === null ? 'sem registro' : formatarEva(valor))));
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
      if (!novas.length || !det.isConnected || !det.open || !telaAtiva()) return;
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
        ev.preventDefault(); const texto = ta.value.trim(); if (!texto || enviando.has(chave) || contexto !== paciente?.id || !telaAtiva() || !form.isConnected) return;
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

  /* ---------------- Aviso "exercício concluído" abre direto o programa do paciente ---------------- */
  async function abrirNotificacao(pacienteId, programaId) {
    await iniciar();
    const select = $('acr_paciente_select');
    if (!select || !telaAtiva()) return false;
    if (!Array.from(select.options).some((o) => o.value === pacienteId)) return false;
    if (await window.definirPacienteContexto?.(pacienteId) === false) return false;
    if (!telaAtiva()) return false;
    programaNotificado = programaId || null;
    select.value = pacienteId;
    paciente = null; // força recarregar mesmo se já era o paciente aberto
    aoTrocarPaciente();
    return true;
  }

  /* ---------------- Ciclo de vida da aba ---------------- */
  async function iniciar() {
    if (!$('acr_paciente_select')) return;
    if (iniciado) { await preencherPacientes(); return; }
    iniciado = true;
    if (!sb()) { avisar('Conexão com o banco indisponível.', 'erro'); return; }
    $('acr_paciente_select').addEventListener('change', aoTrocarPaciente);
    $('acr_prog').onchange = mostrarPrograma;
    $('acr_ver_todos').onclick = verTodos;
    await preencherPacientes();
  }
  document.addEventListener('kinesys:tela-ativada', (e) => { if (e.detail?.id === TELA) iniciar(); });
  document.addEventListener('kinesys:tela-desativada', (e) => {
    if (e.detail?.id !== TELA) return;
    revisao++;
    programas = [];
    $('acr_progs')?.replaceChildren();
  });
  document.addEventListener('kinesys:tela-ativada', (e) => {
    if (e.detail?.id !== 'tela_login') return;
    paciente = null; programas = []; rascunhos.clear(); programaNotificado = null;
  });
  window.KineSysAcompanhamentoRemoto = Object.freeze({ iniciar, abrirNotificacao });
})();
