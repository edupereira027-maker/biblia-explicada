---
title: 'Expor o acervo deuterocanônico Pe. Matos Soares (1956) no leitor da Bíblia'
type: feature
ticket: '3'
created: '2026-12-29'
status: built
baseline_revision: '5ca5f5a99914f926351c933f14ed37d8da6e5c02'
route: full
route_source: auto
risk: low
review: quick
review_source: pinned
lenses_ran:
  - quick
review_loop_iteration: 0
context:
  - _bmad-output/initiative-v1/solution-design-api-bible-ntlh-e-matos-soares/solution-design-api-bible-ntlh-e-matos-soares.md
  - _bmad-output/initiative-v1/arch-spine-biblia-explicada-v1/arch-spine-biblia-explicada-v1.md
  - _bmad-output/initiative-v1/ux-system-biblia-explicada-v1/DESIGN.md
  - _bmad-output/initiative-v1/ux-system-biblia-explicada-v1/EXPERIENCE.md
  - _bmad-output/initiative-v1/ux-system-biblia-explicada-v1/mockups/key-screens-serena-moderna.html
  - _bmad-output/initiative-v1/tickets/epic-leitor-biblia-pwa/arch-epic-leitor-biblia-pwa/contract.yaml
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Traces:** E05-REQ-13, E05-REQ-14, E05-REQ-15, INV-1, OKR-1

**Problem:** O acervo deuterocanônico local Pe. Matos Soares (1956) já serve a Liturgia Diária, mas ainda é excluído do catálogo e do seletor do leitor da Bíblia.

**Approach:** Registrar `LocalPdBibleProvider` no catálogo e no leitor bíblico, liberar `local-pd` no catálogo sem exigir `MIN_TRANSLATION_BOOKS` (mantendo ≥ 27 livros e filtro estrito de licenças para fontes externas), exibir sua atribuição editorial CC0 no seletor e no rodapé, e carregar os 7 livros sob demanda sem chamadas externas.

## Boundaries & Constraints

**Always:**
- `INV-1`: Validar `local-pd` via `evaluateTranslationLicense` em modo fail-closed.
- Manter `MIN_TRANSLATION_BOOKS = 27` e filtros estritos de licença para `bible-api`, `helloao` e `api-bible`.
- Manter os 7 JSONs estáticos fora do bundle JS inicial (`AD-3`) e preservar o fallback deuterocanônico da Liturgia (`5.1`/`5.2`).
- Impedir que provedores remotos injetem entradas com `source: 'local-pd'`.

**Never:**
- Não incluir os 7 JSONs no bundle JS inicial.
- Não alterar as regras do calendário litúrgico (`AD-12`) nem `liturgy-service.ts`.
- Não relaxar `MIN_TRANSLATION_BOOKS` nem as regras de licença para fontes externas.
- Não alterar o comportamento de crédito oculto para traduções `bible-api`/`helloao` em Domínio Público.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| E05-REQ-13, INV-1 | Listagem no seletor | `BibleCatalogService.loadCatalog()` com `providers['local-pd']` (mesmo com provedores remotos offline) | Lista `local-pd:matos-soares` em Português após traduções PT completas, identificada como `Domínio público local`, com `CC0 1.0` e atribuição visível sem exigir 27 livros | Provedores remotos offline não impedem `local-pd`; `local-pd` com licença restritiva ou injetada por provedor remoto é descartada |
| E05-REQ-14 | Escopo de livros e ajuste de referência | Usuário seleciona `local-pd:matos-soares` estando em `JHN 1` (na Bíblia ou vindo da Liturgia) e abre `ReferenceSheet` | `ReferenceSheet` lista exclusivamente os 7 livros (`TOB`, `JDT`, `WIS`, `SIR`, `BAR`, `1MA`, `2MA`); referência ajusta para `TOB 1` com aviso sem flash de erro `NOT_FOUND` | Sem erro |
| E05-REQ-15, OKR-1 | Leitura local offline | Usuário abre capítulo de um dos 7 livros em `local-pd:matos-soares` com APIs externas bloqueadas | Capítulo renderiza a partir de `/pd-bible/pt/{BOOK_ID}.json` / `pd-bible-pt-v2` com atribuição no rodapé e 0 chamadas externas; escolha persiste em `active-translation` | Asset corrompido propaga `AppError('PARSE_ERROR')` |
| E05-REQ-13, INV-1 | Proteção de fontes externas | Tradução externa (`bible-api`/`helloao`/`api-bible`) com `< 27` livros ou licença restritiva | Excluída do catálogo como antes | Fail-closed |

</frozen-after-approval>

## Code Map

