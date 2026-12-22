---
title: 'Exibir somente traduções com licenças abertas verificadas'
type: feature
ticket: 4
created: '2026-12-22'
status: built
baseline_revision: 'c231db20c283c068df52280c32208906cdc2fcb0'
route: full
route_source: auto
risk: high
review: quick
review_source: pinned
lenses_ran: [quick]
review_loop_iteration: 0
context:
  - _bmad-output/initiative-v1/ux-system-biblia-explicada-v1/DESIGN.md
  - _bmad-output/initiative-v1/ux-system-biblia-explicada-v1/EXPERIENCE.md
  - _bmad-output/initiative-v1/ux-system-biblia-explicada-v1/mockups/key-screens-serena-moderna.html
  - _bmad-output/initiative-v1/tickets/epic-leitor-biblia-pwa/arch-epic-leitor-biblia-pwa/arch-epic-leitor-biblia-pwa.md
  - _bmad-output/initiative-v1/tickets/epic-leitor-biblia-pwa/arch-epic-leitor-biblia-pwa/contract.yaml
  - AGENTS.md
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Traces:** E01-REQ-03, INV-1

**Problem:** Os adaptadores `bible-api` e `helloao` promovem licenças ausentes, desconhecidas ou restritivas para rótulos genéricos de licença aberta, o seed estático contém rótulos divergentes das fontes oficiais e a UI não exibe licença, link seguro nem crédito de atribuição quando exigido.

**Approach:** Implementar `evaluateTranslationLicense` em modo *fail-closed* no domínio (`src/domain/bible/`), aplicar filtragem obrigatória nos dois adaptadores e no `BibleCatalogService` (mantendo o piso de `>= 27` livros e grupos `PT`/`ES`/`EN`), corrigir o `STATIC_TRANSLATIONS_SEED` com licenças e créditos verificados nas APIs oficiais, e exibir rótulo da licença, link externo seguro e atribuição obrigatória em `TranslationSheet` e nos metadados do capítulo em `ChapterView`.

## Boundaries & Constraints

**Always:**
- `INV-1` (Licenciamento aberto de textos): aceitar exclusivamente licenças verificadas da allow-list (`public-domain`, `cc0`, `cc-by`, `cc-by-sa`); rejeitar licenças ausentes, restritivas (`NC`/`ND`, direitos reservados) ou desconhecidas em modo *fail-closed*, independentemente da quantidade de livros.
- Preservar os grupos de idioma `Português`, `Español` e `English` e o piso mínimo de `27` livros (`MIN_TRANSLATION_BOOKS`).
- Validar `licenseUrl` aceitando apenas esquemas seguros `http:` ou `https:` e renderizar links com `target="_blank" rel="noopener noreferrer"` sem aninhar `<a>` dentro de `<button>`.
- Exibir textos visíveis em `pt-BR` e respeitar tokens `:root` e alvos interativos `>= 44×44px` (`DESIGN.md`).

**Never:**
- Alterar `deriveTranslationScope`, escopo `'partial'`, `bookCount` de `por_bsl`, fallback de `getBooks` ou grade de versículos em `ReferenceSheet` (escopo da história `1.5`).
- Sintetizar ou preencher licença padrão aberta quando a fonte omitir ou não reconhecer os metadados de licença.
- Commitar segredos ou introduzir controles de `E02`–`E04`.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| E01-REQ-03 | Licenças permitidas na allow-list | `Public Domain`/`PD`, `CC0`, `CC BY 3.0 BR`, `CC BY 4.0`, `CC BY-SA 4.0` (string ou objeto `helloao`) | `evaluateTranslationLicense` retorna `eligible: true`, `kind`, `label` verificado e `requiresAttribution` (`false` para PD/CC0; `true` para CC BY/CC BY-SA) | Sem erro |
| E01-REQ-03 | Licença ausente, restritiva ou desconhecida | `undefined`, `""`, `"All Rights Reserved"`, `"CC BY-NC-ND 4.0"`, objeto `helloao` com `commercialUse: "not-allowed"` ou `"Custom License"`, mesmo com `>= 27` livros | `evaluateTranslationLicense` retorna `eligible: false` (`reason: 'missing' \| 'restrictive' \| 'unrecognized'`); tradução excluída de ambos os providers, do merge e do seed | Exclusão silenciosa sem crash |
| E01-REQ-03 | Cobertura abaixo de 27 livros com licença aberta | Tradução `Public Domain` com `bookCount = 12` | Excluída em `helloao`, `mergeTranslations` e `groupTranslationsByLanguage` | Exclusão silenciosa |
| E01-REQ-03 | Link externo seguro vs inseguro | `licenseUrl: "https://creativecommons.org/licenses/by/4.0/"` vs `"javascript:alert(1)"` | Renderiza `<a href="https://..." target="_blank" rel="noopener noreferrer">` apenas para URLs `http:`/`https:`; omite link para URLs inseguras | URL inválida descartada sem exceção |
| E01-REQ-03 | Atribuição obrigatória no seletor e na leitura | Tradução com `requiresAttribution: true` e `attribution` (ex.: `bible-api:blivre`, `bible-api:bes`) | `TranslationSheet` e metadados/rodapé de `ChapterView` exibem o crédito obrigatório e o rótulo da licença; traduções `Domínio público` não exibem bloco de crédito | Fallback de crédito legível baseado no nome da tradução se `attribution` vier vazio |

