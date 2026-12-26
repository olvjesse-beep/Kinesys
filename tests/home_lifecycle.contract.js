const assert=require('assert');
const fs=require('fs');
const home=fs.readFileSync('src/home/home_detalhes-1.18.5.js','utf8');

assert.doesNotMatch(home,/new MutationObserver\(\(\)=>\{if\(!home\.classList\.contains\('ativa'\)\)fecharAtendimentosHome\(false\);\}\)/,'Home não deve observar classe apenas para fechar atendimentos');
assert.doesNotMatch(home,/new MutationObserver\(\(\)=>\{if\(!home\.classList\.contains\('ativa'\)\)fecharPendenciasHome\(false\);\}\)/,'Home não deve observar classe apenas para fechar pendências');
assert.doesNotMatch(home,/setInterval\(\(\)=>\{if\(document\.visibilityState==='visible'&&document\.getElementById\('tela_home'\)\?\.classList\.contains\('ativa'\)\)/,'polling global antigo de 60 s não pode permanecer');
// A atualização periódica pertence a src/agenda/agenda_atualizacao_automatica-1.0.0.js (09/11/2026); os cartões da Home não consultam sozinhos.
assert.doesNotMatch(home,/setInterval\(/,'detalhes da Home não podem manter polling próprio');
assert.match(home,/document\.addEventListener\('kinesys:tela-ativada',event=>/,'Home deve reagir ao lifecycle oficial de ativação');
assert.match(home,/document\.addEventListener\('kinesys:tela-desativada',event=>/,'Home deve reagir ao lifecycle oficial de desativação');
assert.match(home,/fecharAtendimentosHome\(false\);[\s\S]*fecharPendenciasHome\(false\);/,'saída da Home deve fechar diálogos sem devolver foco');
assert.match(fs.readFileSync('src/agenda/agenda_atualizacao_automatica-1.0.0.js','utf8'),/visibilityState/,'atualização automática deve respeitar a visibilidade do documento');
console.log('Home lifecycle contract OK');
