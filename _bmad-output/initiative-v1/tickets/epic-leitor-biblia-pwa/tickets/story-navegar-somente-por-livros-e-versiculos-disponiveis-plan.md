---
title: 'Navegar somente por livros e versículos disponíveis'
type: feature
ticket: 5
created: '2026-12-22'
status: built
baseline_revision: '839c992652f9c892ada1e80026f98d36ca022c41'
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

**Traces:** E01-REQ-03, E01-REQ-05, E01-REQ-09, OKR-1, OKR-4, INV-1

**Problem:** O escopo de traduções ainda é inferido por contagem numérica (e `por_bsl` no seed declara `81`/`with-deutero` quando a API oficial retorna `66`/`full`), falhas em `getBooks` caem silenciosamente para o cânon completo de 66 livros, e `ReferenceSheet` usa grade fixa `1..50` para capítulos não carregados em vez de refletir os versículos reais de `Passage.verses`.

**Approach:** Implementar `deriveTranslationScope(books)` baseado em IDs USFM reais no domínio (`src/domain/bible/`), adicionar `'partial'` a `TranslationScope`, corrigir `por_bsl` no seed para `66`/`full`, propagar `AppError` sem fallback de cânon em `bible-api`, `helloao`, `BibleCatalogService` e `resolveValidReference`, ligar recuperação `pt-BR` em `BibleReaderPage` quando `getBooks` falhar, e atualizar `ReferenceSheet` para exibir apenas os versículos presentes em `Passage.verses` (ou aviso não bloqueante quando o versículo solicitado estiver ausente).

## Boundaries & Constraints

**Always:**
- `INV-1` (Licenciamento aberto de textos): preservar integralmente a filtragem *fail-closed* de licenças e exibição de atribuição entregue na história `1.4`.
- Proibir fallback para o cânon completo de 66 livros quando `translationId` for desconhecido, o provider faltar ou `getBooks` falhar/retornar vazio.
- Proibir grade fixa arbitrária de versículos (`1..50`): oferecer exclusivamente números presentes em `Passage.verses` quando o capítulo estiver carregado.
- Manter textos visíveis em `pt-BR`, tokens `:root` e alvos interativos `>= 44×44px` (`DESIGN.md`).

**Never:**
- Alterar regras de `evaluateTranslationLicense`, `sanitizeLicenseUrl` ou créditos de atribuição da história `1.4`.
- Introduzir controles de `E02`–`E04` ou pré-carregar tabela estática gigante de 1.189 capítulos.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| E01-REQ-03 | `deriveTranslationScope` por IDs USFM | 66 proto (`full`), 66 proto + deuteros (`with-deutero`), 27 NT (`nt-only`), subconjunto incompleto ex. 30 livros ou 65 proto (`partial`) | Retorna o escopo derivado exatamente dos IDs USFM presentes | Lista vazia retorna `'partial'` |
| E01-REQ-03 | Metadados do seed `helloao:por_bsl` | `STATIC_TRANSLATIONS_SEED` | `por_bsl` possui `bookCount: 66` e `scope: 'full'` | Sem erro |
| E01-REQ-09 | Falha ao consultar livros | `translationId` desconhecido, provider ausente, `getBooks` rejeitando ou retornando `[]` | Propaga `AppError` (`NOT_FOUND` ou `UNAVAILABLE`) sem retornar cânon completo de 66 livros | `resolveValidReference([], ...)` lança `AppError('UNAVAILABLE')` |
| E01-REQ-09 | Recuperação na UI quando `getBooks` falha | `getBooksForTranslation` rejeita com `AppError` | `BibleReaderPage` exibe `ChapterErrorState` em `pt-BR` com `"Tentar novamente"` e `"Trocar tradução"` | `"Tentar novamente"` refaz consulta de livros; `"Trocar tradução"` abre `TranslationSheet` |
| E01-REQ-05 | Versículos existentes (`< 50` e `> 50`) | Capítulo carregado com 6 versículos ou 176 versículos (ex.: Salmos 119) | `ReferenceSheet` oferece exatamente os números presentes em `Passage.verses` | Sem erro |
| E01-REQ-05 | Capítulo ainda não carregado | Usuário seleciona outro livro/capítulo no `ReferenceSheet` antes de carregá-lo | `ReferenceSheet` não exibe botões de versículo; mantém `"Abrir capítulo inteiro"` e orientação `pt-BR` | Sem erro |
| E01-REQ-05 | Versículo ausente após carregamento | Usuário solicita versículo `99` em capítulo com 6 versículos | Capítulo permanece visível com aviso não bloqueante em `pt-BR` e sem `data-jumped` inválido | Aviso inclui opção `"Trocar tradução"` quando disponível |

</frozen-after-approval>

## Code Map

