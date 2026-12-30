# KineSys — instruções permanentes de projeto e produção

## Microanimações KineSys Motion — 09/11/2026

- `src/ui/ks_motion-1.0.0.js` + `styles/ks_motion-1.0.0.css` são somente visuais: adicionam/removem classes `ks-motion-*`, camadas `::after` e elementos próprios inertes (aviso de chegada, indicador de aba, item de pendência saindo). Nunca alterar `textContent`, valores, `disabled`, dados, status ou classes lidas pelo sistema; o estado final de toda animação é idêntico ao da tela sem animação.
- Animam apenas transições observadas (estado anterior conhecido → novo); primeira renderização e recargas grandes não animam. Contadores começam em 0 numa camada visual e param se o sistema reescrever o valor (inclusive “Ocultar valores”).
- Por decisão do usuário, seguem ativas mesmo com “menos movimento” do sistema operacional; impressão/PDF e `localStorage.ks_motion_off=1` desligam. “Salvo” só aparece no botão que acabou de salvar (aria-busy do operation_guard) e somente com sinal de sucesso do sistema (evolução nova no histórico, `kinesys:avaliacao-salva`, `kinesys:equipe-salva`); sem sinal, nunca afirmar que salvou.
- Na Agenda, nunca animar `transform` dos cartões (faixas usam transform inline); usar `translate`, `clip-path`, opacidade e sombra. Manter `tests/ks_motion.test.cjs` na barreira hospedada.

## Agenda móvel — Dia em foco, 04/11/2026

- Somente até 760px, preservar o modelo escolhido com seletor de profissional, legenda recolhível, navegação/data, faixa dos sete dias, Dia/Semana e ação de agendar. Desktop mantém a composição existente; restaurar os mesmos controles ao sair do breakpoint, sem duplicar IDs/eventos.
- Lista diária projeta exclusivamente as ocorrências e células autorizadas da grade canônica. Não consultar outro conjunto de dados nem calcular disponibilidade paralela. Preservar simultâneos, cores, origem online, financeiro por perfil e bloqueios/feriados. Durante consulta, ocultar a fotografia anterior; erro não apresenta horário antigo como livre. Ação de nó desconectado ou durante atualização não abre atendimento.
- Validar Dia/Semana, troca de escopo, data, falha de consulta e restauração desktop no teste DOM de `interface_audit_regression.test.cjs`, também executado na etapa isolada da barreira obrigatória. Dados sintéticos e capturas privadas; nenhum agendamento fictício em produção.

## Instalação web no iPhone — 04/11/2026

- Manifesto e ícones habilitam abertura standalone a partir da Tela de Início. Preservar a mesma aplicação, login, perfis e rotas no navegador do computador. O início é a raiz do app, nunca uma tela pública de login fixada ou um paciente específico.
- Esta versão continua online: não registrar service worker, interceptar requisições, guardar prontuários em Cache Storage nem implementar fila de gravação offline para viabilizar instalação. Notificações push e uso offline são trabalhos separados, sem ativação automática de permissões.
- Manter validação do manifesto, escopo, metadados e PNGs no contrato existente runtime_asset_cache.contract.js e na barreira hospedada. Conferir visualmente desktop e celular; teste de viewport não equivale a instalação física em Safari.

## Prévia e impressão de documentos A4 — 03/11/2026

- Comparecimento, relatório e encaminhamento usam a mesma árvore paginada A4 na prévia e na impressão. Isolar os estilos do aplicativo, manter 210×297mm, fontes e área útil idênticas; diminuir a prévia por escala, sem refluir o texto. Timbre em imagem imprimível mesmo com gráficos de fundo desativados. Não voltar a esconder a interface somente com visibility:hidden.
- Preservar todo o texto, datas, nomes, negações, doses, marcação e tabelas. Parágrafos extensos podem ser divididos sem truncar; repetir cabeçalhos de tabela e manter a assinatura inteira. Bloco que não couber deve impedir impressão com aviso, nunca desaparecer silenciosamente.
- Imprimir somente após recursos e paginação prontos; impedir duplo clique, impressão de prévia antiga/oculta e troca de documento durante o registro na timeline. O menu nativo também deve receber as mesmas páginas, sem estilos da navegação. Não alterar dados ou regras de emissão para corrigir diagramação.
- Executar contratos documentais, report_print_fidelity.test.cjs e report_print_browser.test.cjs na barreira hospedada. Chrome e PDF usam somente fixtures locais sintéticos, rede externa bloqueada e evidências sem pacientes reais. Comparar conteúdo, A4, páginas e pixels; não afrouxar testes para publicar.

## Edição de avaliações e diagnóstico profissional — 30/10/2026

- Prontuário ativo oferece Editar avaliação e Histórico de edições, com escolha explícita por ID quando houver várias. Edição clínica usa a RPC `kinesys_editar_avaliacao`, revisão esperada, motivo e snapshots antes/depois na auditoria existente; não regrava outras avaliações, evoluções ou cadastro. Conflito/falha preserva o formulário. Autoria, realização, salvamento original, paciente, clínica e agendamento permanecem imutáveis. Correção de avaliação após 24h é explícita e auditada; a janela das evoluções permanece inalterada.
- `clinicaEstruturada.diagnosticoProfissional` é texto do profissional após os testes. Limpa entre pacientes, persiste no JSON existente e aparece abaixo do nome no Meu dia clínico apenas a partir da avaliação finalizada mais recente (inclusive quando o campo atual estiver vazio, sem ressuscitar diagnóstico antigo). Não preencher pelo Radar nem transformar hipótese automaticamente em diagnóstico.
- Antes de sair da Avaliação, trocar paciente ou iniciar outra, alterações não salvas exigem decisão; cancelar conserva o contexto. Diálogo assíncrono só retoma a ação no mesmo paciente/usuário/clínica. Fechar/recarregar recebe o aviso nativo do navegador. Rascunho local não equivale a salvamento no prontuário.
- Executar `evaluation_edit_flow.test.cjs`, `evaluation_edit_db.test.mjs`, isolamento, contexto, Home e toda a barreira crítica hospedada com dados sintéticos. Não criar avaliações fictícias em produção para testes.

## Condições previamente informadas no Radar — 27/10/2026

- Catálogo nominal de condições e procedimentos é separado dos clusters de investigação. Diagnóstico informado/documento mencionado não é confirmação pelo sistema, resultado de teste ou causa presumida de todas as queixas. Não alterar limiares nem ativar testes positivos por correspondência de nome.
- Preservar negação, suspeita, familiar, condição antiga, indicação cirúrgica distinta de cirurgia realizada, datas, lados e fonte literal. Fratura de tíbia genérica não equivale a planalto tibial nem autoriza inferir consolidação, material de síntese ou liberação de carga. Chikungunya anterior não define fase atual nem causalidade. Reumatismo/artrite sem subtipo não equivale a artrite reumatoide.
- Radar e plano compartilham `condicoesInformadas` e `mencoesCondicoes` com origem exata. Condição fora do catálogo explicitamente nomeada permanece como relato a esclarecer; não criar critérios clínicos por isso. Troca de avaliação/HMA limpa o contexto anterior; preservar seleção manual e exames existentes.
- Ampliar `tests/clinical_evidence_reasoning.test.cjs` e manter a barreira hospedada inteira. Usar dados sintéticos e referências institucionais com limites explícitos; a suíte verifica contratos do software e não certifica acurácia clínica.

Estas instruções são obrigatórias para qualquer agente, automação ou sessão de desenvolvimento que trabalhe neste repositório. Existem **dois projetos independentes** e essa separação deve ser preservada em qualquer edição, configuração ou publicação.

## 1. Identifique o projeto antes de agir

- **KineSys:** software de gestão em `https://app.fisiofixfisioterapia.com`.
- **Site institucional FisioFix:** site comercial em `https://fisiofixfisioterapia.com` e `https://www.fisiofixfisioterapia.com`.

Se o pedido identificar claramente o projeto, prossiga. Se estiver ambíguo, pergunte qual dos dois deve ser modificado. Pedidos envolvendo ambos devem ser tratados como duas alterações separadas, com backups e validações próprios.

## 2. Estrutura de produção que deve ser preservada

Diretório base:
`/home/u760374282/domains/fisiofixfisioterapia.com/`

- Site institucional WordPress: `public_html`
- KineSys: `public_html/app`
- Repositório KineSys: `olvjesse-beep/Kinesys`, branch de produção `main`.
- O repositório KineSys **NÃO contém** o site institucional original.

O domínio principal e `www` devem mostrar exclusivamente o site institucional. O subdomínio `app` deve mostrar o KineSys.

## 3. Antes de qualquer alteração

Confira o estado atual; não presuma que as configurações continuam iguais às descritas.

Identifique os arquivos, repositório, branch, destino de deploy e eventual banco envolvidos. Faça um backup datado dos itens que serão alterados, fora da pasta pública, e verifique que ele está acessível. Defina como reverter a alteração.

Para mudanças no WordPress que afetem conteúdo ou configurações, preserve também o banco MySQL correspondente. Não restaure bancos ou pastas inteiras quando uma recuperação seletiva for suficiente.

Não apague, sobrescreva ou mova arquivos de produção sem backup verificado. Se não conseguir preservar os itens afetados, pare e explique o impedimento.

## 4. Regras para editar o KineSys

- Edite somente o projeto KineSys.
- Publique exclusivamente em `public_html/app`.
- Nunca publique este repositório diretamente em `public_html`.
- Nunca altere WordPress, arquivos institucionais ou seu banco como efeito colateral.
- Não modifique Supabase, dados de pacientes, Motor Clínico, Avaliação, Evolução ou regras clínicas, salvo quando o pedido solicitar especificamente essa mudança.

## 5. Regras para editar o site institucional

