---
title: 'Protótipo Web — Bíblia Explicada'
type: feature
ticket: ''
created: '2026-12-21'
status: built
baseline_revision: 'NO_VCS'
route: full
route_source: auto
risk: low
review: quick
review_source: pinned
lenses_ran:
  - quick
review_loop_iteration: 0
context:
  - _bmad-output/prototype-plan-biblia-explicada/prototype-plan-biblia-explicada.md
  - AGENTS.md
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** Ainda não validamos na prática se as traduções bíblicas gratuitas e legalmente abertas em português oferecem leitura agradável para o dia a dia, nem se conectar a conta gratuita de IA do próprio usuário (OpenRouter OAuth PKCE + fallback "Abrir no Gemini") é simples o bastante para alguém não técnico.

**Approach:** Construir um protótipo web estático em React + TypeScript + Vite (sem backend e sem banco de dados) que compara lado a lado as fontes abertas **Bible-API.com** e **Free Use Bible API (`bible.helloao.org`)** e oferece explicação em linguagem simples + aplicação prática por capítulo ou versículo via OpenRouter OAuth PKCE (`openrouter/free`) ou fallback zero-login para o Gemini.

**Success signal:** O autor consegue ler capítulos conhecidos (Salmos 23, João 3, Romanos 8) alternando entre traduções abertas das duas APIs, conectar sua conta gratuita via OpenRouter OAuth em 2 cliques (ou usar o fallback "Abrir no Gemini") e receber explicações estruturadas em "Em linguagem simples" e "Como aplicar hoje".

## Boundaries & Constraints

**Always:**
- Usar apenas traduções bíblicas gratuitas/domínio público ou APIs abertas devidamente licenciadas (`bible-api.com` e `bible.helloao.org`).
- Manter zero chaves de IA, segredos ou credenciais no repositório; armazenar o token OAuth do usuário exclusivamente em `localStorage` no navegador (e `code_verifier` temporário em `sessionStorage`).
- Inicializar Git em `c:\Edu\Projetos\biblia-explicada` com `.gitignore` adequado e trabalhar na branch `prototype/bible-reader`.
- Exibir toda a interface e prompts de explicação em português brasileiro (PT-BR), com duas seções claras: **Em linguagem simples** e **Como aplicar hoje**.

**Never:**
- Nunca incluir ou referenciar traduções com direitos autorais restritos (Ave Maria, NTLH, NVI, ARA).
- Nunca exigir chave de API manual obrigatória nem chave paga centralizada do projeto.
- Não construir backend próprio, autenticação própria do app, banco de dados, persistência em nuvem, busca textual avançada, modo offline completo ou outros provedores OAuth além do OpenRouter + fallback Gemini.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| R1 | Carregar capítulo na Bible-API.com | Fonte `bible-api`, tradução `blivre`, livro `JHN`, cap `3` | Busca `GET /data/blivre/jhn/3` e renderiza versículos numerados em ordem | Em erro HTTP/429/rede, exibe mensagem clara em PT-BR com botão "Tentar novamente" e sugestão de trocar fonte |
| R2 | Carregar traduções e capítulo na Free Use Bible API | Fonte `helloao`, `available_translations.json` filtrado por `language === 'por'` | Lista traduções PT-BR livres, carrega livros via `books.json` e extrai versículos de `chapter.content` (`type === 'verse'`, concatenando texto/objetos de `content`) | Se tradução não tiver o livro (ex.: só NT), ajusta livro/capítulo válido e informa o usuário; em falha de rede exibe erro recuperável |
| R3 | Trocar de fonte/tradução mantendo referência | Usuário lê Salmos 23 em `bible-api` e muda para `helloao` | Preserva livro (`PSA`) e capítulo (`23`) se existirem na nova tradução | Se o livro/capítulo não existir na tradução destino, faz fallback para o primeiro capítulo disponível e avisa discretamente |
| R4 | Fluxo OpenRouter OAuth PKCE | Clique em "Conectar conta gratuita" → callback `?code=...` | Gera `code_verifier`/`code_challenge` (S256), redireciona para `openrouter.ai/auth`, troca `code` em `POST /api/v1/auth/keys`, salva chave em `localStorage` e limpa `?code` da URL | Se `code_verifier` ausente ou troca falhar, limpa estado parcial, exibe mensagem amigável e mantém fallback Gemini acessível |
| R5 | Explicar versículo ou capítulo com IA | Usuário conectado clica em **Explicar** (versículo ou capítulo) | Chama `POST https://openrouter.ai/api/v1/chat/completions` com `model: "openrouter/free"` e renderiza seções **Em linguagem simples** e **Como aplicar hoje** | Em 401/403 oferece reconectar conta; em 429/5xx informa limite temporário gratuito e oferece botão de fallback "Abrir no Gemini" |
| R6 | Fallback zero-login "Abrir no Gemini" | Usuário não conectado (ou prefere sem login) clica no fallback | Copia o prompt pronto (com texto do versículo/capítulo e instrução das duas seções) para o clipboard e abre `https://gemini.google.com/app` em nova aba, mostrando confirmação visual | Se `navigator.clipboard` falhar, exibe o prompt copiável em um bloco selecionável no modal |

