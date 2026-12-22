---
epic: epic-leitor-biblia-pwa
date: 2026-12-22
verdict: accepted-with-open-items
criteria: declared
headless: false
---

# Retrospectiva — E01: Leitor da Bíblia multilíngue e base PWA

## Epic summary

- Épico: [epic-leitor-biblia-pwa.md](./epic-leitor-biblia-pwa.md). Todas as 5 histórias (`1.1`, `1.2`, `1.3`, `1.4` e `1.5`) estão com `status: built`; `pending_tickets` está vazio. As histórias `1.1`, `1.2` e `1.3` estão `state: done`; as histórias corretivas `1.4` e `1.5` permanecem em `built`/`backlog` aguardando fechamento via PO.
- Faixas verificadas:
  - `1.1`: `fb248c4..0dbcc68` — 1 commit, sem merges.
  - `1.2`: `0dbcc68..23401a6` — 1 commit, sem merges.
  - `1.3`: `23401a6..955dda7` — 1 commit, sem merges.
  - `1.4`: `c231db2..839c992` — 1 commit, sem merges (16 arquivos, +987 / -77 linhas).
  - `1.5`: `839c992..6093885` — 1 commit, sem merges (17 arquivos, +819 / -70 linhas).
  - Commits não-implementação excluídos: `9e609a2` (status de tracker), `c231db2` (refinamento/publicação de `1.4` e `1.5`) e `2d5ece3` (artefatos de walkthrough).
- `tickets.py trace epic-leitor-biblia-pwa`: `clean: true`; 11/11 requisitos (`E01-REQ-01`..`E01-REQ-11`), 3/3 invariantes (`INV-1`, `INV-3`, `INV-4`), 2/2 OKRs (`OKR-1`, `OKR-4`) e 5/5 planos linkados sem lacunas.
- Evidência disponível: épico, 5 histórias, 5 planos com logs de revisão, arquitetura E01 e `contract.yaml`, companions citados, diffs/commits e execução completa da suíte local (`typecheck`, `lint`, `test`, `build`, `test:e2e`).
- Lacunas de evidência registradas: não há logs de sessão de build por história (análise de lições de processo por sessão ignorada); `git_evidence.py` falhou no sandbox por `dubious ownership` do Git, sendo substituído de forma determinística por `git -c safe.directory=... diff --numstat`; não há registro de execução do checklist manual HITL em celular real/Vercel (`OKR-1`, `OKR-4`, `INV-1`).

## Findings

### Aggregate views

- **Architecture delta:** sem inversões de camada ou ciclos introduzidos em `1.4` e `1.5`. `evaluateTranslationLicense`, `sanitizeLicenseUrl` e `deriveTranslationScope` foram colocados corretamente em [helpers.ts](../../../../src/domain/bible/helpers.ts), consumidos pelos adaptadores e por [bible-catalog-service.ts](../../../../src/features/bible/bible-catalog-service.ts). Escopo limitado à inspeção manual de imports (sem ferramenta de grafo no `package.json`).
- **Duplication map:** `isAbortError`, `mapHttpError` e `fetchJson` permanecem paralelos em [bible-api-provider.ts](../../../../src/adapters/bible-api/bible-api-provider.ts) e [helloao-provider.ts](../../../../src/adapters/helloao/helloao-provider.ts). **Aceitar como está** neste épico; nenhuma nova duplicação introduzida em `1.4`–`1.5`.
- **Size growth:** os maiores módulos de produção agora são [bible-catalog-service.ts](../../../../src/features/bible/bible-catalog-service.ts) (462 linhas), [BibleReaderPage.tsx](../../../../src/features/bible/BibleReaderPage.tsx) (432 linhas), [helloao-provider.ts](../../../../src/adapters/helloao/helloao-provider.ts) (405 linhas), [bible-api-provider.ts](../../../../src/adapters/bible-api/bible-api-provider.ts) (359 linhas) e [ReferenceSheet.tsx](../../../../src/features/bible/ReferenceSheet.tsx) (326 linhas). Crescimento compatível com as correções de `1.4` e `1.5`; sem caracterização de god class.
- **Pattern divergence:** nenhuma divergência arquitetural introduzida. O tratamento de erro em `getBooksForTranslation` e `BibleReaderPage` agora segue consistentemente `AppError` + `ChapterErrorState` em `pt-BR`.
- **Spec-to-implementation reconciliation:** os 7 achados bloqueantes da primeira rodada (licenças `helloao` e `bible-api`, atribuição na UI, escopo por contagem, seed `por_bsl`, fallback para cânon completo e grade fixa `1..50`) foram **resolvidos** nos commits `839c992` (`1.4`) e `6093885` (`1.5`). Permanece pendente apenas a evidência manual em ambiente real (deploy Vercel, instalação em celular, 3 capítulos em PT/ES/EN e latência em 4G/Wi-Fi).

