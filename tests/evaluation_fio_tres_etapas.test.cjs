'use strict';
// Fio da avaliação (26/12/2026): teia → exame → função → plano → relatório. Somente dados sintéticos.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {JSDOM}=require(process.env.JSDOM_MODULE||'jsdom');
const ler=f=>fs.readFileSync(f,'utf8').replace(/\r\n/g,'\n');

/* 1. Toda opção da teia tem redação clínica própria. */
{
 const c={window:{},console};vm.createContext(c);
 ['database/perguntas_check-1.0.0.js','database/perguntas_teia-1.0.0.js','database/perguntas_redacao-1.0.0.js','database/entrevista_clinica-1.0.0.js','src/clinical/teia_relatorio-1.0.0.js'].forEach(f=>vm.runInContext(ler(f),c));
 const banco=c.window.KineSysPerguntasCheck,red=c.window.KineSysPerguntasRedacao;let total=0;
 for(const [regiao,perguntas] of Object.entries(banco))for(const q of perguntas)for(const o of q.opcoes){
  const id=Array.isArray(o)?o[0]:o.id;if(id==='nao_sabe')continue;total++;
  const m=red[regiao]?.[q.id];assert(m&&m[1][id],`sem redação: ${regiao}.${q.id}.${id}`);
  assert(m[1][id].endsWith('.')||m[0].includes('{}'),`trecho sem modelo: ${regiao}.${q.id}.${id}`);
 }
 assert(total>500,'o banco inteiro deve ser conferido');
 const teia=c.window.KineSysTeiaRelatorio;
 const livre=teia.redigir([{id:'x',pergunta:'Onde dói?',resposta:'perto do osso',regiaoId:'joelho'}]);
 assert.equal(livre[0].frases[0].texto,'Em resposta à pergunta “Onde dói?”, informa: perto do osso.','resposta digitada fica literal e com a pergunta');
 assert.equal(teia.redigir([{id:'x',pergunta:'Onde dói?',resposta:'Não investigado',regiaoId:'joelho'}]).length,0,'não investigado não vira negativa');
}

/* 2. Medidas, função e plano: opcionais, sem invenção e isolados por avaliação. */
const tela=ler('screens/tela_avaliacao.html');
function montar(){
 const dom=new JSDOM(`<body>${tela}</body>`,{runScripts:'outside-only'}),w=dom.window;
 let ctx={pacienteId:'p1',avaliacaoId:'',usuarioId:'u',clinicaId:'c',revisao:1},eva=null,autosaves=0;
 w.obterContextoAvaliacaoKineSys=()=>ctx;w.obterEvaAvaliacaoKineSys=()=>eva;w.agendarAutosaveKineSys=()=>{autosaves++;};
 w.eval(ler('src/clinical/proms_escalas.js')+'\n;window.receberResultadoEscalaKineSys=receberResultadoEscalaKineSys;');
 w.eval(ler('src/clinical/evaluation_funcional_plano-1.0.0.js'));
 w.document.dispatchEvent(new w.CustomEvent('kinesys:tela-dom-pronta'));
 return {w,d:w.document,m:w.KineSysFuncionalPlano,trocar:n=>{ctx={...ctx,...n};},eva:v=>{eva=v;},get autosaves(){return autosaves;}};
}
const json=v=>JSON.parse(JSON.stringify(v));
{
 const t=montar(),vazio=json(t.m.coletar());
 assert.deepEqual(vazio,{medidasObjetivas:[],psfs:null,outcomes:[],particularidades:null,objetivosPlano:null},'nada preenchido não cria registro');
 t.d.getElementById('paciente_hma').value='Tem dificuldade para subir escadas, com dor no joelho direito.';t.eva(6);t.m.renderizar();
 assert(json(t.m.sugestoes().atividades).includes('Subir escadas'),'atividade parte do relato');
 assert.deepEqual(json(t.m.sugestoes().objetivos),[{objetivo:'Reduzir a dor',baseline:'EVA 6/10'}],'objetivo parte só do que foi medido');
 const chip=[...t.d.querySelectorAll('#ks_funcional_corpo .ks-fp-chip')].find(b=>b.textContent==='Subir escadas');chip.click();
 assert.equal(t.m.coletar().psfs.media,null,'sem nota não é zero');
 assert(!t.m.sugestoes().objetivos.some(o=>/escadas/.test(o.objetivo)),'atividade sem nota não vira objetivo');
 const nota=t.d.querySelector('#ks_funcional_corpo .is-psfs select');nota.value='0';nota.dispatchEvent(new t.w.Event('change'));
 assert.equal(t.m.coletar().psfs.media,0,'zero explícito é nota');
 t.m.renderizar();[...t.d.querySelectorAll('#ks_plano_corpo .ks-fp-chip')].find(b=>/escadas/.test(b.textContent)).click();
 const obj=json(t.m.coletar().objetivosPlano.objetivos[0]);
 assert.deepEqual(obj,{objetivo:'Melhorar a capacidade de subir escadas',baseline:'PSFS 0/10',meta:'',prazo:'',status:'nao_iniciado'},'meta e prazo ficam para o profissional');
 assert(t.autosaves>0);

 // Valor inválido não é salvo; vírgula decimal é aceita.
 [...t.d.querySelectorAll('#ks_funcional_corpo .ks-fp-adicionar')].find(b=>/medida/.test(b.textContent)).click();
 const campo=r=>t.d.querySelector(`#ks_funcional_corpo .is-medida [aria-label="${r}"]`),digitar=(e,v)=>{e.value=v;e.dispatchEvent(new t.w.Event('input'));};
 digitar(campo('Medida'),'Flexão');digitar(campo('Valor'),'12o');assert.equal(t.m.coletar().medidasObjetivas[0].valor,null);assert.equal(campo('Valor').getAttribute('aria-invalid'),'true');
 digitar(campo('Valor'),'118,5');assert.equal(t.m.coletar().medidasObjetivas[0].valor,118.5);

 // Questionário só entra na avaliação em que foi aberto.
 const r={instrumento:'LEFS',nome:'LEFS',valor:52,faixa:'0–80',contexto:t.m.contexto()};
 assert.equal(t.w.receberResultadoEscalaKineSys({...r}),true);assert.equal(t.m.coletar().outcomes.length,1);
 const salvo=json(t.m.coletar());
 t.trocar({pacienteId:'p2',revisao:2});
 assert.equal(t.w.receberResultadoEscalaKineSys({...r}),false,'resultado atrasado não entra em outra pessoa');
 assert.deepEqual(json(t.m.coletar()),vazio,'troca de paciente esvazia medidas, função e plano');
 assert.equal(t.d.querySelectorAll('#ks_funcional_corpo .ks-fp-linha,#ks_plano_corpo .ks-fp-linha').length,0);
 t.m.preencher({...salvo,objetivosPlano:{...salvo.objetivosPlano,chaveAntiga:'preservar'}});
 const volta=json(t.m.coletar());assert.equal(volta.objetivosPlano.chaveAntiga,'preservar');delete volta.objetivosPlano.chaveAntiga;assert.deepEqual(volta,salvo,'salvar e reabrir conserva os dados');
}

