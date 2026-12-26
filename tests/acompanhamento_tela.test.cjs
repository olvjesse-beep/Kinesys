'use strict';
/* Aba Acompanhamento remoto em DOM real, com dados sintéticos: lista, contexto, conversa,
   leitura das mensagens, respostas atrasadas e falhas de consulta. */
const assert = require('assert'), fs = require('fs');
const { JSDOM } = require(process.env.JSDOM_MODULE || 'jsdom');
const ler = (p) => fs.readFileSync(p, 'utf8');
const pausa = (ms) => new Promise((r) => setTimeout(r, ms));
const dia = (k) => new Date(Date.now() - k * 864e5).toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
const programa = (id, pac, nome, dias, extra = {}) => ({
  id, paciente_id: pac, titulo: 'Programa ' + id, token: 'a'.repeat(24), ativo: true, valido_ate: null, vezes_dia: 1, dias_semana: [0, 1, 2, 3, 4, 5, 6],
  criado_em: new Date(Date.now() - 20 * 864e5).toISOString(), pacientes: { nome }, exercicios_mensagens: [], exercicios_retornos: [],
  exercicios_programa_itens: [{ id: 'i' + id, ordem: 0, series: 3, repeticoes: '10', exercicios_biblioteca: { nome: 'Exercício de exemplo' }, exercicios_execucoes: dias.map((k) => ({ dia: dia(k), sessao: 1, eva: 0, registrada_em: new Date(Date.now() - k * 864e5).toISOString() })) }], ...extra,
});

