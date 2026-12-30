'use strict';
// Carrega o Motor Clínico 3 real (HMA → regiões, hipóteses, exame e perguntas) num sandbox vm, sem navegador,
// banco ou rede. Mesma montagem de tests/radar_interview_300k.cjs, reutilizável pelos workers da auditoria.
// Uso: const m = carregarMotor(); const plano = m.plano('Dor no joelho...'); const qs = m.perguntas(plano);
const fs = require('node:fs'), vm = require('node:vm');
const { resolve } = require('node:path');

const ARQUIVOS = [
  'database/mapeamento_clinico.js',
  'database/regioes/ombro-ext-1.0.0.js',
  'database/regioes/cotovelo-ext-1.0.0.js',
  'database/regioes/punho_mao-ext-1.0.0.js',
  'database/regioes/joelho-ext-1.0.0.js',
  'database/regioes/quadril-ext-1.0.0.js',
  'database/regioes/tornozelo_pe-ext-1.0.0.js',
  'database/regioes/coluna_toracica-ext-1.0.0.js',
  'src/clinical/clinical_vocabulario_paciente-1.0.0.js',
  'src/clinical/clinical_semantic_graph-1.0.0.js',
  'database/clinical_evidence_profiles-1.0.0.js',
  'src/clinical/clinical_evidence_reasoning-1.0.0.js',
  'database/condicoes_ampliadas-1.0.0.js',
  'database/perfil_paciente_condicoes-1.0.0.js',
  'database/perguntas_check-1.0.0.js',
  'database/perguntas_teia-1.0.0.js',
  'database/entrevista_clinica-1.0.0.js',
  'database/pos_operatorio_fases-1.0.0.js',
  'src/clinical/pos_operatorio-1.0.0.js',
  'src/clinical/clinical_reasoning_hma-3.0.0.js',
  'src/clinical/clinical_reasoning_shoulder-3.1.0.js',
  'src/clinical/clinical_reasoning_elbow-3.1.0.js',
  'src/clinical/clinical_reasoning_cervical-3.1.0.js',
  'src/clinical/clinical_reasoning_wrist-3.1.0.js',
];

function carregarMotor({ raiz = resolve(__dirname, '..', '..'), core = 'src/core/script-1.18.0.js' } = {}) {
  const ler = (p) => fs.readFileSync(resolve(raiz, p), 'utf8').replace(/\r\n/g, '\n');
  let hmaAtual = '', cadastroAtual = {}, respostasAtuais = [];
  const ambiente = { console: { log() {}, warn() {}, error() {}, info() {} }, setTimeout: () => 0, clearTimeout() {}, coletarContextoClinico: () => ({ ...cadastroAtual }),
    document: { readyState: 'loading', addEventListener() {}, querySelectorAll: () => [],
      getElementById: (id) => (id === 'paciente_hma' ? { value: hmaAtual } : id === 'paciente_nome' ? { value: 'Caso sintético' } : null) } };
  ambiente.window = ambiente;
  ambiente.KineSysContextoAnamnese = { respostasRadar: () => respostasAtuais.map((r) => ({ contexto: JSON.stringify([['Caso sintético'], hmaAtual, []]), ...r })), registrarRadar: () => true, excluirRadar: () => true };
  vm.createContext(ambiente);
  const codigo = ler(core);
  const inicioMotor = codigo.lastIndexOf('(function () {', codigo.indexOf('var VERSAO_MOTOR_HMA'));
  const fimMotor = codigo.indexOf('/* ==========================================================================', inicioMotor);
  if (inicioMotor < 0 || fimMotor <= inicioMotor) throw new Error('motor HMA não encontrado em ' + core);
  const segmento = (a, b) => { const i = codigo.indexOf(a), f = codigo.indexOf(b, i); if (i < 0 || f <= i) throw new Error('âncora alterada: ' + a); vm.runInContext(codigo.slice(i, f), ambiente); };
  segmento('function kinesysDividirClausulasHMA', 'function confirmarLeituraHMAKineSys');
  const helper = ler('src/patient/patient_form_helpers_core-1.0.0.js');
  vm.runInContext(helper.slice(helper.indexOf('function removerAcentos'), helper.indexOf('function obterTextoExibicao')), ambiente);
  segmento('const TERMOS_REGIAO_ESTRITOS', 'function analisarPadroesIrradiacao');
  segmento('function trechoDesdeUltimaQuebraNegacao', 'function detectarAlertasTextuaisHMA');
  vm.runInContext(codigo.slice(inicioMotor, fimMotor), ambiente);
  for (const arquivo of ARQUIVOS) vm.runInContext(ler(arquivo), ambiente, { filename: arquivo });
  const perguntasDisponiveis = ambiente.KineSysMotorClinico3 && ambiente.KineSysMotorClinico3.perguntasDisponiveis;
  if (typeof perguntasDisponiveis !== 'function') throw new Error('Motor 3 sem perguntasDisponiveis');
  return {
    // cadastro = o que coletarContextoClinico() entrega na tela: { idade, ocupacao, esporte, mecanismo, comorbidades, fatoresPiora, ... }
    // respostas = [{ id: 'check:joelho:mecanicos', opcoes: ['agarramento'] }] (simula o que foi marcado na tela)
    plano(hma, cadastro = {}, respostas = []) { hmaAtual = String(hma); cadastroAtual = cadastro || {}; respostasAtuais = respostas || []; const p = ambiente.gerarPlanoClinicoHMAKineSys(); if (hmaAtual !== String(hma)) throw new Error('HMA alterada pelo motor'); return p; },
    perguntas: (plano) => perguntasDisponiveis(plano),
    perguntasCheck: (plano) => ambiente.KineSysMotorClinico3.perguntasCheck(plano),
    teia: (plano) => ambiente.KineSysMotorClinico3.teia(plano),
    banco: () => vm.runInContext('BANCO_MAPEAMENTO_CLINICO', ambiente),
    ambiente,
  };
}

// Resumo estável de um plano (para comparar versões do motor e para os invariantes da auditoria).
function resumoPlano(p, perguntas) {
  const ids = (l) => (Array.isArray(l) ? l : []).map((x) => x && (x.id || x.texto || x.nome) || '').filter(Boolean);
  return {
    regioes: ids(p && p.regioes),
    hipoteses: (p && p.hipoteses || []).map((h) => (h.regiaoId || '') + ':' + h.id),
    testes: (p && p.exame && p.exame.testesPrioritarios || []).map((t) => (t.natureza || '') + ':' + (t.texto || t.id || '')),
    criterios: (p && p.exame && p.exame.criteriosPrioritarios || []).map((t) => (t.natureza || '') + ':' + (t.texto || t.id || '')),
    perguntas: (perguntas || []).map((q) => q.id),
    alertas: (p && p.hmaResultado && p.hmaResultado.alertas || []).map((a) => a.nome),
  };
}

module.exports = { carregarMotor, resumoPlano, ARQUIVOS };
