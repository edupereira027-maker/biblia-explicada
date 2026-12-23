---
id: 2
type: story
title: "Selecionar versículos ou capítulo na Bíblia para explicar com IA"
parent: epic-explicar-com-ia
covers: [E04-REQ-01, E04-REQ-02, E04-REQ-04, E04-REQ-09]
okrs: [OKR-2, OKR-4]
invariants: [INV-5, INV-6]
context: [_bmad-output/initiative-v1/ux-system-biblia-explicada-v1/DESIGN.md, _bmad-output/initiative-v1/tickets/epic-explicar-com-ia/ux-epic-explicar-com-ia/EXPERIENCE.md, _bmad-output/initiative-v1/tickets/epic-explicar-com-ia/ux-epic-explicar-com-ia/mockups/e04-explicar-com-ia.html, _bmad-output/initiative-v1/tickets/epic-explicar-com-ia/arch-epic-explicar-com-ia/arch-epic-explicar-com-ia.md, _bmad-output/initiative-v1/tickets/epic-explicar-com-ia/arch-epic-explicar-com-ia/contract.yaml]
after: ["20", "1"]
refined: true
hitl: false
risk: medium
tracker_id: "21"
remote: "https://github.com/edupereira027-maker/biblia-explicada/issues/21"
tracker_status: backlog
---

# Selecionar versículos ou capítulo na Bíblia para explicar com IA

## Description

No leitor da Bíblia, o usuário toca em um ou mais versículos para destacar e abrir a barra flutuante "Explicar N versículos" (com limpar ×) ou toca em "Explicar capítulo" (topo/rodapé), reutilizando a gaveta global da Story 1 com orientação clara se o capítulo passar de 12.000 caracteres.

## Requirements

- **E04-REQ-01 (OKR-2) — Seleção múltipla de versículos:** WHEN the user taps Bible verses in the reader, the Bible reader shall toggle visual highlight on each tapped verse.
- **E04-REQ-01 — Barra contextual flutuante:** WHILE one or more verses are selected, the Bible reader shall display a floating explain bar with verse count, compact reference, and clear button.
- **E04-REQ-01 — Limpeza da seleção:** WHEN the user taps the clear button on the floating bar, the Bible reader shall deselect all verses and hide the bar.
- **E04-REQ-01 — Disparo da explicação de versículos:** WHEN the user taps the floating explain bar, the app shall open the global explanation drawer with the exact sliced passage.
- **E04-REQ-02 (OKR-2) — Gatilho de capítulo inteiro:** WHEN a chapter finishes loading, the Bible reader shall display discrete "Explicar capítulo" buttons at the top and bottom of the chapter.
- **E04-REQ-02 — Disparo da explicação de capítulo:** WHEN the user taps "Explicar capítulo", the app shall open the global explanation drawer with the entire loaded chapter passage.
- **E04-REQ-04 (OKR-2) — Fidelidade ao trecho bíblico:** WHEN opening an explanation from the Bible reader, the app shall pass the exact selected verses or chapter text without altering verse content.
- **E04-REQ-04 — Orientação para capítulos longos:** IF the selected Bible chapter exceeds 12,000 characters, THEN the explanation drawer shall show the size-limit guidance with a button returning to verse selection.
- **E04-REQ-09 (OKR-4) — Reset e cancelamento na navegação:** WHEN the user changes chapter or translation in the Bible reader, the app shall clear verse selection and abort any active streaming request.

## Invariants & Boundaries

- Binding invariants: `INV-5` (saída sem login na IA), `INV-6` (fidelidade ao trecho selecionado).
- Must not change: destaque temporário de salto para versículo (`jumpedVerse`), seletores de referência e tradução de `E01` (PT, ES, EN), preferências visuais de `E02` e contrato da `ExplanationDrawer` entregue pela Story 1.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E04-REQ-01 | Toque em 1 versículo, vários versículos (contíguos e não contíguos) e botão limpar (`×`) | Versículos destacados em azul suave, barra exibe contagem e referência compacta (ex.: `João 15:4–5`), `×` limpa seleção e oculta a barra | Automated UI/E2E test |
| E04-REQ-01 / E04-REQ-04 | Toque na barra flutuante com 1 versículo ou bloco selecionado | Gaveta global abre com badge exato e prompt contém apenas os versículos selecionados (`INV-6`); funciona em PT, ES e EN | Automated integration/E2E test |
| E04-REQ-02 / E04-REQ-04 | Toque em "Explicar capítulo" (topo e rodapé) em capítulo normal vs. > 12.000 caracteres | Capítulo normal abre explicação completa; capítulo > 12.000 chars exibe aviso sem truncar e botão "Voltar e selecionar versículos" | Automated UI/E2E test |
| E04-REQ-09 | Troca de capítulo ou tradução com versículos selecionados ou streaming ativo | Seleção é limpa, barra flutuante desaparece e `AbortController` cancela o streaming ativo | Automated UI test |

Verify: Na Bíblia, selecionar 1 versículo, um bloco de versículos e o capítulo inteiro envia o texto literal exato à gaveta de explicação; capítulos > 12.000 caracteres exibem o aviso de limite sem truncar, e trocar capítulo ou tradução limpa a seleção e cancela o streaming ativo.

## References

- parent — _bmad-output/initiative-v1/tickets/epic-explicar-com-ia/epic-explicar-com-ia.md, section Requirements
- design — _bmad-output/initiative-v1/ux-system-biblia-explicada-v1/DESIGN.md
- design — _bmad-output/initiative-v1/tickets/epic-explicar-com-ia/ux-epic-explicar-com-ia/EXPERIENCE.md#component-patterns
- design — _bmad-output/initiative-v1/tickets/epic-explicar-com-ia/ux-epic-explicar-com-ia/EXPERIENCE.md#key-flows
- design — _bmad-output/initiative-v1/tickets/epic-explicar-com-ia/ux-epic-explicar-com-ia/EXPERIENCE.md#state-patterns
- design — _bmad-output/initiative-v1/tickets/epic-explicar-com-ia/ux-epic-explicar-com-ia/mockups/e04-explicar-com-ia.html
- architecture — _bmad-output/initiative-v1/tickets/epic-explicar-com-ia/arch-epic-explicar-com-ia/arch-epic-explicar-com-ia.md (AD-17, AD-20)
- architecture — _bmad-output/initiative-v1/tickets/epic-explicar-com-ia/arch-epic-explicar-com-ia/contract.yaml
