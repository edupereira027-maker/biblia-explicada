---
id: 2
type: story
title: "Ler a liturgia do dia com carrossel lateral, troca de datas e preferências visuais"
parent: epic-liturgia-diaria
covers:
  - E03-REQ-01
  - E03-REQ-05
  - E03-REQ-06
  - E03-REQ-07
  - E03-REQ-09
  - E03-REQ-10
okrs:
  - OKR-1
  - OKR-3
  - OKR-4
invariants:
  - INV-1
  - INV-4
context:
  - _bmad-output/initiative-v1/ux-system-biblia-explicada-v1/DESIGN.md
  - _bmad-output/initiative-v1/ux-system-biblia-explicada-v1/EXPERIENCE.md
  - _bmad-output/initiative-v1/tickets/epic-liturgia-diaria/arch-epic-liturgia-diaria/arch-epic-liturgia-diaria.md
  - _bmad-output/initiative-v1/tickets/epic-liturgia-diaria/arch-epic-liturgia-diaria/contract.yaml
after:
  - 1
  - epic-preferencias-leitura
refined: true
hitl: false
risk: medium
tracker_id: "17"
remote: "https://github.com/edupereira027-maker/biblia-explicada/issues/17"
tracker_status: backlog
---

# Ler a liturgia do dia com carrossel lateral, troca de datas e preferências visuais

## Description

A tela `/liturgia` exibe a data local e o tempo litúrgico do dia, permitindo arrastar lateralmente ou tocar nas abas em pílula entre `1ª Leitura`, `Salmo`, `2ª Leitura` e `Evangelho` com as preferências visuais de `E02` aplicadas na hora. O usuário também navega entre datas com retorno em 1 toque para `"Hoje"`, recebe aviso de erro recuperável sem travar e tem o gancho pronto para explicação com IA.

## Requirements

- **E03-REQ-01 — Cabeçalho com data local e título litúrgico:** WHEN the user opens `/liturgia`, `LiturgyPage` shall display today's formatted local date and liturgical title (`OKR-1`).
- **E03-REQ-05 — Carrossel lateral e abas sincronizadas:** WHEN the user swipes horizontally or taps a pill tab, `LiturgyPage` shall sync the active tab and reading slide (`OKR-1`).
- **E03-REQ-06 — Navegação entre datas e botão Hoje:** WHEN the user changes the date, `LiturgyPage` shall load that date's readings and display a one-tap "Hoje" button (`OKR-1`).
- **E03-REQ-07 — Preferências visuais aplicadas em tempo real:** WHEN reading preferences change in `Aa`, `LiturgyPage` shall apply `--reading-font-size`, `--reading-bg`, and `--reading-fg` without layout overflow (`OKR-1`, `INV-4`).
- **E03-REQ-09 — Gancho de explicação e atribuição aberta:** WHEN a reading is rendered, `LiturgyPage` shall expose `onExplainReading(reading, day)` and show `attribution` when `usedFallbackPd` is true (`OKR-3`, `INV-1`).
- **E03-REQ-10 — Skeleton, erro recuperável e cancelamento:** IF loading fails or the date changes mid-request, THEN `LiturgyPage` shall abort stale requests and show a "Tentar novamente" button (`OKR-1`, `OKR-4`).

## Invariants & Boundaries

- Binding invariants: `INV-1` (Licenciamento aberto de textos), `INV-4` (Dados apenas no aparelho)
- Must not change: Navegação de 2 abas no rodapé (`Bíblia` e `Liturgia`), comportamento da aba `Bíblia` (`E01`) e persistência de `ReadingPreferences` (`E02`).

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E03-REQ-01 | Usuário abre `/liturgia` em viewport mobile (`390×844`) | Data local por extenso e título litúrgico aparecem no topo sem overflow | Teste componente + E2E Playwright |
| E03-REQ-05 | Dia comum (3 leituras) e domingo (4 leituras); swipe lateral e clique nas abas | Abas em pílula cabem em linha única e sincronizam com o carrossel `scroll-snap` | Teste componente + E2E Playwright |
| E03-REQ-06 | Usuário avança/volta data ou seleciona outra data e toca em `"Hoje"` | Carrega a liturgia da data escolhida, exibe `"Hoje"` e retorna para hoje em 1 toque | Teste componente + E2E Playwright |
| E03-REQ-07 | Usuário altera fonte até `26px` e troca tema (`Noturno`, `Claro`, `Sépia`) no `Aa` | Texto da liturgia atualiza na hora sem corte nem rolagem horizontal indevida | Teste componente + E2E Playwright |
| E03-REQ-09 | Leitura com `usedFallbackPd: true` e callback `onExplainReading` fornecido | Exibe atribuição CC-BY-4.0 discreta e dispara `onExplainReading(reading, day)` com `Passage` exata | Teste componente Vitest |
| E03-REQ-10 | Falha de rede simulada ao carregar data | Exibe aviso claro em `pt-BR` com botão `"Tentar novamente"` mantendo navegação funcional | Teste componente Vitest |

Verify: Em viewport mobile (`390×844`), abrir `/liturgia` em 1 dia comum e 1 domingo, arrastar lateralmente e tocar nas abas sincronizadas, trocar de data e voltar com `"Hoje"`, ajustar fonte/tema no `Aa`, testar erro de rede com `"Tentar novamente"` e rodar `npm test` + Playwright E2E.

## References

- parent — _bmad-output/initiative-v1/tickets/epic-liturgia-diaria/epic-liturgia-diaria.md, section Requirements
- design — _bmad-output/initiative-v1/ux-system-biblia-explicada-v1/DESIGN.md
- design — _bmad-output/initiative-v1/ux-system-biblia-explicada-v1/EXPERIENCE.md#key-flows
- architecture — _bmad-output/initiative-v1/tickets/epic-liturgia-diaria/arch-epic-liturgia-diaria/arch-epic-liturgia-diaria.md (AD-14)
- contract — _bmad-output/initiative-v1/tickets/epic-liturgia-diaria/arch-epic-liturgia-diaria/contract.yaml
