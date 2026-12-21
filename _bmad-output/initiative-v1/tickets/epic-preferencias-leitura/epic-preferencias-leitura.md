---
tracker_id: "2"
remote: "https://github.com/edupereira027-maker/biblia-explicada/issues/2"
type: epic
title: "E02: Preferências de leitura"
parent: initiative-v1
covers:
  - CAP-2
okrs:
  - OKR-1
invariants:
  - INV-3
  - INV-4
sources:
  - _bmad-output/initiative-v1/initiative-v1.md
  - _bmad-output/initiative-v1/prd-biblia-explicada-v1/prd-biblia-explicada-v1.md
companions:
  - _bmad-output/initiative-v1/prd-biblia-explicada-v1/prd-biblia-explicada-v1.md
after:
  - epic-leitor-biblia-pwa
refined: false
risk: low
---

# E02: Preferências de leitura

## Description

Entregar controles de tamanho de fonte e cor de fundo salvos somente no aparelho do usuário e aplicados de forma consistente na leitura da Bíblia e prontos para reutilização na tela de liturgia diária da [iniciativa v1](../../initiative-v1.md).

## Outcome

O usuário aumenta ou diminui a fonte e troca a cor de fundo, fecha e reabre o app, e encontra seus ajustes aplicados imediatamente em todas as telas de leitura sem depender de conta ou servidor (`OKR-1`, `INV-4`).

## OKRs

| ID | Measure | Baseline | Passable | Good | Excellent | How Measured | Owning Stories |
| --- | --- | --- | --- | --- | --- | --- | --- |
| OKR-1 — Conforto de leitura | Legibilidade e fluidez no celular (fonte, cor de fundo, leitura de capítulo e arrastar entre leituras da liturgia) | Não existe (protótipo descartado) | Leitura sem zoom manual nem quebra de layout em 100% dos fluxos testados (capítulo e liturgia) | Ajuste de fonte e fundo aplica na hora em Bíblia e liturgia; arrastar entre leituras é fluido sem travar | Experiência percebida pelo autor como igual ou superior ao app Canção Nova para leitura diária | Checklist manual do autor no celular com 3 capítulos e 1 dia de liturgia na homologação da v1 | A definir no refinamento |

## Invariants

- **INV-3 — Zero segredos no repositório:** The repository shall contain zero API keys, user tokens, or private credentials.
- **INV-4 — Dados apenas no aparelho:** The application shall store Reading Preferences and the User AI Session exclusively on the user device.

## Done when

- O usuário aumenta e diminui o tamanho da fonte e alterna a cor de fundo com aplicação imediata e sem quebra de layout na leitura bíblica (`OKR-1`).
- Ao fechar e reabrir o app, as preferências permanecem salvas exclusivamente no armazenamento local do aparelho, sem envio para servidor (`INV-4`).
- O estado/tema de preferências fica exposto para consumo direto pela tela de liturgia diária (`E03`).

## Boundaries

- Non-goal: Sincronização ou backup de preferências na nuvem (adiado para versões futuras).
- Non-goal: Conteúdo da liturgia diária (`E03`) ou explicações com IA (`E04`).

## References

- parent — _bmad-output/initiative-v1/initiative-v1.md, section Capabilities
- prd — _bmad-output/initiative-v1/prd-biblia-explicada-v1/prd-biblia-explicada-v1.md, section Epic map (E02)

## Notes

- Saved from PRD: Opção de aumentar ou diminuir a fonte; opção de alterar a cor de fundo; preferências salvas somente no aparelho e aplicadas na Bíblia e na liturgia.
