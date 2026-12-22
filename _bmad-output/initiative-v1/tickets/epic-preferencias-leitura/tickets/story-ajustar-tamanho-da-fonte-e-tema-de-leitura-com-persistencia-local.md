---
tracker_id: "13"
id: 1
type: story
title: "Ajustar tamanho da fonte e tema de leitura com persistência local"
parent: epic-preferencias-leitura
covers:
  - E02-REQ-01
  - E02-REQ-02
  - E02-REQ-03
  - E02-REQ-04
  - E02-REQ-05
  - E02-REQ-06
  - E02-REQ-07
  - E02-REQ-08
  - E02-REQ-09
  - E02-REQ-10
okrs:
  - OKR-1
invariants:
  - INV-3
  - INV-4
context:
  - _bmad-output/initiative-v1/ux-system-biblia-explicada-v1/DESIGN.md
  - _bmad-output/initiative-v1/ux-system-biblia-explicada-v1/EXPERIENCE.md
  - _bmad-output/initiative-v1/arch-spine-biblia-explicada-v1/arch-spine-biblia-explicada-v1.md
after:
  - epic-leitor-biblia-pwa
assignee: ""
refined: true
hitl: false
risk: low
remote: "https://github.com/edupereira027-maker/biblia-explicada/issues/13"
tracker_status: backlog
---

# Ajustar tamanho da fonte e tema de leitura com persistência local

## Description

O usuário abre o painel `Aa` no cabeçalho para aumentar ou diminuir o tamanho da fonte (`14px`–`26px`) e alternar entre os temas **Noturno**, **Claro** e **Sépia** com aplicação imediata em toda a leitura. As preferências permanecem salvas exclusivamente no aparelho e ficam expostas em contexto global e variáveis CSS `:root` para Bíblia (`E01`) e Liturgia Diária (`E03`).

## Requirements

- **E02-REQ-01 — Padrão inicial:** The application shall initialize Reading Preferences to the Noturno theme and 18px font size when no saved preferences exist.
- **E02-REQ-02 — Abertura do painel Aa:** WHEN the user activates the Aa control in the header, THE application shall open the Reading Preferences panel and close any other open sheet.
- **E02-REQ-03 — Ajuste de fonte:** WHEN the user decreases or increases font size, THE application shall adjust the reading font size in 2px steps within 14px to 26px.
- **E02-REQ-04 — Limites da fonte:** WHEN font size reaches 14px or 26px, THE application shall disable the corresponding decrease or increase control to prevent out-of-range values.
- **E02-REQ-05 (OKR-1) — Troca de tema:** WHEN the user selects Noturno, Claro, or Sépia, THE application shall apply the selected theme palette immediately across all reading and chrome surfaces.
- **E02-REQ-06 — Persistência local:** WHEN the user changes font size or theme, THE application shall persist Reading Preferences exclusively in local device storage (`INV-4`).
- **E02-REQ-07 (OKR-1) — Restauração ao abrir:** WHEN the application loads with saved Reading Preferences, THE application shall restore and apply the saved font size and theme immediately.
- **E02-REQ-08 — Fallback de storage:** IF local device storage is unavailable or contains invalid preference data, THEN THE application shall apply default Reading Preferences in memory without crashing (`INV-4`).
- **E02-REQ-09 (OKR-1) — Contrato global:** The application shall expose Reading Preferences state and global reading tokens for immediate consumption by Bible and Daily Liturgy screens.
- **E02-REQ-10 (OKR-1) — Conforto e alvos de toque:** The application shall keep reading controls at 44x44px minimum touch targets and avoid horizontal overflow up to 26px font size.

## Invariants & Boundaries

- Binding invariants: `INV-3` (zero segredos no repositório), `INV-4` (dados apenas no aparelho, via `StoragePort` com chave `biblia_explicada:v1:preferences`).
- Must not change: Navegação de livros/capítulos/traduções de `E01` e contrato de `StoragePort` existente (`last-reading`).
- Out of scope: Status da conta OpenRouter no painel `Aa` (`E04`), sincronização em nuvem e conteúdo da Liturgia Diária (`E03`).

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E02-REQ-01 | Primeira abertura sem `preferences` no storage | `:root` recebe tema `Noturno` (`#141619`/`#ECEAE4`) e `--reading-font-size: 18px` | Teste unitário/componente (Vitest) |
| E02-REQ-02 | Sheet de referência ou tradução aberto; usuário toca em `Aa` | Sheet anterior fecha e painel `Aa` abre; tocar em `Aa` novamente ou fora fecha o painel | Teste de componente (Testing Library) |
| E02-REQ-03 / E02-REQ-04 | Cliques sucessivos em `A+` até `26px` e `A−` até `14px` | Fonte varia em passos de `2px`; `A+` desabilita em `26px` e `A−` desabilita em `14px` | Teste unitário + componente (Vitest) |
| E02-REQ-05 | Seleção de `Claro`, `Sépia` e `Noturno` | Tokens `:root` (`--reading-bg`, `--reading-fg`, `--surface-raised`, `--accent`, etc.) atualizam imediatamente conforme `DESIGN.md` | Teste de componente + E2E Playwright |
| E02-REQ-06 / E02-REQ-07 | Alterar fonte para `22px` e tema `Sépia`, recarregar página | Preferências salvas em `biblia_explicada:v1:preferences` (sem chamadas de rede) e restauradas no reload | Teste unitário + E2E Playwright |
| E02-REQ-08 | `localStorage` lança erro ou contém JSON inválido/fora da faixa | App aplica `Noturno` e `18px` em memória sem exceção e permite alterar durante a sessão | Teste negativo (Vitest) |
| E02-REQ-09 / E02-REQ-10 | Trocar entre abas `Bíblia` e `Liturgia` com fonte `26px` em `390×844` | Tema e fonte continuam ativos nas duas abas, botões `≥ 44×44px` e `scrollWidth <= clientWidth` | Teste E2E Playwright mobile (`390×844`) |

Verify: Em viewport mobile (`390×844`), abrir `Aa`, aumentar a fonte até `26px` sem overflow horizontal, alternar entre Noturno, Claro e Sépia, recarregar a página e confirmar a restauração local nas abas Bíblia e Liturgia.

## References

- parent — _bmad-output/initiative-v1/tickets/epic-preferencias-leitura/epic-preferencias-leitura.md, section Requirements
- design — _bmad-output/initiative-v1/ux-system-biblia-explicada-v1/DESIGN.md, sections Colors, Typography, Components
- design — _bmad-output/initiative-v1/ux-system-biblia-explicada-v1/EXPERIENCE.md#component-patterns
- architecture — _bmad-output/initiative-v1/arch-spine-biblia-explicada-v1/arch-spine-biblia-explicada-v1.md, sections AD-4, AD-6
