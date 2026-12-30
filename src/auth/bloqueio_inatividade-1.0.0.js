/* Bloqueio de tela por inatividade.
   Cobre o sistema sem recarregar: o que estava sendo digitado continua na tela.
   A senha é conferida por um cliente separado, sem trocar a sessão em uso. */
(function () {
    'use strict';
    const LIMITE_MS = 4 * 60 * 60 * 1000;
    const CHAVE_ATIVIDADE = 'kinesys_ultima_atividade';
    const CHAVE_BLOQUEIO = 'kinesys_tela_bloqueada';
    const ESPERA_APOS_ERROS_MS = 30 * 1000;
    let ultimaGravacao = 0, dialogo = null, conferindo = false, erros = 0, liberarEm = 0, confirmouSaida = false;
    let conferencia = 0, memoria = Date.now();

    const ler = chave => { try { return localStorage.getItem(chave); } catch (_) { return null; } };
    const gravar = (chave, valor) => { try { valor === null ? localStorage.removeItem(chave) : localStorage.setItem(chave, valor); } catch (_) { /* a trava em memória continua valendo */ } };
    const conectado = () => typeof usuarioLogado !== 'undefined' && !!usuarioLogado;
    const ultima = () => Number(ler(CHAVE_ATIVIDADE)) || memoria;
    const vencido = () => Date.now() - ultima() >= LIMITE_MS;
    const bloqueado = () => !!dialogo?.open;

    function marcarAtividade(forcar) {
        const agora = Date.now();
        memoria = agora;
        if (!forcar && agora - ultimaGravacao < 5000) return;
        ultimaGravacao = agora;
        gravar(CHAVE_ATIVIDADE, String(agora));
    }

    function montar() {
        if (dialogo) return dialogo;
        dialogo = document.createElement('dialog');
        dialogo.id = 'ks_bloqueio';
        dialogo.className = 'ks-bloqueio';
        dialogo.setAttribute('aria-labelledby', 'ks_bloqueio_titulo');
        dialogo.innerHTML = `<form class="ks-bloqueio-cartao" id="ks_bloqueio_form">
            <h2 id="ks_bloqueio_titulo">Tela bloqueada</h2>
            <p>Digite sua senha para continuar de onde parou.</p>
            <p class="ks-bloqueio-conta" id="ks_bloqueio_conta"></p>
            <div class="input-group"><label for="ks_bloqueio_senha">Senha</label>
            <input type="password" id="ks_bloqueio_senha" autocomplete="current-password" required></div>
            <p class="ks-bloqueio-aviso" id="ks_bloqueio_aviso" role="status" aria-live="polite"></p>
            <button type="submit" class="btn-primary" id="ks_bloqueio_entrar">Continuar</button>
            <button type="button" class="ks-bloqueio-sair" id="ks_bloqueio_sair">Sair do sistema</button>
        </form>`;
        document.body.appendChild(dialogo);
        dialogo.addEventListener('cancel', evento => evento.preventDefault());
        // Alguns navegadores fecham no segundo Esc mesmo com o cancelamento impedido.
        dialogo.addEventListener('close', () => { if (ler(CHAVE_BLOQUEIO) === '1' && conectado()) abrir(); });
        dialogo.addEventListener('keydown', evento => evento.stopPropagation());
        dialogo.querySelector('form').addEventListener('submit', evento => { evento.preventDefault(); desbloquear(); });
        dialogo.querySelector('#ks_bloqueio_sair').addEventListener('click', sair);
        return dialogo;
    }

    const parte = id => dialogo.querySelector('#ks_bloqueio_' + id);
    const avisar = texto => { parte('aviso').textContent = texto || ''; };

    function abrir() {
        const d = montar();
        if (d.open) return;
        parte('conta').textContent = usuarioLogado?.nome || '';
        parte('senha').value = '';
        avisar('');
        confirmouSaida = false;
        parte('sair').textContent = 'Sair do sistema';
        d.showModal();
        parte('senha').focus();
    }

    function bloquear() {
        if (!conectado()) return;
        gravar(CHAVE_BLOQUEIO, '1');
        abrir();
    }

    function liberar() {
        conferencia++;
        gravar(CHAVE_BLOQUEIO, null);
        marcarAtividade(true);
        erros = 0;
        if (dialogo) { parte('senha').value = ''; if (dialogo.open) dialogo.close(); }
    }

    async function desbloquear() {
        if (conferindo) return;
        const senha = parte('senha').value;
        if (!senha) return;
        if (Date.now() < liberarEm) { avisar('Aguarde alguns segundos para tentar de novo.'); return; }
        conferindo = true;
        const vez = ++conferencia;
        parte('entrar').disabled = true;
        avisar('Conferindo…');
        try {
            const { data: atual, error: semSessao } = await _supabase.auth.getSession();
            const conta = atual?.session?.user;
            if (semSessao || !conta?.email) { avisar('Sua sessão terminou. Saia e entre de novo.'); return; }
            const cliente = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {
                auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: 'kinesys-conferencia-senha' }
            });
            const { data, error } = await cliente.auth.signInWithPassword({ email: conta.email, password: senha });
            if (error || data?.user?.id !== conta.id) {
                const recusada = !!error && (error.code === 'invalid_credentials' || /invalid login credentials/i.test(error.message || ''));
                if (vez !== conferencia) return;
                parte('senha').value = '';
                if (recusada && ++erros >= 5) { erros = 0; liberarEm = Date.now() + ESPERA_APOS_ERROS_MS; }
                avisar(recusada ? 'Senha incorreta.' : 'Não foi possível conferir a senha. Verifique a conexão e tente de novo.');
                return;
            }
            // Encerra só a sessão usada na conferência; a do sistema não muda.
            cliente.auth.signOut({ scope: 'local' }).catch(() => {});
            if (vez === conferencia) liberar();
        } catch (_) {
            avisar('Não foi possível conferir a senha. Verifique a conexão e tente de novo.');
        } finally {
            conferindo = false;
            parte('entrar').disabled = false;
            if (dialogo.open) parte('senha').focus();
        }
    }

    async function sair() {
        if (!confirmouSaida) {
            confirmouSaida = true;
            parte('sair').textContent = 'Sair mesmo assim';
            avisar('Textos não salvos serão perdidos.');
            return;
        }
        parte('sair').disabled = true;
        try { await _supabase.auth.signOut({ scope: 'local' }); } catch (_) { /* sem conexão, a sessão local é removida abaixo */ }
        try { limparDadosResponsavelEnviados(); } catch (_) { /* limpeza auxiliar */ }
        gravar('kinesys_sessao_logada', null);
        gravar(CHAVE_BLOQUEIO, null);
        gravar(CHAVE_ATIVIDADE, null);
        location.reload();
    }

    function conferir() {
        if (!conectado()) {
            if (bloqueado()) { gravar(CHAVE_BLOQUEIO, null); dialogo.close(); }
            return;
        }
        if (bloqueado()) return;
        if (ler(CHAVE_BLOQUEIO) === '1' || vencido()) bloquear();
    }

    function aoUsar(evento) {
        if (!evento.isTrusted || !conectado() || bloqueado()) return;
        // O computador pode ter dormido: confere o prazo antes de renovar.
        if (ler(CHAVE_BLOQUEIO) === '1' || vencido()) { if (evento.cancelable && !/wheel|touch/.test(evento.type)) evento.preventDefault(); evento.stopImmediatePropagation(); bloquear(); return; }
        marcarAtividade(false);
    }

    ['pointerdown', 'keydown', 'wheel', 'touchstart'].forEach(tipo =>
        window.addEventListener(tipo, aoUsar, { capture: true, passive: tipo === 'wheel' || tipo === 'touchstart' }));
    document.addEventListener('visibilitychange', () => { if (!document.hidden) conferir(); });
    window.addEventListener('focus', conferir);
    window.addEventListener('pageshow', conferir);
    window.addEventListener('storage', evento => {
        if (evento.key !== CHAVE_BLOQUEIO) return;
        if (evento.newValue === '1') conferir();
        else if (bloqueado() && conectado()) liberar();
    });
    setInterval(conferir, 5000);

    window.KineSysBloqueio = { bloquear, conferir, ativo: bloqueado,
        // Entrada com senha conta como uso; sessão restaurada continua sujeita ao prazo.
        entrou: () => { gravar(CHAVE_BLOQUEIO, null); marcarAtividade(true); } };
})();
