---
tracker_id: "1"
remote: "https://github.com/edupereira027-maker/biblia-explicada/issues/1"
type: epic
title: "E01: Leitor da Bíblia multilíngue e base PWA"
parent: initiative-v1
covers:
  - CAP-1
okrs:
  - OKR-1
  - OKR-4
invariants:
  - INV-1
  - INV-3
  - INV-4
sources:
  - _bmad-output/initiative-v1/initiative-v1.md
  - _bmad-output/initiative-v1/prd-biblia-explicada-v1/prd-biblia-explicada-v1.md
  - _bmad-output/initiative-v1/arch-spine-biblia-explicada-v1/arch-spine-biblia-explicada-v1.md
  - _bmad-output/initiative-v1/ux-system-biblia-explicada-v1/ux-system-biblia-explicada-v1.md
  - _bmad-output/initiative-v1/ux-system-biblia-explicada-v1/DESIGN.md
  - _bmad-output/initiative-v1/ux-system-biblia-explicada-v1/EXPERIENCE.md
companions:
  - _bmad-output/initiative-v1/prd-biblia-explicada-v1/prd-biblia-explicada-v1.md
  - _bmad-output/initiative-v1/arch-spine-biblia-explicada-v1/arch-spine-biblia-explicada-v1.md
  - _bmad-output/initiative-v1/ux-system-biblia-explicada-v1/ux-system-biblia-explicada-v1.md
  - _bmad-output/initiative-v1/ux-system-biblia-explicada-v1/DESIGN.md
  - _bmad-output/initiative-v1/ux-system-biblia-explicada-v1/EXPERIENCE.md
  - _bmad-output/initiative-v1/ux-system-biblia-explicada-v1/mockups/key-screens-serena-moderna.html
  - _bmad-output/initiative-v1/tickets/epic-leitor-biblia-pwa/arch-epic-leitor-biblia-pwa/arch-epic-leitor-biblia-pwa.md
  - _bmad-output/initiative-v1/tickets/epic-leitor-biblia-pwa/arch-epic-leitor-biblia-pwa/contract.yaml
after: []
status: in-progress
refined: true
risk: medium
---

# E01: Leitor da Bíblia multilíngue e base PWA

## Description

Entregar a base do web app instalável na tela inicial do celular (PWA), substituindo o código descartado do protótipo do zero com qualidade e testes, para escolher traduções abertas em português (`Bible-API.com` e `helloao.org`), espanhol e inglês, e ler qualquer livro e capítulo com conforto visual, fornecendo o layout base, o contrato canônico USFM e o carregador de passagens para `E02`–`E04` da [iniciativa v1](../../initiative-v1.md).

## Outcome

O usuário instala o app no celular, abre qualquer capítulo em português e alterna para espanhol e inglês mantendo a referência, carregando em ≤ 3s (≤ 500ms em cache) sem zoom manual nem quebra de layout (`OKR-1`, `OKR-4`).

## OKRs

| ID | Measure | Baseline | Passable | Good | Excellent | How Measured | Owning Stories |
| --- | --- | --- | --- | --- | --- | --- | --- |
| OKR-1 — Conforto de leitura | Legibilidade e fluidez no celular (fonte, cor de fundo, leitura de capítulo e arrastar entre leituras da liturgia) | Não existe (protótipo descartado) | Leitura sem zoom manual nem quebra de layout em 100% dos fluxos testados (capítulo e liturgia) | Ajuste de fonte e fundo aplica na hora em Bíblia e liturgia; arrastar entre leituras é fluido sem travar | Experiência percebida pelo autor como igual ou superior ao app Canção Nova para leitura diária | Checklist manual do autor no celular com 3 capítulos e 1 dia de liturgia na homologação da v1 | 1.1, 1.2, 1.3, 1.5 |
| OKR-4 — Tempo de resposta | Tempo para carregar uma leitura/liturgia e tempo para receber a explicação de IA | Não medido | Leitura/liturgia carrega em ≤ 3s; explicação de IA responde (ou inicia exibição) em ≤ 15s | Leitura/liturgia em ≤ 1,5s; explicação em ≤ 8s com aviso claro de carregamento | Troca de capítulo/leitura em ≤ 500ms (cache local); explicação com texto aparecendo em ≤ 3s | Medição manual/DevTools em rede 4G e Wi-Fi durante o teste de aprovação da v1 | 1.1, 1.2, 1.3, 1.5 |

## Invariants

