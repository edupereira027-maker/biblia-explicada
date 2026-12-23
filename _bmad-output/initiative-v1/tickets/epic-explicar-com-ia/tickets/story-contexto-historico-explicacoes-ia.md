---
tracker_id: "9"
remote: "https://github.com/edupereira027-maker/biblia-explicada/issues/9"
id: 3
type: story
title: "Consultar contexto histórico em aba dedicada na janela de IA (Bíblia e Liturgia)"
parent: epic-explicar-com-ia
okrs:
  - OKR-2
  - OKR-3
  - OKR-4
invariants:
  - INV-2
  - INV-4
  - INV-5
  - INV-6
context:
  - _bmad-output/initiative-v1/tickets/epic-explicar-com-ia/epic-explicar-com-ia.md
  - _bmad-output/initiative-v1/tickets/epic-explicar-com-ia/arch-epic-explicar-com-ia/arch-epic-explicar-com-ia.md
  - _bmad-output/initiative-v1/tickets/epic-explicar-com-ia/ux-epic-explicar-com-ia/EXPERIENCE.md
  - _bmad-output/initiative-v1/ux-system-biblia-explicada-v1/DESIGN.md
after:
  - 1
  - 2
refined: true
hitl: false
risk: medium
tracker_status: done
---

# Consultar contexto histórico em aba dedicada na janela de IA (Bíblia e Liturgia)

## Description

Permitir que o leitor consulte o contexto histórico e cultural de qualquer passagem da Bíblia (versículos selecionados ou capítulo inteiro) ou leitura da Liturgia Diária em uma aba dedicada ("Contexto histórico") dentro da mesma janela/gaveta de IA — com chamada de IA independente, texto em fluxo contínuo e o mesmo fallback sem login "Abrir no Gemini" — preservando intacta a aba atual de explicações ("Em linguagem simples" e "Como aplicar hoje").

## Requirements

- **REQ-01 — Acionamento na Bíblia e na Liturgia (mesma janela com abas):** WHEN the user requests historical context for Bible verses (via barra flutuante Opção A), a Bible chapter (topo/rodapé), or a liturgy reading — or switches to the "Contexto histórico" tab inside the AI drawer — the app shall open or switch the unified AI drawer to the dedicated "Contexto histórico" tab without mutating the "Explicação" tab.
- **REQ-02 — Chamada de IA independente e fiel ao trecho:** WHEN the "Contexto histórico" tab starts a request, the AI service shall send an independent prompt containing the exact selected passage text (`OKR-2`, `OKR-3`, `INV-6`).
- **REQ-03 — Limite de tamanho do trecho:** IF the selected passage exceeds 12,000 characters, THEN the "Contexto histórico" tab shall block the request and prompt selecting fewer verses (`INV-6`).
- **REQ-04 — Conteúdo histórico e cultural em texto contínuo no prompt:** WHEN building the historical-context prompt, the prompt builder shall instruct the AI to cover customs, social conditions, and historical parallels in continuous pt-BR prose without rigid section headings (`OKR-2`).
- **REQ-05 — Expectativa de vida contextualizada:** WHEN the historical-context prompt requests demographic context, it shall instruct the AI to state population scope and limitations for life-expectancy estimates.
- **REQ-06 — Transparência sobre evidência incerta:** WHEN building the historical-context prompt, the prompt builder shall instruct the AI to state uncertainty instead of presenting disputed claims as fact.
- **REQ-07 — Streaming, timeout e cancelamento:** WHEN streaming historical context, the AI service shall abort after 60 seconds without a first token, when the user switches tabs, or when the user closes the drawer (`OKR-4`).
- **REQ-08 — Fallback sem login "Abrir no Gemini":** IF no OpenRouter session exists, THEN the "Contexto histórico" tab shall offer copying the prepared historical prompt and opening Gemini Web (`INV-5`, `INV-6`).
- **REQ-09 — Recuperação de falhas na chamada:** IF the historical-context request fails with 401, 429, timeout, or network error, THEN the "Contexto histórico" tab shall avoid auto-retry and offer Gemini fallback (`INV-5`, `OKR-4`).
- **REQ-10 — Preferências visuais sem histórico persistido:** WHEN displaying historical context, the tab shall apply the active reading theme and font size without persisting historical-context history (`INV-4`).

## Invariants & Boundaries

