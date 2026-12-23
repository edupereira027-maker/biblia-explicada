---
title: 'E04: Explicar com IA (Bíblia e Liturgia)'
type: feature
ticket: 'epic-explicar-com-ia'
created: '2026-12-23'
status: built
baseline_revision: 'ffcfa72579db8d8f4f1716a3255ac4e465f75aa8'
route: full
route_source: auto
risk: high
review: quick
review_source: pinned
lenses_ran: [quick]
review_loop_iteration: 0
context:
  - _bmad-output/initiative-v1/ux-system-biblia-explicada-v1/DESIGN.md
  - _bmad-output/initiative-v1/tickets/epic-explicar-com-ia/ux-epic-explicar-com-ia/EXPERIENCE.md
  - _bmad-output/initiative-v1/tickets/epic-explicar-com-ia/ux-epic-explicar-com-ia/mockups/e04-explicar-com-ia.html
  - _bmad-output/initiative-v1/tickets/epic-explicar-com-ia/arch-epic-explicar-com-ia/arch-epic-explicar-com-ia.md
  - _bmad-output/initiative-v1/tickets/epic-explicar-com-ia/arch-epic-explicar-com-ia/contract.yaml
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Traces:** E04-REQ-01, E04-REQ-02, E04-REQ-03, E04-REQ-04, E04-REQ-05, E04-REQ-06, E04-REQ-07, E04-REQ-08, E04-REQ-09, E04-REQ-10, E04-REQ-11, E04-REQ-12, INV-2, INV-3, INV-4, INV-5, INV-6, OKR-2, OKR-3, OKR-4

**Problem:** O leitor da Bíblia e a tela de Liturgia Diária ainda não permitem explicar passagens com IA em linguagem simples e aplicação prática para o dia a dia. Sem esse fluxo, o usuário não fecha a jornada principal da v1 nem tem alternativa sem login quando não possui conta OpenRouter ou atinge limites gratuitos.

**Approach:** Entregar o épico E04 em duas fatias sequenciais na mesma execução: (1) domínio de IA, adaptadores OpenRouter OAuth PKCE (`S256`) + streaming SSE `:free` + fallback Gemini Web, `ExplanationDrawer` global em `AppShell`, seção de conta IA no sheet `Aa` e conexão com `LiturgyPage`; (2) seleção múltipla de versículos com barra contextual flutuante, botões discretos "Explicar capítulo" (topo/rodapé), aviso de limite > 12.000 caracteres e cancelamento ao trocar capítulo/tradução em `BibleReaderPage` e `ChapterView`.

## Boundaries & Constraints

**Always:**
- `INV-2` (Zero chave de IA do projeto): nunca embutir ou exigir API key centralizada de IA.
- `INV-3` (Zero segredos no repositório): zero tokens, chaves ou credenciais em código, `.env.example`, logs ou bundle `dist/`.
- `INV-4` (Dados apenas no aparelho): `UserAiSession` somente em `StoragePort` (`biblia_explicada:v1:ai-session`); `PendingPkceState` somente em `sessionStorage` (`biblia_explicada:v1:pkce-pending`, TTL 10 min); zero histórico de explicações persistido.
- `INV-5` (Saída sem login na IA): quando sem sessão ou em erro (`401`, `429`, `NETWORK`, `UNAVAILABLE`, timeout 15s, falha OAuth), exibir **"Copiar prompt e abrir no Gemini ↗"** sem retry automático.
- `INV-6` (Fidelidade ao trecho selecionado): `buildExplanationPrompt` embute o texto literal exato de todos os versículos de `Passage`, tanto para OpenRouter quanto para Gemini Web Fallback.
- Herdar tema ativo e `--reading-font-size` exclusivamente no corpo do texto da explicação, mantendo controles em tamanho fixo de UI (`AD-20`).
- Manter overlay único em `AppShell` (`ShellOverlay`), nunca empilhar sheets/modais.

