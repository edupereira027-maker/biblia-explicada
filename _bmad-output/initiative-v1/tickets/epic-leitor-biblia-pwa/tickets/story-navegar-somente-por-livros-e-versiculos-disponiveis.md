---
id: 5
type: story
title: "Navegar somente por livros e versículos disponíveis"
parent: epic-leitor-biblia-pwa
covers: [E01-REQ-03, E01-REQ-05, E01-REQ-09]
okrs: [OKR-1, OKR-4]
invariants: [INV-1]
context: [_bmad-output/initiative-v1/ux-system-biblia-explicada-v1/DESIGN.md, _bmad-output/initiative-v1/ux-system-biblia-explicada-v1/EXPERIENCE.md, _bmad-output/initiative-v1/ux-system-biblia-explicada-v1/mockups/key-screens-serena-moderna.html, _bmad-output/initiative-v1/tickets/epic-leitor-biblia-pwa/arch-epic-leitor-biblia-pwa/arch-epic-leitor-biblia-pwa.md, _bmad-output/initiative-v1/tickets/epic-leitor-biblia-pwa/arch-epic-leitor-biblia-pwa/contract.yaml]
after: ["7", "10"]
refined: true
hitl: true
risk: medium
tracker_id: "11"
remote: "https://github.com/edupereira027-maker/biblia-explicada/issues/11"
tracker_status: backlog
---

# Navegar somente por livros e versículos disponíveis

## Description

Sobre a PWA instalável da história 3 e o catálogo filtrado da história 4, a navegação oferece apenas livros e versículos presentes na tradução escolhida e informa quando uma referência não está disponível. O responsável valida a leitura da PWA instalada em aparelho e redes reais.

## Requirements

- **E01-REQ-03 — Escopo pelos livros disponíveis:** WHEN a provider returns a book list, the catalog service shall derive translation scope from the returned USFM book IDs.
- **E01-REQ-03 — Escopo parcial:** WHEN a translation contains an incomplete book subset, the catalog service shall classify its scope as `partial`.
- **E01-REQ-03 — Metadados do seed:** WHEN the static seed defines a translation, the catalog seed shall match its verified source book count and derived scope.
- **E01-REQ-09 — Falha ao consultar livros:** IF a translation is unknown or its book lookup fails or returns empty, THEN the service shall raise `AppError` without substituting the full canon.
- **E01-REQ-09 — Recuperação de livros indisponíveis:** IF book lookup raises `AppError`, THEN the reader shall show the existing Portuguese recovery action to retry or switch translations.
- **E01-REQ-05 — Versículos existentes:** WHEN chapter data is loaded, `ReferenceSheet` shall offer only verse numbers present in `Passage.verses`.
- **E01-REQ-05 — Capítulo ainda não carregado:** IF chapter data is unavailable, THEN `ReferenceSheet` shall not offer verse numbers before that chapter loads.
- **E01-REQ-05 — Versículo ausente:** IF the requested verse is absent after chapter loading, THEN the reader shall keep the chapter visible.
- **E01-REQ-05 — Aviso de versículo ausente:** IF the requested verse is absent after chapter loading, THEN the reader shall show a non-blocking `pt-BR` notice.
- **OKR-1 — Sem overflow:** WHEN the responsible person reads three chapters covering PT, ES, and EN, the installed PWA shall show no horizontal overflow.
- **OKR-1 — Sem zoom manual:** WHEN the responsible person reads three chapters covering PT, ES, and EN, the installed PWA shall not require manual zoom.
- **OKR-4 — Carga em rede real:** WHEN a chapter loads over 4G or Wi-Fi, the reader shall render it within three seconds.
- **OKR-4 — Retorno em cache:** WHEN the user reopens a cached chapter, the reader shall render it within 500 milliseconds.

## Invariants & Boundaries

- Binding invariants: `INV-1` (Licenciamento aberto de textos)
- Must not change: Preserve the selected translation's actual book coverage and the existing chapter-loading recovery behavior.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E01-REQ-03 | Complete, NT-only, deuterocanonical, and partial book lists | Each translation receives the scope derived from its actual USFM book IDs | Unit tests for `deriveTranslationScope` and provider book lists |
| E01-REQ-03 | HelloAO `por_bsl` source record reports 66 books | Seed reports 66 books and `full` scope, not 81 or `with-deutero` | Catalog seed test against verified source data |
| E01-REQ-09 | Unknown translation ID, failed book request, or empty book list | Service raises `AppError`; it does not offer the full 66-book canon | Catalog service tests |
| E01-REQ-09 | Book lookup raises `AppError` | Reader shows a Portuguese recovery action to retry or switch translations | Reader component test |
| E01-REQ-05 | Loaded chapters with fewer than 50 and more than 50 verses | Selector offers exactly the numbers returned in `Passage.verses` | Reference selector component tests |
| E01-REQ-05 | Target chapter data is not yet loaded or unavailable | Selector withholds verse numbers until the chapter loads | Reference selector component test |
| E01-REQ-05 | User requests a verse absent from the selected chapter | Chapter remains visible with a non-blocking Portuguese notice | Reader component test |
| OKR-1 / OKR-4 / INV-1 | Installed PWA on a phone, without API mocks, reading three chapters across PT/ES/EN on 4G and Wi-Fi | Only verified open translations appear; no horizontal overflow or manual zoom; network loads are ≤3s and cached revisit is ≤500ms | Manual acceptance checklist with recorded timings |

Verify: Testar escopos completos, parciais e NT, falhas de catálogo, capítulos com menos e mais de 50 versículos e referência ausente; medir a leitura na PWA instalada.

## References

- parent — _bmad-output/initiative-v1/tickets/epic-leitor-biblia-pwa/epic-leitor-biblia-pwa.md, sections Requirements and Done when
- design — _bmad-output/initiative-v1/ux-system-biblia-explicada-v1/DESIGN.md, section Components
- design — _bmad-output/initiative-v1/ux-system-biblia-explicada-v1/EXPERIENCE.md, sections Component Patterns, State Patterns, and Key Flows
- design — _bmad-output/initiative-v1/ux-system-biblia-explicada-v1/mockups/key-screens-serena-moderna.html
- architecture — _bmad-output/initiative-v1/tickets/epic-leitor-biblia-pwa/arch-epic-leitor-biblia-pwa/arch-epic-leitor-biblia-pwa.md, sections Story seam contracts and Invariants and decisions (AD-8)
- architecture — _bmad-output/initiative-v1/tickets/epic-leitor-biblia-pwa/arch-epic-leitor-biblia-pwa/contract.yaml, modules.bible.policies.catalog_and_reference_safety

## Notes

- Risk: Medium because inaccurate catalog scope or verse choices can send readers to nonexistent passages.
