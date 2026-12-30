/* KineSys — condução do pós-operatório na avaliação | 28/12/2026.
   Reconhece a cirurgia (campos da etapa 1, cirurgias registradas ou relato), calcula o tempo e adia no exame da região operada
   os testes que ainda não cabem. Nada é marcado, apagado ou respondido: o teste adiado continua disponível ao profissional.
   Sinal de alerta vem antes de tudo; restrição de carga vale até ser retirada; liberação do cirurgião vale mais que o prazo. */
(function(){
    'use strict';
    if(typeof window==='undefined'||window.KineSysPosOperatorio)return;
    const node=id=>document.getElementById(id),arr=v=>Array.isArray(v)?v:[],limpo=v=>String(v??'').replace(/\s+/g,' ').trim();
    const norm=v=>limpo(v).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
    const base=()=>window.KineSysPosOperatorioFases;
    const DIA=86400000,MEMBRO_INFERIOR=['quadril','joelho','tornozelo_pe'];
    const NUMEROS={um:1,uma:1,dois:2,duas:2,tres:3,quatro:4,cinco:5,seis:6,sete:7,oito:8,nove:9,dez:10,onze:11,doze:12,quinze:15};
    const TEMPO=new RegExp('\\b(\\d{1,3}|'+Object.keys(NUMEROS).join('|')+')\\s*(dias?|semanas?|mes(?:es)?|anos?)\\b','g');
    const SINTOMA=/\bdor(?:es)?\b|\bdoi|dolor|inchac|formig|dormen|rigid|\bsinto\b|queima/;
    const hoje=()=>typeof window.hojeBrasiliaISO==='function'?window.hojeBrasiliaISO():typeof hojeBrasiliaISO==='function'?hojeBrasiliaISO():new Date(Date.now()-3*3600000).toISOString().slice(0,10);
    const utc=iso=>{const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(iso||'');if(!m)return null;const t=Date.UTC(+m[1],m[2]-1,+m[3]);return new Date(t).toISOString().slice(0,10)===iso?t:null;};
    // Data incompleta usa o dia mais recente possível: na dúvida, protege por mais tempo.
    function dataLivre(texto){
        const t=norm(texto);let m;
        if((m=/\b(\d{1,2})[/-](\d{1,2})[/-](\d{4})\b/.exec(t)))return utc(`${m[3]}-${m[2].padStart(2,'0')}-${m[1].padStart(2,'0')}`);
        if(utc(t)!==null)return utc(t);
        if((m=/\b(\d{1,2})[/-](\d{4})\b/.exec(t))&&m[1]>=1&&m[1]<=12)return Math.min(Date.UTC(+m[2],+m[1],0),utc(hoje()));
        if((m=/^\D*((?:19|20)\d{2})\D*$/.exec(t)))return Math.min(Date.UTC(+m[1],11,31),utc(hoje()));
        return null;
    }
    function semanasDaData(ms){if(ms===null||ms===undefined)return null;const s=(utc(hoje())-ms)/DIA/7;return s<0?null:Math.floor(s);}
    function semanasDe(q,unidade){const n=NUMEROS[q]||Number(q);return Math.floor(/^dia/.test(unidade)?n/7:/^sem/.test(unidade)?n:/^mes/.test(unidade)?n*30.4/7:n*52);}
    function tempoNaFrase(frase,inicio,fim){
        const achados=[...frase.matchAll(TEMPO)].filter(m=>!/anos? de idade|^\s*de idade/.test(frase.slice(m.index,m.index+m[0].length+10)));
        const depois=achados.find(m=>m.index>=fim&&!SINTOMA.test(frase.slice(fim,m.index)));
        if(depois)return semanasDe(depois[1],depois[2]);
        const ano=/\b(?:\d{1,2}[/-]){0,2}(?:19|20)\d{2}\b/.exec(frase.slice(fim));
        if(ano&&!SINTOMA.test(frase.slice(fim,fim+ano.index)))return semanasDaData(dataLivre(ano[0]));
        if(/\b(?:infancia|adolescencia|quando (?:crianca|jovem)|antig[oa]|ha (?:muitos|varios) anos)\b/.test(frase.slice(fim)))return 520;
        const antes=achados.filter(m=>m.index<inicio&&!SINTOMA.test(frase.slice(0,m.index))&&!SINTOMA.test(frase.slice(m.index,inicio))).at(-1);
        return antes?semanasDe(antes[1],antes[2]):null;
    }
    // "Nega dor após a cirurgia" não nega a cirurgia.
    const NAO_FEITA=/\b(?:neg(?:a|ou|ava)|nunca|nao (?:fez|fiz|realizou|operou|operei|foi operad\w*|passou|teve|tem)|sem)\b(?:(?!\b(?:dor(?:es)?|apos|desde|febre|melhora)\b)[^.;,])*$|\b(?:indicad[oa]|indicacao|indicou|indicaram|vai|ira|aguard\w+|agend\w+|marcad[oa]|marcou|programad\w+|planej\w+|sugeri\w+|recomend\w+|cogit\w+|mae|pai|irma|irmao|filh[ao]|espos[ao]|marido|avo|familia\w*)\b[^.;,]*$/;
    const NAO_FEITA_DEPOIS=/^[^.;,]{0,20}\b(?:indicad|agendad|marcad|programad|planejad|sugerid|cancelad)/;
    function regiaoDoTexto(t){return base().regioes.find(([,rx])=>rx.test(t))?.[0]||'';}
    function ladoDoTexto(t){const d=/\bdireit[ao]\b/.test(t),e=/\besquerd[ao]\b/.test(t);return d&&!e?'direito':e&&!d?'esquerdo':'';}
    // Lê uma cirurgia por frase: a mais específica que couber.
    const lidos=new Map();
    function lerTexto(texto,{registro=false}={}){
        const chave=registro+'|'+hoje()+'|'+texto;
        if(!lidos.has(chave)){if(lidos.size>60)lidos.clear();lidos.set(chave,interpretar(texto,registro));}
        return lidos.get(chave).map(x=>({...x}));
    }
    // Resposta da entrevista que a cirurgia recente do relato já deu. Cirurgia antiga não explica o início da queixa.
    function respostaDoRelato(perguntaId,opcoes,regiaoId){
        if(!base())return '';
        const c=lerTexto(relato()).find(x=>x.regiaoId===regiaoId&&(x.recente||x.semanas!==null&&x.semanas<=26));if(!c)return '';
        const id=perguntaId==='inicio'?base().inicio[regiaoId]:base().procedimento.find(([p,q,,rx])=>p===c.cirurgia.id&&q===perguntaId&&(!rx||rx.test(c.frase)))?.[2];
        return opcoes.includes(id)?id:'';
    }
    function interpretar(texto,registro){
        const saida=[];
        norm(texto).split(/[.;\n!?]+/).map(f=>f.trim()).filter(Boolean).forEach(frase=>{
            let resto=frase;
            for(const c of base().cirurgias){
                const m=c.rx.exec(resto);if(!m)continue;
                if(!registro&&(NAO_FEITA.test(resto.slice(0,m.index))||NAO_FEITA_DEPOIS.test(resto.slice(m.index+m[0].length))||/\b(?:mama|axila|cesare|vesicula|apendic|catarata|bariatric|cardiac|hernia inguinal|dent)/.test(resto)))break;
                const fim=m.index+m[0].length,trecho=resto.slice(m.index,Math.min(resto.length,fim+45)).split(/,|\be (?:dor|agora)\b/)[0];
                const regiaoId=c.regiaoId||regiaoDoTexto(trecho)||(registro?regiaoDoTexto(resto):'');
                if(!regiaoId&&!registro)break;
                saida.push({cirurgia:c,regiaoId,lado:ladoDoTexto(trecho),semanas:tempoNaFrase(resto,m.index,fim),frase:resto,recente:/\bpos.?op/.test(resto),relato:!registro});
                break;
            }
        });
        return saida;
    }
    function campos(){
        const marcados=Array.from(document.querySelectorAll?.('#posop_sinais input:checked')||[]).map(i=>i.value);
        return {ativo:!!node('posop_ativo')?.checked,procedimento:limpo(node('posop_procedimento')?.value),data:node('posop_data_cirurgia')?.value||'',carga:node('posop_carga')?.value||'',sinais:marcados,liberado:!!node('posop_liberado')?.checked};
    }
    function relato(){return [node('paciente_hma')?.value||'',...arr(window.KineSysQueixasAvaliacao?.coletar?.()).flatMap(q=>[q.texto,q.historia])].filter(Boolean).join('.\n');}
    function registradas(){return arr(window.coletarCirurgiasAvaliacaoKineSys?.()).flatMap(c=>lerTexto(c.texto||'',{registro:true}).slice(0,1).map(x=>({...x,semanas:semanasDaData(dataLivre(c.dataCirurgia))})));}
    // Situação atual. Os campos do pós-operatório mandam; relato e lista de cirurgias completam o que falta neles.
    function situacao(){
        if(!base())return null;
        const c=campos(),doRelato=lerTexto(relato()),daLista=registradas();
        const indicio=[...doRelato,...daLista];
        let lista=indicio;
        if(c.ativo){
            const lida=lerTexto(c.procedimento,{registro:true})[0]||(c.procedimento?{cirurgia:base().cirurgias.at(-1),regiaoId:regiaoDoTexto(norm(c.procedimento)),lado:ladoDoTexto(norm(c.procedimento)),semanas:null}:null);
            const par=lida&&indicio.find(x=>x.cirurgia.id===lida.cirurgia.id&&(!lida.regiaoId||x.regiaoId===lida.regiaoId));
            const principal=lida?{...lida,regiaoId:lida.regiaoId||par?.regiaoId||'',lado:lida.lado||par?.lado||'',semanas:par?.semanas??null}:indicio.length===1?indicio[0]:null;
            const data=utc(c.data);
            if(principal)lista=[{...principal,nome:c.procedimento,semanas:data!==null?semanasDaData(data):principal.semanas,confirmada:true},...indicio.filter(x=>!(x.cirurgia.id===principal.cirurgia.id&&x.regiaoId===principal.regiaoId)&&x.regiaoId!==principal.regiaoId)];
        }
        // Mesma cirurgia citada duas vezes conta uma; o tempo menor protege mais.
        const unicas=new Map();
        lista.forEach(x=>{const k=x.regiaoId+':'+x.cirurgia.id,a=unicas.get(k);if(!a)unicas.set(k,{...x});else if(!a.confirmada){if(x.semanas!==null&&(a.semanas===null||x.semanas<a.semanas))a.semanas=x.semanas;a.lado=a.lado||x.lado;}});
        const porRegiao=new Map();
        [...unicas.values()].forEach(x=>{const a=porRegiao.get(x.regiaoId);if(!a||(!a.confirmada&&a.cirurgia.id==='outra'&&x.cirurgia.id!=='outra'))porRegiao.set(x.regiaoId,a&&x.semanas===null?{...x,semanas:a.semanas}:x);else if(x.cirurgia.id!=='outra')porRegiao.set(x.regiaoId+':'+x.cirurgia.id,x);});
        const cirurgias=[...porRegiao.values()].map(x=>({...x,nome:x.nome||x.cirurgia.nome,emProtecao:x.semanas===null?!!(c.ativo&&x.confirmada||x.recente):x.semanas<maiorPrazo(x.cirurgia)}));
        return {ativo:c.ativo,carga:c.ativo?c.carga:'',sinais:c.ativo?c.sinais:[],liberado:c.ativo&&c.liberado,cirurgias};
    }
    const maiorPrazo=c=>Math.max(...Object.values(c.adiar).map(x=>x.ate));
    function tiposDoTeste(t){const ids=base().tipos.filter(([,rx])=>rx.test(t)).map(([id])=>id);return ids.includes('neural')?ids.filter(id=>id!=='provocativo'&&id!=='neural'):ids;}
    const CARGA_TOTAL=/\bmarcha|em pe\b|agach|unipodal|bipodal|degrau|step|salto|hop\b|corrida|thessaly|trendelenburg|calcanhar|carga axial|em carga|levantar da cadeira|equilibrio|ponta do[s]? pe/;
    const CARGA_ALTA=/agach|unipodal|degrau|step|salto|hop\b|corrida|thessaly|trendelenburg|calcanhar|carga axial/;
    const plural=n=>n===1?'1 semana':n+' semanas';
    // null = pode examinar; senão, por que esperar.
    function motivo(texto,regiaoId,s=situacao()){
        if(!s||!s.cirurgias.length&&!s.ativo)return null;
        const t=norm(texto);if(!t)return null;
        // Sem data, só espera quando o pós-operatório foi declarado; cirurgia antiga sem data não trava o exame.
        const tipos=tiposDoTeste(t),op=s.cirurgias.filter(c=>(c.emProtecao||s.sinais.length)&&(c.regiaoId===regiaoId||!c.regiaoId)&&!arr(s.outroLado).includes(regiaoId));
        const inferior=s.cirurgias.some(c=>MEMBRO_INFERIOR.includes(c.regiaoId));
        if(inferior&&[...MEMBRO_INFERIOR,'lombar'].includes(regiaoId)&&(['sem_carga','toque'].includes(s.carga)?CARGA_TOTAL:s.carga==='parcial'?CARGA_ALTA:/$^/).test(t))
            return {texto:s.carga==='parcial'?'Carga parcial':'Sem liberação de carga',tipo:'carga'};
        // Itens do próprio pós-operatório já são da fase; só impacto e força tardia esperam.
        for(const c of op){
            if(s.sinais.length&&tipos.length)return {texto:'Sinal de alerta',tipo:'alerta'};
            if(s.liberado)continue;
            const espera=tipos.map(id=>({id,...(c.cirurgia.adiar[id]||{ate:0})})).filter(x=>x.ate>0&&(c.semanas===null||c.semanas<x.ate)).sort((a,b)=>b.ate-a.ate)[0];
            if(espera)return {texto:c.semanas===null?'Informe a data da cirurgia':'A partir da '+espera.ate+'ª semana',tipo:espera.id,ate:espera.ate,fonte:espera.fonte||''};
        }
        return null;
    }
    // Queixa do outro lado: o exame dela não espera pela cirurgia.
    function outroLado(plano,s){
        return s.cirurgias.filter(c=>c.lado).filter(c=>{const l=arr(plano?.problemas).filter(p=>p.regiaoId===c.regiaoId).map(p=>p.lado).filter(Boolean);return l.length&&l.every(x=>norm(x).slice(0,4)!==c.lado.slice(0,4)&&!/bilat|ambos/.test(norm(x)));}).map(c=>c.regiaoId);
    }
    const FASE_PROPRIA=/pos_operatorio|_reabilitacao$|pos_cirurgia/;
    function adiarItem(t,s){
        const regioes=arr(t.regiaoIds).length?t.regiaoIds:[t.regiaoId].filter(Boolean);
        if(!regioes.length)return null;
        const ms=regioes.map(r=>motivo(t.texto,r,s));if(ms.some(m=>!m))return null;
        const m=ms[0];
        if(arr(t.hipoteseIds).length&&t.hipoteseIds.every(id=>FASE_PROPRIA.test(id))&&!['carga','salto'].includes(m.tipo))return null;
        return m;
    }
    // Só separa a lista do exame. Hipóteses, critérios, resultados e pesos ficam como estavam.
    function aplicar(plano){
        if(!plano?.exame)return plano;
        const s=situacao();if(!s||(!s.cirurgias.length&&!s.ativo)){delete plano.posOperatorio;return plano;}
        s.outroLado=outroLado(plano,s);plano.posOperatorio=s;
        const adiados=[],ficam=[];
        arr(plano.exame.testesPrioritarios).forEach(t=>{const m=adiarItem(t,s);if(m)adiados.push({...t,adiado:m});else ficam.push(t);});
        plano.exame.testesPrioritarios=ficam;plano.exame.testesAdiados=adiados;
        const fora=new Set(adiados.map(t=>norm(t.texto)));
        arr(plano.exame.analises).forEach(a=>{a.itens=arr(a.itens).filter(t=>!fora.has(norm(t.texto)));});
        plano.exame.analises=arr(plano.exame.analises).filter(a=>a.itens.length);
        arr(plano.queixas).forEach(q=>{q.testes=arr(q.testes).filter(t=>!motivoNoPlano(t,q.regiaoId,'',plano));});
        return plano;
    }
    function motivoNoPlano(texto,regiaoId,hipoteseId,plano=window.KineSysMotorClinico3?.ultimoPlano){
        const s=situacao();if(!s)return null;s.outroLado=arr(plano?.posOperatorio?.outroLado);
        return adiarItem({texto,regiaoId,hipoteseIds:hipoteseId?[hipoteseId]:[]},s);
    }
    function conduta(sinais){
        const nivel=base().sinais.filter(([t])=>sinais.includes(t)).map(([,n])=>n);
        return nivel.includes('urgencia')?'Encaminhar à urgência agora.':nivel.includes('hoje')?'Avaliação médica ainda hoje, antes do exame da região operada.':nivel.length?'Falar com o cirurgião antes de seguir com o exame da região operada.':'';
    }
    const el=(tag,classe,texto)=>{const e=document.createElement(tag);if(classe)e.className=classe;if(texto!==undefined)e.textContent=texto;return e;};
    const tempo=c=>c.semanas===null?'data não informada':c.semanas>=104?Math.floor(c.semanas/52)+' anos':c.semanas>=52?'1 ano':c.semanas<1?'menos de 1 semana':plural(c.semanas);
    const titulo=c=>c.nome+(c.lado&&!norm(c.nome).includes(c.lado.slice(0,7))?' ('+c.lado+')':'')+', '+tempo(c);
    // Etapa 1: aviso logo após a queixa quando o relato cita cirurgia ainda protegida e os campos estão vazios.
    function renderizarAviso(s){
        let host=node('ks_posop_aviso');
        const falta=s&&!s.ativo?s.cirurgias.filter(c=>c.emProtecao||(c.relato&&c.semanas===null)):[];
        if(!host){const ancora=node('ks_queixas_avaliacao');if(!ancora||!falta.length)return;host=el('section','ks-posop-aviso');host.id='ks_posop_aviso';host.setAttribute('aria-label','Pós-operatório');ancora.insertAdjacentElement('afterend',host);}
        const assinatura=falta.map(titulo).join('|');if(host.dataset.assinatura===assinatura)return;host.dataset.assinatura=assinatura;
        host.hidden=!falta.length;host.replaceChildren();if(!falta.length)return;
        host.append(el('strong','','Pós-operatório: '+falta.map(titulo).join('; ')),el('p','','Registre data, restrições e sinais de alerta antes do exame.'));
        const b=el('button','btn-secondary','Preencher');b.type='button';b.addEventListener('click',()=>abrir(falta[0]));host.append(b);
    }
    function abrir(c){
        if(c&&!node('posop_ativo')?.checked){
            node('posop_ativo').checked=true;
            if(!limpo(node('posop_procedimento').value))node('posop_procedimento').value=c.nome+(c.regiaoId&&!c.cirurgia.regiaoId?' '+(window.BANCO_MAPEAMENTO_CLINICO?.[c.regiaoId]?.nome||''):'')+(c.lado?' '+c.lado:'');
            node('posop_ativo').dispatchEvent(new Event('change',{bubbles:true}));
        }
        if(!node('subtela_triagem')?.classList.contains('ativa'))window.irParaSubtela?.('subtela_triagem');
        const alvo=node('posop_data_cirurgia'),grupo=alvo?.closest('details');
        // O índice da anamnese abre um grupo por vez: usa o botão dele quando existe.
        const botao=grupo&&document.querySelector('[data-context-open="cirurgias"],[data-context-target="cirurgias"]');if(botao)botao.click();
        if(grupo)grupo.open=true;alvo?.focus?.();alvo?.scrollIntoView?.({block:'center'});
    }
    // Etapa 1: sinais de alerta e liberação, junto dos campos que já existiam.
    function montarCampos(){
        const box=node('posop_campos');if(!box||node('posop_sinais')||!base())return;
        const f=el('fieldset','ks-posop-sinais');f.id='posop_sinais';f.append(el('legend','','Sinais de alerta'));
        const g=el('div','checkbox-group compact-chips');
        base().sinais.forEach(([t])=>{const l=el('label','checkbox-pill'),i=el('input');i.type='checkbox';i.value=t;i.dataset.contextUi='true';l.append(i,el('span','',t));g.append(l);});
        const aviso=el('p','ks-posop-conduta');aviso.id='posop_conduta';aviso.setAttribute('role','alert');aviso.hidden=true;f.append(g,aviso);
        const l=el('label','checkbox-pill ks-posop-liberado'),i=el('input');i.type='checkbox';i.id='posop_liberado';i.dataset.contextUi='true';l.append(i,el('span','','Cirurgião liberou testes de força e provocação'));
        box.prepend(f);box.append(l);
        node('card_restricoes_posop')?.addEventListener('input',mudou);node('card_restricoes_posop')?.addEventListener('change',mudou);
        preencher(guardado);
    }
    let guardado=null,espera=null;
    function mudou(){renderizar();window.agendarAutosaveKineSys?.();clearTimeout(espera);espera=setTimeout(()=>{window.KineSysMotorClinico3?.agendar?.();renderizar();},350);}
    function coletar(){
        if(!node('posop_sinais'))return guardado?{...guardado}:{};
        const c=campos();return {...(c.sinais.length?{sinaisAlerta:c.sinais}:{}),...(c.liberado?{liberacaoTestes:'Liberados pelo cirurgião'}:{})};
    }
    function preencher(d){
        guardado=d&&(arr(d.sinaisAlerta).length||d.liberacaoTestes)?{...(arr(d.sinaisAlerta).length?{sinaisAlerta:arr(d.sinaisAlerta)}:{}),...(d.liberacaoTestes?{liberacaoTestes:d.liberacaoTestes}:{})}:null;
        if(!node('posop_sinais'))return;
        document.querySelectorAll('#posop_sinais input').forEach(i=>{i.checked=arr(guardado?.sinaisAlerta).includes(i.value);});
        node('posop_liberado').checked=!!guardado?.liberacaoTestes;renderizar();
    }
    // Etapa 2: o que vale para este exame, antes dos testes.
    function renderizarExame(s){
        const host=node('ks_posop_exame');if(!host)return;
        const plano=window.KineSysMotorClinico3?.ultimoPlano,cirurgias=arr(s?.cirurgias).filter(c=>s.ativo||c.emProtecao);
        host.hidden=!s||(!s.ativo&&!cirurgias.length);host.replaceChildren();if(host.hidden)return;
        host.append(el('strong','',cirurgias.length?'Pós-operatório: '+cirurgias.map(titulo).join('; '):'Pós-operatório com restrições ativas'));
        if(s.sinais.length){const a=el('p','ks-posop-conduta',s.sinais.join(', ')+'. '+conduta(s.sinais));a.setAttribute('role','alert');host.append(a);}
        const r=typeof coletarRestricoesPosOperatorias==='function'?coletarRestricoesPosOperatorias():{};
        const itens=s.ativo?[['Carga',r.statusCarga?limpo(node('posop_carga')?.selectedOptions?.[0]?.textContent).replace(/^Carga /,''):''],['Órtese',r.ortese],['Amplitude',r.restricaoADM],['Não fazer',r.proibicoes],['Cirurgião',r.orientacoesCirurgiao]].filter(([,v])=>limpo(v)):[];
        const lista=(pares)=>{const ul=el('ul');pares.forEach(([k,v])=>{const li=el('li');if(k)li.append(el('b','',k+': '));li.append(document.createTextNode(limpo(v)));ul.append(li);});return ul;};
        if(itens.length)host.append(lista(itens));
        const recentes=cirurgias.filter(c=>c.emProtecao);
        if(recentes.length)host.append(el('p','','Examinar agora: '+[...new Set(recentes.flatMap(c=>c.cirurgia.prioridade))].map((x,i)=>i?x.charAt(0).toLowerCase()+x.slice(1):x).join('; ')+'.'));
        if(s.liberado)host.append(el('p','','Testes de força e provocação liberados pelo cirurgião.'));
        const adiados=arr(plano?.exame?.testesAdiados);
        if(adiados.length){
            const d=el('details'),grupos=new Map();d.append(el('summary','',adiados.length===1?'1 teste adiado':adiados.length+' testes adiados'));
            adiados.forEach(t=>{const k=t.adiado.texto;grupos.set(k,[...(grupos.get(k)||[]),t.texto]);});
            d.append(lista([...grupos].map(([k,v])=>[k,v.join('; ')])));host.append(d);
        }
        const ids=new Set(s.liberado?[]:recentes.flatMap(c=>[...Object.values(c.cirurgia.adiar).filter(x=>c.semanas===null||c.semanas<x.ate).map(x=>x.fonte),c.cirurgia.nota]).filter(Boolean));
        const conservador=!s.liberado&&recentes.some(c=>Object.values(c.cirurgia.adiar).some(x=>!x.fonte&&x.ate>0&&(c.semanas===null||c.semanas<x.ate)));
        if(ids.size||conservador){
            const d=el('details'),ul=el('ul');d.append(el('summary','','Base dos prazos'));
            [...ids].forEach(id=>{const f=base().fontes[id],li=el('li'),a=el('a','',f.nome);a.href=f.url;a.target='_blank';a.rel='noopener noreferrer';li.append(a,document.createTextNode('. '+f.limite));ul.append(li);});
            if(conservador)ul.append(el('li','','Demais testes: prazo conservador, sem publicação que o defina. Confirme com o cirurgião.'));
            d.append(ul);host.append(d);
        }
        if(!s.ativo||cirurgias.some(c=>c.semanas===null)){const b=el('button','btn-secondary',s.ativo?'Completar cirurgia':'Preencher restrições');b.type='button';b.addEventListener('click',()=>abrir(cirurgias[0]));host.append(b);}
    }
    function renderizar(){
        montarCampos();const s=situacao();renderizarAviso(s);
        const c=node('posop_conduta');if(c){const t=s?conduta(s.sinais):'';if(c.textContent!==t)c.textContent=t;c.hidden=!t;}
        const plano=window.KineSysMotorClinico3?.ultimoPlano;if(s&&plano?.posOperatorio)s.outroLado=plano.posOperatorio.outroLado;
        renderizarExame(s);
    }
    window.KineSysPosOperatorio=Object.freeze({situacao,motivo:motivoNoPlano,aplicar,respostaDoRelato,coletar,preencher,renderizar,assinatura:()=>{const s=situacao();return s?JSON.stringify([s.ativo,s.carga,s.sinais,s.liberado,s.cirurgias.map(c=>[c.cirurgia.id,c.regiaoId,c.lado,c.semanas])]):'';}});
    document.addEventListener('kinesys:tela-dom-pronta',renderizar);
    document.addEventListener('kinesys:motor3-plano-atualizado',renderizar);
    if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',renderizar,{once:true});else renderizar();
})();
