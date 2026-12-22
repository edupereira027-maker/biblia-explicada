---
title: 'Ajustar tamanho da fonte e tema de leitura com persistência local'
type: feature
ticket: 1
created: '2026-12-22'
status: built
baseline_revision: '5af203666f19f87dc31cfca883a3f271a99cc1f2'
route: full
route_source: auto
risk: low
review: quick
review_source: pinned
lenses_ran: [quick]
review_loop_iteration: 0
context:
  - _bmad-output/initiative-v1/ux-system-biblia-explicada-v1/DESIGN.md
  - _bmad-output/initiative-v1/ux-system-biblia-explicada-v1/EXPERIENCE.md
  - _bmad-output/initiative-v1/arch-spine-biblia-explicada-v1/arch-spine-biblia-explicada-v1.md
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Traces:** E02-REQ-01, E02-REQ-02, E02-REQ-03, E02-REQ-04, E02-REQ-05, E02-REQ-06, E02-REQ-07, E02-REQ-08, E02-REQ-09, E02-REQ-10, OKR-1, INV-3, INV-4

**Problem:** O botão `Aa` no cabeçalho está desabilitado e não existe módulo de preferências de leitura; o leitor fica travado em `18px` e tema Noturno fixo, sem como ajustar conforto visual na Bíblia ou preparar o contrato global para a Liturgia Diária.

**Approach:** Criar o domínio puro `src/domain/preferences/` (tipos, validação, passos `14px`–`26px`, temas `dark`/`light`/`sepia`, tokens CSS `:root` de `DESIGN.md` e store via `StoragePort`), o contexto React + painel `Aa` em `src/features/preferences/`, e conectar o `AppShell`/`App` aplicando as variáveis em `:root` com persistência em `biblia_explicada:v1:preferences`.

## Boundaries & Constraints

**Always:**
- `INV-3`: zero segredos, chaves ou credenciais no repositório.
- `INV-4`: preferências persistidas exclusivamente no aparelho via `StoragePort` com chave `biblia_explicada:v1:preferences`, sem chamadas de rede.
- Temas e tokens visuais seguem exatamente `DESIGN.md` (Noturno padrão `#141619`/`#ECEAE4`, Claro `#F8FAFC`/`#0F172A`, Sépia `#F4ECD8`/`#3B2F23`).
- Alvos de toque mínimos de `44×44px` em todos os controles e zero overflow horizontal até `26px` em `390×844` (`E02-REQ-10`, `OKR-1`).
- Apenas 1 overlay aberto por vez: abrir `Aa` fecha `reference`/`translation` e vice-versa (`E02-REQ-02`).

