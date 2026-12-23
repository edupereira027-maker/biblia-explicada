---
title: 'Ler a liturgia do dia com carrossel lateral, troca de datas e preferências visuais'
type: feature
ticket: '2'
created: '2026-12-23'
status: built
baseline_revision: 'a10dec3'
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
  - _bmad-output/initiative-v1/tickets/epic-liturgia-diaria/arch-epic-liturgia-diaria/arch-epic-liturgia-diaria.md
  - _bmad-output/initiative-v1/tickets/epic-liturgia-diaria/arch-epic-liturgia-diaria/contract.yaml
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Traces:** E03-REQ-01, E03-REQ-05, E03-REQ-06, E03-REQ-07, E03-REQ-09, E03-REQ-10, OKR-1, OKR-3, OKR-4, INV-1, INV-4

**Problem:** A rota `/liturgia` em `src/app/App.tsx` ainda renderiza um placeholder estático, sem exibir a liturgia diária, o carrossel lateral de leituras, a navegação entre datas nem o gancho de explicação com IA.

**Approach:** Criar `src/features/liturgy/LiturgyPage.tsx` (e componentes de apoio enxutos para skeleton e erro), conectá-lo em `src/app/App.tsx` ao `LiturgyService` construído em `3.1` (com `LocalOrdoLiturgyProvider`, `LocalPdBibleProvider` e tradução ativa PT), usando carrossel nativo CSS `scroll-snap` sincronizado às abas em pílula, controles de data com retorno `"Hoje"`, preferências visuais via tokens `:root` de `E02` e testes Vitest + E2E Playwright (`390×844`).

## Boundaries & Constraints

**Always:**
- `INV-1`: exibir discretamente `reading.attribution` (ex.: `Bíblia Figueiredo, edição Toma e Lê (tomaele.com.br)`) sempre que `reading.usedFallbackPd === true`.
- `INV-4`: não adicionar chaves ao `localStorage`; usar exclusivamente as preferências visuais aplicadas em `:root` (`--reading-font-size`, `--reading-bg`, `--reading-fg`).
- Manter intactas as 2 abas do rodapé (`Bíblia` e `Liturgia`), o comportamento da aba `Bíblia` (`E01`) e a persistência de `ReadingPreferences` (`E02`).
- Garantir alvos de toque mínimos de `44×44px`, zero overflow horizontal em `390×844` (inclusive com fonte `26px`) e respeito a `prefers-reduced-motion: reduce`.
- Manter `src/features/liturgy/` livre de imports diretos de `src/adapters/` (injeção feita em `src/app/App.tsx`).

**Never:**
- Não implementar geração de explicações com IA (coberto por `E04`).
- Não adicionar novas dependências de runtime ao `package.json`.
- Não hardcodar cores claras/escuras isoladas dentro de componentes de leitura.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| E03-REQ-01 | Abertura de `/liturgia` | Viewport `390×844`, data local do aparelho | Exibe data local por extenso (ex.: `Quarta-feira, 23 de dezembro`), título litúrgico e tempo/cor do dia sem overflow | N/A |
| E03-REQ-05 | Carrossel e abas sincronizados | Dia comum (3 leituras) e domingo (4 leituras); swipe lateral ou clique nas abas | Abas em pílula (`1ª Leitura`, `Salmo`, `2ª Leitura`, `Evangelho`) cabem em linha única sem scroll horizontal e sincronizam com o slide `scroll-snap` | Respeita `prefers-reduced-motion: reduce` |
| E03-REQ-06 | Navegação entre datas e `"Hoje"` | Usuário toca `◀` / `▶` ou escolhe data no seletor | Carrega a liturgia da data escolhida, exibe botão `"Hoje"` e retorna à data local em 1 toque | Reset para aba `1ª Leitura` ao trocar data |
| E03-REQ-07 | Preferências visuais em tempo real | Fonte ajustada até `26px` e tema alterado (`Noturno`, `Claro`, `Sépia`) no `Aa` | Texto das leituras atualiza imediatamente via `--reading-font-size`, `--reading-bg` e `--reading-fg` sem corte nem overflow horizontal | N/A |
| E03-REQ-09 | Gancho IA e atribuição aberta | Leitura com `usedFallbackPd: true` e `onExplainReading` fornecido | Exibe atribuição `CC-BY-4.0` discreta e dispara `onExplainReading(reading, day)` com `Passage` exata | Se `onExplainReading` for omitido, botão permanece pronto sem erro |
| E03-REQ-10 | Skeleton, erro recuperável e abort | Falha de rede ou troca rápida de data | Aborta requisição anterior (`AbortController`), exibe skeleton não bloqueante durante carga e aviso claro em `pt-BR` com botão `"Tentar novamente"` | Mantém cabeçalho, controles de data e abas funcionais |

