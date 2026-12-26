/* KineSys — medidas e função (etapa 2) e objetivos e plano (etapa 3) | 26/12/2026.
   Tudo opcional: nada aqui bloqueia a finalização. Usa as chaves já existentes de clinicaEstruturada
   (medidasObjetivas, psfs, outcomes, objetivosPlano). Sugestões partem só do que foi registrado nesta
   avaliação e nunca preenchem valor, meta ou prazo sozinhas. */
(function(){
    'use strict';
    if(window.KineSysFuncionalPlano)return;
    const clone=v=>JSON.parse(JSON.stringify(v)),arr=v=>Array.isArray(v)?v:[],limpo=v=>String(v??'').replace(/\s+/g,' ').trim();
    const norm=v=>limpo(v).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
    const identidade=()=>JSON.stringify(window.obterContextoAvaliacaoKineSys?.()||{});
    const node=id=>document.getElementById(id);
    const vazio=()=>({medidasObjetivas:[],psfs:{itens:[],media:null},outcomes:[],objetivosPlano:{objetivos:[],plano:'',frequencia:'',criterios:'',criteriosAlta:'',previsaoAlta:''}});
    let dono=identidade(),estado=vazio();
    const STATUS=[['nao_iniciado','Não iniciado'],['em_progresso','Em progresso'],['atingido','Atingido'],['nao_atingido','Não atingido'],['reformulado','Reformulado']];
    const LADOS=[['','Lado'],['direito','Direito'],['esquerdo','Esquerdo'],['bilateral','Bilateral']];
    // Só nomes de medidas usuais por região; o valor é sempre medido e digitado pelo profissional.
    const MEDIDAS={
        joelho:[['Flexão do joelho','graus'],['Extensão do joelho','graus'],['Força de quadríceps','kgf'],['Perimetria da coxa','cm']],
        lombar:[['Flexão lombar (dedo ao chão)','cm'],['Elevação da perna estendida','graus'],['Resistência dos extensores do tronco','s']],
        ombro:[['Flexão do ombro','graus'],['Abdução do ombro','graus'],['Rotação externa do ombro','graus'],['Força de rotação externa','kgf']],
        cotovelo:[['Extensão do cotovelo','graus'],['Flexão do cotovelo','graus'],['Força de preensão','kgf']],
        punho_mao:[['Força de preensão','kgf'],['Extensão do punho','graus'],['Flexão do punho','graus']],
        quadril:[['Flexão do quadril','graus'],['Rotação interna do quadril','graus'],['Força de abdutores do quadril','kgf']],
        tornozelo_pe:[['Dorsiflexão em carga','cm'],['Elevações de calcanhar','repetições'],['Apoio unipodal','s']],
        cervical:[['Rotação cervical','graus'],['Flexão cervical','graus'],['Resistência dos flexores profundos','s']],
        coluna_toracica:[['Rotação torácica','graus'],['Expansibilidade torácica','cm']],
        atm:[['Abertura bucal','mm'],['Lateralidade mandibular','mm']],
        cefaleia:[['Rotação cervical','graus'],['Dias com dor de cabeça no mês','dias']]
    };
    const ESCALAS={joelho:['KOOS12','LEFS'],lombar:['ODI','RMDQ'],ombro:['SPADI','QuickDASH'],cotovelo:['PRTEE','QuickDASH'],punho_mao:['PRWE','QuickDASH'],
        quadril:['HOOS12','LEFS'],tornozelo_pe:['FAAM_ADL','LEFS'],cervical:['NDI'],coluna_toracica:['PSEQ10']};
    const escalas=()=>typeof KINESYS_PROM_DEFS==='undefined'?{}:KINESYS_PROM_DEFS;
    function numero(v){const t=String(v??'').trim().replace(',','.');if(!t)return null;const n=Number(t);return Number.isFinite(n)?n:null;}
    function normalizar(d){
        const b=vazio(),p=d?.objetivosPlano&&typeof d.objetivosPlano==='object'?clone(d.objetivosPlano):{};
        return {medidasObjetivas:arr(d?.medidasObjetivas).filter(m=>m&&typeof m==='object').map(clone),
            psfs:{...(d?.psfs&&typeof d.psfs==='object'?clone(d.psfs):{}),itens:arr(d?.psfs?.itens).filter(Boolean).map(clone)},
            outcomes:arr(d?.outcomes).filter(o=>o&&typeof o==='object').map(clone),
            objetivosPlano:{...b.objetivosPlano,...p,objetivos:arr(p.objetivos).filter(o=>o&&typeof o==='object')}};
    }
    // Troca de paciente ou de avaliação esvazia tudo antes de qualquer leitura ou gravação.
    function conferir(){if(dono!==identidade()){dono=identidade();estado=vazio();renderizar();return false;}return true;}
    function preencher(d){dono=identidade();estado=normalizar(d);renderizar();}
    function coletar(){
        conferir();const s=clone(estado),itens=s.psfs.itens.filter(i=>limpo(i.atividade));
        const valores=itens.map(i=>i.valor).filter(v=>typeof v==='number'&&Number.isFinite(v));
        const p=s.objetivosPlano;p.objetivos=p.objetivos.filter(o=>limpo(o.objetivo));
        return {medidasObjetivas:s.medidasObjetivas.filter(m=>limpo(m.nome)),
            psfs:itens.length?{...s.psfs,itens,media:valores.length?Math.round(valores.reduce((a,b)=>a+b,0)/valores.length*100)/100:null}:null,
            outcomes:s.outcomes,
            objetivosPlano:p.objetivos.length||['plano','frequencia','criterios','criteriosAlta','previsaoAlta'].some(k=>limpo(p[k]))?p:null};
    }
    let espera=null;
    function mudou(){
        window.agendarAutosaveKineSys?.();document.dispatchEvent(new CustomEvent('kinesys:funcional-plano-alterado'));
        clearTimeout(espera);
        const relatorio=node('subtela_diagnostico'),origem=dono;
        if(relatorio?.classList.contains('ativa'))espera=setTimeout(()=>{if(origem===identidade())window.renderizarLaudoAvaliacaoKineSys?.();},500);
    }
    function acao(fn){return function(...a){if(!conferir())return;fn(...a);renderizar();mudou();};}
    function regioes(){
        const marcadas=Array.from(document.querySelectorAll('#grupo_regioes_mapeamento input:checked')).map(i=>i.dataset.regiao).filter(Boolean);
        return marcadas.length?marcadas:arr(window.KineSysMotorClinico3?.ultimoPlano?.regioes).map(r=>r.id);
    }
    // Lado só é sugerido quando a queixa cita um único lado.
    function ladoDaQueixa(){
        const t=norm(arr(window.KineSysQueixasAvaliacao?.coletar?.()).map(q=>q.texto).join(' ')+' '+(node('paciente_hma')?.value||''));
        if(/\bbilateral|\bambos\b|\bambas\b/.test(t))return'';
        const d=/\bdireit[oa]\b/.test(t),e=/\besquerd[oa]\b/.test(t);return d&&!e?'direito':e&&!d?'esquerdo':'';
    }
    // Atividades que a pessoa já citou: "dificuldade para…"/"não consegue…" no relato e o que piora, na teia.
    function atividadesDoRelato(){
        const textos=[node('paciente_hma')?.value||'',...arr(window.KineSysQueixasAvaliacao?.coletar?.()).flatMap(q=>[q.texto,q.historia])],saida=[];
        textos.forEach(t=>{
            const re=/(?:dificuldades?\s+(?:para|em|de|ao)|n[ãa]o\s+consegue(?:\s+mais)?|limita[çc][ãa]o\s+(?:para|em|ao))\s+([^.;,\n]{4,60})/giu;let m;
            while((m=re.exec(String(t||''))))saida.push(m[1]);
        });
        const motor=window.KineSysMotorClinico3;
        arr((motor?.respostasDoCaminho||motor?.respostasAtivas)?.()).forEach(r=>{
            const p=window.KineSysTeiaRelatorio?.partes(r.id);if(p?.perguntaId!=='agravantes')return;
            const modelo=window.KineSysPerguntasRedacao?.[p.regiaoId]?.agravantes;
            arr(r.opcoes).forEach(o=>{const t=modelo?.[1]?.[o];if(t&&!t.endsWith('.'))saida.push(t);});
        });
        const usados=new Set(estado.psfs.itens.map(i=>norm(i.atividade)));
        return [...new Map(saida.map(t=>limpo(t)).filter(Boolean).map(t=>[norm(t),t.charAt(0).toUpperCase()+t.slice(1)])).entries()].filter(([k])=>!usados.has(k)).map(([,t])=>t).slice(0,5);
    }
    const valorTexto=v=>String(v).replace('.',',');
    // Objetivos partem de medidas já registradas; a condição inicial é copiada, a meta e o prazo ficam em branco.
    function objetivosPossiveis(){
        const s=[],eva=window.obterEvaAvaliacaoKineSys?.();
        if(typeof eva==='number'&&eva>0)s.push({objetivo:'Reduzir a dor',baseline:'EVA '+eva+'/10'});
        estado.psfs.itens.filter(i=>limpo(i.atividade)&&typeof i.valor==='number'&&i.valor<10).forEach(i=>s.push({objetivo:'Melhorar a capacidade de '+limpo(i.atividade).charAt(0).toLowerCase()+limpo(i.atividade).slice(1),baseline:'PSFS '+valorTexto(i.valor)+'/10'}));
        estado.medidasObjetivas.filter(m=>limpo(m.nome)&&typeof m.valor==='number').forEach(m=>s.push({objetivo:'Melhorar '+limpo(m.nome).charAt(0).toLowerCase()+limpo(m.nome).slice(1)+(m.lado?', lado '+m.lado:''),baseline:valorTexto(m.valor)+(m.unidade?' '+m.unidade:'')}));
        estado.outcomes.filter(o=>typeof o.valor==='number').forEach(o=>s.push({objetivo:'Melhorar a pontuação em '+limpo(escalas()[o.instrumento]?.key||o.nome),baseline:valorTexto(o.valor)+(o.faixa?' (faixa '+o.faixa+')':'')}));
        const usados=new Set(estado.objetivosPlano.objetivos.map(o=>norm(o.objetivo)));
        return s.filter(x=>!usados.has(norm(x.objetivo))).slice(0,6);
    }
    /* ---------- Interface ---------- */
    const el=(tag,cls,texto)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(texto!=null)e.textContent=texto;return e;};
    function campo(tipo,rotulo,valor,aoMudar,opcoes){
        const e=document.createElement(tipo==='select'?'select':tipo==='textarea'?'textarea':'input');
        if(tipo==='select')opcoes.forEach(([v,t])=>e.add(new Option(t,v)));
        else if(tipo==='textarea')e.rows=2;
        else e.type=tipo==='date'?'date':'text';
        if(tipo==='numero')e.inputMode='decimal';
        e.value=valor??'';e.setAttribute('aria-label',rotulo);if(tipo!=='select'&&tipo!=='date')e.placeholder=rotulo;
        e.dataset.noAutosave='';e.setAttribute('data-no-autosave','');
        e.addEventListener(tipo==='select'||tipo==='date'?'change':'input',()=>{if(!conferir())return;if(aoMudar(e.value)===false)e.setAttribute('aria-invalid','true');else e.removeAttribute('aria-invalid');mudou();});
        return e;
    }
    function remover(rotulo,fn){const b=el('button','ks-fp-remover','×');b.type='button';b.setAttribute('aria-label',rotulo);b.addEventListener('click',acao(fn));return b;}
    function chips(titulo,itens,fn){
        if(!itens.length)return null;const g=el('div','ks-fp-sugestoes');g.append(el('span','',titulo));
        itens.forEach(i=>{const b=el('button','ks-fp-chip',i.rotulo);b.type='button';b.addEventListener('click',acao(()=>fn(i)));g.append(b);});return g;
    }
    function botao(texto,fn){const b=el('button','btn-link-compacto ks-fp-adicionar',texto);b.type='button';b.addEventListener('click',acao(fn));return b;}
    function bloco(titulo,nota){const s=el('div','ks-fp-bloco');s.append(el('h3','',titulo));if(nota)s.append(el('p','ks-fp-nota',nota));return s;}
    function focarUltimo(host,seletor){const l=host?.querySelectorAll(seletor);l?.[l.length-1]?.focus?.();}
    // Número digitado inválido fica visível e sinalizado, sem virar valor salvo.
    const gravarNumero=(alvo,min,max)=>v=>{const n=numero(v);if(limpo(v)&&(n===null||n<min||n>max)){alvo.valor=null;return false;}alvo.valor=n;return true;};
    function renderizarMedidas(){
        const host=node('ks_funcional_corpo');if(!host)return;
        const ids=regioes(),lado=ladoDaQueixa();
        const psfs=bloco('Atividades limitadas','Nota de 0 (incapaz) a 10 (como antes do problema), dada por quem está sendo avaliado.');
        estado.psfs.itens.forEach((i,n)=>{
            const l=el('div','ks-fp-linha is-psfs');
            l.append(campo('texto','Atividade',i.atividade,v=>{i.atividade=limpo(v);}),
                campo('select','Nota de 0 a 10',i.valor??'',v=>{i.valor=numero(v);},[['','Sem nota'],...(Number.isInteger(i.valor)||i.valor==null?[]:[[String(i.valor),valorTexto(i.valor)]]),...Array.from({length:11},(_,k)=>[String(k),String(k)])]),
                remover('Remover atividade',()=>estado.psfs.itens.splice(n,1)));psfs.append(l);
        });
        const cAtv=chips('Citadas na anamnese',atividadesDoRelato().map(t=>({rotulo:t})),i=>estado.psfs.itens.push({atividade:i.rotulo,valor:null}));if(cAtv)psfs.append(cAtv);
        psfs.append(botao('Adicionar atividade',()=>{estado.psfs.itens.push({atividade:'',valor:null});setTimeout(()=>focarUltimo(host,'.is-psfs input'),0);}));

        const med=bloco('Medidas');
        estado.medidasObjetivas.forEach((m,n)=>{
            const l=el('div','ks-fp-linha is-medida');
            l.append(campo('texto','Medida',m.nome,v=>{m.nome=limpo(v);}),campo('select','Lado',m.lado||'',v=>{if(v)m.lado=v;else delete m.lado;},LADOS),
                campo('numero','Valor',m.valor==null?'':valorTexto(m.valor),gravarNumero(m,-1000,10000)),campo('texto','Unidade',m.unidade,v=>{m.unidade=limpo(v);}),
                campo('texto','Observação',m.observacao,v=>{m.observacao=limpo(v);}),remover('Remover medida',()=>estado.medidasObjetivas.splice(n,1)));med.append(l);
        });
        const usadas=new Set(estado.medidasObjetivas.map(m=>norm(m.nome)));
        const sugeridas=[...new Map(ids.flatMap(id=>arr(MEDIDAS[id])).map(m=>[m[0],m])).values()].filter(m=>!usadas.has(norm(m[0]))).slice(0,6);
        const cMed=chips('Usuais para a região',sugeridas.map(([rotulo,unidade])=>({rotulo,unidade})),i=>{estado.medidasObjetivas.push({nome:i.rotulo,valor:null,unidade:i.unidade,observacao:'',...(lado?{lado}:{})});setTimeout(()=>focarUltimo(host,'.is-medida input[inputmode="decimal"]'),0);});if(cMed)med.append(cMed);
        med.append(botao('Adicionar medida',()=>{estado.medidasObjetivas.push({nome:'',valor:null,unidade:'',observacao:''});setTimeout(()=>focarUltimo(host,'.is-medida input:first-child'),0);}));

        const esc=bloco('Questionários','Abrem em nova aba e o resultado volta para esta avaliação.');
        estado.outcomes.forEach((o,n)=>{
            const l=el('div','ks-fp-linha is-escala');l.append(el('strong','',o.nome||o.instrumento),el('span','',(o.valor==null?'Sem resultado':valorTexto(o.valor))+(o.faixa?' · faixa '+o.faixa:'')),remover('Remover resultado',()=>estado.outcomes.splice(n,1)));esc.append(l);
        });
        const defs=escalas(),lista=el('div','ks-fp-sugestoes'),indicadas=[...new Set(ids.flatMap(id=>arr(ESCALAS[id])))].filter(k=>defs[k]).slice(0,4);
        if(indicadas.length)lista.append(el('span','','Para a região'));
        const abrir=k=>{if(conferir()&&typeof abrirEscalaPROM==='function')abrirEscalaPROM(k);};
        indicadas.forEach(k=>{const b=el('button','ks-fp-chip',defs[k].key);b.type='button';b.title=defs[k].nome;b.addEventListener('click',()=>abrir(k));lista.append(b);});
        const outras=document.createElement('select');outras.setAttribute('aria-label','Outro questionário');outras.setAttribute('data-no-autosave','');outras.add(new Option('Outro questionário',''));
        Object.entries(defs).filter(([k])=>!indicadas.includes(k)).forEach(([k,d])=>outras.add(new Option(d.key+' — '+d.nome,k)));
        outras.addEventListener('change',()=>{const k=outras.value;outras.value='';if(k)abrir(k);});lista.append(outras);esc.append(lista);
        host.replaceChildren(psfs,med,esc);
        const c=coletar(),n=c.medidasObjetivas.length+(c.psfs?.itens.length||0)+c.outcomes.length,r=node('ks_funcional_resumo');if(r)r.textContent=n?n+(n===1?' registro':' registros'):'Opcional';
    }
    function renderizarPlano(){
        const host=node('ks_plano_corpo');if(!host)return;const p=estado.objetivosPlano;
        const obj=bloco('Objetivos');
        p.objetivos.forEach((o,n)=>{
            const l=el('div','ks-fp-linha is-objetivo');
            l.append(campo('texto','Objetivo',o.objetivo,v=>{o.objetivo=limpo(v);}),remover('Remover objetivo',()=>p.objetivos.splice(n,1)),
                campo('texto','Condição inicial',o.baseline,v=>{o.baseline=limpo(v);}),campo('texto','Meta',o.meta,v=>{o.meta=limpo(v);}),campo('texto','Prazo',o.prazo,v=>{o.prazo=limpo(v);}),
                campo('select','Situação do objetivo',o.status||'nao_iniciado',v=>{o.status=v;},STATUS));obj.append(l);
        });
        const c=chips('A partir do que foi medido',objetivosPossiveis().map(x=>({...x,rotulo:x.objetivo})),x=>p.objetivos.push({objetivo:x.objetivo,baseline:x.baseline,meta:'',prazo:'',status:'nao_iniciado'}));if(c)obj.append(c);
        obj.append(botao('Adicionar objetivo',()=>{p.objetivos.push({objetivo:'',baseline:'',meta:'',prazo:'',status:'nao_iniciado'});setTimeout(()=>focarUltimo(host,'.is-objetivo input:first-child'),0);}));
        const plano=bloco('Plano terapêutico');
        const rotular=(texto,e)=>{const l=el('label','ks-fp-campo');l.append(el('span','',texto),e);e.placeholder='';return l;};
        plano.append(rotular('Condutas previstas',campo('textarea','Condutas previstas',p.plano,v=>{p.plano=v.trim();})),
            rotular('Frequência',campo('texto','Frequência',p.frequencia,v=>{p.frequencia=limpo(v);})),
            rotular('Critérios de alta',campo('textarea','Critérios de alta',p.criteriosAlta,v=>{p.criteriosAlta=v.trim();})),
            rotular('Previsão de alta',campo('date','Previsão de alta',p.previsaoAlta,v=>{p.previsaoAlta=v;})));
        if(limpo(p.criterios))plano.append(rotular('Critérios de acompanhamento',campo('textarea','Critérios de acompanhamento',p.criterios,v=>{p.criterios=v.trim();})));
        host.replaceChildren(obj,plano);
        const n=coletar().objetivosPlano?.objetivos.length||0,r=node('ks_plano_resumo');if(r)r.textContent=n?n+(n===1?' objetivo':' objetivos'):coletar().objetivosPlano?'Preenchido':'Opcional';
    }
    // Restrições ativas (registradas na etapa 1) à vista antes dos testes.
    function renderizarRestricoes(){
        const host=node('ks_posop_exame');if(!host)return;
        const r=typeof coletarRestricoesPosOperatorias==='function'?coletarRestricoesPosOperatorias():{};
        const carga=node('posop_carga'),itens=[['Procedimento',r.procedimento],['Carga',r.statusCarga?carga?.selectedOptions?.[0]?.textContent:''],['Órtese',r.ortese],['Amplitude',r.restricaoADM],['Não fazer',r.proibicoes]].filter(([,v])=>limpo(v));
        host.hidden=!r.ativo;host.replaceChildren();if(!r.ativo)return;
        host.append(el('strong','','Pós-operatório com restrições ativas'));
        if(!itens.length){host.append(el('p','','Sem detalhes registrados. Complete na pergunta de cirurgias da anamnese.'));return;}
        const ul=el('ul');itens.forEach(([k,v])=>{const li=el('li');li.append(el('b','',k+': '),document.createTextNode(limpo(v)));ul.append(li);});host.append(ul);
    }
    // Não refaz o formulário enquanto alguém digita nele.
    function digitando(id){const a=document.activeElement,h=node(id);return !!h&&!!a&&a!==h&&h.contains?.(a)&&/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName);}
    function renderizar(){renderizarMedidas();renderizarPlano();}
    function atualizarTela(){renderizarRestricoes();if(!conferir())return;if(!digitando('ks_funcional_corpo'))renderizarMedidas();if(!digitando('ks_plano_corpo'))renderizarPlano();}
    // Resultado de questionário aberto em outra aba: só entra se ainda for a mesma pessoa e a mesma avaliação.
    function receberEscala(r){
        if(!r||r.contexto!==identidade()||!conferir())return false;
        const {contexto,targetRowId,...dados}=r;
        estado.outcomes.push({...clone(dados),fonte:'calculadora'});renderizarMedidas();renderizarPlano();mudou();return true;
    }
    window.KineSysFuncionalPlano={coletar,preencher,renderizar:atualizarTela,receberEscala,contexto:identidade,sugestoes:()=>({atividades:atividadesDoRelato(),objetivos:objetivosPossiveis()})};
    document.addEventListener('kinesys:tela-dom-pronta',atualizarTela);
    if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',renderizar,{once:true});else renderizar();
})();
