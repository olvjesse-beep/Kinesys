'use strict';
// Bloqueio por inatividade, arquivos internos e proteções do navegador. Dados sintéticos, sem rede.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {JSDOM}=require(process.env.JSDOM_MODULE||'jsdom');
const ler=f=>fs.readFileSync(f,'utf8');
const MIN=60000,espera=()=>new Promise(r=>setTimeout(r,20));

function tela({local={},conectado=true,agora=1e12}={}){
 const dom=new JSDOM('<!doctype html><body><input id="texto" value="em digitação"></body>',{url:'https://exemplo.test/',runScripts:'outside-only'}),w=dom.window;
 const D=w.HTMLDialogElement.prototype;
 D.showModal=function(){this.open=true;};D.close=function(){this.open=false;this.dispatchEvent(new w.Event('close'));};
 for(const [k,v] of Object.entries(local))w.localStorage.setItem(k,String(v));
 const t={agora,conferencias:0,saidas:0,resposta:{data:{user:{id:'u1'}},error:null}};
 w.Date.now=()=>t.agora;w.setInterval=()=>0;
 w.supabase={createClient:(_u,_k,o)=>{assert.equal(o.auth.persistSession,false,'conferência não grava sessão');return {auth:{signInWithPassword:async c=>{t.conferencias++;t.enviado=c;if(t.resposta instanceof Error)throw t.resposta;return t.resposta;},signOut:async()=>({})}};}};
 w.eval(`var SUPABASE_URL='x',SUPABASE_KEY='y',usuarioLogado=${conectado?"{id:'e1',nome:'Profissional'}":'null'};
  var _supabase={auth:{getSession:async()=>({data:{session:{user:{id:'u1',email:'a@exemplo.test'}}},error:null}),signOut:async()=>{window.__saiu=1;}}};`);
 w.eval(ler('src/auth/bloqueio_inatividade-1.0.0.js'));
 const el=id=>w.document.getElementById('ks_bloqueio_'+id);
 return Object.assign(t,{w,el,ativo:()=>w.KineSysBloqueio.ativo(),conferir:()=>w.KineSysBloqueio.conferir(),
  enviar:async senha=>{el('senha').value=senha;el('form').dispatchEvent(new w.Event('submit',{cancelable:true}));await espera();}});
}

