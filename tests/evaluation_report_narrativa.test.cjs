'use strict';
// História em ordem clínica (30/12/2026): relato corrido, sem omitir nem acrescentar. Somente dados sintéticos.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {fixture}=require('./evaluation_report_integration.test.cjs');
const F=(id,value,type='text')=>({id,value:String(value),type,tagName:'INPUT',disabled:false,labels:[{textContent:id,querySelector:()=>null}],classList:{contains:()=>false},closest:()=>null});
const nomes={ombro:'Ombro / complexo glenoumeral',joelho:'Joelho',lombar:'Coluna lombar / lombossacra',cervical:'Coluna cervical',punho_mao:'Punho / mão',cotovelo:'Cotovelo / antebraço',quadril:'Quadril / virilha / pelve',tornozelo_pe:'Tornozelo e pé'};
function caso(o){
 const f=fixture(),w=f.c.window;
 ['database/perguntas_check-1.0.0.js','database/perguntas_teia-1.0.0.js','database/perguntas_redacao-1.0.0.js','database/entrevista_clinica-1.0.0.js','src/clinical/teia_relatorio-1.0.0.js'].forEach(x=>vm.runInContext(fs.readFileSync(x,'utf8'),f.c));
 // particularidades reais
 const fp=fs.readFileSync('src/clinical/evaluation_funcional_plano-1.0.0.js','utf8');const i=fp.indexOf('    const FRASES='),j=fp.indexOf('    const escalas=');
 vm.runInContext("(function(){const limpo=v=>String(v??'').replace(/\\s+/g,' ').trim();"+fp.slice(i,j)+"window.KineSysFuncionalPlano={redigirParticularidades,coletar:()=>window.__fp||{}};})()",f.c);
 w.__fp={particularidades:o.part||null};
 f.fields.splice(0,f.fields.length,F('paciente_nome','Paciente Exemplo'),F('paciente_idade',o.idade||54),F('paciente_ocupacao',o.ocup||'Empresário'),F('paciente_hma',o.hma||'','textarea'),...Object.entries(o.campos||{}).map(([k,v])=>F(k,v)));
 f.fields.forEach(x=>f.nodes[x.id]=x);
 const tag=v=>({textContent:v+'✕',cloneNode(){const c={textContent:v+'remover✕',querySelectorAll:()=>[{remove(){c.textContent=v}}]};return c}});
 f.nodes.tags_cirurgias={children:(o.cir||[]).map(tag),textContent:(o.cir||[]).join('✕')};f.nodes.tags_medicamentos={children:(o.med||[]).map(tag),textContent:(o.med||[]).join('✕')};
 for(const k in f.notes)delete f.notes[k];Object.assign(f.notes,o.notas||{});f.context.estados=o.estados||{};
 const B=w.KineSysPerguntasCheck,rs=[];for(const [r,qs] of Object.entries(o.teia||{}))for(const [q,ops] of Object.entries(qs)){const p=B[r].find(x=>x.id===q);rs.push({id:`check:${r}:${q}`,pergunta:p.texto,resposta:[].concat(ops).map(id=>p.opcoes.find(x=>x.id===id)?.rotulo).join('; '),opcoes:[].concat(ops),regiaoId:r,tipo:'check'});}
 (o.livres||[]).forEach(([r,p,a],i)=>rs.push({id:'livre'+i,pergunta:p,resposta:a,regiaoId:r,tipo:/^Houve|^Percebeu/.test(p)?'seguranca':'semiologia'}));
 w.KineSysMotorClinico3.respostasAtivas=()=>rs;w.KineSysQueixasAvaliacao={coletar:()=>(o.queixas||[]).map((q,i)=>({id:'q'+i,texto:q,historia:'',principal:!i}))};
 const reg=o.exame.r;f.regions.splice(0,9,{dataset:{regiao:reg}});for(const k in nomes)f.c.BANCO_MAPEAMENTO_CLINICO[k]={nome:nomes[k]};
 w.gerarPlanoClinicoHMAKineSys=()=>w.KineSysMotorClinico3.ultimoPlano;
 w.KineSysMotorClinico3.ultimoPlano={versao:'s',hmaOriginal:o.hma||'',queixas:w.KineSysQueixasAvaliacao.coletar(),hipoteses:[{id:o.exame.id,nome:o.exame.nome,regiaoId:reg,limiar:o.exame.limiar||9}],exame:{testesPrioritarios:[]}};
 f.c.gerarSinteseMapeamento=()=>({resumoPorRegiao:[{regiao:nomes[reg],codigoHipotese:o.exame.id,nomeHipotese:o.exame.nome,nivel:'avaliado',redFlags:[]}],segurancaGlobal:{pistasGlobais:[]}});
 f.tests=[{regiaoId:reg,regiao:nomes[reg],id:o.exame.id,nome:o.exame.nome,achados:o.exame.t.map(([texto,resultado])=>({texto,resultado}))}];
 if(o.diag)f.c.clinicaEstruturadaPreservada={diagnosticoProfissional:o.diag,queixas:w.KineSysQueixasAvaliacao.coletar()};
 f.nodes.eva_slider={value:o.eva};if(o.eva!=null){const e=F('eva_slider',o.eva);f.fields.push(e);}
 const r=f.render();r.f=f;return r;};