- Trabalhe no WordPress e nos arquivos pertencentes ao site institucional.
- Exclua expressamente `public_html/app` de limpezas, sincronizações, substituições e restaurações do site comercial.
- Não altere o repositório, deploy, arquivos ou Supabase do KineSys.
- Não substitua o WordPress por uma página improvisada para encobrir um problema de publicação.

## 6. Git e automações de deploy

Inspecione as integrações do hPanel e os fluxos de publicação existentes no GitHub.

Se necessário, corrija os fluxos para garantir:

- KineSys publica somente em `public_html/app`.
- Nenhuma rotina do KineSys limpa, substitui ou sincroniza a pasta pai `public_html`.
- Scripts validam o destino e interrompem a publicação se ele estiver vazio, incorreto ou fora da pasta autorizada.
- Exclusões de arquivos ficam limitadas ao projeto publicado.
- Credenciais de publicação usam o menor acesso necessário e nunca são gravadas no repositório.

Faça alterações de código em branch própria e apresente o diff ou PR com a validação. Não faça force-push nem descarte alterações existentes.

Se o site institucional precisar de versionamento, use um repositório separado para seu código próprio, como tema filho e plugins personalizados. Não coloque senhas, `wp-config.php`, dumps de banco ou backups no Git. O versionamento não substitui os backups de conteúdo, uploads e banco.

## 7. Hostinger

Confira os document roots, subdomínios, integração Git e contas de publicação antes de mudar configurações.

Corrija configurações incorretas quando necessário ao pedido, preservando a separação acima. Não remova nem recrie sites, instalações WordPress, bancos ou subdomínios como atalho.

Não altere DNS, nameservers, SSL ou redirecionamentos sem demonstrar que a mudança é necessária. Não use CSS ou redirecionamentos para mascarar arquivos publicados na pasta errada.

Se faltar acesso, informe exatamente qual configuração precisa mudar, seu valor atual, o valor correto e a tela do hPanel correspondente. Não improvise.

## 8. Validação após cada publicação

Teste os três endereços, mesmo que apenas um projeto tenha sido alterado:

- Principal: site institucional.
- `www`: site institucional; redirecionamento canônico para o principal é aceitável.
- `app`: KineSys.

Verifique HTTP, conteúdo visual e a funcionalidade modificada. Use sessão anônima quando disponível; se não estiver disponível, informe a limitação e teste também por requisições sem cookies.

Se a publicação causar regressão, reverta somente os itens alterados nesse projeto.

Ao finalizar, informe de forma breve:

- projeto e alterações realizadas;
- arquivos/repositório e pasta de publicação;
- backup criado e procedimento de reversão;
- resultado dos três domínios;
- riscos ou pendências.

## 9. Barreira permanente contra regressões de Agenda e Planos

- Toda PR para `main`, inclusive de Avaliação, Radar, Home ou CSS compartilhado, deve executar o check `Agenda e planos - regressao critica` do workflow existente `agenda-edit-contract.yml`.
- Esse check usa executor hospedado do GitHub. Não trocar por executor local, filtrar por caminhos, marcar `continue-on-error` ou remover testes para liberar uma publicação.
- Não integrar PR enquanto o check estiver pendente ou falhando. Não publicar branches de desenvolvimento diretamente, nem usar upload manual para contornar a barreira de `main`.
- Preservar: criação e edição extraordinária com confirmação/conflitos/bloqueios; abertura de planos antes de carregar a Agenda; contrato entre IDs do HTML e JS; trava de concorrência independente de `button.disabled`; campos de recorrência alinhados e respeito a `[hidden]`.
- Diálogos genéricos pertencem a `src/ui/modal_helpers-1.0.0.js`, carregado antes do Financeiro. Não redeclarar `abrirModal`/`fecharModal` em módulos lazy.
- Testes de cache devem conferir coerência entre HTML e loader, não congelar uma revisão antiga que obrigue ignorar a suíte a cada release.
- Corrigir a implementação quando um teste funcional falhar. Só alterar a expectativa quando o requisito mudar explicitamente; não substituir testes por verificações vazias.

## 10. Contratos permanentes de Agenda e Paciente

- Conforme esclarecimento explícito do usuário em 28/10/2026, o portal da FisioFix segue a disponibilidade da Agenda interna por `seguir_agenda_interna`: jornada geral ∩ jornada própria (quando existir), menos feriados, ausências e toda ocupação não cancelada. Não depender de uma segunda grade manual antiga nesse modo. Catálogo, consulta de slots e confirmação atômica da reserva devem concordar; só profissionais/serviços explicitamente publicados entram no portal. Preservar antecedência/horizonte e o modo manual para outras clínicas. Não apagar os períodos manuais ao ativar o vínculo; alterações futuras da jornada devem refletir automaticamente. Campo padrão falso para compatibilidade, ativado por configuração da clínica solicitante.

- O portal público não mantém a primeira consulta como disponibilidade permanente: reconsulta ao retornar à aba, periodicamente enquanto visível, por atualização manual e antes de avançar para os dados. Preservar mês, escolha ainda válida e campos preenchidos; escolha removida ou erro de consulta bloqueiam a continuação sem exibir horário antigo. Não descartar UUID de tentativa sem resposta: retentativa idempotente deve recuperar a reserva. Não ampliar silenciosamente os períodos publicados, a jornada ou a antecedência configurada. Executar `agendamento_publico_modelo2.test.cjs` na barreira hospedada.

- Conforme solicitação explícita de 28/10/2026, a Agenda interna permite sobreposição, ausência/bloqueio e feriado somente após aviso e confirmação do encaixe excepcional. Conferir no servidor o profissional, período e os conflitos/bloqueios atuais; mudança durante o diálogo exige nova confirmação. Aviso interno ao responsável pertence à mesma transação do agendamento. Não estender essa autorização ao portal público. Preservar escopo de clínica/perfil e edição financeira atômica. Atendimentos simultâneos continuam acessíveis lado a lado na grade.
- Ausências permitem datas inicial/final inclusivas; horas opcionais aplicadas a cada dia, ambas vazias significam dia todo. Cadastro completo é atômico e repetição da mesma operação não duplica dias. Manter a trava independente de botão e os testes funcionais/DB na barreira hospedada.

Estas decisões só podem ser removidas ou revertidas por solicitação explícita do usuário. Refatorações devem preservar o comportamento e ampliar os testes quando necessário:

- Em notebook, navegação e filtros da Agenda quebram por grupos, nunca por letras ou por sobreposição de campos. Conferir 1366×768, 1280×720, 1024×768 e mobile.
- Busca de pacientes ordena relevância antes de paginar: nome exato, começo do nome, palavra no meio e ocorrência parcial. Ignorar acentos/caixa; sem filtro manter alfabética. Caso permanente: José Antônio antes de Dilson José e João José ao buscar jose.
- Trocar somente procedimento na edição não limpa horário nem modifica duração original ou campos não tocados. Respostas assíncronas antigas não sobrescrevem a escolha atual; conflitos, bloqueios e confirmação extraordinária permanecem obrigatórios.
- Pagamento aberto pela Agenda retorna à Agenda somente após sucesso, inclusive contrato/pacote; aberto no Financeiro permanece ali. Erro de lançamento conserva formulário/contexto para nova tentativa.
- Cada abertura de pagamento limpa o contexto anterior e confirma paciente, clínica, agendamento, procedimento e cobrança no servidor. O vínculo permanece imutável até salvar ou cancelar. Respostas antigas, troca de paciente/clínica e duplo clique não podem registrar em outra pessoa. Preservar os testes unitário → pacote → genérico, concorrência e repetição após erro em `financeiro_modal_bootstrap.test.cjs`.
- Não remover Abrir prontuário do detalhe, nem Histórico de agendamentos e Financeiro do prontuário ativo. Atalhos selecionam o paciente pelo ID e respeitam permissões, sem busca manual.
- Histórico é somente leitura, por paciente e clínica, em data/hora decrescente, com paginação e situação financeira canônica. Não transformar falha de consulta em Pago/Pendente falso nem revelar financeiro a perfil restrito.
- Corrigir procedimento de uma ocorrência unitária pode preservar o contrato financeiro original; jamais reatribuir paciente/clínica/contrato nem converter pacote incompatível silenciosamente. Identidade, condições originais e recebimentos do contrato permanecem imutáveis. Conforme solicitação explícita de 28/10/2026, o preço atual de uma ocorrência individual acompanha o novo procedimento: sem saldo recebido, criar uma contratação individual própria preservando a anterior; com recebimento/crédito aplicado, exigir confirmação e registrar personalização auditada sem alterar pagamentos ou condições originais.

## 11. Contratos permanentes da Anamnese e sugestões

- Preservar o modelo de índice com sete grupos e um painel de preenchimento, sem duplicar IDs/campos clínicos. Trocar de grupo não apaga informações.
- Medicamentos, cirurgias e atividades físicas devem continuar pesquisáveis ao montar a Avaliação sob demanda, após carregar os catálogos e ao sair/voltar à tela. Inicialização repetida não duplica eventos. Consultar o catálogo atual e reaplicar a consulta ativa quando terminar o carregamento.
- Não recortar listas de sugestões pelo container, diálogo ou rodapé; manter navegação por teclado, fechamento acessível, seleção canônica e ausência de tags duplicadas. Não transformar sugestões de registro em prescrições.
- Não informado, negativa explícita e relato são estados distintos. Dados positivos existentes não podem ser apagados silenciosamente por uma negativa. Gravar/reabrir o contexto adicional no JSON clínico existente, preservar chaves anteriores e limpar o contexto ao iniciar avaliação de outro paciente.
- Executar `tests/input_helpers_modularization.contract.js`, `tests/evaluation_context_model2.test.cjs` e `tests/evaluation_context_lifecycle.contract.js` na barreira hospedada de Agenda e Planos. Conferir visualmente listas abertas em notebook e celular ao alterar estes componentes.
- Estas decisões só podem ser removidas por solicitação explícita do usuário; refatorações devem preservar o comportamento e ampliar os testes.

