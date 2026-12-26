'use strict';
const fs=require('fs');
const assert=require('assert');
const {revisao}=require('./helpers/revisao_ativo.cjs');

const login=fs.readFileSync('src/auth/login_access-1.18.0.js','utf8');
const team=fs.readFileSync('src/admin/team_management_core-1.0.0.js','utf8');
const accessAdmin=fs.readFileSync('src/admin/access_admin-1.0.0.js','utf8');
const agenda=fs.readFileSync('src/agenda/agenda-1.20.0.js','utf8');
const agendaCss=fs.readFileSync('styles/design_agenda.css','utf8');
const agendaRefCss=fs.readFileSync('styles/agenda_referencia-1.20.0.css','utf8');
const home=fs.readFileSync('src/home/home_fisioterapeuta_util-1.24.0.js','utf8');
const homeCss=fs.readFileSync('styles/home_fisioterapeuta_util-1.24.0.css','utf8');
const html=fs.readFileSync('index.html','utf8');
const loader=fs.readFileSync('src/ui/screen_loader-1.25.0.js','utf8');

function bloco(texto,inicio,fim){const a=texto.indexOf(inicio);assert.ok(a>=0,`ausente: ${inicio}`);const b=texto.indexOf(fim,a);assert.ok(b>a,`fim ausente: ${fim}`);return texto.slice(a,b);}

