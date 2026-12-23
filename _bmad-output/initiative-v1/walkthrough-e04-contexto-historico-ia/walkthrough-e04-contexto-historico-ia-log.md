# Review log: walkthrough-e04-contexto-historico-ia

Target: commit `e50e941` (`feat(ai): consultar contexto historico em aba dedicada na janela de IA`) on branch `feat/e04-contexto-historico-ia`

## 001 — Orientation — Target and narrative initialized

Session: 4aa8c2ff-9c10-44b3-9944-6d8fdb559410 · Timestamp: 2026-12-23T14:46:08-03:00

- Action: Located target commit `e50e941`, read story #2 (`story-contexto-historico-explicacoes-ia.md`) and plan (`story-contexto-historico-explicacoes-ia-plan.md`), inspected production diffs, created `walkthrough-e04-contexto-historico-ia.md` with 7 blocks.
- Result: Block 1 (Intent) ready for human review; Blocks 2–7 pending.
- Evidence: `git show --stat e50e941`, `_bmad-output/backlog/story-contexto-historico-explicacoes-ia.md`, `_bmad-output/backlog/story-contexto-historico-explicacoes-ia-plan.md`.
- Open: Human walkthrough in progress starting at Block 1.
## 002 — Bloco 1 — Move: Draw

Session: 4aa8c2ff-9c10-44b3-9944-6d8fdb559410 · Timestamp: 2026-12-23T14:48:24-03:00

- Action: Generated Mermaid sequence diagram of the full historical-context flow (`[NOVO]`/`[ALTERADO]` markers, relationships labeled in words) and saved source.
- Result: Diagram presented to user in chat Mermaid renderer; Block 1 remains open until user confirms.
- Evidence: `_bmad-output/initiative-v1/walkthrough-e04-contexto-historico-ia/diagram-contexto-historico.mmd`.
## 003 — Bloco 1 — Accepted

Session: 4aa8c2ff-9c10-44b3-9944-6d8fdb559410 · Timestamp: 2026-12-23T14:50:08-03:00

- Action: User accepted Block 1 (Intent) and moved to Block 2 (Broad strokes).
- Result: Block 1 checked as accepted in narrative; Block 2 opened for review.
## 004 — Bloco 2 — Accepted

Session: 4aa8c2ff-9c10-44b3-9944-6d8fdb559410 · Timestamp: 2026-12-23T14:52:03-03:00

- Action: User accepted Block 2 (Broad strokes) and moved to Block 3 (Domain, prompt builder, AI service).
- Result: Block 2 checked as accepted in narrative; Block 3 opened for review.
## 005 — Bloco 3 — Finding: historical-context latency (>60s)

Session: 4aa8c2ff-9c10-44b3-9944-6d8fdb559410 · Timestamp: 2026-12-23T14:55:40-03:00

- Action: Investigated user report that historical-context calls exceed 60s on some attempts.
- Result: Finding (open) — Both modes share `openrouter/free` fallback list, `max_tokens: 4096`, `reasoning: { effort: 'low', exclude: true }`, and `FIRST_TOKEN_TIMEOUT_MS: 60000`; `HISTORICAL_CONTEXT_SYSTEM_PROMPT` asks for broad analysis with no target length, which can lengthen hidden reasoning/TTFT on free-tier models. Also noted `ai-service.ts` timeout error copy says "explicação" instead of mode-aware copy.
- Evidence: `src/app/config.ts:7-17`, `src/adapters/openrouter/openrouter-ai-provider.ts:112-128`, `src/domain/ai/prompt-builder.ts:18-27`, `src/features/ai/ai-service.ts:169-203`.
- Open: User to decide whether to patch prompt length / timeout / provider options now or record as deferred follow-up.
## 006 — Bloco 3 — Fix applied: OpenRouter fallback priority + prompt conciseness

Session: 4aa8c2ff-9c10-44b3-9944-6d8fdb559410 · Timestamp: 2026-12-23T14:57:11-03:00

- Action: Fixed bug in `openrouter-ai-provider.ts` where sending both `model: 'openrouter/free'` and `models: [...]` caused OpenRouter to try random `'openrouter/free'` first instead of the prioritized low-latency models (`gemma-4-26b-a4b-it:free`, `nemotron-3.5-lightning:free`); added conciseness target (`2 a 4 parágrafos curtos`) to `HISTORICAL_CONTEXT_SYSTEM_PROMPT`; updated unit tests.
- Result: Finding (fixed) — Vitest passed (18/18 tests across 4 suites); typecheck and lint running. Block 3 marked as modified during review, awaiting user confirmation.
- Evidence: `src/adapters/openrouter/openrouter-ai-provider.ts:112-129`, `src/domain/ai/prompt-builder.ts:18-28`, `src/adapters/openrouter/__tests__/openrouter-ai-provider.test.ts`, `src/domain/ai/__tests__/prompt-builder.test.ts`.
## 007 — Bloco 3 — Move: Drive

