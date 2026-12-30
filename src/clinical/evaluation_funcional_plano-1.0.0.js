/* KineSys — particularidades (etapa 1), medidas e função (etapa 2) e objetivos e plano (etapa 3) | 26/12/2026.
   Tudo opcional: nada aqui bloqueia a finalização. Usa as chaves já existentes de clinicaEstruturada
   (medidasObjetivas, psfs, outcomes, objetivosPlano) e particularidades. Sugestões partem só do que foi registrado nesta
   avaliação e nunca preenchem valor, meta ou prazo sozinhas. */
(function(){
    'use strict';
    if(window.KineSysFuncionalPlano)return;
    const clone=v=>JSON.parse(JSON.stringify(v)),arr=v=>Array.isArray(v)?v:[],limpo=v=>String(v??'').replace(/\s+/g,' ').trim();
    const norm=v=>limpo(v).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
    const identidade=()=>JSON.stringify(window.obterContextoAvaliacaoKineSys?.()||{});
    const node=id=>document.getElementById(id);
    const vazio=()=>({medidasObjetivas:[],psfs:{itens:[],media:null},outcomes:[],objetivosPlano:{objetivos:[],plano:'',frequencia:'',criterios:'',criteriosAlta:'',previsaoAlta:''},particularidades:{}});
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
    // O que muda de uma pessoa para outra com a mesma condição. Nada é presumido: sem resposta, nada aparece.
    const PARTICULARIDADES=[
        {id:'irritabilidade',rotulo:'Depois de provocada, a dor cede em',opcoes:[['minutos','Minutos'],['horas','Horas'],['dia_seguinte','Só no dia seguinte']]},
        {id:'episodio',rotulo:'Já teve isso antes',opcoes:[['primeiro','Não'],['resolveu','Sim, resolveu'],['recorrente','Sim, volta sempre']]},
        {id:'tratamento',rotulo:'Tratamento anterior',dica:'Ex.: infiltração'},
        {id:'resposta',rotulo:'Resposta ao tratamento',depende:'tratamento',opcoes:[['melhorou','Melhorou'],['sem_efeito','Sem efeito'],['piorou','Piorou']]},
        {id:'retomar',rotulo:'O que mais quer voltar a fazer',dica:'Ex.: correr, dirigir'},
        {id:'preocupacao',rotulo:'O que mais preocupa',dica:'Nas palavras do paciente'},
        {id:'cuidado',rotulo:'O que muda no exame ou no tratamento',dica:'Ex.: marca-passo'}
    ];
    const FRASES={irritabilidade:{minutos:'Depois de provocada, a dor cede em minutos',horas:'Depois de provocada, a dor leva horas para ceder',dia_seguinte:'Depois de provocada, a dor só cede no dia seguinte'},
        episodio:{primeiro:'É o primeiro episódio',resolveu:'Já teve episódio semelhante, com resolução',recorrente:'Tem episódios recorrentes'},
        resposta:{melhorou:'com melhora',sem_efeito:'sem efeito',piorou:'com piora'}};
    const iniciar=t=>/^[A-ZÀ-Ú]{2}/.test(t)?t:t.charAt(0).toLowerCase()+t.slice(1);
    // Verbo pede "voltar a"; nome conhecido leva o artigo; o restante fica como foi escrito.
    const NOMES={o:/^(?:motocross|futebol|futsal|crossfit|v[oô]lei|t[eê]nis|basquete|jud[oô]|jiu.jitsu|surfe|ciclismo|pilates|trabalho|treino|esporte|pedal|beach tennis)(?![\p{L}])/iu,a:/^(?:corrida|muscula[cç][aã]o|dan[cç]a|nata[cç][aã]o|academia|caminhada|capoeira|yoga|ioga|rotina|gin[aá]stica)(?![\p{L}])/iu};
    const retomada=t=>/^[\p{L}-]+(?:ar|er|ir|or)(?:-se)?(?![\p{L}])/iu.test(t)?'Deseja voltar a '+t:'Deseja retomar '+(NOMES.o.test(t)?'o ':NOMES.a.test(t)?'a ':'')+t;
    function redigirParticularidades(p){
        const d=p||{},saida=[],add=(campo,texto)=>saida.push({campo,texto}),txt=k=>limpo(d[k]).replace(/[.;,\s]+$/,'');
        if(FRASES.irritabilidade[d.irritabilidade])add('irritabilidade',FRASES.irritabilidade[d.irritabilidade]);
        if(FRASES.episodio[d.episodio])add('episodio',FRASES.episodio[d.episodio]);
        if(txt('tratamento'))add('tratamento','Como tratamento anterior, refere '+iniciar(txt('tratamento'))+(FRASES.resposta[d.resposta]?', '+FRASES.resposta[d.resposta]:''));
        if(txt('retomar'))add('retomar',retomada(iniciar(txt('retomar'))));
        if(txt('preocupacao'))add('preocupacao','Sua principal preocupação é '+iniciar(txt('preocupacao')));
        if(txt('cuidado'))add('cuidado','O exame e o tratamento devem considerar '+iniciar(txt('cuidado')));
        return saida;
    }
    const escalas=()=>typeof KINESYS_PROM_DEFS==='undefined'?{}:KINESYS_PROM_DEFS;
    function numero(v){const t=String(v??'').trim().replace(',','.');if(!t)return null;const n=Number(t);return Number.isFinite(n)?n:null;}
    function normalizar(d){
        const b=vazio(),p=d?.objetivosPlano&&typeof d.objetivosPlano==='object'?clone(d.objetivosPlano):{};
        return {medidasObjetivas:arr(d?.medidasObjetivas).filter(m=>m&&typeof m==='object').map(clone),
            psfs:{...(d?.psfs&&typeof d.psfs==='object'?clone(d.psfs):{}),itens:arr(d?.psfs?.itens).filter(Boolean).map(clone)},
            outcomes:arr(d?.outcomes).filter(o=>o&&typeof o==='object').map(clone),
            particularidades:d?.particularidades&&typeof d.particularidades==='object'&&!Array.isArray(d.particularidades)?clone(d.particularidades):{},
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
            outcomes:s.outcomes,particularidades:Object.values(s.particularidades).some(v=>limpo(v))?s.particularidades:null,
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
        if(limpo(estado.particularidades.retomar))saida.unshift(estado.particularidades.retomar);
        const usados=new Set(estado.psfs.itens.map(i=>norm(i.atividade)));
        return [...new Map(saida.map(t=>limpo(t)).filter(Boolean).map(t=>[norm(t),t.charAt(0).toUpperCase()+t.slice(1)])).entries()].filter(([k])=>!usados.has(k)).map(([,t])=>t).slice(0,5);
    }
    const valorTexto=v=>String(v).replace('.',',');
    // Objetivos partem de medidas já registradas; a condição inicial é copiada, a meta e o prazo ficam em branco.
    function objetivosPossiveis(){
        const s=[],eva=window.obterEvaAvaliacaoKineSys?.(),volta=limpo(estado.particularidades.retomar);
        if(volta)s.push({objetivo:'Voltar a '+iniciar(volta),baseline:''});
        if(typeof eva==='number'&&eva>0)s.push({objetivo:'Reduzir a dor',baseline:'EVA '+eva+'/10'});
        estado.psfs.itens.filter(i=>limpo(i.atividade)&&typeof i.valor==='number'&&i.valor<10).forEach(i=>{
            // A atividade que a pessoa quer retomar já é objetivo: recebe a nota como condição inicial, sem duplicar.
            if(volta&&norm(i.atividade)===norm(volta)){s[0].baseline='PSFS '+valorTexto(i.valor)+'/10';return;}
            s.push({objetivo:'Melhorar a capacidade de '+limpo(i.atividade).charAt(0).toLowerCase()+limpo(i.atividade).slice(1),baseline:'PSFS '+valorTexto(i.valor)+'/10'});});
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
        const psfs=bloco('Atividades limitadas','0 = não consegue, 10 = como antes');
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

        const esc=bloco('Questionários');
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
    function renderizarParticularidades(){
        const host=node('ks_particularidades_corpo');if(!host)return;const p=estado.particularidades;
        host.replaceChildren(...PARTICULARIDADES.filter(x=>!x.depende||limpo(p[x.depende])).map(x=>{
            const l=el('div','ks-part-linha'),t=el('span','ks-part-rotulo',x.rotulo);t.id='ks_part_'+x.id;l.append(t);
            if(!x.opcoes){
                const c=campo('texto',x.rotulo,p[x.id],v=>{const tinha=!!limpo(p[x.id]);p[x.id]=limpo(v);if(x.id==='tratamento'&&tinha!==!!p[x.id]){if(!p[x.id])delete p.resposta;const pos=c.selectionStart;renderizarParticularidades();const novo=node('ks_particularidades_corpo').querySelector('[data-part="tratamento"]');novo.value=v;novo.focus();novo.setSelectionRange?.(pos,pos);}});
                c.dataset.part=x.id;c.placeholder=x.dica;l.append(c);return l;
            }
            const g=el('div','ks-part-opcoes');g.setAttribute('role','group');g.setAttribute('aria-labelledby',t.id);
            x.opcoes.forEach(([v,rotulo])=>{const b=el('button','',rotulo);b.type='button';b.dataset.part=x.id;b.dataset.valor=v;b.setAttribute('aria-pressed',String(p[x.id]===v));
                b.addEventListener('click',()=>{if(!conferir())return;if(p[x.id]===v)delete p[x.id];else p[x.id]=v;renderizarParticularidades();node('ks_particularidades_corpo').querySelector('[data-part="'+x.id+'"][data-valor="'+v+'"]')?.focus();mudou();});g.append(b);});
            l.append(g);return l;
        }));
    }
    // Etapa 2: só o que muda a forma de examinar esta pessoa.
    function renderizarCuidados(){
        const host=node('ks_particularidades_exame');if(!host)return;const p=estado.particularidades,itens=[];
        if(['horas','dia_seguinte'].includes(p.irritabilidade))itens.push('Dor irritável: '+(p.irritabilidade==='horas'?'leva horas':'só cede no dia seguinte')+(p.irritabilidade==='horas'?' para ceder':'')+'. Deixe os testes provocativos por último e evite repetir.');
        if(limpo(p.cuidado))itens.push(limpo(p.cuidado));
        if(limpo(p.preocupacao))itens.push('Preocupação: '+limpo(p.preocupacao));
        host.hidden=!itens.length;host.replaceChildren(...itens.map(t=>el('p','',t)));
    }
    // Restrições ativas (registradas na etapa 1) à vista antes dos testes.
    function renderizarRestricoes(){
        if(window.KineSysPosOperatorio){window.KineSysPosOperatorio.renderizar();return;}
        const host=node('ks_posop_exame');if(!host)return;
        const r=typeof coletarRestricoesPosOperatorias==='function'?coletarRestricoesPosOperatorias():{};
        const carga=node('posop_carga'),itens=[['Procedimento',r.procedimento],['Carga',r.statusCarga?carga?.selectedOptions?.[0]?.textContent:''],['Órtese',r.ortese],['Amplitude',r.restricaoADM],['Não fazer',r.proibicoes]].filter(([,v])=>limpo(v));
        host.hidden=!r.ativo;host.replaceChildren();if(!r.ativo)return;
        host.append(el('strong','','Pós-operatório com restrições ativas'));
        if(!itens.length){host.append(el('p','','Sem detalhes registrados. Complete em Cirurgias, na anamnese.'));return;}
        const ul=el('ul');itens.forEach(([k,v])=>{const li=el('li');li.append(el('b','',k+': '),document.createTextNode(limpo(v)));ul.append(li);});host.append(ul);
    }
    // Não refaz o formulário enquanto alguém digita nele.
    function digitando(id){const a=document.activeElement,h=node(id);return !!h&&!!a&&a!==h&&h.contains?.(a)&&/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName);}
    function renderizar(){renderizarParticularidades();renderizarCuidados();renderizarMedidas();renderizarPlano();}
    function atualizarTela(){renderizarRestricoes();if(!conferir())return;renderizarCuidados();if(!digitando('ks_particularidades_corpo'))renderizarParticularidades();if(!digitando('ks_funcional_corpo'))renderizarMedidas();if(!digitando('ks_plano_corpo'))renderizarPlano();}
    // Resultado de questionário aberto em outra aba: só entra se ainda for a mesma pessoa e a mesma avaliação.
    function receberEscala(r){
        if(!r||r.contexto!==identidade()||!conferir())return false;
        const {contexto,targetRowId,...dados}=r;
        estado.outcomes.push({...clone(dados),fonte:'calculadora'});renderizarMedidas();renderizarPlano();mudou();return true;
    }
    window.KineSysFuncionalPlano={redigirParticularidades,coletar,preencher,renderizar:atualizarTela,receberEscala,contexto:identidade,sugestoes:()=>({atividades:atividadesDoRelato(),objetivos:objetivosPossiveis()})};
    document.addEventListener('kinesys:tela-dom-pronta',atualizarTela);
    if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',renderizar,{once:true});else renderizar();
})();