</frozen-after-approval>

## Code Map

Repositório greenfield (`c:\Edu\Projetos\biblia-explicada` contém apenas `AGENTS.md`, `.agents/`, `_bmad/` e `_bmad-output/`). Nenhum código-fonte ou `.git` existe ainda.

- `.gitignore` -- Ignorar `node_modules/`, `dist/`, `.env*`, caches locais; manter `_bmad-output/` e arquivos do projeto versionáveis.
- `package.json`, `tsconfig.json`, `vite.config.ts`, `index.html` -- Setup Vite + React + TypeScript + Vitest (jsdom).
- `src/data/books.ts` -- Catálogo canônico dos 66 livros da Bíblia (código USFM de 3 letras como `GEN`, `PSA`, `JHN`, `ROM`, nome em PT-BR, testamento AT/NT e contagem de capítulos) para mapear ambas as APIs.
- `src/services/bibleApi.ts` -- Clientes HTTP e parsers puros para `bible-api.com` (`blivre`, `bdl`, `bpm`, `blt`, `onbv`) e `bible.helloao.org` (`available_translations.json`, `books.json`, `{translation}/{book}/{chapter}.json`).
- `src/services/openRouterAuth.ts` -- Helpers PKCE (`S256` via Web Crypto), URL de autorização, troca de `code` por API key e armazenamento seguro em `localStorage`/`sessionStorage`.
- `src/services/explainService.ts` -- Construção de prompts PT-BR (versículo e capítulo), chamada a `openrouter/free`, parser de resposta nas duas seções e gerador do fallback Gemini.
- `src/components/ReaderHeader.tsx` -- Barra superior limpa: fonte, tradução, livro, capítulo, navegação anterior/próximo, status de conexão OpenRouter e botão **Explicar capítulo**.
- `src/components/ChapterView.tsx` -- Área de leitura confortável com tipografia legível, versículos bem espaçados e botão discreto **Explicar** por versículo.
- `src/components/ExplanationDrawer.tsx` -- Painel/modal de explicação exibindo passagem selecionada, seções **Em linguagem simples** e **Como aplicar hoje**, CTA de conexão OpenRouter quando desconectado e ação **Copiar e abrir no Gemini**.
- `src/App.tsx`, `src/styles.css`, `src/main.tsx` -- Orquestração de estado, callback OAuth na montagem e estilização limpa focada em leitura.
- `src/services/__tests__/*.test.ts` -- Testes unitários Vitest cobrindo parsers das duas APIs, PKCE, construção/parse de explicação e edge cases da matriz I/O.

## Tasks & Acceptance

