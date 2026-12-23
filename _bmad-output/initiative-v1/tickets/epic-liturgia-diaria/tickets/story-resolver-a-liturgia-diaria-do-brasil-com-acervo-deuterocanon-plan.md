---
title: 'Resolver a liturgia diária do Brasil com acervo deuterocanônico em domínio público'
type: feature
ticket: '1'
created: '2026-12-23'
status: built
baseline_revision: 'fdff48a4cd0be706cfb8ffa4b49178c83448b627'
route: full
route_source: auto
risk: high
review: quick
review_source: pinned
lenses_ran: [quick]
review_loop_iteration: 0
context:
  - _bmad-output/initiative-v1/tickets/epic-liturgia-diaria/arch-epic-liturgia-diaria/arch-epic-liturgia-diaria.md
  - _bmad-output/initiative-v1/tickets/epic-liturgia-diaria/arch-epic-liturgia-diaria/contract.yaml
  - _bmad-output/initiative-v1/arch-spine-biblia-explicada-v1/arch-spine-biblia-explicada-v1.md
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Traces:** E03-REQ-02, E03-REQ-03, E03-REQ-04, E03-REQ-08, E03-REQ-09, OKR-3, OKR-4, INV-1, INV-3

**Problem:** O app ainda não possui motor de calendário litúrgico brasileiro, serviço de carregamento e recorte de leituras diárias nem acervo local em domínio público/aberto para livros deuterocanônicos em português.

**Approach:** Implementar os contratos em `src/domain/liturgy/`, o motor local determinístico do Ordo brasileiro (`LocalOrdoLiturgyProvider`) com tabelas estáticas de referências USFM sob *dynamic import*, o adaptador `LocalPdBibleProvider` com os 7 livros deuterocanônicos normalizados da Bíblia Figueiredo (`CC-BY-4.0`) em `public/pd-bible/pt/` e o `LiturgyService` com recorte exato de versículos e telemetria `liturgy:load-day`.

## Boundaries & Constraints

**Always:**
- `INV-1`: usar apenas referências USFM abertas do lecionário e textos bíblicos de domínio público ou licença aberta (`CC-BY-4.0` para `Bíblia Figueiredo, edição Toma e Lê (tomaele.com.br)`), sem prosa litúrgica ou texto protegido da CNBB/Ave Maria.
- `INV-3`: zero segredos, chaves de API ou credenciais no repositório.
- Manter intactos `src/domain/bible/types.ts`, os adaptadores `bible-api-provider.ts` e `helloao-provider.ts` e a regra Workbox `pd-bible-pt` em `src/app/pwa-config.ts`.
- Respeitar `contract.yaml` e manter `src/domain/liturgy/` livre de APIs de navegador ou I/O.

