---
title: 'Substituir o acervo deuterocanônico local por Pe. Matos Soares (1956)'
type: feature
ticket: '1'
created: '2026-12-29'
status: built
baseline_revision: 'ac12c39379489735803f1a29354a15ef4b726c96'
route: full
route_source: auto
risk: medium
review: quick
review_source: pinned
lenses_ran:
  - quick
review_loop_iteration: 0
context:
  - _bmad-output/initiative-v1/solution-design-api-bible-ntlh-e-matos-soares/solution-design-api-bible-ntlh-e-matos-soares.md
  - _bmad-output/initiative-v1/arch-spine-biblia-explicada-v1/arch-spine-biblia-explicada-v1.md
  - _bmad-output/initiative-v1/tickets/epic-leitor-biblia-pwa/arch-epic-leitor-biblia-pwa/contract.yaml
  - _bmad-output/initiative-v1/tickets/epic-liturgia-diaria/arch-epic-liturgia-diaria/contract.yaml
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Traces:** E05-REQ-01, E05-REQ-02, E05-REQ-03, E05-REQ-04, INV-1, OKR-1, OKR-3, OKR-4

**Problem:** O acervo deuterocanônico local (`public/pd-bible/pt/`) usa a Bíblia Figueiredo (séc. XVIII) com linguagem arcaica, e `LocalPdBibleProvider` filtra versículos inválidos silenciosamente em vez de rejeitar assets corrompidos.

**Approach:** Substituir os 7 JSONs estáticos por Pe. Matos Soares de `bibliacatolica/biblia` (`CC0-1.0`, 0 lacunas nas 65 leituras do lecionário) com normalização determinística AO90 no script de ingestão, endurecer a validação de schema/versículos no script e no provedor local, atualizar atribuição na Liturgia e versionar o cache Workbox para `pd-bible-pt-v2`.

