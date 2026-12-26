'use strict';
const fs=require('fs');
const assert=require('assert');

const html=fs.readFileSync('index.html','utf8');
const core=fs.readFileSync('src/core/script-1.18.0.js','utf8');
const mod=fs.readFileSync('src/patient/patient_records_browse_core-1.0.0.js','utf8');
const design=fs.readFileSync('src/core/design_system-1.20.1.js','utf8');
const home=fs.readFileSync('src/home/home_detalhes-1.18.5.js','utf8');

for(const fn of ['renderizarTabelaProntuarios','filtrarPacientesSalvos','renderizarPacientesRecentesHome']){
  assert(!core.includes(`function ${fn}(`)&&!core.includes(`async function ${fn}(`),`declaração ${fn} permaneceu no monólito`);
  assert(mod.includes(`function ${fn}(`)||mod.includes(`async function ${fn}(`),`módulo perdeu ${fn}`);
  assert(mod.includes(`window.${fn} = ${fn};`),`API histórica ${fn} deve permanecer exposta via window`);
}

assert.match(mod,/typeof window\.renderProntuarioCardsKineSys === 'function'/,'fallback deve continuar delegando ao renderizador moderno quando disponível');
assert.match(mod,/return window\.renderProntuarioCardsKineSys\(filtro\)/,'filtro deve ser repassado ao renderizador moderno sem transformação');
assert.match(mod,/renderizador moderno de prontuários ainda não foi inicializado/,'aviso de fallback deve ser preservado');
assert.match(mod,/document\.getElementById\('input_busca_paciente'\)\?\.value \|\| ''/,'filtro histórico deve continuar lendo o campo de busca');
assert.match(mod,/await obterPacientesBasicos\(\)/,'recentes da Home devem continuar usando o índice leve de pacientes');
assert.match(mod,/lista\.slice\(-3\)\.reverse\(\)/,'fallback da Home deve continuar limitado aos 3 registros mais recentes');
assert.match(mod,/escapeHTML\(p\.dataCadastro\)/,'data do cadastro deve continuar escapada');
assert.match(mod,/escapeHTML\(p\.nome\)/,'nome deve continuar escapado');
assert.match(mod,/escapeHTML\(p\.profissao \|\| "-"\)/,'profissão deve continuar escapada');
assert.match(mod,/carregarPacienteParaEdicao\('\$\{escapeHTML\(p\.id\)\}'\)/,'ação Abrir deve continuar apontando para a API histórica de edição');
// Consultas somente leitura (histórico de agendamentos, avaliações e edições) foram pedidas em 10/2026.
assert.doesNotMatch(mod,/\.(?:insert|update|upsert|delete)\(\s*[\[{]|\.delete\(\)/,'browse de prontuários não pode gravar no banco');
assert.deepEqual([...new Set([...mod.matchAll(/_supabase\.(?:from|rpc)\('([^']+)'/g)].map(m=>m[1]))].sort(),['agendamentos','kinesys_historico_avaliacao'],'browse só pode ler o histórico de agendamentos e de edições');
assert.match(mod,/\.from\('agendamentos'\)[\s\S]{0,400}?clinica_id[\s\S]{0,400}?paciente_id|\.from\('agendamentos'\)[\s\S]{0,400}?paciente_id[\s\S]{0,400}?clinica_id/,'histórico deve filtrar paciente e clínica');
const listagem=mod.slice(mod.indexOf('async function renderizarPacientesRecentesHome('));assert.doesNotMatch(listagem.slice(0,listagem.indexOf('\n}')),/obterPacienteCompletoPorId/,'listagem não deve carregar prontuários clínicos completos');
assert.doesNotMatch(mod,/KineSysDataCache/,'browse não deve criar uma segunda política de cache');

assert.match(core,/if \(idTela === 'tela_buscar'\) renderizarTabelaProntuarios\(\)/,'navegação do core deve continuar consumindo a API histórica');
assert.doesNotMatch(core,/renderizarPacientesRecentesHome\(\)/,'core não deve consultar recentes ao navegar: a Home cuida da própria carga');
assert.match(html,/oninput="filtrarPacientesSalvos\(\)"/,'handler inline da busca de prontuários deve permanecer intacto');

const modulePos=html.indexOf('src/patient/patient_records_browse_core-1.0.0.js');
const corePos=html.indexOf('src/core/script-1.18.0.js');
const designPos=html.indexOf('src/core/design_system-1.20.1.js');
const homePos=html.indexOf('src/home/home_detalhes-1.18.5.js');
assert.ok(modulePos>=0&&modulePos<corePos,'módulo de browse deve carregar antes do core consumidor');
assert.ok(designPos>corePos&&homePos>corePos,'overrides modernos devem continuar carregando depois do fallback/core');
assert.match(design,/window\.renderizarTabelaProntuarios\s*=\s*async function/,'Design System ativo deve continuar substituindo a listagem fallback');
assert.match(design,/window\.filtrarPacientesSalvos\s*=\s*function/,'Design System ativo deve continuar substituindo o filtro fallback');
assert.match(home,/window\.renderizarPacientesRecentesHome\s*=\s*\(\)=>carregarAtendimentosHojeDetalhes\(\)/,'Home Detalhes deve continuar substituindo o fallback de recentes');
assert.match(html,/core_mod=20260911-phase4[a-z]+-r\d+/,'cache-bust do monólito deve avançar para 4L');

console.log('Core Modularization Phase 4L: patient records browse fallbacks extracted while later Design System/Home overrides remain authoritative.');
