'use strict';
/* Módulo de exercícios em casa: menu da equipe + isolamento do link do paciente.
   O link do paciente roda sem login e NÃO pode alcançar dados da clínica: só fala com
   quatro funções do banco, sempre com o token do link, e nunca usa a sessão do KineSys. */
const fs = require('fs');
const assert = require('assert');
const ler = (p) => fs.readFileSync(p, 'utf8');

// ---------- Menu e permissões ----------
const index = ler('index.html');
const ds = ler('src/core/design_system-1.20.1.js');
assert.match(index, /<li data-tela-menu="tela_exercicios"><a href="#tela_exercicios" onclick="navegarPara\('tela_exercicios'\); fecharMenu\(\); return false;"> Exercícios<\/a><\/li>/, 'Exercícios é uma aba do próprio KineSys (navegarPara), não uma página separada');
assert.match(index, /<section id="tela_exercicios" class="tela"[^>]*><\/section>/, 'seção da aba existe e é montada sob demanda');
const loader = ler('src/ui/screen_loader-1.25.0.js');
assert.match(loader, /tela_exercicios:Object\.freeze\(\{\s*id:'exercicios',\s*fragment:'screens\/tela_exercicios\.html/, 'aba usa o carregador sob demanda do KineSys');
const frag = ler('screens/tela_exercicios.html');
assert.ok(!/<script/i.test(frag), 'fragmento da aba não pode conter scripts');
assert.ok(!/id="tela_exercicios"/.test(frag), 'fragmento não duplica o ID da tela');
assert.match(frag, /<select id="exe_paciente_select">/, 'paciente escolhido pelo seletor padrão do KineSys');
assert.match(ds, /tela_exercicios: \['Exercícios',/, 'título da aba no cabeçalho do KineSys');
assert.match(ds, /PACIENTE_SELECTS = \[[^\]]*'exe_paciente_select'/, 'aba participa do contexto de paciente');
const aba = ler('src/exercicios/exercicios_tela-1.0.0.js');
assert.ok(!/createClient/.test(aba), 'aba reutiliza o cliente e o login do KineSys');
assert.ok(!fs.existsSync('exercicios/prescrever.js'), 'página avulsa antiga foi substituída pela aba');
assert.match(ds, /\['tela_evolucao','Evolução','edit'\],\['tela_exercicios','Exercícios','dumbbell'\]/, 'Exercícios fica no grupo ATENDIMENTO, depois de Evolução');
assert.match(ds, /dumbbell:'<path /, 'ícone SVG do item Exercícios');
const script = ler('src/core/script-1.18.0.js');
const perm = (perfil) => (script.match(new RegExp('\\n    ' + perfil + ':\\s+\\[([^\\]]*)\\]')) || [])[1] || '';
['MASTER', 'MASTER_FEM', 'FISIOTERAPEUTA', 'PROFISSIONAL'].forEach((p) => assert.ok(perm(p).includes("'tela_exercicios'"), `${p} deve ver Exercícios`));
['SECRETARIA', 'MEDICO', 'NUTRICIONISTA'].forEach((p) => assert.ok(!perm(p).includes('tela_exercicios'), `${p} não deve ver Exercícios`));

// ---------- Acompanhamento remoto: aba própria, separada de Exercícios ----------
assert.match(index, /<li data-tela-menu="tela_acompanhamento"><a href="#tela_acompanhamento" onclick="navegarPara\('tela_acompanhamento'\); fecharMenu\(\); return false;"> Acompanhamento remoto<\/a><\/li>/, 'Acompanhamento remoto é uma aba do menu do KineSys');
assert.match(index, /<section id="tela_acompanhamento" class="tela"[^>]*><\/section>/, 'seção da aba Acompanhamento remoto existe e é montada sob demanda');
assert.match(loader, /tela_acompanhamento:Object\.freeze\(\{\s*id:'acompanhamento',\s*fragment:'screens\/tela_acompanhamento\.html/, 'Acompanhamento remoto usa o carregador sob demanda');
assert.match(loader, /'src\/exercicios\/acompanhamento_remoto-1\.0\.0\.js\?v=/, 'carregador traz o módulo do acompanhamento');
const fragAcomp = ler('screens/tela_acompanhamento.html');
assert.ok(!/<script/i.test(fragAcomp), 'fragmento do acompanhamento não pode conter scripts');
assert.ok(!/id="tela_acompanhamento"/.test(fragAcomp), 'fragmento do acompanhamento não duplica o ID da tela');
['acr_paciente_select', 'acr_painel', 'acr_painel_lista', 'acr_area_progs', 'acr_prog', 'acr_progs', 'acr_ver_todos'].forEach((id) => assert.match(fragAcomp, new RegExp(`id="${id}"`), `fragmento do acompanhamento tem ${id}`));
assert.match(ds, /tela_acompanhamento: \['Acompanhamento remoto',/, 'título da aba Acompanhamento remoto no cabeçalho');
assert.match(ds, /\['tela_exercicios','Exercícios','dumbbell'\],\['tela_acompanhamento','Acompanhamento remoto','acompanhamento'\]/, 'Acompanhamento remoto fica em ATENDIMENTO, logo depois de Exercícios');
assert.match(ds, /acompanhamento:'<path /, 'ícone SVG do item Acompanhamento remoto');
assert.match(ds, /PACIENTE_SELECTS = \[[^\]]*'acr_paciente_select'/, 'Acompanhamento remoto participa do contexto de paciente');
assert.match(ds, /TELAS_CONTEXTO_PACIENTE_ATENDIMENTO = new Set\(\[[^\]]*'tela_acompanhamento'/, 'barra do paciente aparece no Acompanhamento remoto');
assert.match(ds, /data-patient-target="tela_acompanhamento"/, 'atalho Acompanhamento na barra do paciente');
assert.ok(!/sincronizarAtalho|exePaciente/.test(ds), 'barra do paciente não depende mais do botão antigo de Exercícios');
['MASTER', 'MASTER_FEM', 'FISIOTERAPEUTA', 'PROFISSIONAL'].forEach((p) => assert.ok(perm(p).includes("'tela_acompanhamento'"), `${p} deve ver Acompanhamento remoto`));
['SECRETARIA', 'MEDICO', 'NUTRICIONISTA'].forEach((p) => assert.ok(!perm(p).includes('tela_acompanhamento'), `${p} não deve ver Acompanhamento remoto`));
const acomp = ler('src/exercicios/acompanhamento_remoto-1.0.0.js');
assert.ok(!/createClient/.test(acomp), 'acompanhamento reutiliza o cliente e o login do KineSys');
assert.match(acomp, /window\.KineSysAcompanhamentoRemoto = Object\.freeze\(\{ iniciar, abrirNotificacao \}\)/, 'módulo do acompanhamento expõe iniciar e abrirNotificacao');
assert.ok(!/wa\.me|api\.whatsapp\.com/.test(acomp + fragAcomp), 'acompanhamento usa somente web.whatsapp.com, como o CRM');
assert.match(acomp, /target = 'whatsapp_unico_crm'/, 'acompanhamento reaproveita a mesma aba de WhatsApp do CRM');
assert.match(acomp, /obterContatoPreferencialPaciente\(p\)/, 'acompanhamento respeita responsável de paciente dependente');
assert.match(acomp, /KineSysExercicios\?\.abrirEdicao\?\.\(/, 'Editar abre o programa no editor da aba Exercícios');
assert.ok(!/exe_acomp_dialog|exe_acomp_abrir|exe_painel|exe_progs/.test(frag + aba), 'Exercícios não carrega mais a janela de acompanhamento');
assert.doesNotMatch(frag + aba, /exe_acomp_ir/, 'o editor não repete o atalho do menu');
const titulo = frag.indexOf('id="exe_titulo"');
const orientacao = frag.indexOf('id="exe_orient"');
const recolhivel = frag.indexOf('id="exe_config"');
assert.ok(titulo >= 0 && titulo < orientacao && orientacao < recolhivel, 'orientações visíveis após o nome, fora das opções de frequência');
assert.match(aba, /O link do paciente continua o mesmo\./);
const cssExe = ler('styles/exercicios_tela-1.0.0.css');
assert.match(cssExe, /#exe_bib \.exe-ex\{[^}]*flex:0 0 auto/, 'itens não encolhem quando a lista atinge o limite da rolagem');
assert.match(cssExe, /#exe_bib \.exe-ex-play\{left:auto;right:4px\}/, 'reprodução cabe nas miniaturas estreitas');
assert.match(ler('src/ui/screen_loader-1.25.0.js'), /styles\/exercicios_tela-1\.0\.0\.css\?v=20261221-zoom-r1/);
assert.match(ler('index.html'), /src\/ui\/screen_loader-1\.25\.0\.js\?[^"]*biblioteca-layout=20261214-r1/);
assert.match(cssExe, /#exe_dias \.exe-dia\s*\{[^}]*white-space:nowrap/);
const vm = require('node:vm');
const helpers = acomp.slice(acomp.indexOf('  function agruparSessoes('), acomp.indexOf('  /* ---------------- Painel da clínica'));
const { agruparSessoes, resumoSessoes } = vm.runInNewContext(helpers + '\n({ agruparSessoes, resumoSessoes })');
const registro = (dia, sessao) => ({ dia, sessao });
const seg = '2026-12-07', qua = '2026-12-09', sex = '2026-12-11';
const itensSessao = Array.from({length:5}, (_, i) => ({exercicios_execucoes: [
  registro(seg, 1), registro(sex, 1), ...(i === 0 ? [registro(qua, 1), registro(qua, 1), registro(seg, 2)] : [])
]}));
const diasSessoes = agruparSessoes(itensSessao);
const cSeg = resumoSessoes(diasSessoes.get(seg),5);
const cQua = resumoSessoes(diasSessoes.get(qua),5);
const cSex = resumoSessoes(diasSessoes.get(sex),5);
assert.equal(cSeg.concluidas,1); assert.equal(cSeg.iniciadas,1);
assert.equal(cQua.concluidas,0); assert.equal(cQua.iniciadas,1);
assert.equal(cSex.concluidas,1); assert.equal(cSex.iniciadas,0);
assert.equal(cSeg.concluidas+cQua.concluidas+cSex.concluidas,2);
assert.equal(resumoSessoes(undefined,5).concluidas,0);
assert.equal(resumoSessoes(agruparSessoes([]).get(seg),0).concluidas,0);
assert.match(acomp, /concluidas: ses, iniciadas/);
assert.match(acomp, /concluidas: sessoes, iniciadas: parciais/);
assert.match(aba, /window\.KineSysExercicios = Object\.freeze\(\{ iniciar, abrirEdicao \}\)/, 'Exercícios expõe abrirEdicao para o acompanhamento');
const avisos = ler('src/agenda/agenda_notificacoes_core-1.20.1.js');
assert.match(avisos, /KineSysAcompanhamentoRemoto\?\.abrirNotificacao\(/, 'aviso de exercício concluído abre o Acompanhamento remoto');
assert.match(avisos, /telaPermitida\('tela_acompanhamento'\)/, 'aviso respeita a permissão da aba Acompanhamento remoto');

// ---------- Link do paciente: superfície mínima ----------
const pac = ler('exercicios/index.html');
const pacJs = ler('exercicios/exercicios-publico.js');
assert.ok(!/supabase-js|supabase\.min\.js/.test(pac), 'página do paciente não carrega supabase-js (sem sessão, sem acesso a tabelas)');
assert.match(pac, /http-equiv="Content-Security-Policy"[^>]*default-src 'none'[^>]*connect-src https:\/\/yulkylvkofeisbjwnxhe\.supabase\.co/, 'CSP restringe a página do paciente ao banco do KineSys');
assert.match(pac, /<meta name="referrer" content="no-referrer">/, 'token do link não vaza por Referer para vídeos/miniaturas');
assert.match(pac, /<meta name="robots" content="noindex, nofollow">/, 'links de pacientes não são indexados');
const rpcs = [...pacJs.matchAll(/rpc\('([a-z_]+)'/g)].map((m) => m[1]);
const permitidas = new Set(['kinesys_exercicios_publico', 'kinesys_exercicios_sessao', 'kinesys_exercicios_conversa', 'kinesys_exercicios_mensagem', 'kinesys_exercicios_eva_queixa']);
const sqlQueixa = ler('supabase/migrations/20261221120000_exercicios_eva_queixa.sql');
assert.ok(sqlQueixa.includes("p_token !~ '^[a-f0-9]{20,64}$'"), 'dor da queixa só com token válido');
assert.match(sqlQueixa, /revoke all on public\.exercicios_eva_queixa from anon, public/, 'tabela da dor da queixa fechada ao público');
assert.ok(rpcs.length >= 4, 'página do paciente usa as funções por token');
rpcs.forEach((n) => assert.ok(permitidas.has(n), `função não permitida no link do paciente: ${n}`));
assert.ok(!/\/rest\/v1\/(?!rpc\/)/.test(pacJs), 'link do paciente não lê tabelas diretamente');
assert.ok(!/Authorization|access_token|createClient|sb-[a-z]+-auth-token/.test(pacJs), 'link do paciente nunca usa a sessão/login do KineSys');
assert.match(pacJs, /p_token: token/, 'toda chamada leva o token do link');
assert.match(pac, /id="c_corpo" hidden/, 'conversa do paciente começa minimizada');

// ---------- Banco: tabelas fechadas para anon, só funções por token ----------
const sql = ler('SUPABASE_SQL/exercicios_01_criar.sql') + ler('SUPABASE_SQL/exercicios_02_conversa.sql');
assert.ok(!/grant\s+(select|insert|update|delete|all)[^;]*\bto\s+[^;]*\banon\b/i.test(sql), 'nenhuma tabela de exercícios é liberada para anon');
const grantsAnon = [...sql.matchAll(/grant execute on function ([^;]+?) to anon/gi)].map((m) => m[1]);
assert.ok(grantsAnon.length >= 2, 'funções do paciente liberadas a anon');
grantsAnon.join(',').split(/,\s*(?=public\.)/).forEach((f) => assert.match(f.trim(), /^public\.kinesys_exercicios_(publico|sessao|conversa|mensagem)\(/, `anon só executa funções por token: ${f}`));
['exercicios_biblioteca', 'exercicios_programas', 'exercicios_programa_itens', 'exercicios_execucoes', 'exercicios_retornos', 'exercicios_mensagens']
  .forEach((t) => assert.match(sql, new RegExp(`alter table public\\.${t}\\s+enable row level security`), `RLS ativo em ${t}`));
assert.match(sql, /p_token !~ '\^\[a-f0-9\]\{20,64\}\$'/, 'token validado antes de qualquer consulta');
assert.match(sql, /autor = 'equipe' and exists/, 'equipe só escreve como equipe, na própria clínica');
assert.match(sql, />= 20 then return false/, 'limite diário de mensagens do paciente');

// ---------- WhatsApp no padrão do CRM (web.whatsapp.com), modelos prontos e níveis ----------
assert.ok(!/wa\.me|api\.whatsapp\.com/.test(aba + frag), 'aba usa somente web.whatsapp.com, como o CRM');
assert.match(aba, /'https:\/\/web\.whatsapp\.com\/send\?phone=' \+ numero \+ '&text=' \+ encodeURIComponent\(texto\)/, 'link direto do WhatsApp Web');
assert.match(aba, /target = 'whatsapp_unico_crm'/, 'reaproveita a mesma aba de WhatsApp do CRM');
assert.match(aba, /obterContatoPreferencialPaciente\(p\)/, 'respeita responsável de paciente dependente');
const catalogo = JSON.parse(ler('exercicios/catalogo.json'));
const videos = new Set(catalogo.itens.map((x) => x.v));
assert.ok(catalogo.itens.every((x) => [1, 2, 3].includes(x.d)), 'todo vídeo do catálogo tem nível 1, 2 ou 3');
const idsVideo = catalogo.itens.map((x) => x.v.replace(/\.mp4$/, '').split('-').pop());
assert.strictEqual(new Set(idsVideo).size, idsVideo.length, 'nenhum vídeo repetido no catálogo (mesmo ID original)');
assert.strictEqual(new Set(catalogo.itens.map((x) => x.v)).size, catalogo.itens.length, 'nenhuma chave de vídeo repetida');
const { modelos } = JSON.parse(ler('exercicios/modelos.json'));
const grupos = new Map();
assert.equal(new Set(modelos.map((m) => m.id)).size, modelos.length, "IDs de modelos únicos");
modelos.forEach((m) => {
  const niveis = grupos.get(m.grupo) || new Set();
  assert.ok(!niveis.has(m.nivel), "nível único por condição: " + m.id);
  niveis.add(m.nivel); grupos.set(m.grupo, niveis);
  const revisado = Boolean(m.objetivoClinico);
  assert.ok([1, 2, 3].includes(m.nivel) && m.itens.length >= (revisado ? 2 : 4), "modelo completo: " + m.id);
  if (revisado) {
    assert.ok(m.progressaoClinica && m.aplicabilidadeClinica, "contexto e progressão por modelo");
    assert.ok(m.referencias?.length && m.referencias.every((r) => r.titulo && new URL(r.url).protocol === "https:"), "referências verificáveis");
    assert.ok(new Set(m.itens.map((i) => i.v)).size === m.itens.length, "exercícios distintos no modelo");
  }
  m.itens.forEach((i) => assert.ok(videos.has(i.v), `vídeo do modelo existe no catálogo: ${m.id} ${i.v}`));
});
const revisados = modelos.filter((m) => m.objetivoClinico);
const condicoesRevisadas = new Set(revisados.map((m) => m.grupo));
assert.ok(condicoesRevisadas.size >= 30 && [...condicoesRevisadas].every((grupo) => [1, 2, 3].every((nivel) => revisados.some((m) => m.grupo === grupo && m.nivel === nivel))), "30 condições referenciadas com progressão nos três níveis");
['exe_niveis', 'exe_modelos_btn', 'exe_modelos', 'exe_whats'].forEach((id) => assert.match(frag, new RegExp(`id="${id}"`), `fragmento tem ${id}`));

console.log('Exercícios e Acompanhamento remoto: menu, permissões e isolamento do link do paciente OK');
