/* ============================================================================
   KineSys — Motor Clínico 3.0 — ponte HMA -> hipóteses -> exame dirigido
   --------------------------------------------------------------------------
   Esta camada NÃO substitui o analisador de HMA nem o Clinical Engine 2.5.
   Ela conecta:
   - analisarHMAClinicaKineSys(): história, suspeita, diferenciais e lacunas;
   - coletarContextoClinico(): medicamentos, cirurgias, antecedentes e carga;
   - BANCO_MAPEAMENTO_CLINICO: clusters, diferenciais, testes e evidências.

   Regra clínica: prioridade é heurística de investigação, nunca probabilidade
   diagnóstica. A decisão e a síntese final continuam sob responsabilidade do
   fisioterapeuta.
   ============================================================================ */
(function instalarKineSysMotorClinico3(){
    'use strict';

    const VERSION='3.0.11-evidencias-compartilhadas';
    const MAX_REGIOES_FALLBACK=2;
    const MAX_HIPOTESES_POR_REGIAO=4;
    const MAX_TESTES=9;
    const STOPWORDS=new Set(['dor','com','para','sem','por','uma','das','dos','de','do','da','em','no','na','e','ou','hipotese','suspeita','sindrome','padrao','clinico','clinica','relacionada','relacionado','possivel','lombar','lombossacra','cervical','toracica','coluna','ombro','cotovelo','punho','mao','quadril','virilha','joelho','tornozelo','perna','braco']);
    let ultimoPlano=null;
    let teiaEditando='';   // id da pergunta reaberta pelo mapa do caminho
    let timerAtualizacao=null;
    let ultimaAssinaturaAtualizacao=null;
    const hipotesesAdicionadas=new Set();
    const hipotesesDescartadas=new Set();
    let catalogoHipoteses=[];
    let pacienteDasHipoteses='';

    // Normalização é chamada milhares de vezes sobre os mesmos trechos: cache limitado (resultado é puro).
    const cacheN=new Map();
    function n(v=''){
        const k=String(v||'');const c=cacheN.get(k);if(c!==undefined)return c;
        if(cacheN.size>4000)cacheN.clear();
        const r=nSemCache(k);cacheN.set(k,r);return r;
    }
    function nSemCache(v=''){
        return String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').replace(/\s+/g,' ').trim()
            // Tempos verbais da fala do paciente (19/12/2026), iguais ao normalizador do motor HMA.
            .replace(/\b(?:torci|torceu|torcer|torcendo|torcia|torco|torcido|torcida)\b/g,'torceu')
      .replace(/\b(?:travei|trava|travou|travar|travando|travava|travam|travado|travada)\b/g,'travou')
      .replace(/\b(?:falseia|falseou|falsear|falseando|falseava|falseei|falseiam)\b/g,'falseou')
      .replace(/\b(?:estala|estalou|estalar|estalando|estalava|estalei|estalam)\b/g,'estalou')
      .replace(/\b(?:bloqueia|bloqueou|bloquear|bloqueando|bloqueava|bloqueei)\b/g,'bloqueou');
    }
    function esc(v=''){
        return String(v??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#039;');
    }
    function arr(v){ return Array.isArray(v)?v:[]; }
    function uniq(v){ return Array.from(new Set((v||[]).filter(Boolean))); }
    function tokens(v=''){
        return n(v).split(' ').filter(x=>x.length>=3&&!STOPWORDS.has(x));
    }
    function similaridade(a,b){
        const A=tokens(a),B=tokens(b); if(!A.length||!B.length)return 0;
        const bs=new Set(B),inter=A.filter(x=>bs.has(x)).length;
        return inter/Math.max(1,Math.min(A.length,B.length));
    }
    function familiasClinicas(v=''){
        const t=n(v),familias=[];
        const add=(id,rx)=>{if(rx.test(t))familias.push(id);};
        add('neural',/radicul|ciat|neural|neurop|nervo|dermatom|miotom|reflex|parestes|formig|dormenc|choque|queim/);
        add('tendinea',/tend|manguito|aquiles|epicondil|biceps|glute/);
        add('ligamentar',/ligament|instabil|entorse|lca|lcp|colateral|sindesm/);
        add('intra_articular',/menisc|labral|labrum|cartilag|impacto|femoroacetab|patelofem|femoropatel/);
        add('fratura',/fratur|compressao vertebral|escafoide|lisfranc/);
        add('pos_operatorio',/pos operator|pos cirurg|artrodese|discectom|laminectom|protese/);
        add('degenerativa',/artrose|osteoartrose|estenose|degenerativ/);
        add('mecanica',/mecanic|inespecific|controle de movimento|mobilidade/);
        add('inflamatoria',/inflam|artrite|capsulite|bursite|sinovite/);
        add('cefaleia',/cefale|migran|enxaqueca|cervicogenic/);
        add('orofacial',/temporomandib|orofacial|mandib|brux|masseter/);
        return uniq(familias);
    }
    function textoHipoteseHMA(h){
        return [h?.nome||'',...arr(h?.aFavor),...arr(h?.aConfirmar)].join(' ');
    }
    const ANATOMIA_EVIDENCIA=new Set(['joelho','joelhos','ombro','ombros','quadril','lombar','coluna','costas','cervical','pescoco','cotovelo','punho','mao','maos','dedo','dedos','pe','pes','tornozelo','calcanhar','perna','pernas','coxa','braco','antebraco','patela','virilha','nadega','gluteo','tibia','canela','panturrilha','polegar','halux','dedao','mandibula','atm','cabeca','toracica','costela','escapula']);
    const VERBOS_PRESENTES_EVIDENCIA=new Set(['trava','travam','falseia','incha','doi','piora','sente','sinto','estala','bloqueia','dobra','cede','escapa','sai']);
    const ehVerboEvidencia=p=>VERBOS_PRESENTES_EVIDENCIA.has(p)||(p.length>=5&&/(?:ou|eu|iu|ava|avam|iam)$/.test(p));
    // Palavra na posição i está sob negação? Olha até 4 palavras antes.
    function palavraNegadaEvidencia(partes,i){
        for(let j=i-1;j>=Math.max(0,i-4);j--){
            const w=partes[j],w2=j>0?partes[j-1]+' '+w:w;
            const negaVerbo=w==='nao'||w==='nunca';
            const negaNome=['sem','nega','negou','negando'].includes(w)||w2==='ausencia de'||/^nao (?:apresenta|relata|tem|refere)$/.test(w2);
            if(!negaVerbo&&!negaNome)continue;
            const entre=partes.slice(j+1,i+1);
            if(partes.slice(j+1,i).some(w=>['com','mas','porem','apresenta','refere','relata','tem','sente','agora','depois','apos'].includes(w)))return false; // 'sem trauma, com estalos': a negação acabou
            if(negaNome&&entre.some(ehVerboEvidencia))return false; // "sem inchaço, travou": o verbo é afirmação nova
            return true;
        }
        return false;
    }
    // Orações da história já normalizadas, por texto (antes: n() de cada oração repetido para cada termo).
    const cacheClausulasHistoria=new Map();
    function clausulasHistoria(texto){
        const k=String(texto||'');let v=cacheClausulasHistoria.get(k);if(v)return v;
        if(cacheClausulasHistoria.size>48)cacheClausulasHistoria.clear();
        v=k.split(/[.;!?\n]|\b(?:mas|porém|porem|entretanto)\b/i).map(c=>{const nc=n(c);return{familiar:/\b(?:minha mae|meu pai|minha irma|meu irmao|historico familiar|antecedente familiar)\b/.test(nc),partes:nc.split(' ')};});
        cacheClausulasHistoria.set(k,v);return v;
    }
    function evidenciasDaHistoria(texto,termos){
        const clausulas=clausulasHistoria(texto);
        const positivas=[],negadas=[];
        arr(termos).forEach(termo=>{
            const palavras=n(termo).split(' ').filter(x=>x.length>=3&&!['para','com','das','dos','uma'].includes(x));
            if(!palavras.length)return;
            let afirmado=false,negado=false;
            clausulas.forEach(c=>{
                if(c.familiar)return;
                const partes=c.partes;
                const pos=palavras.map(p=>partes.findIndex(x=>x===p||(p.length>=6&&x.length>=6&&x.startsWith(p.slice(0,-2)))));
                if(pos.some(i=>i<0)||Math.max(...pos)-Math.min(...pos)>12)return;
                // Negação antes de QUALQUER palavra do termo que não seja só anatomia (19/12/2026). Antes olhava só a
                // primeira palavra: em "dor no joelho ... sem torção ou travamento", "travou o joelho" começava em
                // "joelho" e o "sem" do travamento ficava de fora → termo negado virava evidência a favor.
                // Regra gramatical: "sem"/"nega"/"ausência de" negam SUBSTANTIVO ("sem travamento", "nega falseio");
                // um VERBO depois deles é afirmação nova ("sem inchaço, travou o joelho"). Só "não"/"nunca" negam verbo.
                const naoAnatomicas=palavras.map((p,k)=>[p,pos[k]]).filter(([p])=>!ANATOMIA_EVIDENCIA.has(p));
                const conferir=naoAnatomicas.length?naoAnatomicas.map(([,i])=>i):[Math.min(...pos)];
                if(conferir.some(i=>palavraNegadaEvidencia(partes,i))){negado=true;return;}
                afirmado=true;
            });
            if(afirmado)positivas.push(termo);else if(negado)negadas.push(termo);
        });
        return {positivas:uniq(positivas),negadas:uniq(negadas)};
    }
    function contribuicaoSemanticaFunil(item,hmaResultado){
        const perfis=hipotesesCompativeisComItem(item,hmaResultado),itemFamiliaTexto=[item?.nome||'',...arr(item?.palavrasChaveHMA)].join(' '),itemTexto=[itemFamiliaTexto,...arr(item?.testes).map(textoTeste),item?.interpretacao||''].join(' ');
        const familiasItem=new Set(familiasClinicas(itemFamiliaTexto));
        const principal=perfis.includes(hmaResultado?.suspeitaPrincipal)?hmaResultado.suspeitaPrincipal:null;
        if(principal){
            const texto=textoHipoteseHMA(principal),sim=similaridade(itemFamiliaTexto,texto),familiasPrincipal=familiasClinicas(principal?.nome||'');
            const compartilha=familiasPrincipal.some(id=>familiasItem.has(id));
            if(compartilha&&sim>=.2)return{score:Math.min(2.6,1.2+sim),perfil:principal,motivo:'hipótese da HMA compatível com o padrão e a família clínica'};
            if(compartilha)return{score:.45,perfil:null,motivo:'mesma família clínica; requer evidência específica para priorização'};
            if((!familiasPrincipal.length||!familiasItem.size)&&sim>=.24)return{score:Math.min(1.6,sim*3),perfil:principal,motivo:'evidências combinadas da HMA compatíveis com a hipótese'};
        }
        let melhor=0,familia=false,perfil=null;
        perfis.filter(h=>h!==principal).forEach(h=>{
            const texto=textoHipoteseHMA(h),sim=similaridade(itemFamiliaTexto,texto);
            const compartilha=familiasClinicas(h?.nome||'').some(id=>familiasItem.has(id));
            const valor=(sim+(compartilha ? .35 : 0))*.45;
            if(valor>melhor){melhor=valor;familia=compartilha;perfil=h;}
        });
        if(!perfil)return{score:0,perfil:null,motivo:''};
        if(familia)return{score:Math.min(2.6,2.1+Math.min(.5,melhor))*.35,perfil,motivo:'diferencial da HMA parcialmente compatível'};
        if(melhor>=.24)return{score:Math.min(1.6,melhor*3),perfil,motivo:'evidências combinadas da HMA compatíveis com a hipótese'};
        return{score:0,perfil:null,motivo:''};
    }
    function textoTeste(t){
        if(typeof t==='string') return t;
        return String(t?.nome||t?.teste||t?.titulo||t?.descricao||'').trim();
    }
    function descreverRegra(regra,item){
        if(typeof regra==='string') return regra;
        const r=regra||item?.regraConfirmacao||null;
        if(r&&typeof r==='object'){
            if(r.descricao) return String(r.descricao);
            if(r.tipo==='minimo'&&Number(r.minimo)>0) return `Interpretar em conjunto; referência interna: mínimo de ${Number(r.minimo)} achados concordantes.`;
            if(r.tipo==='combinada') return 'Interpretar a combinação de critérios prevista para este conjunto, sem usar teste isolado como diagnóstico.';
        }
        if(Number(item?.limiar)>0) return `Interpretar o conjunto; referência interna: ${Number(item.limiar)} achados concordantes.`;
        return '';
    }

    function contextoAtual(){
        try { return typeof coletarContextoClinico==='function' ? (coletarContextoClinico()||{}) : {}; }
        catch(_) { return {}; }
    }
    // Vocabulário do paciente (19/12/2026): o raciocínio lê a QP traduzida (regionalismos, CID, siglas); a tela mantém o texto digitado.
    /* Condição ou cirurgia negada ("Nega cirurgia cervical", "Nunca teve fratura", "Exame descartou LCA"): o nome da
       condição não pode valer como relato a favor. O plano é calculado também sem esse trecho, e nenhuma hipótese fica
       com prioridade maior do que teria sem a negativa. Só vale quando a condição vem logo depois da negação
       ("sem melhora após cirurgia" não é negativa da cirurgia). O texto digitado não muda. */
    const NEGACAO_CONDICAO=/(^|[^\p{L}])((?:nega(?:do|da|ndo|ou|m)?|nunca\s+(?:teve|tive|fez|fiz|sofreu|sofri|realizou)|n[ãa]o\s+(?:tem|tenho|teve|tive|fez|fiz|h[áa]|houve|possui|apresenta|realizou)|sem|descart(?:ou|aram)|exclu(?:iu|[íi]ram)|aus[êe]ncia\s+de)(?![\p{L}]))([^.;!?\n]*)/giu;
    const PREFIXO_CONDICAO=/^(?:(?:hist[óo]ri(?:co|a)|antecedentes?|diagn[óo]stico|suspeita|qualquer|nenhum|nenhuma|de|da|do|a|o|uma|um|pr[ée]vi[oa]|anterior|ter|tido|sofrido|realizado|feito)\s+)*/iu;
    const NOME_DE_CONDICAO=/^(?:fratura|cirurgia|operacao|protese|artroplastia|artrodese|discectomia|laminectomia|artroscopia|reconstrucao|reparo|tenorrafia|osteossintese|pos (?:operatorio|cirurgico|fratura)|ruptura|rotura|lesao d|tendin|bursite|capsulite|artrite|artrose|osteoartrite|osteonecrose|hernia|protrusao|estenose|sindrome|tunel|neuropatia|radiculopatia|mielopatia|neuralgia|fasci[ot]|espondil|epicondil|condropatia|condromalacia|menisc|gota|pe diabetico|doenca d|impacto (?:femoro|subacrom))/;
    let ignorarNegadas=false,nomesCatalogo=null,tamanhoCatalogo=-1;
    function nomeDoCatalogo(texto){
        // O banco cresce com a carga regional; a lista acompanha.
        const itens=Object.values(banco()||{}).flatMap(reg=>[...arr(reg?.clusters),...arr(reg?.diferenciais)]);
        if(itens.length!==tamanhoCatalogo){
            tamanhoCatalogo=itens.length;
            const perfis=(typeof window!=='undefined'&&window.KineSysPerfilCondicoes)||{};
            nomesCatalogo=uniq(itens.flatMap(i=>[String(i?.nome||'').replace(/ \(.*/,'').split(/ [—–] /)[0],...arr(i?.sinonimos),...arr(perfis[i?.id]?.termos)]).map(n).filter(x=>x.length>=6));
        }
        return nomesCatalogo.find(x=>texto===x||texto.startsWith(x+' '))||'';
    }
    function condicaoNegada(texto){const t=n(String(texto||'').trim().replace(PREFIXO_CONDICAO,''));return NOME_DE_CONDICAO.test(t)||!!nomeDoCatalogo(t);}
    function semCondicoesNegadas(texto){
        return String(texto||'').replace(/[^.;!?\n]*/g,oracao=>{
            // "Fratura foi descartada" (mas não "fratura não foi descartada").
            const depois=/^([^,]*?)\s(?:foi|foram|est[áa]|j[áa])?\s*(?:descartad|exclu[íi]d|afastad)[oa]s?(?![\p{L}])/iu.exec(oracao);
            if(depois&&!/n[ãa]o\s*$/iu.test(depois[1])&&condicaoNegada(depois[1]))return oracao.slice(depois[0].length);
            return oracao.replace(NEGACAO_CONDICAO,(tudo,antes,verbo,resto,pos)=>{
                if(/^(?:descart|exclu|nega)/i.test(verbo)&&/(?:^|[^\p{L}])n[ãa]o\s*$/iu.test(oracao.slice(0,pos)+antes))return tudo;
                const nomeCompleto=/ com /.test(nomeDoCatalogo(n(resto.trim().replace(PREFIXO_CONDICAO,''))));
                const corte=nomeCompleto?-1:resto.search(/\s(?:mas|por[ée]m|entretanto|ap[óo]s|depois|desde|antes|durante|quando|com|refere|relata|sente|apresenta|h[áa]|tem)(?![\p{L}])/iu);
                const alvo=corte<0?resto:resto.slice(0,corte),partes=alvo.split(',');
                if(!condicaoNegada(partes[0]))return tudo;
                let i=1;while(i<partes.length&&condicaoNegada(partes[i].replace(/^\s*(?:e|ou|nem)\s+/i,'')))i++;
                return antes+(partes.length>i?','+partes.slice(i).join(','):'')+(corte<0?'':resto.slice(corte));
            });
        }).trim();
    }
    function hmaAtual(){ const v=hmaDigitada(); return ignorarNegadas?semCondicoesNegadas(v):v; }
    function hmaDigitada(){ const bruto=document.getElementById('paciente_hma')?.value?.trim()||''; const v=window.KineSysVocabularioPaciente; return v&&bruto?v.traduzir(bruto).trim():bruto; }
    // O plano analisa o relato inteiro e o trecho de cada região, alternando; o memo do analisador guarda só a última
    // entrada. Cache curto aqui (mesma entrada → mesmo objeto, como o memo original) evita reanalisar a cada consulta.
    const cacheHistoria=new Map();
    function analisarHistoria(contexto,texto=hmaAtual()){
        if(typeof window.analisarHMAClinicaKineSys!=='function') return null;
        const ctx={origemIrradiacao:contexto?.origemIrradiacao||'',irradiacao:contexto?.irradiacao||''};
        const chave=String(texto||'')+'|'+ctx.origemIrradiacao+'|'+ctx.irradiacao+'|'+(window.KineSysEvidenceReasoning?.version||'legado');
        if(cacheHistoria.has(chave))return cacheHistoria.get(chave);
        let r=null;
        try { r=window.analisarHMAClinicaKineSys(texto,ctx)||null; } catch(_) { return null; }
        if(cacheHistoria.size>=24)cacheHistoria.delete(cacheHistoria.keys().next().value);
        cacheHistoria.set(chave,r);return r;
    }
    function banco(){
        try { return typeof BANCO_MAPEAMENTO_CLINICO!=='undefined' ? BANCO_MAPEAMENTO_CLINICO : {}; }
        catch(_) { return {}; }
    }
    function indiceRegioes(){
        try { return typeof BANCO_MAPEAMENTO_REGIOES!=='undefined' ? BANCO_MAPEAMENTO_REGIOES : banco(); }
        catch(_) { return banco(); }
    }
    function regioesSelecionadasAtual(){
        try {
            return Array.from(document.querySelectorAll('#grupo_regioes_mapeamento input:checked'))
                .map(i=>i.dataset.regiao).filter(id=>id&&banco()[id]);
        } catch(_) { return []; }
    }

    const ALIASES_REGIAO={
        cervical:['cervical','pescoco','nuca'],
        ombro:['ombro','manguito','escapula','escapular','romboides','serrato anterior'],
        cotovelo:['cotovelo','epicondilo'],
        punho_mao:['punho','mao','carpo','dedo'],
        toracica:['toracica','torax','interescapular'],
        coluna_toracica:['toracica','torax','interescapular'],
        lombar:['lombar','lombalgia','ciatica','sacroiliaca'],
        quadril:['quadril','coxa','virilha','glute','gluteo','glutea','nadega'],
        joelho:['joelho','patela','menisco'],
        tornozelo_pe:['tornozelo','pe','calcaneo','calcanhar','aquiles','metatarso','antepe','mediope','plantar'],
        tornozelo:['tornozelo','pe','calcaneo','calcanhar','aquiles','metatarso','antepe','mediope','plantar'],
        cefaleia:['cefaleia','dor de cabeca','enxaqueca','migranea','migranoso']
    };

    function incluiExpressao(texto,expressao){
        const t=' '+n(texto)+' ',x=n(expressao);return !!x&&t.includes(' '+x+' ');
    }

    function origemDoTrajeto(hmaResultado,contexto={}){
        if(arr(hmaResultado?.topologiaAnatomica?.conflitosLateralidade).length||arr(hmaResultado?.conflitosLateralidade).length)return '';
        const sinais=new Set(arr(hmaResultado?.sinais));
        const origem=n(contexto.origemIrradiacao||'');
        if(/\b(cervical|pescoco|nuca)\b/.test(origem)&&n(contexto.irradiacao))return 'cervical';
        if(/\b(lombar|lombossacra)\b/.test(origem)&&n(contexto.irradiacao))return 'lombar';
        if(sinais.has('cervical')&&(sinais.has('irradiacaoBraco')||sinais.has('trajetoAlemCotovelo')))return 'cervical';
        if(sinais.has('lombar')&&(sinais.has('irradiacaoPerna')||sinais.has('trajetoAlemJoelhoLombar')))return 'lombar';
        return '';
    }
    function queixaLocalIndependente(texto,aliases){
        // O destino de uma irradiação não é, sozinho, uma segunda queixa local.
        return String(texto||'').split(/[.;!?\n]|\b(?:além disso|também|mas)\b/i).some(frase=>{
            const t=n(frase);
            if(/\b(?:irrad|irradi|desce|irradiacao|trajeto)/.test(t))return false;
            return aliases.some(a=>evidenciasDaHistoria(frase,[a]).positivas.length)&&
                /\b(?:dor|dolor|fraqueza|travamento|edema|inchaco|entorse|trauma|queimacao)\b/.test(t);
        });
    }
    function scoreRegiao(id,reg,hmaResultado,textoHistoria,contexto={}){
        let score=0; const motivos=[];
        const local=n(hmaResultado?.local||'');
        const aliases=ALIASES_REGIAO[id]||[n(reg?.nome||id),n(id)];
        const sinais=new Set(arr(hmaResultado?.sinais)),negacoes=new Set(arr(hmaResultado?.negacoesDetectadas).map(x=>x?.conceito));
        const origem=origemDoTrajeto(hmaResultado,contexto);
        const origemLombar=origem==='lombar',origemCervical=origem==='cervical';
        const destinoConectado=(origemLombar&&['quadril','joelho','tornozelo_pe','tornozelo'].includes(id))||(origemCervical&&['ombro','cotovelo','punho_mao'].includes(id));
        if(destinoConectado&&!queixaLocalIndependente(textoHistoria,aliases))return {id,nome:reg?.nome||id,score:0,motivos:['destino de irradiação, sem queixa local independente']};
        if(id==='ombro'&&evidenciasDaHistoria(textoHistoria,['escapular dorsal','nervo dorsal escapula','romboides','toracico longo','serrato anterior','escapula crepitante','parsonage turner','nervo acessorio']).positivas.length){score+=2;motivos.push('localização escapular ou nervo regional explicitado');}
        if(id==='quadril'&&evidenciasDaHistoria(textoHistoria,['glutea','gluteo','nadega','piriforme']).positivas.length){score+=2;motivos.push('localização glútea explicitada');}
        if(origem===id){score+=8;motivos.push('origem do trajeto irradiado');}
        const outraRegiaoNoMesmoTrajeto=(origemLombar&&id!=='lombar')||(origemCervical&&id!=='cervical');
        const trajetoNegado=negacoes.has('irradiacaoPerna')||negacoes.has('irradiacaoBraco');
        aliases.forEach(a=>{ if(a&&incluiExpressao(local,a)){score+=4;motivos.push('localização extraída da HMA');} });
        if(sinais.has(id)||(id==='coluna_toracica'&&sinais.has('toracica'))||(id==='lombar'&&(sinais.has('sacroiliaca')||sinais.has('sacroiliacaDominante')))){score+=4;motivos.push('região sustentada pelo funil anatômico');}
        const cefaleiaSemOrigemCervical=id==='cervical'&&/\b(?:dor de cabeca|cefaleia|enxaqueca|migran)/.test(n(textoHistoria))&&!/\b(?:cervical|pescoco|nuca)/.test(n(textoHistoria));
        if(!destinoConectado&&!outraRegiaoNoMesmoTrajeto&&!trajetoNegado&&!cefaleiaSemOrigemCervical)arr(reg?.palavrasChave).forEach(p=>{ if(p&&incluiExpressao(textoHistoria,p)){score+=0.55;} });
        const nomes=[hmaResultado?.suspeitaPrincipal?.nome||'',...arr(hmaResultado?.diferenciais).map(x=>x?.nome||'')].join(' ');
        aliases.forEach(a=>{ if(a&&incluiExpressao(nomes,a)){score+=1.6;motivos.push('hipótese da HMA compatível com a região');} });
        return {id,nome:reg?.nome||id,score,motivos:uniq(motivos)};
    }

    function inferirRegioes(hmaResultado,contexto,hma=hmaAtual(),relato=window.KineSysSemanticGraph?.analisar(hma)){
        const B=indiceRegioes(); const selecionadas=regioesSelecionadasAtual();
        const controles=Array.from(document.querySelectorAll('#grupo_regioes_mapeamento input[data-regiao]'));
        // Depois que a seleção aparece na interface, ela é a fonte de verdade.
        // Não repor pelo texto da HMA uma região que o profissional retirou.
        if(controles.length&&controles.some(i=>i.dataset.tocadoManualmente==='true')){
            return selecionadas.filter(id=>B[id]).map(id=>({id,nome:B[id].nome||id,origem:'selecionada',score:99,motivos:['selecionada pelo fisioterapeuta']}));
        }
        const out=[]; const seen=new Set();
        selecionadas.filter(id=>{const campo=document.getElementById('chk_regiao_'+id);return campo?.dataset.tocadoManualmente==='true'||campo?.dataset.sugeridaPelaHMA!=='true';}).forEach(id=>{if(B[id]&&!seen.has(id)){seen.add(id);out.push({id,nome:B[id].nome||id,origem:'selecionada',score:99,motivos:['selecionada pelo fisioterapeuta']});}});
        const texto=[hma,contexto?.origemIrradiacao||'',contexto?.irradiacao||''].join(' ');
        const mencoes=arr(relato?.fatos).map(f=>f.origens[0].trecho)
            .filter(t=>window.KineSysSemanticGraph.entidades(t).some(e=>e.regiaoId));
        if(!arr(relato?.problemas).length&&mencoes.length&&mencoes.every(t=>/\?\s*$/.test(t)))return out;
        if(relato?.fatos.length&&!relato.problemas.length&&relato.fatos.every(f=>{
            const trecho=f.origens[0].trecho;
            const escopo=window.KineSysSemanticGraph.escopo(trecho,trecho.length,trecho.length);
            return escopo.sujeito!=='paciente'||escopo.estado!=='relatado';
        }))return out;
        // Rodadas 20/12/2026: parestesia distal no trajeto de uma irradiação lombar/cervical é sintoma
        // da irradiação, não uma queixa local nova (evita "pé diabético" em radiculopatia).
        const DISTAIS={lombar:['tornozelo_pe','perna'],cervical:['punho_mao','cotovelo']};
        const propsDe=p=>arr(p?.proposicaoIds).map(id=>arr(relato?.proposicoes).find(x=>x.id===id)).filter(Boolean);
        const irradiadas=arr(relato?.problemas).filter(p=>DISTAIS[p.regiaoId]&&propsDe(p).some(q=>q.papel==='origem_trajeto')).flatMap(p=>DISTAIS[p.regiaoId]);
        const problemasLocais=arr(relato?.problemas).filter(p=>!(irradiadas.includes(p.regiaoId)&&propsDe(p).length&&propsDe(p).every(q=>q.conceito==='parestesia')));
        const explicitas=uniq([...problemasLocais.map(p=>p.regiaoId),...arr(hmaResultado?.raciocinio?.hipoteses).filter(h=>h.estado==='compativel_com_relato').map(h=>h.regiaoId)]);
        // Queixas independentes explícitas não disputam somente duas vagas.
        // Um destino de irradiação, uma negativa ou antecedente familiar não
        // cria uma nova condição local por conta própria.
        if(explicitas.length){
            explicitas.forEach(id=>{if(B[id]&&!seen.has(id)){seen.add(id);out.push({id,nome:B[id].nome||id,origem:'problema_documentado',score:5,motivos:['queixa ou diagnóstico relatado com vínculo anatômico explícito']});}});
            return out;
        }
        // Armadilha (19/12/2026): diagnóstico ou cirurgia sem sintoma escrito ("Epicondilite lateral", "PO de artroplastia de quadril",
        // "Reparo do manguito") também define a região. Ignora frases negadas, de terceiros e antecedentes.
        if(!arr(relato?.problemas).length){
            const DIAG=/\b(?:tendinopatia|tendinite|tendinose|tenossinovite|epicondil\w*|bursite|lesao|ruptura|rotura|artrose|osteoartrite|fascite|fasciopatia|capsulite|hernia|protrusao|abaulamento|condromalacia|entorse|fratura|luxacao|sindrome|pos[- ]?operatorio|artroplastia|protese|reconstrucao|reparo|osteotomia|artroscopia|cirurgia|operou|operado|operada)\b/;
            const ANTIGO=/\b(?:ha (?:\d+|muitos|varios|dez|vinte) anos|na infancia|na adolescencia|antigamente|nega)\b/;
            const porDiag=uniq(String(hma||'').split(/[.;!?\n]+/).filter(fr=>{const t=n(fr);return DIAG.test(t)&&!ANTIGO.test(t)&&!/\b(?:sem|nega)\s+(?:\w+\s+){0,2}(?:lesao|fratura|cirurgia)/.test(t);})
                .flatMap(fr=>window.KineSysSemanticGraph.entidades(fr).map(e=>e.regiaoId).filter(Boolean)));
            if(porDiag.length){porDiag.forEach(id=>{if(B[id]&&!seen.has(id)){seen.add(id);out.push({id,nome:B[id].nome||id,origem:'diagnostico_relatado',score:4,motivos:['diagnóstico ou cirurgia relatada com vínculo anatômico']});}});if(out.length)return out.slice(0,MAX_REGIOES_FALLBACK);}
        }
        if(arr(relato?.proposicoes).some(p=>p.regiaoId))return out;
        Object.entries(B).map(([id,reg])=>scoreRegiao(id,reg,hmaResultado,texto,contexto)).sort((a,b)=>b.score-a.score)
            // Um sintoma genérico (por exemplo, "formigamento") não pode criar
            // sozinho uma segunda região sem apoio anatômico ou da hipótese da HMA.
            .filter(x=>x.score>=1.6).forEach(x=>{if(out.length<MAX_REGIOES_FALLBACK&&!seen.has(x.id)){seen.add(x.id);out.push({...x,origem:'hma'});}});
        return out.slice(0,MAX_REGIOES_FALLBACK);
    }

    function listaNormalizada(v){ return arr(v).map(n).filter(Boolean); }
    function contemAlgum(texto,lista){ const t=n(texto); return listaNormalizada(lista).filter(x=>x&&t.includes(x)); }
    function nomeHipotesesHMA(hmaResultado){
        // Conservar diferenciais no Radar, mas não contar incompatibilidade ou
        // dado ainda não esclarecido como apoio positivo à seleção automática.
        return [hmaResultado?.suspeitaPrincipal,...arr(hmaResultado?.diferenciais)]
            .filter(h=>h&&(!h.estadoInvestigacao||h.estadoInvestigacao==='compativel_com_relato'));
    }
    function hipotesesCompativeisComItem(item,hmaResultado){
        const contextual=window.KineSysEvidenceProfiles?.perfis.some(p=>p.id===item?.id);
        // Títulos comuns ("dor", "investigar") não tornam duas condições
        // documentadas diferentes evidência positiva uma da outra.
        return nomeHipotesesHMA(hmaResultado).filter(h=>!contextual||!h.evidenciasCompartilhadas||h.evidenciasCompartilhadas.id===item.id);
    }

    /* ---------- Perfil do paciente: cadastro + QP (19/12/2026) ----------
       O que está no cadastro (idade, sexo, profissão, esporte, comorbidades, cirurgias)
       entra no raciocínio sem precisar ser repetido na QP. Ver database/perfil_paciente_condicoes. */
    const TERMOS_TRAUMA=['trauma','torceu','queda','caiu','entorse','pancada','batida','acidente','pisou em falso','luxou','impacto','chute','contusao','bolada','estalo','colisao','levou um tombo','tombo','bateu','bati','painel'];
    const NUMEROS_EXTENSO={um:1,uma:1,dois:2,duas:2,tres:3,quatro:4,cinco:5,seis:6,sete:7,oito:8,nove:9,dez:10,doze:12,quinze:15,vinte:20,trinta:30,alguns:3,algumas:3,poucos:2,poucas:2};
    function duracaoDiasHMA(t){
        if(/\b(?:hoje|desde ontem|ontem|anteontem)\b/.test(t))return 1;
        const m=t.match(/\b(?:ha|faz|desde ha|por|durante|ja tem)\s+(?:mais de\s+|uns\s+|umas\s+|cerca de\s+|quase\s+)?(\d+|[a-z]+)\s+(dia|dias|semana|semanas|mes|meses|ano|anos)\b/);
        if(!m)return null;
        const q=/^\d+$/.test(m[1])?Number(m[1]):NUMEROS_EXTENSO[m[1]];
        if(!q)return null;
        return q*({dia:1,dias:1,semana:7,semanas:7,mes:30,meses:30,ano:365,anos:365})[m[2]];
    }
    function idadeDoTextoHMA(t){
        const re=/(?:\b([a-z]+)\s+)?\b(\d{1,3})\s+anos\b/g;let m;
        while((m=re.exec(t))){if(['ha','faz','por','durante','uns','cerca','ultimos','desde','mais','quase'].includes(m[1]))continue;const v=Number(m[2]);if(v>=5&&v<=105)return v;}
        return null;
    }
    function perfilDoCaso(contexto,historia){
        const texto=n(historia),historiaCompleta=n(contexto?.hma||hmaAtual()||historia);
        const trauma=evidenciasDaHistoria(String(historia||'').replace(/torc\w*\s+(?:(?:o|a|os|as)\s+)?(?:panos?|roupas?|toalhas?)/gi,''),TERMOS_TRAUMA);
        const mec=n(contexto?.mecanismo||'');
        const negaTrauma=/\b(?:sem (?:trauma|causa aparente|motivo aparente|queda|historia de trauma|evento traumatico)|nega trauma|negou trauma|insidios\w*|do nada|aos poucos|gradual\w*|progressivamente|sem fator desencadeante)\b/.test(texto)||/insidios|repetitiv|sobrecarga/.test(mec);
        const afirmaTrauma=!negaTrauma&&(trauma.positivas.length>0||/trauma|queda|entorse|acidente/.test(mec));
        const idadeCadastro=Number(contexto?.idade);
        const idade=Number.isFinite(idadeCadastro)&&idadeCadastro>0?idadeCadastro:idadeDoTextoHMA(historiaCompleta);
        const sx=n(contexto?.sexo||'');
        const sexo=/^f/.test(sx)?'f':/^m/.test(sx)?'m':(/\b(?:gestante|gravida|puerpera|pos parto|paciente do sexo feminino)\b/.test(historiaCompleta)?'f':'');
        const dias=duracaoDiasHMA(texto)??duracaoDiasHMA(historiaCompleta);
        const curso=dias==null?'':dias<42?'agudo':dias>=90?'cronico':'subagudo';
        const comorb=contexto?.comorbidades&&typeof contexto.comorbidades==='object'&&!Array.isArray(contexto.comorbidades)?contexto.comorbidades:{};
        const comorbidades=new Set(Object.keys(comorb).filter(k=>comorb[k]===true));
        ['diabetico','tabagista','hipertenso'].forEach(k=>{if(contexto?.[k])comorbidades.add(k);});
        if(/\bdiabet/.test(historiaCompleta))comorbidades.add('diabetico');
        if(/\b(?:tabagista|fumante|fuma)\b/.test(historiaCompleta))comorbidades.add('tabagista');
        const cirurgiaTexto=n([contexto?.textoCirurgias||'',...arr(contexto?.cirurgias).map(x=>typeof x==='string'?x:(x?.texto||x?.chave||''))].join(' '));
        const cirurgiaHMA=evidenciasDaHistoria(historia,['cirurgia','operou','operado','operada','pos operatorio','artroscopia','reconstrucao','protese','artroplastia','osteossintese','tenorrafia','artrodese']).positivas.length>0;
        return {idade,sexo,dias,curso,afirmaTrauma,negaTrauma,comorbidades:[...comorbidades],temCirurgia:!!cirurgiaTexto||cirurgiaHMA,
            ocupacao:n((contexto?.ocupacao||'')+' '+historiaCompleta),esporte:n((contexto?.esporte||'')+' '+historiaCompleta),
            idadeDoCadastro:Number.isFinite(idadeCadastro)&&idadeCadastro>0,ocupacaoCadastro:n(contexto?.ocupacao||''),esporteCadastro:n(contexto?.esporte||'')};
    }
    const CACHE_PERFIL_CASO=new WeakMap();
    function perfilDoCasoMemo(contexto,historia){
        if(!contexto||typeof contexto!=='object')return perfilDoCaso(contexto,historia);
        const c=CACHE_PERFIL_CASO.get(contexto);
        if(c&&c.historia===historia&&c.hma===hmaAtual())return c.perfil;
        const perfil=perfilDoCaso(contexto,historia);CACHE_PERFIL_CASO.set(contexto,{historia,hma:hmaAtual(),perfil});return perfil;
    }
    function contemPalavra(texto,lista){return arr(lista).map(n).find(x=>x&&new RegExp('(?:^| )'+x.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'(?: |$)').test(texto))||'';}
    function scorePerfilPaciente(item,historia,perfil,scoreBase=0,apontadaNaEntrevista=false){
        const pc=(typeof window!=='undefined'&&window.KineSysPerfilCondicoes||{})[item?.id];
        if(!pc)return {score:0,contrib:[]};
        // Regra: o cadastro (idade, sexo, profissão, esporte, comorbidade) REFORÇA ou ENFRAQUECE uma hipótese
        // que já tem base na história; sozinho não cria hipótese. Penalidades valem sempre.
        let maisHistoria=0,maisContexto=0,menos=0;const contrib=[],contribContexto=[];
        const termos=evidenciasDaHistoria(historia,pc.termos);
        // Armadilha (19/12/2026): achado de imagem (protrusão, hérnia, abaulamento) sem sintoma radicular não sustenta radiculopatia.
        const soImagem=/^radiculopatia/.test(item?.id||'')&&termos.positivas.length&&termos.positivas.every(x=>/protrusao|extrusao|hernia|abaulamento|discopatia/.test(n(x)))
            &&!/\b(?:irradia\w*|desce|abaixo do joelho|ate o pe|ate a mao|ate os dedos|formig\w*|dormen\w*|parestesia|choque|ciatic\w*|ciatalgia|perna|braco)\b/.test(n(historia).replace(/\bsem (?:\w+ ){0,2}(?:irradia\w*|formig\w*|dormen\w*|parestesia)/g,' '));
        // Armadilha (19/12/2026): articulação já substituída por prótese não recebe hipótese de artrose dessa articulação.
        const ARTRO={osteoartrite_joelho:'joelho',osteoartrite_quadril:'quadril',osteoartrite_glenoumeral:'ombro'}[item?.id];
        if(ARTRO&&new RegExp('\\b(?:artroplastia|protese)\\b[^.;]{0,40}\\b'+ARTRO+'\\b|\\bat'+({joelho:'j',quadril:'q',ombro:'o'}[ARTRO])+'\\b').test(n(hmaAtual()||historia))){menos+=3;contrib.push('menos compatível: articulação com prótese (pós-artroplastia)');}
        if(soImagem){menos+=0.8;contrib.push('menos compatível: achado de imagem sem sintoma radicular (imagem isolada não define radiculopatia)');}
        else if(termos.positivas.length){maisHistoria+=1.6;contrib.push(`condição citada na história (${termos.positivas[0]})`);}
        else if(termos.negadas.length){menos+=2;contrib.push('menos compatível: condição negada na história');}
        let somaHistoria=0;
        arr(pc.historia).forEach(([lista,peso])=>{const e=evidenciasDaHistoria(historia,lista);if(e.positivas.length){somaHistoria+=peso;contrib.push(`história: ${e.positivas[0]}`);}});
        maisHistoria+=Math.min(1.4,somaHistoria);
        const temBase=maisHistoria>0||scoreBase>=.5;
        if(perfil.idade&&Array.isArray(pc.idade)){
            const [min,max]=pc.idade;
            if(perfil.idade>=min&&perfil.idade<=max){if(!item?.idadeFaixaBonus)maisContexto+=.5;contribContexto.push(`faixa etária típica (${perfil.idade} anos${perfil.idadeDoCadastro?', cadastro':''})`);}
            else if(perfil.idade<min-10||perfil.idade>max+10){menos+=.6;contrib.push(`menos compatível: idade fora da faixa típica (${perfil.idade} anos)`);}
            else if(perfil.idade<min-5||perfil.idade>max+5){menos+=.3;contrib.push(`menos compatível: idade abaixo/acima da faixa típica (${perfil.idade} anos)`);}
        }
        if(perfil.sexo&&pc.sexo&&perfil.sexo===pc.sexo){maisContexto+=.2;contribContexto.push('sexo com maior prevalência');}
        if(pc.trauma==='exige'){
            if(perfil.negaTrauma){menos+=2;contrib.push('menos compatível: condição traumática, mas a história nega trauma');}
            else if(perfil.afirmaTrauma)maisContexto+=.4;
            else if(perfil.curso==='cronico'){menos+=1;contrib.push('menos compatível: queixa crônica sem trauma relatado');}
            else{menos+=.5;contrib.push('menos compatível: nenhum trauma relatado');}
        } else if(pc.trauma==='sem'){
            if(perfil.negaTrauma){maisContexto+=.4;contribContexto.push('início insidioso / sem trauma');}
            else if(perfil.afirmaTrauma){menos+=.4;contrib.push('menos compatível: condição em geral não traumática');}
        }
        if(pc.curso&&perfil.curso&&perfil.curso!=='subagudo'){
            if(pc.curso===perfil.curso){maisContexto+=.4;contribContexto.push(perfil.curso==='cronico'?'queixa crônica compatível':'queixa aguda compatível');}
            else{menos+=.4;contrib.push(`menos compatível: queixa ${perfil.curso==='cronico'?'crônica':'aguda'}`);}
        }
        const oc=contemPalavra(perfil.ocupacao,pc.ocupacoes),es=contemPalavra(perfil.esporte,pc.esportes);
        if(oc){maisContexto+=.4;contribContexto.push(`exposição ocupacional (${oc}${perfil.ocupacaoCadastro.includes(n(oc))?', cadastro':''})`);}
        if(es){maisContexto+=.4;contribContexto.push(`exposição esportiva (${es}${perfil.esporteCadastro.includes(n(es))?', cadastro':''})`);}
        const com=arr(pc.comorbidades).find(c=>arr(perfil.comorbidades).includes(c));
        if(com){maisContexto+=Number(pc.pesoComorbidade)||.4;contribContexto.push(`comorbidade relacionada (${com})`);}
        // Cirurgia respondida na entrevista vale como registro: a hipótese segue para o exame, sem somar de novo na teia.
        const soEntrevista=!!pc.posOp&&!perfil.temCirurgia&&!termos.positivas.length&&apontadaNaEntrevista;
        if(pc.posOp&&!perfil.temCirurgia&&!termos.positivas.length&&!apontadaNaEntrevista){menos+=2.5;contrib.push('menos compatível: hipótese pós-operatória sem cirurgia registrada');}
        if(item?.id==='meniscal_traumatica'){
            if(perfil.afirmaTrauma)contrib.push('padrão traumático (mecanismo de trauma relatado)');
            else if(perfil.idade>=40)contrib.push('padrão degenerativo provável (≥40 anos, sem trauma relatado)');
        }
        const mais=maisHistoria+(temBase?maisContexto:0);
        return {score:Math.round((Math.min(2.4,mais)-menos)*100)/100,soEntrevista,contrib:temBase?[...contrib,...contribContexto]:contrib};
    }

    function scoreHistoriaItem(item,grupo,idRegiao,contexto,hmaResultado){
        const contrib=[]; let score=0;
        const historiaRegional=contexto?.hmaRegional??hmaAtual();
        const textoHMA=n(historiaRegional);
        const pesos={palavraChave:.65,mecanismo:1.25,fatorPiora:.45,comorbidade:.45,medicamento:.45,idade:.35,cirurgia:1.5,...(item?.pesos||{})};
        const evidencia=evidenciasDaHistoria(historiaRegional,item?.palavrasChaveHMA);
        const sinonimos=evidenciasDaHistoria(historiaRegional,item?.sinonimos);
        if(sinonimos.positivas.length){score+=3.2;contrib.push('termo clínico reconhecido na história; hipótese a verificar pelo exame');}
        if(sinonimos.negadas.length&&!sinonimos.positivas.length){score-=3.2;contrib.push('menos compatível: hipótese explicitamente negada na história');}
        const kw=evidencia.positivas.slice(0,3);
        if(kw.length){const p=Math.min(2.4,kw.length*Math.min(Number(pesos.palavraChave)||.65,1.2));score+=p;contrib.push(`HMA: ${kw.slice(0,2).join(' / ')}`);}
        if(evidencia.negadas.length){score-=Math.min(2.4,evidencia.negadas.length*.8);contrib.push(`menos compatível: achado negado na HMA (${evidencia.negadas.slice(0,2).join(' / ')})`);}

        const familiasItem=new Set(familiasClinicas([item?.nome||'',...arr(item?.palavrasChaveHMA)].join(' ')));
        const negacoesHMA=new Set(arr(hmaResultado?.negacoesDetectadas).map(x=>x?.conceito));
        const sinaisHMA=new Set(arr(hmaResultado?.sinais));
        const negaTrajeto=negacoesHMA.has('irradiacaoPerna')||negacoesHMA.has('irradiacaoBraco');
        const sustentaNeural=sinaisHMA.has('neurologico')||sinaisHMA.has('irradiacaoPerna')||sinaisHMA.has('irradiacaoBraco')||sinaisHMA.has('trajetoAlemJoelhoLombar')||sinaisHMA.has('trajetoAlemCotovelo');
        if(familiasItem.has('neural')&&negaTrajeto&&!sustentaNeural){score-=3.5;contrib.push('trajeto neural explicitamente negado; hipótese menos compatível');}
        if(idRegiao==='coluna_toracica'&&familiasItem.has('neural')&&sinaisHMA.has('toracica')&&sinaisHMA.has('neurologico')){
            score+=2.2;
            contrib.push('padrão torácico em faixa com componente sensitivo/neuropático');
        }
        const rotuloSemConfirmacaoRadicular=/sem confirmacao radicular/.test(n(item?.nome||''));
        const principalRadicular=/radicul|ciat/.test(n(hmaResultado?.suspeitaPrincipal?.nome||''));
        if(rotuloSemConfirmacaoRadicular&&principalRadicular&&sustentaNeural){
            score-=1.6;
            contrib.push('achados neurais sustentam investigação radicular antes do padrão irradiado sem confirmação');
        }

        const mecanismo=n(contexto?.mecanismo||'');
        if(mecanismo&&listaNormalizada(item?.mecanismoPreferido).some(x=>x===mecanismo||mecanismo.includes(x))){score+=Math.min(1.5,Number(pesos.mecanismo)||1.25);contrib.push('mecanismo compatível');}
        if(mecanismo&&listaNormalizada(item?.contraMecanismo).some(x=>x===mecanismo||mecanismo.includes(x))){score-=1.2;contrib.push('mecanismo menos compatível');}

        const fatores=arr(contexto?.fatoresPiora).map(n);
        const fatoresItem=listaNormalizada(item?.fatoresPioraRisco);
        const hitFatores=fatores.filter(f=>fatoresItem.some(x=>x===f||f.includes(x))).length;
        if(hitFatores){score+=Math.min(.9,hitFatores*Math.min(Number(pesos.fatorPiora)||.45,.45));contrib.push('comportamento dos sintomas compatível');}

        const comorbTexto=n([...(arr(contexto?.comorbidades)),contexto?.textoComorbidades||''].join(' '));
        const hitComorb=contemAlgum(comorbTexto,item?.comorbidadesRisco);
        if(hitComorb.length){score+=Math.min(.9,hitComorb.length*Math.min(Number(pesos.comorbidade)||.45,.45));contrib.push('antecedente modificador compatível');}

        const medTexto=n(contexto?.textoMedicamentos||arr(contexto?.medicamentos).join(' '));
        const hitMed=contemAlgum(medTexto,item?.medicamentosRisco);
        if(hitMed.length){score+=Math.min(.9,hitMed.length*Math.min(Number(pesos.medicamento)||.45,.45));contrib.push('medicação modifica a investigação');}

        const idade=Number(contexto?.idade);
        const faixa=item?.idadeFaixaBonus;
        if(Number.isFinite(idade)&&faixa&&idade>=Number(faixa.min??-Infinity)&&idade<=Number(faixa.max??Infinity)){
            score+=Math.min(.7,Number(faixa.bonus)||Number(pesos.idade)||.35);contrib.push('faixa etária compatível');
        }
        const exclusiva=item?.idadeFaixaExclusiva;
        if(Number.isFinite(idade)&&idade>0&&exclusiva){
            if(idade>=exclusiva.min&&idade<=exclusiva.max){score+=1.2;contrib.push('faixa etária típica (fase de crescimento)');}
            else{score-=4;contrib.push('fora da faixa etária típica');}
        }


        const cirurgiaTexto=n([contexto?.textoCirurgias||'',...arr(contexto?.cirurgias).map(x=>typeof x==='string'?x:(x?.texto||x?.nome||''))].join(' '));
        const cirurgiaRelacionada=cirurgiaTexto&&(
            n(item?.nome||'').includes('pos operatorio')||n(item?.nome||'').includes('pos cirurgico')||
            contemAlgum(cirurgiaTexto,item?.palavrasChaveHMA).length>0||contemAlgum(cirurgiaTexto,item?.cirurgiasRisco).length>0
        );
        if(cirurgiaRelacionada){score+=Math.min(2,Number(pesos.cirurgia)||1.5);contrib.push('cirurgia prévia relacionada à região/hipótese');}

        const hmas=hipotesesCompativeisComItem(item,hmaResultado);
        let melhor=null,sim=0;
        hmas.forEach(h=>{const pesoPapel=h===hmaResultado?.suspeitaPrincipal?1:.45,s=similaridade(item?.nome||'',h?.nome||'')*pesoPapel;if(s>sim){sim=s;melhor=h;}});
        if(sim>=.5){score+=2.4;contrib.push('corresponde à hipótese extraída da HMA');}
        else if(sim>=.28){score+=1.25;contrib.push('relaciona-se a diferencial da HMA');}

        const funil=contribuicaoSemanticaFunil(item,hmaResultado);
        if(funil.score){score+=funil.score;contrib.push(funil.motivo);if(!melhor)melhor=funil.perfil;}

        const check=scoreRespostasCheck(item?.id,idRegiao,historiaRegional);
        if(check.score||check.contrib.length){score+=check.score;contrib.push(...check.contrib);}
        const perfilPaciente=scorePerfilPaciente(item,historiaRegional,perfilDoCasoMemo(contexto,historiaRegional),score,check.score>0);
        if(perfilPaciente.score||perfilPaciente.contrib.length){score+=perfilPaciente.score;contrib.push(...perfilPaciente.contrib);}

        return {score:Math.round(score*100)/100,contrib:uniq(contrib),hmaMatch:melhor,similaridade:sim,grupo,idRegiao,soEntrevista:!!perfilPaciente.soEntrevista};
    }

    function modificadoresContextuais(contexto){
        const itens=[];
        const med=n(contexto?.textoMedicamentos||arr(contexto?.medicamentos).join(' '));
        const add=(tipo,titulo,descricao)=>itens.push({tipo,titulo,descricao});
        if(/anticoag|warfar|rivarox|apixab|dabigat|heparin/.test(med)) add('medicacao','Anticoagulação/antitrombótico','Considere risco de sangramento e procedimentos invasivos na interpretação e na conduta.');
        if(/cortico|predni|dexamet|betamet/.test(med)||contexto?.corticoideSistemico||contexto?.infiltracaoCorticoideRecente) add('medicacao','Corticosteroide','Considere exposição sistêmica/infiltração recente como modificador de risco e de tecido.');
        if(/quinolon|ciproflox|levoflox/.test(med)) add('medicacao','Fluoroquinolona','Registrar como modificador relevante quando houver hipótese tendínea.');
        if(/estatina|sinvast|atorvast|rosuvast/.test(med)) add('medicacao','Estatina','Considere sintomas musculares/miopatia no diferencial quando o quadro for compatível.');
        if(contexto?.antiInflamatorioRecente) add('medicacao','Anti-inflamatório recente','Pode modificar a expressão atual de dor/inflamação; interpretar provocação em contexto.');
        if(contexto?.diabetico) add('antecedente','Diabetes','Considere neuropatia, cicatrização e tolerância tecidual quando pertinentes.');
        if(contexto?.tabagista) add('antecedente','Tabagismo','Registrar como modificador de recuperação/cicatrização quando pertinente.');
        const cir=arr(contexto?.cirurgias);
        if(cir.length||contexto?.textoCirurgias) add('cirurgia','Cirurgia prévia','Confirmar procedimento, data, lado, restrições e evolução pós-operatória antes de testes provocativos/carga.');
        return itens;
    }

    function candidatosRegiao(regiaoInfo,contexto,hmaResultado,incluirTodos=false,raciocinio=hmaResultado?.raciocinio){
        const reg=banco()[regiaoInfo.id]; if(!reg)return[];
        const todos=[...arr(reg.clusters).map(item=>({grupo:'cluster',item})),...arr(reg.diferenciais).map(item=>({grupo:'diferencial',item}))];
        return todos.map(({grupo,item})=>{
            const s=scoreHistoriaItem(item,grupo,regiaoInfo.id,contexto,hmaResultado);
            const match=s.hmaMatch||null;
            const evidenciasCompartilhadas=arr(raciocinio?.hipoteses).find(h=>h.id===item.id&&h.regiaoId===regiaoInfo.id);
            return {
                id:item.id,
                regiaoId:regiaoInfo.id,
                regiaoNome:reg.nome||regiaoInfo.id,
                grupo,
                nome:item.nome||item.id,
                prioridadeOrdenacao:s.score,
                evidenciasCompartilhadas,
                origemEntrevista:s.soEntrevista,
                aFavor:uniq([...(arr(match?.aFavor)),...s.contrib.filter(x=>!/menos compatível/.test(x))]),
                contra:uniq([...(arr(match?.contra)),...s.contrib.filter(x=>/menos compatível/.test(x))]),
                aConfirmar:uniq([...(arr(match?.aConfirmar)),...arr(item.testes).map(textoTeste).filter(Boolean).slice(0,4)]),
                testes:arr(item.testes).map(textoTeste).filter(Boolean),
                regraConfirmacao:descreverRegra(item.regraConfirmacao,item),
                interpretacao:String(item.interpretacao||''),
                evidencia:String(item.evidencia||''),
                origemHMA:!!match,
                item
            };
        }).sort((a,b)=>(a.evidenciasCompartilhadas?.prioridade||0)-(b.evidenciasCompartilhadas?.prioridade||0)||b.prioridadeOrdenacao-a.prioridadeOrdenacao)
          // Uma pergunta/exame pode esclarecer uma hipótese ainda pendente,
          // sem atribuir a ela bônus positivo por correspondência nominal.
          .filter(x=>incluirTodos||x.prioridadeOrdenacao>=1.2||['compativel_com_relato','localizacao_pendente','lateralidade_pendente','cronologia_pendente'].includes(x.evidenciasCompartilhadas?.estado))
          .slice(0,incluirTodos?Number.MAX_SAFE_INTEGER:MAX_HIPOTESES_POR_REGIAO);
    }

    function chaveHipotese(h){return [h.regiaoId,h.grupo,h.id].join('|');}
    function listarHipotesesDisponiveis(){
        const presentes=new Set(arr(ultimoPlano?.hipoteses).map(chaveHipotese));
        const iguais=window.KineSysEntrevistaClinica?.equivalentes||{};
        return catalogoHipoteses.filter(h=>!presentes.has(chaveHipotese(h))&&!iguais[h.id])
            .map(h=>({chave:chaveHipotese(h),nome:h.nome,regiaoNome:h.regiaoNome}));
    }
    function adicionarHipotese(chave){
        if(!catalogoHipoteses.some(h=>chaveHipotese(h)===chave))return false;
        hipotesesDescartadas.delete(chave);hipotesesAdicionadas.add(chave);atualizar(true);return true;
    }
    function descartarHipotese(chave){
        if(!arr(ultimoPlano?.hipoteses).some(h=>chaveHipotese(h)===chave))return false;
        hipotesesAdicionadas.delete(chave);hipotesesDescartadas.add(chave);atualizar(true);return true;
    }
    function hipotesesManuais(){return [...hipotesesAdicionadas];}

    function classificarTeste(texto=''){
        const t=n(texto);
        if(/neurolog|dermat|miot|reflex|spurl|ultt|neurodin|hoffmann|clonus|slump|las[eè]gue/.test(t)) return 'neurologica';
        if(/adm|amplitude|rotacao|flexao|extensao|mobilidade|goniometr/.test(t)) return 'mobilidade';
        if(/forca|resist|contracao|isometr|carga|dinamometr|tolerancia/.test(t)) return 'forca_carga';
        if(/marcha|agach|escada|salto|hop|equilibr|funcao|funcional|corrida/.test(t)) return 'funcional';
        if(/palpac|sensibilidade|inspec|edema|circunferencia/.test(t)) return 'inspecao';
        return 'ortopedico';
    }
    // O banco histórico contém critérios em texto livre junto das manobras.
    // Só descrições com evidência de execução ou observação entram no exame prioritário.
    function naturezaVerificacao(texto=''){
        const t=n(texto);
        if(/^\s*(historia|historico|mecanismo|relato|inicio|cronologia|antecedente|duracao|evolucao|contexto|sintomas? (relatados?|noturnos?)|dor (noturna|em repouso|relacionada)|relacao carga|piora|melhora)\b/.test(t)||/\b(relatad[oa]s?|historia de|referid[oa] pelo paciente)\b/.test(t))return 'anamnese';
        if(/^dor\b/.test(t)&&!/\b(palpac\w*|resistid[oa]|resistencia|reproduz\w*|provoc\w*|contracao|elongacao|percussao|teste|manobra)\b/.test(t))return 'anamnese';
        if(/\b(ausencia de outro|diagnostico diferencial|excluir|exclusao|diagnostico mais provavel|classificacao|documentad[oa]s?|registrad[oa]s?|protocolo|restricao|encaminhamento|imagem|ressonancia|radiografia|eletroneuromiografia|criterio|triagem)\b/.test(t))return 'criterio';
        if(/\b(lachman|mcmurray|thessaly|spurling|slr|lasegue|slump|ultt\w*|hoffmann|babinski|tinel|phalen|finkelstein|cozen|mills|maudsley|gaveta|apley|neer|hawkins|jobe|speed|yergason|faber|fadir|thompson|teste|testes|manobra|agach\w*|degrau|escadas?|salto|hop|straight leg raise|palpac\w*|resistid[oa]|resistencia|goniometr\w*|dinamometr\w*|contracao|alongamento|reproduz\w*|provoc\w*)\b/.test(t))return 'manobra';
        if(/\b(reflex\w*|dermatom\w*|miotom\w*|clonus|sensibilidade|hipersensibilidade|alodinia|rash|vesicul\w*|edema|derrame|equimose|deformidade|assimetria|laxidade|atrofia|forca|adm|amplitude|mobilidade|marcha|inspec\w*|observad[oa]s?|defeito palpavel|deficit|fraqueza|percussao|no exame)\b/.test(t))return 'achado';
        return 'criterio';
    }
    const ROTULOS_NATUREZA={manobra:'Teste ou manobra',achado:'Achado observável',anamnese:'Informação da anamnese',criterio:'Critério clínico / contextual'};
    function eVerificacaoFisica(t){return t.natureza==='manobra'||t.natureza==='achado';}
    const ROTULOS_ANALISE={
        neurologica:'Exame neurológico / neurodinâmico',mobilidade:'Mobilidade e ADM',forca_carga:'Força e tolerância à carga',funcional:'Capacidade funcional',inspecao:'Inspeção / palpação',ortopedico:'Testes ortopédicos e provocativos'
    };

    function achadosRegistrados(){
        try {return arr(window.coletarAchadosLaudoKineSys?.());} catch(_){return [];}
    }
    function atualizarHipotesePeloExame(h,achados){
        const registros=achados.filter(a=>a.id===h.id&&a.regiaoId===h.regiaoId&&(!a.grupo||a.grupo===h.grupo));
        const respostas=arr(h.testes).map(texto=>{
            const a=registros.flatMap(r=>arr(r.achados)).find(r=>n(r.texto)===n(texto));
            return ['positivo','negativo','inconclusivo'].includes(a?.resultado)?a.resultado:'';
        });
        const positivos=respostas.filter(r=>r==='positivo').length,negativos=respostas.filter(r=>r==='negativo').length,inconclusivos=respostas.filter(r=>r==='inconclusivo').length;
        const respondidos=positivos+negativos+inconclusivos,total=respostas.length;
        const situacao=!respondidos?'aguardando_exame':positivos&&negativos?'achados_divergentes':respondidos<total?'exame_parcial':inconclusivos?'exame_inconclusivo':positivos?'achados_favoraveis':'achados_desfavoraveis';
        const rotulos={aguardando_exame:'Aguardando exame',achados_divergentes:'Achados divergentes',exame_parcial:'Exame parcial',achados_favoraveis:'Achados favoráveis',achados_desfavoraveis:'Achados desfavoráveis',exame_inconclusivo:'Exame inconclusivo'};
        // Ajuste de investigação limitado. Não aplica limiares diagnósticos, nem altera os dados registrados.
        const ajuste=total?2*(positivos-negativos)/total:0;
        return {...h,prioridadeHistoria:h.prioridadeOrdenacao,prioridadeOrdenacao:Number(h.prioridadeOrdenacao||0)+ajuste,
            exameAtual:{situacao,rotulo:rotulos[situacao],positivos,negativos,inconclusivos,respondidos,total}};
    }
    function priorizarTestes(testes,hipoteses,limite=MAX_TESTES){
        const mapa=new Map();
        testes.forEach(t=>{
            const key=n(t.texto);if(!key)return;
            const anterior=mapa.get(key)||{};
            mapa.set(key,{...anterior,...t,hipoteses:uniq([...arr(anterior.hipoteses),...arr(t.hipoteses)]),
                hipoteseIds:uniq([...arr(anterior.hipoteseIds),anterior.hipoteseId,...arr(t.hipoteseIds),t.hipoteseId,t.condicaoId]),
                regiaoIds:uniq([...arr(anterior.regiaoIds),...arr(t.regiaoIds),t.regiaoMotor31]),
                prioridade:Math.max(Number(anterior.prioridade)||0,Number(t.prioridade)||0)});
        });
        const candidatos=[...mapa.values()].map(t=>{
            const vinculadas=hipoteses.filter(h=>(t.hipoteseIds.includes(h.id)||arr(t.hipoteses).some(nome=>n(nome)===n(h.nome)))&&(!t.regiaoIds.length||t.regiaoIds.includes(h.regiaoId)));
            t.hipoteseIds=uniq([...t.hipoteseIds,...vinculadas.map(h=>h.id)]);
            t.regiaoIds=uniq([...t.regiaoIds,...vinculadas.map(h=>h.regiaoId)]);
            const concorrentes=hipoteses.filter(h=>t.regiaoIds.includes(h.regiaoId)&&!vinculadas.includes(h));
            const discriminativo=vinculadas.length>0&&concorrentes.length>0;
            const natureza=naturezaVerificacao(t.texto);
            const tipo=['anamnese','criterio'].includes(natureza)?natureza:t.tipo;
            return {...t,tipo,natureza,hipoteseId:t.hipoteseIds.length===1?t.hipoteseIds[0]:'',discriminativo,
                motivoPriorizacao:discriminativo?'Diferencia hipóteses concorrentes da mesma região':'Avalia achados pertinentes às hipóteses em investigação'};
        });
        const selecionados=[],cobertas=new Set();
        // Primeiro oferece uma verificação específica para cada hipótese; depois completa o conjunto.
        const primeiras=uniq(hipoteses.map(h=>h.regiaoId)).map(id=>hipoteses.find(h=>h.regiaoId===id));
        [...primeiras,...hipoteses.filter(h=>!primeiras.includes(h))].forEach(h=>{
            if(cobertas.has(chaveHipotese(h))||selecionados.length>=limite)return;
            const t=candidatos.filter(t=>!selecionados.includes(t)&&t.hipoteseIds.includes(h.id)&&t.regiaoIds.includes(h.regiaoId))
                .sort((a,b)=>Number(b.discriminativo)-Number(a.discriminativo)||b.prioridade-a.prioridade)[0];
            if(t){selecionados.push(t);hipoteses.filter(x=>t.hipoteseIds.includes(x.id)&&t.regiaoIds.includes(x.regiaoId)).forEach(x=>cobertas.add(chaveHipotese(x)));}
        });
        candidatos.filter(t=>!selecionados.includes(t)).sort((a,b)=>Number(b.discriminativo)-Number(a.discriminativo)||b.prioridade-a.prioridade)
            .slice(0,Math.max(0,limite-selecionados.length)).forEach(t=>selecionados.push(t));
        return selecionados;
    }

    function construirExame(hipoteses,hmaResultado,modificadores,limite=MAX_TESTES){
        const clusters=hipoteses.filter(h=>h.grupo==='cluster'&&h.testes.length).slice(0,3);
        const mapa=new Map();
        hipoteses.forEach(h=>h.testes.forEach(t=>{
            const key=n(t); if(!key)return;
            if(!mapa.has(key)) mapa.set(key,{texto:t,tipo:classificarTeste(t),hipoteses:[],hipoteseIds:[],regiaoIds:[],prioridade:h.prioridadeOrdenacao});
            const x=mapa.get(key); x.hipoteses.push(h.nome);x.hipoteseIds.push(h.id);x.regiaoIds.push(h.regiaoId);x.prioridade=Math.max(x.prioridade,h.prioridadeOrdenacao);
        }));
        const itens=[...mapa.values()].map(t=>({...t,natureza:naturezaVerificacao(t.texto)}));
        const testes=priorizarTestes(itens.filter(eVerificacaoFisica),hipoteses,limite);
        const criterios=priorizarTestes(itens.filter(t=>!eVerificacaoFisica(t)),hipoteses,itens.length);
        const grupos={}; testes.forEach(t=>{(grupos[t.tipo]||(grupos[t.tipo]=[])).push(t);});
        const analises=Object.entries(grupos).map(([tipo,itens])=>({tipo,titulo:ROTULOS_ANALISE[tipo]||tipo,itens}));
        const seguranca=arr(hmaResultado?.alertas).map(a=>({titulo:a?.nome||'Pista de segurança',descricao:a?.acao||a?.desc||''}));
        [...alertasComplementares(hmaAtual()),...alertasPorCriterios()].forEach(x=>{if(!seguranca.some(y=>x.chave.test(n(y.titulo))))seguranca.push({titulo:x.titulo,descricao:x.descricao});});
        return {seguranca,modificadores,clusters,testesPrioritarios:testes,criteriosPrioritarios:criterios,analises};
    }

    function queixasDaAvaliacao(){
        const lista=arr(window.KineSysQueixasAvaliacao?.coletar());
        return ignorarNegadas?lista.map(q=>({...q,texto:semCondicoesNegadas(q.texto),historia:semCondicoesNegadas(q.historia)})):lista;
    }

    function combinarRelatos(trechos){
        return trechos.map(t=>String(t||'').trim()).filter(Boolean)
            .map(t=>/[.!?;]$/.test(t)?t:t+'.').join('\n');
    }

    function vincularQueixas(queixas,hma){
        if(!queixas.length)return [];
        const motor=window.KineSysSemanticGraph;
        const resultado=queixas.map(q=>{
            const relato=motor?.analisar(q.texto);
            const problemas=arr(relato?.problemas);
            const regioes=uniq(problemas.map(p=>p.regiaoId));
            const lados=uniq(problemas.map(p=>p.lado).filter(Boolean));
            return {...q,regiaoId:regioes.length===1?regioes[0]:'',lado:lados.length===1?lados[0]:'',trechos:[]};
        });
        for(const fato of arr(motor?.analisar(hma)?.fatos)){
            if(!['queixa','associados','repercussoes','continuidade'].includes(fato.categoria))continue;
            const props=arr(fato.proposicoes).filter(p=>p.sujeito==='paciente'&&!['destino_trajeto','movimento_modificador','procedimento_modificador'].includes(p.papel));
            const regioes=uniq(props.map(p=>p.regiaoId).filter(Boolean));
            const lados=uniq(props.map(p=>p.lado).filter(Boolean));
            const trecho=fato.origens[0].trechoNormalizado;
            if(regioes.length===0&&resultado.length===1&&resultado[0].regiaoId&&props.length&&
                props.every(p=>p.estado!=='indeterminado')&&!fato.atributos.regioes.length){
                resultado[0].trechos.push(trecho);
                continue;
            }
            if(regioes.length!==1||lados.length>1||props.some(p=>p.estado==='indeterminado'))continue;
            const candidatos=resultado.filter(q=>q.regiaoId===regioes[0]&&(!lados.length||!q.lado||lados.includes(q.lado)));
            if(candidatos.length===1)candidatos[0].trechos.push(trecho);
        }
        return resultado;
    }

    function temHistoriaDaQueixa(q){
        return Boolean(q.historia||q.trechos.some(t=>n(t).replace(/[^\p{L}\p{N}]/gu,'')!==n(q.texto).replace(/[^\p{L}\p{N}]/gu,'')));
    }

    function contextoEntrevista(){
        const identidade=window.obterContextoAvaliacaoKineSys?.()||{};
        const paciente=identidade.pacienteId
            ? [identidade.clinicaId,identidade.pacienteId]
            : [String(document.getElementById('select_paciente_precadastro')?.value||
                document.getElementById('paciente_nome')?.value||'').trim()];
        const queixas=arr(window.KineSysQueixasAvaliacao?.coletar?.()).map(q=>[q.id,q.texto,q.historia].join(':'));
        // Assinatura usa a HMA ORIGINAL (nunca alterada): mudar regras do vocabulário não pode descartar respostas já dadas.
        return JSON.stringify([paciente,document.getElementById('paciente_hma')?.value?.trim()||'',queixas]);
    }
    function respostasEntrevista(){
        const contexto=contextoEntrevista();
        return arr(window.KineSysContextoAnamnese?.respostasRadar?.()).filter(r=>r.contexto===contexto);
    }
    // Perguntas de triagem e semiologia propostas para revisão clínica.
    // Não são instrumentos validados nem substituem os protocolos do banco.
    const PERGUNTAS_REGIONAIS=Object.freeze({
        cervical:[
            ['Houve perda progressiva de destreza ou força nas mãos?','seguranca'],
            ['Percebeu piora do equilíbrio ou da marcha?','seguranca'],
            ['Os sintomas do braço mudam quando movimenta o pescoço?','semiologia']],
        cefaleia:[
            ['A dor de cabeça começou abruptamente e atingiu intensidade máxima em segundos?','seguranca'],
            ['Houve alteração recente da fala ou perda de força junto com a cefaleia?','seguranca'],
            ['Quanto dura cada episódio de cefaleia?','semiologia']],
        atm:[
            ['A dor familiar é provocada pela mastigação ou abertura da boca?','semiologia'],
            ['A mandíbula trava ou impede a abertura habitual?','semiologia'],
            ['Houve mudança recente da mordida após trauma?','seguranca','trauma']],
        ombro:[
            ['Houve trauma com perda súbita da capacidade de mover o ombro?','seguranca','trauma'],
            ['A dor aparece ao elevar o braço ou também quando outra pessoa o movimenta?','semiologia'],
            ['A dor é localizada no ombro ou começa no pescoço?','semiologia']],
        lombar:[
            ['Houve alteração recente para iniciar ou controlar a urina?','seguranca'],
            ['Percebeu perda nova de sensibilidade na região genital ou perineal?','seguranca'],
            ['Está ocorrendo perda progressiva de força em alguma perna?','seguranca'],
            ['Até onde os sintomas se irradiam na perna?','semiologia']],
        joelho:[
            ['Houve trauma recente com incapacidade para sustentar o peso na perna?','seguranca','trauma'],
            ['O joelho apresentou inchaço nas primeiras horas após o trauma?','semiologia','trauma'],
            ['O joelho incha depois de caminhar, agachar ou ficar muito tempo em pé?','semiologia','sem_trauma'],
            ['Ao levantar pela manhã ou após ficar sentado, o joelho fica rígido? Por quanto tempo?','semiologia','sem_trauma'],
            ['O joelho fica realmente bloqueado ou apenas dói ao movimentar?','semiologia']],
        quadril:[
            ['Houve queda ou trauma com dificuldade importante para apoiar o membro?','seguranca','trauma'],
            ['A dor familiar se localiza na virilha, na lateral do quadril ou na região glútea?','semiologia'],
            ['A dor piora ao deitar sobre o lado afetado?','semiologia']],
        tornozelo_pe:[
            ['Após o trauma, conseguiu apoiar e dar quatro passos?','seguranca','trauma'],
            ['A dor fica no osso, nos ligamentos ou no tendão?','semiologia'],
            ['O tornozelo falseia ou houve entorses repetidas?','semiologia','trauma']],
        cotovelo:[
            ['Houve trauma importante com perda de movimento do cotovelo?','seguranca','trauma'],
            ['Onde está a dor: lado medial, lateral, anterior ou posterior?','semiologia'],
            ['Há dormência ou formigamento no anelar e no dedo mínimo?','semiologia']],
        punho_mao:[
            ['Houve trauma recente com deformidade ou dor óssea focal?','seguranca','trauma'],
            ['Há perda progressiva de força ou de destreza na mão?','seguranca'],
            ['Quais dedos apresentam alteração de sensibilidade?','semiologia']],
        coluna_toracica:[
            ['A dor vem acompanhada de falta de ar?','seguranca'],
            ['A dor ocorre junto com pressão ou aperto no peito?','seguranca'],
            ['O sintoma familiar se modifica ao girar o tronco?','semiologia']]
    });
    const nomeCurto=x=>String(x||'').replace(/\s+[—-]\s+(?:hipótese clínica|padrão clínico|cluster de exame)\s*$/i,'');
    function perguntasEntrevista(plano){
        const exam=plano?.exame||{},lista=[];
        const incluir=(p,origem,regiaoId='')=>{
            const texto=String(typeof p==='string'?p:p?.texto||'').trim().replace(/^Quando começou a queixa em .+ e como evoluiu\?$/,'Há quanto tempo e como evoluiu?');
            if(!texto||!texto.includes('?'))return;
            // Regiões com perguntas de check: localização e semiologia já são marcadas no check.
            const regiaoDaPergunta=String(p?.regiaoId||regiaoId||(arr(plano?.regioes).length===1?plano.regioes[0].id:''));
            if(regiaoDaPergunta&&arr(bancoCheck()[regiaoDaPergunta]).length&&(origem==='semiologia'||/onde exatamente/i.test(texto)||
                (['motor_regional','lacuna'].includes(origem)&&!ALERTA_ENTREVISTA_LIVRE.test(n(texto)))))return;
            const regiao=String(p?.regiaoId||regiaoId||''),normalizado=n(texto.replace(/^[A-Za-zÀ-ú\/ ]{3,30}:\s+/,''));
            // A mesma pergunta genérica não é repetida; queixas de regiões
            // diferentes conservam IDs e respostas independentes.
            if(lista.some(q=>n(q.texto)===normalizado&&
                (!q.regiaoId||!regiao||q.regiaoId===regiao)))return;
            const id='pergunta:'+(regiao||'geral')+':'+normalizado;
            lista.push({id,texto,origem,regiaoId:regiao});
        };
        // Segurança primeiro em cada região ativa, sem concluir pela resposta.
        const regiaoIds=uniq(arr(plano?.regioes).map(r=>r?.id).filter(Boolean));
        // Perguntas de trauma só quando cabem: trauma relatado, ou nem negado nem queixa crônica (19/12/2026).
        const perfil=plano?.perfilPaciente||{};
        // Início já respondido como não traumático: não se pergunta de trauma de novo.
        const INICIO_TRAUMA=/entorse|pancada|luxacao|painel|queda|fratura|chicote|estalo|bolada|polegar_aberto|agarre|puxao|pedrada|repetidas|pos_|cirurgia|imobiliz|fisgada|esforco|acordou/;
        const semTraumaNaRegiao=id=>{const o=marcadasCheck(id,'inicio');return o.length>0&&!o.some(x=>INICIO_TRAUMA.test(x)&&x!=='pos_avc');};
        const cabe=(p,regiaoId)=>p[2]==='trauma'&&semTraumaNaRegiao(regiaoId)?false:!p[2]||(p[2]==='trauma'?(perfil.afirmaTrauma||(!perfil.negaTrauma&&(!perfil.curso||perfil.curso==='agudo'))):p[2]==='sem_trauma'?!perfil.afirmaTrauma:true);
        regiaoIds.forEach(regiaoId=>arr(PERGUNTAS_REGIONAIS[regiaoId])
            .filter(p=>p[1]==='seguranca'&&cabe(p,regiaoId)).forEach(p=>incluir({texto:p[0],regiaoId},'seguranca')));
        arr(plano?.perguntasEntrevista).forEach(p=>incluir(p,'raciocinio'));
        ['Cervical','Ombro','Cotovelo','Punho'].forEach(regiao=>
            arr(exam['perguntasDirigidas'+regiao]).forEach(p=>incluir(p,'motor_regional',regiao==='Punho'?'punho_mao':n(regiao))));
        ['familiasCervical','familiasOmbro','familiasCotovelo','familiasPunho'].forEach(chave=>
            arr(exam[chave]).forEach(f=>arr(f.perguntas).forEach(p=>incluir(p,'motor_regional',chave==='familiasPunho'?'punho_mao':n(chave.replace('familias',''))))));
        arr(plano?.lacunas).forEach(p=>incluir(p,'lacuna'));
        regiaoIds.forEach(regiaoId=>arr(PERGUNTAS_REGIONAIS[regiaoId])
            .filter(p=>p[1]==='semiologia'&&cabe(p,regiaoId)).forEach(p=>incluir({texto:p[0],regiaoId},'semiologia')));
        return lista;
    }
    function posicionarModelo03(secao=document.getElementById('ks30_entrevista')){
        const inicio=document.getElementById('ks30_entrevista_inicio');
        const radar=document.getElementById('ks30_hma_bridge');
        const cartao=radar?.closest('.hma-radar-card')||document.querySelector('#tela_avaliacao .hma-radar-card');
        const painelMovel=document.getElementById('ks30_radar_mobile');
        const workspace=document.querySelector('#tela_avaliacao .ks-eval-stage-one-workspace');
        const compacto=!!(painelMovel&&secao&&window.matchMedia?.('(max-width: 980px)').matches);
        // Opção 9 aprovada (20/12/2026): no computador a pergunta fica no painel do Radar, logo abaixo do título;
        // no celular continua logo após a queixa principal.
        if(inicio)inicio.hidden=!secao||!compacto;
        const topoRadar=!compacto&&(document.getElementById('ks30_radar_lider')||cartao?.querySelector(':scope > .hma-card-header'));
        if(secao&&topoRadar){if(secao.previousElementSibling!==topoRadar)topoRadar.after(secao);}
        else{const destino=inicio||radar;if(secao&&destino&&secao.parentElement!==destino)destino.prepend(secao);}
        if(painelMovel)painelMovel.hidden=!compacto;
        const destinoRadar=compacto?painelMovel:workspace;
        if(cartao&&destinoRadar&&cartao.parentElement!==destinoRadar)destinoRadar.appendChild(cartao);
        // Ajuste de 20/12/2026: no computador o resumo da HMA e a direção para o exame ocupam a coluna da
        // esquerda, abaixo da anamnese; o painel petróleo fica com hipótese e pergunta. No celular voltam ao painel.
        const principal=document.querySelector('#tela_avaliacao .ks-eval-stage-one-main');
        let resumo=document.getElementById('ks_radar_resumo_esquerda');
        if(principal&&!resumo){resumo=document.createElement('section');resumo.id='ks_radar_resumo_esquerda';resumo.className='ks-radar-resumo-esquerda';resumo.setAttribute('aria-label','Resumo do Radar e direção para o exame');const anamnese=principal.querySelector(':scope > .hma-entry-card');if(anamnese)anamnese.after(resumo);else principal.appendChild(resumo);}
        ['ks20_hma_radar','ks30_hma_bridge'].forEach(id=>{const el=document.getElementById(id);if(!el)return;const alvo=compacto||!resumo?cartao:resumo;if(alvo&&el.parentElement!==alvo){if(alvo===cartao)cartao.querySelector(':scope > .ks-eval-radar-guide')?.before(el)||cartao.appendChild(el);else alvo.appendChild(el);}});
        if(resumo)resumo.hidden=compacto||![...resumo.children].some(el=>!el.hidden);
        // Pontos de atenção (alertas) no painel, logo abaixo da pergunta atual; no celular voltam ao lugar original.
        const atencao=document.getElementById('ks_radar_context_host');
        if(atencao&&cartao){
            if(!document.getElementById('ks_radar_context_lugar')){const marca=document.createElement('span');marca.id='ks_radar_context_lugar';marca.hidden=true;atencao.before(marca);}
            const entrevistaNoPainel=secao&&secao.parentElement===cartao?secao:null,ancora=entrevistaNoPainel||document.getElementById('ks30_radar_lider')||cartao.querySelector(':scope > .hma-card-header');
            if(!compacto&&ancora){if(atencao.previousElementSibling!==ancora)ancora.after(atencao);}
            else{const marca=document.getElementById('ks_radar_context_lugar');if(marca&&atencao.previousElementSibling!==marca)marca.after(atencao);}
        }
        atualizarLiderRadar(cartao,secao);
    }
    // Etapa 2: o fio da teia continua no exame — o que testar (com a situação de cada hipótese) e o caminho pergunta → resposta.
    function painelDoExame(){
        const ativa=window.definirRegiaoAtivaAvaliacaoKineSys?.()||'',teias=teia(ultimoPlano),t=teias.find(x=>x.regiaoId===ativa)||teias[0];
        if(!t)return'';
        const d=t.direcionamento,ordem=uniq([d?.principal?.id,...arr(d?.diferenciais).map(h=>h.id),...arr(d?.descartar).map(h=>h.id),...t.ranking.filter(h=>h.score>0).map(h=>h.id)].filter(Boolean)).slice(0,Math.max(4,1+arr(d?.diferenciais).length+arr(d?.descartar).length));
        const itens=ordem.map(id=>{
            const h=arr(ultimoPlano?.hipoteses).find(x=>x.regiaoId===t.regiaoId&&x.id===id),e=h?.exameAtual;
            return {id,nome:nomeCurto(h?.nome||nomeCondicao(t.regiaoId,id)),respondidos:Number(e?.respondidos||0),situacao:e?.respondidos?e.rotulo+' · '+e.respondidos+'/'+e.total:'Falta examinar'};
        });
        const proxima=itens.find(i=>!i.respondidos);
        const urgente=/^(?:Encaminhar|Antes de tratar)/.test(d?.conduta||'');
        return (itens.length?'<p class="ks30-exame-rotulo">O que testar</p>'+(urgente?'<p class="ks30-exame-aviso">'+esc(d.conduta)+'</p>':'')+
            '<ul class="ks30-exame-alvos">'+itens.map(i=>'<li><button type="button" data-ks-examinar="'+esc(i.id)+'" data-regiao="'+esc(t.regiaoId)+'"'+(i===proxima?' class="is-proxima"':i.respondidos?' class="is-feita"':'')+'><span>'+esc(i.nome)+'</span><small>'+esc(i===proxima&&itens.some(x=>x.respondidos)?'Próxima a examinar':i.situacao)+'</small></button></li>').join('')+'</ul>':'')+
            (t.caminho.length?'<p class="ks30-exame-rotulo">Caminho da anamnese</p><ol class="ks30-exame-caminho">'+t.caminho.map(c=>'<li><span><small>'+esc(c.pergunta)+'</small>'+esc(c.respostas.join('; '))+'</span></li>').join('')+'</ol>':'');
    }
    function atualizarPainelExame(){const fio=document.querySelector('#ks30_exame_hipotese .ks30-exame-fio');if(fio)fio.innerHTML=painelDoExame();}
    // Opção 9: hipótese que lidera a teia em destaque no topo do painel (anel com a força relativa).
    function atualizarLiderRadar(cartao,secao){
        if(!cartao)return;
        let bloco=document.getElementById('ks30_radar_lider');
        const li=secao?.querySelector('.ks30-teia-ranking li.is-lider'),meter=li?.querySelector('meter');
        if(!li||!meter){bloco?.remove();return;}
        const nome=(li.querySelector('span')?.textContent||li.textContent||'').trim(),cartaoLider=rotulo=>'<div class="ks30-radar-lider"><small>'+rotulo+'</small><strong>'+esc(nome)+'</strong></div>';
        if(!bloco){bloco=document.createElement('div');bloco.id='ks30_radar_lider';bloco.className='ks30-radar-lider';bloco.setAttribute('aria-live','polite');}
        const cab=cartao.querySelector(':scope > .hma-card-header');if(cab&&bloco.previousElementSibling!==cab)cab.after(bloco);
        const mudou=!!bloco.dataset.nome&&bloco.dataset.nome!==nome;
        if(bloco.dataset.nome!==nome){bloco.dataset.nome=nome;bloco.innerHTML='<small>Hipótese principal</small><strong>'+esc(nome)+'</strong>';}
        if(mudou){bloco.classList.remove('is-mudou');void bloco.offsetWidth;bloco.classList.add('is-mudou');}
        // Etapa 2: a mesma hipótese e o caminho da anamnese aparecem no painel do exame (somente leitura).
        // Etapa 3: cartão de direção clínica no topo da finalização (somente leitura).
        const laudo=document.getElementById('ks-laudo-card');
        if(laudo){let dir=document.getElementById('ks30_laudo_direcao');if(!dir){dir=document.createElement('div');dir.id='ks30_laudo_direcao';dir.className='ks30-laudo-direcao';laudo.prepend(dir);}
            dir.innerHTML=cartaoLider('Hipótese principal');}
        const apoio=document.getElementById('ks_radar_exam_host');
        if(apoio){
            let espelho=document.getElementById('ks30_exame_hipotese');
            if(!espelho){espelho=document.createElement('div');espelho.id='ks30_exame_hipotese';espelho.className='ks30-exame-hipotese';apoio.prepend(espelho);}
            espelho.innerHTML=cartaoLider('Hipótese em teste')+'<div class="ks30-exame-fio">'+painelDoExame()+'</div>';
        }
    }

    /* ---------- Perguntas dirigidas com opções (check) — 19/12/2026 ----------
       Banco: database/perguntas_check. A QP pré-marca opções (sugestão "da QP"); a resposta marcada
       pelo profissional soma efeitos nas hipóteses. Opção já pré-marcada pela QP não soma de novo. */
    // Perguntas livres que continuam mesmo com check: sinais de alerta (o check cobre localização, início e comportamento).
    /* Alertas complementares (19/12/2026, bateria de armadilhas): quadros graves que a análise da HMA não sinalizava.
       Cada regra exige o achado afirmado (não precedido de 'sem/nega/não'). chave = evita duplicar alerta já emitido. */
    const ALERTAS_COMPLEMENTARES=[
        // 3ª rodada (19/12/2026): cada alerta exige combinação de critérios no texto, não um termo isolado.
        {titulo:'Criança/adolescente mancando — examinar o quadril (epifisiólise/Perthes) e encaminhar para imagem antes de liberar carga',chave:/epifisiolise|perthes/,
         descricao:'Dor no joelho/coxa em criança que manca pode ser referida do quadril. Perda de rotação interna ou rotação externa obrigatória na flexão (sinal de Drehmann) reforçam.',
         teste:t=>{const m=/\b(\d{1,2}) anos\b/.exec(t);const idade=m?+m[1]:(/\b(?:crianca|menino|menina|filh[oa])\b/.test(t)?10:99);return idade>=3&&idade<=16&&presente(t,/\b(?:mancando|manca|mancar|claudicando|claudicacao)\b/)&&/\b(?:quadril|virilha|coxa|joelho)\b/.test(t);}},
        {titulo:'Queda sobre a mão com dor na tabaqueira anatômica — suspeita de fratura do escafoide: imobilizar e encaminhar para imagem',chave:/escafoide/,
         descricao:'Radiografia inicial pode ser normal; a fratura não tratada evolui para pseudoartrose/necrose.',
         teste:t=>presente(t,/\btabaqueira\b/)&&presente(t,/\b(?:caiu|queda|tombo|espalmada|apoiou a mao)\b/)},
        {titulo:'Dor no ombro direito ligada à alimentação/vesícula — excluir dor referida visceral: avaliação médica',chave:/referida visceral|vesicula/,
         descricao:'Dor no ombro direito que piora após refeições, com cálculo biliar, náuseas ou dor no hipocôndrio direito pode ser referida da vesícula (irritação diafragmática).',
         teste:t=>/\bombro\b/.test(t)&&presente(t,/\b(?:vesicula|calculo biliar|colecist\w*|pedra na vesicula)\b/)&&presente(t,/\b(?:apos (?:comer|as refeicoes|refeicao|almoco|jantar)|depois de comer|ao comer|nausea\w*|enjoo|hipocondrio)\b/)},
        {titulo:'Dor na coluna com febre em usuário de drogas injetáveis/imunossupressão — excluir infecção (espondilodiscite/abscesso): avaliação médica urgente',chave:/infeccao|espondilodiscite/,
         descricao:'Febre + dor vertebral em fator de risco para bacteremia exige avaliação médica e exames antes de qualquer conduta.',
         teste:t=>presente(t,/\bfebre\b/)&&presente(t,/\b(?:drogas injetaveis|droga injetavel|usuario de drogas|imunossuprimid\w*|imunossupressao|hemodialise|cateter)\b/)&&/\b(?:costas|coluna|lombar|cervical|toracica|dorsal)\b/.test(t)},
        {titulo:'Dor óssea com história de câncer — excluir metástase: avaliação médica antes de conduta',chave:/metast|cancer/,
         descricao:'Câncer prévio (mama, próstata, pulmão, rim, tireoide) com dor óssea, noturna ou progressiva é bandeira vermelha.',
         teste:t=>presente(t,/\b(?:cancer|tumor|neoplasia|metastase)\b/)&&/\b(?:quadril|coluna|lombar|costas|femur|ombro|costela|pelve|bacia)\b/.test(t)},
        {titulo:'Perda de peso inexplicada com dor — rastrear causa sistêmica: avaliação médica',chave:/perda de peso|sistemic/,
         descricao:'Perda de peso não intencional, sobretudo com febre/sudorese noturna, dor noturna ou idade > 50, exige investigação.',
         teste:t=>presente(t,/\bperda de peso inexplicada\b/)&&/\bdor\b/.test(t)},
        {titulo:'Cefaleia súbita / "a pior da vida" — excluir hemorragia subaracnoide: avaliação médica urgente',chave:/subaracnoide/,
         descricao:'Cefaleia de início abrupto (pico em segundos/minutos), sobretudo com rigidez de nuca, vômitos, alteração de consciência ou déficit neurológico. Não tratar como cefaleia cervicogênica.',
         teste:t=>/\b(?:dor de cabeca|cefaleia)\b/.test(t)&&presente(t,/\b(?:subit[oa]|repentin[oa]|de repente|explosiv[oa]|em trovoada|trovoada|pior (?:dor )?da (?:minha |sua )?vida|em segundos|abrupt[oa])\b/)},
        {titulo:'Trauma cervical com sintomas em mais de um membro — imobilizar e encaminhar para avaliação médica urgente',chave:/fratura cervical|trauma cervical/,
         descricao:'Parestesia ou fraqueza em membros após trauma é critério de alto risco (regra canadense da coluna cervical): não mobilizar nem testar ADM antes da avaliação médica/imagem.',
         teste:t=>presente(t,/\b(?:acidente|colisao|capot\w*|queda|caiu|mergulh\w*|trauma|pancada)\b/)&&/\b(?:pescoco|cervical|nuca|cabeca)\b/.test(t)&&presente(t,/\b(?:quatro membros|bracos e (?:nas )?pernas|maos e (?:nos )?pes|(?:nos |nas )?(?:dois|duas|ambos os|ambas as) (?:bracos|maos)|tetraparesia|membros superiores e inferiores)\b/)},
        {titulo:'Possível fratura proximal do fêmur/quadril — avaliação médica urgente',chave:/femur/,
         descricao:'Queda com incapacidade de apoio e/ou membro encurtado e rodado externamente: encaminhar para imagem antes de qualquer conduta.',
         teste:t=>presente(t,/\b(?:queda|caiu|tombo|escorregou)\b/)&&/\b(?:quadril|virilha|coxa|femur)\b/.test(t)&&(presente(t,/\b(?:encurtad[oa]|mais curt[oa]|rodad[oa] para fora|rotacao externa)\b/)||presente(t,/\bnao consegue (?:apoiar|andar|pisar|ficar em pe|levantar)\b/))},
        {titulo:'Padrão inflamatório (rigidez matinal prolongada ou poliarticular) — rastrear doença reumática: avaliação médica',chave:/inflamatori|reumat/,
         descricao:'Rigidez matinal ≥ 1 hora, acometimento simétrico de pequenas articulações (mãos/pés) ou edema articular múltiplo sugerem artrite reumatoide/espondiloartrite: solicitar avaliação reumatológica.',
         teste:t=>presente(t,/\brigidez (?:matinal|pela manha|de manha|ao acordar)(?: n[ao]s? (?:maos|punhos|dedos|articulacoes|joelhos|pes))?(?: (?:de|por|que dura|dura|durando))? (?:mais de |cerca de |umas? |quase )?(?:\d+ ?(?:h|horas?)|uma hora|duas horas|tres horas|horas|a manha (?:toda|inteira))\b/)||(()=>{const m=t.match(/\brigidez (?:matinal|pela manha|de manha|ao acordar)(?: (?:de|por|que dura|dura))? (\d+) ?min/);return !!m&&Number(m[1])>=60;})()||(/\b(?:duas maos|dois punhos|ambas as maos|maos e (?:os )?pes|varias articulacoes|muitas articulacoes|poliarticular)\b/.test(t)&&/\b(?:rigidez|inchad[oa]s?|inchaco|edema)\b/.test(t))},
        {titulo:'Dor epigástrica/abdominal associada à dor nas costas — excluir origem visceral: avaliação médica',chave:/visceral/,
         descricao:'Dor que envolve epigástrio/abdome e costas pode ser de origem pancreática, biliar, gástrica, aórtica ou cardíaca: investigar relação com alimentação, náuseas, febre, sinais vitais e encaminhar se não for mecanicamente reproduzível.',
         teste:t=>presente(t,/\b(?:epigastri\w*|abdom\w*|barriga|estomago)\b/)&&/\b(?:costas|lombar|toracica|dorsal|escapulas)\b/.test(t)}
,
        {titulo:'Claudicação na panturrilha (dor ao caminhar que alivia ao parar) — rastrear doença arterial periférica: avaliação médica',chave:/arterial|claudicac/,
         descricao:'Dor na panturrilha/perna que surge após caminhar uma distância e alivia ao parar em pé sugere claudicação vascular; diferenciar da claudicação neurogênica (alivia ao sentar/flexionar o tronco). Checar pulsos, fatores de risco (tabagismo, diabetes, idade) e encaminhar.',
         teste:t=>/\b(?:panturrilha|perna|pernas|canela)\b/.test(t)&&presente(t,/\b(?:caminh\w*|andar|ando|anda|andando)\b/)&&/\b(?:passa|melhora|alivia|some)\w* (?:quando|ao|se) (?:eu )?(?:par[oa]r?|paro|descans\w*|fic[ao] parad[oa])\b/.test(t)&&!/\b(?:sentar|sento|senta|inclin\w*|flexion\w*)\b/.test(t)},
        {titulo:'Articulação vermelha, quente e muito dolorosa — suspeita de artrite aguda (cristais/gota ou infecção): avaliação médica',chave:/artrite septica|artrite aguda|gota/,
         descricao:'Monoartrite aguda com rubor/calor e dor intensa (ex.: hálux que não tolera o lençol) sugere gota ou artrite séptica: não tratar como lesão mecânica; investigar febre e encaminhar.',
         teste:t=>presente(t,/\b(?:vermelh[oa]s?|avermelhad[oa]|rubor|quente)\b/)&&presente(t,/\b(?:inchad[oa]s?|inchaco|edema)\b/)&&/\b(?:halux|dedao|joelho|tornozelo|punho|articulacao|dedo)\b/.test(t)&&!presente(t,/\b(?:torceu|entorse|queda|caiu|pancada|bateu|trauma)\b/)}
    ];
    /* Alertas por CRITÉRIOS SOMADOS nas respostas da teia (19/12/2026). Um achado isolado não alerta; abre a pergunta seguinte.
       Ex.: dor ao mastigar = DTM na maioria; arterite temporal só com ≥50 anos + claudicação mandibular + ≥1 critério adicional. */
    function marcadasCheck(regiaoId,perguntaId){const r=respostasCheck(regiaoId).find(x=>x.id===idCheck(regiaoId,perguntaId));return arr(r?.opcoes);}
    function idadeCadastro(){const c=typeof coletarContextoClinico==='function'?coletarContextoClinico():(window.coletarContextoClinico?.()||{});const i=Number(c?.idade);return Number.isFinite(i)?i:null;}
    function alertasPorCriterios(){
        const out=[],idade=idadeCadastro();
        const arterite=marcadasCheck('atm','ramo_arterite').filter(x=>x!=='nenhum'),claud=marcadasCheck('atm','ramo_atm_mastigar').includes('apos_minutos_cansa');
        const cef=marcadasCheck('cefaleia','ramo_cefaleia_seguranca');
        const extrasACG=uniq([...arterite,...(cef.includes('nova_50')?['cefaleia_nova']:[])]);
        if(claud&&(idade===null||idade>=50)&&extrasACG.length>=1)out.push({chave:/arterite/,titulo:'Suspeita de arterite de células gigantes (claudicação mandibular + '+extrasACG.length+' critério(s)) — avaliação médica no mesmo dia',
            descricao:'Critérios somados: idade ≥50, claudicação da mandíbula e '+extrasACG.join(', ')+'. Risco de perda visual: VHS/PCR e avaliação médica imediatas.'});
        if(cef.includes('subita_pior'))out.push({chave:/subaracnoide/,titulo:'Cefaleia súbita / "a pior da vida" — excluir hemorragia subaracnoide: avaliação médica urgente',descricao:'Cefaleia em trovoada é critério isolado de urgência.'});
        if(cef.includes('deficit'))out.push({chave:/deficit neurologico|neurologic/,titulo:'Cefaleia com déficit neurológico — avaliação médica urgente',descricao:'Fraqueza, alteração da fala, confusão ou alteração visual nova junto com cefaleia.'});
        if(cef.includes('febre_rigidez'))out.push({chave:/meningit|rigidez de nuca/,titulo:'Cefaleia com febre e rigidez de nuca — avaliação médica urgente',descricao:'Excluir meningite.'});
        if(cef.includes('nova_50')&&cef.includes('piora_progressiva'))out.push({chave:/cefaleia nova/,titulo:'Cefaleia nova após os 50 anos e progressiva — investigação médica',descricao:'Dois sinais SNOOP somados: investigar causa secundária antes de tratar como primária.'});
        return out;
    }
    function presente(t,rx){const r=new RegExp(rx.source,'g');let m;while((m=r.exec(t))){if(!/\b(?:sem|nega|negou|nao|ausencia de)\s+(?:\w+\s+){0,3}$/.test(t.slice(Math.max(0,m.index-40),m.index)))return true;}return false;}
    function alertasComplementares(texto){const t=n(texto);if(!t)return [];return ALERTAS_COMPLEMENTARES.filter(x=>{try{return x.teste(t);}catch(e){return false;}});}
    const ALERTA_ENTREVISTA_LIVRE=/\b(febre|calafrio|cancer|perda de peso|urin|intestin|marcha|desequilibr|caminhar|visao|fala|engolir|ataxia|ptose|subit|imunossup|drogas|desajeitad|tropec|deformidade|cirurgia)/;
    function bancoCheck(){return (typeof window!=='undefined'&&window.KineSysPerguntasCheck)||{};}
    function idCheck(regiaoId,perguntaId){return 'check:'+regiaoId+':'+perguntaId;}
    // 'pos' | 'neg' | '' para um termo (frase contígua) no texto, com escopo de negação.
    // Orações já normalizadas por texto (o mesmo relato é consultado por centenas de termos a cada análise).
    const cacheOracoes=new Map(),cacheTermo=new Map();
    function oracoesQP(texto){
        const k=String(texto||'');let v=cacheOracoes.get(k);if(v)return v;
        if(cacheOracoes.size>200){cacheOracoes.clear();cacheTermo.clear();}
        v=k.split(/[.;!?\n]|\b(?:mas|porém|porem|entretanto)\b/i).map(c=>{const partes=n(c).split(' ');const idx=new Map();partes.forEach((w,i)=>{const l=idx.get(w);if(l)l.push(i);else idx.set(w,[i]);});partes.idx=idx;return partes;});cacheOracoes.set(k,v);return v;
    }
    function termoNaQP(texto,termo){
        const k=String(texto||'');let porTexto=cacheTermo.get(k);
        if(!porTexto){if(cacheTermo.size>200)cacheTermo.clear();porTexto=new Map();cacheTermo.set(k,porTexto);}
        const memo=porTexto.get(termo);if(memo!==undefined)return memo;
        const r=termoNaQPSemCache(texto,termo);if(porTexto.size>20000)porTexto.clear();porTexto.set(termo,r);return r;
    }
    function termoNaQPSemCache(texto,termo){
        const alvo=n(termo).split(' ').filter(Boolean);if(!alvo.length)return '';
        let achou='';
        oracoesQP(texto).forEach(partes=>{
            // Só as posições onde a primeira palavra do termo aparece (mesma ordem da varredura completa).
            for(const i of partes.idx.get(alvo[0])||[]){
                if(i+alvo.length>partes.length)continue;
                if(alvo.every((w,k)=>partes[i+k]===w)){
                    if(palavraNegadaEvidencia(partes,i)){if(!achou)achou='neg';}else achou='pos';
                }
            }
        });
        return achou;
    }
    function opcoesDaQP(pergunta,texto){
        const marcadas=[];
        // Início/mecanismo vale para a queixa inteira: se a frase foi dividida entre regiões, procura no relato completo.
        if(pergunta.id==='inicio'&&!arr(pergunta.opcoes).some(o=>arr(o.qp).some(t=>termoNaQP(texto,t)==='pos'))){const completo=hmaAtual();if(completo&&completo!==texto)texto=texto+'. '+completo;}
        arr(pergunta.opcoes).forEach(o=>{
            if(arr(o.qp).some(t=>termoNaQP(texto,t)==='pos'))marcadas.push(o.id);
            else if(arr(o.qpNegado).length&&arr(o.qpNegado).some(t=>termoNaQP(texto,t)==='neg'))marcadas.push(o.id);
        });
        // opção exclusiva ("Nenhum", "Não") não convive com achados positivos
        const exclusivas=arr(pergunta.opcoes).filter(o=>o.exclusiva||arr(o.qpNegado).length).map(o=>o.id);
        const positivas=marcadas.filter(id=>!exclusivas.includes(id));
        if(!positivas.length&&window.KineSysPosOperatorio){
            const regiaoId=Object.keys(bancoCheck()).find(r=>arr(bancoCheck()[r]).includes(pergunta));
            const id=regiaoId&&window.KineSysPosOperatorio.respostaDoRelato(pergunta.id,arr(pergunta.opcoes).map(o=>o.id),regiaoId);
            if(id)return [id];
        }
        const final=positivas.length?positivas:marcadas;
        if(pergunta.tipo!=='unica'||final.length<2)return final;
        const especificidade=id=>Math.max(0,...arr(pergunta.opcoes.find(o=>o.id===id)?.qp).filter(t=>termoNaQP(texto,t)==='pos').map(t=>String(t).length));
        return [final.slice().sort((a,b)=>especificidade(b)-especificidade(a))[0]];
    }
    function respostasCheck(regiaoId){
        const prefixo='check:'+regiaoId+':';
        return respostasEntrevista().filter(r=>String(r.id||'').startsWith(prefixo));
    }
    function historiaDaRegiao(plano,regiaoId){return String(plano?.hmaPorRegiao?.[regiaoId]||hmaAtual()||'');}
    // Ramo condicional (teia, 19/12/2026): pergunta com 'requer' só abre depois que uma das opções 'pergunta:opcao' foi marcada.
    function ramoAberto(q,marcadasPorPergunta){
        if(!arr(q.requer).length)return true;
        return arr(q.requer).some(chave=>{const [pid,oid]=String(chave).split(':');return arr(marcadasPorPergunta.get(pid)).includes(oid);});
    }
    // Opção restrita a uma faixa de idade ou sexo só some quando o cadastro diz o contrário; já marcada, continua visível.
    function opcaoCabe(o,perfil){
        const p=o.perfil;if(!p)return true;
        const idade=Number(perfil?.idade),sexo=perfil?.sexo;
        if(perfil?.idade!=null&&perfil.idade!==''&&Number.isFinite(idade)&&p.idade&&(idade<p.idade[0]||idade>p.idade[1]))return false;
        return !(p.sexo&&sexo&&sexo!==p.sexo);
    }
    function candidatasCheckRegiao(plano,r){
        const B=bancoCheck(),perfil=plano?.perfilPaciente||{};
        const lista=arr(B[r.id]);if(!lista.length)return [];
        const texto=historiaDaRegiao(plano,r.id);
        const salvas=new Map(respostasCheck(r.id).map(x=>[x.id,x]));
        const ativas=new Set(arr(plano?.hipoteses).filter(h=>h.regiaoId===r.id).map(h=>h.id));
        const marcadasPorPergunta=new Map();
        lista.forEach(q=>{const salva=salvas.get(idCheck(r.id,q.id));marcadasPorPergunta.set(q.id,salva?arr(salva.opcoes):opcoesDaQP(q,texto));});
        return lista.filter(q=>(!q.quando||(q.quando==='trauma'?perfil.afirmaTrauma:q.quando==='sem_trauma'?!perfil.afirmaTrauma:true))&&ramoAberto(q,marcadasPorPergunta)).map((q,ordem)=>{
            const id=idCheck(r.id,q.id),salva=salvas.get(id);
            const daQP=opcoesDaQP(q,texto);
            const marcadas=salva?arr(salva.opcoes).filter(o=>q.opcoes.some(x=>x.id===o)):daQP;
            let relevancia=0;
            q.opcoes.forEach(o=>Object.entries(o.efeitos||{}).forEach(([h,w])=>{relevancia+=ativas.has(h)?Math.abs(w):Math.abs(w)*.15;}));
            if(q.sempre)relevancia+=100;
            return {id,perguntaId:q.id,regiaoId:r.id,regiaoNome:r.nome||r.id,texto:q.texto,tipo:q.tipo,ordem:lista.indexOf(q),relevancia,ramo:arr(q.requer).length>0,
                respondida:!!salva,preenchidaPelaQP:!salva&&daQP.length>0,
                alertas:q.opcoes.filter(o=>o.alerta&&marcadas.includes(o.id)).map(o=>o.alerta),
                opcoes:q.opcoes.filter(o=>marcadas.includes(o.id)||opcaoCabe(o,perfil)).map(o=>({id:o.id,rotulo:o.rotulo,exclusiva:!!o.exclusiva,marcada:marcadas.includes(o.id),daQP:daQP.includes(o.id),efeitos:o.efeitos||{}}))};
        });
    }
    // Respostas que pertencem ao caminho atual: as de um ramo que se fechou (a escolha que o abria mudou) ficam guardadas, mas não valem.
    function respostasDoCaminho(){
        const abertas=new Map();
        return respostasEntrevista().filter(r=>{
            const m=/^check:([^:]+):(.+)$/.exec(String(r.id||''));if(!m)return true;
            const q=arr(bancoCheck()[m[1]]).find(x=>x.id===m[2]);if(!q||!arr(q.requer).length)return true;
            if(!abertas.has(m[1]))abertas.set(m[1],new Set(candidatasCheckRegiao(ultimoPlano,{id:m[1]}).map(x=>x.id)));
            return abertas.get(m[1]).has(r.id);
        });
    }
    // O que a teia já disse sobre uma hipótese: respostas que pesaram a favor e contra (somente leitura; não marca critério).
    function evidenciasDaTeia(regiaoId,hipoteseId){
        const favor=[],contra=[];
        candidatasCheckRegiao(ultimoPlano,{id:regiaoId}).forEach(q=>q.opcoes.filter(o=>o.marcada).forEach(o=>{
            const w=Number(o.efeitos?.[hipoteseId]||0);if(Math.abs(w)<.3)return;
            (w>0?favor:contra).push({pergunta:q.texto,resposta:o.rotulo});
        }));
        return {favor,contra};
    }
    function perguntasCheck(plano){
        const B=bancoCheck(),perfil=plano?.perfilPaciente||{},saida=[];
        arr(plano?.regioes).forEach(r=>{
            const lista=arr(B[r.id]);if(!lista.length)return;
            if(lista.some(q=>arr(q.requer).length)){
                const todas=candidatasCheckRegiao(plano,r);
                saida.push(...todas.filter(q=>q.respondida||q.preenchidaPelaQP||q.ramo||q.relevancia>=.6).sort((a,b)=>b.relevancia-a.relevancia||a.ordem-b.ordem).slice(0,8).sort((a,b)=>a.ordem-b.ordem));
                return;
            }
            const texto=historiaDaRegiao(plano,r.id);
            const salvas=new Map(respostasCheck(r.id).map(x=>[x.id,x]));
            const ativas=new Set(arr(plano?.hipoteses).filter(h=>h.regiaoId===r.id).map(h=>h.id));
            const candidatas=lista.filter(q=>!q.quando||(q.quando==='trauma'?perfil.afirmaTrauma:q.quando==='sem_trauma'?!perfil.afirmaTrauma:true)).map((q,ordem)=>{
                const id=idCheck(r.id,q.id),salva=salvas.get(id);
                const daQP=opcoesDaQP(q,texto);
                const marcadas=salva?arr(salva.opcoes).filter(o=>q.opcoes.some(x=>x.id===o)):daQP;
                // relevância: quanto as opções mexem nas hipóteses ativas do caso
                let relevancia=0;
                q.opcoes.forEach(o=>Object.entries(o.efeitos||{}).forEach(([h,w])=>{relevancia+=ativas.has(h)?Math.abs(w):Math.abs(w)*.15;}));
                if(q.sempre)relevancia+=100;
                return {id,perguntaId:q.id,regiaoId:r.id,regiaoNome:r.nome||r.id,texto:q.texto,tipo:q.tipo,ordem,relevancia,
                    respondida:!!salva,preenchidaPelaQP:!salva&&daQP.length>0,
                    alertas:q.opcoes.filter(o=>o.alerta&&marcadas.includes(o.id)).map(o=>o.alerta),
                    opcoes:q.opcoes.map(o=>({id:o.id,rotulo:o.rotulo,exclusiva:!!o.exclusiva,marcada:marcadas.includes(o.id),daQP:daQP.includes(o.id)}))};
            });
            const escolhidas=candidatas.filter(q=>q.respondida||q.preenchidaPelaQP||q.relevancia>=.6)
                .sort((a,b)=>b.relevancia-a.relevancia||a.ordem-b.ordem).slice(0,6).sort((a,b)=>a.ordem-b.ordem);
            saida.push(...escolhidas);
        });
        return saida;
    }
    /* ---------- Teia de decisão (19/12/2026) ----------
       Uma pergunta por vez: a próxima é a que mais SEPARA as hipóteses ainda em disputa (efeitos diferentes entre elas).
       Cada resposta reordena as hipóteses, pode abrir um ramo ('requer') e descartar outras. O caminho FECHA quando uma
       hipótese se destaca, quando nenhuma pergunta restante separa as candidatas ou após o limite de passos; ao fechar,
       entrega o direcionamento: hipótese principal, diferenciais que restaram, testes ortopédicos e conduta. */
    const TEIA_MARGEM=1.2,TEIA_MAX_PASSOS=10,TEIA_MIN_SEPARACAO=.35,TEIA_MIN_EVIDENCIA=1.5;
    // Antecipação: uma opção que abre um ramo decisivo vale pelo que o ramo pode separar (um passo à frente).
    function efeitosComRamo(regiaoId,perguntaId,o){
        const lista=arr(bancoCheck()[regiaoId]),chave=perguntaId+':'+o.id,ef={...(o.efeitos||{})};
        lista.filter(r=>arr(r.requer).includes(chave)).forEach(r=>arr(r.opcoes).forEach(x=>Object.entries(x.efeitos||{}).forEach(([h,w])=>{if(w>0)ef[h]=Math.max(Number(ef[h]||0),w*.6);})));
        return ef;
    }
    function separacaoPergunta(q,candidatas){
        if(q.regiaoId)q={...q,opcoes:arr(q.opcoes).map(o=>({...o,efeitos:efeitosComRamo(q.regiaoId,q.perguntaId,o)}))};
        if(!candidatas.length)return arr(q.opcoes).reduce((s,o)=>s+Object.values(o.efeitos||{}).reduce((a,w)=>a+Math.abs(w),0),0)*.1;
        let total=0;
        arr(q.opcoes).forEach(o=>{const v=candidatas.map(h=>Number(o.efeitos?.[h]||0));total+=Math.max(...v)-Math.min(...v);});
        // exploração: a pergunta também vale se pode trazer para a disputa uma condição que ainda não está entre as primeiras
        // (ex.: pé caído → neuropatia fibular), enquanto nenhuma hipótese se destacou.
        let explora=0;arr(q.opcoes).forEach(o=>Object.entries(o.efeitos||{}).forEach(([h,w])=>{if(!candidatas.includes(h)&&w>0)explora=Math.max(explora,w);}));
        return total/Math.max(1,Math.sqrt(arr(q.opcoes).length))+explora*.35;
    }
    // Resposta que caracteriza uma condição (maior efeito da opção, a partir de TEIA_DECISIVA, numa pergunta de detalhe).
    // Vale mais que a soma de respostas genéricas e mantém a condição entre as finalistas.
    const TEIA_DECISIVA=1.2,TEIA_REFORCO=.6;
    function condicoesDecisivas(o){const ef=Object.entries(o?.efeitos||{}).map(([h,w])=>[h,Number(w)||0]),max=Math.max(0,...ef.map(x=>x[1]));return max>=TEIA_DECISIVA?ef.filter(x=>x[1]===max).map(x=>x[0]):[];}
    function teiaRegiao(plano,r){
        const todas=candidatasCheckRegiao(plano,r);if(!todas.length)return null;
        // Pontuação própria da teia: TODAS as condições que as perguntas da região movem (não só as que passaram do limiar do plano):
        // base do plano (quando a hipótese já existe) + efeito das respostas e marcações da queixa (QP vale metade).
        const hipReg=new Map(arr(plano?.hipoteses).filter(h=>h.regiaoId===r.id&&!h.origemEntrevista).map(h=>[h.id,h]));
        const pool=new Map();
        const somar=(id,w)=>pool.set(id,(pool.get(id)||0)+w);
        todas.forEach(q=>q.opcoes.forEach(o=>Object.keys(o.efeitos).forEach(id=>{if(!pool.has(id))pool.set(id,0);})));
        hipReg.forEach((h,id)=>somar(id,Math.min(3,Number(h.prioridadeOrdenacao||0))*.6));
        todas.filter(q=>q.respondida||q.preenchidaPelaQP).forEach(q=>q.opcoes.filter(o=>o.marcada).forEach(o=>Object.entries(o.efeitos).forEach(([id,w])=>somar(id,Number(w)*(q.respondida?1:.5)))));
        const decisivas=new Set();
        todas.filter(q=>q.ramo&&q.respondida).forEach(q=>q.opcoes.filter(o=>o.marcada).forEach(o=>condicoesDecisivas(o).forEach(id=>{somar(id,Number(o.efeitos[id])*TEIA_REFORCO);decisivas.add(id);})));
        const ranking=[...pool.entries()].map(([id,score])=>{const h=hipReg.get(id);return {id,nome:nomeCurto(h?.nome||nomeCondicao(r.id,id)),score,testes:h?arr(h.testes):testesCondicao(r.id,id)};})
            .sort((a,b)=>b.score-a.score);
        const emDisputa=ranking.slice(0,4).map(h=>h.id);
        // ordem do caminho = ordem em que as respostas foram registradas; marcações da QP entram antes como ponto de partida
        const ordemResp=respostasCheck(r.id).map(x=>x.id);
        const respondidas=todas.filter(q=>q.respondida).sort((a,b)=>ordemResp.indexOf(a.id)-ordemResp.indexOf(b.id));
        const daQueixa=todas.filter(q=>q.preenchidaPelaQP);
        const caminho=[...daQueixa.map(q=>({...q,origemPasso:'queixa'})),...respondidas.map(q=>({...q,origemPasso:'entrevista'}))].map(q=>({
            id:q.id,perguntaId:q.perguntaId,pergunta:q.texto,origem:q.origemPasso,alertas:q.alertas,
            respostas:q.opcoes.filter(o=>o.marcada).map(o=>o.rotulo),
            // o que essa escolha fez: hipóteses reforçadas e enfraquecidas
            reforcou:uniq(q.opcoes.filter(o=>o.marcada).flatMap(o=>Object.entries(o.efeitos).filter(([,w])=>w>=.6).map(([h])=>h))),
            enfraqueceu:uniq(q.opcoes.filter(o=>o.marcada).flatMap(o=>Object.entries(o.efeitos).filter(([,w])=>w<=-.4).map(([h])=>h)))}));
        const abertas=todas.filter(q=>!q.respondida&&!q.preenchidaPelaQP);
        const pontuadas=abertas.map(q=>({q,sep:separacaoPergunta(q,emDisputa)+(q.ramo?.6:0)+(q.relevancia>=100?50:0)})).sort((a,b)=>b.sep-a.sep||a.q.ordem-b.q.ordem);
        const passos=caminho.length,lider=ranking[0],vice=ranking[1];
        const destacada=!!lider&&lider.score>=1.5&&(!vice||lider.score-vice.score>=TEIA_MARGEM)&&passos>=2;
        const semSeparacao=!pontuadas.length||pontuadas[0].sep<TEIA_MIN_SEPARACAO;
        // Só fecha por destaque se NENHUMA resposta possível às perguntas abertas tira o líder do 1º lugar.
        // Duas respostas favoráveis seguidas (das perguntas ainda abertas, com seus ramos) conseguiriam tirar o líder do 1º lugar?
        const viraDisputa=!!lider&&ranking.slice(1,10).some(h=>{
            const ganhos=abertas.map(q=>Math.max(0,...q.opcoes.map(o=>{const ef=efeitosComRamo(r.id,q.perguntaId,o);return Number(ef[h.id]||0)-Number(ef[lider.id]||0);}))).sort((x,y)=>y-x);
            return h.score+(ganhos[0]||0)+(ganhos[1]||0)>=lider.score;});
        // Cada escolha abre um caminho: um ramo aberto por resposta precisa ser percorrido antes de fechar (exceto no limite de passos).
        const ramoPendente=abertas.some(q=>q.ramo&&separacaoPergunta(q,emDisputa)>=TEIA_MIN_SEPARACAO*.5);
        const fechada=passos>=1&&((!ramoPendente&&((destacada&&!viraDisputa)||semSeparacao))||passos>=TEIA_MAX_PASSOS);
        const proxima=fechada?null:(pontuadas[0]?.q||null);
        const descartadas=uniq(caminho.flatMap(p=>p.enfraqueceu)).filter(id=>!ranking.slice(0,2).some(h=>h.id===id)).map(id=>({id,nome:nomeCondicao(r.id,id)}));
        let direcionamento=null;
        if(fechada&&lider&&lider.score>=TEIA_MIN_EVIDENCIA){
            const finais=uniq([lider,...ranking.filter(h=>h!==lider&&h.score>0&&decisivas.has(h.id)),...ranking.filter(h=>h!==lider&&lider.score-h.score<TEIA_MARGEM)]).slice(0,3).sort((a,b)=>b.score-a.score);
            const seg=arr(plano?.exame?.seguranca);
            const alertasCaminho=uniq(caminho.flatMap(p=>arr(p.alertas)));
            // Critério de exclusão não é algo a examinar.
            const testes=uniq(finais.flatMap(h=>h.testes)).filter(t=>!/^ausencia de outr/.test(n(t))).slice(0,8);
            // Encaminhar é propriedade da condição, não de uma palavra no texto do alerta.
            const destino=destinoEncaminhamento(lider.id);
            const urgente=!!destino||seg.some(x=>/urgente/i.test(x.titulo))||alertasCaminho.some(a=>/urgente|encaminh|imediat/i.test(a));
            // Só quando nenhuma resposta caracterizou a hipótese principal.
            const descartar=decisivas.has(lider.id)?[]:naoEsclarecidas(todas,r.id,finais.map(h=>h.id));
            const outras=ranking.filter(h=>h.score>0&&!finais.includes(h)).slice(0,2).map(h=>h.nome);
            direcionamento={
                motivo:destacada?'hipótese destacada':passos>=TEIA_MAX_PASSOS?'limite de perguntas':'perguntas restantes não diferenciam',
                principal:{id:lider.id,nome:lider.nome},
                diferenciais:finais.slice(1).map(h=>({id:h.id,nome:h.nome})),
                testes,
                alertas:[...seg.map(x=>x.titulo),...alertasCaminho],
                descartar,
                conduta:urgente?'Encaminhar para '+(destino||'avaliação médica')+' antes de testes provocativos.':
                    descartar.length?'Antes de tratar, descartar '+descartar.map(h=>h.nome.replace(/ — .*/,'')).join('; ')+'.':
                    finais.length>1?'Começar pelos testes que separam '+finais.map(h=>h.nome).join(' e ')+'.':
                    outras.length?'Se os testes forem negativos, examinar também '+outras.join(' e ')+'.':
                    'Se os testes forem negativos, rever na entrevista o local da dor, o início e os fatores de piora.'};
        }else if(fechada){
            // Respostas vagas ("não sei") não autorizam apontar uma condição: triagem geral com as hipóteses que ainda pontuam.
            const triagem=ranking.filter(h=>h.score>0).slice(0,3);
            direcionamento={motivo:'sem hipótese suficiente',principal:null,diferenciais:triagem.map(h=>({id:h.id,nome:h.nome})),testes:uniq(triagem.flatMap(h=>arr(h.testes).slice(0,2))).slice(0,6),alertas:arr(plano?.exame?.seguranca).map(x=>x.titulo),conduta:'Completar local exato, início e fatores de piora, ou fazer a triagem da região.'};
        }
        return {regiaoId:r.id,regiaoNome:r.nome||r.id,estado:fechada?'fechada':'aberta',caminho,atual:proxima,
            restantes:pontuadas.filter(x=>x.sep>=TEIA_MIN_SEPARACAO).length,
            ranking:ranking.slice(0,4).map(h=>({id:h.id,nome:h.nome,score:Math.round(h.score*100)/100})),
            descartadas,direcionamento,outras:abertas.filter(q=>q!==proxima)};
    }
    function destinoEncaminhamento(id){return window.KineSysEntrevistaClinica?.encaminhar?.[id]||'';}
    // "Nenhuma destas" numa pergunta de detalhe não é negativa: a condição que exige encaminhamento e que só aquela
    // pergunta distinguiria continua a descartar.
    function naoEsclarecidas(perguntas,regiaoId,jaListadas){
        const E=window.KineSysEntrevistaClinica;
        const ids=perguntas.filter(q=>q.ramo&&q.respondida&&q.opcoes.some(o=>o.marcada&&o.id==='nao_sabe'))
            .flatMap(q=>q.opcoes.flatMap(o=>condicoesDecisivas(o)));
        return uniq(ids).filter(id=>(E?.encaminhar?.[id]||arr(E?.descartar).includes(id))&&!jaListadas.includes(id)).slice(0,3)
            .map(id=>({id,nome:nomeCurto(nomeCondicao(regiaoId,id))}));
    }
    function nomeCondicao(regiaoId,id){
        try{const reg=banco()?.[regiaoId];const it=[...arr(reg?.clusters),...arr(reg?.diferenciais)].find(x=>x?.id===id);return it?.nome||id;}catch(e){return id;}
    }
    function testesCondicao(regiaoId,id){
        try{const reg=banco()?.[regiaoId];const it=[...arr(reg?.clusters),...arr(reg?.diferenciais)].find(x=>x?.id===id);return arr(it?.testes).map(t=>typeof t==='string'?t:(t?.nome||t?.teste||'')).filter(Boolean);}catch(e){return [];}
    }
    // Adiado só quando nenhuma hipótese da região pode pedir o teste agora.
    function testeAdiado(texto,regiaoId,plano){
        const donas=arr(plano?.hipoteses).filter(h=>h.regiaoId===regiaoId&&arr(h.testes).some(t=>n(t)===n(texto))),api=window.KineSysPosOperatorio;
        return !!api&&(donas.length?donas.every(h=>api.motivo(texto,regiaoId,h.id,plano)):!!api.motivo(texto,regiaoId,'',plano));
    }
    function teia(plano){return arr(plano?.regioes).map(r=>teiaRegiao(plano,r)).filter(Boolean);}
    // Efeito das respostas marcadas na prioridade de uma hipótese.
    function scoreRespostasCheck(itemId,regiaoId,historia){
        const lista=arr(bancoCheck()[regiaoId]);if(!lista.length)return {score:0,contrib:[]};
        let score=0;const contrib=[];
        // Resposta de um ramo que se fechou (o profissional trocou a resposta que o abria) não pontua mais.
        const marcadasPorPergunta=new Map(),salvas=new Map(respostasCheck(regiaoId).map(x=>[x.id,x]));
        lista.forEach(q=>{const sv=salvas.get(idCheck(regiaoId,q.id));marcadasPorPergunta.set(q.id,sv?arr(sv.opcoes):opcoesDaQP(q,historia));});
        respostasCheck(regiaoId).forEach(r=>{
            const q=lista.find(x=>idCheck(regiaoId,x.id)===r.id);if(!q||!ramoAberto(q,marcadasPorPergunta))return;
            const daQP=opcoesDaQP(q,historia);
            arr(r.opcoes).forEach(oid=>{
                const o=q.opcoes.find(x=>x.id===oid);const w=Number(o?.efeitos?.[itemId]||0);
                if(!o||!w)return;
                const peso=daQP.includes(oid)?w*.5:w;score+=peso;
                contrib.push((w<0?'menos compatível: ':'')+(daQP.includes(oid)?'queixa: ':'entrevista: ')+o.rotulo.toLowerCase());
            });
        });
        return {score:Math.max(-2.5,Math.min(2.5,score)),contrib};
    }
    function registrarCheck(pergunta,opcoes,contexto){
        const api=window.KineSysContextoAnamnese;if(!api?.registrarRadar)return false;
        if(!opcoes.length)return !!api.excluirRadar?.(pergunta.id,contexto);
        const rotulos=pergunta.opcoes.filter(o=>opcoes.includes(o.id)).map(o=>o.rotulo);
        return api.registrarRadar({id:pergunta.id,pergunta:pergunta.texto+' ('+pergunta.regiaoNome+')',resposta:rotulos.join('; '),opcoes,contexto,tipo:'anamnese',regiaoId:pergunta.regiaoId});
    }

    function renderEntrevista(plano,host,rascunho){
        const api=window.KineSysContextoAnamnese;
        if(!api?.registrarRadar||!host)return;
        const contexto=contextoEntrevista(),registros=respostasEntrevista();
        const respondidas=new Set(registros.map(r=>r.id));
        const perguntas=perguntasEntrevista(plano);
        const atual=perguntas.find(p=>!respondidas.has(p.id));
        const checks=perguntasCheck(plano);
        if(!perguntas.length&&!registros.length&&!checks.length)return;
        const concluidas=perguntas.filter(p=>respondidas.has(p.id)).length+checks.filter(q=>q.respondida||q.preenchidaPelaQP).length;
        // (teia: o progresso por região aparece no próprio caminho)
        const totalPerguntas=perguntas.length+checks.length;
        const registrosTexto=registros.filter(r=>!String(r.id||'').startsWith('check:'));
        const multiRegiao=uniq(checks.map(q=>q.regiaoId)).length>1;
        const teias=teia(plano);
        const fieldset=(q,extraClasse)=>'<fieldset class="ks30-check-pergunta'+(q.respondida?' is-respondida':'')+(extraClasse?' '+extraClasse:'')+'" data-check="'+esc(q.id)+'">'+
                '<legend>'+esc(q.texto)+(multiRegiao?' <span class="ks30-check-regiao">'+esc(q.regiaoNome)+'</span>':'')+(q.tipo==='multipla'?' <small>mais de uma</small>':'')+'</legend>'+
                '<div class="ks30-check-opcoes" role="group">'+q.opcoes.map(o=>
                    '<button type="button" class="ks30-check-opcao'+(o.daQP&&!q.respondida?' is-qp':'')+'" data-opcao="'+esc(o.id)+'" aria-pressed="'+(o.marcada?'true':'false')+'">'+
                    esc(o.rotulo)+(o.daQP&&!q.respondida?'<span class="ks30-check-tag">QP</span>':'')+'</button>').join('')+'</div>'+
                arr(q.alertas).map(a=>'<p class="ks30-check-alerta" role="alert">'+esc(a)+'</p>').join('')+
            '</fieldset>';
        if(teiaEditando&&!teias.some(t=>t.caminho.some(p=>p.id===teiaEditando)))teiaEditando='';
        const todasTeia=teias.flatMap(t=>[t.atual,...t.outras].filter(Boolean));
        const blocoTeia=teias.length?'<div class="ks30-check ks30-teia" aria-label="Teia de decisão">'+teias.map(t=>{
            const editar=teiaEditando&&t.caminho.some(p=>p.id===teiaEditando)?candidatasCheckRegiao(plano,{id:t.regiaoId,nome:t.regiaoNome}).find(q=>q.id===teiaEditando):null;
            const atual=editar||t.atual;
            const max=Math.max(1,...t.ranking.map(h=>h.score));
            return '<section class="ks30-teia-regiao" data-teia-regiao="'+esc(t.regiaoId)+'">'+
                '<header class="ks30-teia-cab"><strong>Respostas'+(multiRegiao?' — '+esc(t.regiaoNome):'')+'</strong><span class="ks30-teia-estado is-'+t.estado+'">'+(t.estado==='fechada'?'Concluída':'Pergunta '+(t.caminho.length+1))+'</span></header>'+
                (t.caminho.length?'<ol class="ks30-teia-caminho" aria-label="Escolhas feitas">'+t.caminho.map(p=>
                    '<li class="'+(p.id===teiaEditando?'is-editando':'')+'"><button type="button" data-teia-voltar="'+esc(p.id)+'" title="Reabrir esta pergunta">'+
                    '<span class="ks30-teia-q">'+esc(p.pergunta)+'</span><span class="ks30-teia-r">'+esc(p.respostas.join(', ')||'—')+(p.origem==='queixa'?' <span class="ks30-check-tag">QP</span>':'')+'</span></button></li>').join('')+'</ol>':'')+
                (t.ranking.some(h=>h.score>0)?'<ul class="ks30-teia-ranking" aria-label="Hipóteses em disputa">'+t.ranking.filter(h=>h.score>0).slice(0,4).map((h,i)=>
                    '<li class="'+(i===0?'is-lider':'')+'"><span>'+esc(h.nome)+'</span><meter min="0" max="'+max.toFixed(2)+'" value="'+Math.max(0,h.score).toFixed(2)+'"></meter></li>').join('')+'</ul>':'')+
                (t.descartadas.length?'<p class="ks30-teia-descartadas">Menos prováveis: '+t.descartadas.slice(0,6).map(d=>'<s>'+esc(d.nome)+'</s>').join(' · ')+'</p>':'')+
                (atual?fieldset(atual,'is-atual'):'')+(editar?'<button type="button" class="btn-secondary ks30-teia-pronto" data-teia-pronto>Concluir correção</button>':'')+
                (t.estado==='fechada'&&t.direcionamento&&!editar?(()=>{const d=t.direcionamento,adiados=d.testes.filter(x=>testeAdiado(x,t.regiaoId,plano)),agora=d.testes.filter(x=>!adiados.includes(x));return '<div class="ks30-teia-direcao" role="status">'+
                    '<h4>Direção do exame</h4>'+
                    (d.principal?'<p class="ks30-teia-principal">'+esc(d.principal.nome)+'</p>':'')+
                    (!d.principal?'<p class="ks30-teia-principal">História insuficiente para direcionar</p>':'')+(d.diferenciais.length?'<p class="ks30-teia-dif">'+(d.principal?'Diferenciais: ':'Considerar: ')+d.diferenciais.map(x=>esc(x.nome)).join(' · ')+'</p>':'')+
                    (d.alertas.length?d.alertas.map(a=>'<p class="ks30-check-alerta" role="alert">'+esc(a)+'</p>').join(''):'')+
                    (agora.length?'<p class="ks30-teia-sub">'+(d.principal?'Examinar':'Triagem da região')+'</p><ol class="ks30-teia-testes">'+agora.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ol>':'')+
                    (adiados.length?'<p class="ks30-teia-sub">'+(adiados.length===1?'1 teste adiado':adiados.length+' testes adiados')+' pelo pós-operatório</p>':'')+
                    '<p class="ks30-teia-conduta">'+esc(d.conduta)+'</p></div>';})():'')+
                (t.outras.length?'<details class="ks30-teia-outras"><summary>Outras perguntas da região ('+t.outras.length+')</summary>'+t.outras.map(q=>fieldset(q)).join('')+'</details>':'')+
            '</section>';}).join('')+'</div>':'';
        const blocoCheck=(!teias.length&&checks.length)?'<div class="ks30-check" aria-label="Perguntas dirigidas">'+
            (checks.some(q=>q.preenchidaPelaQP)?'<p class="ks30-check-legenda"><span class="ks30-check-tag">QP</span> marcado a partir da queixa. Toque para corrigir.</p>':'')+
            checks.map(q=>'<fieldset class="ks30-check-pergunta'+(q.respondida?' is-respondida':'')+'" data-check="'+esc(q.id)+'">'+
                '<legend>'+esc(q.texto)+(multiRegiao?' <span class="ks30-check-regiao">'+esc(q.regiaoNome)+'</span>':'')+(q.tipo==='multipla'?' <small>mais de uma</small>':'')+'</legend>'+
                '<div class="ks30-check-opcoes" role="group">'+q.opcoes.map(o=>
                    '<button type="button" class="ks30-check-opcao'+(o.daQP&&!q.respondida?' is-qp':'')+'" data-opcao="'+esc(o.id)+'" aria-pressed="'+(o.marcada?'true':'false')+'">'+
                    esc(o.rotulo)+(o.daQP&&!q.respondida?'<span class="ks30-check-tag">QP</span>':'')+'</button>').join('')+'</div>'+
                q.alertas.map(a=>'<p class="ks30-check-alerta" role="alert">'+esc(a)+'</p>').join('')+
            '</fieldset>').join('')+'</div>':'';
        const secao=document.createElement('section');
        secao.id='ks30_entrevista';
        secao.className='ks30-entrevista';
        secao.setAttribute('aria-label','Entrevista clínica');
        secao.dataset.perguntaId=atual?.id||'';
        secao.contextoEntrevista=contexto;
        const pendentesSeguranca=registros.filter(r=>{
            if(r.tipo!=='seguranca')return false;
            const resposta=n(r.resposta);
            return !/^(nao\b|nega\b|sem\b|nenhum\b|nenhuma\b)/.test(resposta)||/^nao (investigad|sei\b|lembro\b|tenho certeza\b)/.test(resposta);
        });
        const historico=registrosTexto.length?'<details><summary>Respostas registradas ('+registrosTexto.length+')</summary><div class="ks30-entrevista-historico">'+registrosTexto.map(r=>
            '<div><strong>'+esc(r.pergunta)+'</strong><p>'+esc(r.resposta)+'</p><button type="button" data-radar-excluir="'+registros.indexOf(r)+'" class="btn-link-compacto">Revisar</button></div>').join('')+'</div></details>':'';
        secao.innerHTML='<div class="ks30-entrevista-cabecalho"><h3>Entrevista clínica</h3><span>'+concluidas+' de '+totalPerguntas+'</span></div>'+
            '<progress class="ks30-entrevista-progresso" aria-label="Perguntas registradas" max="'+Math.max(1,totalPerguntas)+'" value="'+concluidas+'"></progress>'+
            (pendentesSeguranca.length?'<p role="alert">'+pendentesSeguranca.length+(pendentesSeguranca.length===1?' resposta de segurança a revisar':' respostas de segurança a revisar')+'</p>':'')+
            blocoTeia+blocoCheck+
            (atual?(checks.length?'<p class="ks30-check-subtitulo">Complementares</p>':'')+'<label for="ks30_resposta_radar"><strong>'+esc(atual.texto)+'</strong></label>'+
            (atual.origem==='seguranca'?'<div class="ks30-entrevista-opcoes" aria-label="Respostas rápidas de segurança"><button type="button" data-radar-opcao="Sim.">Sim</button><button type="button" data-radar-opcao="Não.">Não</button><button type="button" data-radar-opcao="Não sei">Não sei</button></div>':'')+
            '<textarea id="ks30_resposta_radar" rows="2" placeholder="Resposta do paciente"></textarea>'+
            '<div class="ks30-entrevista-acoes"><button type="button" class="btn-primary" data-radar-registrar>Registrar resposta</button>'+
            '<button type="button" class="btn-secondary" data-radar-pular>Não investigado</button></div>'+
            '':
            (checks.length?'':''))+historico;
        host.prepend(secao);
        posicionarModelo03(secao);
        if(atual){
            if(rascunho?.perguntaId===atual.id&&rascunho.contexto===contexto){
                const campo=secao.querySelector('#ks30_resposta_radar');
                campo.value=rascunho.valor;
                if(rascunho.focado){campo.focus({preventScroll:true});campo.setSelectionRange(rascunho.inicio,rascunho.fim);}
            }
            const salvar=(pular)=>{
                const resposta=pular?'Não investigado':String(secao.querySelector('#ks30_resposta_radar')?.value||'').trim();
                if(!resposta)return;
                if(api.registrarRadar({id:atual.id,pergunta:atual.texto,resposta,contexto,tipo:atual.origem==='seguranca'?'seguranca':'anamnese',regiaoId:atual.regiaoId||((plano.regioes||[]).length===1?plano.regioes[0].id:'')})){
                    atualizar(true);
                }
            };
            secao.querySelector('[data-radar-registrar]').addEventListener('click',()=>salvar(false));
            secao.querySelector('[data-radar-pular]').addEventListener('click',()=>salvar(true));
            secao.querySelectorAll('[data-radar-opcao]').forEach(botao=>botao.addEventListener('click',()=>{
                secao.querySelector('#ks30_resposta_radar').value=botao.dataset.radarOpcao;
                salvar(false);
            }));
        }
        secao.querySelectorAll('[data-teia-pronto]').forEach(b=>b.addEventListener('click',()=>{teiaEditando='';atualizar(true);}));
        secao.querySelectorAll('[data-teia-voltar]').forEach(b=>b.addEventListener('click',()=>{teiaEditando=teiaEditando===b.dataset.teiaVoltar?'':b.dataset.teiaVoltar;atualizar(true);}));
        secao.querySelectorAll('.ks30-check-pergunta').forEach(fs=>{
            const q=checks.find(x=>x.id===fs.dataset.check)||todasTeia.find(x=>x.id===fs.dataset.check)||teias.flatMap(t=>candidatasCheckRegiao(plano,{id:t.regiaoId,nome:t.regiaoNome})).find(x=>x.id===fs.dataset.check);if(!q)return;
            fs.querySelectorAll('[data-opcao]').forEach(botao=>botao.addEventListener('click',()=>{
                const oid=botao.dataset.opcao,opcao=q.opcoes.find(o=>o.id===oid);
                let marcadas=q.opcoes.filter(o=>o.marcada).map(o=>o.id);
                if(q.tipo==='unica')marcadas=marcadas.includes(oid)&&q.respondida?[]:[oid];
                else if(marcadas.includes(oid))marcadas=marcadas.filter(x=>x!==oid);
                else marcadas=opcao?.exclusiva?[oid]:[...marcadas.filter(x=>!q.opcoes.find(o=>o.id===x)?.exclusiva),oid];
                if(registrarCheck(q,marcadas,contexto)){if(teiaEditando===q.id&&q.tipo==='unica')teiaEditando='';atualizar(true);}
            }));
        });
        secao.querySelectorAll('[data-radar-excluir]').forEach(b=>b.addEventListener('click',()=>{
            const r=registros[Number(b.dataset.radarExcluir)];
            if(r&&api.excluirRadar?.(r.id,contexto))atualizar(true);
        }));
    }

    // Prioridades do mesmo caso sem as condições negadas; null quando nada foi negado.
    function prioridadesSemNegadas(){
        if(ignorarNegadas)return null;
        const textos=[hmaDigitada(),...queixasDaAvaliacao().flatMap(q=>[q.texto,q.historia])];
        if(!textos.some(t=>t&&semCondicoesNegadas(t)!==String(t).trim()))return null;
        ignorarNegadas=true;
        try{return new Map(arr(gerarPlano()?.hipoteses).map(h=>[chaveHipotese(h),h]));}
        finally{ignorarNegadas=false;}
    }
    function gerarPlano(){
        const semNegadas=prioridadesSemNegadas();
        window.KineSysEvidenceProfiles?.instalarBanco(banco());
        window.KineSysCondicoesAmpliadas?.instalarBanco(banco());
        const pacienteId=String(document.getElementById('select_paciente_precadastro')?.value||
            (typeof pacienteAtualId!=='undefined'?pacienteAtualId:'')||document.getElementById('paciente_nome')?.value||'').trim();
        if(pacienteId&&pacienteDasHipoteses&&pacienteId!==pacienteDasHipoteses){
            hipotesesAdicionadas.clear();hipotesesDescartadas.clear();catalogoHipoteses=[];
        }
        if(pacienteId)pacienteDasHipoteses=pacienteId;
        const contexto=contextoAtual(), historiaOriginal=hmaAtual();
        const queixas=vincularQueixas(queixasDaAvaliacao(),historiaOriginal);
        const relatosAdicionais=respostasEntrevista()
            .filter(r=>!String(r.id||'').startsWith('check:'))
            .filter(r=>r.regiaoId||queixas.length<=1)
            .map(r=>String(r.resposta||'').trim())
            .filter(t=>t.length>=8&&!/^(sim|n[aã]o|talvez|n[aã]o investigado|n[aã]o sei)$/i.test(t));
        const hma=relatosAdicionais.length||queixas.length
            ? combinarRelatos([historiaOriginal,...queixas.flatMap(q=>[q.texto,q.historia]),...relatosAdicionais])
            : historiaOriginal;
        const hmaResultado=analisarHistoria(contexto,hma);
        if(!hmaResultado||hma.length<5){
            ultimoPlano={versao:VERSION,geradoEm:new Date().toISOString(),insuficiente:true,hmaResultado,contexto,regioes:[],hipoteses:[],exame:{seguranca:[],modificadores:[],clusters:[],testesPrioritarios:[],criteriosPrioritarios:[],analises:[]}};
            return ultimoPlano;
        }
        const semantica=window.KineSysSemanticGraph?.analisar(hma),hmaPorRegiao={},leiturasPorRegiao={},contextoIrradiacaoPorRegiao={};
        const regioes=inferirRegioes(hmaResultado,contexto,hma,semantica);
        const principal=queixas.find(q=>q.principal);
        if(principal?.regiaoId){
            const i=regioes.findIndex(r=>r.id===principal.regiaoId);
            if(i>0)regioes.unshift(...regioes.splice(i,1));
        }
        const origensExplicitas=window.KineSysSemanticGraph?.entidades(String(contexto.origemIrradiacao||'').replace(/_/g,' ')).map(e=>e.regiaoId)||[];
        regioes.forEach(r=>{
            if(!semantica){hmaPorRegiao[r.id]=hma;leiturasPorRegiao[r.id]=hmaResultado;contextoIrradiacaoPorRegiao[r.id]={origemIrradiacao:contexto.origemIrradiacao||'',irradiacao:contexto.irradiacao||''};return;}
            contextoIrradiacaoPorRegiao[r.id]=origensExplicitas.includes(r.id)?{origemIrradiacao:contexto.origemIrradiacao||'',irradiacao:contexto.irradiacao||''}:{origemIrradiacao:'',irradiacao:''};
            hmaPorRegiao[r.id]=window.KineSysSemanticGraph.porRegiao(semantica,r.id).map(f=>f.compartilhado?f.proposicoes.filter(p=>p.estado!=='indeterminado').map(p=>`${p.estado==='negado'?'Nega':'Refere'} ${p.termo||p.conceito} ${p.contextoLocal||p.local||r.nome}${p.lado?' '+p.lado:''}`).join('. '):f.texto).join('. ');
            const daRegiao=queixas.filter(q=>q.regiaoId===r.id);
            if(daRegiao.length===1){
                const [q]=daRegiao;
                const complementos=[q.historia,...q.trechos].filter(t=>t&&!n(hmaPorRegiao[r.id]).includes(n(t)));
                if(complementos.length)hmaPorRegiao[r.id]=combinarRelatos([hmaPorRegiao[r.id],...complementos]);
            }
            // Região única cuja história ficou vazia (ex.: "formigamento nos 3 primeiros dedos": "dedos" não diz se é mão ou pé): usa o relato inteiro.
            if(!n(hmaPorRegiao[r.id])&&regioes.length===1)hmaPorRegiao[r.id]=hma;
            // Gestação é contexto do corpo todo: não se perde ao separar o relato por região (21/12/2026).
            if(/gr[aá]vida|gestante|gravidez|gesta[cç][aã]o/i.test(hma)&&!/(?:nega|n[aã]o (?:estou|est[aá]|sou|é|e)|sem)\s+(?:\S+\s+){0,2}(?:gr[aá]vida|gestante|gravidez|gesta[cç][aã]o)/i.test(hma)&&!/gestante/i.test(hmaPorRegiao[r.id]||''))hmaPorRegiao[r.id]=combinarRelatos([hmaPorRegiao[r.id],'Gestante.']);
            leiturasPorRegiao[r.id]=analisarHistoria({...contexto,...contextoIrradiacaoPorRegiao[r.id]},hmaPorRegiao[r.id])||{sinais:[],diferenciais:[],lacunas:[]};
        });
        const contextoDaRegiao=r=>semantica?{...contexto,hmaRegional:hmaPorRegiao[r.id],...contextoIrradiacaoPorRegiao[r.id]}:contexto;
        const multiplasNaRegiao=new Set(regioes.filter(r=>queixas.filter(q=>q.regiaoId===r.id).length>1).map(r=>r.id));
        // QP sem história não gera hipótese — exceto quando o profissional já marcou respostas no check da região (19/12/2026).
        const semHistoria=new Set(queixas.filter(q=>q.regiaoId&&!temHistoriaDaQueixa(q)&&!historiaOriginal&&!respostasCheck(q.regiaoId).length).map(q=>q.regiaoId));
        const individuais=new Map();
        for(const q of queixas){
            const regiao=regioes.find(r=>r.id===q.regiaoId);
            const historia=combinarRelatos([q.historia,...q.trechos]);
            if(!regiao||!temHistoriaDaQueixa(q))continue;
            const texto=combinarRelatos([q.texto,historia]);
            const local={...contexto,hmaRegional:texto,origemIrradiacao:'',irradiacao:'',mecanismo:'',fatoresPiora:[],eva:null};
            const leitura=analisarHistoria(local,texto);
            if(leitura)individuais.set(q.id,candidatosRegiao(regiao,local,leitura));
        }
        const candidatosIndividuais=regiaoId=>queixas.filter(q=>q.regiaoId===regiaoId).flatMap(q=>individuais.get(q.id)||[]);
        const hipoteses=regioes.flatMap(r=>multiplasNaRegiao.has(r.id)
            ? candidatosIndividuais(r.id)
            : candidatosRegiao(r,contextoDaRegiao(r),leiturasPorRegiao[r.id],false,hmaResultado.raciocinio)).sort((a,b)=>b.prioridadeOrdenacao-a.prioridadeOrdenacao);
        const modificadores=modificadoresContextuais(contexto);
        const exame=construirExame(hipoteses,hmaResultado,modificadores);
        let planoGerado={
            versao:VERSION,
            geradoEm:new Date().toISOString(),
            insuficiente:false,
            fonteHMA:String(hmaResultado?.versaoMotor||window.KINESYS_HMA_ENGINE_VERSION||''),
            contextoResumo:{idade:contexto?.idade||null,sexo:contexto?.sexo||'',ocupacao:contexto?.ocupacao||'',esporte:contexto?.esporte||'',mecanismo:contexto?.mecanismo||'',medicamentos:contexto?.textoMedicamentos||'',cirurgias:contexto?.textoCirurgias||''},
            // Perfil do caso (cadastro + QP): idade, sexo, trauma, tempo de queixa, exposições. Usado por perguntas e laudo.
            perfilPaciente:perfilDoCaso(contexto,hma),
            hmaResultado,regioes,hipoteses,exame,hmaPorRegiao,contextoIrradiacaoPorRegiao,problemas:semantica?.problemas||[],
            lacunas:uniq(arr(hmaResultado?.lacunas)),respostasEntrevista:respostasEntrevista(),
            aviso:'Prioridade de investigação; não representa probabilidade diagnóstica nem substitui decisão profissional.'
        };
        if(typeof window.enriquecerPlanoOmbroKineSys==='function'){
            try { planoGerado=window.enriquecerPlanoOmbroKineSys(planoGerado)||planoGerado; }
            catch(err){ console.warn('Motor 3.1 Ombro:',err); }
        }
        if(typeof window.enriquecerPlanoCotoveloKineSys==='function'){
            try { planoGerado=window.enriquecerPlanoCotoveloKineSys(planoGerado)||planoGerado; }
            catch(err){ console.warn('Motor 3.1 Cotovelo:',err); }
        }
        const regioesAtivas=new Set(regioes.map(r=>r.id));
        // O grupo canônico vem do banco, não da presença eventual de um limiar no item.
        planoGerado.hipoteses=arr(planoGerado.hipoteses).map(h=>{
            const reg=banco()[h.regiaoId];
            const grupo=arr(reg?.clusters).some(i=>i.id===h.id)?'cluster':arr(reg?.diferenciais).some(i=>i.id===h.id)?'diferencial':h.grupo;
            return {...h,grupo};
        });
        const todos=regioes.flatMap(r=>candidatosRegiao(r,contextoDaRegiao(r),leiturasPorRegiao[r.id],true,hmaResultado.raciocinio));
        catalogoHipoteses=Array.from(new Map([...todos,...arr(planoGerado.hipoteses)].map(h=>[chaveHipotese(h),h])).values())
            .filter(h=>regioesAtivas.has(h.regiaoId));
        const porChave=new Map(arr(planoGerado.hipoteses).filter(h=>regioesAtivas.has(h.regiaoId)&&!multiplasNaRegiao.has(h.regiaoId)&&!semHistoria.has(h.regiaoId)).map(h=>[chaveHipotese(h),h]));
        for(const id of multiplasNaRegiao){
            for(const h of candidatosIndividuais(id)){
                const chave=chaveHipotese(h);
                if(!porChave.has(chave)||porChave.get(chave).prioridadeOrdenacao<h.prioridadeOrdenacao)porChave.set(chave,h);
            }
        }
        catalogoHipoteses.filter(h=>hipotesesAdicionadas.has(chaveHipotese(h))).forEach(h=>porChave.set(chaveHipotese(h),h));
        catalogoHipoteses.filter(h=>window.obterEstadoRegiao?.(h.regiaoId)?.hipotesePrincipalAtiva===`${h.grupo}::${h.id}`)
            .forEach(h=>{if(!porChave.has(chaveHipotese(h)))porChave.set(chaveHipotese(h),h);});
        if(semNegadas)[...porChave].forEach(([chave,h])=>{
            const base=semNegadas.get(chave);
            if(!base)porChave.delete(chave);
            else if(Number(base.prioridadeOrdenacao||0)<Number(h.prioridadeOrdenacao||0))porChave.set(chave,{...h,prioridadeOrdenacao:base.prioridadeOrdenacao,aFavor:base.aFavor});
        });
        // O que a entrevista apontou precisa chegar ao exame, mesmo com pouca base no texto livre.
        const parcial={...planoGerado,hipoteses:[...porChave.values()]};
        planoGerado.regioes.filter(r=>regioesAtivas.has(r.id)).forEach(r=>{
            if(!respostasCheck(r.id).length)return;
            const d=teiaRegiao(parcial,r)?.direcionamento;if(!d)return;
            [d.principal,...arr(d.diferenciais),...arr(d.descartar)].filter(Boolean).forEach(x=>{
                const h=catalogoHipoteses.find(c=>c.regiaoId===r.id&&c.id===x.id);
                if(h&&!porChave.has(chaveHipotese(h)))porChave.set(chaveHipotese(h),{...h,origemEntrevista:true});
            });
        });
        const registrados=achadosRegistrados();
        // Cadastro duplicado no banco: com as duas versões da mesma condição no plano, fica uma só.
        Object.entries(window.KineSysEntrevistaClinica?.equivalentes||{}).forEach(([dup,id])=>{
            const copia=[...porChave.values()].find(h=>h.id===dup),canonica=[...porChave.values()].find(h=>h.id===id);
            if(copia&&canonica&&copia.regiaoId===canonica.regiaoId&&!registrados.some(a=>a.id===dup))porChave.delete(chaveHipotese(copia));
        });
        // Uma mudança na HMA não pode apagar do plano uma hipótese com exame já registrado.
        catalogoHipoteses.filter(h=>registrados.some(a=>a.id===h.id&&a.regiaoId===h.regiaoId&&(!a.grupo||a.grupo===h.grupo)))
            .forEach(h=>{if(!porChave.has(chaveHipotese(h)))porChave.set(chaveHipotese(h),h);});
        planoGerado.hipoteses=[...porChave.values()].filter(h=>!hipotesesDescartadas.has(chaveHipotese(h))&&!arr(window.obterEstadoRegiao?.(h.regiaoId)?.hipotesesDescartadas).includes(`${h.grupo}::${h.id}`))
            .map(h=>atualizarHipotesePeloExame(h,registrados))
            .map(h=>({...h,problemaIds:arr(semantica?.problemas).filter(p=>p.regiaoId===h.regiaoId).map(p=>p.id)}))
            .sort((a,b)=>Number(b.prioridadeOrdenacao||0)-Number(a.prioridadeOrdenacao||0));
        planoGerado.regioes=arr(planoGerado.regioes).filter(r=>regioesAtivas.has(r.id));
        if(window.KineSysEvidenceReasoning)planoGerado=window.KineSysEvidenceReasoning.enriquecerPlano(planoGerado,hma);
        // Exames e clusters derivam exclusivamente das hipóteses ainda abertas.
        const exameAtual=planoGerado.exame||{};
        const reconstruido=construirExame(planoGerado.hipoteses,hmaResultado,modificadores,Number.MAX_SAFE_INTEGER);
        planoGerado.exame={...exameAtual,...reconstruido,
            seguranca:regioesAtivas.has('cervical')?arr(exameAtual.seguranca):reconstruido.seguranca};
        const chavesAbertas=new Set(planoGerado.hipoteses.map(chaveHipotese));
        const condicoesAbertas=new Set(planoGerado.hipoteses.map(h=>h.motor31?.condicaoId).filter(Boolean));
        const rotulosAbertos=new Set(planoGerado.hipoteses.map(h=>h.nome));
        ['Cervical','Ombro','Cotovelo'].forEach(sufixo=>{
            const familia='familias'+sufixo,matriz='matriz'+sufixo;
            if(Array.isArray(exameAtual[familia]))planoGerado.exame[familia]=exameAtual[familia].filter(f=>condicoesAbertas.has(f.id));
            if(Array.isArray(exameAtual[matriz]))planoGerado.exame[matriz]=exameAtual[matriz].filter(f=>condicoesAbertas.has(f.id));
            arr(planoGerado.exame[familia]).forEach(f=>rotulosAbertos.add(f.nome));
        });
        Object.values(planoGerado.motores31||{}).forEach(m=>{
            if(Array.isArray(m.condicoes))m.condicoes=m.condicoes.filter(f=>condicoesAbertas.has(f.id));
        });
        const familiasEspecialistas=['familiasCervical','familiasOmbro','familiasCotovelo'].flatMap(chave=>arr(planoGerado.exame[chave]));
        const testesEspecialistas=arr(exameAtual.testesPrioritarios).filter(t=>{
            if(t.regiaoMotor31&&!regioesAtivas.has(t.regiaoMotor31))return false;
            if(!t.motor31)return false;
            return arr(t.hipoteses).some(nome=>rotulosAbertos.has(nome));
        }).map(t=>{
            const familias=familiasEspecialistas.filter(f=>arr(t.hipoteses).includes(f.nome));
            const vinculadas=planoGerado.hipoteses.filter(h=>(!t.regiaoMotor31||h.regiaoId===t.regiaoMotor31)&&
                (arr(t.hipoteses).includes(h.nome)||familias.some(f=>f.id===h.motor31?.condicaoId)));
            return {...t,hipoteseIds:uniq([...arr(t.hipoteseIds),...vinculadas.map(h=>h.id)]),regiaoIds:uniq([...arr(t.regiaoIds),...vinculadas.map(h=>h.regiaoId)])};
        });
        const itensExame=[...testesEspecialistas,...reconstruido.testesPrioritarios,...reconstruido.criteriosPrioritarios].map(t=>({...t,natureza:naturezaVerificacao(t.texto)}));
        planoGerado.exame.testesPrioritarios=priorizarTestes(itensExame.filter(eVerificacaoFisica),planoGerado.hipoteses,Math.max(MAX_TESTES,regioesAtivas.size*2));
        planoGerado.exame.criteriosPrioritarios=priorizarTestes(itensExame.filter(t=>!eVerificacaoFisica(t)),planoGerado.hipoteses,itensExame.length);
        planoGerado.exame.coberturaPorRegiao=planoGerado.regioes.map(r=>({regiaoId:r.id,hipoteses:planoGerado.hipoteses.filter(h=>h.regiaoId===r.id).length,testesPriorizados:planoGerado.exame.testesPrioritarios.filter(t=>t.regiaoIds.includes(r.id)).length}));
        planoGerado.exame.coberturaPorRegiao.filter(r=>!r.hipoteses).forEach(r=>planoGerado.lacunas.push(`${banco()[r.regiaoId]?.nome||r.regiaoId}: queixa registrada, sem hipótese específica suficientemente caracterizada; complementar história e exame.`));
        const grupos={};planoGerado.exame.testesPrioritarios.forEach(t=>{(grupos[t.tipo]||(grupos[t.tipo]=[])).push(t);});
        planoGerado.exame.analises=Object.entries(grupos).map(([tipo,itens])=>({tipo,titulo:ROTULOS_ANALISE[tipo]||tipo,itens}));
        planoGerado.exame.clusters=arr(planoGerado.exame.clusters).filter(h=>chavesAbertas.has(chaveHipotese(h)));
        if(queixas.length){
            planoGerado.queixas=queixas.map(q=>{
                const unicas=queixas.filter(x=>x.regiaoId===q.regiaoId).length===1;
                const chaves=new Set((individuais.get(q.id)||[]).map(chaveHipotese));
                const hipoteses=planoGerado.hipoteses.filter(h=>h.regiaoId===q.regiaoId&&(unicas||chaves.has(chaveHipotese(h))));
                const itens=uniq(hipoteses.flatMap(h=>h.testes));
                return {...q,regiaoNome:indiceRegioes()[q.regiaoId]?.nome||'',hipoteses,
                    testes:itens.filter(texto=>eVerificacaoFisica({natureza:naturezaVerificacao(texto)})),
                    criterios:itens.filter(texto=>!eVerificacaoFisica({natureza:naturezaVerificacao(texto)})),
                    pendencia:!q.regiaoId?'Esclareça a localização da queixa.':!temHistoriaDaQueixa(q)?'Informe início, comportamento e limitações na HMA.':''};
            });
            planoGerado.hmaOriginal=historiaOriginal;
        }
        // Pós-operatório: teste que ainda não cabe sai da lista prioritária e fica à parte, com o motivo.
        window.KineSysPosOperatorio?.aplicar(planoGerado);
        ultimoPlano=planoGerado;
        return ultimoPlano;
    }

    function chip(texto,classe=''){ return `<span class="ks30-chip ${classe}">${esc(texto)}</span>`; }
    function renderQueixas(plano){
        const queixas=arr(plano?.queixas);
        const porId=new Map(queixas.map(q=>[q.id,q]));
        document.querySelectorAll('#ks_queixas_lista [data-queixa-id]').forEach(linha=>{
            const campo=linha.querySelector('[data-queixa-regiao]');
            const q=porId.get(linha.dataset.queixaId);
            campo.hidden=!q;
            campo.textContent=q?[q.regiaoNome,q.lado,q.pendencia].filter(Boolean).join(' · '):'';
        });
        const exame=document.getElementById('ks_queixas_exame');
        if(!exame)return;
        const abertas=new Set(Array.from(exame.querySelectorAll('details[open]'),d=>d.dataset.id));
        exame.hidden=!queixas.length;
        exame.innerHTML=queixas.map(q=>{
            const textos=q.testes||[];
            const hipoteses=q.hipoteses.map(h=>h.nome).join(' · ');
            const motivo=q.historia||q.trechos.join(' ');
            return `<details data-id="${esc(q.id)}"${abertas.has(q.id)?' open':''}>
                <summary><strong>${esc(q.texto||'Queixa em esclarecimento')}</strong> ${q.principal?'· Principal':''}</summary>
                ${q.pendencia?`<p>${esc(q.pendencia)}</p>`:''}
                ${hipoteses?`<p>${esc(hipoteses)}</p>`:''}
                ${motivo?`<p class="helper-text">${esc(motivo)}</p>`:''}
                ${textos.length?`<ul>${textos.map(t=>`<li>${esc(t)}</li>`).join('')}</ul>`:''}
                <button type="button" class="btn-link-compacto" data-registrar-queixa>Registrar achado desta queixa</button>
            </details>`;
        }).join('');
        exame.querySelectorAll('[data-registrar-queixa]').forEach(botao=>botao.addEventListener('click',()=>{
            const q=porId.get(botao.closest('details').dataset.id);
            window.KineSysExameLivre?.selecionarQueixa(q);
        }));
    }
    function renderBridge(plano){
        renderQueixas(plano);
        const host=document.getElementById('ks30_hma_bridge'); if(!host)return;
        const anterior=document.getElementById('ks30_entrevista');
        const campoAnterior=anterior?.querySelector('#ks30_resposta_radar');
        const rascunho=anterior?{perguntaId:anterior.dataset.perguntaId,contexto:anterior.contextoEntrevista,valor:campoAnterior?.value||'',focado:document.activeElement===campoAnterior,inicio:campoAnterior?.selectionStart,fim:campoAnterior?.selectionEnd}:null;
        anterior?.remove();
        const inicio=document.getElementById('ks30_entrevista_inicio');
        if(inicio)inicio.hidden=true;
        const ativo=!!(plano&&!plano.insuficiente&&plano.regioes?.length);
        (host.closest('.hma-radar-card')||document.querySelector('#tela_avaliacao .hma-radar-card'))?.classList.toggle('ks30-plano-ativo',ativo);
        if(!plano||plano.insuficiente){host.hidden=true;host.innerHTML='';posicionarModelo03(null);return;}
        const top=plano.regioes.map(r=>plano.hipoteses.find(h=>h.regiaoId===r.id)).filter(Boolean);
        const outras=plano.hipoteses.filter(h=>!top.includes(h));
        const regioes=plano.regioes.map(r=>r.nome).join(' · ');
        const mod=plano.exame.modificadores.slice(0,3);
        const condicoes=arr(plano.condicoesInformadas);
        host.hidden=false;
        host.innerHTML=`
            <div class="ks30-bridge-head"><div><strong>Direção para o exame</strong></div><span class="ks30-count">${plano.exame.testesPrioritarios.length} itens priorizados</span></div>
            <div class="ks30-bridge-regions">${regioes?`<span>Regiões: <strong>${esc(regioes)}</strong></span>`:'<span>Região não definida pela história.</span>'}</div>
            ${condicoes.length?`<details><summary>Condições já informadas (${condicoes.length})</summary><ul>${condicoes.map(c=>`<li><strong>${esc(c.nome)}</strong> — ${esc(c.fase==='pos_operatorio_informado'?'pós-operatório informado':c.temporalidade==='antecedente_informado'?'antecedente informado':'registro da entrevista')}. ${esc(c.limite)}</li>`).join('')}</ul><small>Conferir diagnóstico de origem e orientações individualizadas. Estas condições não representam novos diagnósticos confirmados pelo Radar.</small></details>`:''}
            <div class="ks30-bridge-hypotheses">${top.map(h=>chip(`${h.regiaoNome||h.regiaoId} · ${h.nome}${h.exameAtual?.respondidos?' · '+h.exameAtual.rotulo:''}`,'is-primary')).join('')}</div>
            ${outras.length?`<details><summary>Outras hipóteses (${outras.length})</summary><div class="ks30-bridge-hypotheses">${outras.map(h=>chip(`${h.regiaoNome||h.regiaoId} · ${h.nome}`)).join('')}</div></details>`:''}
            ${mod.length?`<div class="ks30-bridge-modifiers"><strong>Modificadores</strong><span>${mod.map(x=>esc(x.titulo)).join(' · ')}</span></div>`:''}
            ${['anamnese','criterio'].map(natureza=>{const itens=arr(plano.exame.criteriosPrioritarios).filter(t=>t.natureza===natureza);return itens.length?`<details><summary>${esc(ROTULOS_NATUREZA[natureza])} (${itens.length})</summary><ul>${itens.map(t=>`<li>${esc(t.texto)}</li>`).join('')}</ul></details>`:'';}).join('')}
            `;
        renderEntrevista(plano,host,rascunho);
        // Direção para o exame fica recolhida enquanto houver pergunta da teia pendente (20/12/2026).
        const teiaAberta=!!document.querySelector('#ks30_entrevista .is-atual');
        host.classList.toggle('ks30-teia-aberta',teiaAberta);
        if(!document.getElementById('ks30_entrevista'))posicionarModelo03(null);
    }

    function garantirUI(){
        const radarCard=document.querySelector('#tela_avaliacao .hma-radar-card');
        const queixas=document.getElementById('ks_queixas_avaliacao');
        if(queixas&&!document.getElementById('ks30_entrevista_inicio')){
            const inicio=document.createElement('div');inicio.id='ks30_entrevista_inicio';inicio.hidden=true;
            queixas.insertAdjacentElement('afterend',inicio);
        }
        const inicio=document.getElementById('ks30_entrevista_inicio');
        if(inicio&&!document.getElementById('ks30_radar_mobile')){
            const painel=document.createElement('div');painel.id='ks30_radar_mobile';painel.hidden=true;
            inicio.insertAdjacentElement('afterend',painel);
        }
        if(radarCard&&!document.getElementById('ks30_hma_bridge')){
            const bridge=document.createElement('section');bridge.id='ks30_hma_bridge';bridge.className='ks30-hma-bridge';bridge.hidden=true;
            const helper=radarCard.querySelector('.hma-radar-helper');
            if(helper) helper.insertAdjacentElement('beforebegin',bridge); else radarCard.appendChild(bridge);
        }
    }

    function assinaturaAtualizacao(){
        const c=contextoAtual();
        const cirurgias=arr(c?.cirurgias).map(x=>typeof x==='string'?x:(x?.texto||x?.nome||''));
        return JSON.stringify({
            hma:n(hmaAtual()), queixas:queixasDaAvaliacao(), respostas:respostasEntrevista(), origem:n(c?.origemIrradiacao||''), irradiacao:n(c?.irradiacao||''),
            mecanismo:n(c?.mecanismo||''), idade:Number(c?.idade)||0,
            fatores:arr(c?.fatoresPiora).map(n).sort(),
            medicamentos:n(c?.textoMedicamentos||arr(c?.medicamentos).join(' ')),
            cirurgias:n(c?.textoCirurgias||cirurgias.join(' ')),
            regioes:regioesSelecionadasAtual().slice().sort(),posOperatorio:window.KineSysPosOperatorio?.assinatura()||'',
            exame:achadosRegistrados().map(a=>[a.regiaoId,a.grupo,a.id,arr(a.achados).map(t=>[t.texto,t.resultado])])
        });
    }

    function sincronizarRegioesDoRadar(plano){
        const controles=Array.from(document.querySelectorAll('#grupo_regioes_mapeamento input[data-regiao]'));
        if(!controles.length||controles.some(input=>input.dataset.tocadoManualmente==='true'))return;
        const ids=new Set(arr(plano?.regioes).map(regiao=>typeof regiao==='string'?regiao:regiao?.id).filter(Boolean));
        controles.forEach(input=>{
            const sugerida=ids.has(input.dataset.regiao);
            input.checked=sugerida;
            input.dataset.sugeridaPelaHMA=sugerida?'true':'false';
        });
        const primeira=arr(plano?.hipoteses).find(h=>ids.has(h.regiaoId))?.regiaoId||arr(plano?.regioes).map(r=>typeof r==='string'?r:r?.id).find(id=>ids.has(id));
        if(primeira)window.definirRegiaoAtivaAvaliacaoKineSys?.(primeira);
    }

    function atualizar(forcar=false){
        garantirUI();
        const assinatura=assinaturaAtualizacao();
        if(!forcar&&ultimoPlano&&assinatura===ultimaAssinaturaAtualizacao)return ultimoPlano;
        const plano=gerarPlano();
        ultimaAssinaturaAtualizacao=assinatura;
        renderBridge(plano);
        const etapa2=document.getElementById('subtela_mapeamento');
        if(etapa2?.classList.contains('ativa')){
            const ctx=document.querySelector('#ks-eval-step-context span');
            if(ctx) ctx.textContent='Use a HMA para testar hipóteses: segurança primeiro, depois clusters, testes e análises discriminativas.';
        }
        window.KineSysMotorClinico3.ultimoPlano=plano;
        sincronizarRegioesDoRadar(plano);
        document.dispatchEvent(new CustomEvent('kinesys:motor3-plano-atualizado',{detail:{versao:VERSION,regioes:plano.regioes.map(r=>r.id),hipoteses:plano.hipoteses.map(h=>h.id)}}));
        return plano;
    }
    function agendarAtualizacao(atraso=220){ clearTimeout(timerAtualizacao);timerAtualizacao=setTimeout(()=>atualizar(false),atraso); }

    function instalarEventos(){
        const tela=document.getElementById('tela_avaliacao'); if(!tela)return;
        window.matchMedia?.('(max-width: 980px)').addEventListener?.('change',()=>posicionarModelo03());
        ['paciente_hma','paciente_origem_irradiacao','paciente_irradiacao','paciente_mecanismo_lesao','paciente_idade'].forEach(id=>{
            const el=document.getElementById(id);if(el){
                el.addEventListener('input',()=>agendarAtualizacao(id==='paciente_hma'?460:220));
                el.addEventListener('change',()=>agendarAtualizacao(80));
            }
        });
        tela.addEventListener('change',e=>{
            if(e.target?.matches('#grupo_regioes_mapeamento input,.fatores-piora-compactos input,input[name*="comorb"],input[name*="anteced"],.teste-resultado-select')) agendarAtualizacao();
        });
        document.getElementById('ks_radar_exam_host')?.addEventListener('click',e=>{
            const alvo=e.target?.closest?.('[data-ks-examinar]');
            if(alvo)window.examinarHipoteseKineSys?.(alvo.dataset.regiao,alvo.dataset.ksExaminar);
        });
        // Captura antes de o seletor ser removido pela rerenderização; inclui testes em modal.
        document.addEventListener('change',e=>{
            if(e.target?.matches?.('.teste-resultado-select'))agendarAtualizacao(80);
        },true);
        ['tags_medicamentos','tags_cirurgias'].forEach(id=>{
            const el=document.getElementById(id);
            if(el)new MutationObserver(()=>agendarAtualizacao(120)).observe(el,{childList:true,subtree:true,characterData:true});
        });
        const etapaMapeamento=document.getElementById('subtela_mapeamento');
        if(etapaMapeamento){
            // Só reage quando a etapa realmente abre/fecha: reescritas da mesma classe reiniciavam o timer do Radar sem fim.
            let etapaAtiva=etapaMapeamento.classList.contains('ativa');
            new MutationObserver(()=>{
                const ativa=etapaMapeamento.classList.contains('ativa');if(ativa===etapaAtiva)return;etapaAtiva=ativa;agendarAtualizacao(100);
            }).observe(etapaMapeamento,{attributes:true,attributeFilter:['class']});
        }
        const grupoRegioes=document.getElementById('grupo_regioes_mapeamento');
        if(grupoRegioes){
            new MutationObserver(()=>agendarAtualizacao(120)).observe(grupoRegioes,{childList:true,subtree:true});
        }
    }

    function auditoria(opcoes={}){
        const casos=[
            {id:'M3-1',hma:'Dor cervical que desce pelo braço até a mão com dormência e fraqueza.',espera:'cervical'},
            {id:'M3-2',hma:'Dor lateral no quadril que piora ao deitar sobre o lado doloroso e ao subir escadas.',espera:'quadril'},
            {id:'M3-3',hma:'Entorse de tornozelo após pisar em falso, com dor lateral e dificuldade para caminhar.',espera:'tornozelo'},
            {id:'M3-4',hma:'Paciente relata dor de coluna que irradia para perna e pé.',espera:'lombar'},
            {id:'M3-5',hma:'Dor no joelho após torção, com inchaço e travamento.',espera:'joelho'},
            {id:'M3-6',hma:'Dor no ombro ao elevar o braço acima da cabeça.',espera:'ombro'},
            {id:'M3-7',hma:'Dor lateral no cotovelo ao apertar e levantar objetos.',espera:'cotovelo'},
            {id:'M3-8',hma:'Dormência noturna no polegar, indicador e médio da mão.',espera:'punho_mao'},
            {id:'M3-9',hma:'Dor entre as escápulas ao girar o tronco.',espera:'coluna_toracica'},
            {id:'M3-10',hma:'Dor de cabeça unilateral que começa na nuca.',espera:'cefaleia'},
            {id:'M3-11',hma:'Dor na mandíbula e estalo ao mastigar.',espera:'atm'},
            {id:'M3-12',hma:'Dor na coluna, sem irradiação para perna ou pé.',espera:null}
        ];
        if(typeof window.analisarHMAClinicaKineSys!=='function')return{ok:false,motivo:'analisador HMA indisponível'};
        const B=banco();
        const resultados=casos.map(c=>{
            const r=window.analisarHMAClinicaKineSys(c.hma)||{};
            const fakeCtx={hma:c.hma,origemIrradiacao:'',irradiacao:'',mecanismo:'',fatoresPiora:[],medicamentos:[],cirurgias:[]};
            const regs=Object.entries(B).map(([id,reg])=>scoreRegiao(id,reg,r,c.hma)).sort((a,b)=>b.score-a.score).filter(x=>x.score>0).slice(0,2);
            return {id:c.id,passou:c.espera?regs.some(x=>n(x.id).includes(n(c.espera))):regs.length===0,regioes:regs.map(x=>x.id),principal:r?.suspeitaPrincipal?.nome||''};
        });
        const resumo={versao:VERSION,total:resultados.length,passou:resultados.filter(x=>x.passou).length};resumo.falhou=resumo.total-resumo.passou;
        if(opcoes.console!==false&&typeof console!=='undefined'){console.group('KineSys — auditoria Motor 3 HMA');console.table(resultados);console.log(resumo);console.groupEnd();}
        return{resumo,resultados};
    }

    window.KineSysMotorClinico3={version:VERSION,ultimoPlano:null,gerarPlano,atualizar,auditoria,agendar:agendarAtualizacao,
        naturezaVerificacao,rotulosNatureza:ROTULOS_NATUREZA,
        respostasAtivas:respostasEntrevista,respostasDoCaminho,evidenciasDaTeia,atualizarPainelExame,
        perguntasCheck,teia,
        perguntasDisponiveis:perguntasEntrevista,
        listarHipotesesDisponiveis,adicionarHipotese,descartarHipotese,chaveHipotese,hipotesesManuais};
    window.gerarPlanoClinicoHMAKineSys=gerarPlano;
    window.obterPlanoExameHMAKineSys=function(idRegiao=''){
        const p=ultimoPlano||gerarPlano();
        if(!idRegiao)return p;
        return {...p,regioes:p.regioes.filter(r=>r.id===idRegiao),hipoteses:p.hipoteses.filter(h=>h.regiaoId===idRegiao)};
    };
    window.atualizarMotorClinico3KineSys=atualizar;
    window.executarAuditoriaMotor3HMAKineSys=auditoria;

    function init(){ garantirUI();instalarEventos();atualizar(); }
    if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();


/* KineSys — sincroniza o plano público antes da renderização visual | 2026-09-30 */
document.addEventListener('kinesys:motor3-plano-atualizado', function(event){
    const plano=event.detail; const completo=plano&&plano.exame&&Array.isArray(plano.regioes)&&Array.isArray(plano.hipoteses)&&plano.regioes.every(r=>r&&typeof r==='object')&&plano.hipoteses.every(h=>h&&typeof h==='object'); if(completo&&window.KineSysMotorClinico3) window.KineSysMotorClinico3.ultimoPlano=plano;
}, true);
setTimeout(function(){ window.KineSysMotorClinico3 && window.KineSysMotorClinico3.atualizar && window.KineSysMotorClinico3.atualizar(); }, 0);


