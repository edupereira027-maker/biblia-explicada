---
id: 1
type: story
title: "Explicar leituras da liturgia com IA em streaming, conta OpenRouter PKCE e fallback Gemini"
parent: epic-explicar-com-ia
covers: [E04-REQ-03, E04-REQ-04, E04-REQ-05, E04-REQ-06, E04-REQ-07, E04-REQ-08, E04-REQ-09, E04-REQ-10, E04-REQ-11, E04-REQ-12]
okrs: [OKR-2, OKR-3, OKR-4]
invariants: [INV-2, INV-3, INV-4, INV-5, INV-6]
context: [_bmad-output/initiative-v1/ux-system-biblia-explicada-v1/DESIGN.md, _bmad-output/initiative-v1/tickets/epic-explicar-com-ia/ux-epic-explicar-com-ia/EXPERIENCE.md, _bmad-output/initiative-v1/tickets/epic-explicar-com-ia/ux-epic-explicar-com-ia/mockups/e04-explicar-com-ia.html, _bmad-output/initiative-v1/tickets/epic-explicar-com-ia/arch-epic-explicar-com-ia/arch-epic-explicar-com-ia.md, _bmad-output/initiative-v1/tickets/epic-explicar-com-ia/arch-epic-explicar-com-ia/contract.yaml]
after: ["1", "3"]
refined: true
hitl: false
risk: high
tracker_id: "20"
remote: "https://github.com/edupereira027-maker/biblia-explicada/issues/20"
tracker_status: backlog
---

# Explicar leituras da liturgia com IA em streaming, conta OpenRouter PKCE e fallback Gemini

## Description

Tocar em "Explicar esta leitura" na liturgia abre a gaveta única de explicação herdando tema e fonte, transmitindo "Em linguagem simples" e "Como aplicar hoje" via conta gratuita OpenRouter PKCE (com retomada em `/auth/callback` e gestão em `Aa`) ou fallback "Copiar prompt e abrir no Gemini". Esta story entrega o motor de IA e a gaveta global reutilizados pela Story 2 na Bíblia.

## Requirements

- **E04-REQ-03 (OKR-3) — Disparo na liturgia:** WHEN the user taps "Explicar esta leitura" in the liturgy screen, the app shall open the explanation drawer for the active reading.
- **E04-REQ-04 (OKR-2) — Fidelidade literal do prompt:** WHEN preparing an explanation request, the prompt builder shall embed the exact selected passage text with its canonical reference and liturgical context.
- **E04-REQ-04 — Proteção contra passagens extensas:** IF a passage exceeds 12,000 characters, THEN the explanation drawer shall block submission without truncation and instruct selecting verses.
- **E04-REQ-05 — Conexão OpenRouter PKCE:** WHEN the user taps "Conectar conta gratuita", the auth adapter shall redirect to OpenRouter PKCE authorization storing verifier state only in tab session.
- **E04-REQ-05 — Sessão exclusiva no aparelho:** WHEN OpenRouter returns a valid key from PKCE exchange, the session store shall persist the user token exclusively on the device.
- **E04-REQ-06 — Retomada em `/auth/callback`:** WHEN the browser lands on `/auth/callback` with a valid code, the app shall strip the query code and restore the previous route.
- **E04-REQ-06 — Retomada da explicação pendente:** WHEN a pending explanation exists after `/auth/callback` exchange, the app shall reopen the explanation drawer automatically.
- **E04-REQ-06 — Gestão da conta em Preferências:** WHEN the user opens the `Aa` preferences sheet, the preferences sheet shall display the local AI account status with a one-tap connect or disconnect action.
- **E04-REQ-06 — Falha no retorno OAuth:** IF the `/auth/callback` code exchange fails or expires, THEN the app shall restore the previous route and open the Gemini fallback state.
- **E04-REQ-07 (OKR-2, OKR-3) — Streaming estruturado em português:** WHEN a connected user requests an explanation, the AI provider shall stream Portuguese sections "Em linguagem simples" and "Como aplicar hoje".
- **E04-REQ-07 (OKR-4) — Medição local de latência:** WHEN an explanation request runs, the AI service shall record local performance measures for first token and completion without logging secrets.
- **E04-REQ-08 (OKR-2) — Degradação segura de formato:** IF the streamed response omits expected section headings, THEN the explanation parser shall render the raw explanation text without error.
- **E04-REQ-09 (OKR-4) — Timeout de 15 segundos:** IF no first token arrives within 15 seconds, THEN the AI service shall abort the request and display the Gemini fallback state.
- **E04-REQ-09 — Cancelamento ao fechar ou trocar aba:** WHEN the user closes the explanation drawer or switches tabs, the AI service shall abort any active streaming request immediately.
- **E04-REQ-10 — Fallback sem login:** IF no OpenRouter session exists, THEN the explanation drawer shall display "Copiar prompt e abrir no Gemini ↗" as the primary action.
- **E04-REQ-10 — Cópia resiliente para Gemini:** IF clipboard writing fails during Gemini fallback, THEN the explanation drawer shall display the prepared prompt in a read-only copyable box.
- **E04-REQ-11 (OKR-4) — Recuperação em 401, 429 ou rede:** IF the AI provider returns 401, 429, or a network error, THEN the drawer shall skip automatic retry and display the Gemini fallback state.
- **E04-REQ-11 — Limpeza de sessão expirada:** IF the AI provider returns 401, THEN the session store shall clear the stored local session before showing reconnect and Gemini actions.
- **E04-REQ-12 — Gaveta única com preferências visuais:** WHEN displaying an explanation, the explanation drawer shall apply the active theme and reading font size to the explanation body without persisting history.