**Never:**
- Não alterar navegação de livros, capítulos ou traduções de `E01` nem o contrato existente de `last-reading` em `StoragePort`.
- Não implementar status/conexão OpenRouter no painel `Aa` (pertence a `E04`).
- Não implementar sincronização em nuvem nem conteúdo da Liturgia Diária (`E03`).

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| E02-REQ-01 | Primeira abertura | Sem chave `preferences` no storage | `:root` recebe tema `dark` (`#141619`/`#ECEAE4`) e `--reading-font-size: 18px` | Nenhum |
| E02-REQ-02 | Exclusividade de overlay | Sheet `reference` ou `translation` aberto; usuário clica em `Aa` | Sheet anterior fecha e painel `Aa` abre; clicar em `Aa` novamente, fora ou `Esc` fecha | Nenhum |
| E02-REQ-03 | Ajuste de fonte | Cliques em `A+` / `A−` a partir de `18px` | Altera em passos de `2px` (`14, 16, 18, 20, 22, 24, 26`) com atualização imediata de `--reading-font-size` | Nenhum |
| E02-REQ-04 | Limites de fonte | Fonte em `14px` ou `26px` | `A−` desabilitado em `14px`; `A+` desabilitado em `26px`; ações extras não extrapolam faixa | Nenhum |
| E02-REQ-05 | Troca de tema | Seleção de `Claro`, `Sépia` ou `Noturno` | Variáveis `:root` (`--reading-bg`, `--reading-fg`, `--surface-raised`, `--accent`, etc.) e `meta[name="theme-color"]` atualizam na hora | Nenhum |
| E02-REQ-06 | Persistência local | Alterar para `22px` e `sepia` | Grava `{ version: 1, fontSizePx: 22, theme: 'sepia' }` em `biblia_explicada:v1:preferences` sem rede | Nenhum |
| E02-REQ-07 | Restauração no load | Reload com `22px` e `sepia` salvos | Restaura e aplica imediatamente `22px` e `sepia` em `:root` | Nenhum |
| E02-REQ-08 | Fallback de storage | `localStorage` lança erro ou contém JSON inválido / valor fora da faixa (`12`, `30`, `theme: 'neon'`) | Aplica padrão (`dark`, `18px`) em memória sem exceção e permite alterar na sessão | Silencia erro, fallback em memória |
| E02-REQ-09 | Consumo global | Alternar entre abas `Bíblia` e `Liturgia` com `26px` e `sepia` | Estado via `useReadingPreferences()` e tokens `:root` permanecem ativos em ambas as abas | Nenhum |
| E02-REQ-10 | Ergonomia mobile | Viewport `390×844` com `26px` e painel `Aa` aberto | Botões `>= 44×44px` e `document.documentElement.scrollWidth <= clientWidth` | Nenhum |

</frozen-after-approval>

## Code Map

- `src/domain/shared/storage-port.ts` -- reutilizar `STORAGE_NAMESPACE` e `StoragePort`; adicionar `PREFERENCES_KEY = 'preferences'`.
- `src/domain/shared/index.ts` -- reexportar `PREFERENCES_KEY`.
- `src/domain/preferences/types.ts` (novo) -- `ReadingTheme`, `ReadingPreferences`, constantes (`14`, `26`, `2`, `18`, `dark`), paleta de tokens CSS por tema (`DESIGN.md`) e `THEME_COLOR_META`.
- `src/domain/preferences/preferences-store.ts` (novo) -- `validatePreferences`, `stepFontSize`, `loadPreferences`, `savePreferences` via `StoragePort` e `applyPreferencesToRoot`.
- `src/domain/preferences/index.ts` (novo) -- barrel export.
- `src/features/preferences/PreferencesContext.tsx` (novo) -- `PreferencesProvider` e `useReadingPreferences()` expondo `{ preferences, setTheme, increaseFontSize, decreaseFontSize, canIncrease, canDecrease }`.
- `src/features/preferences/PreferencesSheet.tsx` (novo) -- painel `Aa` (`role="dialog"`, backdrop, `Esc`, botões `A−`/`A+` + indicador `18px`, botões **Noturno**, **Claro**, **Sépia** com `aria-pressed`, todos `>= 44×44px`).
- `src/shared/ui/tokens.css` -- definir blocos `:root[data-theme="light"]` e `:root[data-theme="sepia"]` alinhados a `DESIGN.md` (Noturno já é padrão em `:root`).
- `src/shared/ui/AppShell.tsx` -- ampliar `ShellOverlay` para incluir `'preferences'`; habilitar botão `Aa` em ambas as abas (`Bíblia` e `Liturgia`) com `onOpenPreferences`, `aria-expanded` e `aria-haspopup="dialog"`.
- `src/app/App.tsx` -- aceitar `storage?: StoragePort` opcional em `AppProps` para facilitar testes; envolver conteúdo com `PreferencesProvider`, ligar `onOpenPreferences` em `AppShell` e renderizar `PreferencesSheet` quando `activeOverlay === 'preferences'`.
- `src/features/preferences/__tests__/PreferencesSheet.test.tsx` (novo) -- testes unitários/componente de domínio, contexto, painel `Aa`, exclusividade de overlays e fallback de storage.
- `e2e/preferences.spec.ts` (novo) -- E2E Playwright mobile (`390×844`): ajuste `14px`–`26px`, temas Noturno/Claro/Sépia, reload com restauração local, abas `Bíblia`/`Liturgia`, alvos `>= 44px` e zero overflow horizontal.

