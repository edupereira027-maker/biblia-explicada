---
title: 'Ler a Bíblia na base limpa com fontes abertas e persistência local'
type: feature
ticket: 1
created: '2026-12-21'
status: built
baseline_revision: 'fb248c45117bbcf0db4df67fea37b3b7d58ace7d'
route: full
route_source: auto
risk: medium
review: quick
review_source: pinned
lenses_ran: [quick]
review_loop_iteration: 0
context:
  - _bmad-output/initiative-v1/ux-system-biblia-explicada-v1/DESIGN.md
  - _bmad-output/initiative-v1/ux-system-biblia-explicada-v1/EXPERIENCE.md
  - _bmad-output/initiative-v1/ux-system-biblia-explicada-v1/mockups/key-screens-serena-moderna.html
  - _bmad-output/initiative-v1/tickets/epic-leitor-biblia-pwa/arch-epic-leitor-biblia-pwa/arch-epic-leitor-biblia-pwa.md
  - _bmad-output/initiative-v1/tickets/epic-leitor-biblia-pwa/arch-epic-leitor-biblia-pwa/contract.yaml
  - AGENTS.md
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Traces:** E01-REQ-02, E01-REQ-06, E01-REQ-08, E01-REQ-09, E01-REQ-10, E01-REQ-11, INV-1, INV-3, INV-4, OKR-1, OKR-4

**Problem:** A branch limpa `master` não possui aplicação inicializada, contratos de domínio compartilhados (`src/domain/bible/`, `src/domain/shared/`), adaptadores para traduções abertas nem shell mobile-first para leitura bíblica.

**Approach:** Inicializar a base v1 com React 19, TypeScript estrito, Vite, Tailwind CSS v4, Vitest/Testing Library e ESLint; implementar os contratos canônicos de 73 livros USFM e `StoragePort` conforme `contract.yaml`, os adaptadores `Bible-API.com`, `helloao.org` e `localStorage` com fallback em memória, e o shell mobile-first (tema Noturno padrão em `:root` e barra inferior de 2 abas) abrindo `João 1` em `bible-api:blivre` com skeleton não bloqueante, erro amigável em `pt-BR` e medição local `bible:load-chapter`.

## Boundaries & Constraints

**Always:**
- `INV-1` (Licenciamento aberto de textos): consumir exclusivamente traduções em domínio público ou licença aberta de `Bible-API.com` e `helloao.org`.
- `INV-3` (Zero segredos no repositório): manter zero chaves privadas, tokens ou credenciais em código, testes ou `.env.example`.
- `INV-4` (Dados apenas no aparelho): persistir `last-reading` somente no dispositivo sob o prefixo `biblia_explicada:v1:` e registrar `performance.measure('bible:load-chapter')` apenas localmente, sem telemetria externa.
- Cumprir integralmente as assinaturas e tipos de `contract.yaml` (`src/domain/bible/` e `src/domain/shared/`), a tabela de 73 livros USFM (`AD-9`) e os tokens `:root` do tema Noturno (`AD-4`, `DESIGN.md`), com alvos interativos ≥ `44×44px` e zero overflow horizontal em `390×844`.

