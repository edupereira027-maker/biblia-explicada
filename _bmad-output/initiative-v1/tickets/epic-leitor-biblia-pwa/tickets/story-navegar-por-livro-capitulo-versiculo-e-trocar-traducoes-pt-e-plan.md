---
title: 'Navegar por livro, capítulo, versículo e trocar traduções PT, ES e EN'
type: feature
ticket: 2
created: '2026-12-21'
status: built
baseline_revision: '0dbcc68f0b53aa5a63e37f617e2f938ba686d2f5'
route: full
route_source: auto
risk: low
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

**Traces:** E01-REQ-03, E01-REQ-04, E01-REQ-05, E01-REQ-09, INV-1, INV-3, OKR-1, OKR-4

**Problem:** O leitor da história `1.1` exibe apenas a última leitura salva (ou `João 1` em `bible-api:blivre`), com os botões de Referência e Tradução do cabeçalho desabilitados e sem catálogo multilíngue, navegação por livro/capítulo/versículo ou ajuste de referência entre traduções.

**Approach:** Criar o `BibleCatalogService` (seed estático imediato de traduções `PT`, `ES` e `EN` + mesclagem assíncrona dos catálogos de `Bible-API.com` e `helloao.org` filtrando `>= 27` livros), conectar os sheets de **Referência** (busca de livro sem acento, filtro `Todos`/`AT`/`NT`, capítulo e salto opcional para versículo) e de **Bíblia/Tradução** (agrupado por `PT`, `ES`, `EN` com fonte indicada) ao `AppShell` e `BibleReaderPage`, garantindo overlay único, cancelamento via `AbortController`, ajuste via `resolveValidReference` com aviso `"Trocar tradução"` e ação `"Trocar tradução"` no estado de erro.

## Boundaries & Constraints

**Always:**
- `INV-1` (Licenciamento aberto de textos): exibir somente traduções abertas / domínio público de `Bible-API.com` e `helloao.org` com `bookCount >= 27`.
- `INV-3` (Zero segredos no repositório): zero chaves privadas, tokens ou credenciais.
- Apenas **1 overlay** aberto por vez (`EXPERIENCE.md`); abrir Referência fecha Tradução e vice-versa.
- Todos os alvos interativos nos sheets e cabeçalho ≥ `44×44px`, respeitando `prefers-reduced-motion` ao rolar até `[data-verse-number="<n>"]` e tokens `:root` do tema Noturno (`DESIGN.md`).
- Mensagens visíveis ao usuário exclusivamente em `pt-BR`, sem códigos HTTP ou jargão técnico (`EXPERIENCE.md#voice-and-tone`).

**Never:**
- Configurar `vite-plugin-pwa`, Service Worker Workbox, `vercel.json` ou Playwright (escopo da história `1.3`).
- Ativar popover `Aa` de tamanho de fonte/tema (`E02`), conteúdo real da Liturgia Diária/acervo deuterocanônico local (`E03`) ou seleção múltipla/explicação com IA (`E04`).
- Quebrar ou alterar as assinaturas públicas de `src/domain/bible/` e `src/domain/shared/` estabelecidas na história `1.1`.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| E01-REQ-03 | Catálogo híbrido (`AD-8`) | Seed estático inicial + respostas remotas simuladas das 2 APIs com tradução `< 27` livros | Seed `PT`/`ES`/`EN` disponível de imediato; merge remoto deduplicado por `id` exclui traduções `< 27` livros e agrupa por idioma com fonte indicada | Falha remota em uma ou ambas as APIs mantém o seed visível sem crash |
| E01-REQ-04 | Troca de tradução preservando referência | Usuário lê `JHN 15` (`bible-api:blivre`) e escolhe `helloao:spa_r09` ou `bible-api:web` | Recarrega `JHN 15` na nova tradução, atualiza cabeçalho (`RV1909 · ES` / `WEB · EN`) e salva `last-reading` | Se a requisição falhar, exibe erro com `"Tentar novamente"` e `"Trocar tradução"` |
| E01-REQ-04 | Cancelamento de chamadas concorrentes | Duas trocas rápidas consecutivas de capítulo ou tradução | Requisição anterior é abortada via `AbortController`; apenas a última resposta é renderizada e persistida | `AbortError` ignorado sem piscar erro |
| E01-REQ-05 | Busca, filtro `AT`/`NT`, capítulo e salto para versículo | Usuário busca `"sal"` (sem acento), filtra `AT`, escolhe `Salmos` → capítulo `23` → versículo `4` | Fecha sheet, carrega `PSA 23`, rola até `[data-verse-number="4"]` (`behavior: 'auto'` se `prefers-reduced-motion: reduce`) e destaca temporariamente o versículo | Se busca não tiver resultado, mostra aviso amigável em `pt-BR` |
| E01-REQ-05 | Regra de overlay único | Sheet de Referência aberto; usuário toca na pílula de Tradução (ou vice-versa) | Fecha o sheet anterior antes de abrir o novo (zero sheets empilhados) | `Escape` ou clique no backdrop fecha o overlay ativo |
| E01-REQ-09 | Tradução `nt-only` com livro AT ativo | Usuário lê `GEN 1` e seleciona `bible-api:blt` (`nt-only`) | `resolveValidReference` ajusta para `MAT 1`, carrega o capítulo e exibe banner discreto em `pt-BR` com botão `"Trocar tradução"` | Zero erro bloqueante; botão abre o sheet de Tradução |
| E01-REQ-09 | Erro de rede / capítulo indisponível | `loadChapter` rejeita com `AppError` | `ChapterErrorState` exibe mensagem `pt-BR`, botão primário `"Tentar novamente"` e ação secundária `"Trocar tradução"` | `"Trocar tradução"` abre o sheet de Tradução |