- Binding invariants: `INV-2` (zero chave de IA do projeto), `INV-4` (dados apenas no aparelho), `INV-5` (saída sem login na IA), `INV-6` (fidelidade ao trecho selecionado).
- Must not change: the existing "Explicação" tab's request flow, prompt, or its “Em linguagem simples” and “Como aplicar hoje” sections.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| REQ-01 | User triggers historical context from Bible verses (Opção A floating bar), Bible chapter, or liturgy reading, or switches tab inside the AI drawer | Unified AI drawer opens/switches directly to the "Contexto histórico" tab without mutating the "Explicação" tab | Automated UI test |
| REQ-02, REQ-04, REQ-05, REQ-06 | Prompt built for Bible or liturgy passage | Prompt contains exact passage text and pt-BR instructions for continuous prose covering customs, social conditions, parallels, life-expectancy caveats, and uncertainty disclosure | Automated unit test |
| REQ-03 | Passage exceeding 12,000 characters | Tab displays length warning and does not call AI provider | Automated unit/UI test |
| REQ-07, REQ-09 | Stream times out at 60s, user switches tabs/closes drawer, or provider returns 401/429/network error | Request aborts cleanly, no auto-retry occurs, and Gemini fallback is offered | Automated service/UI test |
| REQ-08 | No OpenRouter session connected | Tab copies the exact historical-context prompt and opens Gemini Web (with manual-copy fallback if clipboard fails) | Automated UI test |
| REQ-10 | Active theme and reading font size changed | Historical-context tab reflects theme and `--reading-font-size` and stores no history | Automated UI test |
| REQ-04, REQ-05, REQ-06 | Manual check with 1 passage with strong historical context and 1 with disputed/sparse dating | Response explains customs/parallels clearly in continuous prose and states limitations without inventing facts | Manual acceptance test |

Verify: Abrir um trecho na Bíblia (barra flutuante Opção A e capítulo) e uma leitura na Liturgia, acionar o contexto histórico na aba dedicada da janela de IA (com OpenRouter e no fallback "Abrir no Gemini") e confirmar que a aba "Explicação" padrão permanece inalterada.

## References

- epic — _bmad-output/initiative-v1/tickets/epic-explicar-com-ia/epic-explicar-com-ia.md, sections Requirements, Invariants, and Boundaries
- initiative — _bmad-output/initiative-v1/initiative-v1.md, sections OKRs and Invariants
- arch-epic — _bmad-output/initiative-v1/tickets/epic-explicar-com-ia/arch-epic-explicar-com-ia/arch-epic-explicar-com-ia.md, sections AD-16 to AD-20
- ux-epic — _bmad-output/initiative-v1/tickets/epic-explicar-com-ia/ux-epic-explicar-com-ia/EXPERIENCE.md (section Addendum — Contexto histórico na mesma janela)
- ux-mockup — _bmad-output/initiative-v1/tickets/epic-explicar-com-ia/ux-epic-explicar-com-ia/mockups/story-contexto-historico.html
- ux — _bmad-output/initiative-v1/ux-system-biblia-explicada-v1/DESIGN.md

## Notes

- Decision (2026-12-23, UX revisado): Contexto histórico roda na **mesma janela/gaveta de IA** em aba segmentada dedicada (`Explicação` | `Contexto histórico`) com chamada de IA independente e texto em **fluxo contínuo** (sem 3 blocos rígidos), preservando intacta a aba atual de explicações ("Em linguagem simples" e "Como aplicar hoje") e o suporte ao fallback sem login "Abrir no Gemini".
- Decision (2026-12-23, UX): Barra flutuante mobile adota **Opção A** (linha superior com referência + `×`, linha inferior 50/50 com `Explicar` e `Contexto histórico` ≥ `44px`); capítulo e Liturgia usam par de botões lado a lado. Protótipo validado em `ux-epic-explicar-com-ia/mockups/story-contexto-historico.html`.
- Decision (2026-12-23): Aplica-se a todas as leituras — Bíblia (versículos selecionados e capítulo inteiro) e Liturgia Diária.
- Decision (2026-12-23): Não exige citação obrigatória de fontes bibliográficas na resposta ao leitor; basta instruir a IA a diferenciar evidência histórica de incerteza/limitações.
- Decision (2026-12-23): Risco mantido em `medium`, com cobertura de testes automatizados (prompt, serviço, abas/gaveta e fallback) além da validação manual de qualidade histórica.
- Decision (2026-12-23): Timeout de primeiro token para a chamada de contexto histórico definido em 60 segundos (`REQ-07`), adotado como novo padrão global em `AD-18` (`arch-epic-explicar-com-ia.md`).
- Decision (2026-12-23): Retomada OAuth PKCE (`sessionStorage` / `pendingRequest`) deve distinguir qual aba reabrir (`explanation` vs. `historical-context`) ao retornar de `/auth/callback`.