## Tasks & Acceptance

**Execution:**
- [x] `src/domain/shared/storage-port.ts` + `src/domain/shared/index.ts` -- adicionar `PREFERENCES_KEY = 'preferences'` -- reutiliza namespace versionado (`AD-6`).
- [x] `src/domain/preferences/types.ts`, `preferences-store.ts`, `index.ts` -- implementar tipos, limites `14px`–`26px` passo `2px`, validação estrita, mapas de tokens de `DESIGN.md`, leitura/escrita via `StoragePort` e aplicação em `:root` + `meta[name="theme-color"]` -- núcleo puro sem React (`E02-REQ-01`..`09`).
- [x] `src/shared/ui/tokens.css` -- adicionar regras `[data-theme="light"]` e `[data-theme="sepia"]` com tokens de `DESIGN.md` -- garante consistência com CSS estático antes/depois da hidratação (`AD-4`).
- [x] `src/features/preferences/PreferencesContext.tsx` -- criar provider e hook `useReadingPreferences()` que carrega do `StoragePort`, aplica em `:root` imediatamente no mount/mudança e persiste em `biblia_explicada:v1:preferences` (`E02-REQ-01`, `06`, `07`, `08`, `09`).
- [x] `src/features/preferences/PreferencesSheet.tsx` -- criar painel `Aa` mobile-first com `A−`/`A+`, leitura atual em `px` e seletor **Noturno** / **Claro** / **Sépia**, fechando por backdrop, botão fechar ou `Esc`, alvos `>= 44×44px` (`E02-REQ-02`..`05`, `10`).
- [x] `src/shared/ui/AppShell.tsx` + `src/app/App.tsx` -- incluir `'preferences'` em `ShellOverlay`, habilitar `Aa` nas duas abas, envolver `<App />` em `PreferencesProvider` (reaproveitando o mesmo `StoragePort` e permitindo injeção via `AppProps`) e renderizar `PreferencesSheet` -- integra o fluxo sem alterar `E01`.
- [x] `src/features/preferences/__tests__/PreferencesSheet.test.tsx` + `src/domain/preferences/__tests__/preferences-store.test.ts` -- cobrir todos os cenários da Matriz I/O (defaults, limites `14`/`26`, troca de tema, exclusividade de sheet, persistência/restauração e fallback de storage/JSON inválido).
- [x] `e2e/preferences.spec.ts` -- cobrir fluxo mobile `390×844` (abrir `Aa`, `26px` sem overflow, alternar Noturno/Claro/Sépia, reload com restauração e consistência entre `Bíblia` e `Liturgia` com botões `>= 44×44px`).

**Acceptance Criteria:**
- E02-REQ-01: WHEN the app opens without saved preferences, the system shall apply theme `dark` (`#141619`/`#ECEAE4`) and `--reading-font-size: 18px` on `:root`.
- E02-REQ-02: WHEN the user clicks `Aa` with `reference` or `translation` sheet open, the system shall close the previous sheet and open `PreferencesSheet`, and toggling `Aa`, clicking the backdrop, or pressing `Escape` shall close it.
- E02-REQ-03 / E02-REQ-04: WHEN the user activates `A+` or `A−`, the system shall change `--reading-font-size` in `2px` steps within `[14px, 26px]` and disable `A−` at `14px` and `A+` at `26px`.
- E02-REQ-05 / E02-REQ-09: WHEN the user selects Noturno, Claro, or Sépia, the system shall update `:root` CSS variables and `useReadingPreferences()` state immediately across both `Bíblia` and `Liturgia` tabs.
- E02-REQ-06 / E02-REQ-07 / E02-REQ-08: WHEN preferences change, the system shall persist them only to `biblia_explicada:v1:preferences`, restore them on reload, and fall back to defaults in memory when storage throws or holds invalid data (`INV-4`).
- E02-REQ-10: WHILE viewport is `390×844` with `26px` font and `Aa` open, the system shall keep interactive controls `>= 44×44px` and `scrollWidth <= clientWidth` (`OKR-1`).

