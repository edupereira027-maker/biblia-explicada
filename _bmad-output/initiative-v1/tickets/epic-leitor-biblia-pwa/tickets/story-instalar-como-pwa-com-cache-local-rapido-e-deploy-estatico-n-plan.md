---
title: 'Instalar como PWA com cache local rápido e deploy estático na Vercel'
type: feature
ticket: 3
created: '2026-12-21'
status: built
baseline_revision: '23401a6cdc81167fd4139c58a4979e2ab3ee02e1'
route: full
route_source: auto
risk: medium
review: quick
review_source: pinned
lenses_ran: [quick]
review_loop_iteration: 0
context:
  - _bmad-output/initiative-v1/ux-system-biblia-explicada-v1/DESIGN.md
  - _bmad-output/initiative-v1/ux-system-biblia-explicada-v1/EXPERIENCE.md
  - _bmad-output/initiative-v1/tickets/epic-leitor-biblia-pwa/arch-epic-leitor-biblia-pwa/arch-epic-leitor-biblia-pwa.md
  - _bmad-output/initiative-v1/tickets/epic-leitor-biblia-pwa/arch-epic-leitor-biblia-pwa/contract.yaml
  - AGENTS.md
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Traces:** E01-REQ-01, E01-REQ-07, INV-1, INV-3, INV-4, OKR-1, OKR-4

**Problem:** O leitor entregue nas histórias `1.1` e `1.2` ainda não gera `manifest.webmanifest`, ícones instaláveis nem Service Worker Workbox com runtime cache para retorno sub-500ms, não possui `vercel.json` para roteamento SPA na raiz `/` e ainda não conta com smoke E2E Playwright mobile (`390×844`).

**Approach:** Configurar `vite-plugin-pwa` (`registerType: 'autoUpdate'`, `navigateFallbackDenylist: [/^\/auth\/callback/]`) com as regras exatas de `workbox_runtime_cache` do `contract.yaml` (incluindo bypass estrito `NetworkOnly` para `openrouter.ai`/`?code=` e regra `pd-bible-pt-v1` preparada para `E03`), gerar ícones PWA (`192×192`, `512×512`, `maskable`), adicionar `vercel.json` com rewrites SPA e headers `no-cache` para `sw.js`/`manifest.webmanifest`, e cobrir a configuração e o fluxo mobile (`390×844`) com testes Vitest e smoke E2E Playwright.

## Boundaries & Constraints

**Always:**
- `INV-1` (Licenciamento aberto de textos): somente recursos abertos/próprios; sem incluir textos bíblicos com direitos reservados em precache.
- `INV-3` (Zero segredos no repositório): zero chaves, tokens ou credenciais em `vercel.json`, `vite.config.ts` ou testes.
- `INV-4` (Dados apenas no aparelho): cache local do Service Worker e medição `bible:load-chapter` permanecem exclusivamente no aparelho.
- Cumprir literalmente as regras de `workbox_runtime_cache` em `contract.yaml` (`openrouter-and-oauth-bypass`, `bible-catalogs`, `helloao-books`, `bible-chapters`, `pd-bible-pt`).
- `sw.js` e `manifest.webmanifest` servidos com `Cache-Control: no-cache` em `vercel.json` (`AD-7`, `AD-10`).

**Never:**
- Exibir banners bloqueantes de atualização do Service Worker (`autoUpdate` silencioso conforme `EXPERIENCE.md`).
- Fazer cache de requisições para `openrouter.ai`, `/auth/callback` ou query string `?code=` (`AD-5`, `AD-10`).
- Implementar controles `Aa` (`E02`), conteúdo real da Liturgia Diária/JSONs em `public/pd-bible/pt/` (`E03`) ou fluxo OpenRouter/Gemini (`E04`).

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| E01-REQ-01 | Build de produção PWA | `npm run build` | Emite `dist/manifest.webmanifest` (`display: "standalone"`, ícones `192×192`, `512×512` e `maskable`) e `dist/sw.js` | Build falha se manifest/SW inválidos |
| E01-REQ-01 | Roteamento SPA e cache headers na Vercel | Inspeção/teste unitário de `vercel.json` | Reescreve `/liturgia` e `/auth/callback` (e fallback SPA) para `/index.html`; `sw.js` e `manifest.webmanifest` possuem `Cache-Control: public, max-age=0, must-revalidate` ou `no-cache` | JSON inválido falha no teste |
| E01-REQ-07 | Bypass de OAuth e OpenRouter no Workbox | Inspeção de `dist/sw.js` e módulo compartilhado de config Workbox | `navigateFallbackDenylist` exclui `/auth/callback`; `openrouter.ai` e `[?&]code=` mapeados para `NetworkOnly` | Nenhuma rota OAuth/IA usa cache |
| E01-REQ-07 | Retorno de capítulo em cache local (`OKR-4`) | Smoke E2E Playwright (`390×844`) contra `vite preview` com respostas mockadas das APIs | Capítulo visitado é armazenado em `bible-chapters-v1` (`CacheFirst`) e reaberto imediatamente sem bloqueio de rede (≤ 500ms) | Sem erro de console ou SW |
| OKR-1 / OKR-4 | Fluxo mobile completo E2E | Viewport `390×844`: abrir `João 1`, trocar para ES e EN, reabrir capítulo | Zero overflow horizontal (`scrollWidth <= clientWidth`), alvos ≥ `44px`, troca de idioma ok e entrada `bible:load-chapter` em `performance.getEntriesByName` | Falha explícita no teste E2E |

