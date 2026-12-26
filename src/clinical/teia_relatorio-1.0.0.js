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
        if(trechos.length)frases.unshift(maiuscula(modelo[0].replace('{}',lista(trechos))));
        if(semRedacao.length)frases.push(literal(q.texto,semRedacao.join('; ')));
        return frases;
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
    function redigir(respostas){
        const grupos=new Map();
        arr(respostas).map((r,i)=>({r,i,o:ordem(r)})).sort((a,b)=>comparar(a.o,b.o)||a.i-b.i).forEach(({r})=>{
            const pergunta=limpo(r?.pergunta),resposta=limpo(r?.resposta);
            if(!pergunta||!resposta||DESCONHECIDA.test(resposta))return;
            const p=partes(r.id),regiaoId=String(r.regiaoId||p?.regiaoId||'');
            const frases=frasesDaResposta(r)||[literal(pergunta,resposta)];
            if(!grupos.has(regiaoId))grupos.set(regiaoId,[]);
            const origem={campo:'contextoAnamnese.entrevistaRadar',perguntaId:r.id,regiaoId};
            frases.forEach(texto=>{
                const g=grupos.get(regiaoId),igual=g.find(f=>f.texto===texto);
                if(igual)igual.origens.push(origem);else g.push({texto,origens:[origem]});
            });
        });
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
    window.KineSysTeiaRelatorio={redigir,partes};
})();
