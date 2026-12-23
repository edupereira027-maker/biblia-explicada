---
title: 'Consultar contexto histórico em aba dedicada na janela de IA (Bíblia e Liturgia)'
type: feature
ticket: '2'
created: '2026-12-23'
status: built
baseline_revision: 'e812cc8e513bd96081cb0ad9c9d820baa4ab77ff'
route: full
route_source: auto
risk: medium
review: quick
review_source: pinned
lenses_ran: [quick]
review_loop_iteration: 0
context:
  - _bmad-output/initiative-v1/tickets/epic-explicar-com-ia/epic-explicar-com-ia.md
  - _bmad-output/initiative-v1/tickets/epic-explicar-com-ia/arch-epic-explicar-com-ia/arch-epic-explicar-com-ia.md
  - _bmad-output/initiative-v1/tickets/epic-explicar-com-ia/ux-epic-explicar-com-ia/EXPERIENCE.md
  - _bmad-output/initiative-v1/tickets/epic-explicar-com-ia/ux-epic-explicar-com-ia/mockups/story-contexto-historico.html
  - _bmad-output/initiative-v1/ux-system-biblia-explicada-v1/DESIGN.md
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Traces:** REQ-01, REQ-02, REQ-03, REQ-04, REQ-05, REQ-06, REQ-07, REQ-08, REQ-09, REQ-10, INV-2, INV-4, INV-5, INV-6, OKR-2, OKR-3, OKR-4

**Problem:** O leitor consegue explicar passagens bíblicas e leituras da liturgia na gaveta de IA, mas não tem como consultar o contexto histórico e cultural do trecho em prosa contínua sem sair do app ou misturar com a explicação devocional/prática.

**Approach:** Adicionar uma aba segmentada dedicada ("Contexto histórico") dentro da mesma `ExplanationDrawer` (Bíblia e Liturgia), com acionadores Opção A na barra flutuante, pares de botões no capítulo e na Liturgia, prompt independente em pt-BR, timeout de 60s com cancelamento por `AbortController` e fallback sem login "Abrir no Gemini", mantendo a aba "Explicação" intacta.

## Boundaries & Constraints

**Always:**
- `INV-2`: Zero chave de IA do projeto; toda inferência usa a conta OpenRouter PKCE do próprio usuário ou o fallback gratuito Gemini Web.
- `INV-4`: Dados apenas no aparelho; não persistir histórico de contexto histórico (apenas estado em memória enquanto a gaveta/passagem estiver aberta).
- `INV-5`: Saída sem login na IA; em estado desconectado ou falha (401, 429, timeout 60s, rede), oferecer cópia do prompt exato e abertura no Gemini Web sem retry automático.
- `INV-6`: Fidelidade ao trecho selecionado; incluir o texto literal exato da passagem no prompt e bloquear passagens acima de 12.000 caracteres.

