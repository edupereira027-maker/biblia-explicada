# Walkthrough: E01 — Leitor da Bíblia multilíngue e base PWA

Target: `fb248c4..6093885` (commits `0dbcc68` → `6093885`, 50 arquivos de código/configuração, +6.621 linhas)
Current block: **Concluído (8/8 blocos aceitos)**

## Checklist

- [x] **Block 1 — Intent** _(done)_
- [x] **Block 2 — Broad strokes** _(done)_
- [x] **Block 3 — Domínio canônico USFM, licenciamento e contratos** _(done)_
- [x] **Block 4 — Adaptadores externos e persistência local** _(done)_
- [x] **Block 5 — Serviços de leitura e catálogo** _(done)_
- [x] **Block 6 — Shell, leitor bíblico e seletores de referência/tradução** _(done)_
- [x] **Block 7 — PWA, cache Workbox, deploy Vercel e E2E** _(done)_
- [x] **Block 8 — Periphery** _(done)_

---

## Block 1 — Intent

_(Status: done — not changed during review)_

> Entregar a base do web app instalável na tela inicial do celular (PWA), substituindo o código descartado do protótipo do zero com qualidade e testes, para escolher traduções abertas em português (`Bible-API.com` e `helloao.org`), espanhol e inglês, e ler qualquer livro e capítulo com conforto visual, fornecendo o layout base, o contrato canônico USFM e o carregador de passagens para `E02`–`E04` da iniciativa v1.
>
> — Fonte: `Description` em [epic-leitor-biblia-pwa.md](../tickets/epic-leitor-biblia-pwa/epic-leitor-biblia-pwa.md) (commits `0dbcc68`–`6093885`, incluindo os corretivos 1.4 em `839c992` e 1.5 em `6093885`).

---

## Block 2 — Broad strokes

_(Status: done — not changed during review)_

A entrega reconstrói a aplicação React/TypeScript/Vite como um leitor bíblico PWA em camadas (`domain` → `adapters` → `features` → `shared/ui`), com filtro estrito de licenças abertas e navegação guiada apenas pelo que existe em cada tradução.

1. [src/main.tsx](../../../src/main.tsx) — registra o service worker PWA e monta o React root com os tokens CSS base.
2. [src/app/App.tsx](../../../src/app/App.tsx) — compõe provedores (`bible-api`, `helloao`), storage local, serviços e o shell com abas `Bíblia` / `Liturgia`.
3. [src/features/bible/BibleReaderPage.tsx](../../../src/features/bible/BibleReaderPage.tsx) — orquestra o estado do leitor, carregamento de capítulo, skeletons, erros e sheets de referência/tradução.
4. [src/domain/bible/types.ts](../../../src/domain/bible/types.ts) — define o contrato canônico USFM (73 livros), traduções, licenças, passagens e a interface `BibleProvider`.
5. [src/app/pwa-config.ts](../../../src/app/pwa-config.ts) — centraliza o manifesto PWA e as regras de runtime cache do Workbox.

---

## Block 3 — Domínio canônico USFM, licenciamento e contratos

_(Status: done — not changed during review)_

A camada de domínio define os 73 livros canônicos (protocanônicos e deuterocanônicos), a classificação estrita de licenças abertas (`public-domain`, `cc0`, `cc-by`, `cc-by-sa`) e os erros/contratos de armazenamento compartilhados entre provedores e features. O objetivo é impedir que traduções sem licença verificada ou restritivas passem para a UI (`INV-1`) e padronizar falhas recuperáveis.

- Tipos e contrato `BibleProvider`: [src/domain/bible/types.ts](../../../src/domain/bible/types.ts)
- Lista canônica dos 73 livros: [src/domain/bible/books.ts](../../../src/domain/bible/books.ts)
- Avaliação de licenças (`evaluateTranslationLicense`), sanitização de URL e derivação de escopo (`deriveTranslationScope`): [src/domain/bible/helpers.ts](../../../src/domain/bible/helpers.ts)
- Exportações públicas do domínio bíblico: [src/domain/bible/index.ts](../../../src/domain/bible/index.ts)
- Contratos compartilhados (`AppError`, `StoragePort`, `localDate`): [src/domain/shared/app-error.ts](../../../src/domain/shared/app-error.ts), [src/domain/shared/storage-port.ts](../../../src/domain/shared/storage-port.ts), [src/domain/shared/local-date.ts](../../../src/domain/shared/local-date.ts), [src/domain/shared/index.ts](../../../src/domain/shared/index.ts)
- Testes unitários: [src/domain/bible/__tests__/bible-domain.test.ts](../../../src/domain/bible/__tests__/bible-domain.test.ts), [src/domain/shared/__tests__/shared.test.ts](../../../src/domain/shared/__tests__/shared.test.ts)

---

## Block 4 — Adaptadores externos e persistência local

_(Status: done — not changed during review)_

Cada fonte bíblica implementa `BibleProvider` traduzindo seus formatos JSON para `Passage`, `Translation` e `BibleBook`, enquanto o adaptador de armazenamento isola `localStorage` com fallback automático em memória quando o browser lança exceção (`E01-REQ-10`).

