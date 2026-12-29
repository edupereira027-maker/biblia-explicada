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
  - _bmad-output/initiative-v1/ux-system-biblia-explicada-v1/DESIGN.md
  - _bmad-output/initiative-v1/ux-system-biblia-explicada-v1/EXPERIENCE.md
  - _bmad-output/initiative-v1/arch-spine-biblia-explicada-v1/arch-spine-biblia-explicada-v1.md
  - _bmad-output/initiative-v1/tickets/epic-explicar-com-ia/arch-epic-explicar-com-ia/arch-epic-explicar-com-ia.md
  - _bmad-output/initiative-v1/tickets/epic-explicar-com-ia/arch-epic-explicar-com-ia/contract.yaml
  - _bmad-output/initiative-v1/tickets/epic-explicar-com-ia/ux-epic-explicar-com-ia/ux-epic-explicar-com-ia.md
  - _bmad-output/initiative-v1/tickets/epic-explicar-com-ia/ux-epic-explicar-com-ia/EXPERIENCE.md
  - _bmad-output/initiative-v1/tickets/epic-explicar-com-ia/ux-epic-explicar-com-ia/mockups/e04-explicar-com-ia.html
after:
  - epic-leitor-biblia-pwa
  - epic-liturgia-diaria
refined: true
status: done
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
| OKR-2 — Qualidade das explicações bíblicas | Precisão e aderência da explicação ao trecho pedido (1 versículo, vários versículos juntos ou capítulo inteiro) | Validado só para 1 versículo/capítulo no protótipo | 100% das explicações testadas correspondem ao trecho selecionado e trazem "Em linguagem simples" e "Como aplicar hoje" | ≥ 90% das explicações julgadas corretas e úteis pelo autor sem refazer o pedido | Explicações coerentes, sem inventar referências, mantendo contexto mesmo em trechos longos | Teste manual do autor em ≥ 10 pedidos variados (1 versículo, bloco de versículos e capítulo) na homologação da v1 | #1, #2 |
| OKR-3 — Explicações da liturgia diária | Cobertura de explicação para cada leitura do dia (1ª leitura, salmo, 2ª leitura quando houver, evangelho) | Não existe | Todas as leituras disponíveis no dia geram explicação individual com 1 toque | Explicação contextualiza cada leitura (1ª, salmo, 2ª e evangelho) no formato simples e aplicação prática | Cobertura completa inclusive em domingos/solenidades (com 2ª leitura) e livros deuterocanônicos | Teste manual do autor em 1 dia comum e 1 domingo na homologação da v1 | #1 |
| OKR-4 — Tempo de resposta | Tempo para carregar uma leitura/liturgia e tempo para receber a explicação de IA | Não medido | Leitura/liturgia carrega em ≤ 3s; explicação de IA responde (ou inicia exibição) em ≤ 15s | Leitura/liturgia em ≤ 1,5s; explicação em ≤ 8s com aviso claro de carregamento | Troca de capítulo/leitura em ≤ 500ms (cache local); explicação com texto aparecendo em ≤ 3s | Medição manual/DevTools em rede 4G e Wi-Fi durante o teste de aprovação da v1 | #1, #2 |

## Invariants

- **INV-2 — Zero chave de IA do projeto:** The application shall never embed or require a centralized project AI API key.
- **INV-3 — Zero segredos no repositório:** The repository shall contain zero API keys, user tokens, or private credentials.
- **INV-4 — Dados apenas no aparelho:** The application shall store Reading Preferences and the User AI Session exclusively on the user device.
- **INV-5 — Saída sem login na IA:** IF the User AI Session is absent or fails, THEN the application shall offer the Gemini Web Fallback with the prepared prompt.
- **INV-6 — Fidelidade ao trecho selecionado:** The application shall send the exact selected Passage text to the AI provider and cite no external text as selected.

## Requirements