## 12. Contratos permanentes da Evolução

- Preservar o modelo 1: narrativa principal e painel de mudanças com checkboxes e detalhes condicionais, reutilizando IDs e funções canônicas. Estilos exclusivos de Evolução, sem alterar as demais telas.
- Salvar e reabrir exame/laudo, intercorrência, medicação e alerta no JSON clínico existente e exibir seus detalhes no Histórico de sessões. Edição pontual preserva os demais dados, chaves legadas, autoria e carimbos originais; manter a janela clínica de edição e a justificativa de exceção.
- Não apagar detalhes preenchidos ao desmarcar. Duplicação de sessão não reapresenta intercorrências antigas como novas. Falha ao salvar conserva o formulário e não cria evolução fantasma no cache. Respostas atrasadas não preenchem outro paciente.
- Executar `evolution_persistence.contract.js` e `evolution_model1_roundtrip.test.cjs` na barreira hospedada de Agenda e Planos. Conferir layout amplo, notebooks e celular, detalhes abertos e parâmetros de carga acessíveis.
- Remover essas decisões somente mediante pedido explícito do usuário; refatorações devem preservar o comportamento e ampliar os testes.

## 13. Contratos permanentes de integração Avaliação → Relatório

- Incorporar os detalhes preenchidos nos sete grupos da Anamnese, preservar a separação de medicamentos e cirurgias e sinalizar campos sem regra de integração. Negativa explícita, ausência e relato incompleto são estados distintos.
- Regiões selecionadas sem resultados não podem ser apresentadas como examinadas, negativas ou confirmadas. Preservar resultados inconclusivos, alternativas dos itens compostos, doses, medidas, lateralidade e limites das hipóteses clínicas.
- Não alterar a HMA de origem ao compor a narrativa nem completar trechos ambíguos por suposição. Texto profissional ou revisado não é substituído automaticamente; atualizar a base exige confirmação. Preservar data, autoria e registro profissional.
- Executar `evaluation_clinical_correlation.contract.js` e `evaluation_report_integration.test.cjs` na barreira hospedada, sem reduzir os testes clínicos anteriores. Usar apenas dados sintéticos em testes e PRs.
- Preservar a camada de fatos/origens, relações documentais, planejamento de parágrafos e auditoria semântica da versão 21. Não voltar a concatenar a HMA como único parágrafo nem substituir auditoria por presença de palavras. Hipóteses consomem apenas testes explicitamente vinculados ao eixo ou a testes prioritários registrados; não usar outros testes da região como confirmação. Contagem não duplica teste idêntico.
- Possível contradição no relato exige revisão e suspende a síntese automática. Diferenças de lado/momento e negativas de modificadores não comprovam contradição nem ausência do sintoma. Relação anatômica documental não é causalidade. Executar `evaluation_semantic_facts.test.cjs` na mesma barreira; preservar os metadados no JSON do laudo e o texto profissional.
- O laudo pertence ao paciente, avaliação e sessão de trabalho, nunca apenas ao nome/HMA. Trocar paciente ou iniciar outra avaliação limpa imediatamente texto, revisão, JSON clínico e plano anterior. Respostas atrasadas, recuperação de rascunho e confirmação de atualização não podem reintroduzir outro contexto. Preservar texto manual somente dentro do mesmo atendimento; executar `evaluation_patient_isolation.test.cjs` na barreira hospedada.
- Preservar a versão 22: fatos com origem exata e proposições por sintoma/local/lado/momento/sujeito, dose vinculada ao medicamento, diagnóstico somente relatado e cirurgia indicada distinta de realizada. Validar mudanças de significado e causalidade nova; ambiguidades exigem revisão, não preenchimento presumido. Biblioteca sintética não equivale a validação clínica profissional.
- Queixas independentes explícitas não ficam limitadas a duas regiões ou a uma única hipótese. Não transformar destino de irradiação, movimento provocativo, local de procedimento anterior, familiar ou negativa em nova queixa. Preservar antecedentes pertinentes, campos estruturados vinculados à região de origem e seleção manual soberana. Cada hipótese tem seus próprios testes e critérios; não alterar limiares científicos nem confirmar por contagem arbitrária.
- O relatório deve preservar várias hipóteses examinadas da mesma região, identificar queixas sem exame e conservar o texto profissional. Executar `evaluation_semantic_graph.test.cjs`, `evaluation_multicomplaint.test.cjs`, `radar_multicomplaint.test.cjs` e `radar_lifecycle.contract.js` na barreira hospedada, além dos contratos anteriores.
- Preservar a camada compartilhada de evidências da versão 23 entre HMA, plano e relatório: origem exata, anatomia específica, lado, sujeito, cronologia e distinção entre ausência, negativa, divergência e informação pendente. Hipótese com localização/lado/cronologia pendentes não recebe bônus positivo de correspondência nominal nem conclusão automática por testes positivos isolados. Não presumir fase aguda ou causalidade de uma entorse sem data/relação esclarecidas.
- Caso permanente: primeiros passos com dor lateral no tornozelo não promovem fasciopatia plantar; calcanhar sem sublocalização pede esclarecimento, sem inventar negativa. Manter evento narrado em outra frase como informação a esclarecer, sem transferi-lo entre regiões/pessoas. Banco suplementar é idempotente após carga regional, com fontes e limites explícitos, sem novos limiares inventados. Executar `clinical_evidence_reasoning.test.cjs` e `clinical_evidence_integration.test.cjs` na mesma barreira hospedada. Não reduzir as suítes anteriores para aprovar uma expansão.
- “Canela” é localização conhecida da perna, não “local não especificado” nem sinônimo de tornozelo. Preservar qualificador lateral/medial/anterior/posterior, sujeito, negativa e lado; não usar a eversão ou primeiros passos dessa queixa como evidência de outra localização. Conservar termo/origem no relatório e executar `clinical_canela_anatomy.test.cjs` na mesma barreira. Não cortar a palavra “mãe” no “e” final ao separar orações; isso não pode transformar história familiar em achado próprio.

## 14. Contrato permanente dos atalhos de WhatsApp

- Lembrete da Agenda dirigido ao responsável usa a saudação com o nome do contato e o corpo identifica explicitamente o paciente da sessão. Formato solicitado em 03/11/2026: apresentação da Larissa/Fisiofix, sessão de {paciente}, data/hora/endereço e “Posso confirmar a presença?”. Não herdar “sua sessão” nem inserir “Sobre o atendimento de” na saudação. “Hoje”/“amanhã” seguem a data civil de Brasília; outras datas usam “no dia”. Preservar mensagem configurada para o próprio paciente e não abrir nem registrar outro agendamento se houver troca durante a consulta assíncrona. Verificar em whatsapp_direct_web.test.cjs sem envio real.

- Agenda (lembrete e lista de espera), CRM e Home administrador abrem diretamente `https://web.whatsapp.com/send?phone=...&text=...`, com número internacional e mensagem codificada, sem `wa.me`/`api.whatsapp.com` como etapa intermediária. O envio continua manual, sem clicar em Enviar automaticamente.
- Não afirmar que o KineSys consegue inspecionar a sessão ou controlar uma aba externa já aberta. O WhatsApp verifica o login do próprio perfil do navegador; sessão desconectada pode exigir autenticação.
- Invalidar os assets de todos os consumidores e executar `whatsapp_direct_web.test.cjs` na barreira hospedada. Preservar destinatário responsável/dependente, texto configurado e o registro de lembrete; usar somente destinatários sintéticos nos testes, sem enviar mensagens reais.

## 15. Contratos do Meu dia e consulta clínica

- Para agendamento com plano vinculado, Meu dia separa sessões consumidas, atendimentos realizados e faltas não justificadas. Contar somente o mesmo plano, paciente e clínica; não somar contratos anteriores ou horários reservados. Falta não justificada consome sessão sem virar atendimento; falta justificada e cancelamento não consomem. Não consultar valores nem alterar lançamentos. Histórico incompleto não mostra total parcial como confirmado. Preservar o caso 7 + 2 = 9 em `home_avaliacao_cuidados.test.cjs`.
- Em Meu dia clínico, “Realizar avaliação” aparece somente no prontuário carregado sem avaliação finalizada; rascunho não conta como finalização. Preservar evolução, exceções justificadas e reavaliação, com vínculo pelo ID do paciente e agendamento. Dados indisponíveis ou locais pendentes não equivalem a paciente sem avaliação.
- Após salvamento bem-sucedido, invalidar a fotografia clínica da Home usando a clínica de origem. Respostas anteriores ao salvamento ou à troca de perfil/clínica não podem recolocar ações ou cuidados desatualizados.
- Cuidados abaixo do nome são registros com origem, não prescrições nem contraindicações automáticas. Diferenciar antecedente, relato a conferir e restrição explicitamente documentada. Não promover negativa, história familiar, cirurgia indicada ou rascunho a antecedente próprio. Restrições ativas usam a avaliação finalizada mais recente, não um pós-operatório antigo.
- Preservar “Consultar avaliação” e “Histórico de evoluções” no paciente selecionado, com permissões e consulta somente leitura, do mais recente ao mais antigo. Não abrir o formulário de edição ao consultar.
- PDF simplificado apresenta conteúdo clínico em seções; fingerprints, caches, planos internos e JSON de rastreamento não são conteúdo narrativo. O detalhado mantém carimbos e trilha de alterações, sem apêndice técnico bruto, conforme solicitação de 26/10/2026. Não regenerar nem alterar texto profissional salvo. Preservar detalhes das intercorrências, exames, medicações e alertas nas evoluções. Resultados legados sem rótulos exigem aviso, nunca omissão silenciosa ou interpretação inventada.
- Executar `home_avaliacao_cuidados.test.cjs` e `prontuario_clinico.test.cjs` na barreira hospedada, além de todas as suítes anteriores. Conferir notebook e mobile. Remover estas decisões somente por solicitação explícita do usuário.