Session: 4aa8c2ff-9c10-44b3-9944-6d8fdb559410 · Timestamp: 2026-12-23T15:03:00-03:00

- Action: Started Vite dev server (`npm run dev` daemon) and gave step-by-step instructions to verify historical-context latency and prose output on Block 3.
- Result: Server running for user verification; awaiting user feedback on latency and Block 3 acceptance.
## 008 — Bloco 3 — Root-cause fix after live timeout on Matthew 8

Session: 4aa8c2ff-9c10-44b3-9944-6d8fdb559410 · Timestamp: 2026-12-23T15:05:47-03:00

- Action: User hit 60s timeout testing full chapter "Mateus 8" in Drive. Inspected live OpenRouter `/api/v1/models` + `openapi.json`: neither `gemma-4-26b-a4b-it:free` nor `nemotron-3.5-lightning:free` supports `reasoning_effort`, and OpenRouter infers `reasoning.enabled = true` whenever `effort` is set, running full unconstrained thinking (>60s on a 34-verse chapter) while `exclude: true` withheld all SSE tokens. Switched to `reasoning: { enabled: false }`, explicit `model: DEFAULT_OPENROUTER_FALLBACK_MODELS[0]` + `models: slice(1)` (adding `gemma-4-31b-it:free`), and mode-aware timeout/error copy in `ai-service.ts`.
- Result: Finding (fixed) — awaiting re-test on Matthew 8 in browser.
- Evidence: `src/adapters/openrouter/openrouter-ai-provider.ts:112-133`, `src/app/config.ts:8-13`, `src/features/ai/ai-service.ts:105-218`.
## 009 — Bloco 3 — Verified faster & accepted

Session: 4aa8c2ff-9c10-44b3-9944-6d8fdb559410 · Timestamp: 2026-12-23T15:12:58-03:00

- Action: User confirmed in Drive that historical-context response is now faster and accepted Block 3.
- Result: Block 3 checked as accepted (modified during review); Block 4 opened for review. Working tree has uncommitted latency/error-copy edits in `src/`.
## 010 — Bloco 3 — Commit applied

Session: 4aa8c2ff-9c10-44b3-9944-6d8fdb559410 · Timestamp: 2026-12-23T15:14:03-03:00

- Action: Committed the 6 latency/prompt fix files on branch `feat/e04-contexto-historico-ia`.
- Result: Commit `ac8d649` created cleanly (`fix(ai): disable reasoning and prioritize fast OpenRouter free models`). Still on Block 4 (`ExplanationDrawer`).
## 011 — Bloco 4 — Accepted

Session: 4aa8c2ff-9c10-44b3-9944-6d8fdb559410 · Timestamp: 2026-12-23T15:14:42-03:00

- Action: User accepted Block 4 (ExplanationDrawer tabs) and moved to Block 5 (Bible and Liturgy triggers).
- Result: Block 4 checked as accepted in narrative; Block 5 opened for review.
## 012 — Bloco 5 — Accepted

Session: 4aa8c2ff-9c10-44b3-9944-6d8fdb559410 · Timestamp: 2026-12-23T15:15:04-03:00

- Action: User accepted Block 5 (Bible and Liturgy triggers) and moved to Block 6 (App.tsx orchestration).
- Result: Block 5 checked as accepted in narrative; Block 6 opened for review.
## 013 — Bloco 6 — Move: Formal review (halted)

Session: 4aa8c2ff-9c10-44b3-9944-6d8fdb559410 · Timestamp: 2026-12-23T15:15:51-03:00

- Action: Attempted to render `bmad-code-review` (`workflow.review=quick`) for Block 6 (`src/app/App.tsx`).
- Result: HALT — `[WinError 5] Acesso negado` renaming `.staging-*` snapshot directory under `_bmad/render/bmad-code-review/f0fd41988d32/`.
- Open: User can retry `bmad-code-review`, ask for a direct inline review of `src/app/App.tsx`, or accept Block 6 and continue.
## 014 — Bloco 6 — Accepted

Session: 4aa8c2ff-9c10-44b3-9944-6d8fdb559410 · Timestamp: 2026-12-23T15:16:44-03:00

- Action: User accepted Block 6 (App.tsx orchestration) and moved to Block 7 (Periphery).
- Result: Block 6 checked as accepted in narrative; Block 7 opened for review.
## 015 — Bloco 7 — Accepted & walkthrough complete

Session: 4aa8c2ff-9c10-44b3-9944-6d8fdb559410 · Timestamp: 2026-12-23T15:17:04-03:00

- Action: User accepted Block 7 (Periphery). All 7/7 blocks accepted.
- Result: Review narrative complete; offered Wrap-up follow-through options to user (commit walkthrough artifacts, push branch, open/merge PR for issue #9).