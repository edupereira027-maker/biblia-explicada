---
epic: epic-liturgia-diaria
date: 2026-12-23
verdict: accepted
criteria: declared
headless: false
---

# Retrospectiva — E03: Liturgia diária católica

## Epic summary

- **Épico:** [epic-liturgia-diaria.md](./epic-liturgia-diaria.md).
- **Tickets:** 2 histórias em trilha única — `3.1` ([story-resolver-a-liturgia-diaria-do-brasil-com-acervo-deuterocanon.md](./tickets/story-resolver-a-liturgia-diaria-do-brasil-com-acervo-deuterocanon.md)) e `3.2` ([story-ler-a-liturgia-do-dia-com-carrossel-lateral-troca-de-datas-e.md](./tickets/story-ler-a-liturgia-do-dia-com-carrossel-lateral-troca-de-datas-e.md)), ambas com `status: built` e `state: backlog` (finalizadas pelo build, aguardando fechamento via PO). `pending_tickets` está vazio.
- **Faixas de diff:**
  - `3.1` + `3.2` + evoluções do lecionário perpétuo e santoral: `fdff48a..b85a896` — 7 commits de implementação (`a10dec3`, `6eabfdf`, `fdf50b8`, `77a2a37`, `72800b3`, `9e94a69`, `b85a896`), sem merges. Commit `b25f347` (artefatos de walkthrough) excluído da faixa de implementação.
- **`tickets.py trace epic-liturgia-diaria`:** `clean: true`; 10/10 requisitos (`E03-REQ-01`..`E03-REQ-10`), 3/3 invariantes (`INV-1`, `INV-3`, `INV-4`), 3/3 OKRs (`OKR-1`, `OKR-3`, `OKR-4`) e 2/2 planos linkados sem lacunas.
- **Evidência disponível:** épico, histórias `3.1` e `3.2`, planos [story-resolver-a-liturgia-diaria-do-brasil-com-acervo-deuterocanon-plan.md](./tickets/story-resolver-a-liturgia-diaria-do-brasil-com-acervo-deuterocanon-plan.md) e [story-ler-a-liturgia-do-dia-com-carrossel-lateral-troca-de-datas-e-plan.md](./tickets/story-ler-a-liturgia-do-dia-com-carrossel-lateral-troca-de-datas-e-plan.md) (ambos com Review Triage Log), retrospectiva anterior ([epic-preferencias-leitura-retrospective.md](../epic-preferencias-leitura/epic-preferencias-leitura-retrospective.md)), walkthrough aprovado ([walkthrough-e03-liturgia-diaria.md](../../walkthrough-e03-liturgia-diaria/walkthrough-e03-liturgia-diaria.md)) e execução completa da suíte local (`typecheck`, `lint`, `test`, `build`, `test:e2e`).
- **Lacunas de evidência registradas:**
  - Não há logs de sessão de build para `3.1` e `3.2` (análise de lições de processo por sessão ignorada).
  - `render_skill.py` não rodou no sandbox por ausência de rede para `jinja2`; usado o workflow já renderizado em `_bmad/render/bmad-retrospective/`.

## Findings

### Aggregate views