## 16. Exame complementar e Radar contextual

- Preservar os registros e o texto em preenchimento de `clinicaEstruturada.exameLivre` no JSON clínico existente, com região/lado/resultado/origem. Registros sem resultado ou sem vínculo válido são descrições, não testes positivos presumidos. Troca de pessoa/avaliação limpa o estado e ações antigas não podem adicionar registros ao contexto novo.
- Vínculo a critério do catálogo deve ser explícito, atual e coerente. Não criar limiares, duplicar testes, somar lados distintos, combinar checklist sem lado com registro unilateral, nem usar resultados divergentes para confirmar hipótese. Alteração de HMA/catalogo exige revisão, sem apagar a descrição.
- Testes e achados livres entram na base documental do relatório e sua auditoria; texto profissional/revisado não é sobrescrito automaticamente. Preservar chaves clínicas anteriores ao salvar/reabrir.
- Não recolocar o bloco visual de integração multirregional na etapa 2. Revisão de segurança pertence à etapa 3, mantendo critérios/condutas/bloqueios. O único Radar acompanha o contexto das etapas sem duplicar IDs nem cobrir o cabeçalho.
- Executar `evaluation_free_exam.test.cjs` junto às suítes anteriores na barreira hospedada. Mudança destas decisões somente por pedido explícito do usuário.

## 17. Documento clínico e exame livre narrado

- Preservar cabeçalho de identificação e seções do relatório solicitados pelo usuário. Não recolocar nome/idade numa abertura burocrática da história nem inventar motivo, diagnóstico, plano ou detalhes de antecedente.
- Organizar achados digitados sem perder texto original, medidas, dose, lado, negação ou fonte. Localização documental pelo nome do teste não confirma critério nem substitui a região selecionada pelo profissional. Teste planejado/não realizado não conta como exame realizado. Não nomear uma manobra mais específica do que a descrita.
- Avisos técnicos continuam no painel/auditoria e ressalvas clínicas necessárias no documento; não ocultar revisão pendente. Texto manual/revisado permanece protegido e atualização de base exige confirmação.
- Executar `evaluation_report_document.test.cjs` na barreira hospedada junto às suítes anteriores. Preservar deduplicação da história, adjacência exame/interpretação regional e isolamento entre pacientes.

## Regra de segurança prioritária

### Analisador documental local

- Preservar o fluxo local: inventário tipado da avaliação completa, unidades com origem, grafo/escopo, roteiro por assunto, realização gramatical e validação de significado. Não voltar a usar somente substituições de palavras ou copiar a HMA como relatório final. Nenhum serviço de IA/API externa faz parte deste fluxo.
- A gramática tem cobertura finita: se a realização mudar local, lado, tempo, negação, sujeito, dose ou certeza, conservar a origem e exigir revisão. Texto desconhecido não autoriza completar lacunas, trocar testes, diagnosticar ou criar causalidade. Preservar texto manual/revisado, cabeçalho e seções clínicas úteis, sem títulos por frase nem metadados de auditoria na narrativa.
- Deduplicação textual exige conteúdo documental completo equivalente e mantém todas as origens. Não fundir repetição com hipótese nova, outro momento, outro lado, outra dose ou outro paciente. Executar `clinical_document_analyzer.test.cjs` na barreira hospedada sem reduzir os testes anteriores.
- Cada queixa tem localização/lado e episódios próprios; início, duração, repercussões e modificadores só pertencem à sua fonte explícita. Um fator sem queixa definida requer esclarecimento, não distribuição automática entre regiões. Troca de sujeito explícito não transfere negação ou história familiar para o paciente.
- Matriz documental mantém cada hipótese e seus testes explicitamente vinculados, com critérios atendidos/não atendidos/inconclusivos e limites. Resultado positivo não é diagnóstico; negativo não é exclusão e correspondência regional não é confirmação. Não alterar critérios científicos para produzir uma conclusão mais forte.
- Perguntas de esclarecimento e indicadores de qualidade ficam fora da narrativa/PDF. Revisão direciona ao campo de origem, sem respostas presumidas, sem gravação automática e com guarda de contexto contra paciente anterior. Indicadores são contagens documentais, não probabilidades ou certificação de acurácia clínica. Executar `semantic_six_improvements.test.cjs` e `evaluation_document_review.test.cjs` na barreira hospedada.
- Preservar a camada local de linguagem antes do grafo: tokens/orações com offsets, vocabulário explícito e estrutura anatômica específica, sem correção difusa de termos clínicos. Negativas compartilhadas, hipóteses, familiares e citações não perdem escopo ao separar orações. Vocabulário vago exige conferência, não diagnóstico presumido.
- “Essa dor” e referências suportadas só recebem localização quando houver um único antecedente explícito seguro no documento atual; guardar referência e antecedente na auditoria. Não escolher o mais próximo entre várias queixas, herdar duração/intensidade, atravessar paciente ou transformar relação documental em causalidade. Texto original/manual permanece soberano. Executar `clinical_language_rules.test.cjs` na barreira hospedada e manter os fixtures anteriores exercitando a camada real.
- Sugestões de testes na etapa 2 usam o mesmo plano do Radar e a chave região + grupo + ID, sem substituir silenciosamente por outro ranking regional. Recalcular após carga lazy com guarda de contexto; preservar seleção manual, hipóteses descartadas e resultados. Rótulos conhecidos da anotação são estrutura auditada, nunca justificativa para remover conteúdo clínico desconhecido ou escopo de família/medicamento. Trechos sem interpretação automática exigem revisão explícita. Executar `report_radar_consistency.test.cjs` junto às suítes anteriores.
- História clínica usa realização gramatical por fatos e transições discursivas auditadas, sem apagar a HMA original ou inventar lados/elos entre queixas. “Outra coisa.” isolado pode separar parágrafos; fala citada, expressão desconhecida e hipótese não podem ser removidas como se fossem formatação. Preservar autoria e texto revisado.
- Cirurgias selecionadas têm data/período opcional individual (`dataCirurgia`), com nome canônico independente do rótulo da interface. Salvar/reabrir no registro e JSON clínico existentes, preservar legado/chaves anteriores, refletir no relatório/PDF e limpar entre pacientes. Não distribuir uma data geral por várias cirurgias nem disparar autosave durante a restauração. Executar `evaluation_history_surgery_dates.test.cjs` na barreira hospedada junto aos contratos anteriores.

### Catálogo medicamentoso individual

- Novas sugestões representam um produto por opção, com nome e campo integral de princípios ativos da fonte Anvisa. Não agrupar marcas alternativas, converter expressões vagas em fármacos específicos, decompor vírgulas em associações presumidas nem inventar dose/indicação. Naproxeno deve permanecer pesquisável.
- Preservar literalmente medicamentos já salvos e texto profissional. Não migrar nem reinterpretar descrições legadas ambíguas automaticamente. Seleção deve continuar independente, sem duplicar tags, com teclado e sob carga tardia.
- Atualizações da base passam pelo importador reprodutível, com hash, data, filtro de registros ativos e fonte documentados. Executar `medication_catalog.test.cjs` junto aos contratos da Anamnese, relatório e Agenda. Dados de catálogo não são prescrição nem comprovam disponibilidade comercial.

### Contratos da auditoria de interface de 25/10/2026

- A Agenda móvel preserva Anterior/Hoje/Próxima, Semana/Dia e seletor de data. Reposicionar os mesmos controles, com restauração ao desktop, sem alterar cálculo de horários, dados, sincronização ou lista de espera. Esta decisão substitui a antiga remoção visual dos controles no celular.
- Nova evolução começa com estado clínico não informado e EVA não avaliada. Ausência é `null`, distinta de dor zero explícita. Preservar valores antigos, edição/duplicação, transporte, histórico e exportação; não reinterpretar registros anteriores como ausentes. Não presumir uma medida clínica a partir da posição inicial do slider.
- Consultas distinguem carregamento, erro, vazio confirmado e zero confirmado. Equipe oferece nova tentativa e ignora respostas anteriores à mudança de clínica/perfil; Pendências não apresenta cache como consulta confirmada após erro. Cores não podem ser salvas antes de carregar os procedimentos.
- Relatórios mantêm checkboxes visíveis com foco de teclado e colunas alinhadas sem deslocamento sticky. Tabelas de Equipe e procedimentos mantêm palavras legíveis com rolagem lateral restrita à tabela no celular; não aplicar correções globais que mudem outras telas.
- Anúncios de navegação aguardam o carregamento real e usam o título atual; respostas antigas não podem focar/anunciar outra rota. Datas de diretório aparecem em dia/mês/ano sem converter o dia pelo fuso. Remoção de ícones decorativos trata sequências Unicode inteiras, sem deixar surrogates ou seletores de variação.
- Executar `interface_audit_regression.test.cjs` e `evolution_model1_roundtrip.test.cjs` na barreira hospedada, preservando todas as suítes anteriores. A prévia `tests/helpers/ui_preview.cjs` é local, somente leitura; sua composição `__audit_fixture` usa dados sintéticos e não integra a aplicação publicada. Nunca incluir evidências com dados de pacientes no Git.
- A pedido de 26/10, títulos que recebem foco programático para leitura não exibem caixa/contorno, nos perfis administrativo e profissional. Preservar foco visível em links, botões, campos e demais controles de teclado; corrigir no CSS de origem, sem uma nova folha de sobreposições.
- A inicialização mostra apresentação neutra enquanto restaura a sessão e monta a rota autorizada. Não exibir primeiro o login legado, a Home de outro perfil ou conteúdo intermediário. Sessão ausente/erro liberam o login unificado; espera prolongada oferece ação de recarregar. Preservar recuperação, permissões e a invalidação de respostas anteriores ao logout. Não depender de animação para liberar a interface. Executar `access_management.contract.js` na barreira hospedada.
- Após validar o perfil, `#tela_login` nunca é destino interno restaurável: abrir a Home, mantendo links internos autorizados e o login para sessões ausentes, inválidas ou em recuperação. `access_management.contract.js` deve exercitar o roteamento real, a submissão e a seleção de vínculo nos dois perfis, sem substituir o destino por uma Home fixa no teste.
- Textos fixos de interface são escritos sem emojis na origem. Preservar conteúdo digitado de pacientes e gravidade dos avisos por metadados explícitos, sem remover ícones SVG funcionais. Não regravar históricos nem eliminar campos clínicos para limpar decoração.