**Execution:**
- [x] `.gitignore` e inicialização Git -- Criar `.gitignore`, inicializar repositório Git (`git init`), fazer commit base e criar/checkout na branch `prototype/bible-reader` -- Isolar o protótipo conforme `prototype-plan-biblia-explicada.md`.
- [x] `package.json`, `tsconfig.json`, `vite.config.ts`, `index.html`, `src/main.tsx` -- Configurar projeto React 19 + TypeScript + Vite + Vitest com scripts `dev`, `build`, `test` e `typecheck` -- Base mínima sem backend ou banco de dados.
- [x] `src/data/books.ts` -- Definir lista canônica dos 66 livros em PT-BR com IDs USFM (`GEN`..`REV`) e capítulos -- Unificar seleção de livros entre `bible-api.com` e `helloao.org`.
- [x] `src/services/bibleApi.ts` -- Implementar clientes e parsers normalizados para `bible-api.com` e `bible.helloao.org` (incluindo filtro `language === 'por'` e extração segura de texto em `chapter.content`) -- Permitir comparação direta das duas fontes abertas.
- [x] `src/services/openRouterAuth.ts` -- Implementar geração PKCE S256, redirect para `openrouter.ai/auth`, troca `POST /api/v1/auth/keys`, persistência em `localStorage` e desconexão -- Habilitar login gratuito em 2 cliques sem chave manual.
- [x] `src/services/explainService.ts` -- Implementar prompt PT-BR, chamada `openrouter/free`, extração estruturada ("Em linguagem simples" / "Como aplicar hoje") e helper do fallback Gemini -- Entregar explicações consistentes e fallback zero-login.
- [x] `src/components/ReaderHeader.tsx`, `src/components/ChapterView.tsx`, `src/components/ExplanationDrawer.tsx` -- Implementar interface limpa de leitura, ação **Explicar capítulo** e **Explicar** por versículo, fluxo amigável de conexão e fallback Gemini -- Garantir foco em conforto de leitura e simplicidade para leigos.
- [x] `src/App.tsx`, `src/styles.css` -- Integrar estado de navegação (padrão inicial: Salmos 23), callback OAuth, cache leve em memória por capítulo e estilos responsivos de leitura -- Conectar ponta a ponta todos os fluxos do protótipo.
- [x] `src/services/__tests__/bibleApi.test.ts`, `src/services/__tests__/openRouterAuth.test.ts`, `src/services/__tests__/explainService.test.ts` -- Escrever testes unitários cobrindo todos os cenários R1–R6 da matriz I/O -- Garantir confiabilidade dos parsers, PKCE e tratamento de erros.

**Acceptance Criteria:**
- R1/R2: WHEN o usuário abre o app, the system shall carregar um capítulo inicial legível (Salmos 23) e permitir alternar entre `bible-api.com` e traduções PT-BR da `bible.helloao.org` sem recarregar a página.
- R3: WHEN o usuário troca de tradução ou fonte, the system shall preservar livro e capítulo quando suportados, ou ajustar para um capítulo válido com aviso claro.
- R4: WHEN o usuário clica em "Conectar conta gratuita", the system shall iniciar o fluxo OpenRouter OAuth PKCE S256 e, ao retornar com `?code=...`, trocar o código por uma chave armazenada apenas no `localStorage`, limpando o parâmetro da URL.
- R5: WHEN o usuário solicita explicação de um versículo ou capítulo com conta conectada, the system shall exibir a resposta separada em "Em linguagem simples" e "Como aplicar hoje", com opção de fallback caso o modelo gratuito falhe ou retorne 429.
- R6: WHEN o usuário aciona "Copiar e abrir no Gemini" sem estar conectado, the system shall preparar o prompt completo da passagem selecionada, copiar para a área de transferência (ou exibir texto copiável se bloqueado) e abrir o Gemini em nova aba.

## Implementation Notes

