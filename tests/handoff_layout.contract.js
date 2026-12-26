'use strict';

const fs = require('fs');
const path = require('path');
const assert = require('assert');

const ROOT = process.cwd();
const rootFiles = fs.readdirSync(ROOT, { withFileTypes: true })
  .filter(entry => entry.isFile())
  .map(entry => entry.name)
  .sort();

// .htaccess faz parte da entrega de produção do KineSys (cache/headers/fallback)
// e já existe na main. O contrato continua impedindo retorno de JS/CSS soltos à raiz.
// AGENTS.md, câmera do iPhone, instalação web e cópias antigas foram incorporados depois; nada além disso pode entrar.
const expectedRootFiles = [
  '.htaccess',
  'AGENTS.md',
  'DESIGN.md',
  'PRODUCT.md',
  'camera.html',
  'credito_cliente-1.19.0.js',
  'default.php',
  'design-qa.md',
  'design_base.css',
  'financeiro-1.19.0.js',
  'index.html',
  'manifest.webmanifest',
  'recuperar-acesso.html',
  'script-1.18.0.js'
].sort();

assert.deepStrictEqual(
  rootFiles,
  expectedRootFiles,
  `A raiz do KineSys deve permanecer limitada aos arquivos documentados neste contrato. Atual: ${rootFiles.join(', ')}`
);

const rootRuntime = rootFiles.filter(name => /\.(?:js|css)$/i.test(name));
// As quatro cópias antigas existem, mas nenhuma página pode carregá-las: o app usa src/ e styles/.
for (const pagina of ['index.html', 'camera.html', 'recuperar-acesso.html']) {
  const conteudo = fs.readFileSync(path.join(ROOT, pagina), 'utf8');
  for (const nome of rootRuntime) {
    assert.ok(!new RegExp(`(?:src|href)=["'](?:\\./|/)?${nome.replace(/\./g, '\\.')}`, 'i').test(conteudo), `${pagina} não pode carregar ${nome} da raiz`);
  }
}

const requiredPaths = [
  'src/core/script-1.18.0.js',
  'src/ui/screen_loader-1.25.0.js',
  'src/ui/menu_dropdown-1.0.0.js',
  'src/agenda/agenda-1.20.0.js',
  'src/auth/login_access-1.18.0.js',
  'src/admin/team_management_core-1.0.0.js',
  'src/patient/patient_data_normalization_core-1.0.0.js',
  'src/patient/patient_form_helpers_core-1.0.0.js',
  'src/patient/prontuario_export.js',
  'src/patient/prontuario_export_impl.js',
  'src/finance/financeiro_workspace-1.20.1.js',
  'src/clinical/clinical_reasoning_hma-3.0.0.js',
  'src/clinical/clinical_reasoning_shoulder-3.1.0.js',
  'src/clinical/clinical_reasoning_elbow-3.1.0.js',
  'src/clinical/clinical_reasoning_wrist-3.1.0.js',
  'src/clinical/clinical_reasoning_cervical-3.1.0.js',
  'src/clinical/clinical_engine-1.17.0.js',
  'src/clinical/clinical_region_loader-1.0.0.js',
  'src/clinical/cirurgias-1.18.0.js',
  'styles/design_base.css',
  'styles/design_polish.css',
  'styles/design_experience.css',
  'assets/timbrado-fisiofix.png',
  'docs/HANDOFF_ARCHITECTURE.md'
];

for (const rel of requiredPaths) {
  assert.ok(fs.existsSync(path.join(ROOT, rel)), `Path crítico ausente: ${rel}`);
}

const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
assert.ok(html.includes('src/core/script-1.18.0.js'), 'index.html deve carregar o core pelo path organizado');
assert.ok(html.includes('src/ui/screen_loader-1.25.0.js'), 'index.html deve carregar o screen loader pelo path organizado');
assert.ok(html.includes('src/auth/login_access-1.18.0.js'), 'index.html deve carregar o login pelo path organizado');
assert.ok(html.includes('styles/design_base.css'), 'index.html deve carregar estilos pelo diretório styles');
assert.ok(!/<script[^>]+src=["']script-1\.18\.0\.js/i.test(html), 'index.html não pode regressar para script core na raiz');
assert.ok(!/<link[^>]+href=["']design_base\.css/i.test(html), 'index.html não pode regressar para CSS na raiz');

const loader = fs.readFileSync(path.join(ROOT, 'src/ui/screen_loader-1.25.0.js'), 'utf8');
assert.ok(loader.includes('src/agenda/agenda-1.20.0.js'), 'Screen loader deve usar path organizado da Agenda');
assert.ok(loader.includes('src/clinical/clinical_region_loader-1.0.0.js'), 'Screen loader deve usar path organizado do loader clínico regional');
assert.ok(loader.includes('styles/agenda_referencia-1.20.0.css'), 'Screen loader deve usar path organizado de CSS lazy');

const regionLoader = fs.readFileSync(path.join(ROOT, 'src/clinical/clinical_region_loader-1.0.0.js'), 'utf8');
assert.ok(regionLoader.includes('src/clinical/clinical_reasoning_shoulder-3.1.0.js'), 'Loader clínico regional deve usar path organizado do Motor Clínico de ombro');

const designBase = fs.readFileSync(path.join(ROOT, 'styles/design_base.css'), 'utf8');
for (const [, alvo] of designBase.matchAll(/url\(["']?(?!data:|https?:|#)([^"')?#]+)/g)) {
  assert.ok(fs.existsSync(path.join(ROOT, 'styles', alvo)), `Asset relativo do design_base inexistente a partir de styles: ${alvo}`);
}
assert.ok(fs.readFileSync(path.join(ROOT, 'src/reports/report_ui_helpers_core-1.0.0.js'), 'utf8').includes('assets/timbrado-fisiofix.png'), 'Timbre dos documentos deve vir de assets/');

console.log('KineSys handoff layout contract: OK');