**Never:**
- Não alterar o motor de liturgia, carrossel `scroll-snap` de `E03`, controles de fonte/tema de `E02`, destaque temporário de salto (`jumpedVerse`), seletores de referência/tradução de `E01` nem o bypass `NetworkOnly` do Service Worker.
- Não truncar silenciosamente passagens > 12.000 caracteres.
- Não adicionar múltiplos provedores OAuth além do OpenRouter PKCE + fallback Gemini na v1.
- Não registrar token ou texto de prompt em `console`.
- Não implementar contexto histórico do trecho (adiado para v1.1).

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| E04-REQ-03 | Explicar leitura da liturgia | Toque em "Explicar esta leitura" (1ª leitura, salmo com refrão, 2ª leitura, evangelho) | Abre `ExplanationDrawer` com badge da leitura e contexto litúrgico (incluindo refrão do salmo) | Sem sessão → estado `disconnected` com Gemini primário |
| E04-REQ-04 | Limite de 12.000 caracteres | Passagem normal vs. > 12.000 chars (ex.: Salmo 119) | Normal envia texto literal exato (`INV-6`); > 12.000 chars bloqueia envio sem truncar e mostra aviso + "Voltar e selecionar versículos" | Nenhuma chamada de rede |
| E04-REQ-05 / E04-REQ-06 | OAuth PKCE `/auth/callback` (sucesso e erro) | Retorno com `?code=` válido vs. código inválido/expirado | Sucesso salva `UserAiSession` em `localStorage`, limpa `?code=` via `replaceState`, restaura rota (`/` ou `/liturgia`) e retoma gaveta; erro restaura rota e abre fallback Gemini | Remove `pkce-pending` sempre |
| E04-REQ-07 / E04-REQ-08 | Streaming SSE estruturado vs. fora do padrão | Chunks com `## Em linguagem simples` e `## Como aplicar hoje` vs. texto livre | Renderiza seções em streaming e registra `ai:first-token`/`ai:complete`; sem cabeçalhos renderiza seção `raw` sem erro | Nunca lança exceção de parse |
| E04-REQ-09 | Timeout 15s e cancelamento | Sem 1º token em 15s; ou fechar gaveta / trocar aba / trocar capítulo ou tradução | `AbortController.abort()` cancela fetch imediatamente; timeout exibe aviso em `pt-BR` + fallback Gemini | Zero retry automático |
| E04-REQ-10 / E04-REQ-11 | Sem sessão, `401`, `429`, rede offline, clipboard bloqueado | Falha de provedor ou `clipboard.writeText` rejeitado | `401` limpa `ai-session` local; todos exibem Gemini primário sem auto-retry; clipboard bloqueado mostra `<textarea readonly>` copiável + "Abrir Gemini ↗" | Zero retry automático |
| E04-REQ-01 | Seleção múltipla na Bíblia | Toque em 1 ou mais versículos (contíguos ou não) e limpar `×` | Destaque `{colors.accent-soft}` + borda esquerda `{colors.accent}`; barra flutuante exibe contagem e referência compacta; `×` limpa tudo | Trocar capítulo/tradução limpa seleção |
| E04-REQ-02 | Explicar capítulo inteiro | Toque em "Explicar capítulo" (topo ou rodapé) | Abre gaveta global com `Passage` completo do capítulo carregado | Se > 12.000 chars → estado `too-long` |
| E04-REQ-12 | Tema, fonte e sem histórico | Alternar Noturno/Claro/Sépia, fonte até `26px`, recarregar página | Corpo herda tema e `--reading-font-size`, controles fixos, bottom sheet `85dvh` mobile / painel lateral `420px` desktop, zero histórico após reload | N/A |

</frozen-after-approval>

## Code Map