- **Architecture delta:** separação de camadas limpa e consistente com `arch-epic-liturgia-diaria.md` (`AD-12` a `AD-15`). `src/domain/liturgy/` não importa APIs de navegador nem adaptadores; `src/features/liturgy/` recebe `LiturgyProvider`, `BibleProvider` e `LocalPdBibleProvider` por injeção a partir de [App.tsx](../../../../src/app/App.tsx#L76-L86). As tabelas JSON do lecionário são carregadas sob *dynamic import* em [local-ordo-liturgy-provider.ts](../../../../src/adapters/liturgy/local-ordo-liturgy-provider.ts#L16-L46), mantendo o bundle inicial enxuto.
- **Size growth:** [ordo.ts](../../../../src/domain/liturgy/ordo.ts) (579 linhas) e [LiturgyPage.tsx](../../../../src/features/liturgy/LiturgyPage.tsx) (511 linhas) concentram o núcleo do calendário e da tela `/liturgia`, mas permanecem coesos em responsabilidade única. Os 7 JSONs em `public/pd-bible/pt/` são servidos sob lazy-load e cacheados pela regra Workbox `pd-bible-pt`.
- **Pattern divergence:** nenhuma divergência arquitetural introduzida. `LiturgyService` espelha o padrão de telemetria local (`performance.mark`/`performance.measure` com `liturgy:load-day`) de `bible-reader-service.ts`, e `LiturgyPage` reutiliza integralmente os tokens `:root` de `E02` (`--reading-font-size`, `--reading-bg`, `--reading-fg`).
- **Spec-to-implementation reconciliation:** todos os 10 requisitos (`E03-REQ-01`..`E03-REQ-10`), invariantes (`INV-1`, `INV-3`, `INV-4`) e critérios de `Done when` foram implementados e verificados, incluindo evolução pós-story para lecionário perpétuo por ciclo (`72800b3`), santoral próprio (`9e94a69`) e subtítulo completo da leitura (`b85a896`).

### Findings from diff review (`3.1` + `3.2`)

Escopo: revisão dos Review Triage Logs das stories `3.1` e `3.2` + inspeção inline da fronteira entre serviço e UI (`fdff48a..b85a896`).

1. **Achados de revisão das stories — todos corrigidos antes do fechamento.**
   - `3.1`: removida dependência direta de `adapters/pd-local/` em `liturgy-service.ts`; fallback deuterocanônico restrito a `language === 'pt'` e consistente em leituras multi-capítulo; deduplicação `inFlight` em `LocalPdBibleProvider`; erro explícito `NOT_FOUND` para capítulo ausente em `trimPassageByRanges`.
   - `3.2`: guarda `programmaticTargetRef` contra corrida entre `handleTabClick` e `handleCarouselScroll`; `getLocalDateIso()` avaliado em tempo real; botão `"Explicar esta leitura"` posicionado em barra flutuante acima do rodapé.
2. **Verification gaps — nenhum bloqueador.**
   - Cobertura automatizada robusta: 31 novos testes Vitest cobrindo `ordo.ts`, `trim-passage.ts`, `local-ordo-liturgy-provider.ts`, `local-pd-bible-provider.ts`, `liturgy-service.ts` e `LiturgyPage.tsx`, além de teste E2E Playwright mobile (`390×844`) em [liturgy.spec.ts](../../../../e2e/liturgy.spec.ts).
   - O checklist manual de homologação da v1 no celular (`OKR-1`, `OKR-3`, `OKR-4`) será concluído após `E04`.

## Behavior verification

Todas as verificações automatizadas passaram limpas em 2026-12-23 sobre o commit `b25f347`:
- `npm run typecheck`: exit 0.
- `npm run lint`: exit 0.
- `npm test`: 18 suítes, 105/105 testes passando.
- `npm run build`: exit 0 (`dist/assets/sundays-{a,b,c}-*.js`, `dist/assets/weekdays-{1,2}-*.js`, `dist/assets/solemnities-br-*.js` em chunks separados; `dist/sw.js` e `dist/manifest.webmanifest` gerados com 15 entradas em precache).
- `npm run test:e2e -- e2e/liturgy.spec.ts`: 1/1 teste passando em viewport mobile `390×844` (1.6s).

## Previous-retro follow-through

Referência: [epic-preferencias-leitura-retrospective.md](../epic-preferencias-leitura/epic-preferencias-leitura-retrospective.md).

- **Fechamento no tracker: marcar `2.1` e o épico `E02` como concluídos via `bmad-agent-po` (Sofia) (Owner: PO):** **concluído** — commit `d65ab57` (`chore(po): close E02 Preferencias de leitura`).

## Action items

1. **Fechamento no tracker:** marcar `3.1`, `3.2` e o épico `E03` como concluídos via `bmad-agent-po` (Sofia). **Owner:** PO.

## Decision records

Nenhum novo ADR necessário. As decisões estruturais do épico já estão formalizadas em [arch-epic-liturgia-diaria.md](./arch-epic-liturgia-diaria/arch-epic-liturgia-diaria.md) (`AD-12` a `AD-15`) e [contract.yaml](./arch-epic-liturgia-diaria/contract.yaml).

## Acceptance verdict

**Accepted** (`criteria: declared`). Ambas as stories (`3.1` e `3.2`) estão `built`, `pending_tickets` está vazio, `tickets.py trace` está limpo (10/10 requisitos, 3/3 invariantes, 3/3 OKRs), todos os checks automatizados (`typecheck`, `lint`, 105/105 testes Vitest, `build` com chunks separados e E2E Playwright mobile) passaram e o walkthrough humano dos 8 blocos foi aceito sem achados abertos.

## Open questions

Nenhuma questão em aberto.