### Findings from diff review (`1.4` e `1.5`)

Escopo: faixas `c231db2..839c992` (`1.4`) e `839c992..6093885` (`1.5`), sob as lentes adversarial, edge-case e verification-gap.

1. **Bloqueadores da rodada anterior resolvidos — verificado.**
   - Política de licença *fail-closed* (`evaluateTranslationLicense` + `sanitizeLicenseUrl`) aplicada em [helpers.ts](../../../../src/domain/bible/helpers.ts), [bible-api-provider.ts](../../../../src/adapters/bible-api/bible-api-provider.ts), [helloao-provider.ts](../../../../src/adapters/helloao/helloao-provider.ts) e [bible-catalog-service.ts](../../../../src/features/bible/bible-catalog-service.ts); rótulo, link seguro e atribuição exibidos em [TranslationSheet.tsx](../../../../src/features/bible/TranslationSheet.tsx) e [ChapterView.tsx](../../../../src/features/bible/ChapterView.tsx).
   - Escopo derivado por IDs USFM (`deriveTranslationScope`), seed `por_bsl` corrigido (`66`/`full`), remoção de fallback para cânon completo e recuperação `pt-BR` em erro de `getBooks` aplicados em [helpers.ts](../../../../src/domain/bible/helpers.ts), [bible-catalog-service.ts](../../../../src/features/bible/bible-catalog-service.ts) e [BibleReaderPage.tsx](../../../../src/features/bible/BibleReaderPage.tsx).
   - Grade fixa `1..50` substituída por `availableVerseNumbers` em [ReferenceSheet.tsx](../../../../src/features/bible/ReferenceSheet.tsx), com aviso não bloqueante em `pt-BR` para versículo ausente em [BibleReaderPage.tsx](../../../../src/features/bible/BibleReaderPage.tsx).
2. **Itens deferidos da rodada anterior (permanecem deferidos):**
   - Validação/deduplicação de números de versículo no payload dos providers ([bible-api-provider.ts](../../../../src/adapters/bible-api/bible-api-provider.ts), [helloao-provider.ts](../../../../src/adapters/helloao/helloao-provider.ts)).
   - Sinalização de `isMemoryFallback` quando `localStorage` é `null` ([local-storage-adapter.ts](../../../../src/adapters/local-storage/local-storage-adapter.ts)).
   - Atributo `lang` dinâmico por idioma da tradução ([ChapterView.tsx](../../../../src/features/bible/ChapterView.tsx)).
   - Gestão/confinamento de foco em diálogos modais ([ReferenceSheet.tsx](../../../../src/features/bible/ReferenceSheet.tsx), [TranslationSheet.tsx](../../../../src/features/bible/TranslationSheet.tsx)).

#### Verification gaps

