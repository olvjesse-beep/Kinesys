/* KineSys · relatórios montados com o que está no prontuário (sem serviço externo).
   compor() só lê; nada aqui grava avaliação, evolução ou cadastro. Sem registro, a parte não entra. */
(function(){
    'use strict';
    if(window.KineSysRelatorioProntuario)return;
    const arr=v=>Array.isArray(v)?v:[],limpo=v=>String(v??'').replace(/\s+/g,' ').trim(),texto=v=>String(v??'').replace(/\r/g,'').trim();
    const norm=v=>limpo(v).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
    const node=id=>document.getElementById(id);
    const numero=v=>v===null||v===undefined||v===''||!Number.isFinite(Number(v))?null:Number(v);
    const valor=v=>typeof v==='number'?String(v).replace('.',','):limpo(v);
    const nota10=v=>valor(v)+'/10';
    const frase=t=>{const s=limpo(t);return !s?'':/[.!?…]$/.test(s)?s:s+'.';};
    const minuscula=t=>/^[A-ZÀ-Ú]{2}/.test(t)?t:t.charAt(0).toLowerCase()+t.slice(1);
    const maiuscula=t=>t.charAt(0).toUpperCase()+t.slice(1);
    const data=d=>{const m=/^(\d{4})-(\d{2})-(\d{2})/.exec(String(d||''));return m?`${m[3]}/${m[2]}/${m[1]}`:limpo(d);};
    const diaDe=r=>String(r?.dataAvaliacao||r?.data||r?.realizadoEm||r?.dataHoraISO||'').slice(0,10);
    const juntar=l=>l.length<2?l[0]||'':l.slice(0,-1).join(', ')+' e '+l[l.length-1];

    /* Ordem das partes, o que já vem marcado e o que fica disponível em cada documento.
       Empresa e academia recebem só o necessário à finalidade. */
    const MODELOS=[
        {id:'geral',nome:'Relatório da avaliação',ordem:['avaliacao','historia','antecedentes','imagem','exame','diagnostico','medidas','evolucao','ocorrencias','registros','plano','cuidados','nota'],opcionais:['evolucao','ocorrencias','registros'],
            nota:'Observações',tituloNota:'Observações'},
        {id:'evolucao',nome:'Relatório de evolução',comparar:true,ordem:['avaliacao','historia','exame','diagnostico','evolucao','medidas','ocorrencias','registros','plano','cuidados','nota'],opcionais:['exame','cuidados'],
            nota:'Conclusão sobre a evolução',tituloNota:'Considerações fisioterapêuticas'},
        {id:'avaliacao_medica',nome:'Encaminhamento',ordem:['nota','avaliacao','historia','antecedentes','imagem','exame','diagnostico','evolucao','ocorrencias','medidas','registros','plano','cuidados'],opcionais:['medidas','registros','plano','cuidados'],
            nota:'O que está sendo solicitado',tituloNota:'Motivo do encaminhamento',falta:'Escreva o que está sendo solicitado.',destinatario:'Ex.: ortopedista'},
        {id:'alta',nome:'Relatório de alta',comparar:true,ordem:['avaliacao','historia','exame','diagnostico','evolucao','medidas','plano','ocorrencias','registros','nota'],opcionais:['avaliacao','historia','exame','ocorrencias','registros'],
            nota:'Condição de alta e orientações',tituloNota:'Condição de alta e orientações',falta:'Descreva a condição de alta e as orientações.'},
        {id:'empresa',nome:'Empresa ou convênio',ordem:['acompanhamento','diagnostico','medidas','plano','nota'],opcionais:['diagnostico','medidas','plano'],
            nota:'Informação solicitada',tituloNota:'Considerações fisioterapêuticas',destinatario:'Ex.: nome do convênio'},
        {id:'academia',nome:'Academia',ordem:['diagnostico','medidas','cuidados','evolucao','exame','nota'],opcionais:['evolucao','exame'],
            nota:'Recomendações para o treino',tituloNota:'Recomendações para o treino',falta:'Escreva as recomendações para o treino.',destinatario:'Ex.: nome do profissional ou da academia'}
    ];
    const NOMES={avaliacao:'Texto da avaliação',historia:'História clínica',antecedentes:'Antecedentes',imagem:'Exames de imagem',exame:'Exame físico',diagnostico:'Conclusão da avaliação',
        medidas:'Medidas e função',evolucao:'Evolução',ocorrencias:'Intercorrências e mudanças',registros:'Registros das sessões',plano:'Objetivos e plano',cuidados:'Restrições e cuidados',acompanhamento:'Acompanhamento'};
    const SECOES_LAUDO={'História clínica':'historia','Antecedentes e contexto':'antecedentes','Exames de imagem':'imagem','Exame físico-funcional e correlação clínica':'exame','Diagnóstico / condição clínica':'diagnostico','Segurança e cuidados':'cuidados','Informações adicionais':'antecedentes'};
    const modeloDe=id=>MODELOS.find(m=>m.id===id)||MODELOS[0];

    /* Texto salvo na avaliação. Sem edição manual, volta separado por assunto; editado, volta inteiro e literal. */
    function lerLaudo(av,pacienteId){
        const l=av?.mapeamento?.clinicaEstruturada?.laudo;
        if(!l||!texto(l.texto))return {partes:{},inteiro:''};
        const dono=l.contextoPaciente?.pacienteId;if(dono&&String(dono)!==String(pacienteId))return {partes:{},inteiro:''};
        let t=String(l.texto);
        if(l.fechamentoAutomatico&&t.endsWith(l.fechamentoAutomatico))t=t.slice(0,-l.fechamentoAutomatico.length);
        t=t.replace(/\n+Data de emissão:[^\n]*\n+_{10,}\n[^\n]*(?:\n[^\n]*)?\s*$/,'').trimEnd();
        const s=arr(l.secoesDoTexto);
        if(l.textoAutomatico!==false&&s.length&&s[s.length-1].fim===t.length&&s.every(x=>x.titulo==='Identificação'||SECOES_LAUDO[x.titulo]||['Capacidade funcional','Plano registrado'].includes(x.titulo))){
            const partes={};s.forEach(x=>{const k=SECOES_LAUDO[x.titulo];if(k)partes[k]=[partes[k],t.slice(x.inicio,x.fim).trim()].filter(Boolean).join('\n\n');});
            return {partes,inteiro:''};
        }
        const linhas=t.split('\n');
        while(linhas.length&&/^\s*$|^RELATÓRIO FISIOTERAPÊUTICO\s*$|^(?:Paciente|Idade|Ocupação|Data da avaliação):/i.test(linhas[0]))linhas.shift();
        return {partes:{},inteiro:linhas.join('\n').trim()};
    }
    function sintesesAntigas(av){
        return arr(av?.mapeamento?.resumoPorRegiao).map(r=>texto(r.textoDocumento||r.nomeHipotese||r.hipotese)).filter(t=>t&&!/investigacao em aberto, sem regiao especifica/.test(norm(t))).join('\n\n');
    }
    function conclusaoDe(av,pacienteId){
        const d=texto(av?.mapeamento?.clinicaEstruturada?.diagnosticoProfissional);
        if(d)return {titulo:'Diagnóstico fisioterapêutico',texto:frase(d)};
        const p=lerLaudo(av,pacienteId).partes.diagnostico;
        return p?{titulo:'Conclusão da avaliação',texto:p}:null;
    }
    function avaliacoesDe(p){return arr(typeof obterAvaliacoes==='function'?obterAvaliacoes(p):p?.avaliacoes).filter(a=>a&&a.status!=='rascunho').slice().sort((a,b)=>diaDe(a).localeCompare(diaDe(b)));}
    function avaliacaoPadrao(avs,modelo){return modelo.comparar?avs.filter(a=>!/reavalia/i.test(a.tipo||'')).pop()||avs[0]:avs[avs.length-1];}

    function medidasDe(av,comDor){
        const c=av?.mapeamento?.clinicaEstruturada||{},l=[];
        const eva=numero(av?.evaInicial);if(comDor&&eva!==null)l.push({chave:'eva',nome:'Dor (EVA)',valor:nota10(eva)});
        arr(c.medidasObjetivas).forEach(m=>{const v=valor(m?.valor),n=limpo(m?.nome);if(n&&v)l.push({chave:norm(['m',n,m.lado,m.unidade].join('|')),nome:n+(limpo(m.lado)?', '+(m.lado==='bilateral'?'bilateral':'lado '+limpo(m.lado)):''),valor:v+(limpo(m.unidade)?' '+limpo(m.unidade):'')});});
        arr(c.psfs?.itens).forEach(i=>{const n=limpo(i?.atividade),v=numero(i?.valor);if(n&&v!==null)l.push({chave:'a|'+norm(n),nome:maiuscula(n)+' (PSFS)',valor:nota10(v),atividade:true});});
        arr(c.outcomes).forEach(o=>{const n=limpo(o?.nome||o?.instrumento),v=valor(o?.valor);if(n&&v)l.push({chave:'q|'+norm(o.instrumento||n),nome:n,valor:v+(limpo(o.faixa)?' (faixa '+limpo(o.faixa)+')':'')});});
        return l;
    }
    function quadroDeMedidas(base,atual,ultimaDor,modelo){
        const so=l=>modelo.id==='empresa'?l.filter(x=>x.atividade):l,a=so(medidasDe(base,true)),b=atual?so(medidasDe(atual,true)):[];
        if(ultimaDor&&modelo.id!=='empresa'){const i=b.findIndex(x=>x.chave==='eva');if(i>=0)b.splice(i,1);b.unshift({chave:'eva',nome:'Dor (EVA)',valor:nota10(ultimaDor.v)+' ('+data(ultimaDor.data)+')'});}
        const chaves=[...new Set([...a,...b].map(x=>x.chave))];if(!chaves.length)return null;
        const acha=(l,k)=>l.find(x=>x.chave===k);
        if(!b.length)return {colunas:['Medida','Avaliação de '+data(diaDe(base))],linhas:a.map(x=>[x.nome,x.valor])};
        return {colunas:['Medida','Avaliação de '+data(diaDe(base)),atual?'Reavaliação de '+data(diaDe(atual)):'Registro mais recente'],
            linhas:chaves.map(k=>[(acha(a,k)||acha(b,k)).nome,acha(a,k)?.valor||'Não medido',acha(b,k)?.valor||'Não medido'])};
    }
    function pontosDeDor(base,depois,sessoes){
        const l=[];if(base&&numero(base.evaInicial)!==null)l.push({data:diaDe(base),v:numero(base.evaInicial),onde:'na avaliação'});
        const s=[...depois.map(a=>({data:diaDe(a),v:numero(a.evaInicial),onde:'na reavaliação de '+data(diaDe(a))})),...sessoes.map(e=>({data:diaDe(e),v:numero(e.eva),onde:'na sessão de '+data(diaDe(e))}))].filter(x=>x.v!==null&&x.data);
        return l.concat(s.sort((a,b)=>a.data.localeCompare(b.data)));
    }
    const ESTADO={melhor:'melhor',igual:'sem mudança',pior:'pior'};
    const RESPOSTA={retornou_basal:'os sintomas voltaram ao nível habitual em até 24 horas',leve_piora:'houve piora leve e transitória',piora_persistente:'a piora durou mais de 24 horas',melhorou:'houve melhora'};
    const EDEMA={sem_aumento:'não houve aumento do edema',aumento_leve:'houve aumento leve do edema',aumento_importante:'houve aumento importante do edema'};
    function redigirEvolucao(base,depois,sessoes){
        const f=[],datadas=sessoes.filter(diaDe),n=sessoes.length;
        if(n===1)f.push(diaDe(sessoes[0])?`Foi registrada uma sessão de fisioterapia, em ${data(diaDe(sessoes[0]))}.`:'Foi registrada uma sessão de fisioterapia.');
        else if(n){const a=datadas[0]&&data(diaDe(datadas[0])),b=datadas.length&&data(diaDe(datadas[datadas.length-1]));f.push(a&&b&&a!==b?`Entre ${a} e ${b}, foram registradas ${n} sessões de fisioterapia.`:`Foram registradas ${n} sessões de fisioterapia${a?', em '+a:''}.`);}
        const d=pontosDeDor(base,depois,sessoes),i=d[0],u=d[d.length-1];
        if(d.length>1)f.push(i.v===u.v?`A intensidade da dor era ${nota10(i.v)} ${i.onde} e estava em ${nota10(u.v)} ${u.onde}.`:`A intensidade da dor passou de ${nota10(i.v)} ${i.onde} para ${nota10(u.v)} ${u.onde}.`);
        else if(i&&n)f.push(`A intensidade da dor era ${nota10(i.v)} ${i.onde}, sem outra medida registrada.`);
        const temCarga=e=>{const r=e.dadosEstruturados?.respostaCarga||{};return numero(r.dorDurante)!==null||numero(r.dor24h)!==null||!!r.resposta24h||!!r.edema;};
        const com=sessoes.filter(e=>limpo(e.dadosEstruturados?.estadoClinico)).pop(),carga=sessoes.filter(temCarga).pop();
        let citada=d.length>1&&/^na sessão/.test(u.onde)?u.data:'';
        const naSessao=e=>{const x=diaDe(e),t=!x?'Em uma das sessões':x===citada?'Nessa sessão':'Na sessão de '+data(x);citada=x;return t;};
        const estado=com?'o estado clínico foi registrado como '+(ESTADO[limpo(com.dadosEstruturados.estadoClinico)]||limpo(com.dadosEstruturados.estadoClinico)):'';
        const resposta=()=>{
            const r=carga.dadosEstruturados.respostaCarga,dd=numero(r.dorDurante),d24=numero(r.dor24h);
            const dor=[dd!==null&&nota10(dd)+' durante os exercícios',d24!==null&&nota10(d24)+' após 24 horas'].filter(Boolean);
            return juntar([dor.length&&'a dor foi '+dor.join(' e '),r.resposta24h&&(RESPOSTA[r.resposta24h]||limpo(r.resposta24h)),r.edema&&(EDEMA[r.edema]||'o edema foi registrado como '+limpo(r.edema))].filter(Boolean));
        };
        if(com&&com===carga)f.push(`${naSessao(com)}, ${estado}; ${resposta()}.`);
        else [com&&[com,estado],carga&&[carga,resposta()]].filter(Boolean).sort((x,y)=>diaDe(x[0]).localeCompare(diaDe(y[0]))).forEach(([e,t])=>f.push(`${naSessao(e)}, ${t}.`));
        return n||d.length>1?f.join(' '):'';
    }
    const MUDANCAS=[['novoExame','novo exame ou laudo'],['novaIntercorrencia','nova intercorrência'],['mudancaMedicacao','mudança de medicação'],['novoAlerta','novo sinal de alerta']];
    function redigirOcorrencias(sessoes){
        return sessoes.flatMap(e=>{
            const d=e.dadosEstruturados||{},det=d.mudancasDetalhes||{},quando=diaDe(e)?data(diaDe(e))+', ':'Sem data, ';
            const l=MUDANCAS.filter(([k])=>limpo(det[k])||d[k]).map(([k,r])=>quando+r+(limpo(det[k])?': '+frase(det[k]):', sem detalhe registrado.'));
            if(limpo(d.mudancas))l.push(quando+'outras mudanças: '+frase(d.mudancas));return l;
        }).join('\n\n');
    }
    function redigirPlano(av){
        const p=av?.mapeamento?.clinicaEstruturada?.objetivosPlano;if(!p)return null;
        const STATUS={nao_iniciado:'Não iniciado',em_progresso:'Em progresso',atingido:'Atingido',nao_atingido:'Não atingido',reformulado:'Reformulado'};
        const o=arr(p.objetivos).filter(x=>limpo(x?.objetivo)),f=[];
        const campos=[['Objetivo','objetivo'],['Condição inicial','baseline'],['Meta','meta'],['Prazo','prazo'],['Situação','status']].filter(([,k])=>o.some(x=>limpo(x[k])));
        const tabela=o.length?{colunas:campos.map(c=>c[0]),linhas:o.map(x=>campos.map(([,k])=>k==='status'?STATUS[x[k]]||limpo(x[k])||'-':limpo(x[k])||'-'))}:null;
        if(limpo(p.plano))f.push('O tratamento prevê '+frase(minuscula(limpo(p.plano))));
        if(limpo(p.frequencia))f.push('Frequência: '+frase(minuscula(limpo(p.frequencia))));
        if(limpo(p.criterios))f.push('Critérios de acompanhamento: '+frase(minuscula(limpo(p.criterios))));
        if(limpo(p.criteriosAlta))f.push('Critérios de alta: '+frase(minuscula(limpo(p.criteriosAlta))));
        if(limpo(p.previsaoAlta))f.push('Previsão de alta: '+data(p.previsaoAlta)+'.');
        return tabela||f.length?{tabela,texto:f.join(' ')}:null;
    }
    function redigirRestricoes(av){
        const r=av?.mapeamento?.clinicaEstruturada?.restricoesPosOperatorias;if(!r?.ativo)return '';
        const carga={sem_carga:'sem descarga de peso',toque:'apenas toque do pé no chão',parcial:'parcial',conforme_tolerado:'conforme a tolerância',total:'total'}[r.statusCarga]||limpo(r.statusCarga);
        const cirurgia=limpo(r.procedimento),f=[];
        f.push(cirurgia?`Há restrições pós-operatórias registradas (${cirurgia}${limpo(r.dataCirurgia)?', em '+data(r.dataCirurgia):''}).`:'Há restrições pós-operatórias registradas.');
        [['Carga',carga],['Órtese',r.ortese],['Amplitude de movimento',r.restricaoADM],['Não permitido',r.proibicoes],['Orientações do cirurgião',r.orientacoesCirurgiao],['Retorno médico',limpo(r.retornoMedico)&&data(r.retornoMedico)],['Observações',r.observacoes]].forEach(([k,v])=>{if(limpo(v))f.push(k+': '+frase(minuscula(limpo(v))));});
        return f.join(' ');
    }

    /* o: {modelo, avaliacaoId, registros (nº de sessões transcritas), nota, secoes:{id:bool}} */
    function compor(p,o={}){
        const m=modeloDe(o.modelo),avs=avaliacoesDe(p),pendencias=[];
        const base=avs.find(a=>String(a.id)===String(o.avaliacaoId||''))||avaliacaoPadrao(avs,m)||null;
        // O acompanhamento começa na avaliação inicial, mesmo quando o texto vem da reavaliação.
        const ate=base?avs.slice(0,avs.indexOf(base)+1):[],comeco=m.comparar?base:avaliacaoPadrao(ate,{comparar:true})||null;
        const depois=base?avs.slice(avs.indexOf(comeco)+1):[],atual=m.comparar?depois[depois.length-1]||null:null,ultima=atual||base;
        const inicio=diaDe(comeco),sessoes=arr(p?.evolucoes).filter(e=>e&&(!inicio||!diaDe(e)||diaDe(e)>=inicio)).slice().sort((a,b)=>diaDe(a).localeCompare(diaDe(b)));
        const laudo=lerLaudo(base,p?.id),laudoUltimo=ultima===base?laudo:lerLaudo(ultima,p?.id),disp={};
        const por=(id,v,titulo)=>{if(v&&(v.texto||v.tabela))disp[id]={id,titulo:titulo||NOMES[id],texto:v.texto||'',tabela:v.tabela||null};};
        const t=(id,s,titulo)=>por(id,{texto:texto(s)},titulo);
        t('avaliacao',laudo.inteiro,m.comparar?'Avaliação de '+data(diaDe(base)):'Avaliação fisioterapêutica');
        t('historia',laudo.partes.historia||(!laudo.inteiro&&base?base.hma:''),m.comparar?'Quadro inicial':'');
        t('antecedentes',laudo.partes.antecedentes);t('imagem',laudo.partes.imagem);
        t('exame',laudo.partes.exame||(!laudo.inteiro&&base?sintesesAntigas(base):''),m.comparar?'Exame físico inicial':'');
        const c=conclusaoDe(ultima,p?.id);if(c)por('diagnostico',c,c.titulo);
        const pontos=pontosDeDor(comeco,depois,sessoes),ultimaSessao=pontos.filter(x=>/^na sessão/.test(x.onde)).pop(),dorNova=m.comparar&&ultimaSessao&&(!atual||ultimaSessao.data>=diaDe(atual))?ultimaSessao:null;
        const quadro=quadroDeMedidas(base,atual,dorNova,m);if(quadro)por('medidas',{tabela:quadro},m.comparar&&quadro.colunas.length>2?'Comparativo':'');
        t('evolucao',redigirEvolucao(comeco,depois,sessoes));t('ocorrencias',redigirOcorrencias(sessoes));
        const qtd=Number(o.registros??3);
        if(qtd>0)t('registros',sessoes.slice(-qtd).filter(e=>texto(e.relatoLivre||e.relato)).map(e=>(diaDe(e)?data(diaDe(e))+': ':'')+texto(e.relatoLivre||e.relato)).join('\n\n'));
        por('plano',redigirPlano(ultima),m.id==='alta'?'Objetivos do tratamento':'');
        t('cuidados',[laudoUltimo.partes.cuidados,redigirRestricoes(ultima)].filter(Boolean).join('\n\n'));
        if(base||sessoes.length){
            const fim=diaDe(sessoes[sessoes.length-1]);
            t('acompanhamento',base?`Paciente em acompanhamento fisioterapêutico, com avaliação realizada em ${data(inicio)}${sessoes.length?` e ${sessoes.length===1?'uma sessão registrada':sessoes.length+' sessões registradas'}${fim?' até '+data(fim):''}`:''}.`:redigirEvolucao(null,[],sessoes));
        }
        t('nota',o.nota,m.tituloNota);
        const permitidas=m.ordem.filter(id=>disp[id]);
        // O texto editado pelo profissional já traz conclusão, função e plano: não repetir por padrão.
        const repetidas=laudo.inteiro&&permitidas.includes('avaliacao')&&!m.opcionais.includes('avaliacao')&&!m.comparar?['diagnostico','medidas','plano','cuidados']:[];
        const marcada=id=>id==='nota'||(o.secoes&&id in o.secoes?!!o.secoes[id]:!m.opcionais.includes(id)&&!repetidas.includes(id));
        if(!base)pendencias.push('Não há avaliação finalizada.');
        if(m.comparar&&!sessoes.length&&!atual)pendencias.push('Não há sessão nem reavaliação depois da avaliação escolhida.');
        if(m.falta&&!texto(o.nota))pendencias.push(m.falta);
        if(base&&base.mapeamento?.clinicaEstruturada?.laudo?.validacao?.ok===false&&base.mapeamento.clinicaEstruturada.laudo.revisado!==true&&m.ordem.some(x=>['historia','avaliacao','exame'].includes(x)))pendencias.push('O texto desta avaliação ainda não foi revisado.');
        return {modelo:m.id,pacienteId:String(p?.id||''),avaliacaoId:base?.id||'',secoes:permitidas.filter(marcada).map(id=>disp[id]),
            opcoes:permitidas.filter(id=>id!=='nota').map(id=>({id,nome:NOMES[id],marcada:marcada(id)})),pendencias,
            meta:{avaliacao:inicio,reavaliacao:diaDe(atual||(base!==comeco?base:null)),primeiraSessao:diaDe(sessoes.find(diaDe)),ultimaSessao:diaDe(sessoes[sessoes.length-1]),sessoes:sessoes.length}};
    }

    /* ---------- Tela ---------- */
    const ROLES=['MASTER','MASTER_FEM','FISIOTERAPEUTA','PROFISSIONAL'];
    const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    const clinico=()=>typeof perfilDoUsuario!=='function'||ROLES.includes(perfilDoUsuario());
    const conta=()=>{const u=typeof usuarioLogado!=='undefined'?usuarioLogado:null;return [u?.id,u?.clinica_id,u?.tipo].join('|');};
    let paciente=null,dono='',doc=null,editado=false,escolhas={},pedido=0;
    const pacienteId=()=>String(typeof obterPacienteIdRelatorioAtivo==='function'?obterPacienteIdRelatorioAtivo():'')||'';
    const donoAtual=()=>pacienteId()+'|'+conta();
    const escolhido=()=>node('rel_tipo_documento')?.value==='comparecimento'?'comparecimento':node('rel_objetivo')?.value||'geral';
    const el=(tag,cls,t)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(t!==undefined)e.textContent=t;return e;};
    const esconderPrevia=()=>{const c=node('preview_relatorio_container');if(c)c.style.display='none';};
    const opcoes=()=>({modelo:escolhido(),avaliacaoId:node('rel_avaliacao_base')?.value||'',registros:node('rel_evolucoes_qtd')?.value??3,nota:node('rel_rascunho_rapido')?.value||'',secoes:escolhas[escolhido()]});

    function descartar(){
        pedido++;doc=null;editado=false;esconderPrevia();
        const campo=node('rel_documento_oficial');if(campo){campo.value='';delete campo.dataset.origemDocumento;}
        const v=node('painel_validacao_ia');if(v){v.style.display='none';v.innerHTML='';}
        const s=node('status_gemini');if(s){s.style.display='none';s.textContent='';}
        window.__kinesysUltimoContextoRelatorio=null;desenharDocumento();
    }
    async function podeDescartar(){
        if(!editado)return true;
        return typeof confirmarKineSys==='function'?confirmarKineSys('As alterações feitas neste documento serão perdidas.',{titulo:'Descartar alterações?',confirmar:'Descartar'}):false;
    }
    function desenharModelos(){
        const host=node('rel_modelos');if(!host)return;const atual=escolhido();
        const itens=[{id:'comparecimento',nome:'Declaração de comparecimento'},...(clinico()?MODELOS:[])];
        host.replaceChildren(...itens.map(m=>{
            const l=el('label','rel-modelo'),i=el('input');i.type='radio';i.name='rel_modelo';i.value=m.id;i.checked=m.id===atual;
            i.addEventListener('change',async()=>{const d=donoAtual();if(!await podeDescartar()||d!==donoAtual()){desenharModelos();return;}escolher(m.id);});
            l.append(i,el('span','',m.nome));return l;
        }));
    }
    function escolher(id){
        const tipo=node('rel_tipo_documento'),obj=node('rel_objetivo');if(!tipo||!obj)return;
        tipo.value=id==='comparecimento'?id:id==='avaliacao_medica'?'encaminhamento':'relatorio';if(id!=='comparecimento')obj.value=id;
        const base=node('rel_avaliacao_base');if(base)base.value='';
        descartar();window.onTipoDocumentoChange?.();
    }
    function desenharOpcoes(){
        const id=escolhido(),host=node('rel_secoes');if(!host)return;
        const comp=id==='comparecimento',m=modeloDe(id);
        const rot=node('rel_nota_rotulo');if(rot)rot.textContent=m.nota;
        const dest=node('rel_destinatario_group');if(dest){dest.hidden=!m.destinatario;const c=node('rel_destinatario');if(c)c.placeholder=m.destinatario||'';}
        const avs=paciente?avaliacoesDe(paciente):[],sel=node('rel_avaliacao_base'),grupo=node('rel_avaliacao_group');
        if(sel){
            const manter=sel.value;
            sel.replaceChildren(...avs.slice().reverse().map(a=>{const o=el('option','',`${limpo(a.tipo)||'Avaliação'}, ${data(diaDe(a))}`);o.value=a.id;return o;}));
            sel.value=avs.some(a=>String(a.id)===manter)?manter:avaliacaoPadrao(avs,m)?.id||'';
            if(grupo){grupo.hidden=avs.length<2;grupo.querySelector('label').textContent=m.comparar?'Comparar a partir de':'Avaliação usada';}
        }
        host.replaceChildren();if(comp||!paciente)return;
        const r=compor(paciente,opcoes());
        r.opcoes.forEach(x=>{
            const l=el('label','rel-secao-opcao'),i=el('input');i.type='checkbox';i.checked=x.marcada;i.dataset.secao=x.id;
            i.addEventListener('change',()=>{(escolhas[id]=escolhas[id]||{})[x.id]=i.checked;desenharQtd();avisarMudanca();});
            l.append(i,el('span','',x.nome));host.append(l);
        });
        if(!r.opcoes.length)host.append(el('p','rel-vazio','Este prontuário ainda não tem registros para o relatório.'));
        desenharQtd();
    }
    function desenharQtd(){const q=node('rel_sessoes_group');if(q)q.hidden=!node('rel_secoes')?.querySelector('[data-secao="registros"]')?.checked;}
    function avisarMudanca(){const b=node('btn_gerar_ia_texto');if(b)b.textContent=doc?'Gerar novamente':escolhido()==='avaliacao_medica'?'Gerar encaminhamento':'Gerar relatório';}

    async function gerar(){
        if(!clinico()){alert('Seu perfil não pode gerar relatórios clínicos.','seguranca');return;}
        const id=pacienteId(),d=donoAtual();if(!id){alert('Selecione um paciente primeiro.');return;}
        if(!await podeDescartar())return;
        const meu=++pedido,p=await obterPacienteCompletoPorId(id);
        if(meu!==pedido||d!==donoAtual())return;
        if(!p){alert('Não foi possível abrir o prontuário. Tente novamente.');return;}
        paciente=p;dono=d;desenharOpcoes();
        const r=compor(p,opcoes());
        if(!r.secoes.length){descartar();alert(r.pendencias[0]||'Não há registros para montar este documento.');return;}
        doc={...r,origem:'prontuario'};editado=false;esconderPrevia();
        window.__kinesysUltimoContextoRelatorio={contexto:{linhas:linear().split('\n'),meta:r.meta},rascunho:opcoes().nota};
        sincronizar();desenharDocumento();avisarMudanca();
        if(window.matchMedia?.('(max-width:1100px)').matches)node('bloco_relatorio_oficial')?.scrollIntoView({behavior:'smooth',block:'start'});
    }
    /* Texto vindo do gerador externo: separa pelos títulos e entra no mesmo editor. */
    function receberTexto(t,idPaciente){
        if(String(idPaciente)!==pacienteId())return false;
        const secoes=[];let s=null;
        texto(t).split('\n').forEach(l=>{const titulo=typeof normalizarTituloSecaoRelatorio==='function'?normalizarTituloSecaoRelatorio(l):null;if(titulo){s={id:'externo',titulo,texto:'',tabela:null};secoes.push(s);}else{if(!s){if(!l.trim())return;s={id:'externo',titulo:'',texto:'',tabela:null};secoes.push(s);}s.texto+=l+'\n';}});
        secoes.forEach(x=>{x.texto=x.texto.trim();});
        const r=paciente?compor(paciente,opcoes()):{meta:{},pendencias:[]};
        doc={...r,secoes:secoes.filter(x=>x.texto),pendencias:[],origem:'ia'};dono=donoAtual();editado=false;esconderPrevia();sincronizar();desenharDocumento();avisarMudanca();return true;
    }
    const linear=()=>arr(doc?.secoes).map(s=>[s.titulo,arr(s.tabela?.linhas).map(l=>l.join(' | ')).join('\n'),s.texto].filter(Boolean).join('\n')).join('\n\n');
    function sincronizar(){const c=node('rel_documento_oficial');if(c){c.value=linear();c.dataset.origemDocumento=doc?.origem+(editado?'_editado':'');}}
    function mexeu(){editado=true;esconderPrevia();sincronizar();}
    function desenharDocumento(){
        const bloco=node('bloco_relatorio_oficial'),host=node('rel_doc_secoes');if(!bloco||!host)return;
        const vazio=document.querySelector('#tela_relatorio .ks-report-placeholder');if(vazio)vazio.style.display=doc?'none':'';
        bloco.style.display=doc?'block':'none';if(!doc){host.replaceChildren();avisarMudanca();return;}
        const pend=node('rel_pendencias');if(pend){pend.replaceChildren(...doc.pendencias.map(x=>el('li','',x)));pend.hidden=!doc.pendencias.length;}
        const titulo=node('rel_documento_oficial_label');if(titulo)titulo.textContent=modeloDe(escolhido()).nome;
        host.replaceChildren(...doc.secoes.map(s=>{
            const sec=el('section','rel-doc-secao'),topo=el('div','rel-doc-topo'),t=el('input','rel-doc-titulo');
            t.value=s.titulo;t.setAttribute('aria-label','Título da seção');t.addEventListener('input',()=>{s.titulo=t.value;mexeu();});
            const x=el('button','rel-doc-remover','Remover');x.type='button';x.setAttribute('aria-label','Remover '+(s.titulo||'seção'));x.addEventListener('click',()=>{doc.secoes.splice(doc.secoes.indexOf(s),1);mexeu();desenharDocumento();});
            topo.append(t,x);sec.append(topo);
            if(s.tabela?.linhas.length){
                const rol=el('div','rel-doc-quadro'),tab=el('table'),h=el('tr');s.tabela.colunas.forEach(c=>h.append(el('th','',c)));h.append(el('th'));tab.append(el('thead'),el('tbody'));tab.tHead.append(h);
                s.tabela.linhas.forEach(l=>{const tr=el('tr');l.forEach(c=>tr.append(el('td','',c)));const td=el('td','rel-doc-linha'),b=el('button','rel-doc-remover','×');b.type='button';b.setAttribute('aria-label','Remover linha '+l[0]);b.addEventListener('click',()=>{s.tabela.linhas.splice(s.tabela.linhas.indexOf(l),1);mexeu();desenharDocumento();});td.append(b);tr.append(td);tab.tBodies[0].append(tr);});
                rol.append(tab);sec.append(rol);
            }
            if(s.texto||!s.tabela){
                const a=el('textarea');a.value=s.texto;a.setAttribute('aria-label',s.titulo||'Texto da seção');
                const ajustar=()=>{a.style.height='auto';a.style.height=a.scrollHeight+2+'px';};
                a.addEventListener('input',()=>{s.texto=a.value;ajustar();mexeu();});sec.append(a);requestAnimationFrame(ajustar);
            }
            return sec;
        }));
    }
    function novaSecao(){if(!doc)return;doc.secoes.push({id:'livre',titulo:'',texto:'',tabela:null});mexeu();desenharDocumento();node('rel_doc_secoes')?.lastElementChild?.querySelector('input')?.focus();}

    function html(d,p,destinatario){
        const linha=(k,v)=>v?`<div class="doc-meta-row"><span class="doc-meta-label">${esc(k)}</span><span>${esc(v)}</span></div>`:'';
        const idade=typeof idadeNumericaPaciente==='function'?idadeNumericaPaciente(p):limpo(p?.idade),m=modeloDe(d.modelo),x=d.meta||{};
        const periodo=m.comparar&&x.ultimaSessao&&x.avaliacao?`${data(x.avaliacao)} a ${data(x.ultimaSessao>x.reavaliacao?x.ultimaSessao:x.reavaliacao)}`:'';
        const cab=`<p class="doc-titulo">Relatório Fisioterapêutico</p><p class="doc-finalidade">${esc(typeof rotuloFinalidadeRelatorio==='function'?rotuloFinalidadeRelatorio(d.modelo):m.nome)}</p><div class="doc-meta">`+
            linha('Destinatário',limpo(destinatario))+linha('Paciente',(limpo(p?.nome)||'Não identificado')+(idade?`, ${idade} anos`:''))+
            linha('Avaliação',x.avaliacao&&data(x.avaliacao))+linha('Reavaliação',x.reavaliacao&&data(x.reavaliacao))+linha('Período',periodo)+'</div>';
        return cab+d.secoes.filter(s=>texto(s.texto)||s.tabela?.linhas.length).map(s=>{
            const tab=s.tabela?.linhas.length?`<table class="doc-quadro-medidas"><thead><tr>${s.tabela.colunas.map(c=>`<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${s.tabela.linhas.map(l=>`<tr>${l.map(c=>`<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>`:'';
            const par=texto(s.texto).split(/\n{2,}/).map(t=>t.trim()).filter(Boolean).map(t=>`<p>${esc(t).replace(/\n/g,'<br>')}</p>`).join('');
            return `<section class="doc-secao">${limpo(s.titulo)?`<h3 class="doc-secao-titulo">${esc(limpo(s.titulo))}</h3>`:''}${tab}${par}</section>`;
        }).join('');
    }
    async function montar(){
        const d=donoAtual();if(!doc||dono!==d){alert('Gere o relatório deste paciente antes de montar.');return;}
        if(!doc.secoes.some(s=>texto(s.texto)||s.tabela?.linhas.length)){alert('O documento está vazio.');return;}
        sincronizar();const v=typeof validarRelatorioIA==='function'?validarRelatorioIA(false):null,atual=doc;
        if(v?.criticos?.length&&!await confirmarKineSys(v.criticos.join('\n'),{titulo:'Confira antes de emitir',confirmar:'Montar assim mesmo'}))return;
        const p=await obterPacienteCompletoPorId(pacienteId());
        if(doc!==atual||d!==donoAtual()||!p)return;
        const m=modeloDe(doc.modelo||escolhido());
        documentoAtualMeta={pacienteId:String(p.id),tipo:'relatorio_fisioterapeutico',titulo:m.id==='geral'?'Relatório Fisioterapêutico':m.nome,detalhes:{objetivo:m.id,origem:doc.origem+(editado?'_editado':''),avaliacaoId:doc.avaliacaoId||''}};
        montarDocumentoComTimbrado(html(doc,p,modeloDe(m.id).destinatario?node('rel_destinatario')?.value:'')+gerarRodapeAssinaturaHTML());
    }
    /* Chamado pela tela sempre que o paciente é resolvido. Outro paciente, conta ou clínica nunca herda o texto anterior. */
    function sincronizarPaciente(p){
        const d=donoAtual();if(d!==dono){dono=d;escolhas={};['rel_rascunho_rapido','rel_destinatario'].forEach(i=>{const c=node(i);if(c)c.value='';});const s=node('rel_avaliacao_base');if(s)s.replaceChildren();paciente=null;descartar();}
        if(p&&String(p.id)!==pacienteId())return; // resposta atrasada de outro paciente
        paciente=p||null;desenharModelos();desenharOpcoes();avisarMudanca();
    }
    function iniciar(){
        if(!node('rel_modelos')||node('rel_modelos').dataset.pronto)return;node('rel_modelos').dataset.pronto='1';
        desenharModelos();node('rel_avaliacao_base')?.addEventListener('change',desenharOpcoes);node('rel_evolucoes_qtd')?.addEventListener('change',desenharOpcoes);
    }
    window.KineSysRelatorioProntuario=Object.freeze({compor,html,modelos:()=>MODELOS.map(m=>({id:m.id,nome:m.nome})),conclusao:p=>conclusaoDe(avaliacoesDe(p).pop(),p?.id)?.texto||'',iniciar,gerar,montar,novaSecao,receberTexto,sincronizarPaciente});
})();
