/* Cobertura da entrevista: cada condição do banco precisa ser alcançada, a partir de uma queixa genérica,
   por alguém que responde o quadro típico dela. Dados sintéticos; mede o software, não acurácia clínica. */
const assert=require('node:assert/strict');
const {carregarMotor}=require('../tools/auditoria-radar/motor.cjs');
const m=carregarMotor(),A=m.ambiente,P=A.KineSysPerfilCondicoes;
const QP={joelho:'Dor no joelho.',lombar:'Dor lombar.',ombro:'Dor no ombro.',cotovelo:'Dor no cotovelo.',punho_mao:'Dor no punho.',quadril:'Dor no quadril.',tornozelo_pe:'Dor no pé.',cervical:'Dor cervical.',coluna_toracica:'Dor na coluna torácica.',atm:'Dor na mandíbula.',cefaleia:'Dor de cabeça.'};
m.plano('Dor no joelho.',{idade:45},[]);
const Q=A.KineSysPerguntasCheck,E=A.KineSysEntrevistaClinica,iguais=E.equivalentes;
const condicoes=r=>[...new Map(Object.values(m.banco()[r]).filter(v=>Array.isArray(v)&&v[0]?.id).flat().map(x=>[x.id,x])).values()];

// 1. Forma das perguntas.
const EXPLICA=/\(|\bou seja\b|\bpensar em\b|\bnão estabelece\b|\bradar\b|\bkinesys\b/i;
for(const [r,lista] of Object.entries(Q)){
 const ids=new Set(condicoes(r).map(x=>x.id));
 for(const q of lista){
  assert(q.texto.length<=48&&!EXPLICA.test(q.texto),`${r}.${q.id}: título longo ou explicativo — ${q.texto}`);
  assert(!/:$/.test(q.texto),`${r}.${q.id}: título incompleto`);
  assert.equal(new Set(q.opcoes.map(o=>o.rotulo.toLowerCase())).size,q.opcoes.length,`${r}.${q.id}: opção repetida`);
  assert(q.opcoes.filter(o=>o.exclusiva).length<=1,`${r}.${q.id}: mais de uma saída`);
  if(!['local','irradiacao','inicio','apoio'].includes(q.id))assert(q.opcoes.some(o=>o.exclusiva||['nenhum','nenhuma','nao','nao_sabe'].includes(o.id)),`${r}.${q.id}: sem saída para achado ausente`);
  for(const o of q.opcoes){
   assert(o.rotulo.length<=85,`${r}.${q.id}.${o.id}: rótulo longo`);
   for(const h of Object.keys(o.efeitos||{}))assert(ids.has(h),`${r}.${q.id}.${o.id}: condição inexistente ${h}`);
  }
 }
}
// 2. Uma condição por vez, do relato genérico até a direção.
let total=0,principal=0,passosMax=0;const fora=[],semExame=[],semEncaminhar=[],semSaida=[];
for(const r of Object.keys(QP))for(const {id} of condicoes(r)){
 if(iguais[id])continue;total++;
 const pf=P[id];assert(pf,`${r}.${id}: sem perfil`);
 const cad={idade:pf.idade?Math.round((pf.idade[0]+Math.min(pf.idade[1],80))/2):45,...(pf.sexo?{sexo:pf.sexo==='f'?'feminino':'masculino'}:{})},resp=[];let t,plano;
 for(let n=0;n<=10;n++){
  plano=m.plano(QP[r],cad,resp);t=m.teia(plano).find(x=>x.regiaoId===r);if(!t?.atual||t.estado==='fechada')break;
  const nota=o=>{const e=o.efeitos||{},me=e[id]||0,ramo=Math.max(0,...Q[r].filter(q=>(q.requer||[]).includes(t.atual.perguntaId+':'+o.id)).flatMap(q=>q.opcoes.map(x=>(x.efeitos||{})[id]||0)));
   if(o.exclusiva||o.id==='nao_sabe')return me<0?-50:-.05;
   return me>0||ramo>0?100+me+ramo*.8:me<0?-50+me:-Math.max(0,...Object.entries(e).filter(([h])=>h!==id).map(([,w])=>w));};
  resp.push({id:t.atual.id,opcoes:[[...t.atual.opcoes].sort((a,b)=>nota(b)-nota(a))[0].id]});
 }
 passosMax=Math.max(passosMax,resp.length);
 const d=t?.direcionamento,ordem=d?[d.principal?.id,...d.diferenciais.map(x=>x.id)]:[];
 if(ordem[0]===id)principal++;if(!ordem.includes(id))fora.push(r+'.'+id);
 // O que a entrevista aponta chega ao exame; suspeita que pede encaminhamento encaminha; a conduta nunca manda voltar ao que não existe.
 for(const x of ordem.filter(Boolean))if(!plano.hipoteses.some(h=>h.regiaoId===r&&h.id===x))semExame.push(r+'.'+x);
 if(ordem[0]===id&&E.encaminhar[id]&&!new RegExp('^Encaminhar para '+E.encaminhar[id]).test(d.conduta))semEncaminhar.push(r+'.'+id);
 if(/voltar aos diferenciais/.test(d?.conduta||''))semSaida.push(r+'.'+id);
}
assert.deepEqual(fora,[],'condições que a entrevista não alcança');
assert.deepEqual([...new Set(semExame)],[],'apontadas na entrevista e ausentes do exame');
assert.deepEqual(semEncaminhar,[],'suspeita sem conduta de encaminhar');assert.deepEqual(semSaida,[],'conduta sem saída');
assert(total>=237,`banco encolheu: ${total}`);
assert(principal/total>=.95,`hipótese principal em ${principal}/${total}`);
assert(passosMax<=10);
// 3. Idade e sexo vêm do cadastro: a opção some só quando o cadastro diz o contrário.
const opcoes=(cad,resp)=>m.teia(m.plano('Dor no quadril.',cad,resp))[0],virilha=[{id:'check:quadril:local',opcoes:['virilha']}];
const ids=(cad)=>{const t=opcoes(cad,virilha);return [t.atual,...t.outras].find(q=>q?.perguntaId==='ramo_virilha').opcoes.map(o=>o.id);};
assert(!ids({idade:50,sexo:'masculino'}).includes('gestante_pelve_q'));assert(ids({idade:30,sexo:'feminino'}).includes('gestante_pelve_q'));
assert(!ids({idade:50}).includes('crianca_mancando'));assert(ids({idade:9}).includes('crianca_mancando'));assert(ids({}).includes('crianca_mancando'));
// 4. Quem já disse que começou sem trauma não é perguntado sobre trauma.
const perguntas=i=>m.perguntas(m.plano('Dor no joelho.',{idade:40},[{id:'check:joelho:inicio',opcoes:[i]}])).map(p=>p.texto).join('|');
assert(!/trauma recente/.test(perguntas('gradual')));
// 5. Toda condição marcada para encaminhar ou descartar existe no banco.
const todas=new Set(Object.keys(QP).flatMap(r=>condicoes(r).map(x=>x.id)));
for(const id of [...Object.keys(E.encaminhar),...E.descartar])assert(todas.has(id),'encaminhar/descartar inexistente: '+id);
for(const r of Object.keys(QP))for(const x of condicoes(r))assert(!/\(encaminhar\)/i.test(x.nome),'o nome não carrega conduta: '+x.nome);
// 6. "Nenhuma destas" não apaga um quadro grave: ele continua a descartar.
const irradiada=m.teia(m.plano('Dor cervical.',{idade:60},[{id:'check:cervical:irradiacao',opcoes:[Q.cervical.find(q=>q.id==='ramo_irradiada_cerv').requer[0].split(':')[1]]},{id:'check:cervical:ramo_irradiada_cerv',opcoes:['nao_sabe']},{id:'check:cervical:inicio',opcoes:['gradual']}]))[0].direcionamento;
if(irradiada?.principal){assert([...irradiada.diferenciais,...irradiada.descartar].some(x=>x.id==='mielopatia_cervical_suspeita'));assert(/mielopatia|^Encaminhar/i.test(irradiada.conduta));}
// 7. Condição negada por escrito não ganha prioridade; negativa de outra coisa não apaga a condição.
const nota=(t,id)=>m.plano(t,{idade:45},[]).hipoteses.find(h=>h.id===id)?.prioridadeOrdenacao||0;
for(const [q,c,id] of [['Dor cervical.','cirurgia cervical','pos_operatorio_cervical'],['Dor no ombro.','prótese de ombro','pos_operatorio_artroplastia_ombro'],['Dor no punho.','fratura de punho','fratura_radio_distal_reabilitacao'],['Dor no cotovelo.','túnel cubital','tunel_cubital'],['Dor no joelho.','lesão do LCA','lesao_lca']]){
 const base=nota(q,id);assert(nota(`${q} Diagnóstico de ${c}.`,id)>base,'afirmada: '+c);
 for(const v of ['Nega','Nunca teve','Não tem','Sem','Exame descartou'])assert(nota(`${q} ${v} ${c}.`,id)<=base,`${v} ${c}`);
 assert(nota(`${q} Exame não descartou ${c}.`,id)>base,'não descartada: '+c);
}
assert(nota('Dor cervical sem melhora após cirurgia cervical.','pos_operatorio_cervical')>3);
assert(nota('Dor no joelho. Nega cirurgia, mas teve lesão do LCA.','lesao_lca')>3);
console.log(`Entrevista: ${total} condições, ${principal} como hipótese principal e o restante entre os diferenciais; até ${passosMax} perguntas.`);