**Never:**
- Implementar sheets interativos de seleção de Livro/Capítulo/Versículo ou de troca de Tradução e `BibleCatalogService` completo (escopo da história `1.2`).
- Configurar `vite-plugin-pwa`, Service Worker Workbox, `vercel.json` ou suíte E2E Playwright (escopo da história `1.3`).
- Implementar controles de fonte/tema no popover `Aa` (`E02`), conteúdo real da Liturgia Diária/acervo deuterocanônico local (`E03`) ou seleção de versículos e gaveta de explicação com IA (`E04`).
- Expor códigos HTTP (`404`, `429`, `500`), stack traces ou jargão técnico (`USFM`, `CORS`, `JSON`) em mensagens visíveis ao usuário (`EXPERIENCE.md#voice-and-tone`).

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| E01-REQ-06 | Primeira abertura sem histórico | `StoragePort.get('last-reading')` retorna `null`; `bible-api:blivre` responde `200` para `JHN 1` | Renderiza versículos numerados de `João 1` usando tokens `:root` e salva `{ version: 1, translationId: 'bible-api:blivre', bookId: 'JHN', chapter: 1, updatedAt }` | Nenhum erro esperado |
| E01-REQ-06 | Registro `last-reading` corrompido ou versão inválida | JSON malformado, `version !== 1`, `bookId` fora dos 73 códigos USFM ou `chapter < 1` | Descarta silenciosamente o registro inválido e carrega o padrão `bible-api:blivre` em `JHN 1` | Sem exceção propagada à UI |
| E01-REQ-08 | Carga de capítulo em andamento | Promise de `getChapter` pendente | Exibe linhas de skeleton no corpo de leitura mantendo cabeçalho e barra inferior (`Bíblia` / `Liturgia`) interativos | `AbortController` cancela requisição pendente ao desmontar ou recarregar |
| E01-REQ-09 | Falha de rede ou indisponibilidade na fonte bíblica | `fetch` rejeita ou retorna HTTP `404`/`429`/`5xx` ou payload sem versículos | Adaptador converte em `AppError` (`NETWORK`, `NOT_FOUND`, `RATE_LIMITED`, `UNAVAILABLE`, `PARSE_ERROR`) com mensagem em `pt-BR`; UI mostra aviso amigável e botão `"Tentar novamente"` que refaz a busca | Nunca exibe status HTTP cru nem trava a barra inferior |
| E01-REQ-10 | `localStorage` bloqueado ou sem cota | `localStorage.getItem`/`setItem`/`removeItem` lança `SecurityError` ou `QuotaExceededError` | Adaptador ativa `Map` interno em memória (`isMemoryFallback === true`) e mantém leitura/persistência na sessão | Exceção capturada internamente sem crash |
| E01-REQ-11 | Medição local de latência (`OKR-4`) | Conclusão com sucesso de `loadChapter` no serviço do leitor | Cria entrada local `performance.measure('bible:load-chapter')` com `duration >= 0` inspecionável no DevTools | Ignora medição se requisição foi abortada |
| INV-1 | Helpers puros de domínio (`slicePassage`, `resolveValidReference`, `parseTranslationId`) | Recorte de versículos fora de ordem/duplicados, livro ausente na tradução ou `TranslationId` inválido | `slicePassage` preserva texto literal ordenado e `referenceLabel` compacto; `resolveValidReference` ajusta capítulo/livro com `notice` em `pt-BR` | Lança `AppError('NOT_FOUND')` se recorte vazio e `AppError('PARSE_ERROR')` se ID inválido |

</frozen-after-approval>

## Code Map

- `package.json`, `tsconfig.json`, `vite.config.ts`, `eslint.config.js`, `index.html`, `.env.example` -- bootstrap limpo da stack v1 (React 19, Vite + `@tailwindcss/vite`, TypeScript `strict: true`, Vitest + `jsdom` + Testing Library, ESLint 9 flat config).
- `src/domain/shared/app-error.ts` -- `AppErrorCode` e classe `AppError` com mensagens em `pt-BR` sem jargão técnico (`contract.yaml`).
- `src/domain/shared/storage-port.ts` -- interface `StoragePort`, constante `STORAGE_NAMESPACE = 'biblia_explicada:v1:'` e schema `LastReadingRecord`.
- `src/domain/shared/local-date.ts` -- helper puro `getLocalDateIso(date?: Date): string` calculado no fuso local do aparelho.
- `src/domain/bible/types.ts` -- tipos canônicos `BibleLanguage`, `BibleSource`, `Testament`, `BookCanon`, `UsfmBookId` (73 códigos), `BibleBook`, `TranslationId`, `TranslationScope`, `Translation`, `Verse`, `PassageScope`, `Passage` e porta `BibleProvider`.
- `src/domain/bible/books.ts` -- tabela canônica `CANONICAL_BIBLE_BOOKS` (73 livros USFM: 66 `proto` + 7 `deutero` em `pt-BR`) e lookups por ID/escopo (`AD-9`).
- `src/domain/bible/helpers.ts` -- funções puras `slicePassage`, `resolveValidReference` e `parseTranslationId` (`contract.yaml`).
- `src/adapters/local-storage/local-storage-adapter.ts` -- implementação `createLocalStorageAdapter` com prefixo `biblia_explicada:v1:` e fallback automático em `Map` (`isMemoryFallback`).
- `src/adapters/bible-api/bible-api-provider.ts` -- `BibleProvider` para `https://bible-api.com/data` (`listTranslations`, `getBooks` derivado localmente por escopo, `getChapter` com `AbortSignal` e mapeamento para `AppError`).
- `src/adapters/helloao/helloao-provider.ts` -- `BibleProvider` para `https://bible.helloao.org/api` (`listTranslations` filtrando `por`/`spa`/`eng` com `>= 27` livros, `getBooks`, `getChapter` limpando nós de versículo/notas).
- `src/features/bible/bible-reader-service.ts` -- orquestra leitura inicial (`last-reading` validado ou fallback `bible-api:blivre` `JHN 1`), delega ao `BibleProvider` correto, mede `performance.measure('bible:load-chapter')` e salva `last-reading`.
- `src/shared/ui/tokens.css` -- `@import "tailwindcss";` + tokens `:root` do tema Noturno padrão (`--reading-bg`, `--reading-fg`, `--reading-font-size`, superfícies e acento), foco `:focus-visible` e `prefers-reduced-motion`.
- `src/shared/ui/AppShell.tsx`, `src/shared/ui/BottomNav.tsx` -- moldura mobile-first (`max-w-[640px]`), cabeçalho com pílulas ≥ `44px` e barra inferior fixa `60px` (`Bíblia`, `Liturgia`).
- `src/features/bible/BibleReaderPage.tsx`, `src/features/bible/ChapterView.tsx`, `src/features/bible/ChapterSkeleton.tsx`, `src/features/bible/ChapterErrorState.tsx` -- tela de leitura bíblica consumindo tokens `:root`, skeleton não bloqueante e recuperação com `"Tentar novamente"`.
- `src/app/App.tsx`, `src/main.tsx` -- composição raiz injetando storage e providers, alternância entre rotas `/` (`Bíblia`) e `/liturgia` (placeholder calmo para `E03`).