- **INV-1 — Licenciamento aberto de textos:** The application shall display only Bible and liturgical texts from public-domain or openly licensed sources.
- **INV-3 — Zero segredos no repositório:** The repository shall contain zero API keys, user tokens, or private credentials.
- **INV-4 — Dados apenas no aparelho:** The application shall store Reading Preferences and the User AI Session exclusively on the user device.

## Requirements

- **E01-REQ-01 — Instalação PWA na tela inicial:** The web app shall provide a valid PWA manifest and service worker enabling installation on mobile home screens.
- **E01-REQ-02 — Navegação inferior e abertura padrão:** WHEN the user opens the app, the shell shall display the Bible screen and a two-tab bottom bar (`Bíblia`, `Liturgia`).
- **E01-REQ-03 — Catálogo multilíngue de fontes abertas:** WHEN the user opens the translation selector, the reader shall list open translations from `Bible-API.com` and `helloao.org` grouped by `PT`, `ES`, and `EN`.
- **E01-REQ-04 — Troca de tradução preservando referência:** WHEN the user selects another translation, the reader shall reload the active USFM book and chapter in that translation.
- **E01-REQ-05 — Seletor de livro, capítulo e versículo:** WHEN the user opens the reference selector, the reader shall support book text search, `AT`/`NT` filtering, chapter selection, and optional verse jumping.
- **E01-REQ-06 (OKR-1) — Renderização confortável e persistência da última leitura:** WHEN a chapter loads, the reader shall render numbered verses using `:root` reading tokens without horizontal overflow and save the last reference locally.
- **E01-REQ-07 — Cache local para leituras visitadas:** WHEN the user reopens a previously cached chapter, the service worker shall serve the chapter from runtime cache without blocking navigation.
- **E01-REQ-08 — Carregamento não bloqueante:** WHILE a chapter or catalog loads, the reader shall display a text skeleton while keeping the header and navigation interactive.
- **E01-REQ-09 — Falha de rede ou passagem indisponível:** IF a Bible provider fails or lacks the requested passage, THEN the reader shall display a Portuguese recovery message with retry or translation switch.
- **E01-REQ-10 — Storage local indisponível:** IF local browser storage throws an exception, THEN the storage adapter shall fall back to in-memory state without breaking reading.
- **E01-REQ-11 (OKR-4) — Medição local de latência de leitura:** WHEN a chapter load completes, the Bible adapter shall record a local `performance.measure` duration inspectable in DevTools.

## Story Coverage Matrix

| Story | Chunky Vertical Slice | Requirements Covered | Binding Invariants | OKRs Moved |
| --- | --- | --- | --- | --- |
| **1.1** | Ler a Bíblia na base limpa com fontes abertas e persistência local | E01-REQ-02, E01-REQ-06, E01-REQ-08, E01-REQ-09, E01-REQ-10, E01-REQ-11 | INV-1, INV-3, INV-4 | OKR-1, OKR-4 |
| **1.2** | Navegar por livro, capítulo, versículo e trocar traduções PT, ES e EN | E01-REQ-03, E01-REQ-04, E01-REQ-05, E01-REQ-09 | INV-1, INV-3 | OKR-1, OKR-4 |
| **1.3** | Instalar como PWA com cache local rápido e deploy estático na Vercel | E01-REQ-01, E01-REQ-07 | INV-1, INV-3, INV-4 | OKR-1, OKR-4 |
| **1.4** | Exibir somente traduções com licenças abertas verificadas | E01-REQ-03 | INV-1 | — |
| **1.5** | Navegar somente por livros e versículos disponíveis | E01-REQ-03, E01-REQ-05, E01-REQ-09 | INV-1 | OKR-1, OKR-4 |

## Done when

- O usuário instala a PWA na tela inicial do celular (via deploy estático na Vercel em `/`, `AD-7`) e lê 3 capítulos em PT, ES e EN sem zoom manual nem quebra de layout (`OKR-1`).
- A troca de tradução entre `Bible-API.com` e `helloao.org` (PT, ES e EN) mantém livro e capítulo canônico USFM e carrega em ≤ 3s em 4G/Wi-Fi, com capítulos já visitados em ≤ 500ms via cache e medição local em DevTools (`OKR-4`, `E01-REQ-11`).
- Apenas traduções abertas ou em domínio público são exibidas, a última leitura fica apenas no aparelho e nenhum segredo existe no repositório (`INV-1`, `INV-3`, `INV-4`).
- `npm run typecheck`, `npm run lint`, `npm test`, `npm run build` e smoke E2E Playwright em viewport mobile (`390×844`) passam limpos.

