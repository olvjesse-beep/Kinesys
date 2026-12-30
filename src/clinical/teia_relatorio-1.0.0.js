/* KineSys — da teia para o relatório (26/12/2026).
   Transforma as respostas da entrevista por seleção em frases clínicas, com a origem de cada uma.
   Não interpreta, não soma pontos e não altera a HMA: a redação de cada opção vem de perguntas_redacao. */
(function(){
    'use strict';
    if(window.KineSysTeiaRelatorio)return;
    const arr=v=>Array.isArray(v)?v:[];
    const limpo=v=>String(v||'').replace(/\s+/g,' ').trim();
    const REGIAO={joelho:'ao joelho',lombar:'à região lombar',ombro:'ao ombro',cotovelo:'ao cotovelo',punho_mao:'ao punho e à mão',quadril:'ao quadril',
        tornozelo_pe:'ao tornozelo e ao pé',cervical:'à região cervical',coluna_toracica:'à região torácica',atm:'à articulação temporomandibular',cefaleia:'à dor de cabeça'};
    const DESCONHECIDA=/^(?:n[aã]o\s*\/\s*n[aã]o sabe|n[aã]o sabe|n[aã]o sei|n[aã]o investigado)\.?$/i;
    function unir(itens){return itens.length<2?(itens[0]||''):itens.slice(0,-1).join(', ')+' e '+itens[itens.length-1];}
    // Alternativas internas ("x ou y") pedem ponto e vírgula para não se confundirem com a lista.
    function lista(itens){return itens.length>1&&itens.some(t=>/,/.test(t))?itens.slice(0,-1).join('; ')+'; e '+itens[itens.length-1]:unir(itens);}
    // Cada item repete a preposição: "ao subir ou descer escadas e ao girar" não confunde as alternativas.
    function enumerar(itens){return itens.some(t=>/,/.test(t))?lista(itens):unir(itens);}
    const maiuscula=t=>t?t.charAt(0).toUpperCase()+t.slice(1):'';
    const minuscula=t=>t?t.charAt(0).toLowerCase()+t.slice(1):'';
    function perguntaDoBanco(regiaoId,perguntaId){return arr(window.KineSysPerguntasCheck?.[regiaoId]).find(q=>q.id===perguntaId)||null;}
    function partes(id){const m=/^check:([^:]+):(.+)$/.exec(String(id||''));return m?{regiaoId:m[1],perguntaId:m[2]}:null;}
    // Pergunta com opções → oração(ões). Opção sem redação conserva o rótulo original, nunca some.
    function frasesDaResposta(r){
        const p=partes(r.id),modelo=p&&window.KineSysPerguntasRedacao?.[p.regiaoId]?.[p.perguntaId],q=p&&perguntaDoBanco(p.regiaoId,p.perguntaId);
        if(!modelo||!q||!arr(r.opcoes).length)return null;
        const opcoes=arr(r.opcoes).filter(id=>id!=='nao_sabe'),frases=[],trechos=[],semRedacao=[];
        opcoes.forEach(id=>{
            const t=modelo[1][id];
            if(!t){const o=arr(q.opcoes).find(x=>x.id===id);if(o)semRedacao.push(limpo(o.rotulo));}
            else if(t.endsWith('.'))frases.push(t);
            else trechos.push(t);
        });
        if(trechos.length)frases.unshift(maiuscula(/ ao \{\}\.$/.test(modelo[0])?modelo[0].replace('ao {}',()=>enumerar(trechos.map(t=>'ao '+t))):modelo[0].replace('{}',()=>lista(trechos))));
        if(semRedacao.length)frases.push(literal(q.texto,semRedacao.join('; ')));
        return frases;
    }
    // Perguntas avulsas do Radar: [redação do sim, redação do não] ou modelo para resposta aberta, sempre literal.
    const AVULSAS={
        'Houve perda progressiva de destreza ou força nas mãos?':['Refere perda progressiva de destreza ou força nas mãos.','Nega perda progressiva de destreza ou força nas mãos.'],
        'Percebeu piora do equilíbrio ou da marcha?':['Percebeu piora do equilíbrio ou da marcha.','Nega piora do equilíbrio ou da marcha.'],
        'Os sintomas do braço mudam quando movimenta o pescoço?':['Os sintomas do braço mudam com o movimento do pescoço.','Os sintomas do braço não mudam com o movimento do pescoço.'],
        'A dor de cabeça começou abruptamente e atingiu intensidade máxima em segundos?':['A dor de cabeça começou abruptamente e atingiu intensidade máxima em segundos.','Nega início abrupto da dor de cabeça com intensidade máxima em segundos.'],
        'Houve alteração recente da fala ou perda de força junto com a cefaleia?':['Refere alteração recente da fala ou perda de força junto com a cefaleia.','Nega alteração recente da fala ou perda de força junto com a cefaleia.'],
        'Quanto dura cada episódio de cefaleia?':'Quanto à duração de cada episódio de cefaleia, informa: {}.',
        'A dor familiar é provocada pela mastigação ou abertura da boca?':['A mastigação ou a abertura da boca provoca a dor habitual.','A mastigação e a abertura da boca não provocam a dor habitual.'],
        'A mandíbula trava ou impede a abertura habitual?':['A mandíbula trava ou impede a abertura habitual.','Nega travamento da mandíbula ou limitação da abertura habitual.'],
        'Houve mudança recente da mordida após trauma?':['Refere mudança recente da mordida após trauma.','Nega mudança recente da mordida após trauma.'],
        'Houve trauma com perda súbita da capacidade de mover o ombro?':['Refere trauma com perda súbita da capacidade de mover o ombro.','Nega trauma com perda súbita da capacidade de mover o ombro.'],
        'A dor aparece ao elevar o braço ou também quando outra pessoa o movimenta?':'Quanto à dor ao elevar o braço ou quando outra pessoa o movimenta, informa: {}.',
        'A dor é localizada no ombro ou começa no pescoço?':'Quanto à origem da dor, no ombro ou no pescoço, informa: {}.',
        'Houve alteração recente para iniciar ou controlar a urina?':['Refere alteração recente para iniciar ou controlar a urina.','Nega alteração recente para iniciar ou controlar a urina.'],
        'Percebeu perda nova de sensibilidade na região genital ou perineal?':['Percebeu perda nova de sensibilidade na região genital ou perineal.','Nega perda nova de sensibilidade na região genital ou perineal.'],
        'Está ocorrendo perda progressiva de força em alguma perna?':['Refere perda progressiva de força em uma das pernas.','Nega perda progressiva de força nas pernas.'],
        'Até onde os sintomas se irradiam na perna?':'Quanto ao alcance da irradiação na perna, informa: {}.',
        'Houve trauma recente com incapacidade para sustentar o peso na perna?':['Refere trauma recente com incapacidade para sustentar o peso na perna.','Nega trauma recente com incapacidade para sustentar o peso na perna.'],
        'O joelho apresentou inchaço nas primeiras horas após o trauma?':['O joelho inchou nas primeiras horas após o trauma.','O joelho não inchou nas primeiras horas após o trauma.'],
        'O joelho incha depois de caminhar, agachar ou ficar muito tempo em pé?':['O joelho incha depois de caminhar, agachar ou ficar muito tempo em pé.','O joelho não incha depois de caminhar, agachar ou ficar muito tempo em pé.'],
        'Ao levantar pela manhã ou após ficar sentado, o joelho fica rígido? Por quanto tempo?':['O joelho fica rígido ao levantar pela manhã ou após ficar sentado.','Nega rigidez do joelho ao levantar pela manhã ou após ficar sentado.'],
        'O joelho fica realmente bloqueado ou apenas dói ao movimentar?':'Quanto a bloqueio do joelho ou apenas dor ao movimentar, informa: {}.',
        'Houve queda ou trauma com dificuldade importante para apoiar o membro?':['Refere queda ou trauma com dificuldade importante para apoiar o membro.','Nega queda ou trauma com dificuldade importante para apoiar o membro.'],
        'A dor familiar se localiza na virilha, na lateral do quadril ou na região glútea?':'Quanto ao local da dor habitual, na virilha, na lateral do quadril ou na região glútea, informa: {}.',
        'A dor piora ao deitar sobre o lado afetado?':['A dor piora ao deitar sobre o lado afetado.','A dor não piora ao deitar sobre o lado afetado.'],
        'Após o trauma, conseguiu apoiar e dar quatro passos?':['Após o trauma, conseguiu apoiar e dar quatro passos.','Após o trauma, não conseguiu apoiar e dar quatro passos.'],
        'A dor fica no osso, nos ligamentos ou no tendão?':'Quanto ao local da dor, no osso, nos ligamentos ou no tendão, informa: {}.',
        'O tornozelo falseia ou houve entorses repetidas?':['Refere falseio do tornozelo ou entorses repetidas.','Nega falseio do tornozelo ou entorses repetidas.'],
        'Houve trauma importante com perda de movimento do cotovelo?':['Refere trauma importante com perda de movimento do cotovelo.','Nega trauma importante com perda de movimento do cotovelo.'],
        'Onde está a dor: lado medial, lateral, anterior ou posterior?':'Quanto ao lado da dor, informa: {}.',
        'Há dormência ou formigamento no anelar e no dedo mínimo?':['Refere dormência ou formigamento no anelar e no dedo mínimo.','Nega dormência ou formigamento no anelar e no dedo mínimo.'],
        'Houve trauma recente com deformidade ou dor óssea focal?':['Refere trauma recente com deformidade ou dor óssea focal.','Nega trauma recente com deformidade ou dor óssea focal.'],
        'Há perda progressiva de força ou de destreza na mão?':['Refere perda progressiva de força ou de destreza na mão.','Nega perda progressiva de força ou de destreza na mão.'],
        'Quais dedos apresentam alteração de sensibilidade?':'Quanto aos dedos com alteração de sensibilidade, informa: {}.',
        'A dor vem acompanhada de falta de ar?':['A dor vem acompanhada de falta de ar.','Nega falta de ar junto com a dor.'],
        'A dor ocorre junto com pressão ou aperto no peito?':['A dor ocorre junto com pressão ou aperto no peito.','Nega pressão ou aperto no peito junto com a dor.'],
        'O sintoma familiar se modifica ao girar o tronco?':['O sintoma habitual se modifica ao girar o tronco.','O sintoma habitual não se modifica ao girar o tronco.']
    };
    // Só "sim" ou "não", sozinhos, usam a oração pronta. Resposta com qualquer detalhe continua literal.
    function avulsa(pergunta,resposta){
        const m=AVULSAS[pergunta],r=resposta.replace(/[.;:,\s]+$/,'');if(!m)return '';
        if(typeof m==='string')return /^(?:sim|n[aã]o)$/i.test(r)?'':m.replace('{}',()=>minuscula(r));
        return /^sim$/i.test(r)?m[0]:/^n[aã]o$/i.test(r)?m[1]:'';
    }
    // Resposta digitada: pergunta e resposta ficam juntas e literais, porque uma sem a outra muda o sentido.
    function literal(pergunta,resposta){return 'Em resposta à pergunta “'+limpo(pergunta)+'”, informa: '+limpo(resposta).replace(/[.;:,\s]+$/,'')+'.';}
    // Ordem da narrativa: início, depois as perguntas na ordem do banco, cada ramo logo após a pergunta que o abriu, e segurança por último.
    function ordem(r){
        const p=partes(r.id);if(!p)return [r.tipo==='seguranca'?4:3,0,0];
        const banco=arr(window.KineSysPerguntasCheck?.[p.regiaoId]),i=banco.findIndex(q=>q.id===p.perguntaId),q=banco[i];
        if(/seguranca|arterite/.test(p.perguntaId))return [2,i,0];
        if(p.perguntaId==='inicio')return [0,0,0];
        const pai=String(arr(q?.requer)[0]||'').split(':')[0];
        if(pai==='inicio')return [0,1,i];
        const j=pai?banco.findIndex(x=>x.id===pai):-1;
        return [1,j>=0?j:i,j>=0?i+1:0];
    }
    // Frases vizinhas que tratam do mesmo assunto viram uma só, com as origens das duas. Nenhum trecho é retirado.
    const PERCEBE=/^(Descreve(?: ainda)?|Percebe|Associa ao quadro|Observa também) /;
    function reunir(frases){
        const saida=[];
        frases.forEach(f=>{
            const ant=saida[saida.length-1];let texto='';
            if(ant&&!ant.reunida){
                const local=/^((?:A dor|O sintoma) localiza-se .+)\.$/.exec(ant.texto),piora=/^Os sintomas (pioram ao .+)\.$/.exec(f.texto);
                if(local&&piora)texto=`${local[1]}${/,| e | ou /.test(local[1])?',':''} e ${piora[1].replace(/^pioram/,'piora')}.`;
                else if(PERCEBE.test(ant.texto)&&PERCEBE.test(f.texto)&&!/[;.]/.test(ant.texto.slice(0,-1)))texto=`${ant.texto.slice(0,-1)}${/,| e | ou /.test(ant.texto)?',':''} e ${minuscula(f.texto)}`;
            }
            if(texto)saida[saida.length-1]={texto,origens:[...ant.origens,...f.origens],reunida:true};
            else saida.push(f);
        });
        return saida.map(({texto,origens})=>({texto,origens}));
    }
    const comparar=(a,b)=>a[0]-b[0]||a[1]-b[1]||a[2]-b[2];
    function redigir(respostas,{separadas=false}={}){
        const grupos=new Map();
        arr(respostas).map((r,i)=>({r,i,o:ordem(r)})).sort((a,b)=>comparar(a.o,b.o)||a.i-b.i).forEach(({r})=>{
            const pergunta=limpo(r?.pergunta),resposta=limpo(r?.resposta);
            if(!pergunta||!resposta||DESCONHECIDA.test(resposta))return;
            const p=partes(r.id),regiaoId=String(r.regiaoId||p?.regiaoId||'');
            const frases=frasesDaResposta(r)||[avulsa(pergunta,resposta)||literal(pergunta,resposta)];
            if(!grupos.has(regiaoId))grupos.set(regiaoId,[]);
            const origem={campo:'contextoAnamnese.entrevistaRadar',perguntaId:r.id,regiaoId};
            frases.forEach(texto=>{
                const g=grupos.get(regiaoId),igual=g.find(f=>f.texto===texto);
                if(igual)igual.origens.push(origem);else g.push({texto,origens:[origem]});
            });
        });
        if(separadas)return [...grupos].map(([regiaoId,frases])=>({regiaoId,frases,texto:frases.map(f=>f.texto).join(' ')})).filter(g=>g.frases.length);
        const saida=[...grupos].map(([regiaoId,frases])=>{
            // Negativas simples seguidas formam uma só oração, com todas as origens.
            const simples=f=>/^Nega [^,;.]+\.$/.test(f.texto),negativas=frases.filter(simples);
            if(negativas.length>1){
                const junta={texto:'Nega '+unir(negativas.map(f=>f.texto.slice(5,-1)))+'.',origens:negativas.flatMap(f=>f.origens)};
                frases=[...frases.slice(0,frases.indexOf(negativas[0])).filter(f=>!simples(f)),junta,...frases.slice(frases.indexOf(negativas[0])).filter(f=>!simples(f))];
            }
            return {regiaoId,frases:reunir(frases)};
        }).filter(g=>g.frases.length);
        // Mais de uma região: cada parágrafo diz de qual delas trata.
        if(saida.filter(g=>g.regiaoId).length>1)saida.forEach(g=>{
            const rotulo=REGIAO[g.regiaoId];if(rotulo)g.frases[0].texto='Quanto '+rotulo+', '+minuscula(g.frases[0].texto);
        });
        return saida.map(g=>({...g,texto:g.frases.map(f=>f.texto).join(' ')}));
    }
    /* Narrativa da história (30/12/2026): queixa, local e início na mesma frase; depois intensidade, comportamento,
       sintomas associados e negativas. Cada frase guarda os fatos que contém; nada é resumido nem deduzido. */
    const NO_LOCAL={joelho:['no joelho','joelho'],lombar:['na região lombar','região lombar'],ombro:['no ombro','ombro'],cotovelo:['no cotovelo','cotovelo'],punho_mao:['no punho e na mão','punho'],quadril:['no quadril','quadril'],
        tornozelo_pe:['no tornozelo e no pé','tornozelo'],cervical:['na região cervical','região cervical'],coluna_toracica:['na região torácica','região torácica'],toracica:['na região torácica','região torácica'],atm:['na articulação temporomandibular','articulação temporomandibular'],cefaleia:['na cabeça','cabeça']};
    const SINTOMA=/^(?:dor(?:es)?|desconforto|inc[oô]modo|formigamento|dorm[eê]ncia|rigidez|fraqueza|tontura|queima[cç][aã]o|incha[cç]o|estalos?|travamento|instabilidade|cefaleia|lombalgia|cervicalgia|limita[cç][aã]o|perda)(?![\p{L}])/iu;
    const PARTE_DO_CORPO=/^(?:o |a |os |as )?(ombros?|joelhos?|cotovelos?|punhos?|quadril|quadris|tornozelos?|p[eé]s?|m[aã]os?|pesco[cç]o|coluna(?: (?:lombar|cervical|tor[aá]cica))?|lombar|cervical|costas|perna|bra[cç]o)( direit[oa]s?| esquerd[oa]s?| bilateral)?$/i;
    const FEMININA=/^(?:m[aã]o|coluna|lombar|cervical|costas|perna)/i;
    function sintomaDaQueixa(texto,doi){
        const t=limpo(texto).replace(/[.;:,\s]+$/,'');
        if(!t||/[.;:!?]/.test(t))return '';
        if(SINTOMA.test(t))return minuscula(t);
        const m=PARTE_DO_CORPO.exec(t);if(!m)return '';
        const nome=t.replace(/^(?:os?|as?) /i,'').toLowerCase(),plural=/s$/.test(m[1])&&!/^costas/i.test(m[1]);
        return `${doi?'dor':'queixa'} ${FEMININA.test(nome)?(plural||/^costas/.test(nome)?'nas':'na'):(plural||/^quadris/.test(nome)?'nos':'no')} ${/^(?:lombar|cervical)/.test(nome)?'região '+nome:nome}`;
    }
    const comecaComDor=t=>/^dor(?:es)?(?![\p{L}])/iu.test(t);
    // Une duas orações da mesma "A dor …": o sujeito é o mesmo e fica dito uma vez.
    const VERBO_DOR=/^A dor (?=(?:piora|melhora|desce|permanece|surge|irradia|situa-se|atinge|ocorre|alivia|localiza-se|começa|é|vai|aparece)(?![\p{L}]))/u;
    function narrar({queixa='',regiaoId='',frases=[],eva=null,irritabilidade=null,episodio=null,aposRelato=false,outra=false,rotular=false}){
        const resto=[...frases],saida=[],tirar=re=>{const i=resto.findIndex(f=>re.test(f.texto));return i<0?null:resto.splice(i,1)[0];};
        const por=(texto,...fs)=>saida.push({texto,fatos:[...new Set(fs.filter(Boolean).flatMap(f=>f.fatos))]});
        const LOCAL=/^(A dor|O sintoma) localiza-se (.+)\.$/,INICIO=/^O quadro teve início (.+)\.$/,PRIMEIRO=/^(?:Este é|É) o primeiro episódio\.$/;
        const local=tirar(LOCAL),inicio=tirar(INICIO),onde=local&&LOCAL.exec(local.texto),como=inicio&&INICIO.exec(inicio.texto)[1];
        const RECORRE=/^Tem episódios recorrentes\.$/,volta=episodio&&RECORRE.test(episodio.texto);
        const primeiros=volta?[episodio]:[tirar(PRIMEIRO),episodio&&PRIMEIRO.test(episodio.texto)?episodio:null].filter(Boolean);
        const fim=volta?/ com /.test(' '+(como||''))?'':', com episódios recorrentes':primeiros.length?', sendo este o primeiro episódio':'';let usouPrimeiro=false;
        const [lugar,nome]=NO_LOCAL[regiaoId]||['',''];
        const sintoma=queixa?sintomaDaQueixa(queixa.texto,onde?.[1]==='A dor'||frases.some(f=>/^A dor /.test(f.texto))):'';
        if(queixa&&!sintoma)por(`${outra?'Apresenta também a seguinte queixa':'Paciente procura atendimento com a seguinte queixa'}: “${limpo(queixa.texto).replace(/[.\s]+$/,'')}”.`,queixa);
        if(sintoma){
            // "dor no ombro direito, na região anterior": o nome da região não se repete.
            let onde2=onde?onde[2].replace(/; e /g,', e também ').replace(/; /g,', '):'',s=sintoma;
            if(onde2&&nome&&sintoma.includes(nome.replace(/^região /,''))){
                const semNome=onde2.replace(new RegExp(' (?:do|da|no|na|em todo o|em toda a) '+nome+'(?![\\p{L}])','u'),'');
                if(/^(?:dor|sintomas) (?:no|na) (?:região )?\S+$/.test(sintoma)&&semNome!==onde2&&!/^de forma/.test(onde2))s='dor '+onde2;else s=`${sintoma}, ${semNome}`;
            }else if(onde2)s=`${sintoma}, ${onde2}`;
            const quando=!como?'':/^de forma gradual/.test(como)?`, de início gradual${como.slice('de forma gradual'.length)}`:comecaComDor(s)?`, iniciada ${como}`:`, com início ${como}`;
            usouPrimeiro=!!(quando&&fim);
            por(`${outra?'Apresenta também':'Paciente apresenta'} ${s}${quando}${usouPrimeiro?fim:''}.`,queixa,local,inicio,...(usouPrimeiro?primeiros:[]));
        }else if(local||inicio){
            usouPrimeiro=!!(inicio&&fim);
            const base=local?`${onde[1]} localiza-se ${onde[2]}${inicio?`${/,/.test(onde[2])?',':''} e teve início ${como}`:''}`:`O quadro teve início ${como}`;
            por(`${rotular&&lugar?`${maiuscula(lugar)}, ${minuscula(base)}`:base}${usouPrimeiro?fim:''}.`,local,inicio,...(usouPrimeiro?primeiros:[]));
        }else if(rotular&&lugar&&resto.length)resto[0]={...resto[0],texto:`Quanto ${REGIAO[regiaoId]||REGIAO.coluna_toracica}, ${minuscula(resto[0].texto)}`};
        // O que aconteceu no trauma ou na cirurgia vem junto do início; a intensidade, depois.
        for(let m;(m=tirar(/^(?:Na torção|No trauma|Após o trauma|A queda foi|Houve (?:estalo|fratura)|Foi submetid|Tem prótese|A cirurgia|O tratamento cirúrgico|Foi realizada)/));)por(m.texto,m);
        const seguranca=tirar(/^Na triagem de segurança/);
        const tempo=irritabilidade&&/^Depois de provocada, (a dor .+)\.$/.exec(irritabilidade.texto);
        if(eva&&tempo)por(`Nesta avaliação, a intensidade é de ${eva.valor}/10 na EVA e, depois de provocada, ${tempo[1]}.`,eva,irritabilidade);
        else{if(eva)por(`Nesta avaliação, a intensidade é de ${eva.valor}/10 na EVA.`,eva);if(irritabilidade)por(irritabilidade.texto,irritabilidade);}
        // Sintomas descritos como lista viram uma enumeração; o que é oração completa segue em ordem.
        const ASSOCIA=/^(?:Descreve(?: ainda)?|Percebe|Associa ao quadro|Observa também|Entre os sintomas mecânicos, descreve) (.+)\.$/,EM=/^(N[ao] [\p{L} ]+), descreve (.+)\.$/u;
        const associados=[],negativas=[],oracoes=[];
        resto.forEach(f=>{
            const a=ASSOCIA.exec(f.texto),e=EM.exec(f.texto),n=/^Nega ([^.]+)\.$/.exec(f.texto);
            if(a)associados.push({texto:a[1],f});else if(e&&!/^Na triagem/.test(e[1]))associados.push({texto:`${minuscula(e[1])}, ${e[2]}`,f,local:true});
            else if(n)negativas.push({texto:n[1],f});else oracoes.push({...f});
        });
        const unidas=[];
        oracoes.forEach(f=>{
            const a=unidas.at(-1),x=a&&/((?:ao|à) [^,.;]+)\.$/i.exec(a.texto)?.[1];
            if(a&&!a.dupla&&VERBO_DOR.test(a.texto)&&VERBO_DOR.test(f.texto)&&a.texto.length+f.texto.length<230){a.texto=`${a.texto.slice(0,-1)}${/,| e | ou /.test(a.texto)?',':''} e ${f.texto.replace(VERBO_DOR,'')}`;a.fatos=[...a.fatos,...f.fatos];a.dupla=true;}
            else if(a&&!a.dupla&&/^A dor /.test(a.texto)&&/^Os sintomas pioram ao /.test(f.texto)){a.texto=`${a.texto.slice(0,-1)}${/,| e | ou /.test(a.texto)?',':''} e ${f.texto.replace(/^Os sintomas pioram/,'piora')}`;a.fatos=[...a.fatos,...f.fatos];a.dupla=true;}
            else unidas.push(f);
        });
        if(associados.length){
            const composto=a=>/,/.test(a.texto)?2:/ e | ou /.test(a.texto)?1:0,simples=associados.filter(a=>!a.local).sort((a,b)=>composto(a)-composto(b)),comLocal=associados.filter(a=>a.local),itens=simples.map(a=>a.texto);
            // Oração que começa pelo movimento com que a enumeração termina continua a mesma frase.
            if(simples.length){
                let texto=`Associa ao quadro ${itens.length>1?(itens.filter(t=>/,/.test(t)).length>1?lista(itens):itens.some(t=>/ e | ou |,/.test(t))?itens.slice(0,-1).join(', ')+', além de '+itens.at(-1):unir(itens)):itens[0]}`;const fontes=simples.map(a=>a.f);
                const i=unidas.findIndex(f=>{const m=/^(Ao [^,.]+), (.+)\.$/.exec(f.texto);return m&&texto.toLowerCase().endsWith(m[1].toLowerCase());});
                if(i>=0){const f=unidas.splice(i,1)[0];texto+=', quando '+/^Ao [^,.]+, (.+)\.$/.exec(f.texto)[1];fontes.push(f);}
                unidas.push({texto:texto+'.',fatos:fontes.flatMap(f=>f.fatos)});
            }
            comLocal.forEach(a=>unidas.push({texto:maiuscula(a.texto.replace(/, /,', há '))+'.',fatos:a.f.fatos}));
        }
        unidas.forEach(f=>por(f.texto,f));
        if(episodio&&!primeiros.includes(episodio))por(episodio.texto,episodio);
        if(primeiros.length&&!usouPrimeiro)por(volta?episodio.texto:'É o primeiro episódio.',...primeiros);
        if(negativas.length){
            negativas.sort((a,b)=>/,/.test(a.texto)-/,/.test(b.texto)||a.texto.length-b.texto.length);const t=negativas.map(n=>n.texto);
            por(`Nega ${t.length>1&&t.some(x=>/ e | ou |,/.test(x))?(t.filter(x=>/,/.test(x)).length>1?t.join('; '):t.slice(0,-1).join(', ')+', assim como '+t.at(-1)):unir(t)}.`,...negativas.map(n=>n.f));
        }
        if(seguranca)por(seguranca.texto,seguranca);
        // Duas frases seguidas com o mesmo começo: o local passa à frente, sem mudar a afirmação.
        saida.forEach((f,i)=>{if(i&&/^A dor /.test(saida[i-1].texto))f.texto=f.texto.replace(/^A dor (n[ao] [\p{L}]+) (?=(?:segue|surge|piora|acompanha|ocorre)(?![\p{L}]))/u,(m,l)=>maiuscula(l)+', a dor ').replace(/^A dor lombar /,'Na região lombar, a dor ');});
        return saida;
    }
    // Relatos seguidos do mesmo paciente: "Relata que a, que b e que c". Cada oração permanece inteira.
    function encadear(frases){
        const saida=[],REL=/^((?:Paciente )?(?:[Rr]efere|[Rr]elata)) que ([^.;:]+)\.$/;
        frases.forEach(f=>{
            const m=REL.exec(f.texto),a=saida.at(-1);
            if(m&&a?.partes&&a.partes.length<3&&a.partes.join('').length+m[2].length<230){a.partes.push(m[2]);a.fatos=[...a.fatos,...f.fatos];a.texto=`${a.verbo} que ${a.partes.slice(0,-1).join(', que ')} e que ${a.partes.at(-1)}.`;}
            else saida.push(m?{texto:f.texto,fatos:[...f.fatos],verbo:m[1],partes:[m[2]]}:{texto:f.texto,fatos:[...f.fatos]});
        });
        return saida.map(({texto,fatos})=>({texto,fatos}));
    }
    window.KineSysTeiaRelatorio={redigir,partes,narrar,encadear,avulsas:AVULSAS};
})();