- `src/domain/shared/storage-port.ts` -- adicionar constante `AI_SESSION_KEY = 'ai-session'`.
- `src/domain/ai/` (novo) -- `types.ts`, `ports.ts`, `prompt-builder.ts`, `explanation-parser.ts`, `index.ts` conforme `contract.yaml`.
- `src/app/config.ts` (novo) -- leitura de `import.meta.env.VITE_OPENROUTER_MODEL` com fallback `'openrouter/free'`, URLs/constantes (`MAX_PASSAGE_CHARS = 12000`, timeouts `15000`/`20000`, `PKCE_TTL_MS = 600000`).
- `src/adapters/openrouter/openrouter-auth-adapter.ts` (novo) -- PKCE `S256` via Web Crypto API, `sessionStorage` (`biblia_explicada:v1:pkce-pending`), redirect `/auth` e troca `POST /api/v1/auth/keys`.
- `src/adapters/openrouter/openrouter-ai-provider.ts` (novo) -- `POST /api/v1/chat/completions` com `stream: true`, `max_tokens: 1000`, parser SSE, mapeamento para `AppError` (`401` → `AUTH_EXPIRED`, `429` → `RATE_LIMITED`, rede → `NETWORK`).
- `src/adapters/openrouter/local-ai-session-store.ts` (novo) -- implementa `AiSessionStore` sobre `StoragePort` com validação de schema `version: 1` e limpeza segura se corrompido.
- `src/adapters/gemini/gemini-fallback-adapter.ts` (novo) -- `copyAndOpen` usando `navigator.clipboard.writeText` com retorno `{ copied, url }` para fallback manual.
- `src/features/ai/ai-service.ts` (novo) -- orquestração de streaming com `AbortController`, timeout de 15s (1º token) e 20s (idle entre chunks), telemetria local `ai:first-token`/`ai:complete` (`performance.mark`/`measure`).
- `src/features/ai/AiSessionContext.tsx` (novo) -- contexto React para sessão OpenRouter local, conexão/desconexão e estado pendente.
- `src/features/ai/ExplanationDrawer.tsx` (novo) -- gaveta global única (bottom sheet mobile `85dvh` / painel lateral desktop `420px`) cobrindo estados `too-long`, `disconnected`, `connecting`, `streaming`, `complete`, `raw`, `error` (`401`/`429`/`NETWORK`/timeout) e `manual-copy`.
- `src/shared/ui/AppShell.tsx` -- ampliar `ShellOverlay` com `'ai-explanation'`.
- `src/features/preferences/PreferencesSheet.tsx` -- adicionar seção discreta "Conta gratuita de IA" com status e ação de 1 toque.
- `src/features/liturgy/LiturgyPage.tsx` -- já expõe `onExplainReading`; sem alteração estrutural necessária.
- `src/features/bible/ChapterView.tsx` -- adicionar toggle de seleção múltipla nos versículos (distinto de `jumpedVerse`) e botões "Explicar capítulo" no topo e rodapé.
- `src/features/bible/BibleReaderPage.tsx` -- gerenciar `selectedVerses`, barra flutuante **"Explicar N versículos"** com limpar (`×`), prop `onExplainPassage`, limpeza na troca de capítulo/tradução e cancelamento via callback `onContextChange`.
- `src/app/App.tsx` -- bootstrap `/auth/callback`, `AiSessionProvider`, estado global da explicação, `ExplanationDrawer` única, conexão de `LiturgyPage` e `BibleReaderPage`, cancelamento ao trocar aba/capítulo/tradução.
- `.env.example` -- documentar opcional `VITE_OPENROUTER_MODEL` sem segredos.

## Tasks & Acceptance

**Execution (Story 1 — Motor de IA, OpenRouter PKCE, Fallback Gemini, Gaveta e Liturgia):**
- [x] `src/domain/shared/storage-port.ts` -- exportar `AI_SESSION_KEY = 'ai-session'` -- chave namespaced para `UserAiSession` (`INV-4`).
- [x] `src/app/config.ts` e `.env.example` -- centralizar config pública de IA (`VITE_OPENROUTER_MODEL` padrão `'openrouter/free'`, endpoints, limites e timeouts) -- evita hardcode e mantém zero segredos (`INV-2`, `INV-3`).
- [x] `src/domain/ai/{types,ports,prompt-builder,explanation-parser,index}.ts` -- criar tipos, portas, builder literal com limite de 12.000 chars e parser defensivo `simple`/`application`/`raw` -- contrato canônico de `contract.yaml` (`INV-6`, `AD-17`, `AD-18`).
- [x] `src/adapters/openrouter/{local-ai-session-store,openrouter-auth-adapter,openrouter-ai-provider}.ts` e `src/adapters/gemini/gemini-fallback-adapter.ts` -- implementar sessão local, PKCE `S256`, streaming SSE com mapeamento de erros e fallback Gemini -- integrações client-side sem backend (`AD-16`, `AD-18`, `AD-19`).
- [x] `src/features/ai/{ai-service,AiSessionContext,ExplanationDrawer}.tsx` -- implementar orquestração com timers 15s/20s, telemetria local, contexto de sessão e gaveta responsiva com todos os estados de `EXPERIENCE.md` -- núcleo visual e operacional reutilizável (`AD-20`).
- [x] `src/shared/ui/AppShell.tsx` e `src/features/preferences/PreferencesSheet.tsx` -- adicionar `'ai-explanation'` ao `ShellOverlay` e seção "Conta gratuita de IA" no sheet `Aa` -- overlay único e gestão de conta em 1 toque.
- [x] `src/app/App.tsx` -- tratar `/auth/callback` no bootstrap, conectar `onExplainReading` da Liturgia, montar `ExplanationDrawer` e cancelar streaming ao trocar aba/fechar.

**Execution (Story 2 — Seleção múltipla e capítulo inteiro na Bíblia):**
- [x] `src/features/bible/ChapterView.tsx` -- suportar `selectedVerses`, `onToggleVerse`, `onExplainChapter` com destaque azul suave distinto de `jumpedVerse` e botões "Explicar capítulo" no topo e rodapé.
- [x] `src/features/bible/BibleReaderPage.tsx` e `src/app/App.tsx` -- adicionar barra flutuante **"Explicar N versículos"** com referência compacta e botão limpar (`×`), reutilizar `slicePassage`, conectar `onExplainPassage` à `ExplanationDrawer` global e limpar seleção/abortar streaming ao trocar capítulo ou tradução.