</frozen-after-approval>

## Code Map

- `package.json` -- adicionar `vite-plugin-pwa`, `@playwright/test` em `devDependencies` e script `test:e2e`.
- `src/app/pwa-config.ts` -- definição central e tipada de `PWA_MANIFEST` e `WORKBOX_RUNTIME_CACHE_CONFIG` (reutilizada por `vite.config.ts` e validada diretamente por testes unitários).
- `vite.config.ts` -- integrar `VitePWA(...)` com `registerType: 'autoUpdate'`, `manifest: PWA_MANIFEST` e `workbox: WORKBOX_RUNTIME_CACHE_CONFIG`.
- `public/icons/icon-192.png`, `public/icons/icon-512.png`, `public/icons/icon-maskable-512.png`, `public/icons/icon.svg` -- ícones PWA limpos da identidade **Serena Moderna** (`#141619` fundo, `#60A5FA` acento) gerados deterministicamente.
- `index.html` -- referenciar `<link rel="icon" ...>` e `<link rel="apple-touch-icon" ...>` para os ícones gerados.
- `src/main.tsx` -- registrar o Service Worker (`registerSW({ immediate: true })` de `virtual:pwa-register`) sem banners bloqueantes.
- `vercel.json` -- rewrites SPA (`/liturgia`, `/auth/callback` → `/index.html`) e headers `no-cache` para `/sw.js` e `/manifest.webmanifest`.
- `playwright.config.ts`, `e2e/pwa-reader.spec.ts` -- smoke E2E mobile (`390×844`) subindo `vite preview` sobre `dist/`, interceptando APIs externas para determinismo, validando `João 1` → ES → EN, ausência de overflow horizontal, `bible:load-chapter`, manifest e `bible-chapters-v1` no cache do SW.
- `src/app/__tests__/pwa-config.test.ts` -- testes unitários validando `vercel.json`, `PWA_MANIFEST` e todas as regras de `WORKBOX_RUNTIME_CACHE_CONFIG` (e checando `dist/sw.js` / `dist/manifest.webmanifest` se presentes).

## Tasks & Acceptance

**Execution:**
- [x] `package.json`, `public/icons/icon.svg`, `public/icons/icon-192.png`, `public/icons/icon-512.png`, `public/icons/icon-maskable-512.png`, `index.html` -- instalar `vite-plugin-pwa` e `@playwright/test` e gerar ícones PWA (`192×192`, `512×512`, `maskable`) com paleta **Serena Moderna** -- atende `E01-REQ-01`.
- [x] `src/app/pwa-config.ts`, `vite.config.ts`, `src/main.tsx`, `vercel.json` -- configurar `VitePWA` (`autoUpdate`, manifest standalone e regras exatas de `workbox_runtime_cache` do `contract.yaml`), registrar SW sem banners e criar `vercel.json` com rewrites SPA e headers `no-cache` para `sw.js`/`manifest.webmanifest` -- atende `E01-REQ-01`, `E01-REQ-07`, `AD-7` e `AD-10`.
- [x] `src/app/__tests__/pwa-config.test.ts` -- testar regras Workbox, bypass `NetworkOnly` (`openrouter.ai`, `[?&]code=`, `/auth/callback`), manifest (`192×192`, `512×512`, `maskable`, `standalone`) e `vercel.json` -- comprova invariantes de cache e roteamento.
- [x] `playwright.config.ts`, `e2e/pwa-reader.spec.ts` -- implementar e rodar o smoke E2E Playwright em viewport mobile `390×844` validando abertura de `João 1`, zero overflow horizontal, alvos ≥ `44px`, troca PT/ES/EN, `bible:load-chapter`, manifest ativo e reabertura de capítulo a partir do cache `bible-chapters-v1` -- fecha `E01` com verificação ponta a ponta.

