'use strict';
// Radar responde à queixa com a tela completa da Avaliação (20/12/2026): o resumo do exame (evaluation_workspace)
// redesenhava a si mesmo num laço por quadro e reiniciava sem fim o timer do Radar — a teia nunca aparecia.
const fs=require('node:fs');
const assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const {chromium}=require(process.env.PLAYWRIGHT_CORE_MODULE||'playwright-core');
const ler=arquivo=>fs.readFileSync(arquivo,'utf8').replace(/\r\n/g,'\n');

(async()=>{
 const chrome=process.env.CHROME_BIN||execFileSync('which',['google-chrome'],{encoding:'utf8'}).trim();
 const browser=await chromium.launch({headless:true,executablePath:chrome});
 try{
  const page=await browser.newPage({viewport:{width:1280,height:900}});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',route=>route.abort());
  await page.setContent('<meta name="viewport" content="width=device-width, initial-scale=1"><body class="ks-design-ready"><section id="tela_avaliacao" class="tela ativa">'+ler('screens/tela_avaliacao.html')+'</section></body>');
  const cssEager=[...ler('index.html').matchAll(/<link\s+rel="stylesheet"\s+href="([^"?]+)(?:\?[^\"]*)?"/g)].map(m=>m[1]).filter(file=>fs.existsSync(file));
  const cssClinico=['styles/design_clinical.css','styles/design_clinical_direction-1.17.0.css','styles/design_evaluation_workspace-1.18.0.css','styles/design_evaluation_context-1.18.3.css','styles/avaliacao_experiencia-1.22.0.css','styles/clinical_reasoning_hma-3.0.0.css','styles/radar_clinico_focus-3.0.0.css'];
  for(const css of [...cssEager,...cssClinico])await page.addStyleTag({content:ler(css)});
  await page.evaluate(()=>{window.coletarContextoClinico=()=>({idade:67,sexo:'feminino'});window.agendarAutosaveKineSys=()=>{};});
  const core=ler('src/core/script-1.18.0.js'),helpers=ler('src/patient/patient_form_helpers_core-1.0.0.js');
  const inicio=core.lastIndexOf('(function () {',core.indexOf('var VERSAO_MOTOR_HMA')),fim=core.indexOf('/* ==========================================================================',inicio);
  for(const codigo of [core.slice(core.indexOf('function kinesysDividirClausulasHMA'),core.indexOf('function confirmarLeituraHMAKineSys')),helpers.slice(helpers.indexOf('function removerAcentos'),helpers.indexOf('function obterTextoExibicao')),core.slice(core.indexOf('const TERMOS_REGIAO_ESTRITOS'),core.indexOf('function analisarPadroesIrradiacao')),core.slice(core.indexOf('function trechoDesdeUltimaQuebraNegacao'),core.indexOf('function detectarAlertasTextuaisHMA')),core.slice(inicio,fim)])await page.addScriptTag({content:codigo});
  // Mesma montagem do motor usada pela auditoria (tools/auditoria-radar/motor.cjs), mais o painel de contexto.
  const {ARQUIVOS}=require('../tools/auditoria-radar/motor.cjs');
  for(const arquivo of ['src/clinical/evaluation_workspace-1.17.0.js','src/core/html_escape-1.0.0.js','src/clinical/clinical_language_rules-1.0.0.js','src/clinical/evaluation_context_panels-1.18.3.js',...ARQUIVOS])await page.addScriptTag({content:ler(arquivo)});
  const qp=page.locator('#ks_queixa_principal_linha [data-queixa-texto]');
  const entrevista=page.locator('#ks30_entrevista');
  const n=await page.evaluate(async()=>{const el=document.getElementById('subtela_mapeamento');let k=0;const mo=new MutationObserver(m=>k+=m.length);mo.observe(document.getElementById('tela_avaliacao'),{attributes:true,childList:true,subtree:true});await new Promise(r=>setTimeout(r,2000));mo.disconnect();return k;});
  const t0=Date.now();await qp.fill('Dor no ombro');let ok=true;try{await page.waitForFunction(()=>/Pergunta \d/.test(document.querySelector('#ks30_entrevista')?.innerText||''),null,{timeout:6000,polling:20});}catch(e){ok=false}
  const t1=Date.now();await qp.fill('Dor na escápula');let ok2=true;try{await page.waitForFunction(()=>/escápula/.test(document.querySelector('#ks30_entrevista')?.innerText||''),null,{timeout:6000,polling:20});}catch(e){ok2=false}
  assert(n<200,'tela da Avaliação em laço de mutações: '+n+' em 2s parado');
  assert(ok,'Radar não apareceu após digitar a queixa');assert(ok2,'Radar não atualizou ao trocar a queixa');
  assert(t1-t0<2000,'Radar lento: '+(t1-t0)+'ms');assert.deepEqual(errors,[]);
  console.log('Radar atualiza com a tela completa da Avaliação ('+(t1-t0)+'ms), sem laço de mutações ('+n+' em 2s) OK.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1);});