- `src/app/App.tsx` -- Instanciar `defaultLocalPdProvider` com `useMemo`, incluí-lo em `defaultProviders['local-pd']` e reutilizá-lo em `defaultLiturgyService`.
- `src/adapters/pd-local/local-pd-bible-provider.ts` -- Incluir `attribution: asset.attribution || MATOS_SOARES_ATTRIBUTION` no `Passage` retornado por `getChapter`.
- `src/features/bible/bible-catalog-service.ts` -- Liberar `local-pd` em `normalizeEligibleTranslation` (`bookCount >= 1`, licença fail-closed, preservando `attribution`), `mergeTranslations`, `loadCatalog` (filtrando `item.source === provider.source`) e `getPortuguesePriorityRank` (`local-pd` rank `3`). Manter `STATIC_TRANSLATIONS_SEED` intacto.
- `src/features/bible/bible-reader-service.ts` -- Remover o bloqueio `source === 'local-pd'` em `readActiveTranslation` e `saveActiveTranslation`.
- `src/features/bible/BibleReaderPage.tsx` -- Adicionar `'matos-soares': 'Matos Soares'` e sufixo `'PT'` em `formatHeaderTranslation`; guardar `loadChapter` com `if (booksError || (catalogService && books.length === 0)) return;`.
- `src/features/bible/TranslationSheet.tsx` -- Exibir `attributionCredit` também quando `translation.source === 'local-pd' && Boolean(translation.attribution?.trim())`.
- Testes: `src/adapters/pd-local/__tests__/local-pd-bible-provider.test.ts`, `src/features/bible/__tests__/bible-catalog-service.test.ts`, `src/features/bible/__tests__/bible-reader-service.test.ts`, `src/features/bible/__tests__/BibleNavigation.test.tsx`, `src/features/liturgy/__tests__/liturgy-service.test.ts`, `e2e/pwa-reader.spec.ts`.
- Não alterar: `liturgy-service.ts`, `local-ordo-liturgy-provider.ts`, `ordo.ts`.

## Tasks & Acceptance

**Execution:**
- [x] `src/app/App.tsx` -- Instanciar `const defaultLocalPdProvider = useMemo(() => new LocalPdBibleProvider(), []);`, registrar `'local-pd': defaultLocalPdProvider` em `defaultProviders` e reutilizá-lo em `defaultLiturgyService` -- `E05-REQ-13`, `E05-REQ-15`.
- [x] `src/adapters/pd-local/local-pd-bible-provider.ts` -- Retornar `attribution: asset.attribution || MATOS_SOARES_ATTRIBUTION` no `Passage` de `getChapter` -- `E05-REQ-15`, `INV-1`.
- [x] `src/features/bible/bible-catalog-service.ts` -- Aceitar `local-pd` em `normalizeEligibleTranslation` (sem exigir 27 livros, mantendo `bookCount >= 1`, `evaluateTranslationLicense` fail-closed e `attribution` preservada), em `mergeTranslations` e em `loadCatalog` (filtrando `item.source === provider.source`); atribuir rank `3` para `local-pd` em `getPortuguesePriorityRank` -- `E05-REQ-13`, `INV-1`.
- [x] `src/features/bible/bible-reader-service.ts` -- Permitir persistir e ler `local-pd:matos-soares` em `readActiveTranslation`/`saveActiveTranslation` -- `E05-REQ-15`.
- [x] `src/features/bible/BibleReaderPage.tsx` -- Adicionar rótulo `'matos-soares': 'Matos Soares'` e sufixo `'PT'` em `formatHeaderTranslation`; aguardar `getBooksForTranslation` (`if (booksError || (catalogService && books.length === 0)) return;`) antes de disparar `loadChapter` -- `E05-REQ-14`, `E05-REQ-15`.
- [x] `src/features/bible/TranslationSheet.tsx` -- Exibir `attributionCredit` quando `translation.requiresAttribution || (translation.source === 'local-pd' && Boolean(translation.attribution?.trim()))` -- `E05-REQ-13`, `INV-1`.
- [x] Testes unitários, integração e E2E (`local-pd-bible-provider.test.ts`, `bible-catalog-service.test.ts`, `bible-reader-service.test.ts`, `BibleNavigation.test.tsx`, `liturgy-service.test.ts`, `e2e/pwa-reader.spec.ts`) -- Cobrir matriz I/O completa, spoofing/licença, 7 livros no `ReferenceSheet`, fallback na Liturgia a partir de `local-pd:matos-soares` e leitura offline E2E sem chamadas externas -- Prova todos os critérios.

**Acceptance Criteria:**
- E05-REQ-13: WHEN the user opens the Bible translation selector, `local-pd:matos-soares` shall appear in Portuguese after full PT translations, identified as `Domínio público local` with `CC0 1.0` and visible attribution, without requiring 27 books.
- E05-REQ-14: WHEN the user selects Pe. Matos Soares (1956) in the Bible reader, `ReferenceSheet` shall display only the seven deuterocanonical books (`TOB`, `JDT`, `WIS`, `SIR`, `BAR`, `1MA`, `2MA`) and adjust out-of-scope references without flashing a `NOT_FOUND` error.
- E05-REQ-15 (OKR-1): WHEN the user opens a Pe. Matos Soares (1956) chapter in the Bible reader with external network requests blocked, `LocalPdBibleProvider` shall render the chapter from local JSON/cache `pd-bible-pt-v2` with footer attribution and zero external calls.
- INV-1: External providers (`bible-api`, `helloao`, `api-bible`) shall remain fail-closed (`>= 27` books, license checks) and shall not be able to inject `local-pd` entries.