### Contratos da auditoria completa de 26/10/2026

- Agenda → pagamento define o contexto do paciente da ocorrência antes de navegar e aguarda a inicialização do Financeiro. Cancelamento, outra abertura, falha de carga e troca de perfil/clínica continuam invalidando respostas anteriores. Nunca retirar as travas ou reaproveitar dados do paciente anterior para contornar uma falha de abertura.
- A primeira carga financeira respeita a aba escolhida enquanto aguarda dados. Livro-caixa libera a propriedade dos painéis ao trocar de aba também por atalhos programáticos; não reabrir Caixa por temporizador que possa desfazer a escolha atual.
- As buscas de Documentos, Evolução, Relatórios e Lista de espera ordenam correspondência antes do limite de resultados, ignorando acentos. Preservar seleção pelo ID, teclado e fechamento. Reaplicação tardia do contexto não seleciona um paciente ou uma rota anterior.
- Detalhe de agendamento mostra a data; histórico e plano identificam o paciente dentro do diálogo. Última avaliação usa a mesma formatação de data do diretório, sem alteração de fuso.
- Editar cadastro tem título próprio e cancelamento de volta ao prontuário selecionado. Não salvar ao cancelar. Tabelas, campos ocultos de senha e formulários de Equipe mantêm comportamento tanto na página própria quanto dentro de Configurações.
- Busca de ajustes preserva a aba aberta e oferece resultados com destino explícito. Campos de registro e perfil continuam sendo editados pelo formulário canônico, sem duplicar IDs ou permissões.
- Uma região ainda sem hipótese nem exame não vira hipótese sem nome no relatório. A consulta de catálogo não aprova hipótese. Um único ponto de EVA não comprova tendência. Não alterar critérios científicos, valores antigos ou texto profissional para corrigir apresentação.
- Instruções de Documentos distinguem QR/pasta/miniaturas atuais e serviço legado. Falha do gerador externo é informada em português e não representa indisponibilidade da avaliação local. Não expor chaves, ativar provedor pago ou afirmar conexão inexistente para esconder erro de configuração.
- Executar `tests/interface_audit_full.test.cjs` e os testes financeiros ampliados na barreira hospedada, preservando as demais suítes. Dados e evidências reais de pacientes continuam fora do Git.

A separação entre `public_html` e `public_html/app` é uma invariável de produção. Qualquer deploy, script, sincronização, restauração ou limpeza que possa atravessar essa fronteira deve ser interrompido antes de executar. Nunca use o repositório KineSys como fonte do site institucional.

### EVA inicial e Radar light glass — 26/10/2026

- Preservar integralmente a HMA e a interface anterior a Antecedentes e fatores modificadores. Dor (EVA) é um painel adicional no mesmo índice, sem excluir os sete grupos existentes. Ausência é nula, distinta de zero explícito, no formulário, rascunho, transporte, normalização, relatório e gráfico.
- A curva usa avaliações finalizadas e evoluções do próprio paciente/clínica. A prévia da EVA não salva nem inventa histórico ou tendência; abrir a análise ignora respostas antigas após troca de contexto. Não reintroduzir valor legado quando a medida atual estiver explicitamente nula.
- Alertas da anamnese ficam no final dos antecedentes em light glass suave, com severidade e conteúdo reais do Radar, sem alterar os critérios clínicos ou retirar acesso a todos os alertas.
- Prontuário completo não exibe apêndice técnico bruto nem o texto automático de Quadro geral sem região investigada. Contexto da entrevista apresenta o conteúdo registrado (inclusive sono, trabalho, cirurgias e medicações), não a etiqueta Relato registrado. Falta de detalhe continua explícita; texto original, laudo profissional e auditoria permanecem preservados.
- Manter os casos de EVA e prontuário ampliados nas suítes existentes evaluation_context_model2.test.cjs, prontuario_clinico.test.cjs e prontuario_export_lazy.contract.js; executar também meu_dia_lifecycle.contract.js na barreira hospedada. Nenhum arquivo de correção adicional é necessário.

### Coerência documental por assunto — 26/10/2026

- Exame livre é campo de origem, não prova de que o conteúdo é um teste. Cirurgia, sono e uso de medicamento explicitamente descritos entram no contexto do relatório; conservar texto, data, sujeito, negação, doses e origem. Antecedente não cobre exame regional nem confirma critério, mesmo que vinculado indevidamente ao catálogo.
- Sem região selecionada, usar localização documental explícita ou nome conhecido do teste somente para organizar a narrativa, sem alterar a seleção profissional ou confirmar diagnóstico. Dado ainda sem localização permanece descrito, com revisão fora do documento; não imprimir títulos Região não definida ou similares.
- Antecedentes curtos são articulados em parágrafos de contexto, preservando seções clínicas úteis e as fronteiras de exames/regiões. Não preencher um parágrafo curto com conteúdo inventado nem criar causalidade entre sono, medicamento e queixa. Gramática de sono e uso medicamentoso é estrita; fármaco desconhecido, negativa ou sujeito familiar não autoriza reformulação presumida.
- Executar os casos ampliados em evaluation_report_document.test.cjs, evaluation_free_exam.test.cjs e clinical_document_analyzer.test.cjs, além de toda a barreira anterior. Texto manual/revisado e HMA original continuam protegidos.

### Auditoria narrativa de dez avaliações — 27/10/2026

- História clínica mantém, por queixa, o relato e seus modificadores em ordem documental, com início e EVA na história. Zero é medida explícita, não ausência de avaliação. Contexto é organizado em parágrafos clínicos e de rotina; não distribuir EVA ou mecanismo sem vínculo específico entre várias queixas.
- Uso medicamentoso histórico ou negativa atual não se torna uso atual pela presença de uma tag. Nota detalhada que cobre os produtos selecionados conserva doses, frequência e cronologia sem duplicar a lista genérica. Negativa de início súbito não nega a própria cefaleia. Locais/qualificadores distintos não são contradições só por pertencerem à mesma região.
- Referência nominal definida pode resolver apenas o lado de um antecedente explícito único no mesmo território, com origem auditada. Não herdar duração, intensidade ou causalidade; múltiplos lados/episódios, familiares, negativas e hipóteses impedem essa resolução. Apoio e elevação do braço em modificadores não criam outra queixa.
- Exame livre é organizado em parágrafos por localização documentada, com trechos e offsets íntegros, sem listas ou títulos regionais vazios. Nenhuma reformatação aprova hipótese nem transforma cirurgia/medicação em teste. Ausência de imagem não é um laudo apresentado. Texto desconhecido permanece rastreável e sujeito a revisão.
- Executar os dez casos completos incorporados a evaluation_report_document.test.cjs e os casos ampliados de clinical_language_rules.test.cjs/evaluation_semantic_graph.test.cjs na barreira existente. Ausência de omissões/invenções nos testes não equivale à validação clínica profissional; dúvidas continuam sinalizadas fora do texto copiável. Preservar HMA, relatórios manuais/revisados e isolamento de paciente.

### Correções da segunda rodada de relatórios — 27/10/2026

- Localização explicitamente interescapular não vira nova queixa de ombro; Aquiles mantém estrutura, lado e origem, sem inferir tendinopatia/ruptura. Queimação, hipersensibilidade e tontura são sintomas relatados, sem criar diagnóstico. Direção que provoca tontura não é lado de uma lesão.
- Coordenação nominal direta pode compartilhar o local explicitamente posposto (“dor e rigidez no joelho”), preservando negação/sujeito. Outro local, predicado, dose ou data interrompe essa ligação. A queixa atual em cicatriz permanece na história; antecedente de queimadura/cirurgia não substitui a queixa.
- Referências já resolvidas não contam como episódios independentes. Qualificadores coloquiais conhecidos mantêm a origem literal e o qualificador documental; múltiplas queixas, lados ou episódios continuam exigindo esclarecimento, sem escolher o mais próximo.
- Cabeçalho inclui sintomas não dolorosos reconhecidos. Tontura sem EVA medida não ganha EVA zero. Dix-Hallpike organiza somente o território documental do exame e a continuação explícita do mesmo registro; não confirma etiologia nem altera a região escolhida pelo profissional.
- Redação dos testes preserva resultado, alternativas, vínculo e limiares originais, com concordância verbal e nomes compreensíveis. O auditor considera o contexto regional dos fatos estruturados, sem ignorar trechos do texto escrito. Troca de resultado/lado/dose, omissões e novas afirmações continuam detectáveis; HMA e relatórios manuais/revisados permanecem intactos.
- Reexecutar as duas rodadas (20 casos) em evaluation_report_document.test.cjs e os cenários ampliados de clinical_language_rules.test.cjs na mesma barreira crítica existente. Aprovação funcional não equivale à validação clínica profissional; pendências legítimas ficam fora do texto copiável e não devem ser apagadas apenas para obter modo assistido.


### Redação e dosagem individual — 27/10/2026