**Never:**
- Não implementar a UI `/liturgia`, carrossel lateral ou troca de datas (coberto pela Story `3.2`).
- Não implementar explicações com IA (coberto por `E04`).
- Não chamar APIs externas de calendário instáveis como fonte primária (`AD-12`).
- Não adicionar novas dependências de runtime ao `package.json`.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| E03-REQ-02 | Dia comum (ferial) | Data em dia de semana comum (ex.: `2026-06-16`) | Retorna `LiturgicalDaySchedule` com `season: 'ordinary'`, `color: 'green'`, ciclos `A\|B\|C` e `I\|II` corretos e **3 leituras** (`first-reading`, `psalm`, `gospel`) | Data ISO inválida lança `AppError` (`PARSE_ERROR`) |
| E03-REQ-02 | Domingo / solenidade | Páscoa (`2026-04-05`), Cinzas (`2026-02-18`), Corpus Christi (`2026-06-04`), 1º Domingo do Advento (`2026-11-29`) | Datas móveis exatas via Meeus/Jones/Butcher; domingos e solenidades retornam **4 leituras** (com `second-reading`) e cor litúrgica correta | N/A |
| E03-REQ-03 | Recorte contínuo e descontínuo | Leitura com múltiplos `ranges` (ex.: `Sl 22,1-3.4.5-6`) | `passage.verses` contém apenas os versículos solicitados em ordem, com `scope: { kind: 'verses', numbers }` | Se nenhum versículo existir no capítulo retornado, lança `AppError` (`NOT_FOUND`) |
| E03-REQ-04 | Fallback deuterocanônico PT | Leitura PT em livro deuterocanônico (`WIS`, `SIR`, `TOB`, `JDT`, `BAR`, `1MA`, `2MA`) ausente na tradução ativa | Carrega `/pd-bible/pt/{BOOK_ID}.json`, marca `usedFallbackPd: true` e define `attribution: 'Bíblia Figueiredo, edição Toma e Lê (tomaele.com.br)'` | Se o asset falhar ou não existir, propaga `AppError` recuperável |
| E03-REQ-04 | Cancelamento via AbortSignal | `signal` abortado durante carregamento | Interrompe e propaga `AbortError` sem gravar medida `liturgy:load-day` | Sem estado residual |
| E03-REQ-08 | Telemetria local | Conclusão bem-sucedida de `LiturgyService.loadDay` | Registra `performance.measure('liturgy:load-day', ...)` e mantém tabelas do lecionário em chunk separado | Ignora falhas se User Timing não existir |
| E03-REQ-09 | Contrato para E04 | Qualquer `LiturgicalReading` retornado | Contém `slot`, `label`, `referenceLabel` e `passage` com `scope.kind === 'verses'` | N/A |

</frozen-after-approval>

## Code Map

- `src/domain/bible/types.ts` -- somente leitura; reutilizar `BibleProvider`, `BibleSource`, `Passage`, `TranslationId`, `UsfmBookId`, `Verse`.
- `src/domain/bible/books.ts` -- somente leitura; reutilizar `getBookById`, `isUsfmBookId`.
- `src/domain/bible/helpers.ts` -- somente leitura; reutilizar `parseTranslationId`.
- `src/domain/shared/app-error.ts` -- somente leitura; reutilizar `AppError`.
- `src/app/pwa-config.ts` -- somente leitura; já possui cache Workbox `pd-bible-pt` para `/pd-bible/pt/*.json`.
- `src/features/bible/bible-reader-service.ts` -- somente leitura; espelhar padrão de `performance.mark`/`performance.measure`.
- `src/domain/liturgy/types.ts` -- criar; tipos canônicos conforme `contract.yaml` (`LiturgicalSeason`, `LiturgicalColor`, `LiturgicalReadingSlot`, `VerseRange`, `LiturgicalReadingRef`, `LiturgicalReading`, `LiturgicalDaySchedule`, `LiturgicalDay`, `LiturgyProvider`).
- `src/domain/liturgy/ordo.ts` -- criar; cálculo puro de Páscoa (Meeus/Jones/Butcher), datas móveis, tempos litúrgicos, ciclos A/B/C e I/II, cores e solenidades nacionais do Brasil.
- `src/domain/liturgy/trim-passage.ts` -- criar; função pura para recortar `Passage` por `ranges` (contínuos e descontínuos, inclusive multi-capítulo).
- `src/domain/liturgy/index.ts` -- criar; barrel de exportações do domínio de liturgia.
- `src/adapters/pd-local/local-pd-bible-provider.ts` -- criar; implementa `BibleProvider` (`source: 'local-pd'`) carregando `/pd-bible/pt/{BOOK_ID}.json` com cache em memória e atribuição `CC-BY-4.0`.
- `src/adapters/liturgy/lectionary/*.json` -- criar; tabelas estáticas somente com referências USFM (`sundays-a.json`, `sundays-b.json`, `sundays-c.json`, `weekdays-1.json`, `weekdays-2.json`, `solemnities-br.json`).
- `src/adapters/liturgy/local-ordo-liturgy-provider.ts` -- criar; implementa `LiturgyProvider` combinando `ordo.ts` e *dynamic import* das tabelas JSON.
- `src/features/liturgy/liturgy-service.ts` -- criar; orquestra `LiturgyProvider` (com suporte opcional a provider remoto sobreposto), `BibleProvider` ativo, fallback `LocalPdBibleProvider`, recorte de versículos e `performance.measure('liturgy:load-day')`.
- `scripts/fetch-pd-deutero.mjs` -- criar; script utilitário para baixar e normalizar os 7 livros deuterocanônicos de `revinsoftware/biblia-figueiredo` para `public/pd-bible/pt/{BOOK_ID}.json`.
- `public/pd-bible/pt/{TOB,JDT,WIS,SIR,BAR,1MA,2MA}.json` -- criar via script; acervo estático `CC-BY-4.0`.

