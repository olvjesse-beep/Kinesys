/* ============================================================================
   KineSys — Home do fisioterapeuta: Meu dia clínico v1.24.0
   - Único dono do carregamento e da renderização do Meu Dia Clínico
   - Carga inicial leve + atualização ao entrar na Agenda + atualização manual
   - Renderização atômica: uma carga produz uma única substituição da lista
   ============================================================================ */
(function(){
    'use strict';

    const STATUS_CONCLUIDOS = new Set(['atendido','concluido']);
    // Mesma regra de consumo da Agenda/Planos, sem transformar falta em atendimento.
    const STATUS_CONSOME_PACOTE = new Set(['atendido','concluido','falta_nao_justificada']);
    const STATUS_AUSENCIA = new Set(['falta_justificada','falta_nao_justificada','faltou']);
    const JANELA_HOME_MINUTOS = 5 * 60;
    let contextoAgendaHomeFisioterapeuta = null;
    let cargaPainelFisioterapeutaEmAndamento = null;
    let painelFisioterapeutaInicializado = false;
    let revisaoCargaPainelFisioterapeuta = 0;
    let ultimoMotivoCargaPainelFisioterapeuta = '';
    let cargaInicialSolicitada = false;
    let totalRenderizacoes = 0;
    let prontuarioHomeDesatualizado = false;
    // Atualização automática leve: assinatura do que está desenhado no Meu dia.
    let assinaturaMeuDiaRenderizada = '';
    let referenciaMeuDia = null; // {perfil, profissionalId, data}

    function perfilFisioterapeuta(){
        const u=typeof usuarioLogado!=='undefined' ? usuarioLogado : null;
        const tipo=String(u?.tipo || '').toUpperCase();
        return tipo==='FISIOTERAPEUTA' || tipo==='PROFISSIONAL';
    }

    function perfilAtualEquivale(perfilInicial){
        const atual=typeof usuarioLogado!=='undefined' ? usuarioLogado : null;
        if(!perfilInicial||!atual)return perfilInicial===atual;
        const perfilId=String(perfilInicial?.id||'').trim();
        const atualId=String(atual?.id||'').trim();
        const clinicaId=String(perfilInicial?.clinica_id||'').trim();
        const atualClinicaId=String(atual?.clinica_id||'').trim();
        return !!perfilId&&perfilId===atualId&&clinicaId===atualClinicaId;
    }

    function dataLocalISO(data=new Date()){
        const y=data.getFullYear();
        const m=String(data.getMonth()+1).padStart(2,'0');
        const d=String(data.getDate()).padStart(2,'0');
        return `${y}-${m}-${d}`;
    }

    function horaMinutos(valor=''){
        const partes=String(valor||'').slice(0,5).split(':').map(Number);
        return Number.isFinite(partes[0]) && Number.isFinite(partes[1]) ? partes[0]*60+partes[1] : null;
    }

    function normalizarTexto(valor=''){
        return String(valor||'')
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g,'')
            .toLowerCase()
            .replace(/\s+/g,' ')
            .trim();
    }

    function nomeProcedimento(registro){
        const rel=registro?.procedimentos;
        if(Array.isArray(rel) && rel[0]?.nome) return String(rel[0].nome).trim();
        if(rel?.nome) return String(rel.nome).trim();
        const id=String(registro?.procedimento_id || '');
        try {
            if(typeof agendaProcedimentosCache!=='undefined' && Array.isArray(agendaProcedimentosCache)){
                const p=agendaProcedimentosCache.find(x=>String(x?.id||'')===id);
                if(p?.nome) return String(p.nome).trim();
            }
        } catch(_) {}
        return '';
    }

    function familiaProcedimento(nome='',procedimentoId=''){
        const n=normalizarTexto(nome);
        if(/\b(re)?avaliacao\b|\breavaliacao\b/.test(n)) return 'avaliacao';
        if(/osteopat/.test(n)) return 'osteopatia';
        if(/liberacao|miofasc/.test(n)) return 'liberacao_miofascial';
        if(/fisioterap/.test(n)) return 'fisioterapia';
        return `procedimento:${String(procedimentoId||n||'atendimento')}`;
    }

    function ordinalFeminino(numero){
        const n=Math.max(1,Number(numero)||1);
        return `${n}ª`;
    }

    function rotuloSequenciaServico(familia,nome,numero){
        const ord=ordinalFeminino(numero);
        if(familia==='avaliacao') return numero<=1 ? 'Avaliação inicial' : `Reavaliação · ${ord} avaliação`;
        if(familia==='osteopatia') return `Osteopatia · ${ord} sessão`;
        if(familia==='liberacao_miofascial') return `Liberação miofascial · ${ord} sessão`;
        if(familia==='fisioterapia') return `Fisioterapia · ${ord} sessão`;
        return `${String(nome||'Atendimento')} · ${ord} sessão`;
    }

    function registroAntesDoAtual(registro,atual,hoje){
        if(!registro || String(registro.id||'')===String(atual?.id||'')) return false;
        const data=String(registro.data||'').slice(0,10);
        if(data<hoje) return true;
        if(data>hoje) return false;
        const h=horaMinutos(registro.hora_inicio);
        const a=horaMinutos(atual?.hora_inicio);
        if(h===null || a===null) return false;
        return h<a;
    }

    function mesmaFamilia(registro,atual,familiaAtual){
        const idRegistro=String(registro?.procedimento_id||'');
        const idAtual=String(atual?.procedimento_id||'');
        if(idRegistro && idAtual && idRegistro===idAtual) return true;
        const nome=nomeProcedimento(registro);
        const familia=familiaProcedimento(nome,idRegistro);
        return !familiaAtual.startsWith('procedimento:') && familia===familiaAtual;
    }

    function sequenciaDoAtendimento(atual,historico,hoje){
        const nome=nomeProcedimento(atual);
        const familia=familiaProcedimento(nome,atual?.procedimento_id);
        const pacienteAtual=String(atual?.paciente_id||'').trim();
        const clinicaAtual=String(atual?.clinica_id||'').trim();
        const planoAtual=String(atual?.plano_id||'').trim();
        const servico={avaliacao:'Avaliação',osteopatia:'Osteopatia',liberacao_miofascial:'Liberação miofascial',fisioterapia:'Fisioterapia'}[familia]||nome||'Atendimento';
        if(!Array.isArray(historico))return {familia,nome,primeiroAtendimentoClinica:false,rotulo:servico,resumoSessoes:'Histórico de sessões indisponível · atualize para conferir'};
        // O registro atual é a fotografia mais recente. IDs repetidos não duplicam consumo.
        const registros=new Map();
        for(const r of [...historico,atual]){
            if(!r?.id||!pacienteAtual||String(r.paciente_id||'').trim()!==pacienteAtual)continue;
            if(clinicaAtual&&String(r.clinica_id||'')!==clinicaAtual)continue;
            const data=String(r.data||hoje).slice(0,10);
            if(data<=hoje)registros.set(String(r.id),r);
        }
        historico=[...registros.values()];
        const anteriores=(historico||[]).filter(r=>
            pacienteAtual && String(r?.paciente_id||'').trim()===pacienteAtual &&
            STATUS_CONCLUIDOS.has(String(r?.status||'').toLowerCase()) && registroAntesDoAtual(r,atual,hoje)
        );
        const anterioresServico=anteriores.filter(r=>mesmaFamilia(r,atual,familia));
        const numero=anterioresServico.length+1;
        const quantidade=(n,singular,plural)=>`${n} ${n===1?singular:plural}`;
        if(planoAtual){
            const pacote=historico.filter(r=>String(r.plano_id||'')===planoAtual);
            const realizados=pacote.filter(r=>STATUS_CONCLUIDOS.has(String(r.status||'').toLowerCase())).length;
            const faltas=pacote.filter(r=>String(r.status||'').toLowerCase()==='falta_nao_justificada').length;
            const consumidas=pacote.filter(r=>STATUS_CONSOME_PACOTE.has(String(r.status||'').toLowerCase())).length;
            return {familia,nome,numero,primeiroAtendimentoClinica:anteriores.length===0,
                rotulo:`${servico} · ${quantidade(consumidas,'sessão consumida','sessões consumidas')} do plano`,
                resumoSessoes:`${quantidade(realizados,'atendimento realizado','atendimentos realizados')} · ${quantidade(faltas,'falta não justificada','faltas não justificadas')}`};
        }
        return {
            familia,
            nome,
            numero,
            primeiroAtendimentoClinica:anteriores.length===0,
            rotulo:rotuloSequenciaServico(familia,nome,numero)
        };
    }

    function dataRegistro(registro){
        if(!registro) return '';
        let bruto='';
        try {
            if(typeof obterRealizadoEmRegistro==='function') bruto=obterRealizadoEmRegistro(registro)||'';
        } catch(_) {}
        bruto=bruto || registro.realizado_em || registro.realizadoEm || registro.dataHoraISO || registro.dataAvaliacao || registro.data || registro.criado_em || '';
        return String(bruto).slice(0,10);
    }

    function avaliacoesFinalizadas(paciente){
        let lista=[];
        try {
            lista=typeof obterAvaliacoes==='function' ? (obterAvaliacoes(paciente)||[]) : (paciente?.avaliacoes||[]);
        } catch(_) { lista=paciente?.avaliacoes||[]; }
        const clinica=String(paciente?.clinica_id||'');
        return lista.filter(a=>a&&(!a.paciente_id||String(a.paciente_id)===String(paciente?.id))&&(!a.clinica_id||!clinica||String(a.clinica_id)===clinica)&&String(a.status||a.mapeamento?.status||a.mapeamento?.meta?.status||'').toLowerCase()!=='rascunho');
    }

    // Somente fontes documentais do próprio paciente; não gera contraindicações.
    function cuidadosPaciente(paciente){
        const avaliacoes=avaliacoesFinalizadas(paciente).slice().sort((a,b)=>dataRegistro(b).localeCompare(dataRegistro(a)));
        const itens=[],vistos=new Set();
        const adicionar=(texto,tipo,av,campo)=>{
            const valor=String(texto||'').trim();
            const chave=tipo+':'+normalizarTexto(valor);
            if(!valor||vistos.has(chave))return;
            vistos.add(chave);itens.push({texto:valor,tipo,data:dataRegistro(av),campo});
        };
        const frases=texto=>String(texto||'').split(/[\n;.!?]+/).map(s=>s.trim()).filter(Boolean);
        const relevante=texto=>/\bartrodese\b|\bartroplastia\b|\bprotese\b.*\b(quadril|bacia|joelho|ombro)\b|\b(amputacao|osteossintese|marca[ -]?passo)\b/.test(normalizarTexto(texto));
        // Conservador: uma frase negativa, familiar, planejada ou hipotética não vira antecedente próprio.
        const antecedenteProprio=texto=>! /\b(nega|negou|sem|nao|nunca|mae|pai|irmao|irma|familiar|familia|filho|filha|esposa|marido|indicacao|indicad[oa]|programad[oa]|agendad[oa]|planejad[oa]|aguarda|aguardando|possivel|suspeita|avaliar|se realizar|sera|vai realizar|para artroplastia|para artrodese|recomendad[oa])\b/.test(normalizarTexto(texto));
        const afirmacaoHMA=texto=>/^(artrodese|artroplastia|protese|amputacao|osteossintese|marca[ -]?passo)\b|\b(tem|possui|usa|apresenta|realizou|submetid[oa]|operad[oa]|antecedente de|historico de|historia de|pos[ -]operatorio)\b|\bcom (?:uma? )?(?:artrodese|protese|marca[ -]?passo)\b/.test(normalizarTexto(texto));
        avaliacoes.forEach(av=>{
            (Array.isArray(av.cirurgias)?av.cirurgias:[]).forEach(c=>{
                const texto=typeof c==='string'?c:c?.texto||c?.exibicao||c?.nome||'';
                if(relevante(texto)&&antecedenteProprio(texto))adicionar(texto,'Antecedente registrado',av,'cirurgias');
            });
            frases(av.hma).forEach(texto=>{
                if(relevante(texto)&&antecedenteProprio(texto)&&afirmacaoHMA(texto))adicionar(texto,'Relato a conferir',av,'HMA');
            });
        });
        // Restrições vigentes vêm apenas da avaliação mais recente, nunca de um pós-op antigo.
        const recente=avaliacoes[0],clinica=recente?.mapeamento?.clinicaEstruturada||{};
        const nota=clinica.contextoAnamnese?.campos?.contexto_trauma_observacao;
        if(nota&&frases(nota).some(t=>antecedenteProprio(t)))adicionar(nota,'Limitações e orientações registradas',recente,'Cirurgias e traumas');
        const r=clinica.restricoesPosOperatorias;
        if(r?.ativo){
            const carga={sem_carga:'Sem carga',toque:'Toque/contato',parcial:'Carga parcial',conforme_tolerado:'Carga conforme tolerado',total:'Carga total'};
            const partes=[r.procedimento,r.dataCirurgia&&`Cirurgia: ${r.dataCirurgia}`,carga[r.statusCarga],r.ortese&&`Órtese: ${r.ortese}`,r.restricaoADM&&`ADM: ${r.restricaoADM}`,r.proibicoes&&`Restrições: ${r.proibicoes}`,r.orientacoesCirurgiao&&`Orientações: ${r.orientacoesCirurgiao}`,r.observacoes,r.retornoMedico&&`Retorno: ${r.retornoMedico}`].filter(Boolean);
            adicionar(partes.join(' · ')||'Pós-operatório ativo sem detalhes; conferir orientações.','Pós-operatório registrado como ativo',recente,'Restrições pós-operatórias');
        }
        return itens.sort((a,b)=>Number(b.tipo.startsWith('Pós-operatório'))-Number(a.tipo.startsWith('Pós-operatório'))||Number(b.tipo.startsWith('Limitações'))-Number(a.tipo.startsWith('Limitações')));
    }

    function montarCuidados(paciente){
        const itens=cuidadosPaciente(paciente);
        if(!itens.length)return null; // Ausência de dados não equivale a liberação técnica.
        const box=document.createElement('details');box.className='ks-fisio-day-safety';
        const summary=document.createElement('summary');
        summary.textContent=`Cuidados clínicos · ${itens.length} registro(s)`;
        const preview=document.createElement('div');preview.className='ks-fisio-day-safety-preview';
        preview.textContent=itens.slice(0,2).map(i=>i.texto).join(' · ');
        const list=document.createElement('ul');
        itens.forEach(item=>{
            const li=document.createElement('li'),text=document.createElement('span'),source=document.createElement('small');
            text.textContent=item.texto;
            source.textContent=`${item.tipo} · ${item.campo}${item.data?' · '+item.data.split('-').reverse().join('/'):''}`;
            li.append(text,source);list.appendChild(li);
        });
        const hint=document.createElement('p');hint.textContent='Confira lado, nível, data e orientações atuais no prontuário. Antecedentes não estabelecem contraindicações automaticamente.';
        box.append(summary,list,hint);
        const wrapper=document.createElement('div');wrapper.className='ks-fisio-day-care';wrapper.append(preview,box);return wrapper;
    }

    function evolucoesPaciente(paciente){
        return Array.isArray(paciente?.evolucoes) ? paciente.evolucoes : [];
    }

    function formatarDiaMes(iso=''){
        const s=String(iso||'').slice(0,10);
        if(!/^\d{4}-\d{2}-\d{2}$/.test(s)) return '';
        const [,m,d]=s.split('-');
        return `${d}/${m}`;
    }

    function registroVinculadoAoAgendamento(registro,agendamentoId){
        const id=String(agendamentoId||'');
        const vinculo=String(registro?.agendamentoId||registro?.agendamento_id||'');
        return !!id && !!vinculo && id===vinculo;
    }

    function contextoClinico(paciente,agendamento,hoje,sequencia){
        const avaliacoes=avaliacoesFinalizadas(paciente);
        const temAvaliacao=avaliacoes.length>0;
        const avaliacaoHoje=avaliacoes.some(a=>registroVinculadoAoAgendamento(a,agendamento?.id));
        const evolucoes=evolucoesPaciente(paciente);
        const evolucaoHoje=evolucoes.some(e=>registroVinculadoAoAgendamento(e,agendamento?.id));
        const ultimaEvolucao=evolucoes.slice().sort((a,b)=>String(dataRegistro(a)).localeCompare(String(dataRegistro(b)))).at(-1);
        const ultimaEvolucaoData=dataRegistro(ultimaEvolucao);
        const procedimentoAvaliativo=sequencia.familia==='avaliacao';
        const modo=!temAvaliacao || procedimentoAvaliativo ? 'avaliacao' : 'evolucao';
        const registroHoje=modo==='avaliacao' ? avaliacaoHoje : evolucaoHoje;

        let detalhe='';
        if(registroHoje){
            detalhe=modo==='avaliacao' ? 'Avaliação clínica registrada hoje' : 'Evolução clínica registrada hoje';
        } else if(!temAvaliacao){
            detalhe=sequencia.primeiroAtendimentoClinica
                ? 'Primeiro atendimento na clínica · avaliação clínica pendente'
                : 'Avaliação clínica ainda não finalizada';
        } else if(procedimentoAvaliativo){
            detalhe='Revisar avaliação anterior e registrar o atendimento avaliativo';
        } else if(ultimaEvolucaoData){
            detalhe=`Evolução clínica pendente · última evolução em ${formatarDiaMes(ultimaEvolucaoData)}`;
        } else {
            detalhe='Evolução clínica pendente · avaliação anterior disponível';
        }

        return {
            modo,
            temAvaliacao,
            registroHoje,
            detalhe,
            rotuloSessao:sequencia.rotulo,
            resumoSessoes:sequencia.resumoSessoes,
            primeiroAtendimentoClinica:sequencia.primeiroAtendimentoClinica,
            familia:sequencia.familia
        };
    }

    function instanteHomeBrasilia(agora=new Date()){
        const partes=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(agora).map(p=>[p.type,p.value]));
        return {data:`${partes.year}-${partes.month}-${partes.day}`,hora:`${partes.hour}:${partes.minute}`,minutos:Number(partes.hour)*60+Number(partes.minute)};
    }

    function agendamentoEhReagendadoHome(agendamento){
        return /reagendamento\s+do\s+atendimento/i.test(String(agendamento?.observacoes||''));
    }

    function situacaoTemporal(agendamento,agoraMin){
        const status=String(agendamento?.status||'').toLowerCase();
        if(status==='cancelado') return {rotulo:'Cancelado',classe:'is-cancelled'};
        if(status==='falta_justificada'||status==='faltou') return {rotulo:'Falta justificada',classe:'is-absence'};
        if(status==='falta_nao_justificada') return {rotulo:'Falta não justificada',classe:'is-absence'};
        if(STATUS_CONCLUIDOS.has(status)) return {rotulo:'Atendimento concluído',classe:'is-done'};
        if(status==='em_recepcao') return {rotulo:'A ser atendido',classe:'is-waiting'};
        const inicio=horaMinutos(agendamento?.hora_inicio);
        const fim=horaMinutos(agendamento?.hora_fim);
        if(inicio!==null && agoraMin>=inicio && agoraMin<(fim!==null?fim:inicio+60)) return {rotulo:'Em atendimento',classe:'is-current'};
        if(agendamentoEhReagendadoHome(agendamento)) return {rotulo:'Remarcado',classe:'is-rescheduled'};
        return {rotulo:'A ser atendido',classe:'is-upcoming'};
    }

    function diaSemanaISOHome(dataISO){
        const [a,m,d]=String(dataISO||'').split('-').map(Number);
        return Number.isFinite(a)&&Number.isFinite(m)&&Number.isFinite(d) ? new Date(a,m-1,d).getDay() : new Date().getDay();
    }

    function intersectarJanelasHome(gerais,especificas){
        const out=[];
        (gerais||[]).forEach(g=>{
            const gi=horaMinutos(g.hora_inicio), gf=horaMinutos(g.hora_fim);
            (especificas||[]).forEach(e=>{
                const ei=horaMinutos(e.hora_inicio), ef=horaMinutos(e.hora_fim);
                const inicio=Math.max(gi,ei),fim=Math.min(gf,ef);
                if(Number.isFinite(inicio)&&Number.isFinite(fim)&&inicio<fim) out.push({inicio,fim});
            });
        });
        return out;
    }

    function janelasAtendimentoHome(dataISO,profissionalId){
        const horarios=Array.isArray(contextoAgendaHomeFisioterapeuta?.horarios)?contextoAgendaHomeFisioterapeuta.horarios:[];
        const dia=diaSemanaISOHome(dataISO), pid=String(profissionalId||'');
        const gerais=horarios.filter(h=>Number(h.dia_semana)===dia&&!h.profissional_id).map(h=>({inicio:horaMinutos(h.hora_inicio),fim:horaMinutos(h.hora_fim)})).filter(j=>Number.isFinite(j.inicio)&&Number.isFinite(j.fim)&&j.inicio<j.fim);
        const todas=horarios.filter(h=>String(h.profissional_id||'')===pid);
        if(!todas.length) return gerais;
        const especificas=todas.filter(h=>Number(h.dia_semana)===dia);
        if(!especificas.length) return [];
        return intersectarJanelasHome(
            gerais.map(j=>({hora_inicio:minutosHoraHome(j.inicio),hora_fim:minutosHoraHome(j.fim)})),
            especificas
        );
    }

    function minutosHoraHome(minutos){
        const m=Math.max(0,Math.min(1439,Math.round(Number(minutos)||0)));
        return `${String(Math.floor(m/60)).padStart(2,'0')}:${String(m%60).padStart(2,'0')}`;
    }

    function bloqueiosAtendimentoHome(dataISO,profissionalId){
        const bloqueios=Array.isArray(contextoAgendaHomeFisioterapeuta?.bloqueios)?contextoAgendaHomeFisioterapeuta.bloqueios:[];
        return bloqueios.filter(b=>String(b.data||'')===String(dataISO)&&(!b.profissional_id||String(b.profissional_id)===String(profissionalId))).map(b=>({
            inicio:b.hora_inicio?horaMinutos(b.hora_inicio):0,
            fim:b.hora_fim?horaMinutos(b.hora_fim):24*60
        })).filter(x=>Number.isFinite(x.inicio)&&Number.isFinite(x.fim)&&x.inicio<x.fim);
    }

    function statusOcupaHorarioHome(status){
        return ['pre_agendado','agendado','confirmado','em_recepcao'].includes(String(status||'').toLowerCase());
    }

    function intervalosLivresHome(dataISO,profissionalId,inicioJanela,fimJanela,atendimentos){
        const janelas=janelasAtendimentoHome(dataISO,profissionalId);
        const bloqueios=bloqueiosAtendimentoHome(dataISO,profissionalId);
        const ocupados=(atendimentos||[]).filter(a=>statusOcupaHorarioHome(a.status)).map(a=>({
            inicio:horaMinutos(a.hora_inicio),fim:horaMinutos(a.hora_fim)
        })).filter(x=>Number.isFinite(x.inicio)&&Number.isFinite(x.fim)&&x.inicio<x.fim);
        const indisponiveis=[...bloqueios,...ocupados].sort((a,b)=>a.inicio-b.inicio);
        const livres=[];
        janelas.forEach(j=>{
            const inicio=Math.max(j.inicio,inicioJanela),fim=Math.min(j.fim,fimJanela);
            if(inicio>=fim)return;
            let cursor=inicio;
            indisponiveis.forEach(b=>{
                if(b.fim<=cursor||b.inicio>=fim)return;
                if(b.inicio>cursor)livres.push({inicio:cursor,fim:Math.min(b.inicio,fim)});
                cursor=Math.max(cursor,Math.min(b.fim,fim));
            });
            if(cursor<fim)livres.push({inicio:cursor,fim});
        });
        return livres.filter(x=>x.fim-x.inicio>=10);
    }

    function agruparHorariosLivresComCancelamentos(itens,intervalosLivres){
        let restantes=intervalosLivres;
        for(const item of itens){
            if(item.situacao.classe!=='is-cancelled')continue;
            const fimCancelado=horaMinutos(item.agendamento.hora_fim);
            if(!Number.isFinite(fimCancelado)||fimCancelado<=item.inicio)continue;
            const faixas=[];
            restantes=restantes.flatMap(intervalo=>{
                const inicio=Math.max(intervalo.inicio,item.inicio),fim=Math.min(intervalo.fim,fimCancelado);
                if(inicio>=fim)return [intervalo];
                faixas.push(`${minutosHoraHome(inicio)}–${minutosHoraHome(fim)}`);
                const sobras=[];
                if(intervalo.inicio<inicio)sobras.push({inicio:intervalo.inicio,fim:inicio});
                if(fim<intervalo.fim)sobras.push({inicio:fim,fim:intervalo.fim});
                return sobras;
            });
            if(faixas.length)item.clinica.detalhe+=` · horário livre ${faixas.join(', ')}`;
        }
        return restantes;
    }

    async function abrirProntuario(pacienteId,nome){
        if(!pacienteId) return;
        try {
            if(typeof definirPacienteContexto==='function') await definirPacienteContexto(String(pacienteId));
            else localStorage.setItem('kinesys_paciente_contexto',String(pacienteId));
        } catch(_) {}
        if(typeof navegarPara==='function') navegarPara('tela_buscar');
        setTimeout(async()=>{
            const busca=document.getElementById('input_busca_paciente');
            if(busca) busca.value=String(nome||'');
            try {
                if(typeof renderizarTabelaProntuarios==='function') await renderizarTabelaProntuarios(String(nome||''));
                if(typeof definirPacienteContexto==='function') await definirPacienteContexto(String(pacienteId));
            } catch(_) {}
        },0);
    }

    async function abrirRegistroClinico(pacienteId,modo,agendamentoId){
        if(typeof window.definirAgendamentoClinicoContexto==='function') window.definirAgendamentoClinicoContexto(String(agendamentoId||''),String(pacienteId||''),String(modo||''));
        if(!pacienteId) return;
        if(typeof abrirAtendimentoDoPainel==='function'){
            await abrirAtendimentoDoPainel(String(pacienteId),modo);
            return;
        }
        try { localStorage.setItem('kinesys_paciente_contexto',String(pacienteId)); } catch(_) {}
        if(typeof navegarPara==='function') navegarPara(modo==='evolucao'?'tela_evolucao':'tela_avaliacao');
    }

    function criarBotao(texto,classe,acao){
        const b=document.createElement('button');
        b.type='button';
        b.className=classe;
        b.textContent=texto;
        b.addEventListener('click',acao);
        return b;
    }

    function numeroClinico(valor){
        if(valor===''||valor===null||valor===undefined)return null;
        const numero=Number(valor);
        return Number.isFinite(numero)?Math.max(0,Math.min(10,numero)):null;
    }

    function pontosEvolucaoPaciente(paciente){
        const pontos=[];
        avaliacoesFinalizadas(paciente).forEach(av=>{
            const eva=numeroClinico(av?.evaInicial!==undefined?av.evaInicial:av?.eva_inicial);
            if(eva===null)return;
            pontos.push({data:dataRegistro(av),eva,tipo:'Avaliação',estado:'Avaliação inicial'});
        });
        evolucoesPaciente(paciente).forEach(ev=>{
            if(ev?.paciente_id&&String(ev.paciente_id)!==String(paciente?.id))return;
            if(ev?.clinica_id&&paciente?.clinica_id&&String(ev.clinica_id)!==String(paciente.clinica_id))return;
            const eva=numeroClinico(ev?.eva);
            if(eva===null)return;
            const estado=String(ev?.dadosEstruturados?.estadoClinico||'').trim();
            pontos.push({data:dataRegistro(ev),eva,tipo:'Evolução',estado:estado||'Não informado'});
        });
        return pontos.filter(p=>p.data).sort((a,b)=>a.data.localeCompare(b.data));
    }

    function garantirDialogAnaliseEvolucao(){
        let dialog=document.getElementById('ks_fisio_evolution_dialog');
        if(dialog)return dialog;
        dialog=document.createElement('dialog');
        dialog.id='ks_fisio_evolution_dialog';
        dialog.className='ks-fisio-evolution-dialog';
        dialog.setAttribute('aria-labelledby','ks_fisio_evolution_title');
        dialog.innerHTML=`
            <div class="ks-fisio-evolution-head">
                <div><span>EVOLUÇÃO CLÍNICA</span><h2 id="ks_fisio_evolution_title">Análise da evolução</h2><p id="ks_fisio_evolution_patient"></p></div>
                <button type="button" data-ks-evolution-close aria-label="Fechar análise">×</button>
            </div>
            <div class="ks-fisio-evolution-body" id="ks_fisio_evolution_body"></div>`;
        dialog.querySelector('[data-ks-evolution-close]')?.addEventListener('click',()=>dialog.close());
        dialog.addEventListener('cancel',event=>{event.preventDefault();dialog.close();});
        document.body.appendChild(dialog);
        return dialog;
    }

    function graficoEvolucaoSVG(pontos,opcoes={}){
        const escaparSVG=valor=>String(valor??'').replace(/[&<>"']/g,caractere=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[caractere]));
        const largura=640,altura=opcoes.compacto?150:260,margem={top:20,right:24,bottom:44,left:42};
        const areaW=largura-margem.left-margem.right,areaH=altura-margem.top-margem.bottom;
        const x=i=>margem.left+(pontos.length<=1?areaW/2:(i*areaW/(pontos.length-1)));
        const y=eva=>margem.top+((10-eva)/10)*areaH;
        const linhas=[0,2,4,6,8,10].map(v=>`<g><line x1="${margem.left}" y1="${y(v)}" x2="${largura-margem.right}" y2="${y(v)}"/><text x="${margem.left-12}" y="${y(v)+4}" text-anchor="end">${v}</text></g>`).join('');
        const trilha=pontos.map((p,i)=>`${x(i)},${y(p.eva)}`).join(' ');
        const passo=Math.max(1,Math.ceil(pontos.length/6));
        const marcadores=pontos.map((p,i)=>{
            const data=formatarDiaMes(p.data);
            return `<g class="ks-fisio-chart-point"><circle cx="${x(i)}" cy="${y(p.eva)}" r="5"/><title>${escaparSVG(data)} · EVA ${p.eva}/10 · ${escaparSVG(p.estado)}</title>${i%passo===0||i===pontos.length-1?`<text x="${x(i)}" y="${altura-16}" text-anchor="middle">${escaparSVG(data)}</text>`:''}</g>`;
        }).join('');
        return `<svg class="ks-fisio-evolution-chart" viewBox="0 0 ${largura} ${altura}" role="img" aria-label="Gráfico da intensidade da dor ao longo do tratamento"><g class="ks-fisio-chart-grid">${linhas}</g><polyline class="ks-fisio-chart-line" points="${trilha}"/>${marcadores}</svg>`;
    }

    function abrirAnaliseEvolucao(paciente,nome){
        const dialog=garantirDialogAnaliseEvolucao();
        const titulo=document.getElementById('ks_fisio_evolution_patient');
        const body=document.getElementById('ks_fisio_evolution_body');
        if(titulo)titulo.textContent=String(nome||paciente?.nome||'Paciente');
        if(!body)return;
        const pontos=pontosEvolucaoPaciente(paciente);
        if(!pontos.length){
            body.innerHTML='<div class="ks-fisio-evolution-empty"><strong>Ainda não há dados suficientes para o gráfico</strong><span>Registre a avaliação com EVA ou uma evolução para iniciar a curva clínica.</span></div>';
        }else{
            const primeiro=pontos[0],ultimo=pontos[pontos.length-1],variacao=ultimo.eva-primeiro.eva;
            const tendencia=pontos.length<2?'Dados insuficientes para tendência':variacao<0?`redução de ${Math.abs(variacao)} ponto(s)`:variacao>0?`aumento de ${variacao} ponto(s)`:'estabilidade';
            body.innerHTML=`<div class="ks-fisio-evolution-summary"><span><small>Registros</small><strong>${pontos.length}</strong></span><span><small>EVA mais recente</small><strong>${ultimo.eva}/10</strong></span><span><small>Tendência</small><strong>${tendencia}</strong></span></div>${graficoEvolucaoSVG(pontos)}<div class="ks-fisio-evolution-legend"><span><i></i>EVA registrada</span><small>A curva apresenta a intensidade da dor documentada em avaliações e evoluções.</small></div>`;
        }
        if(!dialog.open)dialog.showModal();
    }

    function prepararCabecalho(card,total=0){
        card.classList.add('ks-fisio-util','ks-fisio-util-compact');
        card.classList.remove('is-expanded');
        const eyebrow=card.querySelector('.eyebrow');
        if(eyebrow) eyebrow.textContent='ROTINA CLÍNICA';
        const titulo=document.getElementById('painel_fisio_titulo');
        if(titulo) titulo.textContent='Meu dia clínico';
        const resumo=document.getElementById('painel_fisio_resumo');
        if(resumo){resumo.setAttribute('role','status');resumo.setAttribute('aria-live','polite');}
        const header=card.querySelector('.card-header');
        if(!header)return;
        let actions=header.querySelector('.ks-fisio-header-actions');
        if(!actions){actions=document.createElement('div');actions.className='ks-fisio-header-actions';header.appendChild(actions);}
        // O botão de Pendências também fica no cabeçalho até o Início levá-lo para o grupo de ações; ele nunca é o Atualizar.
        const original=Array.from(header.children).find(el=>el.tagName==='BUTTON'&&el.id!=='ks_prof_pendencias_btn');
        if(original){
            original.textContent='Atualizar';
            original.onclick=null;
            original.removeAttribute('onclick');
            if(!original.dataset.ksMeuDiaManual){
                original.dataset.ksMeuDiaManual='1';
                original.addEventListener('click',()=>atualizarPainelFisioterapeuta({motivo:'manual'}));
            }
            actions.appendChild(original);
        }
        let agenda=actions.querySelector('[data-ks-fisio-agenda]');
        if(!agenda){agenda=criarBotao('Agenda','btn-secondary',()=>{if(typeof navegarPara==='function')navegarPara('tela_agenda');});agenda.dataset.ksFisioAgenda='1';actions.prepend(agenda);}
        const toggle=actions.querySelector('[data-ks-fisio-toggle]');
        if(toggle)toggle.remove();
        card.dataset.ksTotal=String(total||0);
    }

    function montarLinha(item){
        const {agendamento,paciente,nome,clinica,situacao,registroPendente}=item;
        const row=document.createElement('article');
        row.className=`ks-fisio-day-row ${situacao.classe}${registroPendente?' has-record-pending':''}`;
        row.dataset.agendamentoId=String(agendamento.id||'');
        const time=document.createElement('div');time.className='ks-fisio-day-time';
        const horario=document.createElement('strong');horario.textContent=String(agendamento.hora_inicio||'').slice(0,5)||'—';
        const badge=document.createElement('span');badge.className='ks-fisio-day-status';badge.textContent=situacao.rotulo;time.append(horario,badge);
        const content=document.createElement('div');content.className='ks-fisio-day-content';
        const patientName=document.createElement('strong');patientName.className='ks-fisio-day-patient-name';patientName.textContent=nome;
        const category=document.createElement('div');category.className='ks-fisio-day-category';category.textContent=clinica.rotuloSessao;
        const detail=document.createElement('p');detail.className='ks-fisio-day-detail';detail.textContent=paciente||situacao.classe==='is-cancelled'?clinica.detalhe:'Prontuário indisponível · atualize para verificar avaliação e cuidados';
        content.appendChild(patientName);
        const ultimaAvaliacao=paciente&&avaliacoesFinalizadas(paciente).slice().sort((a,b)=>String(b.realizadoEm||b.realizado_em||b.dataHoraISO||dataRegistro(b)).localeCompare(String(a.realizadoEm||a.realizado_em||a.dataHoraISO||dataRegistro(a)))||String(b.id||'').localeCompare(String(a.id||'')))[0];
        const diagnostico=String(ultimaAvaliacao?.mapeamento?.clinicaEstruturada?.diagnosticoProfissional||'').trim();
        if(diagnostico){const dx=document.createElement('p');dx.className='ks-fisio-day-diagnosis';dx.textContent='Diagnóstico: '+diagnostico;content.appendChild(dx);}
        const cuidados=paciente&&montarCuidados(paciente);if(cuidados)content.appendChild(cuidados);
        content.appendChild(category);
        if(clinica.resumoSessoes){const sessoes=document.createElement('p');sessoes.className='ks-fisio-day-detail';sessoes.dataset.ksResumoSessoes='1';sessoes.textContent=clinica.resumoSessoes;content.appendChild(sessoes);}
        content.appendChild(detail);
        const actions=document.createElement('div');actions.className='ks-fisio-day-actions';
        const status=String(agendamento.status||'').toLowerCase();
        const bloqueiaAcao=STATUS_AUSENCIA.has(status)||status==='cancelado';
        if(!bloqueiaAcao&&paciente&&!paciente.__dadosLocaisPendentes){
            const modoDestino=clinica.familia==='avaliacao' ? 'avaliacao' : 'evolucao';
            const labelDestino=modoDestino==='avaliacao' ? (clinica.temAvaliacao?'Reavaliar':'Realizar avaliação') : 'Evolução';
            if(paciente)actions.appendChild(criarBotao('Análise da evolução','btn-secondary ks-fisio-analysis-btn',()=>abrirAnaliseEvolucao(paciente,nome)));
            if(!clinica.temAvaliacao&&modoDestino!=='avaliacao')actions.appendChild(criarBotao('Realizar avaliação','btn-primary',()=>abrirRegistroClinico(agendamento.paciente_id,'avaliacao',agendamento.id)));
            actions.appendChild(criarBotao(labelDestino,'btn-primary',()=>abrirRegistroClinico(agendamento.paciente_id,modoDestino,agendamento.id)));
            if(clinica.registroHoje){const done=document.createElement('span');done.className='ks-fisio-record-done';done.textContent='Registro concluído';actions.appendChild(done);}
        }
        if(!paciente)row.classList.add('has-missing-record');
        row.append(time,content,actions);return row;
    }

    function montarLinhaLivre(intervalo){
        const row=document.createElement('article');row.className='ks-fisio-day-row is-free';
        const time=document.createElement('div');time.className='ks-fisio-day-time';
        const horario=document.createElement('strong');horario.textContent=minutosHoraHome(intervalo.inicio);
        const badge=document.createElement('span');badge.className='ks-fisio-day-status';badge.textContent='Livre';time.append(horario,badge);
        const content=document.createElement('div');content.className='ks-fisio-day-content';
        const nome=document.createElement('strong');nome.className='ks-fisio-day-patient-name';nome.textContent='Horário livre';
        const faixa=document.createElement('div');faixa.className='ks-fisio-day-category';faixa.textContent=`${minutosHoraHome(intervalo.inicio)}–${minutosHoraHome(intervalo.fim)}`;
        const detalhe=document.createElement('p');detalhe.className='ks-fisio-day-detail';detalhe.textContent='Disponível para novo agendamento';content.append(nome,faixa,detalhe);
        const actions=document.createElement('div');actions.className='ks-fisio-day-actions';row.append(time,content,actions);return row;
    }

    function pontuacaoPrioridade(item){
        const classe=String(item?.situacao?.classe||'');
        if(classe==='is-current') return 0;
        if(classe==='is-waiting') return 1;
        if(classe==='is-rescheduled') return 2;
        if(classe==='is-upcoming') return 3;
        if(classe==='is-done') return 4;
        if(classe==='is-cancelled'||classe==='is-absence') return 5;
        return 6;
    }

    async function carregarHistoricoAgenda(atendimentos,hoje,perfilInicial){
        const ids=[...new Set((atendimentos||[]).map(a=>String(a?.paciente_id||'')).filter(Boolean))];
        if(!ids.length) return [];
        const clinicaId=String(perfilInicial?.clinica_id||'').trim();
        if(!clinicaId)return null;
        const registros=[],vistos=new Set(),tamanhoPagina=500;
        let semRelacao=false;
        try{
            for(let inicio=0; ; inicio+=tamanhoPagina){
                if(!perfilAtualEquivale(perfilInicial))return null;
                const consultar=()=>_supabase.from('agendamentos')
                    .select('id,clinica_id,paciente_id,plano_id,procedimento_id,data,hora_inicio,status'+(semRelacao?'':',procedimentos(nome)'))
                    .eq('clinica_id',clinicaId).in('paciente_id',ids).lte('data',hoje).neq('status','cancelado')
                    .order('data').order('hora_inicio').order('id').range(inicio,inicio+tamanhoPagina-1);
                let q=await consultar();
                if(q.error&&!semRelacao&&/procedimentos|relationship|schema cache/i.test(String(q.error.message||''))){semRelacao=true;q=await consultar();}
                if(q.error||!Array.isArray(q.data))return null;
                const novos=q.data.filter(r=>r?.id&&!vistos.has(String(r.id)));
                if(q.data.length&&!novos.length)return null;
                for(const r of novos){vistos.add(String(r.id));registros.push(r);}
                if(q.data.length<tamanhoPagina)return registros;
            }
        }catch(_){return null;}
    }

    async function resolverProfissionalHomeFisioterapeuta(perfilInicial){
        const perfil=perfilInicial || (typeof usuarioLogado!=='undefined' ? usuarioLogado : null);
        const perfilId=String(perfil?.id||'').trim();
        const clinicaId=String(perfil?.clinica_id||'').trim();
        if(!perfilId) return '';
        const {data:contexto,error}=await _supabase.rpc('kinesys_contexto_agenda');
        if(error) throw error;
        contextoAgendaHomeFisioterapeuta=contexto||null;
        if(!perfilAtualEquivale(perfilInicial)) return '';
        if(String(contexto?.perfil_id||'')!==perfilId) throw new Error('A sessão mudou. Entre novamente.');
        if(clinicaId && String(contexto?.clinica_id||'')!==clinicaId) throw new Error('A clínica da sessão mudou. Entre novamente.');
        const profissionais=Array.isArray(contexto?.profissionais) ? contexto.profissionais : [];
        const proprio=profissionais.find(p=>String(p?.id||'')===perfilId && p?.aparece_na_agenda!==false);
        return String(proprio?.id||'');
    }

    function resumoTimeline(itens,livres,emAtendimento,concluidos,registrosPendentes){
        // Espaço fixo dentro de cada parte: a quebra de linha só acontece entre as partes, nunca deixa uma palavra sozinha.
        const contar=(n,um,varios)=>`${n}\u00a0${(n===1?um:varios).replace(/ /g,'\u00a0')}`;
        const partes=[];
        if(itens.length)partes.push(contar(itens.length,'atendimento','atendimentos'));
        if(livres.length)partes.push(contar(livres.length,'horário livre','horários livres'));
        if(emAtendimento)partes.push(`${emAtendimento}\u00a0em\u00a0atendimento`);
        if(concluidos)partes.push(contar(concluidos,'concluído','concluídos'));
        if(registrosPendentes)partes.push(contar(registrosPendentes,'registro pendente','registros pendentes'));
        return partes.join(' · ');
    }

    function aplicarSnapshotPainelFisioterapeuta({card,lista,resumo,timeline,itens,livres,emAtendimento,concluidos,registrosPendentes}){
        const fragmento=document.createDocumentFragment();
        if(!timeline.length){
            const empty=document.createElement('div');
            empty.className='ks-fisio-painel-vazio';
            empty.textContent='Não há atividade clínica disponível nesta janela. Abra a Agenda para consultar outros horários.';
            fragmento.appendChild(empty);
            resumo.textContent='';
        } else {
            timeline.forEach(item=>fragmento.appendChild(item.tipo==='livre'?montarLinhaLivre(item.intervalo):montarLinha(item)));
            resumo.textContent=resumoTimeline(itens,livres,emAtendimento,concluidos,registrosPendentes);
        }
        prepararCabecalho(card,timeline.length);
        lista.replaceChildren(fragmento);
        totalRenderizacoes++;
    }

    async function carregarPainelFisioterapeutaUtil({motivo='manual'}={}){
        const revisao=++revisaoCargaPainelFisioterapeuta;
        ultimoMotivoCargaPainelFisioterapeuta=String(motivo||'manual');
        const card=document.getElementById('card_painel_fisioterapeuta');
        if(!card)return false;
        const eh=perfilFisioterapeuta();card.hidden=!eh;if(!eh)return false;
        prepararCabecalho(card,Number(card.dataset.ksTotal||0));
        const resumo=document.getElementById('painel_fisio_resumo'),lista=document.getElementById('painel_fisio_lista');
        if(!resumo||!lista)return false;
        if(!painelFisioterapeutaInicializado)resumo.textContent='Carregando sua agenda…';
        if(typeof _supabase==='undefined'||!_supabase){resumo.textContent='Não foi possível acessar sua agenda agora.';return false;}

        const perfilInicial=typeof usuarioLogado!=='undefined'?usuarioLogado:null;
        let profissionalId='';
        try{profissionalId=await resolverProfissionalHomeFisioterapeuta(perfilInicial);}catch(_){
            if(revisao===revisaoCargaPainelFisioterapeuta&&perfilAtualEquivale(perfilInicial))resumo.textContent='Não foi possível verificar seu vínculo com a agenda.';
            return false;
        }
        if(revisao!==revisaoCargaPainelFisioterapeuta||!perfilAtualEquivale(perfilInicial))return false;
        if(!profissionalId){resumo.textContent='Vincule seu perfil a um profissional da agenda para ver o seu dia clínico.';return false;}

        const agora=instanteHomeBrasilia(),hoje=agora.data,inicioJanela=agora.minutos,fimJanela=Math.min(24*60,inicioJanela+JANELA_HOME_MINUTOS);
        let consulta=await _supabase.from('agendamentos')
            .select('id,clinica_id,paciente_id,plano_id,procedimento_id,data,hora_inicio,hora_fim,status,observacoes,pacientes(id,nome),procedimentos(nome,duracao_minutos)')
            .eq('clinica_id',perfilInicial.clinica_id).eq('data',hoje).eq('profissional_id',profissionalId).order('hora_inicio');
        if(consulta.error&&/procedimentos|hora_fim|observacoes|relationship|schema cache/i.test(String(consulta.error.message||''))){
            consulta=await _supabase.from('agendamentos')
                .select('id,clinica_id,paciente_id,plano_id,procedimento_id,data,hora_inicio,hora_fim,status,observacoes,pacientes(id,nome)')
                .eq('clinica_id',perfilInicial.clinica_id).eq('data',hoje).eq('profissional_id',profissionalId).order('hora_inicio');
        }
        if(revisao!==revisaoCargaPainelFisioterapeuta||!perfilAtualEquivale(perfilInicial))return false;
        if(consulta.error){resumo.textContent='Não foi possível carregar seus atendimentos agora.';return false;}

        const atendimentosHoje=consulta.data||[];
        const iniciosComAtendimento=new Set(atendimentosHoje.filter(a=>{
            const status=String(a.status||'').toLowerCase();
            return statusOcupaHorarioHome(status)||STATUS_CONCLUIDOS.has(status)||STATUS_AUSENCIA.has(status);
        }).map(a=>horaMinutos(a.hora_inicio)));
        const atendimentos=atendimentosHoje.filter(a=>{
            const inicio=horaMinutos(a.hora_inicio),fim=horaMinutos(a.hora_fim);
            if(!Number.isFinite(inicio))return false;
            if(String(a.status||'').toLowerCase()==='cancelado'&&iniciosComAtendimento.has(inicio))return false;
            const termino=Number.isFinite(fim)&&fim>inicio?fim:inicio+30;
            return termino>inicioJanela&&inicio<fimJanela;
        });
        let pacientes=[];try{pacientes=typeof obterPacientesSalvos==='function'?await obterPacientesSalvos():[];}catch(_){}
        if(revisao!==revisaoCargaPainelFisioterapeuta||!perfilAtualEquivale(perfilInicial))return false;
        const mapaPacientes=new Map((pacientes||[]).filter(p=>!p.clinica_id||String(p.clinica_id)===String(perfilInicial?.clinica_id||'')).map(p=>[String(p.id||''),p]));
        const historico=await carregarHistoricoAgenda(atendimentos,hoje,perfilInicial);
        if(revisao!==revisaoCargaPainelFisioterapeuta||!perfilAtualEquivale(perfilInicial))return false;

        let concluidos=0,registrosPendentes=0,emAtendimento=0;
        const itens=atendimentos.map(a=>{
            const status=String(a.status||'').toLowerCase();if(STATUS_CONCLUIDOS.has(status))concluidos++;
            const paciente=mapaPacientes.get(String(a.paciente_id||'')),seq=sequenciaDoAtendimento(a,historico,hoje);
            let clinica=contextoClinico(paciente,a,hoje,seq),situacao=situacaoTemporal(a,inicioJanela);
            if(situacao.classe==='is-current')emAtendimento++;
            if(status==='cancelado')clinica={...clinica,detalhe:'Atendimento cancelado'};
            else if(agendamentoEhReagendadoHome(a))clinica={...clinica,detalhe:'Atendimento remarcado para este horário'};
            else if(status==='em_recepcao')clinica={...clinica,detalhe:'Paciente em espera na recepção'};
            const registroPendente=STATUS_CONCLUIDOS.has(status)&&!clinica.registroHoje;
            if(registroPendente)registrosPendentes++;
            return {tipo:'atendimento',inicio:horaMinutos(a.hora_inicio),agendamento:a,paciente,nome:String(a.pacientes?.nome||paciente?.nome||'Paciente'),clinica,situacao,registroPendente};
        });
        const livres=intervalosLivresHome(hoje,profissionalId,inicioJanela,fimJanela,atendimentosHoje);
        const linhasLivres=agruparHorariosLivresComCancelamentos(itens,livres).map(x=>({tipo:'livre',inicio:x.inicio,intervalo:x}));
        const timeline=[...itens,...linhasLivres].sort((a,b)=>a.inicio-b.inicio||(a.tipo==='atendimento'?-1:1));
        if(revisao!==revisaoCargaPainelFisioterapeuta||!perfilAtualEquivale(perfilInicial))return false;

        aplicarSnapshotPainelFisioterapeuta({card,lista,resumo,timeline,itens,livres,emAtendimento,concluidos,registrosPendentes});
        // Só depois de desenhar: a assinatura descreve exatamente o que está na tela.
        assinaturaMeuDiaRenderizada=assinaturaMeuDia(atendimentosHoje,inicioJanela,hoje);
        referenciaMeuDia={perfil:perfilInicial,profissionalId,data:hoje};
        prontuarioHomeDesatualizado=false;
        painelFisioterapeutaInicializado=true;
        document.dispatchEvent(new CustomEvent('kinesys:meu-dia-atualizado'));
        return true;
    }

    // Assinatura: dados do dia (id/status/horários) + quais atendimentos estão na janela
    // de 5h e qual está em andamento agora (o Meu dia muda com o relógio também).
    function assinaturaMeuDia(lista,agoraMin,data){
        const linhas=(lista||[]).map(a=>[a.id,a.status,String(a.hora_inicio||'').slice(0,5),String(a.hora_fim||'').slice(0,5)].join('|')).sort();
        const fimJanela=Math.min(24*60,agoraMin+JANELA_HOME_MINUTOS);
        const naJanela=[],agora=[];
        (lista||[]).forEach(a=>{
            const ini=horaMinutos(a.hora_inicio),fim=horaMinutos(a.hora_fim);if(!Number.isFinite(ini))return;
            const termino=Number.isFinite(fim)&&fim>ini?fim:ini+30;
            if(termino>agoraMin&&ini<fimJanela)naJanela.push(String(a.id));
            if(agoraMin>=ini&&agoraMin<termino)agora.push(String(a.id));
        });
        return data+'#'+linhas.join(';')+'#'+naJanela.sort().join(',')+'#'+agora.sort().join(',');
    }

    // Consulta mínima (id, status, horários) do dia do profissional já resolvido na última carga.
    // Só recarrega o Meu dia quando algo mudou. Nunca chama a RPC de contexto.
    async function verificarMudancaMeuDia(){
        const ref=referenciaMeuDia;
        if(!ref||!ref.profissionalId||!perfilFisioterapeuta()||!perfilAtualEquivale(ref.perfil))return {verificado:false,motivo:'sem-referencia'};
        if(cargaPainelFisioterapeutaEmAndamento)return {verificado:false,motivo:'carregando'};
        if(typeof _supabase==='undefined'||!_supabase)return {verificado:false,motivo:'sem-conexao'};
        const agora=instanteHomeBrasilia();
        const consulta=await _supabase.from('agendamentos').select('id,status,hora_inicio,hora_fim')
            .eq('clinica_id',ref.perfil.clinica_id).eq('data',agora.data).eq('profissional_id',ref.profissionalId).order('hora_inicio');
        if(referenciaMeuDia!==ref||!perfilAtualEquivale(ref.perfil))return {verificado:false,motivo:'contexto-mudou'};
        if(consulta.error)throw consulta.error;
        const mudou=assinaturaMeuDia(consulta.data||[],agora.minutos,agora.data)!==assinaturaMeuDiaRenderizada;
        if(mudou)await atualizarPainelFisioterapeuta({motivo:'automatico'});
        return {verificado:true,mudou};
    }

    function atualizarPainelFisioterapeuta(opcoes={}){
        if(cargaPainelFisioterapeutaEmAndamento&&!['agenda','prontuario'].includes(opcoes.motivo))return cargaPainelFisioterapeutaEmAndamento;
        const carga=Promise.resolve(carregarPainelFisioterapeutaUtil(opcoes))
            .finally(()=>{if(cargaPainelFisioterapeutaEmAndamento===carga)cargaPainelFisioterapeutaEmAndamento=null;});
        cargaPainelFisioterapeutaEmAndamento=carga;
        return carga;
    }

    function garantirPainelFisioterapeuta(){
        if(prontuarioHomeDesatualizado)return atualizarPainelFisioterapeuta({motivo:'prontuario'});
        if(cargaInicialSolicitada)return cargaPainelFisioterapeutaEmAndamento||Promise.resolve(painelFisioterapeutaInicializado);
        if(!perfilFisioterapeuta())return Promise.resolve(false);
        cargaInicialSolicitada=true;
        return atualizarPainelFisioterapeuta({motivo:'inicial'});
    }

    function aoAtivarTelaMeuDia(event){
        const id=String(event?.detail?.id||'');
        if(id==='tela_login'){
            revisaoCargaPainelFisioterapeuta++;
            cargaInicialSolicitada=false;
            cargaPainelFisioterapeutaEmAndamento=null;
            painelFisioterapeutaInicializado=false;
            contextoAgendaHomeFisioterapeuta=null;
            prontuarioHomeDesatualizado=false;
            return;
        }
        if(id==='tela_home'){
            garantirPainelFisioterapeuta();
            return;
        }
        if(id==='tela_agenda'){
            atualizarPainelFisioterapeuta({motivo:'agenda'}).catch(()=>false);
        }
    }

    document.addEventListener('kinesys:tela-ativada',aoAtivarTelaMeuDia);
    document.addEventListener('kinesys:avaliacao-salva',event=>{
        const perfil=typeof usuarioLogado!=='undefined'?usuarioLogado:null;
        if(!perfilFisioterapeuta()||String(event.detail?.clinicaId||'')!==String(perfil?.clinica_id||''))return;
        prontuarioHomeDesatualizado=true;
        revisaoCargaPainelFisioterapeuta++; // Uma resposta anterior ao salvamento não pode recolocar o botão.
        if(document.getElementById('tela_home')?.classList.contains('ativa'))garantirPainelFisioterapeuta().catch(()=>false);
    });

    window.KineSysAnaliseEvolucao=Object.freeze({pontos:pontosEvolucaoPaciente,grafico:graficoEvolucaoSVG,abrir:abrirAnaliseEvolucao});

    window.KineSysMeuDiaClinico=Object.freeze({
        version:'1.26.0-avaliacao-cuidados',
        refresh:atualizarPainelFisioterapeuta,
        verificarMudanca:verificarMudancaMeuDia,
        ensure:garantirPainelFisioterapeuta,
        status(){
            return Object.freeze({
                initialized:painelFisioterapeutaInicializado,
                renders:totalRenderizacoes,
                loading:!!cargaPainelFisioterapeutaEmAndamento,
                revision:revisaoCargaPainelFisioterapeuta,
                lastReason:ultimoMotivoCargaPainelFisioterapeuta
            });
        }
    });

    function iniciarMeuDia(){
        if(document.getElementById('tela_home')?.classList.contains('ativa'))garantirPainelFisioterapeuta();
    }
    if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',iniciarMeuDia,{once:true});
    else iniciarMeuDia();
})();

