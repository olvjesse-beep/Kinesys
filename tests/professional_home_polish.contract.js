'use strict';
const fs=require('fs');
const assert=require('assert');
const {revisao}=require('./helpers/revisao_ativo.cjs');

const polish=fs.readFileSync('src/home/home_profissional_polish-1.0.0.js','utf8');
const html=fs.readFileSync('index.html','utf8');
const meuDia=fs.readFileSync('src/home/home_fisioterapeuta_util-1.24.0.js','utf8');
const css=fs.readFileSync('styles/home_profissional_dashboard-1.0.0.css','utf8');

assert.match(polish,/data-ks-home-detail=\"recentes\"/,'polish deve remover o resumo estrutural de cadastros 24h');
assert.match(polish,/ks-home-overview/,'polish deve retirar o overview legado inteiro da Home profissional');
assert.doesNotMatch(polish,/closest\('\.card,article,section'\)/,'polish não pode subir até a própria seção tela_home ao procurar o card legado');
assert.match(polish,/ks_prof_pendencias_btn/,'polish deve preservar o controle de pendências');
assert.match(polish,/ks-fisio-header-actions/,'pendências deve integrar o grupo de ações do Meu dia clínico');
assert.match(polish,/ks-prof-greeting-clean/,'saudação deve receber tratamento visual sem outline indevido');
assert.match(polish,/addEventListener\('kinesys:meu-dia-atualizado',aplicar\)/,'polish deve acompanhar o evento do Meu dia');
assert.match(meuDia,/kinesys:meu-dia-atualizado/,'Meu dia deve emitir o evento consumido pelo polish');
assert.doesNotMatch(polish,/MutationObserver/,'polish não deve observar o DOM inteiro');
assert.doesNotMatch(polish,/setInterval\s*\(/,'polish não pode criar polling');
// A lista não repete linhas porque o Meu dia publica a fotografia inteira de uma vez; o polish não mexe nela.
assert.match(meuDia,/lista\.replaceChildren\(fragmento\)/,'Meu dia deve substituir a lista de forma atômica');
assert.doesNotMatch(polish,/ks-fisio-day-row|painel_fisio_lista/,'polish não pode alterar linhas do Meu dia');
revisao(html,'src/home/home_profissional_polish-1.0.0.js','index deve carregar o polish da Home profissional');
assert.match(css,/:has\(#ks_home_recent_count\)/,'CSS deve ocultar defensivamente o card legado de cadastros');
assert.match(css,/\.ks-prof-home-active \.ks-home-overview\{display:none!important\}/,'Home profissional deve ocultar estruturalmente o overview operacional legado');
assert.match(css,/@media\(max-width:620px\)[\s\S]*#ks_home_hero\{display:none!important\}/,'telefone deve remover o hero redundante e liberar espaço vertical');
assert.match(css,/min-height:44px/,'ações móveis devem manter alvo de toque de pelo menos 44px');
assert.match(css,/ks-prof-greeting-clean/,'CSS deve remover contorno indevido da saudação');
assert.match(css,/\[data-ks-fisio-agenda\]/,'mobile deve destacar Agenda como ação principal do Meu dia clínico');
assert.match(css,/#ks_prof_pendencias_badge[\s\S]*position:absolute/,'badge de pendências deve funcionar como indicador sobreposto no mobile');
assert.match(css,/\.ks-prof-empty-state\.compact[\s\S]*text-align:left!important/,'estado vazio de notificações deve ser compacto e alinhado à leitura mobile');
assert.match(css,/@media\(max-width:430px\)/,'telefone estreito deve ter refinamento responsivo dedicado');

console.log('professional_home_polish.contract.js OK');