## Tasks & Acceptance

**Execution:**
- [x] `src/domain/liturgy/{types.ts,ordo.ts,trim-passage.ts,index.ts}` -- criar contratos de domínio, cálculo determinístico do Ordo brasileiro e recorte puro de `VerseRange[]` -- base pura de `E03` conforme `contract.yaml`.
- [x] `scripts/fetch-pd-deutero.mjs` e `public/pd-bible/pt/{TOB,JDT,WIS,SIR,BAR,1MA,2MA}.json` -- criar script de normalização e gerar os 7 JSONs estáticos da Bíblia Figueiredo (`CC-BY-4.0`) -- habilita fallback deuterocanônico PT sem violar `INV-1`.
- [x] `src/adapters/pd-local/local-pd-bible-provider.ts` -- implementar `LocalPdBibleProvider` com `source: 'local-pd'`, lazy-load, cache em memória e atribuição `Toma e Lê` -- cumpre `AD-13` e `E03-REQ-04`.
- [x] `src/adapters/liturgy/lectionary/*.json` e `src/adapters/liturgy/local-ordo-liturgy-provider.ts` -- criar tabelas de referências USFM (zero texto protegido) e provider com *dynamic import* por ciclo -- cumpre `AD-12`, `INV-1` e code-splitting (`OKR-4`).
- [x] `src/features/liturgy/liturgy-service.ts` -- criar `createLiturgyService` com busca paralela, fallback automático para `local-pd`, recorte de versículos, `AbortSignal` e `performance.measure('liturgy:load-day')` -- cumpre `AD-15`, `E03-REQ-03`, `E03-REQ-08` e `E03-REQ-09`.
- [x] `src/domain/liturgy/__tests__/`, `src/adapters/pd-local/__tests__/`, `src/adapters/liturgy/__tests__/`, `src/features/liturgy/__tests__/` -- adicionar testes Vitest cobrindo toda a I/O & Edge-Case Matrix -- garante regressão zero.

**Acceptance Criteria:**
- E03-REQ-02: WHEN `getDaySchedule(dateIso)` is called for weekdays and Sundays/solemnities (including Easter, Ash Wednesday, Corpus Christi, and 1st Sunday of Advent), `LocalOrdoLiturgyProvider` shall return the Brazilian liturgical title, season, color, cycles, and 3 weekday or 4 Sunday/solemnity reading references.
- E03-REQ-03: WHEN `LiturgyService.loadDay` fetches readings, it shall trim each reading to exact `ranges` (including discontinuous ranges) and preserve verse order.
- E03-REQ-04: IF a Portuguese deuterocanonical book is unavailable in the active translation, THEN `LiturgyService` shall fall back to `LocalPdBibleProvider` loading `/pd-bible/pt/{BOOK_ID}.json`, set `usedFallbackPd: true`, and include the `CC-BY-4.0` Toma e Lê attribution.
- E03-REQ-08: WHEN `LiturgyService.loadDay` completes successfully, it shall record `performance.measure('liturgy:load-day')` and keep lectionary tables code-split out of the initial Bible bundle.
- E03-REQ-09: WHEN returning `LiturgicalDay`, each `LiturgicalReading` shall expose `slot`, `label`, `referenceLabel`, and `passage` with `scope.kind === 'verses'`.

## Review Triage Log

### Pass 1 — `quick` lens (2026-12-23)
Verdicts: `high: 1`, `medium: 4`, `low: 1`, `false: 1`, `maybe-false: 0`.