</frozen-after-approval>

## Code Map

- `src/features/bible/bible-catalog-service.ts` -- seed estático `STATIC_TRANSLATIONS_SEED` (`PT`/`ES`/`EN` abertas) e `createBibleCatalogService` que mescla `listTranslations()` de `bible-api` e `helloao`, filtra `bookCount >= 27`, deduplica por `id`, agrupa por idioma e expõe `getBooksForTranslation(translationId, signal)`.
- `src/features/bible/ReferenceSheet.tsx` -- overlay bottom-sheet (mobile) / modal centrado (desktop) com 3 passos (`1. Livro`, `2. Capítulo`, `3. Versículo`), busca insensível a acento/caixa, filtros `Todos` / `AT` / `NT`, grade `44×44px` e atalho `"Abrir capítulo inteiro"`.
- `src/features/bible/TranslationSheet.tsx` -- overlay listando traduções agrupadas em `Português`, `Español` e `English`, exibindo subtítulo da fonte (`Bible-API.com` / `helloao.org`), badge `Somente NT` / `Com deuterocanônicos` quando aplicável e check na tradução ativa.
- `src/features/bible/ChapterErrorState.tsx` -- adicionar prop opcional `onOpenTranslations?: () => void` e botão secundário `"Trocar tradução"`.
- `src/features/bible/ChapterView.tsx` -- adicionar prop opcional `jumpedVerse?: number | null` e `notice?: { message: string; onOpenTranslations: () => void }` para destaque do versículo saltado e banner de ajuste de referência.
- `src/features/bible/BibleReaderPage.tsx` -- gerenciar `target` dinâmico (`setTarget`), `catalog` (seed + refresh em background), `books` da tradução ativa, `activeOverlay` (`null | 'reference' | 'translation'`), rolagem/destaque de `jumpedVerse` respeitando `prefers-reduced-motion`, ajuste via `resolveValidReference` e cancelamento via `AbortController`.
- `src/shared/ui/AppShell.tsx` -- habilitar os botões de **Referência** e **Tradução** quando `onOpenReference`/`onOpenTranslations` forem fornecidos (mantendo `Aa` desabilitado até `E02`).
- `src/app/App.tsx` -- instanciar `catalogService`, conectar callbacks de abertura dos sheets entre `AppShell` e `BibleReaderPage` (usando ref/callback simples ou estado elevado de `activeOverlay` no `App`).

## Tasks & Acceptance