(async()=>{
 {const t=tela();t.w.KineSysBloqueio.entrou();
  t.agora+=14*MIN;t.conferir();assert.equal(t.ativo(),false,'antes de 15 minutos continua aberto');
  t.agora+=MIN;t.conferir();assert.equal(t.ativo(),true,'com 15 minutos sem uso bloqueia');
  t.resposta={data:{},error:{code:'invalid_credentials',message:'Invalid login credentials'}};await t.enviar('errada');
  assert.equal(t.ativo(),true);assert.equal(t.el('aviso').textContent,'Senha incorreta.');assert.equal(t.el('senha').value,'');
  t.resposta={data:{user:{id:'outra-conta'}},error:null};await t.enviar('x');assert.equal(t.ativo(),true,'senha de outra conta não libera');
  t.resposta=new Error('Failed to fetch');await t.enviar('certa');assert.equal(t.ativo(),true);assert.match(t.el('aviso').textContent,/conexão/);
  t.resposta={data:{user:{id:'u1'}},error:null};await t.enviar('certa');
  assert.equal(t.ativo(),false);assert.equal(t.enviado.email,'a@exemplo.test');
  assert.equal(t.w.document.getElementById('texto').value,'em digitação','o que estava na tela continua');
  assert.equal(t.el('senha').value,'','senha não fica no campo');
  assert(!JSON.stringify({...t.w.localStorage}).includes('certa'),'senha nunca é gravada');}
 {const t=tela();t.w.KineSysBloqueio.bloquear();t.resposta={data:{},error:{code:'invalid_credentials'}};
  for(let i=0;i<5;i++)await t.enviar('errada');const n=t.conferencias;
  await t.enviar('errada');assert.equal(t.conferencias,n,'depois de 5 erros precisa aguardar');
  t.agora+=31000;await t.enviar('errada');assert.equal(t.conferencias,n+1);}
 {const t=tela({local:{kinesys_ultima_atividade:1e12-60*MIN}});t.conferir();assert.equal(t.ativo(),true,'sessão restaurada depois do prazo abre bloqueada');}
 {const t=tela({local:{kinesys_ultima_atividade:1e12-60*MIN}});t.w.KineSysBloqueio.entrou();t.conferir();assert.equal(t.ativo(),false,'quem acabou de entrar com senha não é bloqueado');}
 {const t=tela({local:{kinesys_tela_bloqueada:1,kinesys_ultima_atividade:1e12}});t.conferir();assert.equal(t.ativo(),true,'recarregar não libera');}
 {const t=tela({conectado:false,local:{kinesys_ultima_atividade:1}});t.conferir();assert.equal(t.ativo(),false,'tela de login não bloqueia');}
 const login=ler('src/auth/login_access-1.18.0.js');
 assert.match(login,/persistirSessao\(usuarioLogado\);clearPending\(\);\s*if\(typeof window!=='undefined'\)window\.KineSysBloqueio\?\.conferir\(\)/,'confere antes de montar a tela');

 // Arquivos internos fechados; nada do que o sistema usa é barrado.
 const ht=ler('.htaccess'),regras=[...ht.matchAll(/^\s*RewriteRule\s+(\S+)\s+-\s+\[F,L,NC\]/gm)].map(m=>new RegExp(m[1],'i'));
 assert.equal(regras.length,2);const fechado=f=>regras.some(r=>r.test(f));
 for(const f of ['AGENTS.md','PRODUCT.md','default.php','docs/HANDOFF_ARCHITECTURE.md','tests/ks_natal.test.cjs','supabase/functions/cadastrar-equipe/index.ts','SUPABASE_SQL/seguranca_01_diagnostico.sql','.github/workflows/agenda-edit-contract.yml','.agents/x','.impeccable/config.json','tools/x'])assert(fechado(f),f);
 const paginas=['index.html','recuperar-acesso.html','camera.html','agendamento/index.html','exercicios/index.html'];
 const usados=new Set(paginas);
 for(const p of paginas)for(const m of ler(p).matchAll(/(?:src|href)="([^"#?]+)/g))if(!/^(?:[a-z]+:|\/\/)/i.test(m[1]))usados.add(path.posix.join(path.posix.dirname(p),m[1]));
 for(const m of ler('src/ui/screen_loader-1.25.0.js').matchAll(/['"`]((?:src|styles|screens|database|assets)\/[^'"`?$]+)/g))usados.add(m[1]);
 assert(usados.size>100);for(const f of usados)assert(!fechado(f),'arquivo do sistema barrado: '+f);
 for(const c of ['Strict-Transport-Security','X-Content-Type-Options','X-Frame-Options','Referrer-Policy','Permissions-Policy','Content-Security-Policy'])
  assert.match(ht,new RegExp(`Header always set ${c} "[^"\\n]+" env=KINESYS_APP_HOST`),c+' só no host do aplicativo');
 const csp=ht.match(/Content-Security-Policy "([^"]+)"/)[1];
 assert.match(csp,/object-src 'none'/);assert.match(csp,/frame-ancestors 'self'/);assert(!/script-src[^;]*(?:\*|https:(?:\s|;)|unsafe-eval)/.test(csp),'script externo só por endereço declarado');

 // Código de terceiros vem do próprio servidor, em versão fixa.
 for(const p of paginas)assert(!/<script[^>]+src="(?:https?:)?\/\//i.test(ler(p)),p+' não carrega script de fora');
 assert.match(ler('index.html'),/assets\/vendor\/supabase-js-\d+\.\d+\.\d+\.js/);
 assert.equal(require('node:crypto').createHash('sha256').update(fs.readFileSync('assets/vendor/supabase-js-2.121.0.js')).digest('hex'),'4ec3b7e87b1e41c3b11e62ff3a5a066bb8f35cc18a9f06ea97e03ed58952b782','biblioteca igual ao pacote publicado');
 console.log('Segurança de acesso: bloqueio por inatividade, arquivos internos, proteções do navegador e biblioteca fixa OK.');
})().catch(e=>{console.error(e);process.exitCode=1;});