**Never:**
- Nunca alterar o fluxo de chamada, o prompt ou as seções ("Em linguagem simples" e "Como aplicar hoje") da aba "Explicação".
- Nunca criar uma segunda gaveta ou empilhar overlays além de `'ai-explanation'` no `AppShell`.
- Nunca exigir citação bibliográfica obrigatória na resposta ao leitor.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| REQ-01 | Acionamento e troca de aba | Toque em "Contexto histórico" (barra Opção A, capítulo ou Liturgia) ou troca de aba na gaveta | Abre/alterna `ExplanationDrawer` na aba `"Contexto histórico"` preservando estado da aba `"Explicação"` | N/A |
| REQ-02, REQ-04, REQ-05, REQ-06 | Construção do prompt histórico | `Passage` bíblica ou litúrgica ≤ 12.000 chars | Prompt pt-BR com texto literal, prosa contínua (sem cabeçalhos rígidos), costumes/condições sociais/paralelos, escopo populacional em expectativa de vida e declaração de incertezas | N/A |
| REQ-03, INV-6 | Passagem acima do limite | `Passage` > 12.000 chars na aba `"Contexto histórico"` | Exibe aviso de 12.000 caracteres e botão "Voltar e selecionar versículos"; não chama provedor de IA | `buildHistoricalContextPrompt` lança `AppError('UNAVAILABLE')` |
| REQ-07, REQ-09 | Timeout 60s, cancelamento ou erro HTTP | 60s sem 1º token, troca de aba/fechamento durante stream, ou HTTP 401/429/rede | Aborta requisição via `AbortController`, sem retry automático; em 401 limpa sessão; exibe mensagem pt-BR + fallback Gemini | Sem retry automático (`retryable` não dispara reenvio) |
| REQ-08, INV-5 | Sem conta OpenRouter | Usuário desconectado aciona `"Contexto histórico"` | Exibe botão `"Copiar prompt e abrir no Gemini ↗"` com o prompt histórico exato; fallback manual se clipboard falhar | `<textarea>` manual + link Gemini |
| REQ-10, INV-4 | Tema, fonte e persistência | Alteração de tema (`Noturno`/`Claro`/`Sépia`) e `--reading-font-size` | Corpo da aba herda tema e `--reading-font-size` (`line-height: 1.72`); nada é gravado em storage | N/A |

</frozen-after-approval>

## Code Map

- `src/domain/ai/types.ts` -- Adicionar `ExplanationMode = 'explanation' | 'historical-context'` e `mode?: ExplanationMode` em `ExplanationRequest` (preserva compatibilidade de `PendingPkceState`).
- `src/domain/ai/prompt-builder.ts` -- Reutilizar `measurePassageChars` / `DEFAULT_MAX_PASSAGE_CHARS` e `formatPassageHeader`; adicionar `buildHistoricalContextPrompt`.
- `src/domain/ai/index.ts` -- Reexportar `ExplanationMode` e `buildHistoricalContextPrompt`.
- `src/features/ai/ExplanationDrawer.tsx` -- Adicionar abas segmentadas (`Explicação` | `Contexto histórico`), renderização em prosa contínua para contexto histórico e microcopy específica de `connecting` / `too-long`.
- `src/features/bible/BibleReaderPage.tsx` e `src/features/bible/ChapterView.tsx` -- Atualizar barra flutuante para Opção A (2 linhas, 50/50) e adicionar botão `"Contexto histórico"` ao lado de `"Explicar capítulo"` (topo e rodapé).
- `src/features/liturgy/LiturgyPage.tsx` -- Atualizar barra inferior fixa para 2 botões lado a lado (`Explicar leitura` | `Contexto histórico`).
- `src/app/App.tsx` -- Gerenciar estado independente por aba (`explanation` vs `historical-context`), disparo de stream por modo, cancelamento ao trocar aba/fechar/mudar contexto e retomada PKCE na aba original.

## Tasks & Acceptance

**Execution:**
- [x] `src/domain/ai/types.ts`, `src/domain/ai/prompt-builder.ts`, `src/domain/ai/index.ts` -- Adicionar `ExplanationMode` e `buildHistoricalContextPrompt` com instruções em pt-BR (prosa contínua sem cabeçalhos rígidos, costumes, condições sociais, paralelos, escopo em expectativa de vida, declaração de incertezas) e teto de 12.000 caracteres -- Atende `REQ-02`, `REQ-03`, `REQ-04`, `REQ-05`, `REQ-06`, `INV-6`.
- [x] `src/features/ai/ExplanationDrawer.tsx` -- Implementar abas segmentadas (`Explicação` | `Contexto histórico`), renderização em prosa contínua herdando tema/`--reading-font-size`, microcopy de `connecting` (60s) e `too-long`, e fallback Gemini com prompt histórico -- Atende `REQ-01`, `REQ-03`, `REQ-08`, `REQ-09`, `REQ-10`, `INV-5`.
- [x] `src/features/bible/BibleReaderPage.tsx`, `src/features/bible/ChapterView.tsx`, `src/features/liturgy/LiturgyPage.tsx` -- Atualizar barra flutuante para Opção A (2 linhas 50/50 com alvos ≥ 44px) e adicionar acionador `"Contexto histórico"` nos pares de botões de capítulo (topo/rodapé) e Liturgia -- Atende `REQ-01`.
- [x] `src/app/App.tsx` -- Manter estado independente por aba em memória, iniciar stream conforme `mode` sem mutar a outra aba, abortar stream ativo ao trocar aba/fechar/mudar passagem e restaurar a aba correta em `/auth/callback` -- Atende `REQ-01`, `REQ-07`, `REQ-09`, `INV-4`.
- [x] `src/domain/ai/__tests__/prompt-builder.test.ts`, `src/features/ai/__tests__/ExplanationDrawer.test.tsx`, `src/features/bible/__tests__/BibleExplainSelection.test.tsx`, `src/app/__tests__/AppAiIntegration.test.tsx` -- Cobrir prompt histórico, limite 12.000 chars, abas independentes, abort em troca de aba/fechamento, timeout 60s/401/429/fallback Gemini, retomada PKCE e acionadores Bíblia/Liturgia -- Garante cobertura de `REQ-01` a `REQ-10`.

