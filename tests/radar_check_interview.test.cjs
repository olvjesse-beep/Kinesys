'use strict';
// Perguntas dirigidas com check: pré-marcação pela QP, clique registra opções, hipóteses mudam (19/12/2026).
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
  for(const arquivo of ['src/core/html_escape-1.0.0.js','src/clinical/clinical_language_rules-1.0.0.js','src/clinical/evaluation_context_panels-1.18.3.js',...ARQUIVOS])await page.addScriptTag({content:ler(arquivo)});
  const qp=page.locator('#ks_queixa_principal_linha [data-queixa-texto]');
  const entrevista=page.locator('#ks30_entrevista');

  // 1) QP pré-marca as opções correspondentes
  await qp.fill('Dor na parte medial do joelho há 6 meses, sem trauma, piora ao agachar');
  await page.waitForFunction(()=>document.querySelector('#ks30_entrevista .ks30-check-pergunta'));
  const marcada=id=>entrevista.locator(`[data-check="${id.split('|')[0]}"] [data-opcao="${id.split('|')[1]}"]`);
  assert.equal(await marcada('check:joelho:local|medial').getAttribute('aria-pressed'),'true');
  assert.equal(await marcada('check:joelho:inicio|gradual').getAttribute('aria-pressed'),'true');
  assert.equal(await marcada('check:joelho:inicio|entorse').getAttribute('aria-pressed'),'false');
  assert.equal(await entrevista.locator('.ks30-check-opcao.is-qp').count()>=2,true,'opções da QP sinalizadas');
  assert.equal(await entrevista.locator('[data-check="check:joelho:inicio"] .ks30-check-opcao').count(),7);
  // localização não é perguntada de novo em texto livre
  assert.equal(/onde exatamente/i.test(await entrevista.innerText()),false);
  if(process.env.RADAR_SCREENSHOT_DIR)await entrevista.screenshot({path:process.env.RADAR_SCREENSHOT_DIR+'/check-desktop.png'});

  // 2) marcar "Agarra / prende" registra opções e a hipótese meniscal passa a citar a entrevista
  await marcada('check:joelho:mecanicos|agarramento').click();
  await page.waitForFunction(()=>window.KineSysContextoAnamnese.respostasRadar().some(r=>r.id==='check:joelho:mecanicos'));
  const resposta=await page.evaluate(()=>window.KineSysContextoAnamnese.respostasRadar().find(r=>r.id==='check:joelho:mecanicos'));
  assert.deepEqual(resposta.opcoes,['agarramento']);
  assert.match(resposta.resposta,/Agarra/);
  await page.waitForFunction(()=>document.querySelector('[data-check="check:joelho:mecanicos"] [data-opcao="agarramento"]')?.getAttribute('aria-pressed')==='true');
  const plano=await page.evaluate(()=>window.KineSysMotorClinico3.ultimoPlano);
  const menisco=plano.hipoteses.find(h=>h.id==='meniscal_traumatica');
  assert(menisco&&menisco.aFavor.some(t=>/entrevista: agarra/.test(t)),'resposta do check entra como evidência');
  assert.equal(await page.locator('#paciente_hma').inputValue(),'','check não escreve na HMA');

  // 3) opção exclusiva "Nenhum" limpa as demais; tocar de novo desmarca
  await marcada('check:joelho:mecanicos|nenhum').click();
  await page.waitForFunction(()=>JSON.stringify(window.KineSysContextoAnamnese.respostasRadar().find(r=>r.id==='check:joelho:mecanicos')?.opcoes)==='["nenhum"]');
  await marcada('check:joelho:mecanicos|nenhum').click();
  await page.waitForFunction(()=>!window.KineSysContextoAnamnese.respostasRadar().some(r=>r.id==='check:joelho:mecanicos'));

  // 4) celular: opções visíveis, sem rolagem horizontal
  await page.setViewportSize({width:390,height:844});
  await page.waitForTimeout(300);
  const largura=await page.evaluate(()=>{const e=document.getElementById('ks30_entrevista');return {w:e.getBoundingClientRect().width,s:e.scrollWidth};});
  assert(largura.w>0&&largura.s<=largura.w+1,'sem estouro horizontal no celular');
  if(process.env.RADAR_SCREENSHOT_DIR)await entrevista.screenshot({path:process.env.RADAR_SCREENSHOT_DIR+'/check-mobile.png'});
  assert.deepEqual(errors,[]);
  console.log('Check: QP pré-marca, clique registra opções sem tocar na HMA, hipótese cita a entrevista, exclusiva e desmarcar, celular sem estouro OK.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