## Invariants & Boundaries

- Binding invariants: `INV-2` (zero chave de IA do projeto), `INV-3` (zero segredos no repositório), `INV-4` (dados apenas no aparelho), `INV-5` (saída sem login na IA), `INV-6` (fidelidade ao trecho selecionado).
- Must not change: motor de liturgia e carrossel `scroll-snap` de `E03`, controles de fonte/tema de `E02`, regra de overlay único em `AppShell` (nunca empilhar sheets) e bypass `NetworkOnly` do Service Worker para `openrouter.ai` e `/auth/callback`.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E04-REQ-03 | Toque em "Explicar esta leitura" na 1ª leitura, salmo (com refrão), 2ª leitura e evangelho | Gaveta abre com badge da leitura ativa e texto exato da passagem no pedido | Automated UI/E2E test |
| E04-REQ-04 | Passagem normal vs. passagem > 12.000 caracteres | Prompt contém 100% dos versículos literais (`INV-6`); > 12.000 chars bloqueia envio sem truncar | Unit test + UI test |
| E04-REQ-05 / E04-REQ-06 | Fluxo OAuth PKCE `/auth/callback` (sucesso e erro) + desconexão em `Aa` | Token salvo apenas em `localStorage` (`INV-4`), `?code=` removido, rota/gaveta retomadas; erro abre fallback Gemini; `Aa` desconecta em 1 toque | Automated integration/E2E test |
| E04-REQ-07 / E04-REQ-08 | Stream SSE estruturado vs. resposta sem cabeçalhos | Streaming exibe "Em linguagem simples" e "Como aplicar hoje" e registra `ai:first-token`/`ai:complete`; resposta sem cabeçalhos renderiza texto `raw` sem erro | Unit test + mocked SSE UI test |
| E04-REQ-09 | Sem 1º token em 15s ou fechamento da gaveta / troca de aba | `AbortController` cancela o fetch; timeout exibe aviso em pt-BR + fallback Gemini | Automated timer/abort test |
| E04-REQ-10 / E04-REQ-11 | Sem sessão, erro `401`, erro `429`, rede offline e clipboard bloqueado | Zero retry automático; `401` limpa sessão local; botão "Copiar prompt e abrir no Gemini ↗" sempre disponível (`INV-5`); clipboard bloqueado exibe textarea copiável | Negative automated tests |
| E04-REQ-12 | Alterar tema (Noturno/Claro/Sépia) e fonte até 26px + recarregar página | Corpo da explicação herda tema e `--reading-font-size`, controles ficam em tamanho fixo, painel 420px no desktop / bottom sheet 85dvh no mobile, zero histórico após reload | Responsive E2E test |

Verify: Na tela de Liturgia, tocar em "Explicar esta leitura" sem conta exibe o fallback Gemini com cópia do prompt; conectado via OpenRouter PKCE (com retomada em `/auth/callback` e desconexão no sheet `Aa`), exibe streaming estruturado em ≤ 15s herdando tema/fonte, degrada texto fora do padrão sem erro e trata `401`/`429`/timeout de 15s sem retry automático.

## References

- parent — _bmad-output/initiative-v1/tickets/epic-explicar-com-ia/epic-explicar-com-ia.md, section Requirements
- design — _bmad-output/initiative-v1/ux-system-biblia-explicada-v1/DESIGN.md
- design — _bmad-output/initiative-v1/tickets/epic-explicar-com-ia/ux-epic-explicar-com-ia/EXPERIENCE.md#key-flows
- design — _bmad-output/initiative-v1/tickets/epic-explicar-com-ia/ux-epic-explicar-com-ia/EXPERIENCE.md#state-patterns
- design — _bmad-output/initiative-v1/tickets/epic-explicar-com-ia/ux-epic-explicar-com-ia/EXPERIENCE.md#component-patterns
- design — _bmad-output/initiative-v1/tickets/epic-explicar-com-ia/ux-epic-explicar-com-ia/EXPERIENCE.md#microcopy-and-accessibility
- design — _bmad-output/initiative-v1/tickets/epic-explicar-com-ia/ux-epic-explicar-com-ia/mockups/e04-explicar-com-ia.html
- architecture — _bmad-output/initiative-v1/tickets/epic-explicar-com-ia/arch-epic-explicar-com-ia/arch-epic-explicar-com-ia.md (AD-16, AD-17, AD-18, AD-19, AD-20)
- architecture — _bmad-output/initiative-v1/tickets/epic-explicar-com-ia/arch-epic-explicar-com-ia/contract.yaml

## Notes

- High-risk check beyond criteria: inspecionar o console do navegador, o bundle de produção (`dist/`) e o `localStorage`/`sessionStorage` após o fluxo PKCE para confirmar ausência total de chave centralizada (`INV-2`, `INV-3`) e zero vazamento de token ou prompt em logs; validar latência real de 1º token em rede 4G na homologação (`OKR-4`).