**Acceptance Criteria:**
- E01-REQ-01: WHEN `npm run build` runs, the output shall include `dist/manifest.webmanifest` (`display: "standalone"` with `192×192`, `512×512`, and `maskable` icons) and `dist/sw.js` generated by Workbox with `registerType: 'autoUpdate'`.
- E01-REQ-01: WHEN `vercel.json` is validated, it shall rewrite `/liturgia` and `/auth/callback` to `/index.html` and configure non-immutable `no-cache` headers for `/sw.js` and `/manifest.webmanifest`.
- E01-REQ-07: WHEN a chapter or catalog URL matches `workbox_runtime_cache`, the generated Service Worker shall apply `StaleWhileRevalidate` (`bible-catalogs-v1`), `CacheFirst` (`bible-books-v1`, `bible-chapters-v1`, `pd-bible-pt-v1`) and strictly `NetworkOnly` for `openrouter.ai` and `[?&]code=`, while excluding `/auth/callback` from `navigateFallbackDenylist`.
- E01-REQ-07 / OKR-1 / OKR-4: WHEN the mobile E2E smoke runs at `390×844`, the reader shall display `João 1` with zero horizontal overflow, touch targets ≥ `44px`, switch PT/ES/EN, record `bible:load-chapter`, and serve a revisited chapter from `bible-chapters-v1` cache.

## Implementation Notes

## Plan Change Log

## Review Triage Log

Pass 1 (`quick`): 0 high / 2 medium / 3 low / 0 false / 0 maybe-false.

| Finding | Verdict | Route | Evidence |
| --- | --- | --- | --- |
| `test-results/.last-run.json` untracked & missing from `.gitignore` | low | patch | Playwright runtime artifact; add `test-results/` and `playwright-report/` to `.gitignore` and remove `test-results/`. |
| `pwa-config.ts`: `pdBiblePt.urlPattern` unanchored | medium | patch | `/\/pd-bible\/pt\/.*\.json$/` matches subpaths and query strings; anchor to `/^(?:https?:\/\/[^/]+)?\/pd-bible\/pt\/[^?#]*\.json$/`. |
| `pwa-config.ts`: `globPatterns` duplicates manifest & PNG icons in `dist/sw.js` | low | patch | Remove `png,webmanifest` from `globPatterns` so `vite-plugin-pwa` emits each precache entry once. |
| `e2e/pwa-reader.spec.ts`: dead `durationMs` and no network-bypass assertion on revisit | medium | patch | Track `rv1909` mock hit count and assert it stays `1` on the cached revisit; remove unused `durationMs`. |
| `e2e/pwa-reader.spec.ts`: manifest check omits `512x512` `any` icon | low | patch | Add assertion for `sizes === '512x512' && purpose === 'any'`. |

## Design Notes

- **Compatibilidade `vite-plugin-pwa` x `vite@6`:** instalar `vite-plugin-pwa` em versão compatível com Vite 6 (`^1.x` ou `^0.21.x` conforme peerDeps no npm) sem quebrar o build atual.
- **Ícones PNG sem dependência pesada:** gerar `icon-192.png`, `icon-512.png` e `icon-maskable-512.png` localmente com um pequeno script Node usando `zlib` (CRC32 + PNG RGBA válido) ou Canvas/Playwright — sem adicionar libs de imagem em `package.json`.
- **Browser Playwright:** verificar se o Chromium já está instalado antes de rodar `npx playwright install chromium`; se o sandbox bloquear download/bind de porta, rodar o comando de instalação/E2E com `BypassSandbox: true`.

## Verification

**Commands:**
- `npm run typecheck` -- expected: exit code 0
- `npm run lint` -- expected: exit code 0
- `npm test` -- expected: exit code 0 (todas as suítes Vitest incluindo `pwa-config.test.ts`)
- `npm run build` -- expected: exit code 0 (gera `dist/manifest.webmanifest` e `dist/sw.js`)
- `npm run test:e2e` -- expected: exit code 0 (smoke Playwright mobile `390×844` verde)
