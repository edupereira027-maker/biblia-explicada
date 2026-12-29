---
tracker_id: "37"
id: 3
type: story
title: "Expor o acervo deuterocanônico Pe. Matos Soares (1956) no leitor da Bíblia"
parent: epic-traducoes-ntlh-matos-soares
covers:
  - E05-REQ-13
  - E05-REQ-14
  - E05-REQ-15
okrs:
  - OKR-1
invariants:
  - INV-1
context:
  - _bmad-output/initiative-v1/solution-design-api-bible-ntlh-e-matos-soares/solution-design-api-bible-ntlh-e-matos-soares.md
  - _bmad-output/initiative-v1/arch-spine-biblia-explicada-v1/arch-spine-biblia-explicada-v1.md
  - _bmad-output/initiative-v1/ux-system-biblia-explicada-v1/DESIGN.md
  - _bmad-output/initiative-v1/ux-system-biblia-explicada-v1/EXPERIENCE.md
  - _bmad-output/initiative-v1/ux-system-biblia-explicada-v1/mockups/key-screens-serena-moderna.html
  - _bmad-output/initiative-v1/tickets/epic-leitor-biblia-pwa/arch-epic-leitor-biblia-pwa/contract.yaml
after:
  - 1
  - 2
  - epic-leitor-biblia-pwa
assignee: ""
refined: true
hitl: false
risk: low
remote: "https://github.com/edupereira027-maker/biblia-explicada/issues/37"
tracker_status: backlog
---

# Expor o acervo deuterocanônico Pe. Matos Soares (1956) no leitor da Bíblia

## Description

Sobre o provedor local entregue em `5.1` e o catálogo compartilhado de `5.2`, promove o item anterior do backlog para expor o acervo deuterocanônico local **Pe. Matos Soares (1956)** como fonte selecionável no leitor da Bíblia, listando apenas os 7 livros deuterocanônicos sob demanda (`AD-3`) sem requisições externas.

## Requirements

- **E05-REQ-13 — Seleção da fonte deuterocanônica local na Bíblia:** WHEN the user opens the Bible translation selector, the catalog service shall list Pe. Matos Soares (1956) as a selectable Portuguese local source.
- **E05-REQ-14 — Escopo de livros da fonte deuterocanônica:** WHEN the user selects Pe. Matos Soares (1956) in the Bible reader, the reference selector shall display only its seven deuterocanonical books.
- **E05-REQ-15 (OKR-1) — Leitura local sem chamada externa:** WHEN the user opens a Pe. Matos Soares (1956) chapter in the Bible reader, the local provider shall render verses without external network requests.

## Invariants & Boundaries

- Binding invariants: `INV-1` (Licenciamento compatível de textos)
- Must not change: Manter intactos o filtro mínimo de livros e licenças para fontes externas (`bible-api`, `helloao`, `api-bible`), o carregamento sob demanda fora do bundle inicial (`AD-3`) e o uso do acervo local como fallback deuterocanônico da Liturgia Diária (`5.1`/`5.2`).

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E05-REQ-13 | Usuário abre o seletor de traduções da Bíblia | Pe. Matos Soares (1956) aparece em Português identificada como fonte local, com atribuição e sem exigir 27 livros | Teste unitário de catálogo + UI |
| E05-REQ-14 | Usuário seleciona Pe. Matos Soares (1956) e abre o seletor de referência | Lista exibe exclusivamente os 7 livros (`TOB`, `JDT`, `WIS`, `SIR`, `BAR`, `1MA`, `2MA`) ajustando referência atual quando fora do escopo | Teste automatizado + UI |
| E05-REQ-15 (OKR-1) | Usuário abre capítulo de um dos 7 livros em Pe. Matos Soares (1956) sem rede externa | Capítulo renderiza integralmente a partir dos JSONs locais/cache `pd-bible-pt-v2` sem chamadas a APIs externas | Teste automatizado / DevTools offline |

Verify: Selecionar **Pe. Matos Soares (1956)** no seletor de traduções da Bíblia, confirmar que apenas os 7 livros deuterocanônicos aparecem no seletor de referência e abrir um capítulo com a rede externa indisponível sem chamadas externas.

## References

- parent — _bmad-output/initiative-v1/tickets/epic-traducoes-ntlh-matos-soares/epic-traducoes-ntlh-matos-soares.md, section Requirements
- solution-design — _bmad-output/initiative-v1/solution-design-api-bible-ntlh-e-matos-soares/solution-design-api-bible-ntlh-e-matos-soares.md, section Proposed solution
- architecture — _bmad-output/initiative-v1/arch-spine-biblia-explicada-v1/arch-spine-biblia-explicada-v1.md, sections Invariants and decisions (AD-2, AD-3)
- design — _bmad-output/initiative-v1/ux-system-biblia-explicada-v1/DESIGN.md, section Components
- design — _bmad-output/initiative-v1/ux-system-biblia-explicada-v1/EXPERIENCE.md#component-patterns
- design — _bmad-output/initiative-v1/ux-system-biblia-explicada-v1/mockups/key-screens-serena-moderna.html
- architecture — _bmad-output/initiative-v1/tickets/epic-leitor-biblia-pwa/arch-epic-leitor-biblia-pwa/contract.yaml

## Notes

- Decision (2026-12-29): Promovida do item de backlog anterior (`story-acervo-deuterocanonico-como-terceira-fonte-biblica.md`) para `E05` como História `5.3`, já com edição fechada em Pe. Matos Soares (1956) e estratégia de lazy-load (`AD-3`) em vez de inclusão no bundle inicial.
- Decision (2026-12-29): Se o usuário selecionar Pe. Matos Soares (1956) no leitor da Bíblia e alternar para a Liturgia Diária, o fallback generalizado de `5.2` (`E05-REQ-11`) resolve automaticamente leituras fora dos 7 livros pela tradução PT completa padrão.