## Implementation Notes

## Plan Change Log

## Review Triage Log

Pass 1 (`quick`): 0 high / 1 medium / 4 low / 0 false / 0 maybe-false.

| Finding | Verdict | Route | Evidence |
|---|---|---|---|
| `AppShell.tsx:39` / sheet backdrops (`z-40` over `z-10` header) intercept `Aa` clicks (`E02-REQ-02`) | medium | patch | Verified: `<header>` uses `z-10` while `PreferencesSheet`/`ReferenceSheet`/`TranslationSheet` backdrops use `fixed inset-0 z-40`. Raising `<header>` to `z-50` keeps header controls directly clickable for 1-tap sheet switching (`E02-REQ-02`). |
| `PreferencesContext.tsx:42-43` mutates `preferencesRef.current` during render | low | patch | Verified: `preferencesRef.current = preferences` sits outside `useLayoutEffect`. Moving it inside `useLayoutEffect` keeps render pure. (`storage` prop swap after mount is not reachable in `<App />`.) |
| `preferences-store.ts:76-98` references `document` in `domain/` | low | defer | Followed approved plan Code Map; accepts injected `doc` with zero runtime risk. Logged for optional future move to `features/preferences/` or `shared/ui/`. |
| `PreferencesSheet.test.tsx:73-74` duplicate `replaceState` (+ throwing storage in App test) | low | patch | Verified duplicate line 73–74 in `beforeEach` (remove 1 line). Throwing `StoragePort` is already unit-tested in `preferences-store.test.ts` (`E02-REQ-08`). |
| `e2e/preferences.spec.ts` skips decreasing to `14px` and clicking `Noturno` | low | patch | Verified: E2E tested `18px -> 26px` and `Claro -> Sépia` only. Extend E2E to also test `A−` down to `14px` (disabled) and clicking `Noturno`. |

## Design Notes

- **Sincronia CSS + JS em `:root`:** `applyPreferencesToRoot` define `document.documentElement.dataset.theme`, aplica `--reading-font-size` e todas as variáveis de cor via `style.setProperty`, e atualiza `meta[name="theme-color"]`. Assim a troca é instantânea em browsers reais e totalmente verificável em testes jsdom (sem depender do carregamento de CSS externo).
- **Schema versionado (`INV-4`, `AD-6`):**
  ```ts
  export interface ReadingPreferences {
    readonly version: 1;
    readonly fontSizePx: number; // 14..26, step 2
    readonly theme: 'dark' | 'light' | 'sepia';
  }
  ```
- **Reuso de `StoragePort`:** `App.tsx` cria o `storage` uma única vez (ou usa o injetado via `AppProps`) e passa para `createBibleReaderService` e `PreferencesProvider`. Nenhuma chamada direta a `localStorage` fora de `adapters/local-storage`.
- **Tema Sépia (`--ink-disabled`):** `DESIGN.md` não define cor própria de `ink-disabled` para Sépia; usar `#94A3B8` (mesmo token base `ink-disabled`).

## Verification

**Commands:**
- `npm run typecheck` -- expected: exit 0 sem erros TypeScript.
- `npm run lint` -- expected: exit 0 sem erros ESLint.
- `npm test` -- expected: todos os testes Vitest verdes (incluindo os novos testes de `preferences`).
- `npm run build` -- expected: build Vite + PWA concluído sem erros.
- `npm run test:e2e -- e2e/preferences.spec.ts` -- expected: fluxo mobile `390×844` verde.
