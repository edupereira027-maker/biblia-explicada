---
epic: epic-preferencias-leitura
date: 2026-12-23
verdict: accepted-with-open-items
criteria: declared
headless: false
---

# Retrospectiva — E02: Preferências de leitura

## Epic summary

- **Épico:** [epic-preferencias-leitura.md](./epic-preferencias-leitura.md).
- **Tickets:** 1 história (`2.1` — [story-ajustar-tamanho-da-fonte-e-tema-de-leitura-com-persistencia-local.md](./tickets/story-ajustar-tamanho-da-fonte-e-tema-de-leitura-com-persistencia-local.md)), com `status: built` e `state: backlog` (finalizada pelo build, aguardando fechamento via PO). `pending_tickets` está vazio.
- **Faixas de diff:**
  - `2.1`: `5af203666f19f87dc31cfca883a3f271a99cc1f2..6c962e1` — 1 commit, sem merges (15 arquivos, +1.329 / -42 linhas). Commit `cd44af2` (artefatos de walkthrough) excluído da faixa de implementação.
- **`tickets.py trace epic-preferencias-leitura`:** `clean: true`; 10/10 requisitos (`E02-REQ-01`..`E02-REQ-10`), 2/2 invariantes (`INV-3`, `INV-4`), 1/1 OKR (`OKR-1`) e 1/1 plano linkados sem lacunas.
- **Evidência disponível:** épico, história `2.1`, plano [story-ajustar-tamanho-da-fonte-e-tema-de-leitura-com-persistencia-local-plan.md](./tickets/story-ajustar-tamanho-da-fonte-e-tema-de-leitura-com-persistencia-local-plan.md) (com Review Triage Log), retrospectiva anterior ([epic-leitor-biblia-pwa-retrospective.md](../epic-leitor-biblia-pwa/epic-leitor-biblia-pwa-retrospective.md)), diff/commit `6c962e1` e execução completa da suíte local (`typecheck`, `lint`, `test`, `build`, `test:e2e`).
- **Lacunas de evidência registradas:**
  - Não há logs de sessão de build para `2.1` (análise de lições de processo por sessão ignorada).
  - Não há pastas de execução (`<type>-*/`) no diretório do épico.
  - `git_evidence.py` falhou no sandbox por `dubious ownership` do Git, sendo substituído de forma determinística por `git -c safe.directory=... diff --numstat`.

## Findings

### Aggregate views

