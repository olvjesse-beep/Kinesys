'use strict';
// Aba Relatórios: montagem com o prontuário, sem serviço externo. Dados sintéticos.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=path.join(__dirname,'..'),src=fs.readFileSync(path.join(root,'src/reports/relatorio_prontuario-1.0.0.js'),'utf8');
const env={console,document:{getElementById:()=>null,querySelector:()=>null}};env.window=env;vm.createContext(env);vm.runInContext(src,env);
const R=env.KineSysRelatorioProntuario,plano=x=>JSON.parse(JSON.stringify(x));
const fechamento='Data de emissão: 10 de novembro de 2026\n\n________________________________________\nProfissional\nCREFITO de exemplo';
function laudo(partes,extra={}){
    let t='RELATÓRIO FISIOTERAPÊUTICO\n\nPaciente: Pessoa Teste\nIdade: 40 anos\nData da avaliação: 10/11/2026';const secoes=[{titulo:'Identificação',inicio:0,fim:t.length}];
    for(const [titulo,x] of partes){t+='\n\n';secoes.push({titulo,inicio:t.length,fim:t.length+x.length});t+=x;}
    return {texto:t+'\n\n'+fechamento,fechamentoAutomatico:fechamento,secoesDoTexto:secoes,textoAutomatico:true,revisado:true,contextoPaciente:{pacienteId:'p1'},...extra};
}
const partes=[['História clínica','Paciente refere dor no joelho direito.'],['Antecedentes e contexto','Usa losartana 50 mg.'],['Exame físico-funcional e correlação clínica','Havia limitação da flexão.'],['Diagnóstico / condição clínica','Diante dos achados, há suspeita de lesão meniscal.']];
const avaliacao=(id,tipo,data,eva,clin={},l=laudo(partes))=>({id,tipo,status:'finalizada',dataAvaliacao:data,evaInicial:eva,hma:'HMA original',mapeamento:{clinicaEstruturada:{laudo:l,...clin}}});
const sessao=(data,eva,relato,d={})=>({id:data,data,eva,relatoLivre:relato,dadosEstruturados:d});
const f=v=>({medidasObjetivas:[{nome:'Flexão do joelho',valor:v,unidade:'graus',lado:'direito'}],psfs:{itens:[{atividade:'subir escadas',valor:v>100?8:0},{atividade:'correr',valor:null}]}});
const p={id:'p1',nome:'Pessoa Teste',idade:40,avaliacoes:[avaliacao('a1','Avaliação Inicial','2026-11-10',7,f(95)),avaliacao('a2','Reavaliação','2026-12-10',3,f(130)),{...avaliacao('a3','Reavaliação','2026-12-20',9),status:'rascunho'}],
    evolucoes:[sessao('2026-10-01',10,'Sessão de outro episódio.'),sessao('2026-11-12',null,'Bicicleta.',{estadoClinico:'igual',mudancasDetalhes:{novaIntercorrencia:'queda em casa'}}),sessao('2026-12-15',0,'Leg press 40 kg.',{estadoClinico:'melhor',respostaCarga:{dorDurante:0,dor24h:null}})]};
const tudo=d=>d.secoes.map(s=>[s.titulo,JSON.stringify(s.tabela||''),s.texto].join('\n')).join('\n'),sec=(d,id)=>d.secoes.find(s=>s.id===id);
const antes=JSON.stringify(p);

const geral=R.compor(p,{modelo:'geral'});
assert.equal(geral.avaliacaoId,'a2','o relatório da avaliação usa a mais recente finalizada');
assert.equal(sec(geral,'historia').texto,partes[0][1]);assert.equal(sec(geral,'exame').texto,partes[2][1]);
assert.equal(sec(geral,'diagnostico').titulo,'Conclusão da avaliação','suspeita nunca recebe o título de diagnóstico');
assert.doesNotMatch(tudo(geral),/Data de emissão|____|Paciente: Pessoa/);
assert(geral.opcoes.some(o=>o.id==='registros'&&!o.marcada));