</frozen-after-approval>

## Code Map

- `src/domain/bible/types.ts` -- adicionar `OpenLicenseKind`, `LicenseEvaluation` e campos `requiresAttribution: boolean` e `attribution?: string` em `Translation` (conforme `contract.yaml`).
- `src/domain/bible/helpers.ts` & `src/domain/bible/index.ts` -- implementar e exportar `evaluateTranslationLicense(license?, licenseUrl?)` (allow-list estrita *fail-closed*) e helper puro `sanitizeLicenseUrl(url?)` (`http:`/`https:`).
- `src/adapters/bible-api/bible-api-provider.ts` -- validar `entry.license` com `evaluateTranslationLicense`, extrair `licenseUrl` embutida em `entry.license` (ex.: `https://creativecommons.org/...`) em vez da URL de dados da API, extrair `attribution` após `;` (ou compor crédito com nome + licença) e excluir entradas inelegíveis.
- `src/adapters/helloao/helloao-provider.ts` -- suportar o objeto real `entry.license` (`{ attribution, commercialUse, derivatives, copyleft, publicDomain }`) e formato string, avaliar via `evaluateTranslationLicense` independentemente de `bookCount`, e preencher `license`, `licenseUrl`, `requiresAttribution` e `attribution`.
- `src/features/bible/bible-catalog-service.ts` -- atualizar `STATIC_TRANSLATIONS_SEED` com licenças, URLs e atribuições conferidas nas APIs oficiais; filtrar seed, `mergeTranslations` e `groupTranslationsByLanguage` exigindo `evaluateTranslationLicense(...).eligible && bookCount >= MIN_TRANSLATION_BOOKS`.
- `src/features/bible/TranslationSheet.tsx` -- reestruturar cada item de tradução em card com `<button>` de seleção + metadados de licença (rótulo verificado, link externo seguro `<a>` irmão do botão quando houver `licenseUrl`, e crédito quando `requiresAttribution === true`).
- `src/features/bible/ChapterView.tsx` & `src/features/bible/BibleReaderPage.tsx` -- passar a `Translation` ativa para `ChapterView` e renderizar licença/crédito obrigatório (com link seguro se presente) nos metadados do capítulo quando `requiresAttribution === true`.
- Testes: `src/domain/bible/__tests__/bible-domain.test.ts`, `src/adapters/bible-api/__tests__/bible-api-provider.test.ts`, `src/adapters/helloao/__tests__/helloao-provider.test.ts`, `src/features/bible/__tests__/bible-catalog-service.test.ts`, `src/features/bible/__tests__/BibleNavigation.test.tsx`.

## Tasks & Acceptance

**Execution:**
- [x] `src/domain/bible/types.ts`, `src/domain/bible/helpers.ts`, `src/domain/bible/index.ts` -- adicionar `OpenLicenseKind`, `LicenseEvaluation`, `requiresAttribution`/`attribution` em `Translation`, `evaluateTranslationLicense` (*fail-closed*) e `sanitizeLicenseUrl` -- fecha o contrato de `INV-1` em `contract.yaml`.
- [x] `src/adapters/bible-api/bible-api-provider.ts`, `src/adapters/helloao/helloao-provider.ts` -- integrar `evaluateTranslationLicense` em `listTranslations`, mapear objeto/string de licença da `helloao.org`, extrair `licenseUrl` e `attribution` da `bible-api.com` e descartar traduções sem licença elegível -- impede entrada de textos não verificados nos adaptadores.
- [x] `src/features/bible/bible-catalog-service.ts` -- atualizar `STATIC_TRANSLATIONS_SEED` conforme metadados oficiais verificados e reforçar filtro de elegibilidade + `bookCount >= 27` no seed, `mergeTranslations` e `groupTranslationsByLanguage` -- garante catálogo consistente mesmo offline ou com providers customizados.
- [x] `src/features/bible/TranslationSheet.tsx`, `src/features/bible/ChapterView.tsx`, `src/features/bible/BibleReaderPage.tsx` -- exibir rótulo da licença verificada, link externo seguro (sem aninhar `<a>` em `<button>`) e crédito obrigatório no seletor e nos metadados do capítulo ativo -- cumpre exibição de licença e atribuição na UI (`E01-REQ-03`, `INV-1`).
- [x] `src/domain/bible/__tests__/bible-domain.test.ts`, `src/adapters/bible-api/__tests__/bible-api-provider.test.ts`, `src/adapters/helloao/__tests__/helloao-provider.test.ts`, `src/features/bible/__tests__/bible-catalog-service.test.ts`, `src/features/bible/__tests__/BibleNavigation.test.tsx` -- adicionar e atualizar testes unitários e de componente cobrindo todas as linhas da matriz I/O -- comprova conformidade antes da revisão.

