---
tracker_id: "4"
remote: "https://github.com/edupereira027-maker/biblia-explicada/issues/4"
type: epic
title: "E04: Explicar com IA (Bíblia e Liturgia)"
parent: initiative-v1
covers:
  - CAP-4
okrs:
  - OKR-2
  - OKR-3
  - OKR-4
invariants:
  - INV-2
  - INV-3
  - INV-4
  - INV-5
  - INV-6
sources:
  - _bmad-output/initiative-v1/initiative-v1.md
  - _bmad-output/initiative-v1/prd-biblia-explicada-v1/prd-biblia-explicada-v1.md
companions:
  - _bmad-output/initiative-v1/prd-biblia-explicada-v1/prd-biblia-explicada-v1.md
after:
  - epic-leitor-biblia-pwa
  - epic-liturgia-diaria
refined: false
risk: medium
---

# E04: Explicar com IA (Bíblia e Liturgia)

## Description

Entregar a explicação com IA estruturada em "Em linguagem simples" e "Como aplicar hoje" para 1 versículo, vários versículos juntos, capítulo inteiro e cada leitura da liturgia diária (1ª leitura, salmo, 2ª leitura quando houver e evangelho), via conta gratuita do usuário (OpenRouter OAuth PKCE `:free`) ou fallback sem login "Abrir no Gemini", fechando a [iniciativa v1](../../initiative-v1.md).

## Outcome

O usuário seleciona qualquer trecho bíblico (1 versículo, bloco ou capítulo) ou toca em Explicar em qualquer leitura da liturgia e recebe explicação fiel ao texto em ≤ 15s, com fallback "Abrir no Gemini" funcionando em 100% dos casos sem login ou com erro 429 (`OKR-2`, `OKR-3`, `OKR-4`, `INV-5`, `INV-6`).

## OKRs

| ID | Measure | Baseline | Passable | Good | Excellent | How Measured | Owning Stories |
| --- | --- | --- | --- | --- | --- | --- | --- |
| OKR-2 — Qualidade das explicações bíblicas | Precisão e aderência da explicação ao trecho pedido (1 versículo, vários versículos juntos ou capítulo inteiro) | Validado só para 1 versículo/capítulo no protótipo | 100% das explicações testadas correspondem ao trecho selecionado e trazem "Em linguagem simples" e "Como aplicar hoje" | ≥ 90% das explicações julgadas corretas e úteis pelo autor sem refazer o pedido | Explicações coerentes, sem inventar referências, mantendo contexto mesmo em trechos longos | Teste manual do autor em ≥ 10 pedidos variados (1 versículo, bloco de versículos e capítulo) na homologação da v1 | A definir no refinamento |
| OKR-3 — Explicações da liturgia diária | Cobertura de explicação para cada leitura do dia (1ª leitura, salmo, 2ª leitura quando houver, evangelho) | Não existe | Todas as leituras disponíveis no dia geram explicação individual com 1 toque | Explicação contextualiza cada leitura (1ª, salmo, 2ª e evangelho) no formato simples e aplicação prática | Cobertura completa inclusive em domingos/solenidades (com 2ª leitura) e livros deuterocanônicos | Teste manual do autor em 1 dia comum e 1 domingo na homologação da v1 | A definir no refinamento |
| OKR-4 — Tempo de resposta | Tempo para carregar uma leitura/liturgia e tempo para receber a explicação de IA | Não medido | Leitura/liturgia carrega em ≤ 3s; explicação de IA responde (ou inicia exibição) em ≤ 15s | Leitura/liturgia em ≤ 1,5s; explicação em ≤ 8s com aviso claro de carregamento | Troca de capítulo/leitura em ≤ 500ms (cache local); explicação com texto aparecendo em ≤ 3s | Medição manual/DevTools em rede 4G e Wi-Fi durante o teste de aprovação da v1 | A definir no refinamento |

## Invariants

- **INV-2 — Zero chave de IA do projeto:** The application shall never embed or require a centralized project AI API key.
- **INV-3 — Zero segredos no repositório:** The repository shall contain zero API keys, user tokens, or private credentials.
- **INV-4 — Dados apenas no aparelho:** The application shall store Reading Preferences and the User AI Session exclusively on the user device.
- **INV-5 — Saída sem login na IA:** IF the User AI Session is absent or fails, THEN the application shall offer the Gemini Web Fallback with the prepared prompt.
- **INV-6 — Fidelidade ao trecho selecionado:** The application shall send the exact selected Passage text to the AI provider and cite no external text as selected.

## Done when

- Em ≥ 10 pedidos variados na Bíblia (1 versículo, bloco de versículos e capítulo inteiro), 100% das explicações correspondem exatamente ao trecho enviado e trazem "Em linguagem simples" e "Como aplicar hoje", sem inventar versículos (`OKR-2`, `INV-6`).
- Em 1 dia comum e 1 domingo, todas as leituras disponíveis da liturgia geram explicação individual com 1 toque (`OKR-3`).
- A explicação de IA responde (ou inicia exibição) em ≤ 15s em rede 4G e Wi-Fi (`OKR-4`).
- Sem sessão OpenRouter conectada ou em erro `429`, o fallback "Abrir no Gemini" copia o prompt pronto e funciona em 100% dos casos; o token do usuário fica apenas no aparelho e não existe chave centralizada (`INV-2`, `INV-3`, `INV-4`, `INV-5`).

## Boundaries

- Non-goal: Armazenar histórico de explicações ou token de IA em servidor próprio (`INV-4`).
- Non-goal: Múltiplos provedores OAuth além do OpenRouter PKCE + fallback Gemini na v1.
- Touch point: OpenRouter (OAuth PKCE + Chat API `:free`) — autenticação do usuário e geração de explicações; owner: `epic-explicar-com-ia`.
- Touch point: Gemini Web Fallback (`gemini.google.com/app`) — prompt pronto copiado para a área de transferência sem login; owner: `epic-explicar-com-ia`.

## References

- parent — _bmad-output/initiative-v1/initiative-v1.md, section Capabilities
- prd — _bmad-output/initiative-v1/prd-biblia-explicada-v1/prd-biblia-explicada-v1.md, section Epic map (E04)

## Notes

- Saved from PRD: Explicar 1 versículo, vários versículos juntos (seleção múltipla) ou capítulo inteiro; explicar cada leitura da liturgia diária (1ª leitura, 2ª leitura quando houver, salmo e evangelho); OpenRouter OAuth PKCE (`:free`) com token somente no aparelho e fallback zero-login "Abrir no Gemini".
- Open question: OQ-3 — Definir hospedagem estática da PWA respeitando o callback fixo do OpenRouter OAuth (owner: Arquitetura / autor, antes do primeiro deploy de E01/E04).
- Open question: Confirmar no refinamento de E04 se o painel/modal de explicação herda as preferências de tamanho de fonte e cor de fundo de E02.