(async () => {
  const dom = new JSDOM(`<!doctype html><body><section id="tela_acompanhamento" class="tela ativa">${ler('screens/tela_acompanhamento.html')}</section></body>`, { url: 'https://kinesys.test/', runScripts: 'outside-only', pretendToBeVisual: true });
  const w = dom.window, d = w.document, $ = (id) => d.getElementById(id);
  const banco = [
    programa('g1', 'p1', 'José Antônio', [0, 1], { exercicios_mensagens: [{ id: 'm1', autor: 'paciente', texto: '<b>Posso continuar?</b>', lido: false, criado_em: new Date().toISOString() }] }),
    programa('g2', 'p2', 'Dilson José', []),
    programa('g3', 'p3', 'Clara Exemplo', [2], { valido_ate: dia(3) }),
  ];
  const escritas = [], avisos = []; let falha = false, segurar = null;
  w._cliente = { from: (tabela) => {
    const f = {}; let op = 'select', corpo = null;
    const responder = async () => {
      const espera = segurar; segurar = null; if (espera) await espera;
      if (falha) return { data: null, error: { message: 'falha simulada' } };
      if (op !== 'select') { escritas.push([tabela, op, corpo, f]); return { data: { id: 'n1', autor_nome: 'Equipe de exemplo', criado_em: new Date().toISOString() }, error: null }; }
      return { data: JSON.parse(JSON.stringify(banco.filter((g) => !f.paciente_id || g.paciente_id === f.paciente_id))), error: null };
    };
    const q = { then: (a, b) => responder().then(a, b), eq: (c, v) => { f[c] = v; return q; }, in: (c, v) => { f[c] = v; return q; } };
    ['select', 'gte', 'order', 'limit', 'single'].forEach((k) => { q[k] = () => q; });
    ['insert', 'update', 'delete'].forEach((k) => { q[k] = (v) => { op = k; corpo = v; return q; }; });
    return q;
  } };
  w.eval('var _supabase=window._cliente;');
  w.mostrarToastKineSys = (m, t) => avisos.push([m, t]);
  w.definirPacienteContexto = async (id) => { w.localStorage.setItem('kinesys_paciente_contexto', id); w.KineSysAcompanhamento.sincronizarContexto(id); };
  let usuario = 'u1|c1';
  w.KineSysExercicios = { util: { isoDia: (x) => new Date(x).toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' }), dataCurta: (s) => s.split('-').reverse().join('/'), horaMsg: () => '01/01, 08:00', minutos: () => 5, textoItem: () => '3 × 10', miniatura: () => '', urlPaciente: (t) => 'https://kinesys.test/' + t, identidade: () => usuario, enviarWhats() {} }, programaInativado() {}, abrirParaEdicao() {} };
  w.eval(ler('src/exercicios/acompanhamento_tela-1.0.0.js'));
  const nomes = () => [...d.querySelectorAll('.aco-linha .aco-quem strong')].map((e) => e.textContent);
  const texto = () => $('aco_painel').textContent;

  // Lista: carregando ≠ vazio, vencido fora, mensagem nova primeiro.
  w.KineSysAcompanhamento.iniciar();
  assert.match($('aco_linhas').textContent, /Carregando/, 'não apresenta lista vazia enquanto consulta');
  await pausa(10);
  assert.deepStrictEqual(nomes(), ['José Antônio', 'Dilson José'], 'programa vencido não aparece como ativo');
  assert.match($('aco_linhas').textContent, /Sem treino em 7 dias/, 'sinaliza quem tinha sessões previstas e não registrou');
  $('aco_busca').value = 'jose'; $('aco_busca').oninput();
  assert.deepStrictEqual(nomes(), ['José Antônio', 'Dilson José'], 'busca ignora acento e prioriza início do nome');
  d.querySelector('[data-aco-filtro="parados"]').click();
  assert.deepStrictEqual(nomes(), ['Dilson José']);
  $('aco_busca').value = ''; d.querySelector('[data-aco-filtro="todos"]').click();

  // Detalhe: dor zero é medida; mensagens só ficam lidas depois de vistas na conversa.
  d.querySelector('.aco-linha').click(); await pausa(20);
  assert.strictEqual($('aco_vista_lista').hidden, true); assert.strictEqual($('aco_prog_t').textContent, 'Programa g1');
  assert.match(texto(), /0,0 \/ 10/, 'EVA zero é medida explícita, não ausência');
  assert.strictEqual($('aco_novas').textContent, '1');
  await pausa(1300);
  assert.strictEqual(escritas.length, 0, 'abrir a evolução não marca mensagem como lida');
  $('aco_aba_conversa').click();
  assert.ok(texto().includes('<b>Posso continuar?</b>') && !d.querySelector('#aco_painel b'), 'mensagem é texto, nunca HTML');
  await pausa(1300);
  assert.deepStrictEqual([escritas[0][0], escritas[0][1], [...escritas[0][3].id]], ['exercicios_mensagens', 'update', ['m1']]);
  assert.strictEqual($('aco_novas').hidden, true);

  // Falha ao enviar mantém o texto; duplo envio não duplica.
  const enviar = () => d.querySelector('.aco-form').dispatchEvent(new w.Event('submit', { cancelable: true }));
  const campo = d.querySelector('.aco-form textarea'); campo.value = 'Pode sim.'; campo.oninput();
  falha = true; enviar(); await pausa(10);
  assert.strictEqual(campo.value, 'Pode sim.'); assert.strictEqual(avisos.at(-1)[1], 'erro');
  falha = false; enviar(); enviar(); await pausa(10);
  assert.strictEqual(escritas.filter((e) => e[1] === 'insert').length, 1); assert.strictEqual(campo.value, '');

  // Resposta atrasada do paciente anterior não entra no atual.
  let soltar; segurar = new Promise((r) => { soltar = r; });
  w.definirPacienteContexto('p2'); await pausa(5);
  assert.ok(!texto().includes('Posso continuar'), 'troca de paciente limpa o conteúdo anterior');
  w.definirPacienteContexto('p1'); await pausa(10); soltar(); await pausa(10);
  assert.strictEqual($('aco_prog_t').textContent, 'Programa g1');

  // Erro de consulta não vira "nenhum programa".
  falha = true; await w.definirPacienteContexto('p2'); await pausa(10);
  assert.match(texto(), /Não foi possível carregar/); assert.doesNotMatch(texto(), /ainda não tem programa/);
  falha = false; $('aco_painel').querySelector('button').click(); await pausa(10);
  assert.strictEqual($('aco_prog_t').textContent, 'Programa g2');

  // Voltar fecha o contexto e mostra a lista; aviso abre o programa certo.
  $('aco_voltar').click(); await pausa(20);
  assert.strictEqual($('aco_vista_lista').hidden, false); assert.strictEqual(nomes().length, 2);
  assert.strictEqual(await w.KineSysAcompanhamento.abrirNotificacao('p1', 'g1'), true); await pausa(10);
  assert.strictEqual($('aco_prog_t').textContent, 'Programa g1');

  // Saída limpa os dados da tela.
  usuario = ''; d.dispatchEvent(new w.CustomEvent('kinesys:tela-ativada', { detail: { id: 'tela_login' } }));
  assert.strictEqual(texto(), ''); assert.strictEqual($('aco_linhas').textContent, '');
  dom.window.close();
  console.log('Acompanhamento remoto: lista, conversa, leitura, concorrência e falhas OK');
})().catch((e) => { console.error(e); process.exit(1); });
