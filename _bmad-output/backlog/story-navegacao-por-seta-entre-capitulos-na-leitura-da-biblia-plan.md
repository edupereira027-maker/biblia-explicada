---
title: 'Navegar entre capítulos com setas de avançar e voltar na leitura da Bíblia'
type: feature
ticket: 2
created: '2026-12-23'
status: built
baseline_revision: '6c962e1c7206144127900ac5626ac7b927e76a80'
route: oneshot
route_source: auto
risk: low
review: quick
review_source: pinned
lenses_ran:
  - quick
review_loop_iteration: 0
context:
  - _bmad-output/initiative-v1/ux-system-biblia-explicada-v1/DESIGN.md
  - _bmad-output/initiative-v1/ux-system-biblia-explicada-v1/EXPERIENCE.md
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Traces:** REQ-01, REQ-02, REQ-03, REQ-04, REQ-05, REQ-06, REQ-07, INV-1, OKR-1

**Problem:** Durante a leitura de um capítulo da Bíblia, o usuário precisa abrir o seletor de referência no topo para mudar para o capítulo anterior ou seguinte, sem um atalho direto no fluxo de leitura.

**Approach:** Adicionar um helper puro de cálculo de capítulo adjacente com transição contínua entre livros (respeitando os livros disponíveis na tradução ativa e desabilitando apenas nos extremos do cânon), exibir controles de seta de voltar e avançar no cabeçalho e no rodapé de `ChapterView` com alvos de toque de 44px, e rolar a leitura para o topo quando o novo capítulo terminar de carregar via seta.

</frozen-after-approval>

## Implementation Notes

- Rota `oneshot` escolhida automaticamente: alteração pequena (~90 linhas de produção em 3 arquivos: `helpers.ts`, `ChapterView.tsx` e `BibleReaderPage.tsx`, além de testes unitários e de UI), risco baixo (`low`) e escopo bem definido.
- Adicionado `getAdjacentChapter` em `src/domain/bible/helpers.ts` (re-exportado em `src/domain/bible/index.ts`) calculando capítulo anterior/seguinte com transição contínua entre livros a partir da lista `books` da tradução ativa, retornando `null` nos extremos.
- Adicionados controles de seta de voltar/avançar (alvos de toque 44×44px, `aria-label` acessíveis e estado `disabled` nos extremos) no cabeçalho e no rodapé de `src/features/bible/ChapterView.tsx`.
- Conectada a navegação adjacente em `src/features/bible/BibleReaderPage.tsx` com `shouldScrollTopRef` para rolar ao topo (`window.scrollTo({ top: 0, behavior: 'auto' })`) quando o novo capítulo terminar de carregar via seta.
- Adicionados testes unitários em `src/domain/bible/__tests__/bible-domain.test.ts` e testes de UI em `src/features/bible/__tests__/BibleNavigation.test.tsx`; `npm test` (72/72), `npm run typecheck` e `npm run lint` passaram.

## Plan Change Log

## Review Triage Log

- **Pass 1 (`quick`):** 0 high, 1 medium, 0 low, 0 false, 0 maybe-false.
  - `medium` (`patch`): `src/features/bible/BibleReaderPage.tsx` — `shouldScrollTopRef.current` não era limpo em erro de carregamento nem ao navegar via `handleSelectReference` / `handleSelectTranslation`, podendo sobrescrever `scrollIntoView` de um salto para versículo subsequente. Corrigido resetando `shouldScrollTopRef.current = false` no `.catch()` do carregamento e nos handlers `handleSelectReference` e `handleSelectTranslation`.

## Verification

**Commands:**
- `npm test` -- expected: todos os testes unitários e de UI passam, incluindo os novos casos para REQ-01 a REQ-07.
- `npm run typecheck` -- expected: zero erros de TypeScript.
- `npm run lint` -- expected: zero erros de ESLint.