| Finding | Verdict | Route | Evidence |
|---|---|---|---|
| `src/features/liturgy/liturgy-service.ts` imports `FIGUEIREDO_*` from `src/adapters/pd-local/` | `medium` | `patch` | Patched: removed `adapters/` import; added optional `localPdRawId` and `localPdAttribution` to `LiturgyServiceOptions`. |
| `src/features/liturgy/liturgy-service.ts` defaults unknown language to `'pt'` | `medium` | `patch` | Patched: removed `?? 'pt'` default; fallback now activates only when `language === 'pt'`. |
| `src/features/liturgy/liturgy-service.ts` mixes translations in multi-chapter deuterocanonical readings | `high` | `patch` | Patched: when any chapter triggers fallback, all chapters in the reading are fetched from `localPdProvider`. |
| `src/domain/liturgy/trim-passage.ts` silently skips missing chapter in `chapterMap` | `medium` | `patch` | Patched: throws `AppError('NOT_FOUND')` when a referenced chapter is missing. |
| `src/adapters/pd-local/local-pd-bible-provider.ts` issues duplicate concurrent fetches for the same book | `medium` | `patch` | Patched: added `inFlight` promise deduplication cleaned up in `finally`. |
| `src/features/liturgy/__tests__/liturgy-service.test.ts` missing non-PT and error-propagation edge-case tests | `low` | `patch` | Patched: added targeted tests for non-PT/omitted language, error propagation, multi-chapter fallback, missing chapter, and concurrent fetch dedup. |
| `public/pd-bible/pt/*.json` omitted full verse text from diff | `false` | reject | Generated from `revinsoftware/biblia-figueiredo` (`CC-BY-4.0`) and omitted from temp diff only for reviewer context size; metadata verified for all 7 files. |

## Design Notes

- **Cálculo da Páscoa e ciclos:** algoritmo gregoriano anônimo (Meeus/Jones/Butcher). O ano litúrgico inicia no 1º Domingo do Advento (4º domingo antes de 25/12): para uma data no Advento/Natal, `liturgicalYear = calendarYear + 1`. Ciclo dominical: `(liturgicalYear - 1) % 3` → `0: A, 1: B, 2: C` (ex.: 2026 = Ano A, 2027 = Ano B, 2028 = Ano C). Ciclo ferial: `liturgicalYear % 2 === 1 ? 'I' : 'II'`.
- **Fallback deuterocanônico:** `LiturgyService` tenta o provider da tradução ativa primeiro. Se `language === 'pt'` e o erro for `NOT_FOUND` ou `UNAVAILABLE` (ou o livro tiver `canon === 'deutero'` e não existir na tradução), recorre a `LocalPdBibleProvider` e anexa `attribution: 'Bíblia Figueiredo, edição Toma e Lê (tomaele.com.br)'`.
- **Multi-capítulo no recorte:** quando `ranges` referenciar mais de um capítulo do mesmo livro, `LiturgyService` busca os capítulos distintos em paralelo e combina os versículos recortados na ordem exata de `ranges`.
- **Lectionary JSON compacto:** para manter o escopo enxuto e verificável, cobrir as principais solenidades nacionais do Brasil (ex.: `01-01` Maria Mãe de Deus, `08-15` Assunção, `10-12` N. Sra. Aparecida, `11-01` Todos os Santos, `11-02` Finados, `12-08` Imaculada Conceição, `12-25` Natal), tempos móveis principais e tabelas indexadas para os domingos (A/B/C) e semanas feriais (I/II) com fallback cíclico determinístico válido em USFM — zero texto bíblico ou litúrgico protegido.

## Verification

**Commands:**
- `npm test` -- expected: todos os testes Vitest (novos e existentes) passam.
- `npm run typecheck` -- expected: exit code 0 sem erros TypeScript.
- `npm run lint` -- expected: exit code 0 sem erros ESLint.
- `npm run build` -- expected: build de produção concluído com chunks separados para o lecionário e assets `public/pd-bible/pt/*.json` presentes em `dist/pd-bible/pt/`.