- `src/domain/bible/types.ts` -- adicionar `'partial'` ao tipo `TranslationScope`.
- `src/domain/bible/helpers.ts` & `src/domain/bible/index.ts` -- implementar e exportar `deriveTranslationScope(books)` baseado em IDs USFM reais; atualizar `resolveValidReference` para lançar `AppError('UNAVAILABLE')` quando `books` estiver vazio.
- `src/domain/bible/books.ts` -- garantir tipagem exaustiva de `getBooksForScope` para `'partial'` (retornando `[]`, nunca cânon completo).
- `src/adapters/bible-api/bible-api-provider.ts` -- em `getBooks`, validar `rawTranslationId` contra `KNOWN_LANGUAGE_BY_ID` (mapa de traduções conhecidas e verificadas) e lançar `AppError('NOT_FOUND')` para IDs desconhecidos em vez de assumir `'full'`.
- `src/adapters/helloao/helloao-provider.ts` -- em `listTranslations`, classificar `scope` usando `27` → `'nt-only'`, `> 66` → `'with-deutero'`, `66` → `'full'`, demais → `'partial'`; em `getBooks`, lançar `AppError('UNAVAILABLE')` se a lista retornada estiver vazia.
- `src/features/bible/bible-catalog-service.ts` -- corrigir `helloao:por_bsl` no `STATIC_TRANSLATIONS_SEED` para `bookCount: 66` e `scope: 'full'`; em `getBooksForTranslation`, remover todo fallback para `getBooksForScope`, propagando `AppError('NOT_FOUND' | 'UNAVAILABLE')` (e mantendo `AbortError` intacto).
- `src/features/bible/ReferenceSheet.tsx` -- substituir `currentVerseCount` + `DEFAULT_VERSE_GRID_COUNT = 50` por `availableVerseNumbers?: readonly number[]`, exibindo exatamente os versículos carregados ou aviso amigável quando o capítulo ainda não foi carregado.
- `src/features/bible/TranslationSheet.tsx` -- exibir badge `Catálogo parcial` quando `translation.scope === 'partial'`.
- `src/features/bible/BibleReaderPage.tsx` -- tratar erro de `getBooksForTranslation` com estado de recuperação (`ChapterErrorState` com retry de livros e `Trocar tradução`), passar `availableVerseNumbers` do `state.passage.verses` apenas quando livro/capítulo coincidirem, e exibir aviso não bloqueante `pt-BR` quando `jumpedVerse` não existir em `state.passage.verses`.
- Testes: `src/domain/bible/__tests__/bible-domain.test.ts`, `src/adapters/bible-api/__tests__/bible-api-provider.test.ts`, `src/adapters/helloao/__tests__/helloao-provider.test.ts`, `src/features/bible/__tests__/bible-catalog-service.test.ts`, `src/features/bible/__tests__/BibleNavigation.test.tsx`.

## Tasks & Acceptance

**Execution:**
- [x] `src/domain/bible/types.ts`, `src/domain/bible/books.ts`, `src/domain/bible/helpers.ts`, `src/domain/bible/index.ts` -- adicionar `'partial'` a `TranslationScope`, implementar `deriveTranslationScope` por IDs USFM e atualizar `resolveValidReference` para lançar `AppError('UNAVAILABLE')` em lista vazia -- fecha o contrato de escopo seguro em `contract.yaml`.
- [x] `src/adapters/bible-api/bible-api-provider.ts`, `src/adapters/helloao/helloao-provider.ts`, `src/features/bible/bible-catalog-service.ts` -- corrigir `por_bsl` (`66`/`full`), classificar escopo parcial e eliminar fallbacks para cânon completo em `getBooks` e `getBooksForTranslation` propagando `AppError` -- impede oferta de livros inexistentes (`E01-REQ-03`, `E01-REQ-09`).
- [x] `src/features/bible/ReferenceSheet.tsx`, `src/features/bible/TranslationSheet.tsx`, `src/features/bible/BibleReaderPage.tsx` -- remover grade fixa `1..50`, listar apenas `Passage.verses` quando carregado, exibir badge `Catálogo parcial`, mostrar `ChapterErrorState` em erro de `getBooks` e aviso não bloqueante em versículo ausente -- cumpre `E01-REQ-05` e `E01-REQ-09` na UI.
- [x] `src/domain/bible/__tests__/bible-domain.test.ts`, `src/adapters/bible-api/__tests__/bible-api-provider.test.ts`, `src/adapters/helloao/__tests__/helloao-provider.test.ts`, `src/features/bible/__tests__/bible-catalog-service.test.ts`, `src/features/bible/__tests__/BibleNavigation.test.tsx` -- adicionar testes cobrindo todas as linhas da matriz I/O -- garante regressão zero.

