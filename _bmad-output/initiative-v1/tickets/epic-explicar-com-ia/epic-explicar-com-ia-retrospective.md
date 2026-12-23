---
epic: epic-explicar-com-ia
date: 2026-12-23
verdict: accepted-with-open-items
criteria: declared
headless: false
---

# Retrospectiva — E04: Explicar com IA (Bíblia e Liturgia)

## Epic summary

- **Épico:** [epic-explicar-com-ia.md](./epic-explicar-com-ia.md).
- **Tickets:** 3 histórias concluídas (`state: done`), `pending_tickets` vazio:
  - `4.1` — [story-explicar-leituras-da-liturgia-com-ia-em-streaming-conta-open.md](./tickets/story-explicar-leituras-da-liturgia-com-ia-em-streaming-conta-open.md) (`state: done`, `tracker_id: 20`)
  - `4.2` — [story-selecionar-versiculos-ou-capitulo-na-biblia-para-explicar-co.md](./tickets/story-selecionar-versiculos-ou-capitulo-na-biblia-para-explicar-co.md) (`state: done`, `tracker_id: 21`)
  - `4.3` — [story-contexto-historico-explicacoes-ia.md](./tickets/story-contexto-historico-explicacoes-ia.md) (`status: built`, `state: done`, `tracker_id: 9`)
- **Faixas de diff:**
  - `4.1` + `4.2` (implementação base + otimizações de latência/timeout OpenRouter): `ffcfa72..5fc9441` — commits de implementação `b85054e`, `bd221e2`, `7d7359e` (o commit `405af1e` de auto-reload PWA também está na faixa, fora do escopo funcional de IA).
  - `4.3` (contexto histórico em aba dedicada + priorização de modelos rápidos sem reasoning): `e812cc8..ea8c2da` — commits de implementação `e50e941`, `ac8d649` (mais commits de walkthrough `bd27728`, `a5225a4` e organização de tickets `7acb076`, `490d91d`).
- **`tickets.py trace epic-explicar-com-ia`:** `clean: true`, `refined: true`; 12/12 requisitos (`E04-REQ-01`..`E04-REQ-12`), 5/5 invariantes (`INV-2`..`INV-6`) e 3/3 OKRs (`OKR-2`, `OKR-3`, `OKR-4`) cobertos. `plan_coverage` lista apenas `4.3` ([story-contexto-historico-explicacoes-ia-plan.md](./tickets/story-contexto-historico-explicacoes-ia-plan.md)), pois `4.1` e `4.2` foram executadas sob um plano combinado ([plan-e04-explicar-com-ia.md](../../plan-e04-explicar-com-ia.md)).
- **Evidência disponível:** épico, 3 stories, plano combinado de `4.1`/`4.2`, plano de `4.3` (com Review Triage Log), pastas de design técnico ([arch-epic-explicar-com-ia.md](./arch-epic-explicar-com-ia/arch-epic-explicar-com-ia.md)) e UX ([ux-epic-explicar-com-ia.md](./ux-epic-explicar-com-ia/ux-epic-explicar-com-ia.md)), walkthrough aceito de `4.3` ([walkthrough-e04-contexto-historico-ia.md](../../walkthrough-e04-contexto-historico-ia/walkthrough-e04-contexto-historico-ia.md)), retrospectiva anterior ([epic-liturgia-diaria-retrospective.md](../epic-liturgia-diaria/epic-liturgia-diaria-retrospective.md)) e execução completa da suíte local (`typecheck`, `lint`, `test`, `build`).
- **Lacunas de evidência registradas:**
  - Não há logs de sessão de build para `4.1`, `4.2` e `4.3` (análise de lições de processo por sessão ignorada).
  - `git_evidence.py` falhou no sandbox Windows por `dubious ownership` do Git; a coleta de commits e churn por arquivo foi derivada diretamente via `git -c safe.directory=... log --no-merges --numstat`.
  - A revisão de diff foi conduzida inline sobre o Review Triage Log de `4.3`, walkthrough aceito e inspeção determinística de fronteiras (escopo reduzido sem invocação separada de `bmad-review`).

## Findings

### Aggregate views

