'use strict';
const fs=require('fs');
const assert=require('assert');

const login=fs.readFileSync('src/auth/login_access-1.18.0.js','utf8');
const admin=fs.readFileSync('src/admin/access_admin-1.0.0.js','utf8');
const recovery=fs.readFileSync('recuperar-acesso.html','utf8');
const edge=fs.readFileSync('supabase/functions/cadastrar-equipe/index.ts','utf8');
const index=fs.readFileSync('index.html','utf8');
const core=fs.readFileSync('src/core/script-1.18.0.js','utf8');
const team=fs.readFileSync('src/admin/team_management_core-1.0.0.js','utf8');

assert.match(login,/kinesys_meus_perfis/,'login must resolve profiles from the authenticated account');
assert.doesNotMatch(login,/filter\(p=>normalize\(p\.tipo\)===selectedRole\)/,'login must not pre-filter profiles by a role chosen before authentication');
assert.match(login,/profiles\.length===1/,'single real profile must enter without a second role choice');
assert.match(login,/Selecione seu perfil/,'multiple real profiles must be selectable after authentication');
assert.match(login,/https:\/\/app\.fisiofixfisioterapia\.com\/recuperar-acesso\.html/,'self-service recovery must target the canonical production recovery page');
assert.match(login,/\.ks-access-tabs'\)\?\.setAttribute\('hidden'/,'legacy role tabs must be hidden from the unified login');

assert.match(recovery,/auth\.updateUser\(\{password\}\)/,'recovery page must update the authenticated recovery user password');
assert.match(recovery,/detectSessionInUrl:true/,'recovery page must consume the Supabase recovery session from the URL');
assert.match(recovery,/PASSWORD_RECOVERY/,'recovery page must recognize the recovery auth event');
assert.doesNotMatch(recovery,/service_role|SUPABASE_SERVICE_ROLE_KEY/i,'public recovery page must never contain a service role secret');

assert.match(admin,/addEventListener\('click',interceptarClique,true\)/,'team reset must intercept the legacy action in capture phase');
assert.match(admin,/action:'reset_password'/,'team reset must call the authenticated server-side reset action');
assert.match(admin,/usuarioEhMaster|MASTER_FEM/,'team password administration must remain MASTER-only in the UI');
assert.doesNotMatch(admin,/service_role|SUPABASE_SERVICE_ROLE_KEY/i,'frontend access admin must never contain a service role secret');
assert.doesNotMatch(admin,/from\('equipe'\)[\s\S]{0,180}update\(\{\s*senha/,'frontend must not store passwords in equipe.senha');

assert.match(edge,/action === 'reset_password'/,'edge function must expose the reset_password action');
assert.match(edge,/auth\.admin\.updateUserById/,'password changes must be performed by Supabase Auth admin server-side');
assert.match(edge,/\.eq\('clinica_id', caller\.clinica_id\)/,'target profile must be constrained to the caller clinic');
assert.match(edge,/activeClinics\.size > 1/,'multi-clinic identities must fail closed for direct password reset');
assert.match(edge,/kinesys_sessoes_perfil'[\s\S]{0,160}\.delete\(\)/,'profile sessions must be invalidated after an administrative password reset');
assert.match(edge,/update\(\{ senha: null \}\)/,'legacy equipe password value must be cleared, never replaced with the new password');

const resetStart=team.indexOf('async function enviarRedefinicaoAcessoFuncionario(id)');
const resetEnd=team.indexOf('async function excluirFuncionario(id)',resetStart);
assert.ok(resetStart>=0&&resetEnd>resetStart,'team reset compatibility function must exist in the dedicated team module');
const resetBlock=team.slice(resetStart,resetEnd);
assert.match(resetBlock,/KineSysAccessAdmin\?\.open/,'legacy team action must delegate to the secure access admin controller');
assert.doesNotMatch(resetBlock,/resetPasswordForEmail/,'team administration must not depend on recovery email');
assert.match(team,/>Definir nova senha<\/button>/,'team action must be labeled as direct password definition');
assert.doesNotMatch(core,/CAMPOS_PUBLICOS_PERFIL\s*=\s*\[[\s\S]{0,250}['"]senha['"]/,'public team profile projection must continue excluding the legacy password column');

assert.match(index,/styles\/access_admin-1\.0\.0\.css/,'access admin stylesheet must be loaded');
assert.match(index,/src\/admin\/access_admin-1\.0\.0\.js/,'access admin controller must be loaded');
assert.ok(index.indexOf('src/auth/login_access-1.18.0.js')<index.indexOf('src/admin/access_admin-1.0.0.js'),'access admin must load after login access and the core globals it relies on');

console.log('Access management contract OK: unified profile login, dedicated recovery and MASTER-only server-side password reset.');
const teamPresentation=fs.readFileSync('src/core/design_system-1.20.1.js','utf8');
const presentation=teamPresentation.slice(teamPresentation.indexOf('function prepararEquipe()'),teamPresentation.indexOf('function prepararCadastro()'));
assert.match(presentation,/ks-team-hero[\s\S]*KineSysAccessAdmin\.diagnostics\(\)[\s\S]*tela\.insertBefore\(hero,form\)/,'atalho de diagnóstico pertence ao cabeçalho visível, preservado quando o formulário vira drawer');
// Chrome novo, cache antigo ou preferência de movimento reduzido não podem
// depender de uma animação para revelar o login ou a aplicação.
assert.doesNotMatch(index, /<body[^>]*\bks-app-booting\b/, 'não ocultar o body inteiro nem depender de animação');
assert.doesNotMatch(fs.readFileSync('styles/design_screens.css','utf8'), /body\.ks-app-booting\s*\{[^}]*visibility:\s*hidden/i, 'CSS não pode esconder o body durante o bootstrap');
assert.match(fs.readFileSync('src/core/design_system-1.20.1.js','utf8'), /classList\.remove\('ks-app-booting'\)/, 'HTML legado em cache deve ser revelado sem depender de animação');
assert.match(index,/<body data-ks-startup="pending">/,'a primeira pintura mostra somente a apresentação neutra');
assert.match(index,/id="ks_startup" role="status"/,'a inicialização deve explicar o que está acontecendo');
assert.match(index,/<noscript>/,'navegador sem JavaScript recebe uma instrução explícita');
const startupCss=fs.readFileSync('styles/login_access-1.18.0.css','utf8');
assert.match(startupCss,/body\[data-ks-startup="pending"\]>:not\(#ks_startup\)/,'não exibir telas intermediárias antes de restaurar o acesso');
assert.match(startupCss,/#ks_startup \[hidden\]/,'respeitar hidden na ação de recarregar');
assert.match(login,/finally\{[\s\S]*removeAttribute\('data-ks-startup'\)/,'sucesso, sessão ausente e falha concluem a apresentação');
const foundation=fs.readFileSync('styles/design_foundation.css','utf8');
assert.match(foundation,/:is\(h1,h2,h3,h4,h5,h6\):not\(\[role="button"\]\):not\(\[role="link"\]\):not\(\[tabindex="0"\]\):focus\{outline:none/,'remover contorno somente de títulos de leitura, mesmo após remoção do tabindex');
assert.doesNotMatch(foundation,/(?:^|\n)\s*(?:\*|body)\s*:focus/,'não apagar o foco dos controles de teclado');
console.log('Boot visibility: apresentação neutra, compatibilidade e foco de leitura OK.');

// Exercita o controlador real com respostas sintéticas, sem chamadas à nuvem.
const vm=require('node:vm');
function startupHarness(options={}){
 const nodes=new Map(),frames=[],timers=new Map(),messages=[];let serial=0,authEvent;
 const node=id=>{if(!nodes.has(id))nodes.set(id,{hidden:true,style:{},value:'',textContent:'',replaceChildren(){},remove(){this.removed=true;}});return nodes.get(id);};
 const body={pending:true,removeAttribute(name){if(name==='data-ks-startup')this.pending=false;}};
 const session=options.session||(()=>Promise.resolve({data:{session:null},error:null}));
 const env={console,Promise,URLSearchParams,Option:function(text,value){this.text=text;this.value=value;},document:{body,getElementById:node,querySelector:()=>null,querySelectorAll:()=>[],addEventListener(){}},localStorage:{removeItem(){if(options.storageError)throw Error('storage indisponível');}},location:{search:options.search||'',reload(){}},autenticacaoInicializada:false,authStateSubscription:null,usuarioLogado:null,loginPerfisDisponiveis:[],loginCredencialChave:'',loginEmAndamento:false,persistirSessao(){},sincronizarEstadoAutenticacaoVisual(){},mostrarFeedbackLogin(...args){messages.push(args);},mensagemErroAutenticacao:()=>'',navegarPara(route){env.route=route;},liberarAcessoSistema(){env.route='tela_home';env.entries=(env.entries||0)+1;return options.navigation?.();},requestAnimationFrame:fn=>frames.push(fn),setTimeout(fn,ms){const id=++serial;timers.set(id,{fn,ms});return id;},clearTimeout:id=>timers.delete(id)};
 env._supabase=options.offline?null:{auth:{onAuthStateChange(fn){authEvent=fn;return {data:{subscription:{}}};},getSession:session},rpc:options.rpc||(()=>Promise.resolve({data:{id:'perfil-qa',tipo:'MASTER',nome:'Demonstração'},error:null}))};
 vm.runInNewContext(login+'\nthis.loginController=KineSysLogin;',env);
 return {env,node,body,frames,timers,messages,event:value=>authEvent(value),async settle(task){let finished=false,failure;task.then(()=>finished=true,error=>{finished=true;failure=error;});for(let i=0;i<100&&!finished;i++){await Promise.resolve();frames.splice(0).forEach(fn=>fn());}assert(finished,'a inicialização de teste deve concluir, sem promessa abandonada');if(failure)throw failure;await task;}};
}
// Restauração real do destino: não substituir liberarAcessoSistema por uma
// função que sempre manda à Home, pois isso escondia o hash #tela_login.
(async()=>{
 const routeSource=core.slice(core.indexOf('function liberarAcessoSistema()'),core.indexOf('function rotuloPerfil('));
 const permissions=core.slice(core.indexOf('const PERMISSOES_POR_PERFIL ='),core.indexOf('function atualizarVisibilidadeAgenda()'));
 function withRealRoute(h,hash){
  h.env.window=h.env;h.env.location.hash=hash;
  h.env.atualizarVisibilidadeOperacional=()=>{};h.env.atualizarSelectsPacientes=()=>{};h.env.popularSelectCRM=()=>{};
  const get=h.env.document.getElementById;
  h.env.document.getElementById=id=>id==='inexistente'?null:get(id);
  vm.runInNewContext(permissions+'\n'+routeSource,h.env);return h;
 }
 for(const tipo of ['MASTER','FISIOTERAPEUTA','SECRETARIA']){
  for(const [hash,destino] of [['#tela_login','tela_home'],['','tela_home'],['#inexistente','tela_home'],['#tela_agenda','tela_agenda'],['#tela_financeiro',tipo==='MASTER'?'tela_financeiro':'tela_home']]){
   const h=withRealRoute(startupHarness({session:async()=>({data:{session:{}},error:null}),rpc:async()=>({data:{id:'qa-'+tipo,tipo,nome:'Pessoa sintética'},error:null})}),hash);
   await h.settle(h.env.loginController.start());
   assert.equal(h.env.route,destino,tipo+' com rota '+hash+' deve abrir destino interno autorizado');
   assert.equal(h.env.usuarioLogado.tipo,tipo);assert(!h.body.pending);
  }
 }
 // Submissão real de senha e seleção de vínculo, com transporte sintético.
 for(const tipo of ['MASTER','FISIOTERAPEUTA'])for(const multiplos of [false,true]){
  const profiles=['MASTER','FISIOTERAPEUTA'].map(tipo=>({id:'qa-'+tipo,tipo,nome:'Pessoa sintética'}));
  let active=null,attempts=0,activations=0;
  const h=withRealRoute(startupHarness({rpc:async(name,args)=>{
   if(name==='kinesys_meus_perfis')return {data:multiplos?profiles:profiles.filter(p=>p.tipo===tipo),error:null};
   if(name==='kinesys_ativar_perfil'){activations++;active=profiles.find(p=>p.id===args.p_perfil_id);return {data:active,error:null};}
   return {data:active,error:null};
  }}),'#tela_login');
  h.node('login_form').reportValidity=()=>true;h.node('login_perfil').focus=()=>{};
  h.node('login_email').value='sintetico@example.invalid';h.node('login_senha').value='somente-teste';
  h.env._supabase.auth.signInWithPassword=async()=>{attempts++;return {data:{user:{id:'auth-sintetico'}},error:null};};
  h.env._supabase.auth.getUser=async()=>({data:{user:{id:'auth-sintetico'}},error:null});
  await h.settle(h.env.loginController.start());
  await h.env.loginController.login();
  if(multiplos){assert.equal(h.env.usuarioLogado,null);assert.equal(h.env.route,'tela_login');h.node('login_perfil').value='qa-'+tipo;await h.env.loginController.login();}
  assert.equal(h.env.route,'tela_home');assert.equal(h.env.usuarioLogado.tipo,tipo);
  assert.equal(attempts,1);assert.equal(activations,1);assert.equal(h.node('login_senha').value,'');
 }
 const denied=withRealRoute(startupHarness(),'#tela_login');
 denied.node('login_form').reportValidity=()=>true;denied.node('login_email').value='sintetico@example.invalid';denied.node('login_senha').value='incorreta';
 denied.env._supabase.auth.signInWithPassword=async()=>({data:null,error:{message:'Invalid login credentials'}});
 await denied.settle(denied.env.loginController.start());await denied.env.loginController.login();
 assert.equal(denied.env.usuarioLogado,null);assert.equal(denied.env.route,'tela_login');
 console.log('Login route regression: administrador, fisioterapeuta e secretaria deixam #tela_login; links autorizados/restauração/permissões preservados.');
 console.log('Login submit regression: senha + vínculo único/múltiplo abrem Home nos dois perfis; senha inválida permanece bloqueada.');
})().catch(error=>{console.error(error);process.exitCode=1;});
(async()=>{
 const absent=startupHarness();await absent.settle(absent.env.loginController.start());assert(!absent.body.pending);assert.equal(absent.env.route,'tela_login');assert.equal(absent.env.usuarioLogado,null);
 let finishNavigation;const active=startupHarness({session:async()=>({data:{session:{}},error:null}),navigation:()=>new Promise(resolve=>finishNavigation=resolve)});const starting=active.env.loginController.start();for(let i=0;i<12;i++)await Promise.resolve();assert(active.body.pending,'não revelar painel durante navegação inicial');assert.equal(active.env.entries,1);finishNavigation();await active.settle(starting);assert(!active.body.pending);assert.equal(active.env.route,'tela_home');assert.equal(active.env.usuarioLogado.id,'perfil-qa');
 for(const options of [{offline:true},{storageError:true},{session:async()=>{throw Error('falha de rede');}}]){const h=startupHarness(options);await h.settle(h.env.loginController.start());assert(!h.body.pending);assert.equal(h.env.usuarioLogado,null);assert(h.messages.some(x=>/recuperar o acesso/.test(x[0])));}
 const recovery=startupHarness({search:'?recuperar=1'});await recovery.settle(recovery.env.loginController.start());assert(!recovery.body.pending);assert.equal(recovery.node('login_acesso_nova_senha').hidden,false);assert.equal(recovery.env.entries,undefined);
 let finishProfile;const race=startupHarness({session:async()=>({data:{session:{}},error:null}),rpc:()=>new Promise(resolve=>finishProfile=resolve)});const loading=race.env.loginController.start();for(let i=0;i<12;i++)await Promise.resolve();race.event('SIGNED_OUT');finishProfile({data:{id:'antigo',tipo:'MASTER'},error:null});await race.settle(loading);assert.equal(race.env.usuarioLogado,null);assert.equal(race.env.entries,undefined);assert.equal(race.env.route,'tela_login');
 let finishSession;const slow=startupHarness({session:()=>new Promise(resolve=>finishSession=resolve)});const waiting=slow.env.loginController.start();[...slow.timers.values()].filter(t=>t.ms===12000).forEach(t=>t.fn());await slow.settle(waiting);assert(!slow.body.pending,'timeout libera login sem esperar conexão indefinidamente');assert.equal(slow.env.route,'tela_login');finishSession({data:{session:{}},error:null});for(let i=0;i<8;i++)await Promise.resolve();assert.equal(slow.env.entries,undefined,'sessão tardia não entra após o timeout');
 const suspended=startupHarness();const hiddenStart=suspended.env.loginController.start();for(let i=0;i<12;i++)await Promise.resolve();[...suspended.timers.values()].find(t=>t.ms===500).fn();await hiddenStart;assert(!suspended.body.pending,'requestAnimationFrame suspenso em segundo plano não mantém a apresentação para sempre');
 console.log('Startup runtime: sessão válida/ausente, rede, storage, recuperação, saída concorrente e espera prolongada OK.');
})().catch(error=>{console.error(error);process.exitCode=1;});

// Diagnóstico real: fila offline limitada, reconhecimento sem credenciais e envio confirmado.
(async()=>{
 const {webcrypto}=require('node:crypto');const diagnostics=fs.readFileSync('src/auth/access_diagnostics-1.0.0.js','utf8');
 const storage=new Map(),listeners={},timers=new Map(),calls=[];let seq=0,fail=true;
 const env={crypto:webcrypto,TextEncoder,Uint8Array,Date,Set,JSON,URL,Blob,AbortController,navigator:{onLine:false},localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)},document:{getElementById:()=>null,addEventListener:(n,fn)=>listeners[n]=fn},setTimeout(fn,ms){const id=++seq;timers.set(id,{fn,ms});return id;},clearTimeout:id=>timers.delete(id),fetch:async(url,options)=>{calls.push({url,options});if(fail)throw Error('Failed to fetch: senha SUPER_SECRETA paciente prontuario');return {ok:true,status:200,json:async()=>({ok:true,recebidos:JSON.parse(options.body).p_eventos.map(e=>e.id)})};},addEventListener:(n,fn)=>listeners[n]=fn};env.window=env;
 vm.runInNewContext(diagnostics,env);const api=env.KineSysAccessDiagnostics;await api.begin('QA@example.invalid');
 api.report('credenciais','falha_conexao',{password:'SUPER_SECRETA',token:'TOKEN',message:'Paciente teste',status:503});
 let queued=JSON.parse([...storage.values()][0]);assert.equal(queued.length,1);assert.match(queued[0].conta_ref,/^[a-f0-9]{64}$/);assert(!JSON.stringify(queued).includes('SUPER_SECRETA'));assert(!JSON.stringify(queued).includes('QA@'));assert(!JSON.stringify(queued).includes('Paciente'));assert.equal(calls.length,0);
 assert.equal(api.classify({code:'invalid_credentials'}),'credenciais_invalidas');assert.equal(api.classify({message:'Failed to fetch'}),'rede_indisponivel');env.navigator.onLine=true;assert.equal(api.classify({message:'Failed to fetch'}),'falha_conexao');assert.equal(api.classify({status:429}),'limite_tentativas');assert.equal(api.classify({name:'TimeoutError'}),'tempo_esgotado');
 await api.flush();assert.equal(JSON.parse([...storage.values()][0]).length,1,'falha no envio não apaga fila');assert.equal(calls.length,1,'sem recursão ou loop de telemetria');fail=false;await api.flush();assert.equal(JSON.parse([...storage.values()][0]).length,0,'remove somente eventos confirmados pelo servidor');
 env.navigator.onLine=false;for(let i=0;i<40;i++)api.report('inicializacao','tempo_esgotado');assert.equal(JSON.parse([...storage.values()][0]).length,30,'armazenamento limitado');
 assert(index.indexOf('src/auth/access_diagnostics-1.0.0.js')<index.indexOf('assets/vendor/supabase-js-'),'diagnóstico inicia antes da biblioteca de conexão');
 console.log('Diagnóstico: hash de conta, proteção de dados, fila offline limitada, confirmação e causas finitas OK.');
})().catch(error=>{console.error(error);process.exitCode=1;});
