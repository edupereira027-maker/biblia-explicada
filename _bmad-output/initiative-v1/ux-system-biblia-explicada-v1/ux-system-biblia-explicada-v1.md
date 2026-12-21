---
title: "Sistema de UX — Bíblia Explicada v1"
template: ux-system
version: 1.0.0
status: final
created: "2026-12-21"
updated: "2026-12-21"
sources:
  - _bmad-output/initiative-v1/initiative-v1.md
  - _bmad-output/initiative-v1/prd-biblia-explicada-v1/prd-biblia-explicada-v1.md
  - _bmad-output/initiative-v1/arch-spine-biblia-explicada-v1/arch-spine-biblia-explicada-v1.md
---

# Sistema de UX — Bíblia Explicada v1

## Table of Contents

- [Design brief and foundation](#design-brief-and-foundation) — contratos parceiros, escopo mobile-first e postura Tailwind v4
- [Visual identity and tokens](#visual-identity-and-tokens) — direção Serena Moderna, tema Noturno padrão e tokens em `DESIGN.md`
- [Information architecture](#information-architecture) — superfícies, navegação inferior de 2 abas, data de hoje na Liturgia e breakpoints
- [Component and state patterns](#component-and-state-patterns) — seleção de versículos, barra contextual, gaveta de IA e estados globais
- [Interaction and accessibility](#interaction-and-accessibility) — gestos, microcopy em `pt-BR`, anti-padrões banidos e piso prático de legibilidade
- [Key system flows](#key-system-flows) — fluxos ponta a ponta (`UJ-1`, `UJ-2`, `UJ-3`) com caminhos de falha
- [Artifacts and handoffs](#artifacts-and-handoffs) — explorações `.working/` e protótipo promovido em `mockups/`
- [Open questions](#open-questions) — itens em aberto adiados para os épicos (`ux-epic`)

## Design brief and foundation

- **Contratos parceiros:** [DESIGN.md](DESIGN.md) (tokens visuais, cores, tipografia e anatomia de componentes) e [EXPERIENCE.md](EXPERIENCE.md) (arquitetura de informação, navegação, padrões de estado, voz e fluxos entre épicos). Em caso de conflito entre qualquer protótipo visual/mockup e os contratos escritos, `DESIGN.md` e `EXPERIENCE.md` prevalecem.
- **Fontes herdadas:** [Iniciativa v1](../initiative-v1.md), [PRD v1](../prd-biblia-explicada-v1/prd-biblia-explicada-v1.md) (`OKR-1`–`OKR-4`, `INV-1`–`INV-6`, `UJ-1`–`UJ-3`) e [Architecture Spine](../arch-spine-biblia-explicada-v1/arch-spine-biblia-explicada-v1.md) (`AD-1`–`AD-7`).
- **Formato e escopo de plataforma:** Web app **PWA mobile-first** (viewport principal de celular `390×844`, instalável na tela inicial), com suporte responsivo limpo no navegador desktop (`>= 768px`).
- **Postura do sistema de design:** **Crescimento orgânico sobre Tailwind CSS v4** (sem biblioteca de componentes pesada como `shadcn/ui`), mantendo o bundle enxuto (`OKR-4`) e controlando tamanho de fonte e cor de fundo via CSS Custom Properties globais em `:root` (`AD-4`).
- **Acessibilidade:** Legibilidade humana prática e conforto visual para leitura diária (contraste alto nos 3 temas, alvos de toque ≥ `44px`, zero zoom manual exigido — `OKR-1`), sem adoção formal de auditoria WCAG/ARIA completa na v1.

## Visual identity and tokens

Direção escolhida: **Serena Moderna** (inspirada na clareza do app *Liturgia Diária* da Canção Nova, atualizada) com **Noturno como tema padrão** na primeira abertura. Todos os tokens vivem em [DESIGN.md](DESIGN.md):

- **Temas de fundo (`E02`):** **Noturno** (`#141619` / `#ECEAE4`, padrão), **Claro** (`#F8FAFC` / `#0F172A`) e **Sépia** (`#F4ECD8` / `#3B2F23`), aplicados globalmente via `--reading-bg` e `--reading-fg` (`AD-4`).
- **Acento único:** Azul litúrgico (`#60A5FA` no Noturno; `#1D4ED8` no Claro/Sépia) reservado para aba ativa, seleção de versículos, número de versículo e CTA principal.
- **Tipografia:** Stack sans-serif nativa do sistema (zero webfont externa para cumprir `OKR-4`), corpo de leitura padrão `18px` ajustável entre `14px` e `26px` (passos de `2px`, `line-height: 1.72`).
- **Formas e profundidade:** Cantos `10px` (controles), `16px` (barra flutuante e bottom sheet) e `9999px` (abas em pílula da Liturgia); separação tonal no Noturno e sombra leve apenas no Claro.

## Information architecture

Estrutura completa em [EXPERIENCE.md#information-architecture](EXPERIENCE.md#information-architecture):

- **Navegação principal:** Barra inferior fixa com **2 abas** (`Bíblia` em `/` e `Liturgia` em `/liturgia`), sem menu hambúrguer.
- **Cabeçalho:** Seletor de **Livro, Capítulo e Versículo** com campo de filtro de livro (na Bíblia) ou data atual em destaque com atalho **"Hoje"** (na Liturgia), seletor de **Bíblia / Tradução** agrupado por idioma (`PT`/`ES`/`EN`) e botão `Aa` (preferências de leitura + status da conta OpenRouter).
- **Sobreposições:** Máximo de **1 nível de modal/sheet** aberto por vez (nunca empilhar sheets).

## Component and state patterns

Regras comportamentais em [EXPERIENCE.md#component-patterns](EXPERIENCE.md#component-patterns) e [EXPERIENCE.md#state-patterns](EXPERIENCE.md#state-patterns); anatomia visual em [DESIGN.md#components](DESIGN.md#components):

- **Seleção e explicação:** Toque em 1 ou mais versículos destaca o bloco e sobe a barra **"Explicar N versículos"**; botão discreto **"Explicar capítulo"** cobre o capítulo inteiro; na Liturgia, botão **"Explicar esta leitura"** de 1 toque acompanha as abas/arrastar lateral.
- **Estados globais fechados:** Skeleton de leitura, cache rápido (`OKR-4`), streaming SSE com cancelamento via `AbortController` e timeout de 15s, fallback sem login/429 **"Copiar prompt e abrir no Gemini ↗"** (`INV-5`), fallback local deuterocanônico em PT (`AD-3`) e tolerância a `localStorage` bloqueado (`AD-6`).

## Interaction and accessibility

Detalhes completos em [EXPERIENCE.md#voice-and-tone](EXPERIENCE.md#voice-and-tone), [EXPERIENCE.md#interaction-primitives](EXPERIENCE.md#interaction-primitives) e [EXPERIENCE.md#accessibility-floor](EXPERIENCE.md#accessibility-floor):

- **Primitivas:** Toque simples para seleção/ação, arrastar lateral exclusivo para trocar leituras na Liturgia, gesto/toque para fechar o bottom sheet cancelando o streaming.
- **Tom de voz:** Português brasileiro acolhedor e claro, banindo jargões técnicos (`OAuth`, `PKCE`, `429`, `token`) e anti-padrões (streaks, gamificação, pop-ups invasivos).
- **Piso de legibilidade:** Contraste ≥ 7:1 no corpo de texto nos 3 temas, alvos de toque ≥ `44px`, escala `14px`–`26px` sem overflow e respeito a `prefers-reduced-motion`.

## Key system flows

Três jornadas ponta a ponta com protagonista nomeado e caminhos de falha estão especificadas em [EXPERIENCE.md#key-flows](EXPERIENCE.md#key-flows):

- **Fluxo 1 (`UJ-1` — `E01` + `E02`):** Leitura bíblica e ajuste instantâneo de fonte/tema persistido no aparelho.
- **Fluxo 2 (`UJ-2` — `E03` + `E02` + `E04`):** Acompanhamento da Liturgia Diária com data de hoje visível, arrastar lateral entre leituras e explicação em 1 toque.
- **Fluxo 3 (`UJ-3` — `E01` + `E04`):** Explicação de 1 versículo, bloco de versículos ou capítulo inteiro via OpenRouter (`:free`) ou fallback zero-login **"Abrir no Gemini"**.

## Artifacts and handoffs

- **Exploração descartável (`.working/`):** [directions-3.html](.working/directions-3.html) — comparador das 3 direções iniciais (Papel & Calma, Serena Moderna, Silêncio Monástico).
- **Protótipo interativo promovido (`mockups/`):** [key-screens-serena-moderna.html](mockups/key-screens-serena-moderna.html) — telas-chave em Serena Moderna (Noturno padrão, Claro e Sépia; Bíblia com seleção multi-versículo, Liturgia com data de hoje e abas em pílula, e Bottom Sheet de IA nos estados Conectado, Carregando e Fallback Gemini).

## Open questions

Nenhuma decisão visual ou comportamental bloqueante permanece aberta no nível do sistema. Detalhes específicos de tela e microcopy fina ficam atribuídos aos respectivos épicos (`ux-epic` ou `bmad-build`):

- **Catálogo exato de IDs das traduções (`PT`/`ES`/`EN`):** confirmar em `E01` após validação ao vivo das APIs (`Bible-API.com` e `helloao.org`), preenchendo o seletor de Bíblia já definido no sistema.
- **Calendário de navegação para datas passadas/futuras na Liturgia:** detalhar em `E03` após escolha da fonte de calendário (`OQ-2`).
