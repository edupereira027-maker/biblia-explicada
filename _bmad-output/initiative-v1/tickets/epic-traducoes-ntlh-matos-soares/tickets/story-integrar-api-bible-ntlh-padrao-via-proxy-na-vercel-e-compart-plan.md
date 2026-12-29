---
title: 'Integrar API.Bible (NTLH padrão) via proxy na Vercel e compartilhar o seletor de tradução na Liturgia Diária'
type: feature
ticket: '2'
created: '2026-12-29'
status: built
baseline_revision: '2fc4de0bbd49b3ebea7cf13807517d1010385916'
route: full
route_source: auto
risk: high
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
  - _bmad-output/initiative-v1/tickets/epic-liturgia-diaria/arch-epic-liturgia-diaria/contract.yaml
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Traces:** E05-REQ-05, E05-REQ-06, E05-REQ-07, E05-REQ-08, E05-REQ-09, E05-REQ-10, E05-REQ-11, E05-REQ-12, INV-1, INV-3, INV-4, OKR-1, OKR-3, OKR-4

**Problem:** Bíblia e Liturgia abrem em Bíblia Livre, a Liturgia não permite trocar de tradução, e não há caminho seguro para usar a NTLH (licenciada, exige chave de API) sem expor `API_BIBLE_KEY` no navegador.

**Approach:** Proxy stateless `/api/bible/*` (Vercel Function + middleware Vite compartilhando um handler puro) injeta a chave só no servidor; novo `ApiBibleProvider` e fonte `api-bible` entram no catálogo com NTLH no topo e atribuição obrigatória; NTLH vira padrão (promoção única de `blivre`); o seletor de tradução passa a ser compartilhado entre Bíblia e Liturgia, com fallback de leituras ausentes para a tradução PT completa; sem chave, tudo degrada em silêncio para `bible-api:blivre`.