// Login e administração de acesso.
assert.match(login,/typeof event\.getModifierState==='function'/,'Caps Lock deve tolerar eventos sem getModifierState');
const equipe=bloco(team,'async function carregarListaEquipe','async function excluirFuncionario');
assert.doesNotMatch(equipe,/data\.filter\(f => f\.ativo !== false\)/,'Perfis inativos não podem desaparecer da administração');
assert.match(equipe,/data-equipe-reativar/,'Lista deve permitir reativar perfil inativo');
assert.match(equipe,/data-equipe-redefinir/,'Lista deve permitir recuperar acesso');
assert.match(equipe,/window\.KineSysAccessAdmin\.open/,'Equipe deve delegar a redefinição ao módulo administrativo de acesso');
assert.match(accessAdmin,/_supabase\.functions\.invoke\('cadastrar-equipe'/,'Redefinição deve usar a Edge Function autenticada');
assert.match(accessAdmin,/action:'reset_password'/,'Redefinição deve alterar a credencial real do Supabase Auth');
assert.match(equipe,/update\(\{ ativo:true \}\)/,'Reativação deve preservar cadastro e apenas reabrir o perfil');
assert.match(html,/<th>Status<\/th>/,'Tabela deve mostrar status do perfil');
assert.match(html,/Para trocar a senha, use <strong>Definir nova senha<\/strong> na lista/,'UI deve indicar a ação própria para trocar senha, separada da edição do cadastro');

// Agenda proporcional.
assert.match(agenda,/const AGENDA_GRADE_PASSO_MIN = 10;/,'Escala da grade deve ser de 10 minutos');
assert.match(agenda,/const passo = AGENDA_GRADE_PASSO_MIN;/,'Renderização deve usar o passo proporcional');
assert.match(agenda,/passo=AGENDA_GRADE_PASSO_MIN/,'Marcador Agora deve usar a mesma escala temporal');
assert.match(agenda,/restoHora===0\?'hora-cheia':\(restoHora===30\?'meia-hora':'subhora'\)/,'Grade deve manter hierarquia visual horária');
assert.match(agendaCss,/Agenda compacta proporcional — 10 min = 1 unidade visual/,'CSS compacto deve estar presente');
assert.match(agendaCss,/AGENDA WORKSPACE COMPACT R2/,'Layout final compacto da Agenda deve existir');
assert.match(agendaCss,/height:clamp\(440px,calc\(100dvh - 210px\),760px\)!important/,'Grade deve usar o restante do viewport');
for(const seletor of agendaRefCss.replace(/\/\*[\s\S]*?\*\//g,'').match(/[^{};]*agenda-toolbar-semanal[^{};]*(?=\{)/g)||[])assert.match(seletor,/^\s*body\.ks-design-ready #agenda_painel \.agenda-toolbar-semanal/,'Folha de referência não pode alterar a barra fora do painel da Agenda');
assert.match(agendaCss,/grid-template-rows:var\(--kds-agenda-header-height\) repeat\(var\(--kds-agenda-runtime-slot-count\),minmax\(3px,1fr\)\)/,'Slots devem dividir a altura disponível');
assert.match(agendaCss,/\.agenda-agora-linha\{[\s\S]*z-index:9/,'Linha Agora deve ficar destacada acima dos compromissos');
revisao(loader,'src/agenda/agenda-1.20.0.js','Agenda lazy deve invalidar cache');
assert.match(loader,/styles\/agenda_referencia-1\.20\.0\.css\?v=20260910-layout-shim-r1/,'Shim lazy deve invalidar o CSS legado em cache');
assert.match(agenda,/agenda-geral-faixa/,'Visão da clínica deve preservar duração e separar profissionais simultâneos');
assert.doesNotMatch(html,/<script[^>]+src\/agenda\/agenda-1\.20\.0\.js/i,'Agenda deve continuar lazy');

// Meu dia clínico: somente janela seguinte de 5h (12/12/2026), com estados e lacunas livres.
assert.match(home,/const JANELA_HOME_MINUTOS = 5 \* 60;/,'Home deve limitar a janela a cinco horas');
assert.match(home,/fimJanela=Math\.min\(24\*60,inicioJanela\+JANELA_HOME_MINUTOS\)/,'Janela deve ser móvel a partir do horário atual');
const painel=bloco(home,'async function carregarPainelFisioterapeutaUtil','function atualizarPainelFisioterapeuta(');
assert.doesNotMatch(painel,/\.neq\('status','cancelado'\)/,'Cancelados devem permanecer visíveis na janela');
assert.match(home,/rotulo:'Em atendimento'/,'Estado em atendimento deve existir');
assert.match(home,/rotulo:'Atendimento concluído'/,'Estado concluído deve existir');
assert.match(home,/rotulo:'Remarcado'/,'Estado remarcado deve existir');
assert.match(home,/rotulo:'Cancelado'/,'Estado cancelado deve existir');
assert.match(home,/rotulo:'A ser atendido'/,'Estado futuro deve existir');
const statusBlock=bloco(home,'function situacaoTemporal','function diaSemanaISOHome');
assert.ok(statusBlock.indexOf("rotulo:'Atendimento concluído'") < statusBlock.indexOf("rotulo:'Remarcado'"),'Concluído deve prevalecer sobre origem por reagendamento');
assert.ok(statusBlock.indexOf("rotulo:'Em atendimento'") < statusBlock.indexOf("rotulo:'Remarcado'"),'Em atendimento deve prevalecer sobre origem por reagendamento');
assert.match(equipe,/colspan=\"7\"/,'Estados vazio/erro da tabela devem respeitar as sete colunas');
assert.match(home,/function intervalosLivresHome/,'Home deve calcular lacunas livres reais da jornada');
assert.match(home,/nome\.textContent='Horário livre'/,'Lacunas devem ser explicitamente rotuladas');
assert.match(home,/contextoAgendaHomeFisioterapeuta=contexto\|\|null/,'Jornada e bloqueios devem vir do contexto seguro da Agenda');
assert.doesNotMatch(home,/LIMITE_COMPACTO/,'Home não deve voltar ao recorte arbitrário de três itens');
assert.match(homeCss,/is-free/,'Estado visual de horário livre deve existir');
assert.match(homeCss,/is-cancelled/,'Cancelamento deve ter estado visual próprio');
assert.match(homeCss,/is-rescheduled/,'Reagendamento deve ter estado visual próprio');

// Cache dos arquivos alterados: revisão explícita, sem congelar qual é.
for(const ativo of ['src/core/script-1.18.0.js','src/ui/screen_loader-1.25.0.js','src/auth/login_access-1.18.0.js','src/home/home_fisioterapeuta_util-1.24.0.js'])revisao(html,ativo);

console.log('Access + Agenda compact + Home 4h contract: OK');