/* 3. Restrições pós-operatórias: etapa 1 registra, etapa 2 mostra. */
{
 const t=montar(),host=t.d.getElementById('ks_posop_exame');let r={ativo:false};
 t.w.coletarRestricoesPosOperatorias=()=>r;t.m.renderizar();assert.equal(host.hidden,true);
 r={ativo:true,procedimento:'reconstrução ligamentar',proibicoes:'evitar pivô'};t.m.renderizar();
 assert.equal(host.hidden,false);assert(/evitar pivô/.test(host.textContent));assert(!/Carga/.test(host.textContent),'campo vazio não aparece');
 const ids=[...t.d.querySelectorAll('[id]')].map(e=>e.id);assert.equal(new Set(ids).size,ids.length,'IDs duplicados: '+ids.filter((x,i)=>ids.indexOf(x)!==i));
}

/* Particularidades: opcionais, só o que foi informado, orientam o exame e não passam para outra pessoa. */
{
 const t=montar();t.m.renderizar();const host=t.d.getElementById('ks_particularidades_exame');assert.equal(host.hidden,true);
 t.m.preencher({particularidades:{irritabilidade:'horas',retomar:'dirigir',preocupacao:'não melhorar'}});
 const s=json(t.m.coletar()).particularidades;assert.equal(s.retomar,'dirigir');
 const frases=t.m.redigirParticularidades(s).map(x=>x.texto).join(' ');assert(/leva horas/.test(frases)&&/dirigir/.test(frases)&&/não melhorar/.test(frases));
 assert(!/tratamento anterior|episódio/i.test(frases),'o que não foi informado não aparece');
 t.m.renderizar();assert.equal(host.hidden,false);assert(/irritável/i.test(host.textContent));
 t.trocar({pacienteId:'p2'});assert.equal(json(t.m.coletar()).particularidades,null,'não passa para outro paciente');
}

/* 4. Relatório: só seleções finalizam; exame, função e plano entram em prosa. */
{
 process.env.KINESYS_REPORT_EXAMPLE='';
 const {fixture}=require('./evaluation_report_integration.test.cjs'),f=fixture();
 vm.runInContext(ler('src/clinical/teia_relatorio-1.0.0.js'),f.c);
 f.fields[2].value='';
 f.c.window.KineSysQueixasAvaliacao={coletar:()=>[{id:'q1',texto:'Dor no pescoço',principal:true}]};
 const resposta={id:'pergunta:x',pergunta:'O que piora?',resposta:'Virar a cabeça aumenta a dor.',regiaoId:'cervical',tipo:'anamnese'};
 f.c.window.KineSysMotorClinico3.respostasAtivas=()=>[resposta];
 let r=f.render();assert.notEqual(r.modo,'incompleto','queixa + entrevista + exame bastam');assert(r.texto.includes('Virar a cabeça aumenta a dor'));
 // Ramo fechado: a resposta que saiu do caminho não chega ao relatório.
 f.c.window.KineSysMotorClinico3.respostasDoCaminho=()=>[];assert(!f.render().texto.includes('Virar a cabeça'));
 f.c.window.KineSysMotorClinico3.respostasDoCaminho=()=>[resposta];
 f.c.window.KineSysFuncionalPlano={coletar:()=>({medidasObjetivas:[{nome:'Rotação cervical',lado:'direito',valor:0,unidade:'graus'},{nome:'Medida vazia',valor:null}],psfs:null,outcomes:[],
  objetivosPlano:{objetivos:[{objetivo:'Girar a cabeça',meta:'60 graus',status:'nao_iniciado'},{objetivo:'Dirigir',prazo:'6 semanas'}],plano:'Exercícios progressivos'}})};
 r=f.render();
 assert(/rotação cervical, lado direito: 0 graus/i.test(r.texto),'zero medido permanece');assert(!r.texto.includes('Medida vazia'),'medida sem resultado não entra');
 assert(/Os objetivos do tratamento são: girar a cabeça \(meta: 60 graus\); e dirigir \(prazo: 6 semanas\)\./.test(r.texto));
 assert(r.texto.includes('O plano terapêutico prevê exercícios progressivos.'));assert(!/não iniciado/i.test(r.texto));
}
console.log('Fio da avaliação: teia redigida, função e plano opcionais, isolamento, pós-operatório e relatório OK');
