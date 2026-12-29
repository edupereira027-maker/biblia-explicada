---
id: 4
type: story
title: "Aprofundar prompt de contexto histórico com época, história secular da época e olhar cristão"
parent: epic-explicar-com-ia
covers: []
okrs:
  - OKR-2
  - OKR-3
invariants:
  - INV-2
  - INV-4
  - INV-5
  - INV-6
context:
  - _bmad-output/initiative-v1/tickets/epic-explicar-com-ia/epic-explicar-com-ia.md
  - _bmad-output/initiative-v1/tickets/epic-explicar-com-ia/tickets/story-contexto-historico-explicacoes-ia.md
  - _bmad-output/initiative-v1/tickets/epic-explicar-com-ia/arch-epic-explicar-com-ia/arch-epic-explicar-com-ia.md
  - _bmad-output/initiative-v1/tickets/epic-explicar-com-ia/ux-epic-explicar-com-ia/EXPERIENCE.md
after:
  - 3
refined: true
hitl: false
risk: low
---

# Aprofundar prompt de contexto histórico com época, história secular da época e olhar cristão

## Description

Aprimorar o prompt da aba "Contexto histórico" (Bíblia e Liturgia) para entregar respostas mais concisas e consistentes em prosa contínua: abrindo com a época aproximada do texto e correlacionando o trecho bíblico com o que acontecia no mundo fora da Bíblia naquele período sob um olhar cristão respeitoso, sem alterar o layout da gaveta nem a aba "Explicação".

## Requirements

- **REQ-01 — Abertura com época aproximada:** WHEN building the historical-context prompt, the prompt builder shall instruct the AI to open by situating the passage's approximate historical period (`OKR-2`, `OKR-3`).
- **REQ-02 — Cenário histórico extra-bíblico:** WHEN building the historical-context prompt, the prompt builder shall instruct the AI to describe concurrent extra-biblical historical events from that period (`OKR-2`, `OKR-3`).
- **REQ-03 — Correlação direta com o trecho:** WHEN building the historical-context prompt, the prompt builder shall instruct the AI to correlate those external historical events directly with the selected passage (`OKR-2`, `OKR-3`).
- **REQ-04 — Olhar cristão sem tom devocional:** WHEN building the historical-context prompt, the prompt builder shall instruct the AI to adopt a Christian perspective without turning into a sermon (`OKR-2`).
- **REQ-05 — Prosa contínua concisa e densa:** WHEN building the historical-context prompt, the prompt builder shall require concise continuous pt-BR prose without rigid headings or generic filler (`OKR-2`).
- **REQ-06 — Transparência sobre evidência debatida:** IF historical dating or extra-biblical evidence is disputed, THEN the prompt builder shall instruct the AI to state uncertainty transparently (`OKR-2`).
- **REQ-07 — Expectativa de vida apenas quando pertinente:** IF life-expectancy or demographic estimates apply to the passage, THEN the prompt builder shall instruct the AI to state population scope limitations (`OKR-2`).
- **REQ-08 — Fidelidade literal e paridade no fallback Gemini:** WHEN preparing the historical-context prompt for OpenRouter or Gemini fallback, the prompt builder shall include the exact selected passage text unchanged (`INV-5`, `INV-6`).

## Invariants & Boundaries

- Binding invariants: `INV-2` (zero chave de IA do projeto), `INV-4` (dados apenas no aparelho), `INV-5` (saída sem login na IA), `INV-6` (fidelidade ao trecho selecionado).
- Must not change: o prompt, fluxo e seções da aba "Explicação" ("Em linguagem simples" e "Como aplicar hoje"); o layout em prosa contínua e o timeout de 60s da `ExplanationDrawer`; o limite de 12.000 caracteres; e os arquivos da story concluída `4.3` (`#9`).

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| REQ-01 a REQ-07 | Prompt histórico gerado para passagem bíblica ou leitura da liturgia | `systemPrompt` e `userPrompt` em pt-BR instruem abertura pela época, história extra-bíblica da época correlacionada ao trecho, olhar cristão sem sermão, prosa contínua concisa, incertezas declaradas e escopo demográfico apenas quando pertinente | Automated unit test |
| REQ-08 | Prompt histórico preparado para OpenRouter e fallback Gemini | `combinedPromptForGemini` contém integralmente as mesmas instruções e o texto literal exato da passagem; `buildExplanationPrompt` permanece inalterado | Automated unit test |
| REQ-01 a REQ-07 | Validação manual com 1 passagem de forte ancoragem histórica (ex.: Lc 2:1–7 ou Is 45:1–4) e 1 de datação debatida (ex.: um Salmo ou Jó) | Resposta abre pela época, relaciona com o que acontecia no mundo fora da Bíblia sob olhar cristão, mantém texto enxuto/consistente e declara incertezas sem inventar fatos | Manual acceptance test |

Verify: Abrir uma passagem com forte contexto histórico e outra de datação debatida na aba "Contexto histórico" (via OpenRouter e no fallback "Abrir no Gemini"), confirmar a abertura pela época com correlação histórica extra-bíblica sob olhar cristão em prosa enxuta, e confirmar que a aba "Explicação" segue inalterada.

## References

- epic — _bmad-output/initiative-v1/tickets/epic-explicar-com-ia/epic-explicar-com-ia.md, sections Requirements, Invariants, and Boundaries
- story — _bmad-output/initiative-v1/tickets/epic-explicar-com-ia/tickets/story-contexto-historico-explicacoes-ia.md, sections Requirements and Notes
- arch-epic — _bmad-output/initiative-v1/tickets/epic-explicar-com-ia/arch-epic-explicar-com-ia/arch-epic-explicar-com-ia.md, sections AD-17 and AD-18
- ux-epic — _bmad-output/initiative-v1/tickets/epic-explicar-com-ia/ux-epic-explicar-com-ia/EXPERIENCE.md, section Addendum — Contexto histórico na mesma janela

## Notes

- Decision (2026-12-29): Story criada como follow-up (`4.4`, `after: [3]`) em `epic-explicar-com-ia` para preservar intacta a story concluída `4.3` (`#9`) e seu plano já entregue.
- Decision (2026-12-29): Mantida a renderização em prosa contínua sem cabeçalhos rígidos (Opção A — sem alterar `ExplanationDrawer` nem `EXPERIENCE.md`), incorporando explicitamente no prompt "o que acontecia no mundo na época" correlacionado ao texto bíblico.
- Decision (2026-12-29): Olhar cristão respeitoso mantido em separação da aba "Explicação" (sem virar sermão/devocional), preservando transparência sobre datações ou evidências debatidas e restringindo a instrução de expectativa de vida contextualizada apenas quando pertinente ao trecho.
- Decision (2026-12-29): Risco definido como `low` por se tratar de evolução contida no construtor de prompt e testes automatizados + validação manual.