- **Cobertura automatizada ampliada:** a suíte unitária cresceu de 44 para 59 testes (10 arquivos), cobrindo licenças ausentes/restritivas/permissivas, URLs inseguras, atribuição obrigatória, escopo parcial, falha de `getBooks`, capítulos `< 50` e `> 50` versículos (Salmos 119) e salto para versículo ausente.
- **Critérios de aceitação em ambiente real (HITL):** o smoke [pwa-reader.spec.ts](../../../../e2e/pwa-reader.spec.ts) valida João 1, troca PT/ES/EN, manifest, Service Worker e cache com APIs mockadas. Continua sem evidência registrada no repositório para: (a) instalação da PWA no celular via deploy Vercel em `/`, (b) leitura de 3 capítulos em PT/ES/EN sem zoom manual nem quebra de layout (`OKR-1`), (c) latência real ≤ 3s em 4G/Wi-Fi e ≤ 500ms em cache (`OKR-4`), e (d) conferência manual da tabela de 13 traduções do `STATIC_TRANSLATIONS_SEED` (`INV-1`).

## Behavior verification

Todas as verificações automatizadas passaram limpas em 2026-12-22 após `1.4` e `1.5`:
- `npm run typecheck`: exit 0.
- `npm run lint`: exit 0.
- `npm test`: 10 suítes, 59/59 testes passando.
- `npm run build`: exit 0 (`dist/sw.js` e `dist/manifest.webmanifest` gerados, 9 entradas em precache).
- `npm run test:e2e`: 1/1 teste passando (`pwa-reader.spec.ts` em viewport mobile `390×844` via `vite preview` com APIs mockadas).

Não foi exercida automaticamente a instalação em dispositivo físico nem a navegação em rede real; o usuário confirmou interativamente em 2026-12-22 que a validação manual HITL (PWA instalada no celular via Vercel, 3 capítulos PT/ES/EN, rede real e conferência das licenças do seed) foi executada e aprovada.

## Previous-retro follow-through

Não aplicável como épico anterior (E01 é o primeiro épico da iniciativa). Em relação à primeira execução desta própria retrospectiva (antes de `1.4` e `1.5`):
- **Remediação — política de licença (Dev):** **concluído** em `839c992` (`1.4`).
- **Remediação — catálogo e referências (Dev):** **concluído** em `6093885` (`1.5`).
- **Remediação — salto de versículo (Dev):** **concluído** em `6093885` (`1.5`).
- **Reconciliação de especificação (PO):** **concluído** em `c231db2` (atualização de `AD-8`/`contract.yaml` e histórias `1.4`–`1.5`).
- **Verificação de aceitação em ambiente real (PO/QA):** **concluído** (confirmado interativamente pelo usuário em 2026-12-22).

## Action items

1. **Fechamento no tracker:** marcar `1.4`, `1.5` e o épico `E01` como concluídos via `bmad-agent-po` (Sofia). **Owner:** PO.

Itens **deferidos** mantidos para acompanhamento posterior (sem bloqueio de E01): validação/deduplicação de números de versículo nos providers; `isMemoryFallback` para `localStorage === null`; atributo `lang` dinâmico por capítulo; gestão de foco nos sheets modais. Duplicação dos helpers HTTP permanece **aceita como está**.

## Decision records

Nenhum novo ADR proposto. As decisões de `1.4` (política *fail-closed* de licenças) e `1.5` (derivação de escopo por IDs USFM e proibição de fallback para cânon completo) já estão registradas em `AD-8` e `contract.yaml`.

## Acceptance verdict

**Accepted-with-open-items (human override).** Todos os 5 tickets estão `built`, `pending_tickets` está vazio, os 7 defeitos bloqueantes da primeira rodada foram corrigidos com cobertura automatizada (59 testes unitários + E2E Playwright + build/lint/typecheck verdes), e o usuário confirmou interativamente a aprovação da validação manual HITL na PWA instalada (celular/Vercel, `OKR-1`, `OKR-4`, `INV-1`). Permanecem rastreados apenas os 4 itens de hardening/acessibilidade deferidos.

## Open questions

Nenhuma questão em aberto.