- Repositório Git inicializado em `c:\Edu\Projetos\biblia-explicada` (commit base `b0bf861`) e branch `prototype/bible-reader` criada.
- Protótipo implementado em React 19 + TypeScript + Vite + Vitest (19 testes cobrindo R1–R6).
- Todos os 5 patches da revisão `quick` foram aplicados (StrictMode OAuth PKCE, retry de traduções HelloAO, guarda de requisições obsoletas em explicações, aguardar `books.json` antes do capítulo na HelloAO e foco preservado no fallback manual do Gemini).

## Plan Change Log

## Review Triage Log

### Pass 1 (`quick`) — 1 high, 3 medium, 1 low, 0 false, 0 maybe-false

| Finding | Verdict | Route | Evidence / Action |
|---|---|---|---|
| `src/App.tsx:107-141` & `src/main.tsx:11-15` (R4 OAuth callback breaks in React `StrictMode`) | high | patch | Verified: `StrictMode` double-mount sets `cancelled = true` after `clearOAuthCodeFromUrl()` strips `?code`, dropping `setApiKey`/`setIsConnectingAuth(false)` and stranding UI in "Conectando...". Sent patch to implementer. |
| `src/App.tsx:144-173` & `339-343` (R2 retry after `fetchHelloAoTranslations` failure does nothing) | medium | patch | Verified: `handleRetryChapter` increments `reloadNonce`, but the `helloao` translations `useEffect` does not depend on `reloadNonce` and chapter fetch returns early with empty `selectedTranslationId`. Sent patch to implementer. |
| `src/App.tsx:371-404` (R5 stale in-flight explanation can overwrite newer selection) | medium | patch | Verified: `runExplanation` lacks a request sequence/cancellation guard, so slow responses can overwrite a newer passage or closed drawer. Sent patch to implementer. |
| `src/services/explainService.ts:199-230` (R6 opens Gemini tab even when clipboard copy fails) | low | patch | Verified: `copyPromptAndOpenGemini` opens a new tab unconditionally even when `copied === false`, taking focus away from the manual copy `<textarea>`. Sent patch to implementer. |
| `src/App.tsx:98-104,176-212,225-289` (R2/R3 chapter fetch races ahead of `helloao` `books.json`) | medium | patch | Verified: chapter fetch runs immediately while `books.json` is still loading, causing an avoidable 404/error flash on NT-only translations. Sent patch to implementer. |

## Design Notes

- **Normalização de versículos do `helloao.org`:** Itens em `chapter.content` com `type === 'verse'` possuem `content` como array misto de `string` e objetos (ex.: `{ text: string }`, `{ lineBreak: true }`, notas de rodapé `{ noteId }`). O parser deve concatenar apenas strings e `.text`, ignorando marcadores de nota para manter a leitura limpa.
- **Traduções da `bible-api.com`:** Expor catálogo curado de traduções PT-BR abertas conhecidas (`blivre`, `bdl`, `bpm`, `blt`, `onbv`) com indicação clara quando uma tradução cobre apenas o Novo Testamento (`blt`), evitando falhas silenciosas ao abrir livros do Antigo Testamento.
- **Parse resiliente da explicação:** Instruir `openrouter/free` a responder com os cabeçalhos exatos `## Em linguagem simples` e `## Como aplicar hoje`, mas manter fallback no parser para exibir o texto completo caso o modelo livre varie o formato.
- **Profundidade de revisão:** O prototype plan especifica `review depth: none` (protótipo descartável focado em aprendizado rápido).

## Verification

**Commands:**
- `npm test` -- expected: todos os testes unitários Vitest passam (0 falhas).
- `npm run typecheck` -- expected: `tsc --noEmit` conclui sem erros.
- `npm run build` -- expected: build de produção Vite concluído sem erros em `dist/`.

**Manual checks (if no CLI):**
- Abrir `npm run dev` no navegador, ler Salmos 23, João 3 e Romanos 8 nas traduções de `bible-api.com` e `bible.helloao.org`, testar "Conectar conta gratuita" (OpenRouter OAuth) e "Copiar e abrir no Gemini" para versículo e capítulo.