</frozen-after-approval>

## Code Map

- `src/app/App.tsx` -- editar; instanciar `LocalOrdoLiturgyProvider`, `LocalPdBibleProvider` e `createLiturgyService`, substituir o placeholder da aba `liturgy` por `<LiturgyPage />` e manter prop opcional `liturgyService` em `AppProps` para testes.
- `src/features/liturgy/liturgy-service.ts` -- somente leitura; contrato `LiturgyService.loadDay(dateIso, translationId, { signal, language })`.
- `src/domain/liturgy/types.ts` -- somente leitura; `LiturgicalDay`, `LiturgicalReading`, `LiturgicalColor`.
- `src/domain/shared/local-date.ts` -- somente leitura; reutilizar `getLocalDateIso`.
- `src/shared/ui/AppShell.tsx` -- somente leitura; já exibe cabeçalho `Liturgia Diária` com botão `Aa` e rodapé de 2 abas.
- `src/shared/ui/tokens.css` -- somente leitura; reutilizar tokens `:root` e `.skeleton-line`.
- `src/features/liturgy/LiturgyPage.tsx` -- criar; tela completa com cabeçalho de data/título, controles `◀` / seletor `<input type="date">` / `▶` / `"Hoje"`, abas em pílula em linha única, carrossel `scroll-snap-type: x mandatory`, slides de leitura com `psalmResponse`, `attribution` (`usedFallbackPd`), e gancho `onExplainReading`.
- `src/features/liturgy/LiturgySkeleton.tsx` -- criar; skeleton não bloqueante reutilizando `.skeleton-line`.
- `src/features/liturgy/LiturgyErrorState.tsx` -- criar; erro claro em `pt-BR` com botão `"Tentar novamente"`.
- `src/features/liturgy/__tests__/LiturgyPage.test.tsx` -- criar; testes Vitest de componente cobrindo toda a I/O & Edge-Case Matrix.
- `e2e/liturgy.spec.ts` -- criar; teste E2E Playwright mobile (`390×844`) cobrindo dia comum, domingo (4 leituras), abas/swipe, troca de data + `"Hoje"`, fonte `26px` + temas `Aa`, e erro recuperável.

## Tasks & Acceptance

**Execution:**
- [x] `src/features/liturgy/LiturgySkeleton.tsx` e `src/features/liturgy/LiturgyErrorState.tsx` -- criar estados não bloqueantes de carregamento e erro recuperável com `"Tentar novamente"` -- cumpre `E03-REQ-10`.
- [x] `src/features/liturgy/LiturgyPage.tsx` -- implementar cabeçalho com data local formatada e título litúrgico, controles `◀`/data/`▶`/`"Hoje"`, abas em pílula em linha única sincronizadas ao carrossel `scroll-snap`, aplicação de `--reading-font-size`/`--reading-bg`/`--reading-fg`, atribuição `CC-BY-4.0` quando `usedFallbackPd: true`, `onExplainReading` e cancelamento via `AbortController` -- cumpre `E03-REQ-01`, `E03-REQ-05`, `E03-REQ-06`, `E03-REQ-07`, `E03-REQ-09`, `E03-REQ-10`.
- [x] `src/app/App.tsx` -- conectar `createLiturgyService` (com `LocalOrdoLiturgyProvider`, `LocalPdBibleProvider` e `defaultProviders`) à rota `/liturgia`, passando `language: 'pt'` para a tradução PT padrão (`bible-api:blivre`) e preservando prop opcional `liturgyService` -- entrega `/liturgia` funcional com chunk separado do lecionário.
- [x] `src/features/liturgy/__tests__/LiturgyPage.test.tsx` e `e2e/liturgy.spec.ts` -- cobrir todos os cenários da matriz em Vitest e Playwright mobile (`390×844`) -- valida `OKR-1`, `OKR-3`, `OKR-4`, `INV-1`, `INV-4`.