**Tests & Verification:**
- [x] Testes unitários e de integração (`Vitest` + `Testing Library`): `prompt-builder`, `explanation-parser`, `local-ai-session-store`, `openrouter-auth-adapter`, `openrouter-ai-provider`, `gemini-fallback-adapter`, `ai-service`, `ExplanationDrawer`, `PreferencesSheet` (seção IA), `BibleReaderPage` (seleção múltipla, barra flutuante, capítulo inteiro, reset/cancelamento) e `App` (`/auth/callback` sucesso/erro e retomada na Liturgia).
- [x] Verificação completa: `npm run typecheck`, `npm run lint`, `npm test`, `npm run build` e inspeção de `dist/` para ausência de chaves/segredos (`INV-2`, `INV-3`).

**Acceptance Criteria:**
- E04-REQ-01 / E04-REQ-02: WHEN o usuário toca em versículos na Bíblia, the reader highlights them e exibe a barra flutuante; WHEN toca em "Explicar capítulo" (topo/rodapé), abre a gaveta global com o capítulo inteiro.
- E04-REQ-03: WHEN o usuário toca em "Explicar esta leitura" na Liturgia, abre a gaveta global com a leitura ativa e contexto litúrgico.
- E04-REQ-04: WHEN uma passagem tem > 12.000 caracteres, a gaveta bloqueia o envio sem truncar e orienta selecionar versículos.
- E04-REQ-05 / E04-REQ-06: WHEN OpenRouter redireciona para `/auth/callback`, o app remove `?code=`, restaura a rota, retoma a explicação pendente e permite desconectar em `Aa`.
- E04-REQ-07 / E04-REQ-08: WHEN conectado, o streaming exibe "Em linguagem simples" e "Como aplicar hoje" (ou `raw` sem erro se fora do padrão) e registra `ai:first-token`/`ai:complete`.
- E04-REQ-09 / E04-REQ-10 / E04-REQ-11: WHEN sem sessão, `401`, `429`, erro de rede ou timeout de 15s, não faz retry automático e exibe **"Copiar prompt e abrir no Gemini ↗"** (com fallback manual se clipboard falhar).
- E04-REQ-12: WHEN o usuário altera tema ou fonte até `26px`, apenas o corpo da explicação herda `--reading-font-size`, sem persistir histórico após reload.

## Implementation Notes

## Plan Change Log

## Review Triage Log

### Pass 1 (Quick lens)
Verdicts: 2 high, 2 medium, 2 low, 0 false, 0 maybe-false.

| Finding | Verdict | Route | Evidence |
|---|---|---|---|
| `src/app/App.tsx:399` — `onContextChange={abortActiveStream}` leaves `ExplanationDrawer` stuck in `connecting`/`streaming` on chapter/translation change (`E04-REQ-09`) | high | patch | `abortActiveStream` aborts the controller without resetting `activeOverlay`/`activeRequest`/`drawerState`, and `.catch` returns early on abort. |
| `src/features/liturgy/LiturgyPage.tsx:486-498` & `src/app/App.tsx:402-407` — floating `"Explicar esta leitura"` stays visible when `ExplanationDrawer` is open | medium | patch | `LiturgyPage` lacks `activeOverlay` check unlike `BibleReaderPage`, violating `EXPERIENCE.md` overlay contract. |
| `src/domain/ai/explanation-parser.ts:52-63` — preamble text before first heading is silently dropped (`E04-REQ-08`) | medium | patch | Non-heading lines while `current === null` are ignored once any recognized heading matches. |
| `src/features/ai/ai-service.ts:147-155` — empty stream resolves as `complete` instead of Gemini fallback (`INV-5`, `E04-REQ-07`) | high | patch | When `accumulated.trim().length === 0`, `onComplete` fires with empty sections instead of throwing `AppError('UNAVAILABLE')`. |
| `src/features/bible/ChapterView.tsx:114-119` — selecting `jumpedVerse` drops `ring-1` highlight | low | patch | `isSelected` ternary branch overrides `isJumped` ring class. |
| `src/adapters/openrouter/openrouter-auth-adapter.ts:44-55` — `isValidPendingPkceState` skips validating `pendingRequest` | low | patch | Malformed `pendingRequest` in `sessionStorage` could pass through and throw synchronously in `preparePrompt`. |

## Verification

**Commands:**
- `npm run typecheck` -- expected: exit 0 sem erros TypeScript
- `npm run lint` -- expected: exit 0 sem erros ESLint
- `npm test` -- expected: todos os testes unitários e de integração verdes
- `npm run build` -- expected: build de produção `dist/` gerado sem erros
