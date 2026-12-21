---
id: 3
type: story
title: "Instalar como PWA com cache local rápido e deploy estático na Vercel"
parent: epic-leitor-biblia-pwa
covers:
  - E01-REQ-01
  - E01-REQ-07
okrs:
  - OKR-1
  - OKR-4
invariants:
  - INV-1
  - INV-3
  - INV-4
context:
  - _bmad-output/initiative-v1/ux-system-biblia-explicada-v1/DESIGN.md
  - _bmad-output/initiative-v1/ux-system-biblia-explicada-v1/EXPERIENCE.md
  - _bmad-output/initiative-v1/tickets/epic-leitor-biblia-pwa/arch-epic-leitor-biblia-pwa/arch-epic-leitor-biblia-pwa.md
  - _bmad-output/initiative-v1/tickets/epic-leitor-biblia-pwa/arch-epic-leitor-biblia-pwa/contract.yaml
after: ["6"]
refined: true
hitl: false
risk: medium
tracker_id: "7"
remote: "https://github.com/edupereira027-maker/biblia-explicada/issues/7"
tracker_status: in-progress
---

# Instalar como PWA com cache local rápido e deploy estático na Vercel

## Description

Empacota o leitor completo das histórias 1 e 2 como PWA instalável (`vite-plugin-pwa` com Workbox `autoUpdate`, manifest, ícones e runtime cache de catálogos/livros/capítulos) com bypass estrito de OAuth/OpenRouter (`AD-5`/`AD-10`) e `vercel.json` para deploy estático na raiz `/` (`AD-7`). Fecha `E01` com smoke E2E Playwright em viewport mobile (`390×844`) validando leitura PT/ES/EN, ausência de overflow e retorno de capítulo em cache.

## Requirements

- **E01-REQ-01 — Manifest e ícones PWA instaláveis:** The production build shall emit a valid `manifest.webmanifest` with `192×192`, `512×512`, and `maskable` icons and standalone display mode.
- **E01-REQ-01 — Registro automático do Service Worker:** The app shell shall register the Workbox service worker using `registerType: 'autoUpdate'` without blocking banners.
- **E01-REQ-01 — Roteamento SPA estático na Vercel:** The repository shall include `vercel.json` rewriting `/liturgia` and `/auth/callback` to `/index.html` while keeping `sw.js` and `manifest.webmanifest` uncached.
- **E01-REQ-07 — Runtime cache de catálogos e capítulos:** WHEN the user reopens a previously cached chapter, the service worker shall serve it from `bible-chapters-v1` (`CacheFirst`) without network blocking.
- **E01-REQ-07 — Bypass de OAuth e OpenRouter:** IF a request targets `openrouter.ai`, `/auth/callback`, or a `?code=` query parameter, THEN the service worker shall bypass cache (`NetworkOnly`).

## Invariants & Boundaries

- Binding invariants: `INV-1` (Licenciamento aberto de textos), `INV-3` (Zero segredos no repositório), `INV-4` (Dados apenas no aparelho)
- Must not change: Regras exatas de `workbox_runtime_cache` em `contract.yaml` (incluindo `pd-bible-pt-v1` preparado para `E03`); zero segredos em `.env.example` ou `vercel.json`.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E01-REQ-01 | `npm run build` | `dist/manifest.webmanifest`, `dist/sw.js` e ícones PWA gerados com `display: "standalone"` | Inspeção de build / teste |
| E01-REQ-01 (Vercel) | Validação de `vercel.json` | Rewrites SPA para `/index.html` e headers `no-cache` para `sw.js` e `manifest.webmanifest` | Teste unitário / validação JSON |
| E01-REQ-07 (cache) | Capítulo carregado online e reaberto em seguida (ou offline) no preview de produção | Resposta servida do cache `bible-chapters-v1` com renderização imediata (≤ 500ms) | Smoke E2E Playwright (`390×844`) |
| E01-REQ-07 (bypass) | Verificação da configuração Workbox gerada | `navigateFallbackDenylist` exclui `/auth/callback`; `openrouter.ai` e `[?&]code=` mapeados para `NetworkOnly` | Teste unitário / inspeção `sw.js` |
| OKR-1 / OKR-4 (E2E) | Fluxo mobile `390×844`: abrir `João 1`, trocar para ES e EN, reabrir capítulo visitado | Zero overflow horizontal, alvos ≥ `44px`, troca de idioma funcionando e `bible:load-chapter` registrado | Smoke E2E Playwright |

Verify: Gerar o build de produção, abrir o preview no navegador em viewport mobile (`390×844`), confirmar manifest e Service Worker ativos, reabrir um capítulo visitado a partir do cache local e executar a suíte Playwright mobile passando limpa.

## References

- parent — _bmad-output/initiative-v1/tickets/epic-leitor-biblia-pwa/epic-leitor-biblia-pwa.md, section Requirements
- design — _bmad-output/initiative-v1/ux-system-biblia-explicada-v1/DESIGN.md, sections Layout & Spacing
- design — _bmad-output/initiative-v1/ux-system-biblia-explicada-v1/EXPERIENCE.md#state-patterns
- architecture — _bmad-output/initiative-v1/tickets/epic-leitor-biblia-pwa/arch-epic-leitor-biblia-pwa/arch-epic-leitor-biblia-pwa.md (AD-10)
- architecture — _bmad-output/initiative-v1/tickets/epic-leitor-biblia-pwa/arch-epic-leitor-biblia-pwa/contract.yaml
