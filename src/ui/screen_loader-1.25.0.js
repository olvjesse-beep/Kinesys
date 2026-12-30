/* KineSys 1.25 — carregamento sob demanda e ciclo de vida das telas.
 * Fase 2C: preserva IDs, funções públicas, contratos e regras clínicas.
 * Módulos são baixados apenas no primeiro acesso e permanecem em memória.
 */
(function(){
    'use strict';

    const VERSION='1.25.29-diagnostico-relatorio-r1';
    const ASSET_REVISION='20261226-polimento-r1';
    const TEMPO_ESPERA_AVALIACAO=20000;
    const carregamentos=new Map();
    const estilos=new Map();
    const fragmentos=new Map();
    const bundles=new Map();
    let revisaoNavegacao=0;
    let telaEmPreparacao=null;
    let avisoPreparacao=null;
    let telaAtiva=document.querySelector('.tela.ativa')?.id||'';

    const BUNDLES=Object.freeze({
        tela_avaliacao:Object.freeze({
            id:'avaliacao',
            fragment:'screens/tela_avaliacao.html?v=20261030-edicao-diagnostico-r1&finalizacao=20261130-r1&entrevista_mobile=20261219-r1&opcao9=20261220-r4&fio=20261226-fio-r1&cobertura=20261226-r1',
            styles:Object.freeze([
                'styles/design_clinical.css?v=20261012-visual-harmony-r1',
                'styles/design_clinical_direction-1.17.0.css',
                'styles/design_evaluation_workspace-1.18.0.css?v=20261024-semantica-seis-r2&finalizacao=20261130-r1',
                'styles/design_evaluation_context-1.18.3.css?v=20261025-relatorio-cirurgias-r1&anterior=20261024-medicamentos-individuais-r1&eva=20261026-lightglass-r1',
                'styles/avaliacao_experiencia-1.22.0.css?v=20261013-evaluation-option3-r2',
                'styles/clinical_reasoning_hma-3.0.0.css?v=20260910-r1&queixas=20261127-lado-r1&radar=20261219-entrevista-r1&entrevista_mobile=20261219-r1&check=20261219-r3&teia=20261219-r1',
                'styles/radar_clinico_focus-3.0.0.css?v=20260910-r1&modelo03=20261219-r1',
                'styles/dialog_rascunho_focus-1.0.0.css?v=20260910-r1',
                'styles/evaluation_free_exam-1.0.0.css?v=20261023-exame-livre-r1',
                'styles/avaliacao_opcao9-1.0.0.css?achados=20261226-r1&v=20261221-cirurgia-r1&fio=20261226-fio-r1&cobertura=20261226-r1&posop=20261228-r1'
            ]),
            scripts:Object.freeze([
                'src/clinical/cirurgias-1.18.0.js?v=20260902-r1',
                'database/medicamentos_anvisa-20261024.js',
                'database/medicamentos.js',
                'src/clinical/medication_interactions-1.0.0.js?v=20261220-r1',
                'database/irradiacao_clinica.js',
                'database/mapeamento_regioes-1.0.0.js?v=20260911-phase3b-r1',
                'database/mapeamento_clinico_core-1.0.0.js?v=20260911-phase3e-r1',
                'src/clinical/clinical_language_rules-1.0.0.js?v=20261025-relatorio-cirurgias-r1&anterior=20261024-linguagem-contextual-r2&auditoria=20261027-relatorio-dosagens-r1&redacao=20261028-redacao-coesa-r1&validacao=20261130-r1&aviso=20261209-r1',
                'src/clinical/clinical_vocabulario_paciente-1.0.0.js?v=20261219-armadilhas-r3&texto=20261219-r1',
                'src/clinical/clinical_semantic_graph-1.0.0.js?rodadas=20261220-r1&coordenacao=20261220-r1&v=20261025-relatorio-cirurgias-r1&anterior=20261024-linguagem-contextual-r2&auditoria=20261027-relatorio-dosagens-r1&redacao=20261028-redacao-coesa-r1&validacao=20261130-r1&cadastro=20261219-r1&armadilhas=20261219-r3',
                'src/clinical/clinical_document_analyzer-1.0.0.js?achados=20261226-r1&formal=20261220-r1&v=20261025-relatorio-cirurgias-r1&anterior=20261024-linguagem-contextual-r2&audit=20261026-completa-r1&narrativa=20261026-assuntos-r1&auditoria=20261027-relatorio-dosagens-r1&redacao=20261028-redacao-coesa-r1&validacao=20261130-r1',
                'src/clinical/evaluation_document_review-1.0.0.js?v=20261024-semantica-seis-r2&finalizacao=20261130-r1',
                'database/clinical_evidence_profiles-1.0.0.js?v=20261027-radar-condicoes-r1',
                'src/clinical/clinical_evidence_reasoning-1.0.0.js?v=20261027-radar-condicoes-r1',
                'src/clinical/clinical_engine-1.17.0.js?achados=20261226-r1&v=20261106-aprovacao-hipotese-r1&anterior=20261024-linguagem-contextual-r2&radar=20261219-entrevista-r1&qualidade=20261219-r2&entrevista_mobile=20261219-r1&opcao9=20261220-r4&fio=20261226-fio-r1&cobertura=20261226-r1&posop=20261228-r1',
                'src/clinical/evaluation_free_exam-1.0.0.js?achados=20261226-r1&v=20261023-exame-livre-r1&eva=20261026-lightglass-r1&narrativa=20261026-assuntos-r1&queixas=20261127-r1&sintese=20261130-r1&cobertura=20261226-r1',
                'src/clinical/evaluation_workspace-1.17.0.js?achados=20261226-r1&rodadas=20261221-quebra-r1&v=20261106-diagnostico-relatorio-r1&laco=20261220-r1&corrido=20261220-r1&formal=20261220-r6&cirurgias=20261025-relatorio-cirurgias-r1&anterior=20261024-linguagem-contextual-r2&narrativa=20261026-assuntos-r1&auditoria=20261027-relatorio-dosagens-r1&redacao=20261028-redacao-coesa-r1&queixas=20261127-r1&sintese=20261130-r1&finalizacao=20261130-r1&validacao=20261130-r1&radar_laudo=20261219-r1&qualidade=20261219-r2&fio=20261226-fio-r1&cobertura=20261226-r3&posop=20261228-r1&narrativa=20261230-r1',
                'src/clinical/proms_escalas.js?v=20261226-fio-r1',
                'src/clinical/evaluation_funcional_plano-1.0.0.js?v=20261226-fio-r1&cobertura=20261226-r1&posop=20261228-r1&narrativa=20261230-r1',
                'src/clinical/evaluation_context_panels-1.18.3.js?opcao9=20261221-cirurgia-r1&v=20261025-relatorio-cirurgias-r1&anterior=20261020-contexto-indice-r1&eva=20261026-lightglass-r1&queixas=20261127-lado-r1&radar=20261219-entrevista-r1&check=20261219-r3&teia=20261219-r1&fio=20261226-fio-r1&cobertura=20261226-r1',
                'src/clinical/avaliacao_experiencia-1.22.0.js?v=20261012-visual-harmony-r4&finalizacao=20261130-r1',
                'database/condicoes_ampliadas-1.0.0.js?v=20261221-ampliadas-r6&cobertura=20261226-r3',
                'database/perfil_paciente_condicoes-1.0.0.js?v=20261219-cadastro-r5&cobertura=20261226-r1',
                'database/perguntas_check-1.0.0.js?v=20261219-check-r3',
                'database/perguntas_teia-1.0.0.js?v=20261219-teia-r4',
                'database/perguntas_redacao-1.0.0.js?v=20261226-fio-r2',
                'database/entrevista_clinica-1.0.0.js?v=20261226-cobertura-r1&cobertura=20261226-r3',
                'src/clinical/teia_relatorio-1.0.0.js?v=20261226-fio-r2&narrativa=20261230-r1',
                'database/exame_redacao-1.0.0.js?v=20261226-redacao-r1',
                'database/exame_partes-1.0.0.js?v=20261226-r1',
                'src/clinical/exame_relatorio-1.0.0.js?v=20261226-partes-r1&narrativa=20261230-r1',
                'database/pos_operatorio_fases-1.0.0.js?v=20261228-r1',
                'src/clinical/pos_operatorio-1.0.0.js?v=20261228-r1',
                'src/clinical/clinical_reasoning_hma-3.0.0.js?rodadas=20261221-quebra-r1&opcao9=20261220-r3&v=20261027-radar-condicoes-r1&queixas=20261127-hma-unica-r1&validacao=20261130-r1&radar=20261219-entrevista-r1&qualidade=20261219-r2&entrevista_mobile=20261219-r1&cadastro=20261219-r1&check=20261219-r3&armadilhas=20261219-r2&teia=20261219-r4&desempenho=20261219-r1&laco=20261220-r1&fio=20261226-fio-r1&cobertura=20261226-r3&posop=20261228-r1',
                'src/clinical/clinical_region_loader-1.0.0.js?v=20261022-radar-evidencias-r1&qualidade=20261219-r2&ampliadas=20261219-r1'
            ]),
            afterLoad(){
                window.inicializarSugestoesAvaliacaoKineSys?.();
                if(typeof window.atualizarMotorClinico3KineSys==='function'){
                    window.atualizarMotorClinico3KineSys(true);
                }
                window.renderizarRadarHMAKineSys?.();
            }
        }),
        tela_financeiro:Object.freeze({
            id:'financeiro',
            styles:Object.freeze([
                'styles/financeiro_workspace-1.20.1.css?v=20260901-r1&polimento=20261226-r1',
                'styles/financeiro_lancamentos-1.20.0.css?v=20260901-r2',
                'styles/financeiro_alignment.css?v=20260909-align-r4&audit=20261026-completa-r1&polimento=20261226-r1'
            ]),
            scripts:Object.freeze([
                'src/finance/pendencias_financeiras-1.19.0.js?v=20260901-r2&audit=20261026-completa-r1&polimento=20261226-r1&confiavel=20261226-confiavel-r1',
                'src/finance/descontos_financeiros-1.20.0.js?v=20260909-r2&polimento=20261226-r1&confiavel=20261226-confiavel-r1',
                'src/finance/balanco_financeiro_admin-1.19.0.js?v=20260904-integracao-r1&polimento=20261226-r1&confiavel=20261226-confiavel-r1',
                'src/admin/analise_admin-1.19.0.js?v=20260901-r2&audit=20261026-completa-r1&polimento=20261226-r1&confiavel=20261226-confiavel-r1',
                'src/finance/financeiro_workspace-1.20.1.js?v=20260901-r1&paciente=20261106-r1',
                'src/finance/financeiro_lancamentos-1.20.0.js?v=20260904-integracao-r1&audit=20261026-completa-r1&confiavel=20261226-confiavel-r1'
            ])
        }),
        tela_relatorio:Object.freeze({
            id:'relatorio',
            styles:Object.freeze([
                'styles/relatorio_prontuario-1.0.0.css?v=20261226-r2'
            ]),
            scripts:Object.freeze([
                'src/reports/relatorio_prontuario-1.0.0.js?v=20261226-r2'
            ]),
            afterLoad(){
                window.KineSysRelatorioProntuario?.iniciar();
            }
        }),
        tela_exercicios:Object.freeze({
            id:'exercicios',
            fragment:'screens/tela_exercicios.html?v=20261221-atm-r1',
            styles:Object.freeze([
                'styles/exercicios_tela-1.0.0.css?v=20261221-zoom-r2&polimento=20261226-r1'
            ]),
            scripts:Object.freeze([
                'exercicios/icones.js?v=20261221-zoom-r1',
                'src/exercicios/exercicios_tela-1.0.0.js?v=20261221-zoom-r1'
            ]),
            afterLoad(){
                window.KineSysExercicios?.iniciar();
            }
        }),
        tela_acompanhamento:Object.freeze({
            id:'acompanhamento',
            fragment:'screens/tela_acompanhamento.html?v=20261212-exercicios-r4',
            styles:Object.freeze([
                'styles/acompanhamento_remoto-1.0.0.css?v=20261221-eva-queixa-r2'
            ]),
            scripts:Object.freeze([
                'src/exercicios/acompanhamento_remoto-1.0.0.js?v=20261221-eva-queixa-r2'
            ]),
            afterLoad(){
                window.KineSysAcompanhamentoRemoto?.iniciar();
            }
        }),
        tela_agenda:Object.freeze({
            id:'agenda',
            styles:Object.freeze([
                'styles/agenda_referencia-1.20.0.css?v=20260910-layout-shim-r1&layout=20261012-r6a',
                'styles/agenda_mobile-1.0.0.css?v=20260913-mobile-r2',
                'styles/agenda_mobile_grid-1.0.0.css?v=20261105-mobile-textos-r3',
                'styles/agenda_mobile_controls-1.0.0.css?v=20260914-controls-r29',
                'styles/agenda_mobile_order-1.0.0.css?v=20261214-sem-cores-r1',
                'styles/agenda_profissional_picker-1.0.0.css?v=20260914-r42',
                'styles/agenda_new_appointment_clean-1.0.0.css?v=20260914-r44'
            ]),
            scripts:Object.freeze([
                'src/agenda/agenda-1.20.0.js?v=20261104-mobile-dia-r1&compact_time=20260910-r2&data_cache=20260911-r2&patient_autocomplete=20260911-r1&audit=20261026-completa-r1&desvinculo=20261106-r1&confirmacao=20261107-r2&bloqueio-visual=20261214-r1&hoje=20261214-r1&polimento=20261226-r1&confiavel=20261226-confiavel-r1',
                'src/agenda/agenda_profissional_picker-1.0.0.js?v=20260914-r42',
                'src/agenda/agenda_new_appointment_clean-1.0.0.js?v=20260914-r43',
                'src/agenda/agenda_lifecycle-1.0.0.js?v=20261214-sem-cores-r1'
            ])
        })
    });

    function urlAbsoluta(src){const url=new URL(src,document.baseURI);url.searchParams.set('ksv',ASSET_REVISION);return url.href;}

    function carregarEstilo(src){
        const href=urlAbsoluta(src);
        if(estilos.has(href))return estilos.get(href);
        const existente=Array.from(document.querySelectorAll('link[rel="stylesheet"][href]')).find(link=>link.href===href);
        if(existente){
            const pronta=Promise.resolve(existente);
            estilos.set(href,pronta);
            return pronta;
        }
        const reservado=Array.from(document.querySelectorAll('link[rel="stylesheet"][data-kinesys-lazy-href]')).find(link=>{
            const reservadoSrc=link.dataset.kinesysLazyHref||'';
            return reservadoSrc&&urlAbsoluta(reservadoSrc)===href;
        });
        if(reservado){
            const promessa=new Promise((resolve,reject)=>{
                const aoCarregar=()=>{
                    reservado.removeEventListener('error',aoErro);
                    resolve(reservado);
                };
                const aoErro=()=>{
                    reservado.removeEventListener('load',aoCarregar);
                    reservado.removeAttribute('href');
                    reject(new Error('Falha ao carregar estilo: '+src));
                };
                reservado.addEventListener('load',aoCarregar,{once:true});
                reservado.addEventListener('error',aoErro,{once:true});
                reservado.dataset.kinesysLazy='1';
                reservado.href=href;
            });
            estilos.set(href,promessa);
            promessa.catch(()=>estilos.delete(href));
            return promessa;
        }
        const promessa=new Promise((resolve,reject)=>{
            const link=document.createElement('link');
            link.rel='stylesheet';link.href=href;link.dataset.kinesysLazy='1';
            link.addEventListener('load',()=>resolve(link),{once:true});
            link.addEventListener('error',()=>reject(new Error('Falha ao carregar estilo: '+src)),{once:true});
            document.head.appendChild(link);
        });
        estilos.set(href,promessa);
        promessa.catch(()=>estilos.delete(href));
        return promessa;
    }

    function carregarScript(src){
        const href=urlAbsoluta(src);
        if(carregamentos.has(href))return carregamentos.get(href);
        const existente=Array.from(document.scripts).find(script=>script.src===href);
        if(existente){
            const pronta=Promise.resolve(existente);
            carregamentos.set(href,pronta);
            return pronta;
        }
        const promessa=new Promise((resolve,reject)=>{
            const script=document.createElement('script');
            script.src=href;script.async=false;script.dataset.kinesysLazy='1';
            script.addEventListener('load',()=>resolve(script),{once:true});
            script.addEventListener('error',()=>reject(new Error('Falha ao carregar módulo: '+src)),{once:true});
            document.body.appendChild(script);
        });
        carregamentos.set(href,promessa);
        promessa.catch(()=>carregamentos.delete(href));
        return promessa;
    }

    async function carregarScriptsEmOrdem(lista){
        for(const src of lista)await carregarScript(src);
    }

    function anteciparScripts(lista){
        // O navegador pode baixar em paralelo. A execução continua na ordem clínica.
        const links=[];
        for(const src of lista){
            const href=urlAbsoluta(src);
            if(carregamentos.has(href))continue;
            const link=document.createElement('link');
            link.rel='preload';
            link.as='script';
            link.href=href;
            links.push(link);
            document.head.appendChild(link);
        }
        return ()=>links.forEach(link=>link.remove());
    }

    function aguardarAvaliacao(preparacao){
        let timer;
        const limite=new Promise((_,reject)=>{
            timer=setTimeout(()=>{
                const erro=new Error('A preparação da Avaliação excedeu o tempo de espera');
                erro.name='TempoEsperaAvaliacao';
                reject(erro);
            },TEMPO_ESPERA_AVALIACAO);
        });
        // Um script em trânsito ainda pode executar. Compartilhar a carga evita duplicá-lo.
        return Promise.race([preparacao,limite]).finally(()=>clearTimeout(timer));
    }

    function carregarFragmento(idTela,bundle){
        if(!bundle?.fragment)return Promise.resolve(null);
        const alvo=document.getElementById(idTela);
        if(!alvo)return Promise.reject(new Error('Tela não encontrada para montagem: '+idTela));
        if(alvo.dataset.kinesysFragmentState==='mounted')return Promise.resolve(alvo);
        if(fragmentos.has(bundle.id))return fragmentos.get(bundle.id);

        alvo.dataset.kinesysFragmentState='loading';
        const promessa=(async()=>{
            const fragmentUrl=urlAbsoluta(bundle.fragment);
            const controle=new AbortController();
            const timer=setTimeout(()=>controle.abort(),TEMPO_ESPERA_AVALIACAO);
            let html;
            try{
                const resposta=await fetch(fragmentUrl,{credentials:'same-origin',cache:'no-cache',signal:controle.signal});
                if(!resposta.ok)throw new Error('Falha ao carregar tela '+idTela+' ('+resposta.status+')');
                html=await resposta.text();
            }finally{
                clearTimeout(timer);
            }
            if(!html.trim())throw new Error('Fragmento vazio para '+idTela);
            if(/<script\b/i.test(html))throw new Error('Fragmento de tela não pode conter scripts: '+idTela);
            if(html.includes('id="'+idTela+'"')||html.includes("id='"+idTela+"'"))throw new Error('Fragmento duplicou o ID da tela: '+idTela);
            const template=document.createElement('template');
            template.innerHTML=html;
            alvo.replaceChildren(template.content.cloneNode(true));
            alvo.dataset.kinesysFragmentState='mounted';
            return alvo;
        })().catch(error=>{
            alvo.dataset.kinesysFragmentState='error';
            fragmentos.delete(bundle.id);
            throw error;
        });
        fragmentos.set(bundle.id,promessa);
        return promessa;
    }

    function bundleDaTela(idTela){return BUNDLES[idTela]||null;}

    function podeCarregarTela(idTela){
        if(idTela==='tela_login')return true;
        if(typeof usuarioLogado!=='undefined'&&!usuarioLogado)return false;
        if(typeof telaPermitida==='function'&&typeof usuarioLogado!=='undefined'&&usuarioLogado&&!telaPermitida(idTela))return false;
        return true;
    }

    async function garantirTela(idTela){
        const bundle=bundleDaTela(idTela);
        if(!bundle)return true;
        if(bundles.get(bundle.id)==='loaded')return true;
        if(bundles.get(bundle.id) instanceof Promise)return bundles.get(bundle.id);

        const promessa=(async()=>{
            const estilosProntos=Promise.all(bundle.styles.map(carregarEstilo));
            const limparPreloads=idTela==='tela_avaliacao'?anteciparScripts(bundle.scripts):null;
            try{
                const scriptsProntos=carregarFragmento(idTela,bundle).then(()=>carregarScriptsEmOrdem(bundle.scripts));
                await Promise.all([estilosProntos,scriptsProntos]);
            }finally{
                limparPreloads?.();
            }
            if(bundle.fragment){
                document.dispatchEvent(new CustomEvent('kinesys:tela-dom-pronta',{detail:{id:idTela,bundle:bundle.id,fragmento:bundle.fragment,versao:VERSION}}));
            }
            bundle.afterLoad?.();
            bundles.set(bundle.id,'loaded');
            document.dispatchEvent(new CustomEvent('kinesys:tela-modulos-prontos',{detail:{id:idTela,bundle:bundle.id,versao:VERSION}}));
            return true;
        })().catch(error=>{
            bundles.delete(bundle.id);
            throw error;
        });
        bundles.set(bundle.id,promessa);
        return promessa;
    }

    function notificarCicloVida(){
        const atual=document.querySelector('.tela.ativa')?.id||'';
        if(!atual||atual===telaAtiva)return;
        const anterior=telaAtiva;
        telaAtiva=atual;
        if(anterior)document.dispatchEvent(new CustomEvent('kinesys:tela-desativada',{detail:{id:anterior,proxima:atual}}));
        document.dispatchEvent(new CustomEvent('kinesys:tela-ativada',{detail:{id:atual,anterior}}));
    }

    function feedbackFalha(idTela,error){
        console.error('KineSys: falha ao preparar módulos da tela',idTela,error);
        const demora=idTela==='tela_avaliacao'&&['TempoEsperaAvaliacao','AbortError'].includes(error?.name);
        const mensagem=demora
            ?'A Avaliação demorou para carregar. Tente abrir novamente. Se persistir, atualize o KineSys.'
            :'Não foi possível carregar este módulo agora. Verifique a conexão e tente novamente.';
        if(typeof window.mostrarToastKineSys==='function')window.mostrarToastKineSys(mensagem,'erro',6500);
        else if(typeof window.mostrarFeedbackLogin==='function'&&idTela==='tela_login')window.mostrarFeedbackLogin(mensagem,'erro');
        else window.alert(mensagem);
    }

    function instalarNavegacaoSobDemanda(){
        const original=window.navegarPara;
        if(typeof original!=='function'||original.__kinesysScreenLoader)return;

        const sobDemanda=function(idTela,...args){
            const id=String(idTela||'');
            const bundle=bundleDaTela(id);
            const revisao=++revisaoNavegacao;
            telaEmPreparacao?.removeAttribute('aria-busy');
            telaEmPreparacao=null;
            avisoPreparacao?.remove();
            avisoPreparacao=null;
            document.body.classList.remove('kinesys-carregando-tela');

            if(!bundle||!podeCarregarTela(id)){
                const resultado=original.apply(this,arguments);
                notificarCicloVida();
                return resultado;
            }

            const tela=document.getElementById(id);
            telaEmPreparacao=tela;
            tela?.setAttribute('aria-busy','true');
            document.body.classList.add('kinesys-carregando-tela');
            const avaliacao=id==='tela_avaliacao';
            const timerAviso=avaliacao&&bundles.get(bundle.id)!=='loaded'?setTimeout(()=>{
                if(revisao===revisaoNavegacao)avisoPreparacao=window.mostrarToastKineSys?.('Carregando Avaliação…','info',TEMPO_ESPERA_AVALIACAO);
            },600):null;
            const preparacao=garantirTela(id);

            return (avaliacao?aguardarAvaliacao(preparacao):preparacao).then(()=>{
                if(revisao!==revisaoNavegacao)return false;
                const resultado=original.call(this,id,...args);
                notificarCicloVida();
                return resultado;
            }).catch(error=>{
                if(revisao===revisaoNavegacao)feedbackFalha(id,error);
                return false;
            }).finally(()=>{
                clearTimeout(timerAviso);
                if(revisao!==revisaoNavegacao)return;
                tela?.removeAttribute('aria-busy');
                telaEmPreparacao=null;
                avisoPreparacao?.remove();
                avisoPreparacao=null;
                document.body.classList.remove('kinesys-carregando-tela');
            });
        };
        sobDemanda.__kinesysScreenLoader=true;
        sobDemanda.__original=original;
        window.navegarPara=sobDemanda;
    }

    instalarNavegacaoSobDemanda();

    window.KineSysScreenLoader=Object.freeze({
        version:VERSION,
        ensure:garantirTela,
        isLoaded(idTela){const bundle=bundleDaTela(idTela);return !bundle||bundles.get(bundle.id)==='loaded';},
        isMounted(idTela){const bundle=bundleDaTela(idTela);return !bundle?.fragment||document.getElementById(idTela)?.dataset.kinesysFragmentState==='mounted';},
        current(){return document.querySelector('.tela.ativa')?.id||telaAtiva||'';}
    });
})();