**Acceptance Criteria:**
- REQ-01: WHEN the user triggers historical context from Bible verses (Opção A), Bible chapter, or liturgy reading, or switches tabs in the AI drawer, the system shall display the `"Contexto histórico"` tab without altering the `"Explicação"` tab state.
- REQ-07: WHEN streaming historical context and 60s elapses without a first token, or the user switches tabs, closes the drawer, or changes passage, the system shall abort the request via `AbortController` with no automatic retry.
- REQ-10: WHEN displaying historical context, the system shall apply the active theme and `--reading-font-size` without persisting any historical-context data.

## Implementation Notes

## Plan Change Log

## Review Triage Log

### Pass 1 (quick)
- Counts: high 0 / medium 1 / low 0 / false 0 / maybe-false 0
- `src/features/liturgy/LiturgyPage.tsx`, `src/app/App.tsx`: **medium** → **patch** — Verified: `LiturgyPage` lacks `onContextChange`, so changing liturgical reading or date on desktop (`>= 768px`, where `ExplanationDrawer` leaves the page interactive) does not call `abortActiveStream()` or reset the drawer (`REQ-07`, `EXPERIENCE.md`).

## Design Notes

- **Estado por aba em `App.tsx`:** Em vez de um único `explanationState`, manter um mapa `{ explanation: TabPanelState; 'historical-context': TabPanelState }` para a passagem ativa (`activePassage` / `activeSource`). Ao trocar de aba na gaveta: se houver stream ativo, chamar `abortActiveStream()`; se a aba destino ainda estiver `idle` para a passagem atual, disparar `startAiRequest(activeRequest, activeTab)` automaticamente (ou exibir estado preservado se já concluída/erro/desconectada).
- **Retomada PKCE:** `ExplanationRequest.mode` (`'explanation' | 'historical-context'`, padrão `'explanation'`) viaja dentro de `PendingPkceState.pendingRequest`, permitindo que `/auth/callback` reabra a gaveta exatamente na aba solicitada sem alterar a assinatura de `AiSessionStore`.

## Verification

**Commands:**
- `npm test -- src/domain/ai/__tests__/prompt-builder.test.ts src/features/ai/__tests__/ExplanationDrawer.test.tsx src/features/bible/__tests__/BibleExplainSelection.test.tsx src/app/__tests__/AppAiIntegration.test.tsx` -- expected: todos os testes unitários e de integração passam sem erros.
- `npm run typecheck` -- expected: zero erros TypeScript.
- `npm run lint` -- expected: zero erros ESLint.
- `npm run build` -- expected: build Vite + PWA conclui com código 0.

**Manual checks (if no CLI):**
- Validar em 1 passagem com forte contexto histórico e 1 com datação disputada/escassa que a resposta traz prosa contínua clara e declara incertezas/limitações sem inventar fatos (`REQ-04`, `REQ-05`, `REQ-06`).
