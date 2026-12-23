---
title: "Epic UX Design — E04: Explicar com IA (Bíblia e Liturgia)"
template: ux-epic
version: 1.1.0
status: final
created: "2026-12-23"
updated: "2026-12-23"
sources:
  - _bmad-output/initiative-v1/tickets/epic-explicar-com-ia/epic-explicar-com-ia.md
  - _bmad-output/initiative-v1/tickets/epic-explicar-com-ia/arch-epic-explicar-com-ia/arch-epic-explicar-com-ia.md
  - _bmad-output/initiative-v1/ux-system-biblia-explicada-v1/DESIGN.md
  - _bmad-output/initiative-v1/ux-system-biblia-explicada-v1/EXPERIENCE.md
  - src/features/bible/BibleReaderPage.tsx
  - src/features/bible/ChapterView.tsx
  - src/features/liturgy/LiturgyPage.tsx
  - src/features/preferences/PreferencesSheet.tsx
  - src/shared/ui/AppShell.tsx
---

# Epic UX Design — E04: Explicar com IA (Bíblia e Liturgia)

## Table of Contents

- [Context and inherited system](#context-and-inherited-system) — escopo de `E04`, herança pura do `DESIGN.md` da iniciativa e decisões técnicas aplicáveis
- [Screens and IA](#screens-and-ia) — inventário de superfícies novas/alteradas e mapeamento para `E04-REQ-01`–`E04-REQ-12`
- [Flows and journeys](#flows-and-journeys) — jornadas de seleção na Bíblia, capítulo inteiro, liturgia e retorno OAuth PKCE
- [States and edge cases](#states-and-edge-cases) — matriz completa dos 9 estados da gaveta IA, clipboard manual e teto de 12.000 caracteres
- [Component and visual deltas](#component-and-visual-deltas) — comportamento de seleção múltipla, barra flutuante, botão "Explicar capítulo", painel lateral desktop e seção IA no sheet `Aa`
- [Microcopy and accessibility](#microcopy-and-accessibility) — voz em `pt-BR` sem jargão técnico e piso de legibilidade herdado
- [Mockups and visual references](#mockups-and-visual-references) — protótipo HTML interativo promovido em `mockups/`
- [System impact and deferred](#system-impact-and-deferred) — impacto no sistema UX da iniciativa e itens adiados para v1.1
- [Open questions](#open-questions) — confirmação de ausência de bloqueadores para fatiamento em stories

## Context and inherited system

- **Épico:** [E04: Explicar com IA (Bíblia e Liturgia)](../epic-explicar-com-ia.md) (`CAP-4`).
- **Desenho técnico governante:** [arch-epic-explicar-com-ia.md](../arch-epic-explicar-com-ia/arch-epic-explicar-com-ia.md) (`AD-16` a `AD-20`).
- **Sistema UX herdado (somente leitura):** [DESIGN.md](../../../ux-system-biblia-explicada-v1/DESIGN.md) e [EXPERIENCE.md](../../../ux-system-biblia-explicada-v1/EXPERIENCE.md).
- **Delta de `DESIGN.md`:** omitido — `E04` herda integralmente os tokens de cor, tipografia, espaçamento, formas e componentes já declarados no `DESIGN.md` da iniciativa, sem criar novos tokens globais.
- **Contrato comportamental completo:** [EXPERIENCE.md](EXPERIENCE.md).

## Screens and IA

Todas as 5 superfícies de `E04` (seleção na Bíblia, gatilho na Liturgia, `ExplanationDrawer` global em `AppShell`, seção **"Conta gratuita de IA"** em `PreferencesSheet` e retorno `/auth/callback`) e o mapeamento completo para `E04-REQ-01`–`E04-REQ-12` estão especificados em [EXPERIENCE.md#screens-and-ia](EXPERIENCE.md#screens-and-ia). Não há requisitos puramente não-UI fora desse mapeamento (telemetria local `performance.measure` de `AD-20` é tratada em `arch-epic-explicar-com-ia.md`).

## Flows and journeys

Os 4 fluxos com protagonistas e ramificações de recuperação (seleção múltipla na Bíblia, capítulo inteiro + teto de 12.000 caracteres, leitura da Liturgia e login OpenRouter PKCE com retomada automática e desconexão em `Aa`) estão registrados em [EXPERIENCE.md#key-flows](EXPERIENCE.md#key-flows).

## States and edge cases

A matriz completa de estados (seleção vazia/ativa, desconectado, conectando, streaming, completo, resposta `raw`, erro `429`, sessão expirada `401`, timeout `15s`/rede, cópia manual no Gemini, passagem > 12.000 caracteres e status da conta no sheet `Aa`) e o storyboard de keyframes (`K0` → `K3` / `K-Error` / `K-Limit`) estão detalhados em [EXPERIENCE.md#state-patterns](EXPERIENCE.md#state-patterns).

## Component and visual deltas

As regras de componente para seleção múltipla de versículos, botão **"Explicar capítulo"** (Opção A: topo abaixo do título + rodapé ao fim do capítulo), barra contextual flutuante, `ExplanationDrawer` (bottom sheet `85dvh` no celular e **painel lateral direito** `420px` no desktop, herdando `--reading-font-size` apenas no corpo) e o cartão **"Conta gratuita de IA"** no sheet `Aa` estão especificados em [EXPERIENCE.md#component-patterns](EXPERIENCE.md#component-patterns).

## Microcopy and accessibility

Tabela Do/Don't em `pt-BR` sem jargão técnico, mensagens exatas de erro/fallback e regras de piso de legibilidade (`44×44px`, escala até `26px`, `Escape` e `prefers-reduced-motion`) estão em [EXPERIENCE.md#microcopy-and-accessibility](EXPERIENCE.md#microcopy-and-accessibility).

## Mockups and visual references

- [mockups/e04-explicar-com-ia.html](mockups/e04-explicar-com-ia.html) — protótipo HTML interativo validado pelo usuário (celular + desktop painel lateral, 3 temas, escala de fonte, seleção múltipla, barra flutuante, botão "Explicar capítulo", 9 estados da gaveta e sheet `Aa`), referenciado em [EXPERIENCE.md#mockups-and-visual-references](EXPERIENCE.md#mockups-and-visual-references).

## System impact and deferred

- **Impacto no `ux-system` pai:** Nenhum — todas as decisões de `E04` operam dentro dos tokens e padrões já definidos em `DESIGN.md` e `EXPERIENCE.md` da iniciativa v1.
- **Adiado para `v1.1`:** seção opcional de contexto histórico dentro da `ExplanationDrawer` (já suportada pelo modelo extensível `ExplanationSection` em `AD-18`) e gestos avançados de arrastar para fechar no mobile.

## Open questions

Nenhuma pergunta aberta bloqueante permanece para o fatiamento de `E04` em stories.