**Decision (Open Question #1):** Fixtures do parser: opção A — fixtures sintéticos baseados na documentação oficial da API.Bible agora, mais `scripts/capture-api-bible-fixtures.mjs` para o autor capturar fixtures reais (Salmo 119, João 3, Gênesis 1) com a chave nova em `.env.local` e substituí-los antes do merge; `INV-6` só fecha após essa captura.

## Boundaries & Constraints

**Always:**
- `INV-3`: `API_BIBLE_KEY` apenas server-side (sem `VITE_`), nunca no Git, em `dist/` ou em logs; `.env.example` só com `API_BIBLE_KEY=` vazio.
- `INV-1`: `evaluateTranslationLicense` segue fail-closed para `bible-api`/`helloao`; `api-licensed` só vale para `source === 'api-bible'` com `copyright` não vazio exibido como atribuição.
- `INV-4`: proxy sem estado, cookies ou persistência; preferências só no aparelho (`biblia_explicada:v1:`).
- Proxy aceita só `translations`, `books`, `chapter` com `bibleId` `^[A-Za-z0-9-]+$`, `bookId` USFM dos 73 e `chapter` 1–150; qualquer outro parâmetro → `400`; nunca URL livre (anti-SSRF).
- Manter bypass OAuth/OpenRouter no Workbox (`AD-5`), alvos de toque ≥ 44px e deuterocanônicos PT via Pe. Matos Soares (`5.1`).

**Never:**
- Não expor `local-pd:matos-soares` no seletor da Bíblia (`5.3`).
- Não scraping, não embutir texto NTLH/protegido no repositório, não logar `api-key`/headers.
- Não alterar calendário litúrgico (`AD-12`) nem a lógica de licença de `bible-api`/`helloao`.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| E05-REQ-05 | Rota válida | `GET /api/bible/chapter?bibleId=…&bookId=JHN&chapter=3` com chave | Chama upstream com header `api-key`; devolve `{ verses, copyright }` | — |
| E05-REQ-05, INV-3 | Parâmetro inválido/extra | `bookId=../x`, `chapter=0/151`, rota desconhecida, `Origin` de outro host | Rejeita sem chamar upstream | `400` (`403` p/ origem), sem eco da chave |
| E05-REQ-06 | Sem chave | `API_BIBLE_KEY` ausente | `translations` → `200 { configured:false, translations:[] }`; demais → `503` | App segue em `blivre`, sem erro visível |
| E05-REQ-06 | Upstream falha | `429`/`5xx`/rede | `429`→`RATE_LIMITED`, `5xx`→`UNAVAILABLE` no provider | Catálogo ignora a fonte; leitura mostra erro recuperável |
| E05-REQ-07 | Licença | NTLH com copyright SBB; tradução sem copyright; `helloao` restritiva | NTLH aceita (`api-licensed`) e exibe SBB no rodapé; sem copyright é excluída; `helloao` segue excluída | Fail-closed |
| E05-REQ-08 | Catálogo | API.Bible configurada | NTLH 1ª em Português, depois `BLT`/`TB`/`TfTP` e abertas | Sem chave: catálogo idêntico ao atual |
| E05-REQ-09 | Padrão | Aparelho novo / `blivre` salvo sem flag / escolha posterior | Novo→NTLH; `blivre` promove 1× e grava `ntlh-promoted`; escolha manual preservada nas duas abas | NTLH indisponível: mantém `blivre`, sem gravar flag |
| E05-REQ-10 | Seletor na Liturgia | Toque na pílula de tradução (≥44×44) | Abre `TranslationSheet`; aplica tradução à Liturgia e à Bíblia | — |
| E05-REQ-11 | Tradução parcial | `nt-only`/parcial sem o livro da leitura (PT) | Leitura vem da PT completa padrão (NTLH ativa, senão `blivre`); deutero PT vai direto ao Pe. Matos Soares quando a fonte é `api-bible` | Falha do fallback propaga `AppError` |
| E05-REQ-12, OKR-4 | Roteamento/cache | `/api/bible/*` na Vercel e no SW | Fora do rewrite SPA e do `navigateFallback`; `NetworkFirst` curto (capítulo), `StaleWhileRevalidate` (metadados) | — |

</frozen-after-approval>

## Code Map

- `server/api-bible-proxy.ts` (novo) -- handler puro `(request, env) → response`: validação, `Origin`, chamada upstream, normalização, `Cache-Control`. Fonte única para Vercel e Vite.
- `api/bible/[route].ts` (novo) -- adaptador Vercel Function; lê `process.env.API_BIBLE_KEY`/`API_BIBLE_BASE_URL`.
- `vite.config.ts` -- plugin de dev que monta o mesmo handler em `/api/bible/*` com `loadEnv` (chave de `.env.local`).
- `src/domain/bible/types.ts`, `helpers.ts` -- `BibleSource` ganha `'api-bible'`; `TRANSLATION_ID_PATTERN`; `OpenLicenseKind` ganha `'api-licensed'` e função própria de avaliação (não afrouxar `evaluateTranslationLicense`).
- `src/adapters/api-bible/api-bible-provider.ts` (novo) -- `BibleProvider` sobre o proxy; reusar `mapHttpError`/`fetchJson` de `bible-api-provider.ts` como modelo.
- `src/features/bible/bible-catalog-service.ts` -- `SOURCE_LABELS`, aceitar `api-bible` em `mergeTranslations`/`normalizeEligibleTranslation`, ordenar NTLH (`api-bible:acef2bc597c450a1-01`) primeiro em PT, incluir provider em `loadCatalog`.
- `src/features/bible/bible-reader-service.ts` -- padrão NTLH + promoção única (`ntlh-promoted`) via `StoragePort`.
- `src/features/bible/BibleReaderPage.tsx`, `src/app/App.tsx`, `src/shared/ui/AppShell.tsx` -- tradução ativa elevada ao `App`; pílula e `TranslationSheet` também na Liturgia; `DEFAULT_LITURGY_TRANSLATION_ID` deixa de ser fixo.
- `src/features/liturgy/liturgy-service.ts`, `LiturgyPage.tsx` -- fallback para PT completa; rodapé com atribuição SBB.
- `vercel.json`, `src/app/pwa-config.ts` -- excluir `api/` do rewrite catch-all e `navigateFallbackDenylist`; regras `NetworkFirst`/`SWR`.
- `.env.example`, `scripts/capture-api-bible-fixtures.mjs` (novo, HITL) -- ver Open Questions.
- Testes: handler do proxy, provider (fixtures), domínio/licença, catálogo, reader/promoção, `LiturgyPage`/`AppShell`, `pwa-config`/`vercel.json`, `e2e/liturgy.spec.ts` e `e2e/pwa-reader.spec.ts` (proxy mockado).
- Não alterar: `local-ordo-liturgy-provider.ts`, `ordo.ts`, `local-pd-bible-provider.ts`.

## Tasks & Acceptance

**Execution:**
- [x] `server/api-bible-proxy.ts`, `api/bible/[route].ts`, `vite.config.ts` -- Tracer bullet: handler + montagem Vercel/Vite com testes de validação, sem chave e upstream `429`/`5xx` -- `E05-REQ-05`, `E05-REQ-06`, `INV-3`.
- [x] `types.ts`, `helpers.ts`, `api-bible-provider.ts`, `bible-catalog-service.ts` -- Fonte `api-bible`, licença `api-licensed`, parser de capítulo, catálogo com NTLH no topo -- `E05-REQ-07`, `E05-REQ-08`.
- [x] `bible-reader-service.ts`, `App.tsx`, `BibleReaderPage.tsx`, `AppShell.tsx`, `LiturgyPage.tsx` -- Padrão NTLH + promoção única; tradução compartilhada e seletor na Liturgia -- `E05-REQ-09`, `E05-REQ-10`, `OKR-1`.
- [x] `liturgy-service.ts` -- Fallback para PT completa e deutero direto ao Pe. Matos Soares com `api-bible` -- `E05-REQ-11`, `OKR-3`.
- [x] `vercel.json`, `pwa-config.ts`, `.env.example` -- Rewrites, Workbox e documentação de variável -- `E05-REQ-12`, `OKR-4`, `INV-3`.
- [x] Testes unitários/E2E + auditoria `dist/` e diff sem `API_BIBLE_KEY` -- Prova todos os critérios.

**Acceptance Criteria:**
- E05-REQ-05: WHEN `/api/bible/*` is requested, the proxy shall forward only whitelisted, validated parameters and attach `API_BIBLE_KEY` server-side only.
- E05-REQ-06: IF `API_BIBLE_KEY` is absent or upstream returns `429`/`5xx`, THEN the app shall keep serving `bible-api:blivre` and open sources without a blocking error.
- E05-REQ-07: WHEN a translation comes from `api-bible`, the guard shall accept it only with non-empty copyright shown as attribution; `bible-api`/`helloao` shall stay open-license only.
- E05-REQ-08/09: WHEN API.Bible is configured, NTLH shall be first in Portuguese and the default for new devices; a saved `blivre` shall be promoted exactly once.
- E05-REQ-10: WHEN the user is on the Liturgy tab, the header shall offer the translation selector (≥ 44×44px) synced with the Bible tab.
- E05-REQ-11: IF the active PT translation lacks a reading's book, THEN the reading shall load from the full PT default translation.
- E05-REQ-12 (OKR-4): WHEN the app is built, `/api/*` shall be excluded from SPA rewrite and Workbox navigate fallback, and repeat chapter loads shall be served ≤ 500ms from cache.
- INV-3: `dist/`, the Git diff and `.env.example` shall contain no API key value.

## Implementation Notes

- Proxy puro implementado em `server/api-bible-proxy.ts`, montado em `api/bible/[route].ts` (Vercel Function) e em `vite.config.ts` (`configureServer` + `configurePreviewServer` com `loadEnv`).
- Adaptador `ApiBibleProvider`, licenciamento `api-licensed` (`INV-1`), estado compartilhado de tradução entre Bíblia e Liturgia, promoção única para NTLH e fallback de traduções parciais implementados.
- Fixtures sintéticos (`PSA.119`, `JHN.3`, `GEN.1`) criados em `src/adapters/api-bible/__tests__/fixtures/` e script HITL entregue em `scripts/capture-api-bible-fixtures.mjs` conforme Decisão #1 (opção A).
- Auditoria de `dist/` confirmou 0 ocorrências de `API_BIBLE_KEY`/`api-key` (`INV-3`).
- Patches pós-revisão (`quick`): os 9 achados (`high=5, medium=4`) foram corrigidos (adapter Vercel `route`, transição `verseFromAttr ?? currentVerse`, `catalogSettled` + persistência do fallback `blivre`, `NetworkFirst` para `/api/bible/translations`, estabilização de dependências do `LiturgyPage`, limpeza incondicional de `headerTranslationOverride`, guarda de `markNtlhPromoted`, pasta `fixtures/local/` ignorada no Git + testes estruturais condicionais, e validação real de SW/`api-bible-chapters-v1` no E2E) e verificados com `typecheck`, `lint`, `build`, `npm test` (32 arquivos, 197 passed / 2 skipped condicionais), `npm run test:e2e` (5/5) e auditoria de `dist/` (0 hits).

## Plan Change Log

## Review Triage Log

### Pass 1 (quick) — verdicts: high=5, medium=4, low=0, false=0, maybe-false=0

| Location | Verdict | Route | Evidence & Action |
|----------|---------|-------|-------------------|
| `api/bible/[route].ts:8-55` | `high` | `patch` | Vercel dynamic route passes `route` query param / `/api/bible/[route]` URL which strict validator rejects with `400`. |
| `server/api-bible-proxy.ts:387-395` | `high` | `patch` | `currentVerse ?? verseFromAttr` ignores `verseFromAttr` after verse 1, merging verses that transition via `attrs.verseId`/`sid` (`INV-6`). |
| `src/app/App.tsx:191-236`, `src/features/bible/bible-reader-service.ts:125-156` | `high` | `patch` | Saved `api-bible:*` fires premature `503` calls before catalog resolves on key removal and never persists `blivre` fallback (`E05-REQ-06`). |
| `src/app/pwa-config.ts:84-92` | `high` | `patch` | `StaleWhileRevalidate` on `/api/bible/translations` serves stale `{ configured: true }` on warm SW, breaking instant rollback (`E05-REQ-06`). |
| `src/features/liturgy/LiturgyPage.tsx:260-300`, `src/app/App.tsx:238-251,659-668` | `medium` | `patch` | Catalog hydration updates `translationScope`/`defaultFullPtTranslationId` in `LiturgyPage` effect deps, causing duplicate full-day reload, skeleton flash, and tab reset (`OKR-1`, `OKR-4`). |
| `src/app/App.tsx:273-276,475-488`, `src/features/bible/BibleReaderPage.tsx:446-534` | `medium` | `patch` | `headerTranslationOverride` is not cleared on Bible tab when `getBooksForTranslation` fails, leaving header pill desynced. |
| `src/app/App.tsx:475-488` | `medium` | `patch` | `handleSelectTranslation` writes `ntlh-promoted = true` even when NTLH is absent (`E05-REQ-09`). |
| `scripts/capture-api-bible-fixtures.mjs`, `server/__tests__/api-bible-proxy.test.ts`, `src/adapters/api-bible/__tests__/api-bible-provider.test.ts` | `high` | `patch` | Script overwrote git-tracked fixtures with copyrighted NTLH text (`INV-1`/`AGENTS.md`) and broke synthetic test assertions. |
| `e2e/pwa-reader.spec.ts:240-375` | `medium` | `patch` | Test #2 did not verify Service Worker control, `api-bible-chapters-v1` cache entry, or cached offline/network-failure replay `<= 500ms` (`E05-REQ-12`, `OKR-4`). |

## Design Notes

- **Estado compartilhado:** `App` guarda a tradução ativa; Bíblia e Liturgia a recebem por props e notificam mudanças. Persistir em chave nova `active-translation` (`biblia_explicada:v1:`) para sobreviver ao desmonte entre abas; o `last-reading` continua dono de livro/capítulo e é ajustado por `resolveValidReference` quando a tradução não tem o livro.
- **Handler puro:** `handleApiBibleRequest({ method, path, query, headers }, env, fetchImpl)` devolve `{ status, headers, body }`; Vercel e Vite só adaptam entrada/saída — um único caminho testável.
- **Cache:** metadados `s-maxage=86400, stale-while-revalidate=604800`; capítulo `s-maxage=3600`; SW: capítulo `NetworkFirst` (24h, ≤ 60 entradas), metadados `StaleWhileRevalidate`.
- **Liturgia:** para `api-bible` + livro deutero PT, ir direto ao `localPdProvider` (poupa cota); demais fontes mantêm "tentar ativa → cair para local".

## Verification

**Commands:**
- `npm run typecheck`, `npm run lint`, `npm test`, `npm run build` -- expected: tudo verde; `dist/` sem `API_BIBLE_KEY` (`Select-String` no `dist/`).
- `npm run test:e2e` -- expected: fluxos Bíblia/Liturgia verdes com proxy mockado (com e sem chave).

**Manual checks (HITL, após implementação):**
- Rotacionar/revogar a chave exposta; definir `API_BIBLE_KEY` na Vercel; no celular: NTLH com atribuição SBB na Bíblia e na Liturgia, troca pelo cabeçalho da Liturgia, dia deuterocanônico em Pe. Matos Soares; remover a variável e confirmar volta silenciosa a `blivre`.