## Implementation Notes

- Instância única de `LocalPdBibleProvider` compartilhada entre `defaultProviders['local-pd']` e `defaultLiturgyService` em `src/app/App.tsx`.
- `bible-catalog-service.ts` expõe `local-pd` sem exigir 27 livros (`bookCount >= 1`, licença fail-closed, `attribution` preservada, rank `3` após PT completas) e filtra `item.source === provider.source` em `loadCatalog` contra spoofing remoto.
- `bible-reader-service.ts` persiste `local-pd:matos-soares` em `active-translation`; `BibleReaderPage.tsx` aguarda `getBooksForTranslation` antes de `loadChapter` quando `catalogService && books.length === 0`, evitando flash `NOT_FOUND`.
- Verificações verdes: `typecheck`, `lint`, `build` (7 JSONs em `dist/pd-bible/pt/`, 0 vazamento no bundle JS), `npm test` (32 arquivos, 202/202 testes passando — incluindo fixtures locais reais da NTLH de `5.2`!).
- Patches pós-revisão (`quick`): os 4 achados válidos (`medium=2, low=2`, 1 `false`) foram corrigidos (licença `CC0 1.0` no rodapé de `ChapterView` antes do catálogo, validação de prefixo `id`/`source` em `bible-catalog-service.ts`, alinhamento `SHORT_TRANSLATION_LABELS['matos-soares'] = 'Matos Soares (PD)'`, descrição de teste em `bible-catalog-service.test.ts`), além do mock de `**/api/bible/translations*` em `e2e/preferences.spec.ts` para isolar de `.env.local`; verificações finais 100% verdes (`typecheck`, `lint`, `build`, `npm test` 32/32 arquivos / 202 testes, `npm run test:e2e` 6/6 testes).

## Plan Change Log

## Review Triage Log

### Pass 1 (quick) — verdicts: high=0, medium=2, low=2, false=1, maybe-false=0

| Location | Verdict | Route | Evidence & Action |
|----------|---------|-------|-------------------|
| `src/features/bible/ChapterView.tsx:40-47` | `medium` | `patch` | Confirmed: when `translation === null` on cold reload with `local-pd:matos-soares`, `licenseLabel` falls back to `API_BIBLE_LICENSE_LABEL` (`'Licenciada via API.Bible'`). Patch: derive fallback `licenseLabel` from `parseTranslationId(passage.translationId).source` (`'api-bible'` → `API_BIBLE_LICENSE_LABEL`, `'local-pd'` → `'CC0 1.0'`, else `'Fonte aberta'`) and assert no `'Licenciada via API.Bible'` in tests. |
| `src/features/bible/bible-catalog-service.ts:214-233,427-432` | `medium` | `patch` | Confirmed: `loadCatalog` checks `item.source === provider.source` without checking that `item.id`'s namespace prefix matches `item.source`. Patch: validate `isValidTranslationId(item.id) && parseTranslationId(item.id).source === item.source` in `normalizeEligibleTranslation` (and cover in `bible-catalog-service.test.ts`). |
| `src/features/bible/BibleReaderPage.tsx:31` | `low` | `patch` | Confirmed: `SHORT_TRANSLATION_LABELS['matos-soares']` is `'Matos Soares'` while `LocalPdBibleProvider` returns `shortName: 'Matos Soares (PD)'`, causing header flicker pre/post catalog. Patch: align to `'Matos Soares (PD)'` and update test. |
| `src/features/bible/__tests__/bible-catalog-service.test.ts:334` | `low` | `patch` | Confirmed: test description still says `excluindo api-bible sem copyright e local-pd`, contradicting `E05-REQ-13` (it only passed because `api-bible` tried to emit `local-pd`). Patch: update description to clarify rejecting `local-pd` injected by `api-bible`. |
| `e2e/pwa-reader.spec.ts:553-556` | `false` | reject | `App.tsx` performs catalog hydration on mount independently of `LocalPdBibleProvider.getChapter`; chapter loading itself makes 0 external requests, satisfying `E05-REQ-15`. |

## Verification

**Commands:**
- `npm run typecheck` -- expected: 0 erros
- `npm run lint` -- expected: 0 erros
- `npm run build` -- expected: build limpo com os 7 JSONs em `dist/pd-bible/pt/` fora de `dist/assets/*.js`
- `npm test` -- expected: 100% verde cobrindo todos os cenários da matriz I/O
- `npm run test:e2e` -- expected: todos os testes Playwright passando, incluindo leitura offline de Pe. Matos Soares na Bíblia sem requisições externas
