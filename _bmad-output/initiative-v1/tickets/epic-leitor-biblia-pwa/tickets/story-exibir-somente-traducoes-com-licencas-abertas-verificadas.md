---
id: 4
type: story
title: "Exibir somente traduções com licenças abertas verificadas"
parent: epic-leitor-biblia-pwa
covers: [E01-REQ-03]
invariants: [INV-1]
context: [_bmad-output/initiative-v1/ux-system-biblia-explicada-v1/DESIGN.md, _bmad-output/initiative-v1/ux-system-biblia-explicada-v1/EXPERIENCE.md, _bmad-output/initiative-v1/ux-system-biblia-explicada-v1/mockups/key-screens-serena-moderna.html, _bmad-output/initiative-v1/tickets/epic-leitor-biblia-pwa/arch-epic-leitor-biblia-pwa/arch-epic-leitor-biblia-pwa.md, _bmad-output/initiative-v1/tickets/epic-leitor-biblia-pwa/arch-epic-leitor-biblia-pwa/contract.yaml]
after: ["6"]
refined: true
hitl: true
risk: high
tracker_id: "10"
remote: "https://github.com/edupereira027-maker/biblia-explicada/issues/10"
tracker_status: backlog
---

# Exibir somente traduções com licenças abertas verificadas

## Description

O catálogo e o seed passam a apresentar apenas traduções com licenças elegíveis verificadas e créditos exigidos, fornecendo a base filtrada que a história 5 consome. O responsável confere as fontes oficiais das traduções incluídas no seed.

## Requirements

- **E01-REQ-03 — Elegibilidade de licença:** WHEN a provider returns a translation, the catalog service shall include it only when `evaluateTranslationLicense` returns `eligible: true`.
- **E01-REQ-03 — Licença não verificada:** IF license metadata is missing, restrictive, or unrecognized, THEN the provider shall exclude the translation.
- **E01-REQ-03 — Cobertura mínima:** IF an eligible translation contains fewer than 27 books, THEN the catalog service shall exclude it.
- **E01-REQ-03 — Rótulo da licença:** WHEN the selector displays an eligible translation, `TranslationSheet` shall show its verified license label.
- **E01-REQ-03 — Link da licença:** WHEN an eligible translation has a license URL, `TranslationSheet` shall render a safe external link.
- **E01-REQ-03 — Atribuição no seletor:** WHEN a translation requires attribution, `TranslationSheet` shall display its required credit.
- **E01-REQ-03 — Atribuição na leitura:** WHEN the active translation requires attribution, the reader shall display its required credit in chapter metadata.

## Invariants & Boundaries

- Binding invariants: `INV-1` (Licenciamento aberto de textos)
- Must not change: Keep the existing language groups and exclude translations below the established 27-book floor.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E01-REQ-03 | Each allowed license kind in `contract.yaml` | Translation remains eligible and displays the verified license label | Unit tests for `evaluateTranslationLicense` and provider catalogs |
| E01-REQ-03 | Missing, restrictive, or unrecognized license on a translation with at least 27 books | Translation is absent from both provider catalogs and the static seed | Unit tests for both providers and catalog merge |
| E01-REQ-03 | Translation with fewer than 27 books and an eligible license | Translation is absent from the catalog | Catalog service test |
| E01-REQ-03 | Eligible translation has a `licenseUrl` | Selector renders a safe external link to the verified license | Component test for selector |
| E01-REQ-03 | Eligible translation requires attribution | Selector and active chapter metadata show the required credit | Component tests for selector and active chapter |
| INV-1 | Each translation included in the static seed | Its official source confirms the displayed license and required attribution | Manual review by the responsible person |

Verify: Simular licenças permitidas, restritivas, ausentes e desconhecidas; confirmar exclusão ou inclusão correta e exibição de licença e atribuição.

## References

- parent — _bmad-output/initiative-v1/tickets/epic-leitor-biblia-pwa/epic-leitor-biblia-pwa.md, section Requirements
- design — _bmad-output/initiative-v1/ux-system-biblia-explicada-v1/DESIGN.md, section Components
- design — _bmad-output/initiative-v1/ux-system-biblia-explicada-v1/EXPERIENCE.md, section Component Patterns
- design — _bmad-output/initiative-v1/ux-system-biblia-explicada-v1/mockups/key-screens-serena-moderna.html
- architecture — _bmad-output/initiative-v1/tickets/epic-leitor-biblia-pwa/arch-epic-leitor-biblia-pwa/arch-epic-leitor-biblia-pwa.md, section Invariants and decisions (AD-8)
- architecture — _bmad-output/initiative-v1/tickets/epic-leitor-biblia-pwa/arch-epic-leitor-biblia-pwa/contract.yaml, modules.bible.policies.license_enforcement

## Notes

- Risk: High because exposing a translation without verified rights would violate `INV-1`.
- Risk check: Before accepting the catalog, compare each seeded translation's license and required attribution against its official source metadata.