**Execution:**
- [x] `src/features/bible/bible-catalog-service.ts` -- implementar `STATIC_TRANSLATIONS_SEED` e `createBibleCatalogService` com merge resiliente das 2 fontes abertas, filtro `bookCount >= 27`, deduplicação, ordenação por idioma e `getBooksForTranslation` -- atende `E01-REQ-03` e `AD-8` mantendo abertura imediata.
- [x] `src/features/bible/ReferenceSheet.tsx`, `src/features/bible/TranslationSheet.tsx` -- criar os dois sheets seguindo `DESIGN.md` e `mockups/key-screens-serena-moderna.html` (alvos ≥ `44×44px`, `Escape` e clique no backdrop fecham, foco visível) -- entrega `E01-REQ-03` e `E01-REQ-05`.
- [x] `src/shared/ui/AppShell.tsx`, `src/features/bible/ChapterErrorState.tsx`, `src/features/bible/ChapterView.tsx`, `src/features/bible/BibleReaderPage.tsx`, `src/app/App.tsx` -- conectar os sheets com regra de overlay único, preservação/ajuste de referência via `resolveValidReference`, aviso `"Trocar tradução"`, salto para versículo respeitando `prefers-reduced-motion` e cancelamento concorrente via `AbortController` -- entrega `E01-REQ-04`, `E01-REQ-05` e `E01-REQ-09`.
- [x] `src/features/bible/__tests__/bible-catalog-service.test.ts`, `src/features/bible/__tests__/BibleNavigation.test.tsx` -- cobrir todas as linhas da matriz I/O (catálogo híbrido, troca PT/ES/EN, concorrência/abort, busca `"sal"` + `AT` + salto para versículo `4`, overlay único, ajuste `nt-only` e botão `"Trocar tradução"` no erro) -- comprova conformidade antes de avançar para `1.3`.

**Acceptance Criteria:**
- E01-REQ-03: WHEN the user opens the translation selector, the reader shall display open translations from `Bible-API.com` and `helloao.org` grouped by `Português`, `Español`, and `English`, excluding any translation with fewer than 27 books.
- E01-REQ-04: WHEN the user selects another translation, the reader shall abort any pending chapter request, reload the active USFM book and chapter in the new translation, and update `biblia_explicada:v1:last-reading`.
- E01-REQ-05: WHEN the user searches a book by name (accent-insensitive), filters `AT`/`NT`, selects a chapter, and taps a verse number, the reader shall close the sheet, load the chapter, scroll to `[data-verse-number="<n>"]` respecting `prefers-reduced-motion`, and highlight the jumped verse.
- E01-REQ-05: WHEN the user opens one header sheet while the other is open, the shell shall close the previous sheet immediately so at most one overlay is visible.
- E01-REQ-09: IF the selected translation lacks the active book/chapter or a provider fails, THEN the reader shall show a `pt-BR` notice or error state with a `"Trocar tradução"` action that opens the translation selector.

## Implementation Notes

## Plan Change Log

## Review Triage Log

Pass 1 (`quick`): 0 high / 1 medium / 3 low / 0 false / 0 maybe-false (1 low deferred).

| Finding | Verdict | Route | Evidence |
| --- | --- | --- | --- |
| `BibleReaderPage.tsx`: `loadChapter` `useEffect` depends on `translations` | medium | patch | `loadCatalog()` returns a new array on merge, triggering abort, skeleton flash, and duplicate `loadChapter` call. Read `translations` via ref in `.then()` and remove it from `loadChapter` deps. |
| `ReferenceSheet.tsx`: verse grid defaults to `1..50` for non-current chapters | low | defer | No per-chapter verse count exists before loading a chapter; adding a 1,189-chapter table or prefetching on step transition exceeds this story's scope. |
| `BibleReaderPage.tsx`: duplicate `getBooksForTranslation` call on translation switch | low | patch | `handleSelectTranslation` fetches books and updates `target.translationId`, triggering the `useEffect` to fetch the same translation again; track last-fetched translation ID in a ref. |
| `BibleReaderPage.tsx`: initial `books` ignores initial translation scope | low | patch | `useState(() => getBooksForScope('full'))` ignores `nt-only`/`with-deutero` translations restored from `last-reading`; derive initial scope from seed catalog. |

## Design Notes

- **Estado do overlay único em `App.tsx`:** elevar `activeOverlay: 'none' | 'reference' | 'translation'` para `App.tsx` e passar para `AppShell` + `BibleReaderPage` evita acoplar `AppShell` à lógica bíblica e garante que trocar entre abas (`Bíblia` / `Liturgia`) ou tocar no outro botão do cabeçalho sempre feche o sheet anterior imediatamente.
- **Busca sem acento:** usar `str.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()` para que `"genesis"`, `"sal"`, `"joao"` e `"canticos"` encontrem os livros esperados.
- **Destaque de versículo:** usar `scrollIntoView({ behavior: prefersReduced ? 'auto' : 'smooth', block: 'center' })` com fallback seguro caso `jsdom` não implemente `scrollIntoView` (testando via spy quando disponível).

## Verification

**Commands:**
- `npm run typecheck` -- expected: exit code 0
- `npm run lint` -- expected: exit code 0
- `npm test` -- expected: exit code 0 (todas as suítes Vitest incluindo `bible-catalog-service.test.ts` e `BibleNavigation.test.tsx`)
- `npm run build` -- expected: exit code 0