const historia=r=>r.texto.replace(/^[\s\S]*?Data da avaliação[^\n]*\n\n/,'').replace(/\n\nAo exame[\s\S]*/,'');
const EXAME=(r,nome)=>({r,id:'x',nome,t:[['Speed reproduz dor anterior familiar','negativo']]});
const PECAS=/Queixa principal:|Em resposta à pergunta|Tratamento anterior:|Principal preocupação:|foi registrada em|O quadro teve início|localiza-se|(?:Refere|Relata) que\.|relalata|\.\.|,,| ,|undefined|“”/;
const completo=(r,nome)=>{assert.deepEqual(Array.from(r.semantica.validacao.ausentes),[],nome);assert.equal(r.validacao.relatoAusente.length,0,nome);assert.equal(r.semantica.validacao.numerosSemOrigem.length,0,nome);};

/* 1. O caso que motivou a mudança: sete peças viram um relato, com todos os dados. */
const base={hma:'Paciente refere que fez injeção de diprospan. Refere que sentiu piora nos exercícios pós fisioterapia. Paciente relata que fez uso da injeção de corticoide outra vez. O mesmo relalata travamento na região do ombro. Refere que. Paciente relata que também fez uso de diclofenaco.',
 queixas:['ombro'],eva:3,med:['Aradois','Hidroclorotiazida'],campos:{paciente_esporte:'motocross'},teia:{ombro:{inicio:'estalo_esforco',local:'anterior',mobilidade:'ativo',sintomas:'arco',ramo_elevacao:'frente_biceps'}},
 livres:[['ombro','Houve trauma com perda súbita da capacidade de mover o ombro?','Não']],part:{irritabilidade:'dia_seguinte',episodio:'primeiro',tratamento:'infiltração',resposta:'melhorou',retomar:'motocross'},exame:EXAME('ombro','Dor Relacionada à Cabeça Longa do Bíceps')};
{
 const r=caso(base),h=historia(r);completo(r,'ombro');assert.doesNotMatch(h,PECAS,h);
 assert(h.startsWith('Paciente apresenta dor na região anterior do ombro, iniciada com estalo durante esforço, sendo este o primeiro episódio. Nesta avaliação, a intensidade é de 3/10 na EVA e, depois de provocada, a dor só cede no dia seguinte.'),h);
 for(const t of ['arco doloroso ao elevar o braço, quando a dor é anterior e piora ao carregar peso com o braço esticado','Nega trauma com perda súbita da capacidade de mover o ombro.','Refere que fez injeção de diprospan, que sentiu piora nos exercícios pós fisioterapia e que fez uso da injeção de corticoide outra vez.','travamento na região do ombro','também fez uso de diclofenaco','refere infiltração, com melhora','Faz uso de Aradois e Hidroclorotiazida.','Pratica motocross e deseja retomar a atividade.'])assert(h.includes(t),t+'\n'+h);
 assert.equal(h.split('\n\n').length,3);assert.equal(r.f.nodes.paciente_hma.value,base.hma,'a HMA de origem não muda');
 // Apagar ou trocar uma frase composta é percebido pela auditoria.
 const v=r.f.c.window.validarTextoSemanticoAvaliacaoKineSys(r.texto.replace('só cede no dia seguinte','cede em minutos'));assert(v.ausentes.length>0,'troca percebida');
}
/* 2. Cada queixa fica com o que é dela; a intensidade única não é atribuída a nenhuma. */
{
 const r=caso({queixas:['Dor no ombro direito','Dor no joelho esquerdo'],eva:4,teia:{ombro:{inicio:'gradual',local:'lateral'},joelho:{local:'anterior',derrame:'nao'}},exame:EXAME('ombro','Dor subacromial')}),p=historia(r).split('\n\n');completo(r,'duas queixas');
 assert.equal(p[0],'Paciente apresenta dor no ombro direito, na face lateral do braço, sobre o deltoide, de início gradual, sem trauma.');
 assert.equal(p[1],'Apresenta também dor no joelho esquerdo, na região anterior, ao redor da patela. Nega inchaço.');assert.match(p[2],/^Nesta avaliação.*4\/10 na EVA\.$/);
}
/* 3. Relato já escrito abre a história; queixa que não cabe na frase fica literal; zero é medida. */
{
 const r=caso({hma:'Paciente relata dor lombar há 3 meses, com piora ao final do dia. Nega trauma.',queixas:['Dor lombar'],eva:0,teia:{lombar:{inicio:'gradual',neuro:'nenhum',ramo_seguranca_lombar:'nenhum'}},exame:EXAME('lombar','Dor lombar')}),h=historia(r);completo(r,'lombar');
 assert(h.startsWith('Relata dor lombar há 3 meses, com piora ao final do dia. Nega trauma.'),h);assert(h.includes('0/10 na EVA'));assert(/Na triagem de segurança, nega[^.]+\.$/.test(h),'segurança encerra a história');
 const q=historia(caso({queixas:['Travou ontem; não consegue vestir a camisa'],teia:{ombro:{inicio:'gradual'}},exame:EXAME('ombro','Dor')}));assert(q.includes('com a seguinte queixa: “Travou ontem; não consegue vestir a camisa”.'),q);
 // Unir frases não pode dar à dor um local que o relato não informa.
 const t=historia(caso({hma:'Paciente relata que torceu o tornozelo direito há 2 semanas. Relata que sentiu dor na hora.',exame:EXAME('tornozelo_pe','Entorse')}));assert.match(t,/Relata que sentiu dor na hora\./);
}
/* 4. Toda pergunta avulsa do Radar tem redação; detalhe digitado continua literal. */
{
 const teia=caso(base).f.c.window.KineSysTeiaRelatorio,motor=fs.readFileSync('src/clinical/clinical_reasoning_hma-3.0.0.js','utf8');
 const perguntas=[...motor.matchAll(/^\s*\['([^'\n]+\?[^'\n]*)','(?:seguranca|semiologia)'/gm)].map(m=>m[1]);assert(perguntas.length>=30,String(perguntas.length));
 const dizer=(pergunta,resposta)=>teia.redigir([{id:'l',pergunta,resposta,regiaoId:'ombro',tipo:'seguranca'}])[0]?.frases[0].texto||'';
 for(const p of perguntas){
  const m=teia.avulsas[p];assert(m,`sem redação: ${p}`);
  if(Array.isArray(m)){assert.equal(m.length,2);assert.equal(dizer(p,'Sim'),m[0]);assert.equal(dizer(p,'Não'),m[1]);assert.match(m[1],/\b(?:Nega|não)\b/,p);assert.doesNotMatch(m[0],/\b(?:Nega|não)\b/,p);}
  assert.equal(dizer(p,'Não sabe'),'','desconhecido não vira negativa');
 }
 assert.match(dizer('Percebeu piora do equilíbrio ou da marcha?','Não, só cansaço'),/^Em resposta à pergunta “.+”, informa: Não, só cansaço\.$/);
}
/* 5. Banco inteiro: respostas variadas em todas as regiões, sem omissão e sem frase quebrada. */
let s=7,casos=0;const rnd=()=>(s=(s*16807)%2147483647)/2147483647,um=a=>a[Math.floor(rnd()*a.length)];
const banco=caso(base).f.c.window.KineSysPerguntasCheck,QUEIXA={ombro:'ombro direito',joelho:'Dor no joelho esquerdo',lombar:'lombar',cervical:'Dor cervical',punho_mao:'Formigamento na mão direita',cotovelo:'Dor no cotovelo',quadril:'Dor no quadril direito',tornozelo_pe:'tornozelo direito'};
for(let k=0;k<96;k++){
 const r=Object.keys(QUEIXA)[k%8],teia={},abertas=new Set();
 banco[r].forEach((q,i)=>{if(q.requer?.length&&!q.requer.some(x=>abertas.has(x))||i&&rnd()<.2)return;const o=um(q.opcoes.filter(x=>x.id!=='nao_sabe'));teia[q.id]=[o.id];abertas.add(q.id+':'+o.id);});
 const x=caso({queixas:[QUEIXA[r]],eva:k%11,teia:{[r]:teia},part:{irritabilidade:um(['','minutos','horas']),episodio:um(['','primeiro','resolveu','recorrente'])},exame:EXAME(r,'Quadro X')}),h=historia(x);
 completo(x,r+': '+h);assert.doesNotMatch(h,/undefined|\.\.|,,| ,| {2}|Queixa principal:|foi registrada em/,h);assert.match(h,/^Paciente apresenta /);casos++;
}
console.log(`História em ordem clínica: ${casos} combinações, relato, negativas, duas queixas e perguntas avulsas OK.`);