- Relatório não imprime estado de preenchimento/revisão do exame livre nem a lista automática de regiões sem resultados. Manter essas pendências no painel, auditoria e bloqueios de finalização; não confirmar hipótese por omissão de um aviso. Preservar ressalvas clínicas de resultados divergentes e a conclusão profissional.
- EVA integra o parágrafo de história com referência explícita à avaliação, sem atribuição presumida à última região. Fragmentos de duração/localização podem receber gramática documental estrita, sem inventar a relação anatômica entre canela e tornozelo ou distribuir uma duração por várias queixas.
- Nomenclatura glútea bilateral exige bilateralidade explícita. Ortografia usa regras fechadas e conserva original, negação, dose, data, nível vertebral, grau e incerteza. Não corrigir por aproximação um termo clínico desconhecido nem transformar o verbo evidencia em evidência.
- Medicamento tem dosagem opcional individual em clinicaEstruturada.medicamentos no JSON existente, preservando rótulo original, legado e demais chaves. Campo de dose limpa entre pessoas, restaura sem autosave e permanece no prontuário/PDF. Catálogo mantém composição na avaliação; relatório usa nome do produto reconhecido e dose explicitamente vinculada. Não inferir dose a partir do catálogo, de outra seleção ou de uma nota solta; não imprimir aviso de dose ausente.
- Executar os casos ampliados de evaluation_report_document.test.cjs, evaluation_report_integration.test.cjs, clinical_language_rules.test.cjs e evaluation_history_surgery_dates.test.cjs na barreira existente. Conferir a linha de medicamentos/dose em notebook e celular. Texto manual/revisado permanece protegido.


### Edição financeira atômica — 28/10/2026

- Edição online de ocorrência persistida usa `kinesys_editar_atendimento`: guarda de versão, autorização/clínica, horário e cobrança numa transação. Falha financeira não permite confirmar apenas a edição clínica. Manter conflitos, bloqueios, confirmação de horário extraordinário e o mesmo id/paciente/status/duração. A regra vale para qualquer horário, normal ou extraordinário; nunca codificar exceção só para 07h/13h.
- Pacote cancelado sem saldo de recebimentos/créditos pode ter uma ocorrência explicitamente convertida para procedimento individual em uma operação. Não reativar o pacote, transferir recebimentos silenciosamente, desvincular em etapa intermediária inválida ou recriar cobrança do pacote. Pacote ativo ou com saldo exige revisão, sem liberação silenciosa.
- Cobrança paga só é reprecificada após confirmação explícita, por personalização auditada, preservando identidade, condições originais, recebimentos, estornos e créditos aplicados. Conferir descontos do novo serviço. Alterar apenas horário não cria contratação desnecessária.
- Executar o teste PostgreSQL isolado `tests/pacotes_contrato_db.test.mjs` no próprio check obrigatório, com PGlite 0.5.12 fixado, além das suítes anteriores. Cobrir vários horários extraordinários e normais, 100→150, pacote cancelado→individual, desconto/65 quitado sem crédito fictício, concorrência, autorização e rollback quando a cobrança falha.

### Redação documental sem repetição — 28/10/2026

- Relatório realiza orações clínicas completas por regras finitas de conteúdo, sem variar verbos aleatoriamente nem apenas remover refere/relata. Localização, lateralidade, dose, cronologia, negação, familiar e diagnóstico apenas informado permanecem protegidos pela validação semântica e pelas origens literais. Rotina de computador e dominância são contexto, sem causalidade presumida.
- Continuação de frequência só se liga à ocorrência explicitamente descrita imediatamente antes, com ambas as origens auditadas. Uso não frequente sem objeto não é atribuído ao medicamento/dispositivo mais próximo. Evitar cortes mecânicos de parágrafo que deixem uma frase final isolada; não inventar conteúdo para preencher parágrafo.
- Base automática não revisada recebe revisão semântica 11; texto manual ou revisado não é sobrescrito. Manter os cenários ampliados em clinical_document_analyzer.test.cjs e toda a barreira crítica hospedada.
- A nova RPC de edição de atendimento não concede execução a anon, inclusive quando houver grant direto por default privileges; manter esse cenário no teste PostgreSQL isolado.

### Notificações compactas da Home — 28/10/2026

- A Home profissional mostra somente dois resumos de notificações inicialmente, com controle acessível para expandir/recolher e lista expandida de altura limitada com rolagem. Não truncar o cache canônico em oito itens, apagar avisos nem marcar como lidos ao expandir. Preservar os vínculos de abertura e aniversários; o texto distingue aniversários de hoje de avisos recentes de outras datas. Refresh no mesmo contexto conserva a expansão; troca de usuário/clínica/dia ou logout recolhe. Manter os cenários funcionais em `tests/home_actions_inline.contract.cjs` na barreira existente.

### Cadastro e identificação do agendamento online — 28/10/2026

- Telefones adicionais e observações administrativas são campos do cadastro na nuvem; reabrir/editar preserva ambos e trocar de paciente limpa os campos. Contato principal e responsável mantêm a preferência dos lembretes. Não misturar observação administrativa com HMA/relatório. Salvar somente cadastro não regrava avaliações/evoluções. Objetos clínicos legados/parciais não apagam esses novos campos.
- Portal exige nome e telefone; nascimento opcional digitado em DD/MM/AAAA é validado como data civil e enviado ISO/null ao servidor. CPF e consentimento mantêm suas regras. Sem nascimento e CPF forte, não adivinhar identidade de prontuário por telefone compartilhado. Preservar idempotência e validação atômica de disponibilidade no banco.
- Ícone SVG antes do nome na Agenda depende da origem do agendamento igual a online, nunca da origem do cadastro do paciente; detalhe explicita origem e criador, e mantém lembrete manual. Preço vem do cadastro de procedimentos publicado e da opção mostrar_valores, sem preço fixo no HTML. Esta opção foi explicitamente habilitada para FisioFix; não alterar outras clínicas.
- Manter os round-trips em patient_registration_modularization.contract.js, public_booking modelo2/Edge, agenda_intervalo/detalhe e pacotes_contrato_db.test.mjs na barreira hospedada existente, com dados sintéticos e conferência da interface.

### Preços editáveis e agenda por profissional — 29/10/2026

- O valor público vem do procedimento editável em Configurações → Agenda e serviços → Serviços → Editar; não fixar valores no HTML/JS nem alterar preços, recebimentos ou contratos reais durante testes. A próxima leitura do catálogo reflete o valor salvo; página já aberta pode precisar ser atualizada. Publicação do profissional e vínculo do serviço continuam obrigatórios, independentemente de ser fisioterapeuta ou outro perfil assistencial.
- A seleção no portal é por ID do profissional, sem nenhum nome/ID de Jessé fixado. Jornada própria, ocupações e ausências individuais não se misturam; bloqueio da clínica/feriado afeta todos. Sem jornada própria o profissional herda a jornada da clínica, como na Agenda interna. Trocar profissional limpa a escolha anterior e descarta respostas atrasadas. A reserva atômica deve aplicar o mesmo escopo e aceitar o mesmo horário para profissionais diferentes quando cada agenda estiver livre.
- Preservar os casos multiprofissionais no controlador público, Edge real e banco isolado em agendamento_publico_modelo2.test.cjs, agendamento_online_public_portal.contract.js e pacotes_contrato_db.test.mjs na barreira obrigatória existente. Não criar profissionais ou agendamentos fictícios na produção.

### Confirmação do paciente e sessão de pacote online — 29/10/2026

- Conforme novo pedido explícito, telefone já cadastrado exige confirmação antes de reutilizar o prontuário. Exibir somente nome abreviado, sem dados clínicos; oferecer correção do telefone. Nunca sobrescrever o cadastro com o nome digitado no portal. Telefones compartilhados/ambíguos exigem identificação adicional, sem fusão presumida. Reconciliar duplicados existentes somente após confirmação da identidade pelo usuário e backup específico.
- Confirmação usa token cifrado, limitado à clínica, telefone, dados de identidade e UUID da tentativa, com validade curta. Alteração dos campos limpa a confirmação; servidor e transação revalidam o vínculo. Consulta e escrita são exclusivas do servidor, sem leitura anônima da tabela de pacientes. Serializar a criação por clínica/telefone e preservar a retentativa idempotente.
- Pacote no portal significa somente sessão de contrato já existente e compatível, com paciente confirmado e saldo de sessões não realizadas/reservadas. Não contratar plano nem gerar novo recebimento; validar saldo sob trava e manter as regras canônicas de consumo/cancelamento. Preço unitário continua editável; valor monetário não quebra no celular nem encolhe a coluna dos centavos.
- Ausências/bloqueios recebem amarelo e rótulo próprio na Agenda; não transformar bloqueio em disponibilidade. Preservar confirmação excepcional interna, proibição pública de encaixes e escopo por profissional. Manter testes funcionais de portal, Edge, SQL e Agenda na barreira hospedada existente.

### Diagnóstico de acesso — 29/10/2026

- Monitoramento é auxiliar: nunca altera autorização, repete gravações, apaga rascunhos ou impede autenticação se falhar. Metadados em lista fechada: horário, tentativa UUID, etapa, categoria de falha, HTTP e duração. Não coletar senha, token, corpo da requisição, mensagens/stack livres nem dados clínicos. Conta pré-login é apenas informada, identificada por hash, não autenticação comprovada.
- Fila local de até 30 eventos/24h com envio quando a conexão retornar, removendo somente IDs confirmados. Registros centrais de 14 dias, limpeza na recepção seguinte, admissão limitada e sem SELECT para anon/authenticated. Administração por RPC usa perfil ativo validado e somente contas vinculadas à clínica; conta de outra clínica não aparece. Logout limpa painel e identidade corrente.
- Falha fetch com navegador online não distingue DNS, TLS, CORS, firewall ou provedor. Mostrar causa não determinada, sem inventar diagnóstico. Sessão e consulta inicial têm limite de espera e nenhuma resposta atrasada libera perfil após timeout/saída. Não vincular entrada a horários da agenda.
- Executar access_management.contract.js, login_ui_helpers_modularization.contract.js e o teste SQL isolado pacotes_contrato_db.test.mjs na barreira hospedada existente; não enfraquecer acesso para facilitar coleta. Nenhum usuário, paciente, tentativa real de senha ou agendamento deve ser criado durante os testes.