- **Architecture delta:** sem inversões de camada críticas ou ciclos introduzidos. `src/domain/preferences/` depende apenas de [storage-port.ts](../../../../src/domain/shared/storage-port.ts), `src/features/preferences/` consome o domínio e [App.tsx](../../../../src/app/App.tsx) conecta `PreferencesProvider`, `AppShell` e `PreferencesSheet`.
  - **Achado (defer):** `applyPreferencesToRoot` em [preferences-store.ts](../../../../src/domain/preferences/preferences-store.ts#L76-L98) referencia o global `document` dentro da camada `src/domain/`. O parâmetro `doc` é injetável e seguro em ambientes sem DOM; item já registrado em [deferred-work.md](../../deferred-work.md). **Disposição:** deferir.
  - Escopo limitado à inspeção manual de imports (sem ferramenta de grafo de dependências no `package.json`).
- **Duplication map:**
  - **Achado (accept as-is):** os 13 tokens CSS de paleta para `dark`, `light` e `sepia` existem em duplicidade em [tokens.css](../../../../src/shared/ui/tokens.css#L7-L53) e em `THEME_CSS_TOKENS` de [types.ts](../../../../src/domain/preferences/types.ts#L34-L81). Trade-off documentado nas Design Notes do plano para garantir aplicação síncrona e testabilidade em jsdom. **Disposição:** aceitar como está.
- **Size growth:** todos os módulos criados são compactos e coesos — [types.ts](../../../../src/domain/preferences/types.ts) (81 linhas), [preferences-store.ts](../../../../src/domain/preferences/preferences-store.ts) (98 linhas), [PreferencesContext.tsx](../../../../src/features/preferences/PreferencesContext.tsx) (120 linhas) e [PreferencesSheet.tsx](../../../../src/features/preferences/PreferencesSheet.tsx) (136 linhas). Os arquivos alterados ([AppShell.tsx](../../../../src/shared/ui/AppShell.tsx) com 145 linhas e [App.tsx](../../../../src/app/App.tsx) com 145 linhas) permanecem enxutos; sem crescimento de god class.
- **Pattern divergence:** nenhuma divergência arquitetural introduzida. [PreferencesSheet.tsx](../../../../src/features/preferences/PreferencesSheet.tsx) segue o mesmo padrão de modal/sheet (`fixed inset-0 z-40`, `role="dialog"`, `aria-modal="true"`, fechamento por backdrop e `Escape`) dos sheets de `E01`. [AppShell.tsx](../../../../src/shared/ui/AppShell.tsx#L39) elevou `<header>` para `z-50` para permitir troca direta entre overlays em 1 toque (`E02-REQ-02`).
- **Spec-to-implementation reconciliation:** todos os 10 requisitos (`E02-REQ-01`..`E02-REQ-10`), invariantes (`INV-3`, `INV-4`) e critérios de `Done when` estão implementados e verificados sem divergências.

### Findings from diff review (`2.1`)

Escopo: faixa `5af203666f19f87dc31cfca883a3f271a99cc1f2..6c962e1`, revisão inline (escopo reduzido) sob as lentes adversarial, edge-case e verification-gap.

1. **Gestão de foco em `PreferencesSheet` — defer.**
   - [PreferencesSheet.tsx](../../../../src/features/preferences/PreferencesSheet.tsx#L37-L46) implementa `role="dialog"`, `aria-modal="true"` e fechamento por `Escape`, mas não confina foco (focus trap) nem restaura o foco ao botão `Aa` ao fechar. Mesmo padrão já deferido em `E01` para `ReferenceSheet.tsx` e `TranslationSheet.tsx`. **Disposição:** deferir.
2. **Verification gaps — nenhum bloqueador.**
   - Cobertura automatizada completa para `E02`: 10 novos testes unitários/componente ([preferences-store.test.ts](../../../../src/domain/preferences/__tests__/preferences-store.test.ts) e [PreferencesSheet.test.tsx](../../../../src/features/preferences/__tests__/PreferencesSheet.test.tsx)) + 1 teste E2E mobile `390×844` ([preferences.spec.ts](../../../../e2e/preferences.spec.ts)) cobrindo `14px`–`26px`, `Noturno`/`Claro`/`Sépia`, reload com persistência local, abas `Bíblia`/`Liturgia`, alvos `>= 44×44px` e `scrollWidth <= clientWidth`.
   - O checklist manual de homologação da v1 de `OKR-1` no celular (3 capítulos + 1 dia de liturgia) depende também de `E03` e será fechado na homologação da iniciativa.

## Behavior verification

Todas as verificações automatizadas passaram limpas em 2026-12-23 sobre o commit `6c962e1`:
- `npm run typecheck`: exit 0.
- `npm run lint`: exit 0.
- `npm test`: 12 suítes, 69/69 testes passando.
- `npm run build`: exit 0 (`dist/sw.js` e `dist/manifest.webmanifest` gerados, 9 entradas em precache).
- `npm run test:e2e`: 2/2 testes passando (`e2e/preferences.spec.ts` e `e2e/pwa-reader.spec.ts` em viewport mobile `390×844` via `vite preview`).

## Previous-retro follow-through

Referência: [epic-leitor-biblia-pwa-retrospective.md](../epic-leitor-biblia-pwa/epic-leitor-biblia-pwa-retrospective.md).

- **Fechamento no tracker: marcar `1.4`, `1.5` e o épico `E01` como concluídos via `bmad-agent-po` (Sofia) (Owner: PO):** **concluído** — verificado via `tickets.py status` (`1.4` e `1.5` com `state: "done"`, `epic-leitor-biblia-pwa` com `status: "done"`).

## Action items

1. **Fechamento no tracker:** marcar `2.1` e o épico `E02` como concluídos via `bmad-agent-po` (Sofia). **Owner:** PO.

Itens **deferidos** mantidos para acompanhamento posterior (sem bloqueio de E02): mover `applyPreferencesToRoot` para fora de `src/domain/` (`features/preferences/` ou `shared/ui/`); gestão/confinamento de foco nos sheets modais (`PreferencesSheet`, `ReferenceSheet`, `TranslationSheet`). Duplicação de tokens entre `tokens.css` e `THEME_CSS_TOKENS` permanece **aceita como está**.

## Decision records

Nenhum novo ADR proposto. As decisões de implementação (sincronia CSS + JS em `:root`, schema versionado em `biblia_explicada:v1:preferences` via `StoragePort` e reuso de `--ink-disabled` `#94A3B8` no tema Sépia) são reversíveis e já estão cobertas pelas Design Notes do plano e por `AD-4`/`AD-6`.

## Acceptance verdict

**Accepted-with-open-items** (`criteria: declared`). O único ticket do épico (`2.1`) está `built`, `pending_tickets` está vazio, `tickets.py trace` está limpo (10/10 requisitos, 2/2 invariantes, 1/1 OKR), todos os checks automatizados (`typecheck`, `lint`, 69/69 testes Vitest, `build` e 2/2 testes E2E Playwright) passaram e não há achados bloqueantes. Permanecem apenas 2 itens não bloqueantes deferidos (`applyPreferencesToRoot` em `domain/` e gestão de foco em modais).

## Open questions

Nenhuma questão em aberto.