**Acceptance Criteria:**
- E01-REQ-03: WHEN a provider returns a book list, the catalog service shall derive translation scope from actual USFM book IDs (`full`, `nt-only`, `with-deutero`, or `partial`), and `STATIC_TRANSLATIONS_SEED` shall report `helloao:por_bsl` with `66` books and `full` scope.
- E01-REQ-09: IF a translation is unknown or its book lookup fails or returns empty, THEN the service shall raise `AppError` without substituting the full canon, and the reader shall show `pt-BR` recovery with retry or translation switch.
- E01-REQ-05: WHEN chapter data is loaded, `ReferenceSheet` shall offer only verse numbers present in `Passage.verses`; WHEN chapter data is unavailable, it shall not offer verse numbers before loading; IF a requested verse is absent after loading, the reader shall keep the chapter visible with a non-blocking `pt-BR` notice.
- OKR-1 / OKR-4: Checklist manual de homologação na PWA instalada em celular real (3 capítulos PT/ES/EN em 4G e Wi-Fi, sem overflow/zoom, carga ≤ 3s, retorno em cache ≤ 500ms) documentado para confirmação final do responsável.

## Implementation Notes

## Plan Change Log

## Review Triage Log

Pass 1 (`quick`): 1 high / 2 medium / 2 low / 1 false / 0 maybe-false (0 deferred).

| Finding | Verdict | Route | Evidence |
| --- | --- | --- | --- |
| `src/features/bible/bible-catalog-service.ts`: `deriveTranslationScope` não era chamado em produção | medium | patch | `getBooksForTranslation` agora deriva e atualiza `scope`/`bookCount` em `cachedCatalog` e preserva via `derivedByTranslationId` após `loadCatalog()`; teste adicionado em `bible-catalog-service.test.ts`. |
| `src/features/bible/BibleReaderPage.tsx`: fallback inicial `?? 'full'` e `applyWithBooks` sem guarda para `partial` | high | patch | Inicializa `books` como `[]` quando `catalogService` está presente e a tradução não está no seed; `applyWithBooks` captura lista vazia/`AppError` exibindo `booksError`; teste adicionado em `BibleNavigation.test.tsx`. |
| `src/features/bible/ChapterView.tsx` & `BibleReaderPage.tsx`: `notice` descartado sem `onOpenTranslations` | low | patch | `ChapterNotice.onOpenTranslations` tornou-se opcional e `ChapterView` exibe o aviso mesmo sem o botão; teste adicionado em `BibleNavigation.test.tsx`. |
| `src/features/bible/BibleReaderPage.tsx`: falta checar `translationId` em `jumpedVerse` e `availableVerseNumbers` | medium | patch | Adicionada verificação `state.passage.translationId === target.translationId` em ambos os pontos. |
| `src/features/bible/BibleReaderPage.tsx`: `loadChapter` disparava com `booksError` ativo | low | patch | `loadChapter` retorna cedo quando `booksError` está ativo; teste adicionado em `BibleNavigation.test.tsx`. |
| Plano sem registro de execução do checklist manual HITL (`OKR-1`/`OKR-4`) | false | reject | Achado apenas sobre seções do plano (checklist manual HITL é etapa humana pós-implementação, não defeito de código). |

## Design Notes

- **`deriveTranslationScope(books)`:** compara o `Set` de `book.id` com os 66 protocanônicos (`canon === 'proto'`), os 7 deuterocanônicos (`canon === 'deutero'`) e os 27 do NT (`testament === 'NT'`). Se todos os 66 proto estão presentes: retorna `'with-deutero'` se houver `>= 1` deutero, senão `'full'`. Caso contrário, se contiver exatamente os 27 livros do NT (sem livros do AT): `'nt-only'`. Qualquer outro conjunto (inclusive vazio): `'partial'`.
- **Erro de `getBooks` na UI:** usar estado `booksError: string | null` em `BibleReaderPage.tsx`. Quando `booksError` estiver ativo e não houver carregamento de capítulo em andamento (ou no próprio fluxo de erro), renderizar `ChapterErrorState` com `onRetry` disparando `setBooksReloadCount(c => c + 1)` e `onOpenTranslations`. Ao trocar de tradução, se `getBooksForTranslation` falhar, limpar o erro anterior ao tentar novamente e exibir `ChapterErrorState` sem assumir o cânon de 66 livros.
- **Versículo ausente:** no `useEffect` de `jumpedVerse` em `BibleReaderPage.tsx`, quando `state.status === 'ready'` e `state.passage.bookId === target.bookId && state.passage.chapter === target.chapter`, se `state.passage.verses.some(v => v.number === jumpedVerse)` for falso, não rolar/destacar — definir `notice` com `"O versículo ${jumpedVerse} não está disponível neste capítulo desta tradução."` e limpar `jumpedVerse`.

## Verification

**Commands:**
- `npm run typecheck` -- expected: exit code 0
- `npm run lint` -- expected: exit code 0
- `npm test` -- expected: exit code 0 (todas as suítes Vitest passando)
- `npm run build` -- expected: exit code 0

**Manual checks (if no CLI):**
- Checklist HITL (`OKR-1`, `OKR-4`, `INV-1`): abrir a PWA instalada no celular sem mocks, ler 3 capítulos (PT, ES, EN) em 4G e Wi-Fi verificando ausência de overflow/zoom manual, apenas traduções abertas verificadas, carga inicial ≤ 3s e retorno em cache ≤ 500ms.
