'use strict';
// Teia de decisão do Radar: perguntas com check uma por vez, caminho clicável e direcionamento com testes (19/12/2026).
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

  // Teia de decisão (19/12/2026): uma pergunta por vez; o que a QP já respondeu vira passo do caminho (clicável para corrigir).
  const opcao=id=>entrevista.locator(`[data-check="${id.split('|')[0]}"] [data-opcao="${id.split('|')[1]}"]`);
  const abrirPergunta=async id=>{ // pergunta atual, reaberta pelo caminho ou em "Responder fora de ordem"
    if(await entrevista.locator(`[data-check="${id}"]`).first().isVisible().catch(()=>false))return;
    const passo=entrevista.locator(`[data-teia-voltar="${id}"]`);
    if(await passo.count()){await passo.click();await page.waitForFunction(i=>document.querySelector(`#ks30_entrevista [data-check="${i}"]`),id);return;}
    await entrevista.locator('.ks30-teia-outras summary').first().click();
  };

  // 1) QP pré-marca: local medial e início gradual aparecem como passos do caminho, com etiqueta QP
  await qp.fill('Dor na parte medial do joelho há 6 meses, sem trauma, piora ao agachar');
  await page.waitForFunction(()=>document.querySelector('#ks30_entrevista .ks30-teia-caminho'));
  assert.match(await entrevista.locator('[data-teia-voltar="check:joelho:local"]').innerText(),/Medial/i);
  assert.match(await entrevista.locator('[data-teia-voltar="check:joelho:inicio"]').innerText(),/Gradual/i);
  assert.equal(await entrevista.locator('.ks30-teia-caminho .ks30-check-tag').count()>=2,true,'passos vindos da QP sinalizados');
  assert.equal(await entrevista.locator('.ks30-check-pergunta.is-atual').count(),1,'uma pergunta atual por vez');
  assert.equal(/onde exatamente/i.test(await entrevista.innerText()),false);
  if(process.env.RADAR_SCREENSHOT_DIR)await entrevista.screenshot({path:process.env.RADAR_SCREENSHOT_DIR+'/check-desktop.png'});
  // reabrir um passo pelo mapa mostra a pergunta com a marcação da QP
  await abrirPergunta('check:joelho:inicio');
  assert.equal(await opcao('check:joelho:inicio|gradual').getAttribute('aria-pressed'),'true');
  assert.equal(await opcao('check:joelho:inicio|entorse').getAttribute('aria-pressed'),'false');
  assert.equal(await entrevista.locator('[data-check="check:joelho:inicio"] .ks30-check-opcao').count(),7);
  await entrevista.locator('[data-teia-voltar="check:joelho:inicio"]').click(); // fecha a edição

  // 2) marcar "Agarra / prende" registra opções e a hipótese meniscal passa a citar a entrevista
  await abrirPergunta('check:joelho:mecanicos');
  await opcao('check:joelho:mecanicos|agarramento').first().click();
  await page.waitForFunction(()=>window.KineSysContextoAnamnese.respostasRadar().some(r=>r.id==='check:joelho:mecanicos'));
  const resposta=await page.evaluate(()=>window.KineSysContextoAnamnese.respostasRadar().find(r=>r.id==='check:joelho:mecanicos'));
  assert.deepEqual(resposta.opcoes,['agarramento']);
  assert.match(resposta.resposta,/Agarra/);
  await page.waitForFunction(()=>/Agarra/.test(document.querySelector('#ks30_entrevista [data-teia-voltar="check:joelho:mecanicos"]')?.innerText||''));
  const plano=await page.evaluate(()=>window.KineSysMotorClinico3.ultimoPlano);
  const menisco=plano.hipoteses.find(h=>h.id==='meniscal_traumatica');
  assert(menisco&&menisco.aFavor.some(t=>/entrevista: agarra/.test(t)),'resposta do check entra como evidência');
  assert.equal(await page.locator('#paciente_hma').inputValue(),'','check não escreve na HMA');

  // 3) opção exclusiva "Nenhum" limpa as demais; tocar de novo desmarca
  await abrirPergunta('check:joelho:mecanicos');
  await opcao('check:joelho:mecanicos|nenhum').first().click();
  await page.waitForFunction(()=>JSON.stringify(window.KineSysContextoAnamnese.respostasRadar().find(r=>r.id==='check:joelho:mecanicos')?.opcoes)==='["nenhum"]');
  await abrirPergunta('check:joelho:mecanicos');
  await opcao('check:joelho:mecanicos|nenhum').first().click();
  await page.waitForFunction(()=>!window.KineSysContextoAnamnese.respostasRadar().some(r=>r.id==='check:joelho:mecanicos'));

  // 3b) seguir o caminho até fechar: cartão de direcionamento com testes ortopédicos
  for(let i=0;i<14&&!(await entrevista.locator('.ks30-teia-direcao').count());i++){
    const atual=entrevista.locator('.ks30-check-pergunta.is-atual');
    if(!(await atual.count()))break;
    const antes=await page.evaluate(()=>window.KineSysContextoAnamnese.respostasRadar().length);
    await atual.locator('.ks30-check-opcao').first().click();
    await page.waitForFunction(n=>window.KineSysContextoAnamnese.respostasRadar().length!==n,antes);
  }
  await page.waitForFunction(()=>document.querySelector('#ks30_entrevista .ks30-teia-direcao'));
  assert.equal(await entrevista.locator('.ks30-teia-direcao .ks30-teia-principal').count(),1,'hipótese principal no direcionamento');
  assert(await entrevista.locator('.ks30-teia-direcao .ks30-teia-testes li').count()>=1,'testes ortopédicos no direcionamento');
  if(process.env.RADAR_SCREENSHOT_DIR)await entrevista.screenshot({path:process.env.RADAR_SCREENSHOT_DIR+'/teia-fechada.png'});

  // 4) celular: opções visíveis, sem rolagem horizontal
  await page.setViewportSize({width:390,height:844});
  await page.waitForTimeout(300);
  const largura=await page.evaluate(()=>{const e=document.getElementById('ks30_entrevista');return {w:e.getBoundingClientRect().width,s:e.scrollWidth};});
  assert(largura.w>0&&largura.s<=largura.w+1,'sem estouro horizontal no celular');
  if(process.env.RADAR_SCREENSHOT_DIR)await entrevista.screenshot({path:process.env.RADAR_SCREENSHOT_DIR+'/check-mobile.png'});
  assert.deepEqual(errors,[]);
  console.log('Teia: QP vira passos do caminho, reabrir/corrigir, clique registra sem tocar na HMA, hipótese cita a entrevista, exclusiva, caminho fecha com testes, celular sem estouro OK.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