const evo=R.compor(p,{modelo:'evolucao',registros:3});
assert.equal(evo.avaliacaoId,'a1');
assert.match(sec(evo,'evolucao').texto,/foram registradas 2 sessões/,'sessão anterior à avaliação não entra na contagem');
assert.match(sec(evo,'evolucao').texto,/de 7\/10 na avaliação para 0\/10 na sessão de 15\/12\/2026/,'zero é medida e EVA ausente não vira zero');
assert.match(sec(evo,'evolucao').texto,/registrado como melhor; a dor foi 0\/10 durante os exercícios\./);
assert.deepEqual(plano(sec(evo,'medidas').tabela.linhas),[['Dor (EVA)','7/10','0/10 (15/12/2026)'],['Flexão do joelho, lado direito','95 graus','130 graus'],['Subir escadas (PSFS)','0/10','8/10']]);
assert.match(sec(evo,'ocorrencias').texto,/^12\/11\/2026, nova intercorrência: queda em casa\.$/);
/* Os quatro relatos da evolução chegam ao relatório com o detalhe registrado. */
{
    const q=JSON.parse(JSON.stringify(p));q.evolucoes[1].dadosEstruturados.mudancasDetalhes={novoExame:'radiografia do joelho',novaIntercorrencia:'queda em casa',mudancaMedicacao:'suspendeu o anti-inflamatório',novoAlerta:'febre'};
    const t=sec(R.compor(q,{modelo:'evolucao',registros:3}),'ocorrencias').texto;
    for(const x of ['radiografia do joelho','queda em casa','suspendeu o anti-inflamatório','febre'])assert(t.includes(x),x);
}
assert.equal(sec(evo,'registros').texto,'12/11/2026: Bicicleta.\n\n15/12/2026: Leg press 40 kg.');
assert.doesNotMatch(tudo(evo),/outro episódio|9\/10|undefined|null|NaN/);

const faltaMedida=plano(p);faltaMedida.avaliacoes[1].mapeamento.clinicaEstruturada.medidasObjetivas=[];
assert.equal(sec(R.compor(faltaMedida,{modelo:'evolucao'}),'medidas').tabela.linhas[1][2],'Não medido');

const empresa=R.compor(p,{modelo:'empresa'});
assert.deepEqual(plano(empresa.secoes.map(s=>s.id)),['acompanhamento']);assert.match(empresa.secoes[0].texto,/10\/11\/2026 e 2 sessões registradas até 15\/12\/2026/);
assert(empresa.opcoes.every(o=>['acompanhamento','diagnostico','medidas','plano'].includes(o.id)));
const empresaTudo=R.compor(p,{modelo:'empresa',secoes:{diagnostico:true,medidas:true,plano:true}});
assert.doesNotMatch(tudo(empresaTudo),/EVA|Flexão|losartana|queda/,'convênio não recebe dor, exame, medicação ou intercorrência');

for(const m of ['alta','avaliacao_medica','academia']){
    const d=R.compor(p,{modelo:m});assert(!sec(d,'nota'));assert(d.pendencias.length,'texto que cabe ao profissional é cobrado, não inventado');
    const n=R.compor(p,{modelo:m,nota:'Texto  do profissional\ncom quebra.'});assert.equal(sec(n,'nota').texto,'Texto  do profissional\ncom quebra.');assert.equal(n.pendencias.length,0);
}
assert.doesNotMatch(tudo(R.compor(p,{modelo:'alta'})),/recebe alta|alta fisioterapêutica/i);
assert.equal(R.compor(p,{modelo:'avaliacao_medica',nota:'x'}).secoes[0].id,'nota');

// Texto do profissional é literal e inteiro; diagnóstico escrito prevalece.
const manual=plano(p);const lm=manual.avaliacoes[1].mapeamento.clinicaEstruturada;lm.laudo.textoAutomatico=false;lm.laudo.texto=lm.laudo.texto.replace('dor no joelho direito','dor intensa no joelho direito');lm.diagnosticoProfissional='Lesão meniscal medial';
const dm=R.compor(manual,{modelo:'geral'});
assert.equal(sec(dm,'avaliacao').texto,lm.laudo.texto.slice(lm.laudo.texto.indexOf('Paciente refere'),lm.laudo.texto.indexOf('\n\nData de emissão')));
assert(!sec(dm,'historia')&&!sec(dm,'diagnostico'),'não repete o que o texto editado já traz');
assert.deepEqual(plano((({titulo,texto})=>({titulo,texto}))(sec(R.compor(manual,{modelo:'alta'}),'diagnostico'))),{titulo:'Diagnóstico fisioterapêutico',texto:'Lesão meniscal medial.'});

// Laudo de outra pessoa é ignorado; prontuário antigo usa a HMA; vazio não gera conteúdo.
const alheio=plano(p);alheio.avaliacoes.forEach(a=>{a.mapeamento.clinicaEstruturada.laudo.contextoPaciente.pacienteId='p2';});
const da=R.compor(alheio,{modelo:'geral'});assert.equal(sec(da,'historia').texto,'HMA original');assert.doesNotMatch(tudo(da),/losartana|meniscal/);
const vazio=R.compor({id:'p9',nome:'x'},{modelo:'geral'});assert.equal(vazio.secoes.length,0);assert.match(vazio.pendencias[0],/Não há avaliação finalizada/);

const h=R.html({...evo,secoes:[{titulo:'<b>T</b>',texto:'a<script>\n\nb',tabela:null}]},{nome:'<i>N</i>',idade:40},'');
assert.doesNotMatch(h,/<script|<b>|<i>/);assert.match(h,/Avaliação<\/span><span>10\/11\/2026/);assert.match(h,/Reavaliação<\/span><span>10\/12\/2026/);
assert.equal(JSON.stringify(p),antes,'montar relatório não altera o prontuário');

