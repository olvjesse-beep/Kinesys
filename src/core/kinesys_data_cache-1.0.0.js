/* KineSys — Data Cache 1.0.0
 * Cache em memória da sessão para dados operacionais leves.
 * Não persiste prontuário nem dados clínicos fora da memória da página.
 */
// Data civil de Brasília (AAAA-MM-DD). toISOString() devolve o dia seguinte depois das 21h.
function hojeBrasiliaISO(data = new Date()) {
    return new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).format(data);
}

// Pendências guardadas neste navegador pertencem à clínica que as criou.
// Itens antigos, sem marca, continuam visíveis para não se perderem.
function pendenciaLocalDaClinica(item) {
    const dona=String(item?.__clinica||'');
    return !dona||dona===String((typeof usuarioLogado!=='undefined'&&usuarioLogado?.clinica_id)||'');
}

// O Supabase corta cada resposta (1.000 linhas por padrão) sem avisar. Busca em partes até o fim.
// `montar` devolve uma consulta nova a cada parte; erro em qualquer parte invalida o conjunto.
async function consultarTudoKineSys(montar) {
    const lote=1000,saida=[];
    for(;;){
        const {data,error}=await montar().order('id').range(saida.length,saida.length+lote-1);
        if(error)return {data:null,error};
        const parte=data||[];
        saida.push(...parte);
        // Teto menor que o lote é número redondo: só continua se a parte puder ter sido cortada.
        if(!parte.length||(parte.length<lote&&parte.length%100))return {data:saida,error:null};
    }
}

(function instalarKineSysDataCache(){
    'use strict';

    const VERSION='1.0.0';
    const entradas=new Map();
    const emCurso=new Map();
    const metricas={hits:0,misses:0,deduplicados:0,gravacoes:0,invalidacoes:0,erros:0};
    const metricasPorEscopo={
        pacientes:{hits:0,misses:0,deduplicados:0},
        agenda:{hits:0,misses:0,deduplicados:0},
        procedimentos:{hits:0,misses:0,deduplicados:0}
    };

    function chave(valor){
        if(Array.isArray(valor))return valor.map(v=>String(v??'').trim()).join('::');
        return String(valor??'').trim();
    }

    function agora(){return Date.now();}

    function escopoDaChave(k){
        if(k.startsWith('pacientes::basicos::'))return 'pacientes';
        if(k.startsWith('agenda::semana::'))return 'agenda';
        if(k.startsWith('agenda::aux::procedimentos::'))return 'procedimentos';
        return '';
    }

    function registrarLeitura(k,tipo){
        metricas[tipo]++;
        const escopo=escopoDaChave(k);
        if(escopo)metricasPorEscopo[escopo][tipo]++;
    }

    function lerEntrada(k){
        const entrada=entradas.get(k);
        if(!entrada)return null;
        if(entrada.expiraEm<=agora()){
            entradas.delete(k);
            return null;
        }
        return entrada;
    }

    async function obter(opcoes={}){
        const k=chave(opcoes.key);
        const ttl=Math.max(0,Number(opcoes.ttl)||0);
        const buscar=opcoes.fetcher;
        const forcar=!!opcoes.force;
        if(!k)throw new Error('KineSysDataCache: key obrigatória.');
        if(typeof buscar!=='function')throw new Error('KineSysDataCache: fetcher obrigatório.');

        if(!forcar){
            const entrada=lerEntrada(k);
            if(entrada){registrarLeitura(k,'hits');return entrada.valor;}
            const pendente=emCurso.get(k);
            if(pendente){registrarLeitura(k,'deduplicados');return pendente;}
        }

        registrarLeitura(k,'misses');
        const promessa=Promise.resolve()
            .then(()=>buscar())
            .then(valor=>{
                if(ttl>0){
                    entradas.set(k,{valor,criadoEm:agora(),expiraEm:agora()+ttl});
                    metricas.gravacoes++;
                }
                return valor;
            })
            .catch(erro=>{metricas.erros++;throw erro;})
            .finally(()=>{
                if(emCurso.get(k)===promessa)emCurso.delete(k);
            });
        emCurso.set(k,promessa);
        return promessa;
    }

    function definir(key,valor,ttl){
        const k=chave(key),duracao=Math.max(0,Number(ttl)||0);
        if(!k||duracao<=0)return valor;
        entradas.set(k,{valor,criadoEm:agora(),expiraEm:agora()+duracao});
        metricas.gravacoes++;
        return valor;
    }

    function espiar(key){
        const entrada=lerEntrada(chave(key));
        return entrada?entrada.valor:undefined;
    }

    function invalidar(key){
        const k=chave(key);
        let alterou=false;
        if(entradas.delete(k))alterou=true;
        if(emCurso.delete(k))alterou=true;
        if(alterou)metricas.invalidacoes++;
        return alterou;
    }

    function invalidarPrefixo(prefixo){
        const p=chave(prefixo);
        if(!p)return 0;
        let total=0;
        for(const k of [...entradas.keys()])if(k.startsWith(p)){entradas.delete(k);total++;}
        for(const k of [...emCurso.keys()])if(k.startsWith(p)){emCurso.delete(k);total++;}
        if(total)metricas.invalidacoes+=total;
        return total;
    }

    function limpar(){
        const total=entradas.size+emCurso.size;
        entradas.clear();emCurso.clear();
        if(total)metricas.invalidacoes+=total;
        return total;
    }

    function resumoEscopo(nome){
        const atual=metricasPorEscopo[nome];
        return Object.freeze({
            hits:atual.hits,
            misses:atual.misses,
            deduplicados:atual.deduplicados,
            leiturasEvitadasEstimadas:atual.hits+atual.deduplicados
        });
    }

    function stats(){
        const escopos=Object.freeze({
            pacientes:resumoEscopo('pacientes'),
            agenda:resumoEscopo('agenda'),
            procedimentos:resumoEscopo('procedimentos')
        });
        return Object.freeze({
            version:VERSION,
            entries:entradas.size,
            inflight:emCurso.size,
            ...metricas,
            leiturasEvitadasEstimadas:metricas.hits+metricas.deduplicados,
            escopos
        });
    }

    window.KineSysDataCache=Object.freeze({
        version:VERSION,
        get:obter,
        set:definir,
        peek:espiar,
        invalidate:invalidar,
        invalidatePrefix:invalidarPrefixo,
        clear:limpar,
        stats
    });
})();
