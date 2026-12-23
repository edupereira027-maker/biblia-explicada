# Walkthrough — Contexto histórico em aba dedicada na janela de IA

Target: commit `e50e941` (`feat(ai): consultar contexto historico em aba dedicada na janela de IA`) on branch `feat/e04-contexto-historico-ia` (story #2 / issue #9).

**Bloco atual:** Concluído (7/7 blocos aceitos)

- [x] **Bloco 1 — Intenção** *(aceito)*
- [x] **Bloco 2 — Visão geral (broad strokes)** *(aceito)*
- [x] **Bloco 3 — Domínio, prompt histórico e serviço de IA** *(aceito — alterado na revisão)*
- [ ] **Bloco 4 — Gaveta unificada com abas (`ExplanationDrawer`)** *(pendente)*
- [x] **Bloco 5 — Acionadores na Bíblia e na Liturgia** *(aceito)*
- [ ] **Bloco 6 — Orquestração de abas, cancelamento e retomada PKCE (`App.tsx`)** *(pendente)*
- [x] **Bloco 7 — Periferia (testes, docs e protótipo)** *(aceito)*

---

## Bloco 1 — Intenção

**Origem:** extraído literalmente de [story-contexto-historico-explicacoes-ia-plan.md](../../backlog/story-contexto-historico-explicacoes-ia-plan.md) (seção `Intent`), que traça `story-contexto-historico-explicacoes-ia.md` (issue #9).

> **Traces:** REQ-01, REQ-02, REQ-03, REQ-04, REQ-05, REQ-06, REQ-07, REQ-08, REQ-09, REQ-10, INV-2, INV-4, INV-5, INV-6, OKR-2, OKR-3, OKR-4
>
> **Problem:** O leitor consegue explicar passagens bíblicas e leituras da liturgia na gaveta de IA, mas não tem como consultar o contexto histórico e cultural do trecho em prosa contínua sem sair do app ou misturar com a explicação devocional/prática.
>
> **Approach:** Adicionar uma aba segmentada dedicada ("Contexto histórico") dentro da mesma `ExplanationDrawer` (Bíblia e Liturgia), com acionadores Opção A na barra flutuante, pares de botões no capítulo e na Liturgia, prompt independente em pt-BR, timeout de 60s com cancelamento por `AbortController` e fallback sem login "Abrir no Gemini", mantendo a aba "Explicação" intacta.

---

## Bloco 2 — Visão geral (broad strokes)

Se abrir estes 5 pontos em ordem, você entende todo o mecanismo sem precisar ler o restante do diff:

1. [prompt-builder.ts:125](../../../src/domain/ai/prompt-builder.ts#L125) — `buildHistoricalContextPrompt` reutiliza a validação de 12.000 caracteres e gera o prompt pt-BR em prosa contínua.
2. [ai-service.ts:68](../../../src/features/ai/ai-service.ts#L68) — `buildModeExplanation` e `preparePrompt` roteiam o modo `'historical-context'` sem passar pelo parser rígido de duas seções.
3. [ExplanationDrawer.tsx:266](../../../src/features/ai/ExplanationDrawer.tsx#L266) — barra de abas segmentadas (`Explicação` | `Contexto histórico`) e renderização em prosa contínua dentro da mesma gaveta.
4. [App.tsx:155](../../../src/app/App.tsx#L155) — estado independente por aba (`tabStates`), troca de aba com `AbortController` e retomada PKCE preservando o `mode`.
5. [LiturgyPage.tsx:510](../../../src/features/liturgy/LiturgyPage.tsx#L510) — exemplo dos acionadores duplos (junto da barra Opção A da Bíblia e dos pares no capítulo).

---

## Bloco 3 — Domínio, prompt histórico e serviço de IA

Um único `ExplanationMode` (`'explanation' | 'historical-context'`) atravessa domínio e serviço para manter o fluxo da aba `"Explicação"` intacto. O `prompt-builder` extraiu `measurePassageChars`, `formatPassageHeader` e `preparePassageInput` para compartilhar o limite de 12.000 caracteres e o cabeçalho entre os dois prompts. No serviço, quando o modo é `'historical-context'`, a resposta acumulada não passa por `parseExplanation` — ela vai como um único bloco `'raw'`, preservando a prosa contínua durante o streaming e ao finalizar.

- [types.ts](../../../src/domain/ai/types.ts) — adiciona `ExplanationMode` e `mode?: ExplanationMode` em `ExplanationRequest`.
- [index.ts](../../../src/domain/ai/index.ts) — reexporta `ExplanationMode` e `buildHistoricalContextPrompt`.
- [prompt-builder.ts:18](../../../src/domain/ai/prompt-builder.ts#L18) — `HISTORICAL_CONTEXT_SYSTEM_PROMPT` com instruções de prosa contínua, costumes/condições sociais/paralelos, escopo populacional em expectativa de vida e declaração de incertezas.
- [prompt-builder.ts:72](../../../src/domain/ai/prompt-builder.ts#L72) — `preparePassageInput` centraliza medição, teto de 12.000 chars e `AppError('UNAVAILABLE')`.
- [prompt-builder.ts:125](../../../src/domain/ai/prompt-builder.ts#L125) — `buildHistoricalContextPrompt` monta o prompt final e o texto combinado para o fallback no Gemini.
- [ai-service.ts:68](../../../src/features/ai/ai-service.ts#L68) — `buildModeExplanation` evita o parser rígido de `## Em linguagem simples` / `## Como aplicar hoje` no modo histórico.
- [ai-service.ts:100](../../../src/features/ai/ai-service.ts#L100) — `preparePrompt` escolhe o builder conforme `request.mode`.

---

## Bloco 4 — Gaveta unificada com abas (`ExplanationDrawer`)

A mesma `ExplanationDrawer` continua sendo o único overlay `'ai-explanation'`. Ela recebe `activeTab` e `onSelectTab`, exibe um `tablist` com duas abas (`Explicação` e `Contexto histórico`, alvos `min-h-[44px]`), limpa o estado local de cópia manual ao trocar de aba/estado e usa `renderHistoricalProse` (separando parágrafos por `\n\s*\n`) em vez de `renderSections`. O fallback "Abrir no Gemini", a herança de tema e `--reading-font-size` (`lineHeight: 1.72`) e o tratamento de `too-long` são compartilhados.

- [ExplanationDrawer.tsx:31](../../../src/features/ai/ExplanationDrawer.tsx#L31) — props `activeTab` e `onSelectTab`.
- [ExplanationDrawer.tsx:66](../../../src/features/ai/ExplanationDrawer.tsx#L66) — reset de `manualCopyPrompt` e `copyStatus` ao trocar `request`, `state.status` ou `activeTab`.
- [ExplanationDrawer.tsx:161](../../../src/features/ai/ExplanationDrawer.tsx#L161) — `renderHistoricalProse` renderiza parágrafos contínuos com cursor pulsante durante o streaming.
- [ExplanationDrawer.tsx:266](../../../src/features/ai/ExplanationDrawer.tsx#L266) — controle segmentado `role="tablist"` (`Explicação` | `Contexto histórico`).
- [ExplanationDrawer.tsx:321](../../../src/features/ai/ExplanationDrawer.tsx#L321) — microcopy específica de `disconnected` e `connecting` (aviso de até 1 minuto para contexto histórico).

---

## Bloco 5 — Acionadores na Bíblia e na Liturgia

Todos os pontos de entrada passaram a propagar `mode: ExplanationMode` (`'explanation'` ou `'historical-context'`). Na Bíblia, a barra flutuante de versículos selecionados virou duas linhas (Opção A: referência + `×` em cima; dois botões 50/50 embaixo), e os botões de capítulo no topo e no rodapé ganharam o par lado a lado. Na Liturgia, a barra inferior fixa virou grade 2 colunas e a página ganhou `onContextChange` para abortar o stream e fechar a gaveta ao trocar data ou leitura no desktop.

- [BibleReaderPage.tsx:75](../../../src/features/bible/BibleReaderPage.tsx#L75) — `onExplainPassage` aceita `mode?: ExplanationMode`.
- [BibleReaderPage.tsx:415](../../../src/features/bible/BibleReaderPage.tsx#L415) — handlers de capítulo e seleção repassam o modo.
- [BibleReaderPage.tsx:480](../../../src/features/bible/BibleReaderPage.tsx#L480) — barra flutuante Opção A (2 linhas, botões 50/50 `>= 44px`).
- [ChapterView.tsx:17](../../../src/features/bible/ChapterView.tsx#L17) — `onExplainChapter` aceita `mode?: ExplanationMode`.
- [ChapterView.tsx:92](../../../src/features/bible/ChapterView.tsx#L92) — par de botões no topo do capítulo (`Explicar capítulo` | `Contexto histórico`).
- [ChapterView.tsx:178](../../../src/features/bible/ChapterView.tsx#L178) — par de botões no rodapé do capítulo.
- [LiturgyPage.tsx:202](../../../src/features/liturgy/LiturgyPage.tsx#L202) — `onExplainReading` aceita `mode` e adiciona `onContextChange`.
- [LiturgyPage.tsx:236](../../../src/features/liturgy/LiturgyPage.tsx#L236) — efeito que dispara `onContextChange` quando `selectedDate` ou `activeIndex` mudam.
- [LiturgyPage.tsx:510](../../../src/features/liturgy/LiturgyPage.tsx#L510) — barra inferior fixa em `grid-cols-2` (`Explicar leitura` | `Contexto histórico`).

---

## Bloco 6 — Orquestração de abas, cancelamento e retomada PKCE (`App.tsx`)

Em vez de um único `drawerState`, `AppContent` guarda `tabStates: Record<ExplanationMode, TabPanelState>` em memória (sem persistência em storage). Ao abrir a mesma passagem/fonte, o estado da outra aba é preservado; ao trocar passagem/fonte, ambas reiniciam. Na troca de aba dentro da gaveta, o stream ativo é abortado (e a aba interrompida volta para `idle` se ainda estava em `connecting`/`streaming`); se a aba de destino estiver `idle`, inicia a chamada automaticamente. No retorno OAuth PKCE (`/auth/callback`), o `mode` salvo em `pendingRequest` reabre a gaveta na aba correta tanto no sucesso quanto no erro.

- [App.tsx:52](../../../src/app/App.tsx#L52) — `TabPanelState`, `INITIAL_TAB_STATES` e `isSamePassageAndSource`.
- [App.tsx:155](../../../src/app/App.tsx#L155) — estados `drawerTab` e `tabStates`.
- [App.tsx:176](../../../src/app/App.tsx#L176) — `startModeRequest` atualiza apenas a chave `[mode]` em `tabStates`.
- [App.tsx:276](../../../src/app/App.tsx#L276) — `startExplanation` preserva ou reseta `tabStates` conforme a passagem/fonte.
- [App.tsx:323](../../../src/app/App.tsx#L323) — tratamento de erro do callback PKCE reabre a aba original (`peeked.pendingRequest.mode`).
- [App.tsx:444](../../../src/app/App.tsx#L444) — `handleConnectFromDrawer` inclui `mode: drawerTab` no `pendingRequest`.
- [App.tsx:457](../../../src/app/App.tsx#L457) — `handleSwitchDrawerTab` aborta o stream ativo e dispara a aba destino se estiver `idle`.
- [App.tsx:559](../../../src/app/App.tsx#L559) — `LiturgyPage` conectado a `onContextChange={handlePassageContextChange}`.

---

## Bloco 7 — Periferia (testes, docs e protótipo)

- [prompt-builder.test.ts](../../../src/domain/ai/__tests__/prompt-builder.test.ts) — testes unitários do prompt histórico e do limite de 12.000 caracteres.
- [ExplanationDrawer.test.tsx](../../../src/features/ai/__tests__/ExplanationDrawer.test.tsx) — testes de abas, prosa contínua, microcopy e fallback Gemini.
- [BibleExplainSelection.test.tsx](../../../src/features/bible/__tests__/BibleExplainSelection.test.tsx) — testes dos acionadores Opção A e capítulo na Bíblia.
- [LiturgyPage.test.tsx](../../../src/features/liturgy/__tests__/LiturgyPage.test.tsx) — testes do par de botões e `onContextChange` na Liturgia.
- [AppAiIntegration.test.tsx](../../../src/app/__tests__/AppAiIntegration.test.tsx) — testes de integração de abas independentes, abort, erros e retomada PKCE.
- [story-contexto-historico-explicacoes-ia.md](../../backlog/story-contexto-historico-explicacoes-ia.md) — story e requisitos `REQ-01` a `REQ-10`.
- [story-contexto-historico-explicacoes-ia-plan.md](../../backlog/story-contexto-historico-explicacoes-ia-plan.md) — plano executado e triagem de revisão.
- [arch-epic-explicar-com-ia.md](../tickets/epic-explicar-com-ia/arch-epic-explicar-com-ia/arch-epic-explicar-com-ia.md) — atualização de decisões `AD-16` a `AD-20`.
- [EXPERIENCE.md](../tickets/epic-explicar-com-ia/ux-epic-explicar-com-ia/EXPERIENCE.md) — addendum de UX do contexto histórico na mesma janela.
- [story-contexto-historico.html](../tickets/epic-explicar-com-ia/ux-epic-explicar-com-ia/mockups/story-contexto-historico.html) — mockup HTML validado.