- **E04-REQ-01 — Seleção de versículos e disparo na Bíblia:** WHEN the user taps Bible verses, the Bible reader shall highlight them and display a contextual explain bar with a clear button (`OKR-2`).
- **E04-REQ-02 — Explicação de capítulo inteiro:** WHEN the user taps "Explicar capítulo", the Bible reader shall open the explanation drawer for the entire loaded chapter (`OKR-2`).
- **E04-REQ-03 — Explicação individual de cada leitura da liturgia:** WHEN the user taps "Explicar esta leitura" in the liturgy screen, the app shall open the explanation drawer for that reading (`OKR-3`).
- **E04-REQ-04 — Fidelidade literal do prompt e limite de tamanho:** WHEN preparing an explanation request, the AI service shall include the exact selected passage text and reject passages exceeding 12,000 characters (`OKR-2`, `INV-6`).
- **E04-REQ-05 — Autenticação OpenRouter OAuth PKCE no aparelho:** WHEN the user connects an OpenRouter account, the auth adapter shall complete PKCE login and store the token only on-device (`INV-2`, `INV-4`).
- **E04-REQ-06 — Retomada automática após retorno OAuth e gestão da conta:** WHEN OpenRouter redirects to `/auth/callback`, the app shall restore the previous route, resume the pending explanation, and allow disconnecting in preferences (`INV-4`).
- **E04-REQ-07 — Streaming progressivo em formato estruturado:** WHEN a connected user requests an explanation, the AI provider shall stream Portuguese sections "Em linguagem simples" and "Como aplicar hoje" (`OKR-2`, `OKR-3`, `OKR-4`).
- **E04-REQ-08 — Degradação segura de respostas fora do padrão:** IF the AI response omits the expected section headings, THEN the explanation parser shall display the raw explanation text without error (`OKR-2`).
- **E04-REQ-09 — Limite de tempo de resposta e cancelamento:** WHEN streaming an explanation, the AI service shall abort after 60 seconds without a first token or when the user closes the drawer (`OKR-4`).
- **E04-REQ-10 — Fallback sem login "Abrir no Gemini":** IF no OpenRouter session exists, THEN the explanation drawer shall offer copying the exact prompt and opening Gemini Web without login (`INV-5`, `INV-6`).
- **E04-REQ-11 — Recuperação em erro 429, sessão expirada ou falha de rede:** IF the AI request fails with 401, 429, timeout, or network error, THEN the drawer shall avoid auto-retry and offer Gemini fallback (`INV-5`, `OKR-4`).
- **E04-REQ-12 — Gaveta única com preferências visuais e sem histórico persistido:** WHEN displaying an explanation, the explanation drawer shall apply the active theme and reading font size without persisting explanation history (`INV-4`).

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
- ux — _bmad-output/initiative-v1/ux-system-biblia-explicada-v1/DESIGN.md
- ux — _bmad-output/initiative-v1/ux-system-biblia-explicada-v1/EXPERIENCE.md, sections Fluxo 2 and Fluxo 3
- arch — _bmad-output/initiative-v1/arch-spine-biblia-explicada-v1/arch-spine-biblia-explicada-v1.md
- arch-epic — _bmad-output/initiative-v1/tickets/epic-explicar-com-ia/arch-epic-explicar-com-ia/arch-epic-explicar-com-ia.md
- contract — _bmad-output/initiative-v1/tickets/epic-explicar-com-ia/arch-epic-explicar-com-ia/contract.yaml
- ux-epic — _bmad-output/initiative-v1/tickets/epic-explicar-com-ia/ux-epic-explicar-com-ia/ux-epic-explicar-com-ia.md
- ux-epic — _bmad-output/initiative-v1/tickets/epic-explicar-com-ia/ux-epic-explicar-com-ia/EXPERIENCE.md
- mockup — _bmad-output/initiative-v1/tickets/epic-explicar-com-ia/ux-epic-explicar-com-ia/mockups/e04-explicar-com-ia.html

## Notes

- Saved from PRD: Explicar 1 versículo, vários versículos juntos (seleção múltipla) ou capítulo inteiro; explicar cada leitura da liturgia diária (1ª leitura, 2ª leitura quando houver, salmo e evangelho); OpenRouter OAuth PKCE (`:free`) com token somente no aparelho e fallback zero-login "Abrir no Gemini".
- Decision (2026-12-23): `OQ-3` fechada via `AD-7` (`arch-spine`) — hospedagem estática da PWA na Vercel em `/` com rewrite `/auth/callback` compatível com OpenRouter OAuth PKCE.
- Decision (2026-12-23): Herança visual fechada via `AD-20` (`arch-epic-explicar-com-ia`) — `ExplanationDrawer` aplica o tema ativo e `--reading-font-size` ao corpo da explicação, mantendo controles em tamanho fixo de UI.
- Decision (2026-12-23): Nenhum `prd-epic` necessário — PRD v1, `EXPERIENCE.md`, `DESIGN.md` e `arch-epic-explicar-com-ia` (`AD-16`–`AD-20`) já fecham fluxos, regras, erros, contratos e OKRs.
- Decision (2026-12-23): Adotado `ux-epic-explicar-com-ia` (`EXPERIENCE.md` + `mockups/e04-explicar-com-ia.html`) sem conflitos com `E04-REQ-01`–`E04-REQ-12` nem com `arch-epic-explicar-com-ia` (botão "Explicar capítulo" no topo e rodapé, gaveta em bottom sheet mobile / painel lateral direito 420px no desktop, fallback manual de clipboard e seção de conta IA no sheet `Aa`).
- Decision (2026-12-23): Corte aprovado em 2 stories em trilha única (`1 -> 2`) — Story 1 (motor de IA, OpenRouter PKCE `/auth/callback`, streaming SSE, timeout 15s, fallback Gemini, `ExplanationDrawer`, seção IA em `Aa` e conexão com a Liturgia; `risk: high`, `plan_checkpoint: true`) seguida da Story 2 (seleção múltipla de versículos, barra flutuante, botão "Explicar capítulo", aviso > 12.000 caracteres e cancelamento na troca de capítulo/tradução; `risk: medium`).
- Decision (2026-12-23): Reconciliação pós-retrospectiva — alinhado o timeout de abort em `E04-REQ-09` de `15s` para `60s` conforme `AD-18` e `config.ts`, mantendo a meta de latência de `OKR-4` (`≤ 15s`).
- Decision (2026-12-29): Adicionada a story de follow-up `4.4` (`story-aprofundar-prompt-contexto-historico-epoca-historia-olhar-cristao.md`, `after: [3]`, `risk: low`) para aprofundar o prompt de contexto histórico (época aproximada na abertura, correlação com a história extra-bíblica da época e olhar cristão em prosa contínua enxuta), mantendo intacta a story concluída `4.3` (`#9`).