assert.doesNotMatch(src,/fetch\(|functions\.invoke|receberTexto/,'a montagem não chama serviço externo');

(async()=>{
    if(!process.env.JSDOM_MODULE){console.log('relatorio_prontuario: composição OK (tela na etapa DOM)');return;}
    const {JSDOM}=require(process.env.JSDOM_MODULE),pagina=fs.readFileSync(path.join(root,'index.html'),'utf8');
    const i=pagina.indexOf('<section id="tela_relatorio"'),dom=new JSDOM('<body>'+pagina.slice(i,pagina.indexOf('</section>',i)+10)+'</body>',{runScripts:'outside-only'}),w=dom.window;
    w.requestAnimationFrame=fn=>fn();w.HTMLElement.prototype.scrollIntoView=()=>{};
    const b={...plano(p),id:'p2',nome:'Outra Pessoa',avaliacoes:[],evolucoes:[]},banco={p1:plano(p),p2:b},avisos=[],montados=[];let ativo='p1',confirma=false,espera=null;
    Object.assign(w,{obterPacienteIdRelatorioAtivo:()=>ativo,usuarioLogado:{id:'u',clinica_id:'c',tipo:'FISIOTERAPEUTA'},perfilDoUsuario:()=>w.usuarioLogado.tipo,alert:m=>avisos.push(m),confirmarKineSys:async()=>confirma,
        obterPacienteCompletoPorId:async id=>{if(espera)await espera;return banco[id];},gerarRodapeAssinaturaHTML:()=>'',montarDocumentoComTimbrado:x=>montados.push(x),onTipoDocumentoChange:()=>w.KineSysRelatorioProntuario.sincronizarPaciente(banco[ativo]),documentoAtualMeta:null});
    w.eval(src);const K=w.KineSysRelatorioProntuario,$=id=>w.document.getElementById(id),tique=()=>new Promise(r=>setTimeout(r,0));
    K.iniciar();K.sincronizarPaciente(banco.p1);assert.equal(w.document.querySelectorAll('input[name=rel_modelo]').length,7);
    const usar=async m=>{const r=w.document.querySelector(`input[name=rel_modelo][value=${m}]`);r.checked=true;r.dispatchEvent(new w.Event('change'));await tique();};
    await usar('evolucao');$('rel_rascunho_rapido').value='Nota da pessoa 1';await K.gerar();
    assert.match($('rel_documento_oficial').value,/Nota da pessoa 1/);assert.equal($('bloco_relatorio_oficial').style.display,'block');
    // Editar e tentar trocar de documento: recusar conserva o texto.
    const area=$('rel_doc_secoes').querySelector('textarea');area.value='Texto revisto';area.dispatchEvent(new w.Event('input'));
    await usar('alta');assert.match($('rel_documento_oficial').value,/Texto revisto/);assert.equal($('rel_objetivo').value,'evolucao');
    await K.gerar();assert.match($('rel_documento_oficial').value,/Texto revisto/,'gerar de novo não apaga a edição sem confirmação');
    await K.montar();assert.match(montados[0],/Texto revisto/);assert.equal(w.documentoAtualMeta.pacienteId,'p1');assert.equal(w.documentoAtualMeta.detalhes.origem,'prontuario_editado');
    // Troca de paciente apaga tudo na hora e o documento anterior não pode ser montado.
    ativo='p2';await K.montar();assert.equal(montados.length,1,'não monta texto de uma pessoa com o nome de outra');
    K.sincronizarPaciente(null);assert.equal($('rel_documento_oficial').value,'');assert.equal($('rel_rascunho_rapido').value,'');assert.equal($('rel_doc_secoes').children.length,0);
    K.sincronizarPaciente(banco.p1);assert.equal($('rel_secoes').querySelectorAll('input').length,0,'resposta atrasada da pessoa anterior é ignorada');
    // Troca durante a consulta.
    ativo='p1';K.sincronizarPaciente(banco.p1);let solta;espera=new Promise(r=>{solta=r;});const g=K.gerar();ativo='p2';K.sincronizarPaciente(banco.p2);solta();await g;espera=null;
    assert.equal($('rel_doc_secoes').children.length,0);
    w.usuarioLogado={id:'s',clinica_id:'c',tipo:'SECRETARIA'};K.sincronizarPaciente(banco.p2);assert.equal(w.document.querySelectorAll('input[name=rel_modelo]').length,1,'secretaria vê apenas a declaração');
    const n=avisos.length;await K.gerar();assert.equal(avisos.length,n+1);
    console.log('relatorio_prontuario: composição, tela e isolamento OK');
})().catch(e=>{console.error(e);process.exitCode=1;});