1. **Architecture delta — limpo (`accept as-is`).**
   - **Fonte:** `src/domain/ai/*.ts` (`types.ts`, `ports.ts`, `prompt-builder.ts`, `explanation-parser.ts`) e varredura de segredos em `src/`.
   - **Evidência:** `src/domain/ai/` importa exclusivamente `./types`, `../shared/app-error`, `../bible/types` e `../liturgy/types`, sem dependências de adaptadores, UI ou APIs de navegador. Zero chaves hardcoded (`sk-or-`, `AIzaSy`) em `src/`, respeitando `INV-2` e `INV-3`.
   - **Lição upstream:** Nenhuma.

2. **God-class / size growth — crescimento concentrado em `src/app/App.tsx` (`defer`).**
   - **Fonte:** `src/app/App.tsx` (660 linhas atuais; `+438/-61` em `b85054e`, `+170/-49` em `e50e941`).
   - **Evidência:** `App.tsx` acumulou a máquina de estados completa da gaveta de IA (mapa `tabStates` por aba, `AbortController`, retomada PKCE em `/auth/callback` e roteamento de modos) junto à composição de serviços e navegação principal.
   - **Disposição:** **Defer** — extrair um hook dedicado (`useAiExplanationController`) em refatoração futura para manter `App.tsx` enxuto.
   - **Lição upstream:** Definir um limite de responsabilidade para o componente raiz (`App.tsx`) ao introduzir novas features com máquina de estados assíncrona.

