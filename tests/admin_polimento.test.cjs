/* Telas do administrador: texto e acabamento. Dados sintéticos, sem rede. */
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {JSDOM}=require(process.env.JSDOM_MODULE||'jsdom');
const ler=p=>fs.readFileSync(p,'utf8');
const html=ler('index.html');
const doc=new JSDOM(html).window.document;
doc.querySelectorAll('script,style,template').forEach(x=>x.remove());
const visivel=doc.body.textContent;

// 1. Texto fixo: plural de verdade e nenhum nome de fornecedor.
assert.ok(!/\w\((?:s|es|ões|is)\)/.test(visivel),'sem “(s)” no HTML');
assert.ok(!/supabase/i.test(visivel),'sem nome de fornecedor no HTML');
const arquivos=[];(function anda(d){for(const e of fs.readdirSync(d,{withFileTypes:true})){const p=path.join(d,e.name);if(e.isDirectory())anda(p);else if(p.endsWith('.js'))arquivos.push(p);}})('src');
for(const f of arquivos.filter(f=>/[\\/](admin|agenda|finance|home)[\\/]/.test(f))){
  const m=/(?:paciente|sess|atendimento|lançamento|pagamento|registro|procedimento|profissional|horário|cadastro)\w*\((?:s|es|ões)\)/i.exec(ler(f));
  assert.ok(!m,`${f}: “${m&&m[0]}”`);
}

// 2. Gráficos: zero não vira barra; valor pequeno continua visível.
{
  const fonte=ler('src/admin/analise_admin-1.19.0.js');
  const corte=(a,b)=>fonte.slice(fonte.indexOf(a),fonte.indexOf(b,fonte.indexOf(a)));
  const env={analiseEscape:String,analiseInteiro:String};
  vm.runInNewContext(corte('function analiseGraficoBarras(','function analiseRenderTabelaMensal('),env);
  const v=env.analiseGraficoBarras(['Jan','Fev','Mar'],[{nome:'Receita',classe:'receita',data:[0,1,1000]}]);
  assert.deepEqual([...v.matchAll(/height:([\d.]+)%/g)].map(m=>+m[1]),[0,3,100]);
  const h=env.analiseGraficoBarrasHorizontais([{label:'A',valor:50},{label:'B',valor:0}]);
  assert.deepEqual([...h.matchAll(/width:([\d.]+)%/g)].map(m=>+m[1]),[100,0]);
}

// 3. Agenda: dois cartões iguais não piscam “Confirmado” ao redesenhar; um cartão único continua piscando.
{
  const w=new JSDOM('<!doctype html><body><section id="tela_agenda" class="tela ativa"></section></body>',{url:'https://kinesys.test/',runScripts:'outside-only',pretendToBeVisual:true}).window;
  w.eval(ler('src/ui/ks_motion-1.0.0.js'));
  const tela=w.document.getElementById('tela_agenda');
  const grade=itens=>'<div id="agenda_semana_grade" data-periodo="semana" data-dias="2026-12-21"><i></i>'+itens.map(([t,s])=>`<div title="${t}"><div class="agenda-compromisso status-${s}"><span class="agenda-paciente-nome">P</span></div></div>`).join('')+'</div>';
  const varrer=itens=>{tela.innerHTML=grade(itens);w.KineSysMotion._varrer.agenda(tela);return tela.querySelectorAll('.ks-motion-confirmado').length;};
  assert.equal(varrer([['X · 08:00–08:50','agendado'],['X · 08:00–08:50','confirmado']]),0);
  assert.equal(varrer([['X · 08:00–08:50','agendado'],['X · 08:00–08:50','confirmado']]),0,'repetidos não animam');
  assert.equal(varrer([['Y · 09:00–09:50','agendado']]),0);
  assert.equal(varrer([['Y · 09:00–09:50','confirmado']]),1,'mudança real anima');
  w.close();
}

// 4. Nenhuma tela redefine a largura da barra lateral.
for(const f of ['styles/design_home_activity-1.18.5.css','styles/configuracoes_agendamento_online_layout-1.0.0.css'])
  assert.ok(!/#ks_sidebar[^{}]*\{[^}]*\bwidth:/.test(ler(f)),`${f} não muda a barra lateral`);
console.log('ok admin_polimento');