## Tasks & Acceptance

**Execution:**
- [x] `package.json`, `tsconfig.json`, `vite.config.ts`, `eslint.config.js`, `index.html`, `.env.example`, `src/test/setup.ts` -- inicializar projeto Vite + React 19 + TypeScript estrito + Tailwind CSS v4 + Vitest/Testing Library + ESLint 9 com scripts `dev`, `build`, `typecheck`, `lint` e `test` -- estabelece o portão de qualidade exigido pelo spine sem código legado do protótipo.
- [x] `src/domain/shared/app-error.ts`, `src/domain/shared/storage-port.ts`, `src/domain/shared/local-date.ts`, `src/domain/shared/index.ts` -- implementar `AppError`, `StoragePort`, `LastReadingRecord` e `getLocalDateIso` conforme `contract.yaml` -- fecha o contrato de plataforma compartilhada para `E01`–`E04`.
- [x] `src/domain/bible/types.ts`, `src/domain/bible/books.ts`, `src/domain/bible/helpers.ts`, `src/domain/bible/index.ts` -- implementar tipos bíblicos canônicos, tabela dos 73 livros USFM (`proto` + `deutero`) e helpers puros `slicePassage`, `resolveValidReference` e `parseTranslationId` -- garante identidade USFM única e recorte literal para `E01`, `E03` e `E04`.
- [x] `src/adapters/local-storage/local-storage-adapter.ts` -- implementar `StoragePort` com namespace `biblia_explicada:v1:`, parse JSON defensivo e fallback em memória (`isMemoryFallback = true`) quando `localStorage` falhar -- atende `E01-REQ-10`, `AD-6` e `INV-4`.
- [x] `src/adapters/bible-api/bible-api-provider.ts`, `src/adapters/helloao/helloao-provider.ts` -- implementar `BibleProvider` para `Bible-API.com` e `helloao.org` (PT/ES/EN abertos, filtro `>= 27` livros, suporte a `AbortSignal` e erros `AppError` em `pt-BR`) -- isola HTTP externo atrás das portas do domínio (`AD-1`, `AD-8`, `INV-1`).
- [x] `src/features/bible/bible-reader-service.ts` -- implementar resolução/persistência validada de `last-reading` (padrão `bible-api:blivre`, `JHN`, `1`) e medição `performance.measure('bible:load-chapter')` -- cumpre `E01-REQ-06`, `E01-REQ-11` e `AD-11`.
- [x] `src/shared/ui/tokens.css`, `src/shared/ui/BottomNav.tsx`, `src/shared/ui/AppShell.tsx`, `src/features/bible/ChapterSkeleton.tsx`, `src/features/bible/ChapterErrorState.tsx`, `src/features/bible/ChapterView.tsx`, `src/features/bible/BibleReaderPage.tsx`, `src/app/App.tsx`, `src/main.tsx` -- construir shell mobile-first no tema Noturno padrão (`:root`), barra inferior de 2 abas (`60px`, alvos ≥ `44px`) e tela de leitura com skeleton não bloqueante e botão `"Tentar novamente"` -- entrega a experiência visual de `DESIGN.md` e `EXPERIENCE.md`.
- [x] `src/domain/shared/__tests__/shared.test.ts`, `src/domain/bible/__tests__/bible-domain.test.ts`, `src/adapters/local-storage/__tests__/local-storage-adapter.test.ts`, `src/adapters/bible-api/__tests__/bible-api-provider.test.ts`, `src/adapters/helloao/__tests__/helloao-provider.test.ts`, `src/features/bible/__tests__/bible-reader-service.test.ts`, `src/features/bible/__tests__/BibleReaderPage.test.tsx` -- cobrir toda a matriz I/O e critérios de aceitação em testes unitários e de componente -- comprova conformidade antes de avançar para `1.2`.

