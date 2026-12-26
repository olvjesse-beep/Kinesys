/* KineSys — formulário da Evolução: texto não salvo por paciente e limpeza dos campos. */
/* Texto em digitação pertence a um paciente: ao trocar, fica guardado na memória e volta com ele. */
const rascunhosEvolucao=new Map();
let donoFormularioEvolucao='';
const CAMPOS_RASCUNHO_EVOLUCAO='#tela_evolucao input[id^="evo_"]:not(#evo_paciente_select_busca), #tela_evolucao input[name="evo_estado"], #eva_slider_evo, #tela_evolucao textarea[id^="evo_"], #evo_resposta_24h, #evo_edema';
function evolucaoTemTextoNaoSalvo(){
    return ['evo_relato','evo_novo_exame_texto','evo_intercorrencia_texto','evo_medicacao_texto','evo_alerta_texto','evo_justificativa_excecao'].some(id=>document.getElementById(id)?.value.trim());
}
function trocarDonoFormularioEvolucao(pacienteId){
    const novo=String(pacienteId||''),anterior=donoFormularioEvolucao;
    if(novo===anterior)return;
    donoFormularioEvolucao=novo;
    if(!anterior)return;
    if(evolucaoEdicaoId){cancelarEdicaoEvolucao(true);mostrarToastKineSys('A edição da evolução anterior foi cancelada. O registro salvo não mudou.','aviso');}
    else if(evolucaoTemTextoNaoSalvo())rascunhosEvolucao.set(anterior,[...document.querySelectorAll(CAMPOS_RASCUNHO_EVOLUCAO)].map(el=>[el,/checkbox|radio/.test(el.type)?el.checked:el.value]));
    const guardado=rascunhosEvolucao.has(anterior);
    limparFormularioEvolucao();
    const seu=rascunhosEvolucao.get(novo);
    if(seu){
        rascunhosEvolucao.delete(novo);
        seu.forEach(([el,v])=>{if(/checkbox|radio/.test(el.type))el.checked=v;else el.value=v;});
        window.atualizarEvaEvolucaoKineSys?.();window.KineSysEvolucaoUI?.atualizar();
    }
    if(guardado)mostrarToastKineSys('O texto não salvo do paciente anterior foi guardado. Selecione-o de novo para continuar.','aviso');
}
window.addEventListener?.('beforeunload',event=>{
    if(usuarioLogado&&(rascunhosEvolucao.size||evolucaoTemTextoNaoSalvo())){event.preventDefault();event.returnValue='';}
});
function limparFormularioEvolucao(){
    const estadoVazio=document.querySelector('input[name="evo_estado"][value=""]');if(estadoVazio)estadoVazio.checked=true;
    const evaAvaliada=document.getElementById('evo_eva_avaliada');if(evaAvaliada)evaAvaliada.checked=false;
    window.atualizarEvaEvolucaoKineSys?.();
    ['evo_relato','evo_novo_exame_texto','evo_intercorrencia_texto','evo_medicacao_texto','evo_alerta_texto','evo_dor_durante','evo_dor_24h','evo_rpe','evo_duracao','evo_justificativa_excecao','evo_resposta_24h','evo_edema'].forEach(id=>{const el=document.getElementById(id);if(el)el.value='';});['evo_excecao_sem_avaliacao','evo_nova_intercorrencia','evo_mudanca_medicacao','evo_novo_exame','evo_novo_alerta'].forEach(id=>{const el=document.getElementById(id);if(el)el.checked=false;});window.KineSysEvolucaoUI?.atualizar();
}

// Saída do sistema com evolução digitada: falso mantém a sessão aberta.
async function confirmarSaidaEvolucaoKineSys(){
    if(!usuarioLogado||(!rascunhosEvolucao.size&&!evolucaoTemTextoNaoSalvo()))return true;
    const sair=typeof window.confirmarKineSys!=='function'||await window.confirmarKineSys('Há evolução digitada que ainda não foi salva. Deseja sair sem salvar?',{titulo:'Sair do sistema?',confirmar:'Sair sem salvar',cancelar:'Voltar à evolução'});
    if(!sair)return false;
    rascunhosEvolucao.clear();limparFormularioEvolucao();
    return true;
}
