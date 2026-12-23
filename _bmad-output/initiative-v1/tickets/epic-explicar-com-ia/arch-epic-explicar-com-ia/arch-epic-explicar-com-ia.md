---
title: "Epic Technical Design — E04: Explicar com IA (Bíblia e Liturgia)"
template: arch-epic
version: 1.1.0
status: final
created: "2026-12-23"
updated: "2026-12-23"
sources:
  - _bmad-output/initiative-v1/tickets/epic-explicar-com-ia/epic-explicar-com-ia.md
  - _bmad-output/initiative-v1/arch-spine-biblia-explicada-v1/arch-spine-biblia-explicada-v1.md
  - _bmad-output/initiative-v1/prd-biblia-explicada-v1/prd-biblia-explicada-v1.md
  - _bmad-output/initiative-v1/ux-system-biblia-explicada-v1/EXPERIENCE.md
  - src/app/App.tsx
  - src/app/pwa-config.ts
  - src/domain/bible/types.ts
  - src/domain/bible/helpers.ts
  - src/domain/liturgy/types.ts
  - src/domain/shared/app-error.ts
  - src/domain/shared/storage-port.ts
  - src/features/bible/BibleReaderPage.tsx
  - src/features/bible/ChapterView.tsx
  - src/features/liturgy/LiturgyPage.tsx
  - src/features/preferences/PreferencesSheet.tsx
  - src/shared/ui/AppShell.tsx
  - vercel.json
---

# Epic Technical Design — E04: Explicar com IA (Bíblia e Liturgia)

## Table of Contents