## Boundaries

- Non-goal: Controles de tamanho de fonte e cor de fundo (cobertos em `E02`; `E01` consome os tokens `:root` no tema Noturno padrão).
- Non-goal: Conteúdo da liturgia diária católica e acervo deuterocanônico em domínio público (cobertos em `E03`; `E01` entrega a aba `Liturgia` no shell de navegação).
- Non-goal: Explicação com IA ou seleção múltipla de versículos para IA (cobertos em `E04`).
- Non-goal: Leitura lado a lado em dois idiomas e favoritos locais (adiados para v1.1).
- Touch point: `Bible-API.com` — requisições REST de capítulos em traduções abertas; owner: `epic-leitor-biblia-pwa`.
- Touch point: Free Use Bible API (`bible.helloao.org`) — catálogo (`por`, `spa`, `eng`), livros e capítulos em JSON; owner: `epic-leitor-biblia-pwa`.

## References

- parent — _bmad-output/initiative-v1/initiative-v1.md, section Capabilities
- prd — _bmad-output/initiative-v1/prd-biblia-explicada-v1/prd-biblia-explicada-v1.md, section Epic map (E01)
- architecture — _bmad-output/initiative-v1/arch-spine-biblia-explicada-v1/arch-spine-biblia-explicada-v1.md, sections Invariants and decisions (AD-1, AD-2, AD-4, AD-5, AD-6, AD-7), Stack, Contract index
- architecture — _bmad-output/initiative-v1/tickets/epic-leitor-biblia-pwa/arch-epic-leitor-biblia-pwa/arch-epic-leitor-biblia-pwa.md, sections Story seam contracts, Data schema and migrations, Component and state flows, Invariants and decisions (AD-8..AD-11), Stack
- architecture — _bmad-output/initiative-v1/tickets/epic-leitor-biblia-pwa/arch-epic-leitor-biblia-pwa/contract.yaml
- design — _bmad-output/initiative-v1/ux-system-biblia-explicada-v1/DESIGN.md, sections Colors, Typography, Layout & Spacing, Components
- design — _bmad-output/initiative-v1/ux-system-biblia-explicada-v1/EXPERIENCE.md, sections Information Architecture, Component Patterns, State Patterns, Key Flows (Fluxo 1)
- design — _bmad-output/initiative-v1/ux-system-biblia-explicada-v1/mockups/key-screens-serena-moderna.html

## Notes

- Decision (2026-12-21): `prd-epic` dispensado — PRD v1, `arch-spine` e `ux-system` já fecham produto, fluxos e OKRs de `E01`.
- Decision (2026-12-21): `ux-epic` dispensado para `E01` — as telas, seletores e estados do leitor bíblico usam diretamente `DESIGN.md`, `EXPERIENCE.md` e `mockups/key-screens-serena-moderna.html` do `ux-system`.
- Decision (2026-12-21): `OQ-3` resolvida em `AD-7` (`arch-spine`): hospedagem estática da PWA na Vercel na raiz (`/`, `*.vercel.app` com HTTPS e `vercel.json`).
- Decision (2026-12-21): Executar `arch-epic` com Winston antes de fatiar `E01` em histórias para validar ao vivo `available_translations.json` (`helloao.org`) e `bible-api.com`, fechar os contratos compartilhados (`src/domain/bible/` e `src/domain/shared/`) e calibrar o runtime cache Workbox.
- Decision (2026-12-21): Fatiamento de `E01` aprovado em lane único sequencial (`1.1 → 1.2 → 1.3`) com `plan_checkpoint` em `1.1`: todas as 3 histórias constroem sobre a base nova em `src/` e `1.3` valida o fluxo completo mobile (leitura, troca de idioma e cache) via Playwright.
- Source conflict: A implementação concluída em 1.2 trata licenças ausentes/restritivas como abertas e oferece referências de versículos que podem não existir, contrariando `INV-1`, `E01-REQ-03` e `E01-REQ-05`; as histórias 1.4 e 1.5 tratam esses desvios.
- Decision (2026-12-22): Após a retrospectiva E01 e a atualização de AD-8/`contract.yaml`, replanejar em duas histórias sequenciais: 1.4 para elegibilidade de licença e atribuição; 1.5 para escopo e navegação reais, com validação manual final na PWA instalada. A história 1.5 depende das histórias 1.3 e 1.4 por exigir PWA implantável e catálogo já filtrado.
