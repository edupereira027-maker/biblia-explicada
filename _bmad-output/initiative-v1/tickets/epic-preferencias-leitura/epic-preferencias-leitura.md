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
  - _bmad-output/initiative-v1/arch-spine-biblia-explicada-v1/arch-spine-biblia-explicada-v1.md
  - _bmad-output/initiative-v1/ux-system-biblia-explicada-v1/DESIGN.md
  - _bmad-output/initiative-v1/ux-system-biblia-explicada-v1/EXPERIENCE.md
companions:
  - _bmad-output/initiative-v1/prd-biblia-explicada-v1/prd-biblia-explicada-v1.md
  - _bmad-output/initiative-v1/arch-spine-biblia-explicada-v1/arch-spine-biblia-explicada-v1.md
  - _bmad-output/initiative-v1/ux-system-biblia-explicada-v1/DESIGN.md
  - _bmad-output/initiative-v1/ux-system-biblia-explicada-v1/EXPERIENCE.md
after:
  - epic-leitor-biblia-pwa
refined: true
risk: low
status: done
---

# E02: Preferências de leitura

## Description

Entregar controles de tamanho de fonte e cor de fundo salvos somente no aparelho do usuário e aplicados de forma consistente na leitura da Bíblia e prontos para reutilização na tela de liturgia diária da [iniciativa v1](../../initiative-v1.md).

## Outcome

O usuário aumenta ou diminui a fonte e troca a cor de fundo, fecha e reabre o app, e encontra seus ajustes aplicados imediatamente em todas as telas de leitura sem depender de conta ou servidor (`OKR-1`, `INV-4`).

## OKRs

| ID | Measure | Baseline | Passable | Good | Excellent | How Measured | Owning Stories |
| --- | --- | --- | --- | --- | --- | --- | --- |
| OKR-1 — Conforto de leitura | Legibilidade e fluidez no celular (fonte, cor de fundo, leitura de capítulo e arrastar entre leituras da liturgia) | Não existe (protótipo descartado) | Leitura sem zoom manual nem quebra de layout em 100% dos fluxos testados (capítulo e liturgia) | Ajuste de fonte e fundo aplica na hora em Bíblia e liturgia; arrastar entre leituras é fluido sem travar | Experiência percebida pelo autor como igual ou superior ao app Canção Nova para leitura diária | Checklist manual do autor no celular com 3 capítulos e 1 dia de liturgia na homologação da v1 | 2.1 |

## Requirements

- **E02-REQ-01:** The application shall initialize Reading Preferences to the Noturno theme and 18px font size when no saved preferences exist.
- **E02-REQ-02:** WHEN the user activates the Aa control in the header, THE application shall open the Reading Preferences panel and close any other open sheet.
- **E02-REQ-03:** WHEN the user decreases or increases font size, THE application shall adjust the reading font size in 2px steps within 14px to 26px.
- **E02-REQ-04:** WHEN font size reaches 14px or 26px, THE application shall disable the corresponding decrease or increase control to prevent out-of-range values.
- **E02-REQ-05:** WHEN the user selects Noturno, Claro, or Sépia, THE application shall apply the selected theme palette immediately across all reading and chrome surfaces (`OKR-1`).
- **E02-REQ-06:** WHEN the user changes font size or theme, THE application shall persist Reading Preferences exclusively in local device storage (`INV-4`).
- **E02-REQ-07:** WHEN the application loads with saved Reading Preferences, THE application shall restore and apply the saved font size and theme immediately (`OKR-1`).
- **E02-REQ-08:** IF local device storage is unavailable or contains invalid preference data, THEN THE application shall apply default Reading Preferences in memory without crashing (`INV-4`).
- **E02-REQ-09:** The application shall expose Reading Preferences state and global reading tokens for immediate consumption by Bible and Daily Liturgy screens (`OKR-1`).
- **E02-REQ-10:** The application shall keep reading controls at 44x44px minimum touch targets and avoid horizontal overflow up to 26px font size (`OKR-1`).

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
- arch-spine — _bmad-output/initiative-v1/arch-spine-biblia-explicada-v1/arch-spine-biblia-explicada-v1.md, sections AD-4, AD-6, Contract index
- design — _bmad-output/initiative-v1/ux-system-biblia-explicada-v1/DESIGN.md, sections Colors, Typography, Components
- experience — _bmad-output/initiative-v1/ux-system-biblia-explicada-v1/EXPERIENCE.md, sections Information Architecture, Component Patterns, Accessibility Floor

## Notes

- Saved from PRD: Opção de aumentar ou diminuir a fonte; opção de alterar a cor de fundo; preferências salvas somente no aparelho e aplicadas na Bíblia e na liturgia.
- Decision (2026-12-22): `prd-epic`, `ux-epic`, and `arch-epic` dispensados para `E02` — comportamento, tokens visuais (`DESIGN.md`, `EXPERIENCE.md`) e contrato de persistência (`arch-spine` `AD-4`/`AD-6`) já estão fechados na iniciativa.