**Decision (Open Question #1):** Fonte aprovada: `bibliacatolica/biblia` (`CC0-1.0`, `https://creativecommons.org/publicdomain/zero/1.0/`) + normalização determinística AO90 em `scripts/fetch-pd-deutero.mjs`.

## Boundaries & Constraints

**Always:**
- `INV-1`: Usar exclusivamente `bibliacatolica/biblia` (`CC0-1.0`) com licença e atribuição editorial (`Bíblia Sagrada — Tradução Pe. Matos Soares (Domínio público / CC0, via bibliacatolica/biblia, ortografia AO90)`) visíveis na Liturgia.
- Preservar os 7 códigos USFM (`TOB`, `JDT`, `WIS`, `SIR`, `BAR`, `1MA`, `2MA`), lazy-load fora do bundle inicial (`AD-3`), schema JSON v1 e regras do calendário BR (`AD-12`).

**Never:**
- Não expor `local-pd:matos-soares` no seletor da Bíblia (escopo `5.3`).
- Não implementar `/api/bible/*`, `ApiBibleProvider`, NTLH ou seletor de tradução na Liturgia (escopo `5.2`).
- Não silenciar versículos inválidos/duplicados; rejeitar com `AppError('PARSE_ERROR')`.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| E05-REQ-01, OKR-1 | Lazy-load dos 7 livros | `getChapter('matos-soares', bookId, ch)` (`TOB`..`2MA`) | Carrega `/pd-bible/pt/{BOOK_ID}.json` sob demanda com cache/dedup e retorna `Passage` (`local-pd:matos-soares`) | Sem erro |
| E05-REQ-02, OKR-3 | Fallback litúrgico PT | `LiturgyService.loadDay` em data deuterocanônica (`WIS`/`SIR`/`TOB`) | Recorta versículos exatos do lecionário em Pe. Matos Soares, `usedFallbackPd: true`, atribuição CC0 na `LiturgyPage` | Propaga `AppError` do `localPdProvider` |
| E05-REQ-03, OKR-4 | Cache PWA versionado | `WORKBOX_RUNTIME_CACHE_RULES.pdBiblePt` e `dist/sw.js` | `CacheFirst` com `cacheName: 'pd-bible-pt-v2'` (invalida `pd-bible-pt-v1`) | Sem erro |
| E05-REQ-04 | Schema/licença inválidos | JSON malformado, `version !== 1`, `translationId` incorreto, `language !== 'pt'`, licença/atribuição vazia, `chapters` vazio | Rejeita antes de cachear | `AppError('PARSE_ERROR', retryable: false)` |
| E05-REQ-04 | Capítulo/versículo corrompido | Capítulo vazio, `number < 1`/não-inteiro, `text` vazio ou versículo duplicado | Rejeita o asset sem truncar texto | `AppError('PARSE_ERROR', retryable: false)` |
| E05-REQ-01, INV-1 | ID ou livro desconhecido | `rawTranslationId !== 'matos-soares'` ou livro protocanônico (`GEN`) | Rejeita sem `fetch` | `AppError('NOT_FOUND', retryable: false)` |

</frozen-after-approval>

## Code Map

- `scripts/fetch-pd-deutero.mjs` -- Ingestão de `bibliacatolica/biblia` (`biblia-matos-soares-completa.json`), normalização pura `normalizeOrthographyAo90`, validação de capítulos/versículos e cobertura das 65 leituras em `src/adapters/liturgy/lectionary/*.json`, gravando `public/pd-bible/pt/{BOOK_ID}.json`.
- `public/pd-bible/pt/{TOB,JDT,WIS,SIR,BAR,1MA,2MA}.json` -- 7 assets estáticos lazy-loaded regerados.
- `src/adapters/pd-local/local-pd-bible-provider.ts` -- Migrar `FIGUEIREDO_*` → `MATOS_SOARES_*` (`local-pd:matos-soares`, `CC0-1.0`, `requiresAttribution: false`, `attribution` preenchida); validar asset completo (metadados + `evaluateTranslationLicense` + todos capítulos/versículos) em `fetchBookAsset`. Reusar `inFlight`, `AbortSignal` e `CANONICAL_BIBLE_BOOKS`.
- `src/features/liturgy/liturgy-service.ts` -- Importar `MATOS_SOARES_RAW_ID` e `MATOS_SOARES_ATTRIBUTION` de `local-pd-bible-provider.ts` no lugar das constantes locais.
- `src/features/liturgy/LiturgyPage.tsx` -- Linha 496: trocar `Fonte aberta (CC-BY-4.0):` hardcoded por `Fonte aberta:` (atribuição já informa `Domínio público / CC0`).
- `src/app/pwa-config.ts` -- Trocar `pd-bible-pt-v1` → `pd-bible-pt-v2`.
- Testes: `src/adapters/pd-local/__tests__/local-pd-bible-provider.test.ts`, `src/features/liturgy/__tests__/liturgy-service.test.ts`, `src/features/liturgy/__tests__/LiturgyPage.test.tsx`, `src/app/__tests__/pwa-config.test.ts`, `e2e/liturgy.spec.ts`.
- Não alterar: `local-ordo-liturgy-provider.ts`, `ordo.ts`, `bible-catalog-service.ts`, `App.tsx`.

## Tasks & Acceptance

**Execution:**
- [x] `scripts/fetch-pd-deutero.mjs` -- Atualizar ingestão para `bibliacatolica/biblia` (`CC0-1.0`), implementar `normalizeOrthographyAo90` e validação estrita (capítulos canônicos, unicidade de versículos e 65 recortes litúrgicos) e regerar `public/pd-bible/pt/*.json` -- `E05-REQ-01`, `E05-REQ-04`, `INV-1`.
- [x] `src/adapters/pd-local/local-pd-bible-provider.ts` -- Migrar constantes para `MATOS_SOARES_*` e validar schema/licença/versículos fail-fast com `AppError('PARSE_ERROR')` -- `E05-REQ-01`, `E05-REQ-04`, `INV-1`.
- [x] `src/features/liturgy/liturgy-service.ts` e `src/features/liturgy/LiturgyPage.tsx` -- Reusar constantes `MATOS_SOARES_*` e remover `CC-BY-4.0` hardcoded na exibição de atribuição -- `E05-REQ-02`, `OKR-3`, `INV-1`.
- [x] `src/app/pwa-config.ts` -- Atualizar `cacheName` de `pdBiblePt` para `'pd-bible-pt-v2'` -- `E05-REQ-03`, `OKR-4`.
- [x] Testes unitários + `e2e/liturgy.spec.ts` -- Cobrir matriz I/O, AO90, negativos `E05-REQ-04`, integridade dos 7 JSONs reais contra o lecionário, `pd-bible-pt-v2` e E2E deuterocanônico (`2026-12-27`, `SIR`) -- Prova todos os critérios.

**Acceptance Criteria:**
- E05-REQ-01 (OKR-1): WHEN any of the 7 deuterocanonical books is requested via `LocalPdBibleProvider`, it shall lazy-load Pe. Matos Soares from `/pd-bible/pt/{BOOK_ID}.json` outside the initial JS bundle (`AD-3`).
- E05-REQ-02 (OKR-3): IF a PT liturgical reading uses a deuterocanonical book, THEN `LiturgyService` and `LiturgyPage` shall render the exact lectionary verses in Pe. Matos Soares with visible attribution.
- E05-REQ-03 (OKR-4): WHEN Workbox builds `dist/sw.js`, `/pd-bible/pt/*.json` shall use cache `pd-bible-pt-v2` without `pd-bible-pt-v1`.
- E05-REQ-04: IF a local asset fails schema, license, chapter, or verse validation, THEN script and provider shall reject it with an explicit error instead of truncating text.

## Implementation Notes

- Ajustado `evaluateTranslationLicense` em `src/domain/bible/helpers.ts` para aceitar identificadores SPDX com hífen (`CC0-1.0`, `CC-BY-4.0`, `CC-BY-SA-4.0`) em modo fail-closed, necessário para validar `CC0-1.0` no `LocalPdBibleProvider`.
- Adicionado `scripts/fetch-pd-deutero.d.mts` para tipagem TypeScript limpa ao importar helpers de `scripts/fetch-pd-deutero.mjs` nos testes Vitest.
- Patches pós-revisão (`quick`): removido import de `adapters/` em `src/features/liturgy/liturgy-service.ts`, removidos acentos graves internos pré-AO90 (`amigàvelmente → amigavelmente` em `1MA 7:29`), e estendida validação verso-a-verso de `validateLectionaryCoverage` para os 3 intervalos `endVerse: 200` (175/175 testes unitários + E2E verdes).

## Plan Change Log

## Review Triage Log

### Pass 1 (`quick`) — verdicts: high=0, medium=2, low=1, false=0, maybe-false=0

| Location | Verdict | Route | Evidence & Action |
|----------|---------|-------|-------------------|
| `src/features/liturgy/liturgy-service.ts:1-4` | `medium` | `patch` | Confirmed: only production file in `src/features/` importing from `src/adapters/`, violating `arch-spine` layering (`features/` → `domain/`/`shared/ui` only). Patch: replace adapter import with module-private `DEFAULT_LOCAL_PD_RAW_ID`/`DEFAULT_LOCAL_PD_ATTRIBUTION` constants (parity remains tested by `liturgy-service.test.ts`). |
| `scripts/fetch-pd-deutero.mjs:154-170`, `public/pd-bible/pt/1MA.json:1694` | `low` | `patch` | Confirmed: `1MA.json` 7:29 still contains `"amigàvelmente"` (sole remaining mid-word grave accent across the 7 JSONs). Patch: normalize mid-word grave accents (`(?<=\p{L})[àèìòùÀÈÌÒÙ]` / `[èìòùÈÌÒÙ]`) in `normalizeOrthographyAo90`, update `1MA.json`, and tighten AO90 test regex. |
| `scripts/fetch-pd-deutero.mjs:363-380` | `medium` | `patch` | Confirmed: `validateLectionaryCoverage` skips verse-by-verse presence check for the 3 `endVerse: 200` ranges (`SIR 27:30-200`, `WIS 2:23-200`, `WIS 7:22-200`), risking silent acceptance of missing start/interior verses (`E05-REQ-04`). Patch: resolve `effectiveEnd` to last verse of chapter for sentinel ranges, check `start..effectiveEnd`, and add unit test. |

## Design Notes

- **Consolidação:** `liturgy-service.ts` importa `MATOS_SOARES_RAW_ID` e `MATOS_SOARES_ATTRIBUTION` de `local-pd-bible-provider.ts` para evitar duplicação (base para `5.2`/`5.3`).
- **Fail-fast em `fetchBookAsset`:** Validar todos os capítulos/versículos (inteiros ≥ 1, únicos, texto não vazio) e `evaluateTranslationLicense(license).eligible` antes de popular `this.cache`; nunca filtrar silenciosamente em `getChapter`.
- **AO90 determinístico:** Regras explícitas e testadas para trema (`ü → u`), grave diferencial (`sòmente → somente`, `sòzinho → sozinho`) e consoantes mudas verificadas (`Egipto → Egito`, `acção/acções → ação/ações`, `recto/a(s) → reto/a(s)`), preservando consoantes pronunciadas (`facto`, `egípcio`, `pacto`).

## Verification

**Commands:**
- `node scripts/fetch-pd-deutero.mjs` -- expected: 7 JSONs gerados e validados com 0 falhas no lecionário
- `npm run typecheck` -- expected: 0 erros
- `npm run lint` -- expected: 0 erros
- `npm test` -- expected: 100% verde (incluindo integridade real dos 7 livros e negativos `E05-REQ-04`)
- `npm run build` e `npx vitest run src/app/__tests__/pwa-config.test.ts` -- expected: `dist/sw.js` contém `pd-bible-pt-v2`
- `npm run test:e2e -- e2e/liturgy.spec.ts` -- expected: fluxo mobile E2E verde incluindo leitura deuterocanônica local com atribuição

**Manual checks (if no CLI):**
- Abrir `/liturgia` em `2026-12-27` (`SIR`) ou `2026-11-02` (`WIS`) e confirmar texto Pe. Matos Soares, atribuição visível e cache `pd-bible-pt-v2` no DevTools.
