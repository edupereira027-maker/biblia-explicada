---
id: 2
type: story
title: "Navegar por livro, capítulo, versículo e trocar traduções PT, ES e EN"
parent: epic-leitor-biblia-pwa
covers:
  - E01-REQ-03
  - E01-REQ-04
  - E01-REQ-05
  - E01-REQ-09
okrs:
  - OKR-1
  - OKR-4
invariants:
  - INV-1
  - INV-3
context:
  - _bmad-output/initiative-v1/ux-system-biblia-explicada-v1/DESIGN.md
  - _bmad-output/initiative-v1/ux-system-biblia-explicada-v1/EXPERIENCE.md
  - _bmad-output/initiative-v1/ux-system-biblia-explicada-v1/mockups/key-screens-serena-moderna.html
  - _bmad-output/initiative-v1/tickets/epic-leitor-biblia-pwa/arch-epic-leitor-biblia-pwa/arch-epic-leitor-biblia-pwa.md
  - _bmad-output/initiative-v1/tickets/epic-leitor-biblia-pwa/arch-epic-leitor-biblia-pwa/contract.yaml
after: ["5"]
refined: true
hitl: false
risk: low
tracker_id: "6"
remote: "https://github.com/edupereira027-maker/biblia-explicada/issues/6"
tracker_status: backlog
---

# Navegar por livro, capítulo, versículo e trocar traduções PT, ES e EN

## Description

Conecta os dois sheets de navegação no cabeçalho da história 1 — seletor de Referência (busca de livro, filtro `AT`/`NT`, capítulo e salto para versículo) e seletor de Bíblia/Tradução agrupado por `PT`, `ES` e `EN` nas duas fontes abertas — preservando livro e capítulo USFM ao trocar de tradução, cancelando requisições concorrentes e ativando a ação `"Trocar tradução"` no estado de erro ou passagem indisponível.

## Requirements

- **E01-REQ-03 — Catálogo multilíngue de fontes abertas:** WHEN the user opens the translation selector, the reader shall list open translations from `Bible-API.com` and `helloao.org` grouped by `PT`, `ES`, and `EN`.
- **E01-REQ-03 — Filtro de catálogo completo ou NT:** WHEN `BibleCatalogService` merges remote catalogs, the service shall exclude translations with fewer than 27 books and keep the static seed available immediately.
- **E01-REQ-04 — Troca de tradução preservando referência:** WHEN the user selects another translation, the reader shall reload the active USFM book and chapter in that translation.
- **E01-REQ-04 — Cancelamento de chamadas concorrentes:** WHEN the user switches chapter or translation before a pending request finishes, the reader shall abort the previous request via `AbortController`.
- **E01-REQ-05 — Seletor de livro, capítulo e versículo:** WHEN the user opens the reference selector, the reader shall filter books by text or `AT`/`NT`, pick a chapter, and support optional verse jumping.
- **E01-REQ-05 — Regra de overlay único:** WHEN the user opens a header sheet while another sheet is open, the shell shall close the previous sheet immediately.
- **E01-REQ-09 — Passagem indisponível ou ajuste de referência:** IF a translation lacks the active book or chapter, THEN the reader shall adjust via `resolveValidReference` with a Portuguese `"Trocar tradução"` notice.

## Invariants & Boundaries

- Binding invariants: `INV-1` (Licenciamento aberto de textos), `INV-3` (Zero segredos no repositório)
- Must not change: Apenas 1 nível de overlay aberto por vez (`EXPERIENCE.md`); alvos de toque ≥ `44×44px` e respeito a `prefers-reduced-motion` ao rolar até um versículo.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E01-REQ-03 | Abertura do seletor de tradução com respostas simuladas das 2 APIs | Traduções agrupadas em `PT`, `ES` e `EN` com fonte indicada; porções `< 27` livros excluídas | Teste unitário + componente |
| E01-REQ-04 | Leitura em `JHN 15` (`bible-api:blivre`); usuário troca para `helloao:spa_r09` e `bible-api:web` | Capítulo `JHN 15` recarrega em ES e EN mantendo a referência e atualizando `last-reading` | Teste de componente |
| E01-REQ-04 (concorrência) | Duas trocas rápidas consecutivas | Primeira requisição abortada via `AbortSignal`; tela exibe apenas a segunda resposta | Teste unitário / componente |
| E01-REQ-05 | Busca `"sal"` + filtro `AT`, capítulo `23`, versículo `4` | Livro `PSA` encontrado, capítulo `23` carregado, página rola e destaca `[data-verse-number="4"]` | Teste de componente |
| E01-REQ-05 (overlay) | Sheet de Referência aberto; usuário toca no seletor de Tradução | Sheet de Referência fecha antes de exibir o de Tradução (zero sheets empilhados) | Teste de componente |
| E01-REQ-09 | Leitura em `GEN 1`; usuário escolhe tradução `nt-only` (`blt`) | `resolveValidReference` ajusta para o primeiro livro disponível e exibe aviso em `pt-BR` com `"Trocar tradução"` | Teste unitário + componente |

Verify: Buscar um livro pelo nome no seletor, abrir um capítulo saltando para um versículo específico e alternar entre traduções `PT`, `ES` e `EN` mantendo a referência (e testar uma tradução apenas `NT` a partir de Gênesis confirmando o aviso com `"Trocar tradução"`).

## References

- parent — _bmad-output/initiative-v1/tickets/epic-leitor-biblia-pwa/epic-leitor-biblia-pwa.md, section Requirements
- design — _bmad-output/initiative-v1/ux-system-biblia-explicada-v1/DESIGN.md, sections Components, Layout & Spacing
- design — _bmad-output/initiative-v1/ux-system-biblia-explicada-v1/EXPERIENCE.md#component-patterns
- design — _bmad-output/initiative-v1/ux-system-biblia-explicada-v1/EXPERIENCE.md#accessibility-floor
- design — _bmad-output/initiative-v1/ux-system-biblia-explicada-v1/EXPERIENCE.md#key-flows
- design — _bmad-output/initiative-v1/ux-system-biblia-explicada-v1/mockups/key-screens-serena-moderna.html
- architecture — _bmad-output/initiative-v1/tickets/epic-leitor-biblia-pwa/arch-epic-leitor-biblia-pwa/arch-epic-leitor-biblia-pwa.md (AD-8, AD-9)
- architecture — _bmad-output/initiative-v1/tickets/epic-leitor-biblia-pwa/arch-epic-leitor-biblia-pwa/contract.yaml