**Acceptance Criteria:**
- E01-REQ-03: WHEN a provider returns a translation, the catalog service shall include it only when `evaluateTranslationLicense` returns `eligible: true` and `bookCount >= 27`.
- E01-REQ-03: IF license metadata is missing, restrictive, or unrecognized, THEN both providers and the catalog service shall exclude the translation from the catalog and static seed.
- E01-REQ-03: WHEN `TranslationSheet` displays an eligible translation, it shall show the verified license label, render a safe external link when `licenseUrl` is present, and display the required credit when `requiresAttribution` is true.
- E01-REQ-03: WHEN the active translation has `requiresAttribution: true`, `ChapterView` shall display its required credit in chapter metadata.
- INV-1: Each translation in `STATIC_TRANSLATIONS_SEED` shall match its official source's license and attribution metadata, ready for manual confirmation by the responsible person.

## Implementation Notes

## Plan Change Log

## Review Triage Log

Pass 1 (`quick`): 2 high / 1 medium / 1 low / 0 false / 0 maybe-false (0 deferred).

| Finding | Verdict | Route | Evidence |
| --- | --- | --- | --- |
| `src/domain/bible/helpers.ts`: `copyright` testado na string inteira após `;` | medium | patch | Separado `COPYRIGHT_HEADER_PATTERN` para testar apenas `head = raw.split(';')[0]`, evitando falso positivo quando a linha de crédito usa `"Copyright"`; teste adicionado em `bible-domain.test.ts`. |
| `src/adapters/bible-api/bible-api-provider.ts`: regex gulosa `/\((.+)\)/` | low | patch | Alterada para `/\(([^()]+)\)/` para capturar somente o primeiro grupo entre parênteses; teste adicionado em `bible-api-provider.test.ts`. |
| `src/adapters/helloao/helloao-provider.ts`: `normalizeHelloAoLicense` não era totalmente *fail-closed* | high | patch | Exige `commercialUse === 'allowed'`, `derivatives === 'allowed'` e `typeof copyleft === 'boolean'` antes de classificar; `not-allowed` retorna `'Restrictive (NC/ND)'` e valores ausentes retornam `undefined`; testes adicionados em `helloao-provider.test.ts`. |
| `src/features/bible/bible-catalog-service.ts`: merge não impunha `evaluation.requiresAttribution` | high | patch | Adicionado `normalizeEligibleTranslation` impondo `license`, `requiresAttribution` e `attribution` a partir de `evaluateTranslationLicense` em `eligibleSeed`, `mergeTranslations` e `groupTranslationsByLanguage`; teste adicionado em `bible-catalog-service.test.ts`. |

## Design Notes

- **Mapeamento de licença da `helloao.org`:** a API real `available_translations.json` envia `license` como objeto (`{ attribution, commercialUse, derivatives, copyleft, publicDomain }`). Em `helloao-provider.ts`, normalizar o objeto antes de passar a `evaluateTranslationLicense`: `commercialUse === 'not-allowed' || derivatives === 'not-allowed'` → `'Restrictive (NC/ND)'`; `publicDomain === true` → `'Public Domain'`; `attribution === 'not-required' && !copyleft` → `'CC0'`; `attribution === 'required' && copyleft` → `'CC BY-SA'`; `attribution === 'required' && !copyleft` → `'CC BY'`; ausente → `undefined`.
- **Extração na `bible-api.com`:** `entry.license` traz formato como `"CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/); © 2018 AudioBiblia.org / Irma Flores"`. Extrair a URL entre parênteses para `licenseUrl` (validada por `sanitizeLicenseUrl`) e o texto após `;` para `attribution`; não usar `entry.url` (`/data/<id>`) como link de licença.
- **Acessibilidade de link no `TranslationSheet`:** cada tradução é renderizada em um container `<div>` com o `<button>` de seleção ocupando o cabeçalho/corpo principal e uma barra discreta abaixo contendo o rótulo da licença, o `<a target="_blank" rel="noopener noreferrer">` (quando existir `licenseUrl` segura) e o texto de atribuição (quando `requiresAttribution === true`), evitando elementos interativos aninhados.

## Verification

**Commands:**
- `npm run typecheck` -- expected: exit code 0
- `npm run lint` -- expected: exit code 0
- `npm test` -- expected: exit code 0 (todos os testes Vitest passando, incluindo novos cenários de licença e atribuição)
- `npm run build` -- expected: exit code 0

**Manual checks (if no CLI):**
- Conferir a tabela das 13 traduções do `STATIC_TRANSLATIONS_SEED` contra os metadados oficiais de `bible-api.com/data` e `bible.helloao.org/api/available_translations.json` (`INV-1`).