### Configurações aprovadas e validade dos avisos — 29/10/2026

- Entrar em Configurações pelo menu abre Clínica. Navegação interna e callbacks assíncronos não devem recolocar Comunicação nem mudar a aba escolhida. Agenda Online pertence a Agenda e serviços; identidade, telefone, endereço e e-mail comercial pertencem a Clínica.
- Reutilizar campos e eventos canônicos únicos. Salvamento de Clínica não grava rascunhos do link, mensagem de confirmação ou perfil público oculto; salvar link/orientações não grava contato da clínica. Não permitir salvar dados enquanto carregam. Preços, disponibilidade por profissional, mensagens, restauração e permissões permanecem funcionais.
- Prazo configurável por clínica, padrão 24h e arquivamento opt-in. Para a clínica solicitante, arquivamento de informativos foi habilitado. Expiram os tipos informativos (horario_extraordinario, aviso_informativo) e os avisos de agendamento online já lidos. Avisos online não lidos, tipos desconhecidos e pendências permanecem no painel. Histórico preservado, sem exclusão, quitação nem leitura automática.
- RPCs validam perfil ativo, clínica e destinatário; só MASTER/MASTER_FEM alteram regras da própria clínica. Filtrar expiração antes do limite de resultados; trocar perfil/clínica invalida cache e respostas anteriores. Manter testes funcionais de salvamento/avisos em agendamento_online_admin_config.contract.js e autorização/limite/histórico em pacotes_contrato_db.test.mjs, na barreira hospedada existente.

## Atualização automática da Agenda e do Meu dia — 09/11/2026

- `src/agenda/agenda_atualizacao_automatica-1.0.0.js` só atua com a tela aberta, aba visível e conexão online. Agenda: a cada 45 s usa a consulta canônica `carregarAgendamentosSemana` com o mesmo escopo/filtro da tela e redesenha (`renderizarPainelAgenda({pularSync:true})`) somente se a assinatura dos dados mudou, preservando a rolagem. Meu dia: a cada 60 s `KineSysMeuDiaClinico.verificarMudanca` lê apenas id/status/horários do dia do profissional já resolvido, sem RPC, e recarrega só quando algo mudou (inclui a janela de 4 h e o atendimento em andamento).
- Nunca atualizar com diálogo/modal aberto, campo em edição, operação protegida em curso, agendamentos locais pendentes ou consulta da Agenda em andamento. Resposta obtida durante troca de perfil/clínica ou nova navegação é descartada. Falha recua 60/120/300 s, nunca substitui a grade por erro e, a partir da 2ª falha, avisa a hora da última atualização.
- Sem Realtime/publicação no Supabase (não alterar o banco para isto). Panorama do administrador fica fora: seus contadores animados recontariam a cada recarga. Manter `tests/agenda_atualizacao_automatica.test.cjs` (carga medida: 10 min sem mudanças ≤ 14 consultas e 0 redesenhos) na barreira hospedada.

## Fio da avaliação: teia → exame → plano → relatório — 26/12/2026

- A entrevista por seleções (teia) é a história da avaliação. `database/perguntas_redacao-1.0.0.js` traz a redação clínica de cada opção e `src/clinical/teia_relatorio-1.0.0.js` monta a prosa; opção nova no banco exige redação própria. "Não sabe"/"não investigado" ficam fora do texto e nunca viram negativa; resposta digitada permanece literal junto da pergunta. Respostas de ramo fechado não entram no relatório. Queixa + respostas da teia + ao menos um resultado de exame bastam para finalizar, sem HMA escrita.
- Na etapa 2 o Radar mostra o que testar, a próxima hipótese e o caminho pergunta → resposta; cada hipótese exibe o que a anamnese disse a favor e contra. Isso é informativo: não marca critério, não muda pesos nem aprova hipótese.
- `src/clinical/evaluation_funcional_plano-1.0.0.js` cuida de medidas, atividades (PSFS) e questionários na etapa 2 e de objetivos/plano na etapa 3, nas chaves existentes de `clinicaEstruturada`. Tudo é opcional e nunca bloqueia a finalização. Sugestões partem só do que foi registrado; meta e prazo são do profissional. Sem nota é diferente de zero. Resultado de questionário aberto para outra pessoa/avaliação é recusado.
- Conforme autorização explícita de 26/12/2026, restrições pós-operatórias são registradas na etapa 1, dentro de Cirurgias, e lembradas na etapa 2; não voltar a ocultá-las na etapa 3. A revisão de segurança permanece na etapa 3.
- A etapa 3 resume História, Exame, Função, Diagnóstico e Plano com atalho para a origem, sem nova caixa de confirmação. Executar `evaluation_fio_tres_etapas.test.cjs` na barreira hospedada.

## Cobertura da entrevista, textos e visual da Avaliação — 26/12/2026

- `database/entrevista_clinica-1.0.0.js` é a camada única de curadoria da entrevista: títulos, rótulos, opções novas, opções restritas a idade/sexo e opções repetidas retiradas. Condição nova exige as quatro partes: banco (`condicoes_ampliadas`), perfil (`perfil_paciente_condicoes`), opção que leva a ela e redação para o relatório. Ids de opção não mudam: avaliações salvas dependem deles.
- `tests/entrevista_cobertura.test.cjs` faz parte da barreira: toda condição é alcançada a partir de uma queixa genérica como hipótese principal ou diferencial, com no mínimo 95% como principal, em até 10 perguntas. Não baixar esse piso nem retirar condição para aprovar. O teste mede o software; não é validação clínica.
- Resposta que caracteriza a condição (efeito ≥ 1,2 em pergunta de detalhe) vale mais que a soma de respostas genéricas e mantém a condição entre as finalistas. Idade e sexo vêm do cadastro, nunca do texto da opção; sem o dado, a opção aparece. "Nenhuma destas" não é negativa e não entra no relatório.
- Particularidades (etapa 1, `clinicaEstruturada.particularidades`) são opcionais e nunca bloqueiam. Orientam o cuidado no exame, sugerem atividade e objetivo e entram no relatório somente quando preenchidas.
- Texto de tela é escrito para fisioterapeuta: título curto, sem explicação dentro do título, sem frase de ressalva repetida, sem o nome do sistema na interface clínica. A ressalva de apoio à decisão aparece uma vez, no Radar.
- Visual da Avaliação: superfícies planas, títulos em caixa normal, linhas no lugar de caixas. Não recolocar anel de porcentagem (parecia probabilidade diagnóstica), rótulos em caixa alta espaçada, degradês ou numeração decorativa.

## Teste de quebra da entrevista — 26/12/2026

- Encaminhar é propriedade da condição: `encaminhar` (id → destino) em `database/entrevista_clinica-1.0.0.js` define a conduta da entrevista e a indicação no relatório. Não voltar a deduzir pela palavra usada no alerta, nem escrever "(encaminhar)" no nome da condição.
- "Nenhuma destas" não é negativa. Se nenhuma resposta caracterizou a hipótese principal, as condições de `encaminhar`/`descartar` que aquela pergunta distinguiria continuam listadas a descartar e chegam ao exame.
- Toda condição apontada na entrevista (principal, diferencial ou a descartar) precisa existir entre as hipóteses do exame, inclusive pós-operatórios.
- Condição ou cirurgia negada por escrito nunca aumenta a prioridade dela; o texto digitado não muda. "Não descartou", "não nega" e "sem melhora após cirurgia" não são negativas da condição.
- Sinal de alerta não apaga do relatório a suspeita levantada por teste positivo. Cirurgia ou fratura tratada é "quadro", não "suspeita".
- Casos permanentes em `tests/entrevista_cobertura.test.cjs` e `tests/evaluation_report_integration.test.cjs`.

## Redação do relatório — 26/12/2026

- Conforme pedido explícito do usuário, o relatório é prosa clínica. Cada teste do banco tem redação própria para positivo, negativo e inconclusivo em `database/exame_redacao-1.0.0.js`, com chave no texto exato do teste; teste novo no banco exige redação própria. `src/clinical/exame_relatorio-1.0.0.js` reúne achados de mesmo resultado; itens com alternativa ficam sozinhos na frase e resultados diferentes nunca se juntam.
- Não recolocar “houve resposta positiva”, “critério registrado”, “Na avaliação de…”, siglas de catálogo ou barras no texto. A ausência não confirmada não vira presença. A gramática anterior permanece para textos sem redação cadastrada.
- A suspeita aparece uma vez: na conclusão, com a conduta, quando o critério foi atingido; junto do exame, com a ressalva, quando não foi. Diagnóstico do profissional prevalece e texto manual ou revisado não muda.
- Frase reunida guarda a origem de todas as respostas e a auditoria exige a frase inteira. Executar `evaluation_report_prose.test.cjs` na barreira hospedada.

## Aba Relatórios — 26/12/2026