- [Context and inherited spine](#context-and-inherited-spine) — escopo de `E04` (`CAP-4`), OKRs, invariantes e decisões herdadas do Spine
- [Codebase grounding](#codebase-grounding) — módulos vivos inspecionados em `src/` e pontos exatos de extensão
- [Story seam contracts](#story-seam-contracts) — tipos, portas, contratos de UI e ponteiro para `contract.yaml`
- [Data schema and migrations](#data-schema-and-migrations) — `UserAiSession` em `localStorage`, estado temporário PKCE em `sessionStorage` e retenção
- [Component and state flows](#component-and-state-flows) — sequência OAuth PKCE com retomada e máquina de estados da gaveta de explicação
- [AI and probabilistic boundaries](#ai-and-probabilistic-boundaries) — fronteira determinística vs. LLM, orçamento de contexto, streaming SSE, fallback Gemini e portões de avaliação
- [Invariants and decisions](#invariants-and-decisions) — decisões locais vinculantes (`AD-16` a `AD-20`)
- [Spine impact and deferred](#spine-impact-and-deferred) — registro no `Contract index` do Spine e itens adiados para stories/v1.1
- [Open questions](#open-questions) — confirmação de perguntas abertas resolvidas e ausência de bloqueadores

## Context and inherited spine

- **Épico:** [E04: Explicar com IA (Bíblia e Liturgia)](../epic-explicar-com-ia.md) (`CAP-4`), fechando a [Iniciativa v1](../../../initiative-v1.md) sob o [PRD v1](../../../prd-biblia-explicada-v1/prd-biblia-explicada-v1.md), a [Architecture Spine v1](../../../arch-spine-biblia-explicada-v1/arch-spine-biblia-explicada-v1.md) e o contrato de UX [EXPERIENCE.md](../../../ux-system-biblia-explicada-v1/EXPERIENCE.md).
- **OKRs-alvo:**
  - Qualidade das explicações bíblicas (`OKR-2`): Aceitável — 100% das explicações testadas correspondem ao trecho selecionado (1 versículo, bloco ou capítulo) e trazem *"Em linguagem simples"* e *"Como aplicar hoje"*; Bom — ≥ 90% úteis sem refazer o pedido.
  - Explicações da liturgia diária (`OKR-3`): Aceitável — 100% das leituras do dia (1ª leitura, salmo, 2ª leitura quando houver, evangelho) geram explicação com 1 toque; Bom — contextualiza cada leitura no formato padrão, inclusive domingos e deuterocanônicos.
  - Tempo de resposta (`OKR-4`): Aceitável — explicação responde ou inicia exibição em ≤ 15s; Bom — ≤ 8s com aviso claro de carregamento; Excelente — texto aparecendo em ≤ 3s via streaming SSE.
- **Invariantes herdados:**
  - Zero chave de IA do projeto (`INV-2`)
  - Zero segredos no repositório (`INV-3`)
  - Dados apenas no aparelho (`INV-4`)
  - Saída sem login na IA (`INV-5`)
  - Fidelidade ao trecho selecionado (`INV-6`)
- **Decisões herdadas do Spine (somente leitura):**
  - App 100% client-side estático (`AD-1`)
  - Contrato canônico USFM para `Translation` e `Passage` (`AD-2`)
  - Tokens globais de leitura em `:root` (`AD-4`)
  - Service Worker Workbox com bypass `NetworkOnly` para OAuth e `openrouter.ai` (`AD-5`)
  - Persistência local namespaced `biblia_explicada:v1:` com fallback em memória (`AD-6`)
  - Hospedagem estática na Vercel em `/` com rewrite `/auth/callback` (`AD-7`)

## Codebase grounding

Módulos reais inspecionados no repositório que `E04` consome ou estende:

| Módulo vivo | O que já existe | Extensão em `E04` |
|---|---|---|
| `src/domain/bible/types.ts` e `src/domain/bible/helpers.ts` | `Passage` modela `scope: { kind: 'chapter' } \| { kind: 'verses'; numbers }`; `slicePassage(chapter, verseNumbers)` gera recorte ordenado e `referenceLabel` compacto (ex.: `João 15:4–5`). | Consumido diretamente por `BibleReaderPage` e `buildExplanationPrompt` para garantir fidelidade literal (`INV-6`). |
| `src/domain/liturgy/types.ts` e `src/features/liturgy/LiturgyPage.tsx` | `LiturgyPage` já renderiza o botão flutuante **"Explicar esta leitura"** e expõe `onExplainReading?: (reading: LiturgicalReading, day: LiturgicalDay) => void`. | `App.tsx` conecta `onExplainReading` ao controlador global de explicação sem alterar o motor de liturgia. |
| `src/features/bible/BibleReaderPage.tsx` e `src/features/bible/ChapterView.tsx` | Renderizam capítulos e versículos (`data-verse-number`), sem seleção de versículos nem gatilho de explicação. | Adicionar seleção múltipla de versículos por toque simples, barra contextual flutuante **"Explicar N versículos"** (com limpar `×`) e botão discreto **"Explicar capítulo"**, limpando seleção ao trocar capítulo/tradução. |
| `src/shared/ui/AppShell.tsx` e `src/app/App.tsx` | `ShellOverlay` aceita `'none' \| 'reference' \| 'translation' \| 'preferences'`; `App.tsx` compõe serviços e controla rota inicial (`/` vs. `/liturgia`). | Ampliar `ShellOverlay` com `'ai-explanation'`, reconhecer `/auth/callback` no bootstrap de `App.tsx`, injetar `AiSessionProvider` e montar `ExplanationDrawer` em camada única. |
| `src/features/preferences/PreferencesSheet.tsx` | Controla `fontSizePx` e `theme` via `PreferencesContext`. | Adicionar seção discreta **"Conta gratuita de IA"** exibindo status (`Conectado à sua conta gratuita` / `Nenhuma conta conectada`) e ação de conectar ou desconectar em 1 toque. |
| `src/domain/shared/storage-port.ts` e `src/domain/shared/app-error.ts` | `StoragePort` (`biblia_explicada:v1:`) e `AppError` (`NETWORK`, `NOT_FOUND`, `RATE_LIMITED`, `AUTH_EXPIRED`, `PARSE_ERROR`, `UNAVAILABLE`). | Exportar constante `AI_SESSION_KEY = 'ai-session'` em `storage-port.ts`; mapear falhas HTTP/SSE do OpenRouter para `AppError` existente. |
| `src/app/pwa-config.ts` e `vercel.json` | Bypass `NetworkOnly` para `openrouter.ai` e `[?&]code=`, `navigateFallbackDenylist: [/^\/auth\/callback/]` e rewrite `/auth/callback -> /index.html`. | Já compatível com `E04`; nenhuma alteração estrutural necessária. |

## Story seam contracts

O contrato legível por máquina desta capacidade está publicado em [contract.yaml](contract.yaml) e registrado na linha `E04` do [Contract index do Architecture Spine](../../../arch-spine-biblia-explicada-v1/arch-spine-biblia-explicada-v1.md#contract-index).

### Tipos de domínio (`src/domain/ai/types.ts`)

- **`ExplanationSource`:**
  - `{ kind: 'bible' }`
  - `{ kind: 'liturgy'; date: string; dayTitle: string; readingSlot: LiturgicalReadingSlot; readingLabel: string; psalmResponse?: string }`
- **`ExplanationRequest`:** `{ passage: Passage; source: ExplanationSource }`
- **`ExplanationSectionKind`:** `'simple' | 'application' | 'raw'` (extensível para futuros tipos como `'historical-context'` na v1.1 sem quebrar consumidores).
- **`ExplanationSection`:** `{ kind: ExplanationSectionKind; heading: string; content: string }`
- **`Explanation`:** `{ referenceLabel: string; sections: readonly ExplanationSection[]; rawText: string; model: string; generatedAt: string }`
- **`UserAiSession`:** `{ version: 1; provider: 'openrouter'; accessToken: string; connectedAt: string }`
- **`AiStreamEvent`:** `{ type: 'delta'; text: string } | { type: 'done'; model: string }`

### Portas de domínio (`src/domain/ai/ports.ts`)

- **`AiProvider`:**
  - `streamExplanation(input: { prompt: PreparedPrompt; session: UserAiSession; model: string; signal: AbortSignal }): AsyncIterable<AiStreamEvent>`
- **`AiAuthAdapter`:**
  - `startLogin(context: PendingAuthContext): Promise<void>` — gera PKCE `S256`, persiste estado temporário em `sessionStorage` e redireciona para `https://openrouter.ai/auth`.
  - `completeCallback(callbackUrl: URL, signal?: AbortSignal): Promise<{ session: UserAiSession; returnPath: '/' | '/liturgia'; pendingRequest?: ExplanationRequest }>` — valida `code`, troca via `POST https://openrouter.ai/api/v1/auth/keys` e limpa o estado temporário.
- **`AiSessionStore`:**
  - `load(): UserAiSession | null`
  - `save(session: UserAiSession): void`
  - `clear(): void`
- **`GeminiFallbackAdapter`:**
  - `copyAndOpen(promptText: string): Promise<{ copied: boolean; url: string }>` — copia via `navigator.clipboard.writeText` (sinalizando `copied: false` se bloqueado para fallback manual na UI) e abre `https://gemini.google.com/app` em nova aba (`noopener,noreferrer`).

### Funções puras de domínio (`src/domain/ai/`)

- `buildExplanationPrompt(request: ExplanationRequest): PreparedPrompt` — valida o teto de 12.000 caracteres do texto literal da `Passage` (`INV-6`), retorna `{ systemPrompt, userPrompt, combinedPromptForGemini, characterCount }`.
- `parseExplanation(rawText: string, meta: { referenceLabel: string; model: string }): Explanation` — extrai seções por cabeçalhos `## Em linguagem simples` e `## Como aplicar hoje` (tolerante a variações de capitalização/negrito); se ausentes, retorna uma seção `kind: 'raw'` preservando `rawText`.

### Costuras de UI entre épicos

- **`BibleReaderPageProps`** adiciona `onExplainPassage?: (passage: Passage) => void`.
- **`LiturgyPageProps`** já expõe `onExplainReading?: (reading: LiturgicalReading, day: LiturgicalDay) => void`.
- **`ShellOverlay`** em `AppShell.tsx` passa a `'none' | 'reference' | 'translation' | 'preferences' | 'ai-explanation'`.

## Data schema and migrations

Nenhum banco de dados ou armazenamento em servidor é criado (`AD-1`, `INV-4`). Toda persistência ocorre exclusivamente no aparelho:

| Armazenamento | Chave | Schema | Retenção e isolamento |
|---|---|---|---|
| `StoragePort` (`localStorage` com fallback em memória) | `biblia_explicada:v1:ai-session` | `UserAiSession` (`version: 1`, `provider: 'openrouter'`, `accessToken`, `connectedAt`) | Persistente no aparelho até o usuário clicar em **"Desconectar conta"** ou a sessão retornar `AUTH_EXPIRED` (`401`). Nunca registrada em `console`. |
| `sessionStorage` (volátil da aba) | `biblia_explicada:v1:pkce-pending` | `PendingPkceState` (`version: 1`, `codeVerifier`, `createdAt`, `returnPath: '/' \| '/liturgia'`, `pendingRequest?: ExplanationRequest`) | Expiração lógica de 10 minutos; removida imediatamente após `completeCallback` ou erro de troca. Nunca gravada em `localStorage`. |
| Memória React (estado da tela) | Estado de `ExplanationDrawer` | `Explanation` atual + buffer de streaming | Descartada ao fechar o app ou solicitar outra passagem; **zero histórico persistido** (non-goal do ticket `E04`). |

- **Migração e rollback:** se o JSON salvo em `ai-session` estiver corrompido ou com `version !== 1`, `AiSessionStore.load()` remove a chave com segurança e retorna `null` (tratado como desconectado sem travar a interface). Rollback de versão não deixa dados incompatíveis porque `preferences` e `last-reading` permanecem em chaves isoladas (`AD-6`).

## Component and state flows

### Fluxo OAuth PKCE (`/auth/callback`) com retomada automática

```mermaid
sequenceDiagram
    actor User as Usuário
    participant Drawer as ExplanationDrawer
    participant Auth as OpenRouterAuthAdapter
    participant Tab as sessionStorage / StoragePort
    participant OR as OpenRouter (Auth + Keys API)

    User->>Drawer: Toca "Conectar conta gratuita"
    Drawer->>Auth: startLogin(returnPath, pendingRequest)
    Auth->>Tab: Grava codeVerifier + returnPath + pendingRequest em sessionStorage
    Auth->>OR: Redirect GET /auth?callback_url=.../auth/callback&code_challenge=...&code_challenge_method=S256
    OR-->>User: Tela de autorização OpenRouter
    OR->>Drawer: Redirect para /auth/callback?code=...
    Drawer->>Auth: completeCallback(window.location)
    Auth->>OR: POST /api/v1/auth/keys { code, code_verifier, code_challenge_method: "S256" }
    alt Troca bem-sucedida (200)
        OR-->>Auth: { key: "sk-or-v1-..." }
        Auth->>Tab: Salva UserAiSession em StoragePort e remove pkce-pending
        Auth-->>Drawer: Restaura returnPath (replaceState) e reabre ExplanationDrawer iniciando streaming
    else Código inválido, expirado ou erro de rede
        OR-->>Auth: 4xx / falha de rede
        Auth->>Tab: Remove pkce-pending
        Auth-->>Drawer: Restaura returnPath e exibe aviso + "Copiar prompt e abrir no Gemini ↗"
    end
```

### Máquina de estados da Gaveta de Explicação IA (`ExplanationDrawer`)

```mermaid
stateDiagram-v2
    [*] --> Closed
    Closed --> TooLong : Passage > 12.000 chars
    Closed --> Disconnected : Sem UserAiSession
    Closed --> Connecting : Com UserAiSession (inicia SSE + timer 60s)
    Connecting --> Streaming : 1º token recebido (cancela timer 60s)
    Connecting --> ErrorFallback : 401 / 429 / NETWORK / timeout 60s
    Streaming --> Complete : Evento [DONE] recebido
    Streaming --> ErrorFallback : Queda de stream / erro mid-stream
    TooLong --> Closed : Fechar / trocar capítulo
    Disconnected --> Closed : Fechar ou redirect PKCE
    ErrorFallback --> Connecting : Tocar "Tentar novamente"
    ErrorFallback --> Closed : Fechar ou abrir Gemini
    Complete --> Closed : Fechar / trocar aba ou capítulo
```

- **Cancelamento garantido:** fechar a gaveta, trocar de aba (`Bíblia` ↔ `Liturgia`), trocar de capítulo ou iniciar nova explicação dispara `AbortController.abort()` imediatamente, encerrando o fetch/stream SSE ativo.

## AI and probabilistic boundaries

### Fronteira determinística vs. probabilística

- **Camada determinística (`src/domain/ai/` e adaptadores):**
  - Montagem do prompt (`buildExplanationPrompt`): insere a referência canônica, o contexto (`bible` ou `liturgy` com nome da leitura e refrão do salmo quando houver) e o texto literal exato de todos os versículos de `Passage` (`INV-6`).
  - Validação de teto de contexto: passagens acima de **12.000 caracteres** (~3.000–3.500 tokens de entrada, cobrindo praticamente todos os capítulos bíblicos exceto casos extremos como Salmo 119) não são truncadas silenciosamente; a UI informa o limite e orienta selecionar um bloco de versículos.
  - Parser defensivo (`parseExplanation`): extrai `Em linguagem simples` e `Como aplicar hoje` em `ExplanationSection[]` e degrada para seção única `raw` sem erro bloqueante caso o modelo omita os cabeçalhos.
  - Fallback zero-login (`GeminiFallbackAdapter`): usa exatamente `combinedPromptForGemini` gerado pelo mesmo builder, garantindo 100% de paridade com o caminho OpenRouter (`INV-5`, `INV-6`).
- **Camada probabilística (`OpenRouterAiProvider`):**
  - Chamada única (*single-turn*) para `POST https://openrouter.ai/api/v1/chat/completions` com `stream: true`, `max_tokens: 1000`, `temperature: 0.4`, sem tool calling, sem RAG externo e sem efeitos colaterais em estado persistido.
  - **Roteamento por configuração:** o modelo é lido de `import.meta.env.VITE_OPENROUTER_MODEL` com fallback padrão `'openrouter/free'` em `src/app/config.ts` (nunca hardcoded nos componentes nem fixado em snapshot datado).
  - Cabeçalhos recomendados pelo OpenRouter (`HTTP-Referer: window.location.origin` e `X-Title: 'Bíblia Explicada'`) acompanhando `Authorization: Bearer <session.accessToken>`.

### Circuit breakers, custos e portões de avaliação

- **Timeout e cancelamento (`OKR-4`):** `AbortController` dedicado cancela a requisição se o primeiro token SSE não chegar em **60.000 ms** (padrão global atualizado em `AD-18`); uma vez iniciado o streaming, um timeout de inatividade de **20.000 ms** entre chunks protege contra conexões presas.
- **Zero retry automático:** erros `401` (`AUTH_EXPIRED` — limpa sessão local), `429` (`RATE_LIMITED`), `NETWORK`, `UNAVAILABLE` ou timeout nunca disparam retry automático; exibem mensagem clara em `pt-BR`, botão primário **"Copiar prompt e abrir no Gemini ↗"** e ações manuais (**"Reconectar conta"** ou **"Tentar novamente"**).
- **Custo operacional zero (`INV-2`):** o projeto não possui chave centralizada, limite financeiro próprio ou backend; toda inferência ocorre na conta `:free` do próprio usuário ou na interface web gratuita do Gemini.
- **Telemetria local (`OKR-4`):** `ai-service.ts` registra `performance.mark` / `performance.measure` locais `ai:first-token` e `ai:complete` (sem logar token nem texto de prompt em `console`).
- **Portões de verificação (`OKR-2`, `OKR-3`):**
  - **Automatizados (CI — Vitest + Testing Library + Playwright):** (a) 100% dos versículos de `Passage` constam literalmente no prompt enviado; (b) `401`, `429`, timeout de 15s e estado desconectado exibem **"Copiar prompt e abrir no Gemini ↗"** com cópia verificada; (c) respostas fora do formato degradam sem quebrar; (d) troca de capítulo/fechamento aciona `AbortController`; (e) fluxo PKCE grava apenas `ai-session` e limpa `?code=` da URL.
  - **Qualitativos (homologação manual do autor):** ≥ 10 pedidos variados na Bíblia (1 versículo, bloco, capítulo) e 1 dia comum + 1 domingo na Liturgia (meta `OKR-2`: 100% aderentes e ≥ 90% úteis; `OKR-3`: 100% das leituras do dia com 1 toque; `OKR-4`: ≤ 15s em 4G e Wi-Fi).

## Invariants and decisions

### AD-16 — Fluxo OpenRouter OAuth PKCE client-side com retomada via `sessionStorage` [ADOPTED]
- **Binds:** `E04`
- **Prevents:** Perda do trecho selecionado ao retornar do login no OpenRouter e exposição do `code_verifier` temporário em armazenamento persistente.
- **Rule:** `OpenRouterAuthAdapter` gera PKCE `S256` via Web Crypto API, grava `codeVerifier`, `returnPath` e `pendingRequest` apenas em `sessionStorage`, troca `code` em `POST https://openrouter.ai/api/v1/auth/keys`, persiste somente `UserAiSession` em `StoragePort` sob `ai-session`, remove `?code=` via `history.replaceState` e retoma a gaveta na rota original.
- **Why:** Fecha o ciclo OAuth em app 100% estático (`AD-1`, `AD-7`, `INV-4`) sem obrigar o usuário a repetir a seleção após conectar a conta.

### AD-17 — Prompt determinístico em `pt-BR` ancorado à `Passage` literal com teto de 12.000 caracteres [ADOPTED]
- **Binds:** `E04`
- **Prevents:** Invenção de versículos fora da seleção (`INV-6`) e truncamento silencioso de capítulos extensos.
- **Rule:** `buildExplanationPrompt` injeta o texto literal completo de `Passage` com referência canônica e contexto (`bible` ou `liturgy`), solicita saída em `pt-BR` com cabeçalhos `## Em linguagem simples` e `## Como aplicar hoje`, e rejeita passagens acima de 12.000 caracteres orientando o usuário a selecionar um bloco de versículos.
- **Why:** Garante aderência estrita em `OKR-2` e `OKR-3` inclusive quando o usuário lê traduções em `es` ou `en`.

### AD-18 — Modelo extensível de seções (`ExplanationSection`) e streaming SSE com timeout padrão de 60s [ADOPTED]
- **Binds:** `E04`
- **Prevents:** Quebra da UI em respostas malformadas, travamento indefinido em modelos gratuitos mais lentos e refatoração estrutural quando novas seções (ex.: contexto histórico) forem adicionadas.
- **Rule:** `parseExplanation` emite `sections` tipadas (`simple` | `application` | `raw`) com `rawText` preservado; `OpenRouterAiProvider` consome `POST https://openrouter.ai/api/v1/chat/completions` com `stream: true`, `max_tokens: 1000`, modelo lido de `VITE_OPENROUTER_MODEL` (padrão `openrouter/free`), timeout padrão de **60s** para o primeiro token via `AbortController` (atualizado de 15s em 2026-12-23) e zero retry automático em erro.
- **Why:** Evita falsos timeouts em modelos `:free` e na chamada de contexto histórico, mantendo o contrato aberto para evolução de produto a custo zero.

### AD-19 — Fallback determinístico "Abrir no Gemini" com cópia resiliente em 100% das falhas [ADOPTED]
- **Binds:** `E04`
- **Prevents:** Bloqueio da funcionalidade para usuários sem conta OpenRouter ou atingidos por limite gratuito `429` (`INV-5`).
- **Rule:** Quando `UserAiSession` está ausente ou `AiProvider` retorna `AUTH_EXPIRED`, `RATE_LIMITED`, `NETWORK`, `UNAVAILABLE` ou timeout, `ExplanationDrawer` exibe o botão primário **"Copiar prompt e abrir no Gemini ↗"** usando `combinedPromptForGemini`, copiando via `navigator.clipboard.writeText` com fallback de cópia manual se o clipboard falhar e abrindo `https://gemini.google.com/app` em nova aba.
- **Why:** Cumpre `INV-5` e a contra-métrica de zero falhas bloqueantes em 100% dos dispositivos móveis.

### AD-20 — Gaveta global única em `AppShell` herdando tema e `--reading-font-size`, sem histórico persistido [ADOPTED]
- **Binds:** `E04`, `E01`, `E02`, `E03`
- **Prevents:** Modais empilhados, quebra de conforto visual (`OKR-1`) e armazenamento indevido de histórico de explicações (`INV-4`).
- **Rule:** `AppShell` adiciona `'ai-explanation'` a `ShellOverlay` em camada única; `ExplanationDrawer` aplica tema ativo e `--reading-font-size` exclusivamente ao corpo do texto da explicação mantendo controles em tamanho fixo de UI; explicações permanecem somente em memória e `ai-service` mede `ai:first-token` e `ai:complete` via `performance.measure`.
- **Why:** Resolve a pergunta aberta de herança visual do ticket `E04` mantendo coerência total com `E02` (`AD-4`) e `EXPERIENCE.md`.

## Spine impact and deferred

- **Impacto no `arch-spine`:**
  - Nenhuma contradição com `AD-1` a `AD-7`.
  - Atualizada a linha **AI Explanation & Session** no [Contract index do Architecture Spine](../../../arch-spine-biblia-explicada-v1/arch-spine-biblia-explicada-v1.md#contract-index) de `Planned` para `Defined` apontando para [contract.yaml](contract.yaml).
- **Detalhes adiados para `bmad-build` (nível de story):**
  - Posicionamento visual exato do botão **"Explicar capítulo"** (topo e/ou rodapé de `ChapterView`) e micro-interações de arrastar para fechar na gaveta mobile.
  - Divisão interna de componentes dentro de `src/features/ai/` e testes unitários/E2E com mocks SSE e PKCE.
- **Itens adiados para `v1.1` / backlog:**
  - **Contexto histórico do trecho lido** (seção adicional ou modo opcional na explicação): contrato `ExplanationSection` já nasce extensível (`AD-18`), mas escopo, UX e validação contra alucinação histórica ficam para após a homologação da v1.
  - **Múltiplos provedores OAuth de IA além do OpenRouter** (non-goal explícito do ticket `E04`).

## Open questions

Nenhuma pergunta técnica bloqueante permanece aberta para iniciar o fatiamento e implementação de `E04`:
- `OQ-3` (hospedagem estática e callback fixo OAuth) — já fechada em `AD-7` (`*.vercel.app` em `/` com rewrite `/auth/callback`).
- Herança visual das preferências de `E02` na gaveta de explicação — fechada em `AD-20` (tema global + `--reading-font-size` no corpo da explicação, controles em tamanho fixo de UI).
