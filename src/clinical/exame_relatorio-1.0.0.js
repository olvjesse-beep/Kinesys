/* KineSys — do exame para o relatório (26/12/2026).
   Junta os resultados marcados em orações clínicas, com o resultado de cada teste preservado.
   Teste sem redação própria volta em "restantes" e segue a gramática documental existente. */
(function(){
    'use strict';
    if(window.KineSysExameRelatorio)return;
    const limpo=v=>String(v||'').replace(/\s+/g,' ').trim();
    const chave=v=>limpo(v).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[.\s]+$/,'');
    let indice=null,nomes=null;
    function modelo(texto){
        const banco=window.KineSysExameRedacao;if(!banco)return null;
        if(!indice)indice=new Map(Object.entries({...banco.testes,...window.KineSysExamePartes?.redacao}).map(([t,m])=>[chave(t),m]));
        return indice.get(chave(texto))||null;
    }
    function nomeDaCondicao(nome){
        const banco=window.KineSysExameRedacao;if(!banco)return '';
        if(!nomes)nomes=new Map(Object.entries(banco.nomes).map(([t,n])=>[chave(t),n]));
        return nomes.get(chave(nome))||'';
    }
    const maiuscula=t=>t.charAt(0).toUpperCase()+t.slice(1);
    const lista=(itens,elo)=>itens.length<2?itens[0]:itens.slice(0,-1).join(', ')+` ${elo} `+itens[itens.length-1];
    // "x ou y", "x e y" e itens com vírgula ficam sozinhos na frase: em lista, não se saberia o que pertence a quê.
    const sozinho=t=>/,|\bou\b|\se\s/.test(t);
    const HISTORIA=new Set(['h','c','c1','e','x','sh']);
    // "o teste de A e o teste de B" vira "os testes de A e de B".
    const juntarTestes=itens=>itens.length>1&&itens.every(t=>/^o teste d[eo] [^,]+$/.test(t))?['os testes '+itens[0].slice(8),...itens.slice(1).map(t=>t.slice(8))]:itens;
    const plural=v=>v.replace(/^(\S+?)(ou|iu)(?=\s|$)/,(m,raiz,fim)=>raiz+(fim==='ou'?'aram':'iram'));
    const TITULO_HISTORIA=/^(?:história|fator|relação|relato|idade|critério|impacto|dificuldade|volume|possível|fase|sinais)/;
    function grupoDe(tipo,texto,verbo,resultado){
        if(tipo==='n')return resultado==='positivo'?'negativo:a':'n:'+resultado;
        if(tipo==='r')return `${resultado}:r:${plural(verbo)}`;
        if(tipo==='tf')return `${resultado}:t`;
        if(tipo==='c1')return `${resultado}:c`;
        if(tipo==='h')return `${resultado}:h:${TITULO_HISTORIA.test(texto)}`;
        return `${resultado}:${tipo}`;
    }
    const ORDEM={a:0,p:1,r:2,t:3,s:4,n:5,h:6,c:7,sh:8,x:9,e:10};
    const VEZ={positivo:0,negativo:1,inconclusivo:2};
    function escrever(g,repetido){
        const {resultado,tipo}=g,itens=g.itens.map(i=>g.resultado==='positivo'?i.texto:i.texto.replace(/, com necessidade de .+$/,'')),varios=itens.length>1,neg=resultado==='negativo',inc=resultado==='inconclusivo';
        switch(tipo){
            case 'a':return inc?`O exame foi inconclusivo quanto a ${lista(itens,'e')}`:neg?`${repetido?'Também não havia':'Não havia'} ${lista(itens,'nem')}`:`${['Havia','Havia também','Além disso, havia'][Math.min(repetido,2)]} ${lista(itens,'e')}`;
            case 'n':return inc?`Não foi possível confirmar a ausência de ${lista(itens,'e')}`:`A ausência de ${lista(itens,'e')} não foi confirmada`;
            case 'p':return inc?`A palpação foi inconclusiva quanto a dor ${lista(itens,'e')}`:neg?`A palpação não provocou dor ${lista(itens,'nem')}`:`A palpação provocou dor ${lista(itens,'e')}`;
            case 'r':{
                const verbo=varios?plural(g.verbo):g.verbo,sujeito=lista(juntarTestes(itens),'e');
                return inc?`Não foi possível determinar se ${sujeito} ${verbo}`:neg?`${maiuscula(sujeito)} não ${verbo.split(',')[0]}`:`${maiuscula(sujeito)} ${verbo}`;
            }
            case 't':{
                const f=g.itens.every(i=>i.tipo==='tf'),fim=varios?(f?'as':'os'):(f?'a':'o'),verbo=inc?(varios?'permaneceram':'permaneceu'):(varios?'foram':'foi');
                return `${maiuscula(lista(juntarTestes(itens),'e'))} ${verbo} ${inc?'inconclusiv':neg?'negativ':'positiv'}${fim}`;
            }
            case 'h':{
                const de=TITULO_HISTORIA.test(itens[0])?'':'relato de ';
                return inc?`Não ficou esclarecido se há ${de}${lista(itens,'e')}`:neg?`Não há ${de}${lista(itens,'nem')}`:`Há ${de}${lista(itens,'e')}`;
            }
            case 'c':{
                const verbo=varios||g.itens[0].tipo==='c'?'constam':'consta';
                return inc?`Não ficou esclarecido se ${verbo} no registro ${itens.join('; ')}`:neg?`Não ${verbo} no registro ${itens.join('; ')}`:`${maiuscula(verbo)} no registro ${itens.join('; ')}`;
            }
            case 'e':return inc?`Não ficou esclarecido se há indicação de ${itens[0]}`:neg?`Não se identificou indicação de ${itens[0]}`:`Há indicação de ${itens[0]}`;
            case 'x':return inc?`O exame foi inconclusivo para diferenciar o quadro de ${itens[0]}`:neg?`O exame não permitiu diferenciar o quadro de ${itens[0]}`:`O exame permitiu diferenciar o quadro de ${itens[0]}`;
        }
        return '';
    }
    // resultados: [{teste,resultado}] → {oracoes:[{texto,testes,historia}],restantes:[...]}
    function redigir(resultados){
        const grupos=[],restantes=[];
        (resultados||[]).forEach(r=>{
            const m=modelo(r.teste);if(!m||!(r.resultado in VEZ)){restantes.push(r);return;}
            const [tipo,texto,verbo]=m;
            if(tipo==='s'||tipo==='sh'){grupos.push({tipo,resultado:r.resultado,itens:[{r}],pronto:m[1+VEZ[r.resultado]]});return;}
            // A ausência verificada entra junto com o que não foi encontrado; "Não havia" é o mesmo resultado para os dois.
            const ausencia=tipo==='n'&&r.resultado==='positivo',id=grupoDe(tipo,texto,verbo,r.resultado),so=sozinho(texto)||tipo==='x'||tipo==='e';
            const item={r,texto,tipo},aberto=!so&&grupos.find(g=>g.id===id&&!g.so&&g.itens.length<3);
            if(aberto)aberto.itens.push(item);
            else grupos.push({id,so,tipo:ausencia?'a':{tf:'t',c1:'c'}[tipo]||tipo,resultado:ausencia?'negativo':r.resultado,verbo,itens:[item]});
        });
        const historia=g=>HISTORIA.has(g.tipo)?1:0,usos={};
        const oracoes=grupos.map((g,i)=>({g,i})).sort((a,b)=>historia(a.g)-historia(b.g)||VEZ[a.g.resultado]-VEZ[b.g.resultado]||ORDEM[a.g.tipo]-ORDEM[b.g.tipo]||a.i-b.i).map(({g})=>{
            const id=g.resultado+g.tipo;usos[id]=(usos[id]??-1)+1;
            return {texto:(g.pronto||escrever(g,usos[id])).replace(/[.\s]+$/,'')+'.',testes:g.itens.map(i=>i.r),historia:!!historia(g),resultado:g.resultado};
        });
        return {oracoes,restantes};
    }
    function frase(teste,resultado){return redigir([{teste,resultado}]).oracoes[0]?.texto||'';}
    window.KineSysExameRelatorio={redigir,frase,nomeDaCondicao,temRedacao:t=>!!modelo(t)};
})();
