---
tracker_id: "35"
id: 1
type: story
title: "Substituir o acervo deuterocanônico local por Pe. Matos Soares (1956)"
parent: epic-traducoes-ntlh-matos-soares
covers:
  - E05-REQ-01
  - E05-REQ-02
  - E05-REQ-03
  - E05-REQ-04
okrs:
  - OKR-1
  - OKR-3
  - OKR-4
invariants:
  - INV-1
context:
  - _bmad-output/initiative-v1/solution-design-api-bible-ntlh-e-matos-soares/solution-design-api-bible-ntlh-e-matos-soares.md
  - _bmad-output/initiative-v1/arch-spine-biblia-explicada-v1/arch-spine-biblia-explicada-v1.md
  - _bmad-output/initiative-v1/tickets/epic-leitor-biblia-pwa/arch-epic-leitor-biblia-pwa/contract.yaml
  - _bmad-output/initiative-v1/tickets/epic-liturgia-diaria/arch-epic-liturgia-diaria/contract.yaml
after:
  - epic-liturgia-diaria
assignee: ""
refined: true
hitl: false
risk: medium
remote: "https://github.com/edupereira027-maker/biblia-explicada/issues/35"
tracker_status: backlog
---

# Substituir o acervo deuterocanônico local por Pe. Matos Soares (1956)

## Description

Substitui os 7 livros deuterocanônicos estáticos de Figueiredo (séc. XVIII) pela edição **Pe. Matos Soares (1956, Novo Acordo Ortográfico)** em domínio público/`CC0`, mantendo carregamento sob demanda (`AD-3`), atribuição na Liturgia Diária e cache PWA versionado (`pd-bible-pt-v2`). Entrega o provedor local Pe. Matos Soares e a base de cache/liturgia consumidos por `5.2` e `5.3`.

## Requirements

- **E05-REQ-01 (OKR-1) — Acervo local Pe. Matos Soares (1956):** The local public-domain provider shall serve the seven Portuguese deuterocanonical books from Pe. Matos Soares (1956) JSON files under lazy loading.
- **E05-REQ-02 (OKR-3) — Fallback litúrgico em Pe. Matos Soares:** IF a Portuguese liturgical reading uses a deuterocanonical book, THEN the liturgy service shall load Pe. Matos Soares (1956) locally with attribution.
- **E05-REQ-03 (OKR-4) — Cache PWA versionado do acervo local:** WHEN the service worker caches local deuterocanonical JSON files, the service worker shall store them in the versioned `pd-bible-pt-v2` cache.
- **E05-REQ-04 — Validação de integridade do acervo deuterocanônico:** IF a local deuterocanonical book asset fails schema or verse validation, THEN the local provider shall reject it with an explicit error.

## Invariants & Boundaries

- Binding invariants: `INV-1` (Licenciamento compatível de textos)
- Must not change: Manter intactas as regras do calendário litúrgico brasileiro (`AD-12`), os 7 códigos USFM canônicos (`TOB`, `JDT`, `WIS`, `SIR`, `BAR`, `1MA`, `2MA`) e o carregamento fora do bundle JS inicial (`AD-3`).

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E05-REQ-01 (OKR-1) | Solicitação dos 7 livros (`TOB`, `JDT`, `WIS`, `SIR`, `BAR`, `1MA`, `2MA`) no provedor local | Cada livro carrega sob demanda com texto legível Pe. Matos Soares (1956, Novo Acordo Ortográfico), licença domínio público/`CC0` e versículos íntegros | Teste automatizado (unitário + script de ingestão) e revisão de leitura |
| E05-REQ-02 (OKR-3) | Data litúrgica em PT contendo leitura deuterocanônica (ex.: Sabedoria, Eclesiástico ou Tobias) | Liturgia renderiza o recorte exato em Pe. Matos Soares (1956) exibindo atribuição sem disparar erro | Teste automatizado + UI |
| E05-REQ-03 (OKR-4) | Inspeção da configuração Workbox e recarga repetida de leitura deuterocanônica | Assets locais usam cache `pd-bible-pt-v2` (invalidando `pd-bible-pt-v1`) com resposta ≤ 500ms em cache | Teste unitário de config PWA + DevTools |
| E05-REQ-04 | Asset JSON corrompido, versão de schema inválida ou capítulo sem versículos válidos | Provedor/script rejeita o arquivo com erro explícito em vez de renderizar texto truncado | Teste negativo automatizado |

Verify: Abrir na Liturgia Diária uma data com leitura deuterocanônica (ex.: Sabedoria ou Eclesiástico) e confirmar o texto em Pe. Matos Soares (1956), a atribuição exibida e o cache `pd-bible-pt-v2` sem regressão nos 7 livros.

## References

- parent — _bmad-output/initiative-v1/tickets/epic-traducoes-ntlh-matos-soares/epic-traducoes-ntlh-matos-soares.md, section Requirements
- solution-design — _bmad-output/initiative-v1/solution-design-api-bible-ntlh-e-matos-soares/solution-design-api-bible-ntlh-e-matos-soares.md, sections Proposed solution, Rollout and risks
- architecture — _bmad-output/initiative-v1/arch-spine-biblia-explicada-v1/arch-spine-biblia-explicada-v1.md, sections Invariants and decisions (AD-2, AD-3, AD-5)
- architecture — _bmad-output/initiative-v1/tickets/epic-leitor-biblia-pwa/arch-epic-leitor-biblia-pwa/contract.yaml
- architecture — _bmad-output/initiative-v1/tickets/epic-liturgia-diaria/arch-epic-liturgia-diaria/contract.yaml

## Notes

- Decision (2026-12-29): Substitui a decisão `AD-13` (Figueiredo) por Pe. Matos Soares (1956, Novo Acordo Ortográfico) em domínio público/`CC0`, mantendo o schema JSON v1 sob lazy-load (`AD-3`).
- Risk note: Risco `medium` por depender da qualidade de OCR/contagem de capítulos e versículos da fonte pública de Pe. Matos Soares (1956); validar contagem de capítulos/versículos e recortes litúrgicos dos 7 livros no script de ingestão antes de concluir.