- Conforme pedido do usuário, os relatórios da aba são montados com o que está no prontuário por `src/reports/relatorio_prontuario-1.0.0.js`, sem serviço externo. Parte sem registro não aparece; nada é completado. O gerador externo (Gemini) foi retirado por decisão do usuário; não recolocar provedor externo nesta aba.
- O texto da avaliação vem do laudo salvo: separado por assunto quando não foi editado; inteiro e literal quando o profissional editou. Laudo de outro paciente é ignorado. Suspeita aparece como “Conclusão da avaliação”; “Diagnóstico fisioterapêutico” só com o diagnóstico escrito pelo profissional.
- Evolução e alta comparam a avaliação inicial com a reavaliação e a última medida, sempre com data. Zero é medida; ausência é “Não medido”. O sistema não declara melhora clínica, alta nem recomendação: isso é texto do profissional.
- Empresa ou convênio começa só com o acompanhamento; diagnóstico, atividades e plano entram por escolha. História, exame, medicação e intercorrências não são oferecidos nesse documento.
- Trocar de paciente, conta ou clínica apaga imediatamente texto, observações e prévia. Texto editado só é descartado após confirmação. Executar `relatorio_prontuario.test.cjs` na barreira hospedada.

## Testes que reúnem achados — 26/12/2026

- Conforme pedido do usuário, na etapa 2 um teste que junta achados mostra uma linha por achado, cada uma com resultado próprio (`database/exame_partes-1.0.0.js`). O relatório e o prontuário descrevem o resultado de cada achado.
- O teste continua sendo um critério só: não virar dois testes no banco nem somar dois pontos, para não alterar limiares. O resultado do critério vem dos achados: texto com alternativa ("ou", barra) é atendido por um deles; em critério com número mínimo, "e" exige todos. Achado sem resposta não vira negativo.
- A chave do teste não muda. Avaliação salva antes conserva o resultado do conjunto, exibido como estava, sem distribuir o resultado entre os achados; responder a um achado substitui o conjunto.
- Teste novo que reúna achados exige os achados e a redação de cada um. Executar `exame_partes.test.cjs` na barreira hospedada.

## Telas do administrador: texto e acabamento — 26/12/2026

- Texto de tela diz o que é ou o que fazer, em uma frase curta. Sem subtítulo que repete o título, sem “(s)”/“(ões)” (usar singular ou plural de verdade), sem nome de fornecedor (“Supabase”) em mensagem para a equipe: dizer “nuvem” ou “conexão”. Ação com palavra (“Editar”, “Excluir”), não com símbolo solto.
- A barra lateral tem a mesma largura e posição em todas as telas; nenhuma tela redefine a barra, o topo ou o contêiner. Rótulos do menu em uma linha.
- Gráfico não desenha valor que não existe: zero não vira barra. Trilhos começam e terminam alinhados; a legenda mostra a cor da série.
- Rodapé fixo de formulário ocupa toda a largura do painel e não deixa conteúdo aparecer por baixo. No celular, ações do paciente ficam em pares, sem quebrar palavra.
- Cartões iguais na Agenda (mesmo dia, horário e título) não animam mudança de status: sem identidade não há mudança comprovada. A guirlanda de Natal ocupa só espaço livre do topo e nunca cobre texto ou controle.
- Executar `admin_polimento.test.cjs` na barreira hospedada.

## Trenó de Natal e verificações secundárias — 26/12/2026

- O trenó voa na altura mais livre do topo e passa por trás de texto e controle; só o trecho sobreposto fica escondido. Não voltar a cobrir título, botão ou cartão de login.
- Teste de cache usa `tests/helpers/revisao_ativo.cjs`: arquivo carregado uma única vez, com `?v=`, e mesma revisão entre quem carrega. Não congelar revisão.
- `tests/fixtures/kds_excecoes.json` lista as medidas fora do padrão visual já existentes. A lista só pode diminuir; medida nova fora do padrão reprova. Token sem valor reserva precisa estar definido.
- Limites de `clinical_loading_budget.contract.js` foram revistos ao tamanho real da Avaliação. Novo aumento exige justificativa, não ajuste automático.

## Decoração de Natal 2.0 — 26/12/2026

- `src/ui/ks_natal-2.0.0.js` + `assets/natal/` são somente visuais. Por decisão do usuário, entram sozinhos em 01/12 e saem em 01/01, todo ano, inclusive com a página aberta na virada; `localStorage.natal_off=1` desliga, nada na impressão, nada recebe foco. Se uma figura não carregar, nada aparece.
- Conforme pedido do usuário, o Papai Noel é realista, anda pela tela e reage. O corpo é um boneco articulado (`boneco.webp`, uma parte por osso): não voltar a figura inteira girando. Agarrado ou jogado, cabeça, braços e pernas se movem por conta própria, os ossos não esticam e ele se levanta da posição em que caiu.
- Na caminhada, o pé de apoio fica parado no chão: a tabela `MARCHA` e o avanço (`PASSADA`) mudam juntos.
- Toque simples passa para o controle que estiver embaixo dele. Paradas longas só onde não cobrem texto. Executar `ks_natal.test.cjs` na barreira hospedada.

## Confiabilidade da gravação e dos dados locais — 26/12/2026

- Só dizer que salvou depois da resposta da nuvem. Cadastro, avaliação e evolução que falham ficam na tela; nada é guardado em silêncio neste navegador. Nova tentativa do mesmo cadastro reutiliza o ID.
- Registrar ou editar uma evolução grava somente ela (`evolucaoAlvoId`). Prontuário com registro antigo só local sobe inteiro.
- Data de hoje vem de `hojeBrasiliaISO()`; não usar `toISOString().slice(0,10)` para o dia atual.
- Lista que pode passar de 1.000 linhas é lida com `consultarTudoKineSys`. Falha em uma parte é falha da consulta, nunca lista parcial.
- Consulta que falhou não aparece como lista vazia (“Nenhum paciente”).
- Texto da evolução pertence ao paciente: ao trocar, fica na memória e volta com ele. Sair do sistema, do cadastro ou fechar a aba com texto não salvo pede decisão.
- Pendências locais levam a clínica que as criou e só são vistas e enviadas por ela. Sair do sistema limpa o paciente em contexto e os responsáveis já enviados; registros não enviados ficam.
- Arquivo carregado sob demanda instala a própria trava de duplo clique. Executar `confiabilidade_dados.test.cjs` na barreira hospedada.

## Segurança de acesso e LGPD — 26/12/2026

- A tela bloqueia após 4 horas sem uso, prazo definido pelo usuário em 30/12/2026 (`src/auth/bloqueio_inatividade-1.0.0.js`), inclusive ao recarregar e nas outras abas. O bloqueio não recarrega a página nem apaga o que está sendo digitado. A senha é conferida por cliente separado, sem gravar sessão nem senha; senha de outra conta não libera.
- Biblioteca de terceiros fica em `assets/vendor`, em versão fixa. Nenhuma página carrega script de outro endereço. Endereço externo novo exige inclusão explícita na regra de conteúdo do `.htaccess`.
- Arquivos de desenvolvimento respondem 403 em produção. Um erro no `.htaccess` derruba o sistema: testar em Apache antes de publicar.
- Acesso por país tem duas barreiras: CDN da Hostinger, somente no site `app` (nunca no institucional, para não sair do Google), e filtro no banco (`SUPABASE_SQL/seguranca_02` e `03`; `99` desliga). Só ligar o filtro depois de confirmar que o país lido na clínica é BR. Rotinas do servidor não são filtradas; sem informação de país, o acesso segue.
- `SUPABASE_SQL/seguranca_01_diagnostico.sql` é somente leitura e não mostra dado de paciente. Executar `seguranca_acesso.test.cjs` e `seguranca_acesso_db.test.mjs` na barreira hospedada.

## Pós-operatório na avaliação — 28/12/2026

- Conforme autorização do usuário, `src/clinical/pos_operatorio-1.0.0.js` reconhece a cirurgia (campos da etapa 1, cirurgias registradas ou relato) e adia, só na região operada, o teste que ainda não cabe. O teste sai da lista prioritária com o motivo e continua disponível; nada é marcado, apagado ou respondido, e hipóteses, critérios e pesos não mudam.
- Ordem de decisão: sinal de alerta, restrição de carga, liberação do cirurgião, prazo. A liberação vale mais que o prazo; o sinal de alerta vale mais que a liberação. Exame neurológico não espera.
- Prazos ficam em `database/pos_operatorio_fases-1.0.0.js`. Com `fonte`, o número foi lido na publicação; sem `fonte`, é critério conservador e a tela diz isso. Não atribuir fonte a prazo que ela não define.
- Cirurgia indicada, negada, de familiar ou de outra especialidade não conta. O tempo da dor não vira tempo de cirurgia. Data incompleta usa o dia mais recente possível. Cirurgia antiga sem data pede a data e não trava o exame.
- Cirurgia recente já escrita na queixa responde às perguntas de início e procedimento da entrevista; a resposta do profissional prevalece.
- `sinaisAlerta` e `liberacaoTestes` ficam em `restricoesPosOperatorias`, só quando preenchidos. Executar `pos_operatorio.test.cjs` na barreira hospedada.

## História do relatório em ordem clínica — 30/12/2026

- Conforme pedido explícito do usuário, a história é um relato, não a fila das respostas. `narrar` (`src/clinical/teia_relatorio-1.0.0.js`) abre com queixa, local, início e episódio na mesma frase; seguem o evento, a intensidade, o comportamento, os sintomas associados, as negativas e, por último, a triagem de segurança. Depois vêm tratamento anterior, medicação, atividade, objetivo e preocupação.
- Não recolocar no documento “Queixa principal:”, “Em resposta à pergunta” quando houver redação própria, “Tratamento anterior:”, nem verbo sem conteúdo (“Refere que.”). Pergunta avulsa nova do Radar exige redação para sim e não; resposta com detalhe digitado continua literal.
- Cada frase composta guarda os fatos que contém e a auditoria exige a frase inteira. Relatos seguidos só se unem quando a camada semântica confirma o mesmo significado; senão, ficam como estavam.
- Com mais de uma queixa, cada parágrafo trata de uma, e a EVA única não é atribuída a nenhuma. HMA de origem e texto manual ou revisado não mudam. Executar `evaluation_report_narrativa.test.cjs` na barreira hospedada.