- Provedor `helloao.org`: [src/adapters/helloao/helloao-provider.ts](../../../src/adapters/helloao/helloao-provider.ts) e [testes](../../../src/adapters/helloao/__tests__/helloao-provider.test.ts)
- Provedor `bible-api.com`: [src/adapters/bible-api/bible-api-provider.ts](../../../src/adapters/bible-api/bible-api-provider.ts) e [testes](../../../src/adapters/bible-api/__tests__/bible-api-provider.test.ts)
- Persistência local com fallback em memória: [src/adapters/local-storage/local-storage-adapter.ts](../../../src/adapters/local-storage/local-storage-adapter.ts) e [testes](../../../src/adapters/local-storage/__tests__/local-storage-adapter.test.ts)

---

## Block 5 — Serviços de leitura e catálogo

_(Status: done — not changed during review)_

Os serviços desacoplam os componentes React dos adaptadores: o leitor carrega o alvo inicial persistido, dispara `performance.measure` para latência (`E01-REQ-11`) e trata fallback; o catálogo consolida traduções elegíveis agrupadas em `PT`, `ES` e `EN`, com livros reais disponíveis por tradução (corretivo 1.5).

- Serviço de leitura de capítulos e persistência da última leitura: [src/features/bible/bible-reader-service.ts](../../../src/features/bible/bible-reader-service.ts) e [testes](../../../src/features/bible/__tests__/bible-reader-service.test.ts)
- Serviço de catálogo, filtro de licença e livros disponíveis: [src/features/bible/bible-catalog-service.ts](../../../src/features/bible/bible-catalog-service.ts) e [testes](../../../src/features/bible/__tests__/bible-catalog-service.test.ts)

---

## Block 6 — Shell, leitor bíblico e seletores de referência/tradução

_(Status: done — not changed during review)_

A interface segue o sistema visual Serena Moderna em `:root` tokens (tema Noturno padrão), com navegação inferior de duas abas (`Bíblia`, `Liturgia`), carregamento não bloqueante via skeleton, mensagens de recuperação em português e sheets modais para troca de tradução e seleção de livro/capítulo/versículo.

- Shell e barra inferior: [src/shared/ui/AppShell.tsx](../../../src/shared/ui/AppShell.tsx), [src/shared/ui/BottomNav.tsx](../../../src/shared/ui/BottomNav.tsx), [src/shared/ui/tokens.css](../../../src/shared/ui/tokens.css)
- Página e renderização de capítulos: [src/features/bible/BibleReaderPage.tsx](../../../src/features/bible/BibleReaderPage.tsx), [src/features/bible/ChapterView.tsx](../../../src/features/bible/ChapterView.tsx), [src/features/bible/ChapterSkeleton.tsx](../../../src/features/bible/ChapterSkeleton.tsx), [src/features/bible/ChapterErrorState.tsx](../../../src/features/bible/ChapterErrorState.tsx)
- Seletores: [src/features/bible/ReferenceSheet.tsx](../../../src/features/bible/ReferenceSheet.tsx), [src/features/bible/TranslationSheet.tsx](../../../src/features/bible/TranslationSheet.tsx)
- Testes de UI e navegação: [src/features/bible/__tests__/BibleReaderPage.test.tsx](../../../src/features/bible/__tests__/BibleReaderPage.test.tsx), [src/features/bible/__tests__/BibleNavigation.test.tsx](../../../src/features/bible/__tests__/BibleNavigation.test.tsx)

---

## Block 7 — PWA, cache Workbox, deploy Vercel e E2E

_(Status: done — not changed during review)_

A aplicação é empacotada via `vite-plugin-pwa` com manifesto standalone, runtime cache calibrado (`StaleWhileRevalidate` para catálogos, `CacheFirst` para livros/capítulos/PD local e `NetworkOnly` para futuros endpoints OpenRouter/OAuth), rewrites/headers para SPA na Vercel e um smoke test E2E em viewport mobile (`390×844`).

- Configuração PWA e Workbox: [src/app/pwa-config.ts](../../../src/app/pwa-config.ts) e [testes](../../../src/app/__tests__/pwa-config.test.ts)
- Registro no build Vite: [vite.config.ts](../../../vite.config.ts)
- Deploy estático e cache headers: [vercel.json](../../../vercel.json)
- Smoke E2E Playwright: [e2e/pwa-reader.spec.ts](../../../e2e/pwa-reader.spec.ts), [playwright.config.ts](../../../playwright.config.ts)

---

## Block 8 — Periphery

_(Status: done — not changed during review)_

- [package.json](../../../package.json) — dependências e scripts de `dev`, `build`, `typecheck`, `lint`, `test` e E2E.
- [tsconfig.json](../../../tsconfig.json) — configuração TypeScript estrita.
- [eslint.config.js](../../../eslint.config.js) — regras de lint do projeto.
- [index.html](../../../index.html) — entry HTML com meta tags mobile e PWA.
- [src/test/setup.ts](../../../src/test/setup.ts) — setup do ambiente Vitest/jsdom.
- [.env.example](../../../.env.example) e [.gitignore](../../../.gitignore) — higiene de variáveis de ambiente e arquivos gerados.
- `public/icons/` — ícones SVG e PNG (192, 512 e maskable) da PWA.