3. **Spec-to-implementation reconciliation — timeout de 1º token 15s vs. 60s (`defer` / proposta de reconciliação de spec).**
   - **Fonte:** [epic-explicar-com-ia.md](./epic-explicar-com-ia.md) (`Outcome`, `OKR-4`, `E04-REQ-09`, `Done when` citam `15s`), [src/app/config.ts](../../../../src/app/config.ts#L16) (`FIRST_TOKEN_TIMEOUT_MS = 60000`, commit `bd221e2`), [arch-epic-explicar-com-ia.md](./arch-epic-explicar-com-ia/arch-epic-explicar-com-ia.md) (`AD-18`) e [story-contexto-historico-explicacoes-ia.md](./tickets/story-contexto-historico-explicacoes-ia.md) (`REQ-07`).
   - **Evidência:** O timeout de primeiro token foi elevado para `60s` (com `CHUNK_IDLE_TIMEOUT_MS = 30000`) por necessidade real de cold-start dos modelos `:free` do OpenRouter, já formalizado em `AD-18` e na Story `4.3`, mas `epic-explicar-com-ia.md` e `4.1` ainda mencionam `15s`.
   - **Disposição:** **Propor reconciliação de spec** (PO) para alinhar `E04-REQ-09` e `Done when` ao novo padrão `60s` de `AD-18`, ou registrar como desvio aceito.
   - **Lição upstream:** Ao alterar parâmetros de SLA em `arch-epic` durante a execução, atualizar o requisito correspondente no épico no mesmo commit.

4. **Pattern divergence / rastreabilidade de planos — plano combinado para `4.1` e `4.2` (`accept as-is`).**
   - **Fonte:** `tickets.py trace epic-explicar-com-ia` (`plan_coverage` lista apenas `4.3`) e [plan-e04-explicar-com-ia.md](../../plan-e04-explicar-com-ia.md) (commit `b85054e`).
   - **Evidência:** `4.1` e `4.2` foram implementadas em um único commit com plano fora de `tickets/`. Todos os testes e requisitos foram entregues, mas a rastreabilidade automática por ticket ficou parcial.
   - **Disposição:** **Accept as-is** para E04.
   - **Lição upstream:** Manter um arquivo `<story>-plan.md` por ticket dentro de `tickets/` para preservar o `plan_coverage` do `tickets.py trace`.

### Findings from diff review (`4.1`, `4.2`, `4.3`)

Escopo: revisão do Review Triage Log de `4.3`, walkthrough de `4.3` (7/7 blocos aceitos) e inspeção inline de `src/app/config.ts` e fronteiras de domínio.

- **Achado da revisão de `4.3` — corrigido antes do fechamento:** `LiturgyPage` não possuía `onContextChange` para abortar o stream e fechar a gaveta ao trocar data ou leitura no desktop (`>= 768px`); corrigido em `e50e941` (`LiturgyPage.tsx:236`).
- **Otimizações pós-entrega de latência OpenRouter:** commits `7d7359e` e `ac8d649` ajustaram orçamento de tokens, desabilitaram reasoning e priorizaram modelos `:free` mais rápidos, mitigando o risco de latência de `OKR-4`.

## Behavior verification

Todas as verificações automatizadas passaram limpas em 2026-12-23 sobre o HEAD atual (`5bede84`):

- `npm run typecheck`: exit 0 (`tsc --noEmit`).
- `npm run lint`: exit 0 (`eslint .`).
- `npm test`: **30/30 suítes, 149/149 testes passando** (incluindo `prompt-builder.test.ts`, `explanation-parser.test.ts`, `openrouter-auth-adapter.test.ts`, `openrouter-ai-provider.test.ts`, `local-ai-session-store.test.ts`, `gemini-fallback-adapter.test.ts`, `ai-service.test.ts`, `ExplanationDrawer.test.tsx`, `BibleExplainSelection.test.tsx`, `PreferencesSheetAi.test.tsx` e `AppAiIntegration.test.tsx`).
- `npm run build`: exit 0 (`dist/sw.js`, `dist/manifest.webmanifest` e precache de 15 entradas gerados em 1.44s).
- **Verificação manual pendente de homologação v1:** o teste manual do autor em rede 4G/Wi-Fi com ≥ 10 pedidos variados na Bíblia (`OKR-2`, `OKR-4`) e 1 dia comum + 1 domingo na Liturgia (`OKR-3`) segue como etapa final de homologação da v1.

## Previous-retro follow-through

Referência: [epic-liturgia-diaria-retrospective.md](../epic-liturgia-diaria/epic-liturgia-diaria-retrospective.md).

- **Fechamento no tracker: marcar `3.1`, `3.2` e o épico `E03` como concluídos via `bmad-agent-po` (Sofia) (Owner: PO):** **concluído** — commit `652f3ac` (`chore(po): close E03 Liturgia diaria catolica`), confirmado em `tickets.py status` (`epic-liturgia-diaria` com `status: "done"`).

## Action items

1. **Fechamento no tracker:** marcar o épico `E04` (`epic-explicar-com-ia`) como concluído via `bmad-agent-po` (Sofia). **Owner:** PO.
2. **Reconciliação de spec (proposta):** atualizar `E04-REQ-09` e `Done when` em [epic-explicar-com-ia.md](./epic-explicar-com-ia.md) de `15s` para `60s` (alinhando com `AD-18` e `src/app/config.ts#L16`) via `bmad-agent-po`, ou registrar formalmente como desvio aceito. **Owner:** PO.
3. **Refatoração adiada (sem bloqueio):** extrair a orquestração de estado da gaveta de IA de [src/app/App.tsx](../../../../src/app/App.tsx) (660 linhas) para um hook dedicado (`useAiExplanationController`) quando houver nova evolução na camada de IA. **Owner:** Dev.

## Decision records

Nenhum novo arquivo `adr-*.md` proposto. As decisões arquiteturais de `E04` (`AD-16` a `AD-20`, incluindo a atualização do timeout de primeiro token para 60s em `AD-18`) já estão formalizadas em [arch-epic-explicar-com-ia.md](./arch-epic-explicar-com-ia/arch-epic-explicar-com-ia.md) e [contract.yaml](./arch-epic-explicar-com-ia/contract.yaml).

## Acceptance verdict

**Accepted-with-open-items** (`criteria: declared`). Todas as 3 stories (`4.1`, `4.2`, `4.3`) estão concluídas (`pending_tickets` vazio), `tickets.py trace` está limpo (12/12 requisitos, 5/5 invariantes, 3/3 OKRs), toda a suíte automatizada (`typecheck`, `lint`, 149/149 testes Vitest e `vite build` PWA) passou sem erros e o walkthrough de `4.3` (7/7 blocos) foi aceito. Ficam registrados como itens abertos não bloqueantes: o fechamento do épico no tracker via PO, a reconciliação opcional da spec de timeout (`15s` → `60s`) e a refatoração futura de `App.tsx`.

## Open questions

Nenhuma questão bloqueante em aberto.