**Acceptance Criteria:**
- E03-REQ-01: WHEN the user opens `/liturgia`, `LiturgyPage` shall display today's formatted local date in `pt-BR` and the liturgical title without horizontal overflow.
- E03-REQ-05: WHEN the user swipes horizontally or taps a pill tab on a weekday (3 readings) or Sunday (4 readings), `LiturgyPage` shall keep all tabs visible on a single line and synchronize active tab and reading slide.
- E03-REQ-06: WHEN the user navigates to another date, `LiturgyPage` shall load that date's readings and display a one-tap `"Hoje"` button returning to today's local date.
- E03-REQ-07: WHEN reading preferences change in `Aa`, `LiturgyPage` shall immediately reflect `--reading-font-size`, `--reading-bg`, and `--reading-fg` up to `26px` without clipping or horizontal overflow.
- E03-REQ-09: WHEN a reading has `usedFallbackPd: true`, `LiturgyPage` shall display its `CC-BY-4.0` attribution subtly; WHEN `onExplainReading` is supplied and tapped, it shall invoke `onExplainReading(reading, day)` with the exact trimmed `Passage`.
- E03-REQ-10: IF loading fails or the date changes mid-request, THEN `LiturgyPage` shall abort stale requests and display a non-blocking `pt-BR` error state with `"Tentar novamente"`.

## Review Triage Log

### Pass 1 — `quick` lens (2026-12-23)
Verdicts: `high: 0`, `medium: 3`, `low: 2`, `false: 0`, `maybe-false: 0`.

| Finding | Verdict | Route | Evidence |
|---|---|---|---|
| `src/features/liturgy/LiturgyPage.tsx` race between `handleTabClick` and `handleCarouselScroll` | `medium` | `patch` | Patched: added `programmaticTargetRef` + 500ms timeout guard cleared on target reached, date change, or unmount. |
| `src/features/liturgy/LiturgyPage.tsx` `todayIso` frozen at mount | `low` | `patch` | Patched: `isToday` and `handleGoToday` now call `getLocalDateIso()` live. |
| `src/features/liturgy/LiturgyPage.tsx` inline `"Explicar esta leitura"` instead of floating bar | `medium` | `patch` | Patched: moved to fixed centered floating bar above the 60px bottom nav (`bottom-[72px]`, `min-h-[48px]`, `rounded-[16px]`). |
| `e2e/liturgy.spec.ts` partial assertions for `scrollLeft` sync and theme CSS variables | `medium` | `patch` | Patched: added `expect.poll` for `scrollLeft > 0`, reverse scroll sync check, and `--reading-bg`/`--reading-fg`/`--reading-font-size` assertions across `Claro`, `Sépia`, and `Noturno`. |
| `src/features/liturgy/__tests__/LiturgyPage.test.tsx` tautological `"Hoje"` assertion | `low` | `patch` | Patched: replaced with explicit `.not.toBeInTheDocument()` / `.toBeInTheDocument()`. |

## Design Notes

- **Formatação da data local em `pt-BR`:** usar `new Date(year, month - 1, day, 12, 0, 0)` (meio-dia local para evitar deslocamento de fuso) com `Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })` e capitalizar a primeira letra.
- **Carrossel `scroll-snap`:** container com `flex overflow-x-auto snap-x snap-mandatory [scrollbar-width:none]` e cada slide com `w-full shrink-0 snap-start`. Tocar na aba chama `scrollTo({ left: index * container.clientWidth, behavior: prefersReducedMotion ? 'auto' : 'smooth' })`. Evento `onScroll` atualiza `activeIndex` com `Math.round(scrollLeft / clientWidth)` (com proteção contra `clientWidth === 0` em `jsdom`).
- **Rótulos curtos das abas (linha única em `390px`):** `1ª Leitura`, `Salmo`, `2ª Leitura`, `Evangelho` — `flex-1 min-h-[44px] text-[12px] font-bold whitespace-nowrap rounded-full`.
- **Tradução padrão na Liturgia:** usar `DEFAULT_LITURGY_TRANSLATION_ID = 'bible-api:blivre'` com `language: 'pt'` (ou reutilizar `initialTarget.translationId` se for PT), garantindo fallback automático para `LocalPdBibleProvider` em livros deuterocanônicos PT (`INV-1`, `OKR-3`).
- **Cor litúrgica discreta:** pequeno indicador circular (`8px`) junto ao rótulo do tempo litúrgico (sem saturar áreas de leitura, respeitando `DESIGN.md`).

## Verification

**Commands:**
- `npm test` -- expected: todos os testes Vitest (novos e existentes) passam.
- `npm run typecheck` -- expected: exit code 0.
- `npm run lint` -- expected: exit code 0.
- `npm run build` -- expected: build de produção concluído com chunks separados para as tabelas do lecionário (`lectionary/*.json`).
- `npm run test:e2e -- e2e/liturgy.spec.ts` -- expected: E2E mobile (`390×844`) aprovado.
