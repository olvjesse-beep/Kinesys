'use strict';
// Redação do relatório (26/12/2026): prosa clínica, resultado de cada teste preservado e suspeita dita uma vez. Dados sintéticos.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {fixture}=require('./evaluation_report_integration.test.cjs');
const banco=(()=>{const m=require('../tools/auditoria-radar/motor.cjs').carregarMotor();m.plano('Dor no joelho.',{idade:45},[]);return m.banco();})();
const FRASE_PRONTA=/resposta positiva|critério registrado|critério de ausência|Na avaliação de |Não se confirmou no exame que|A avaliação registrou|undefined|\.\.|,,| ,|\b(?:ADM|MTF|MCP|PIP|DIP|ATM|DTM)\b/;
const f=fixture(),E=f.c.window.KineSysExameRelatorio,itens=[];
for(const [regiaoId,r] of Object.entries(banco))for(const k of ['clusters','diferenciais'])for(const h of r[k]||[])if(h.testes?.length)itens.push({regiaoId,regiao:r.nome,h,testes:h.testes.map(t=>typeof t==='string'?t:t.nome||t.teste)});
assert(itens.length>=239,`banco inteiro: ${itens.length}`);

/* 1. Todo teste do banco tem redação própria, diferente para cada resultado. */
const textos=new Set(itens.flatMap(i=>i.testes));
for(const t of textos){
 const tres=['positivo','negativo','inconclusivo'].map(r=>E.frase(t,r));
 assert(tres.every(x=>x&&/^[A-ZÀ-Ý].*[^.\s]\.$/.test(x)),`sem redação: ${t}`);assert.equal(new Set(tres).size,3,`resultado indistinto: ${t}`);
 tres.forEach(x=>assert(!FRASE_PRONTA.test(x),x));
}

/* 2. Achados reunidos: ausência verificada e achado negativo na mesma frase; alternativas não entram em lista. */
{
 const t=(teste,resultado)=>({teste,resultado});
 let o=E.redigir([t('Limitação da rotação torácica','positivo')]);assert.equal(o.restantes.length,1,'texto sem redação segue a gramática anterior');
 o=E.redigir([t('Palpação do cóccix','negativo'),t('Palpação do sacro','negativo')]).oracoes;assert.equal(o[0].texto,'A palpação não provocou dor no cóccix nem no sacro.');
 o=E.redigir([t('Bandeiras vermelhas negativas','positivo')]).oracoes;assert.equal(o[0].texto,'Não havia bandeiras vermelhas.');
 o=E.redigir([t('Bandeiras vermelhas negativas','negativo')]).oracoes;assert.equal(o[0].texto,'A ausência de bandeiras vermelhas não foi confirmada.','negar a ausência não afirma a presença');
 o=E.redigir([t('Gaveta posterior a 90°','positivo'),t('Gaveta posterolateral','negativo')]).oracoes;assert.equal(o.length,2,'resultados diferentes nunca se juntam');
}

/* 3. Relatório de cada condição do banco: sem frase pronta, sem omissão e com a suspeita uma única vez. */
let comSuspeita=0;
for(const {regiaoId,regiao,h,testes} of itens){
 f.c.BANCO_MAPEAMENTO_CLINICO[regiaoId]={nome:regiao};
 f.c.window.KineSysMotorClinico3.ultimoPlano={versao:'prosa',hipoteses:[{id:h.id,nome:h.nome,regiaoId,aConfirmar:[],limiar:h.limiar,item:h}],exame:{testesPrioritarios:[]}};
 f.c.gerarSinteseMapeamento=()=>({resumoPorRegiao:[{regiao,codigoHipotese:h.id,nomeHipotese:h.nome,nivel:'avaliado',redFlags:[]}],segurancaGlobal:{pistasGlobais:[]}});
 f.tests=[{regiaoId,regiao,id:h.id,nome:h.nome,achados:testes.map((texto,i)=>({texto,resultado:i===testes.length-1&&i?'negativo':'positivo'}))}];
 const r=f.render(),exame=r.semantica.blocos.filter(b=>['exame','sintese','diagnostico'].includes(b.tipo)).map(b=>b.texto).join(' ');
 assert(!FRASE_PRONTA.test(exame),`${h.id}: ${exame}`);assert.equal(r.validacao.testesAusentes.length,0,`${h.id}: teste omitido`);
 const deExame=new Set(r.semantica.fatos.filter(x=>x.tipo==='exame').map(x=>x.id));
 assert(!r.semantica.validacao.ausentes.some(id=>deExame.has(id)),`${h.id}: achado ausente na auditoria`);
 const suspeita=/há suspeita de|o quadro é compatível com/.test(exame);if(suspeita)comSuspeita++;
 assert(!(suspeita&&/dão suporte|são compatíveis com a hipótese/.test(exame)),`${h.id}: suspeita repetida`);
 // Trocar o resultado no texto é percebido pela auditoria.
 const fato=r.semantica.fatos.find(x=>x.tipo==='exame'&&x.realizacoes?.[0]&&!x.realizacoes[0].includes(x.teste));
 if(fato){const frase=fato.realizacoes[0],baixa=frase.charAt(0).toLowerCase()+frase.slice(1),v=f.c.window.validarTextoSemanticoAvaliacaoKineSys(r.texto.replace(frase,'Resultado trocado.').replace(baixa,'resultado trocado.'));assert(v.ausentes.includes(fato.id),`${h.id}: troca não percebida`);}
}
assert(comSuspeita>20,'há casos com critério atingido');

/* 4. Texto escrito pelo profissional continua intocado. */
{const r=f.render();f.c.window.preencherLaudoAvaliacaoKineSys({...r,texto:'Texto do profissional.',textoAutomatico:false,revisado:true});f.c.window.renderizarLaudoAvaliacaoKineSys();assert(f.nodes['ks-laudo-texto'].value.startsWith('Texto do profissional.'));}
console.log(`Redação do relatório: ${textos.size} testes e ${itens.length} condições OK (${comSuspeita} com suspeita na conclusão)`);