**Acceptance Criteria:**
- E01-REQ-02: WHEN the user opens the app at `/`, the shell shall render the active `Bíblia` screen and a `60px` bottom navigation bar with `Bíblia` and `Liturgia` tabs whose interactive hit areas are at least `44×44px`.
- E01-REQ-06 (OKR-1): WHEN a chapter loads in a `390×844` mobile viewport, the reader shall render numbered verses styled exclusively via `:root` reading tokens (`--reading-bg`, `--reading-fg`, `--reading-font-size`) within a `640px` max-width column without horizontal overflow.
- E01-REQ-06: WHEN a chapter finishes loading, the reader shall persist `{ version: 1, translationId, bookId, chapter, updatedAt }` under `biblia_explicada:v1:last-reading` and restore it on reload.
- E01-REQ-08: WHILE a chapter request is pending, the reader shall render a non-blocking text skeleton while keeping the header and bottom navigation interactive.
- E01-REQ-09: IF loading a chapter fails with `AppError`, THEN the reader shall display a clear `pt-BR` recovery message without technical jargon and reload the chapter when the user clicks `"Tentar novamente"`.
- E01-REQ-10: IF `localStorage` throws on read or write, THEN `StoragePort` shall switch to in-memory fallback (`isMemoryFallback === true`) without crashing the reader.
- E01-REQ-11 (OKR-4): WHEN a chapter load completes, `performance.getEntriesByName('bible:load-chapter')` shall contain a local measurement entry.

## Implementation Notes

## Plan Change Log

## Review Triage Log

Pass 1 (`quick`): 0 high / 2 medium / 5 low / 0 false / 0 maybe-false (1 low rejected to avoid duplicating catalog data ahead of story `1.2`).

| Finding | Verdict | Route | Evidence |
| --- | --- | --- | --- |
| `bible-reader-service.ts`: orphaned `performance.mark` on rejected `provider.getChapter` | low | patch | `clearMarks(startMark)` only ran after `await` on abort/success; wrap call in `try/catch` to clear the mark on rejection too. |
| `bible-reader-service.ts`: `isValidLastReadingRecord` omits `updatedAt` check | low | patch | `contract.yaml` requires `updatedAt` on `last-reading`; validate `typeof candidate.updatedAt === 'string' && candidate.updatedAt.length > 0`. |
| `helpers.ts`: `resolveValidReference` coerces non-integer `desiredChapter` with `adjusted: false` | medium | patch | `Number.isInteger(desiredChapter) ? desiredChapter : 1` falls through returning `adjusted: false`; return `adjusted: true` with `notice` in `pt-BR`. |
| `helloao-provider.ts`: `extractVerseText` leaves space before punctuation | medium | patch | `parts.join(' ')` turns `['Eu sou', { noteId: 12 }, ',']` into `'Eu sou ,'`; normalize whitespace before `[,.;:!?]`. |
| `bible-api-provider.ts` & `helloao-provider.ts`: `fetchJson` always mentions `"este capítulo"` | low | patch | `listTranslations` and `getBooks` share `fetchJson`; pass an optional `networkErrorMessage` parameter with contextual `pt-BR` copy. |
| `AppShell.tsx`: header placeholder buttons lack `disabled`/`aria-disabled` | low | patch | Reference, translation, and `Aa` controls are unwired until `1.2`/`E02`; mark them `disabled` (preserving layout/tokens) so keyboard users do not hit dead controls. |
| `AppShell.tsx`: `<main>` uses `pb-[96px]` instead of `DESIGN.md` `110px` | low | patch | `DESIGN.md` specifies `110px` bottom padding on the scrollable reading area; update to `pb-[110px]`. |
| `BibleReaderPage.tsx`: `formatHeaderTranslation` omits language suffix before load for non-`blivre` IDs | low | reject | Cosmetic before `loadChapter` resolves and story `1.2` supplies the full `BibleCatalogService` metadata; duplicating a language map here adds unnecessary surface. |

## Design Notes

- **Isolamento de `AbortError`:** quando `signal.aborted` for verdadeiro, os adaptadores relançam o erro de aborto nativo sem convertê-lo em `AppError`, permitindo que `BibleReaderPage` ignore cancelamentos de `useEffect` sem piscar estado de erro nem registrar `bible:load-chapter` incompleto.
- **Cabeçalho preparado para `1.2` e `E02`:** o cabeçalho já exibe a referência atual (`João 1`) e a tradução ativa (`BLivre · PT`) com dimensões mínimas de `44px` e tokens do tema Noturno, evitando retrabalho estrutural quando `1.2` conectar os sheets de Referência e Tradução.

## Verification

**Commands:**
- `npm run typecheck` -- expected: exit code 0 (`tsc --noEmit` sem erros em modo `strict`)
- `npm run lint` -- expected: exit code 0 (zero erros ou avisos bloqueantes no ESLint)
- `npm test` -- expected: exit code 0 (todas as suítes Vitest de domínio, adaptadores, serviço e componente verdes)
- `npm run build` -- expected: exit code 0 (bundle estático gerado em `dist/`)
