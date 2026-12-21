---
name: "Bíblia Explicada — Serena Moderna"
description: "Sistema visual mobile-first para leitura diária da Bíblia e da Liturgia Católica, com temas Claro, Sépia e Noturno e foco em conforto visual."
status: final
updated: "2026-12-21"
colors:
  surface-base: '#F8FAFC'
  surface-raised: '#FFFFFF'
  surface-subtle: '#EEF2F7'
  ink-primary: '#0F172A'
  ink-secondary: '#475569'
  ink-disabled: '#94A3B8'
  accent: '#1D4ED8'
  accent-ink: '#FFFFFF'
  accent-soft: '#DBEAFE'
  verse-num: '#2563EB'
  border-hairline: '#E2E8F0'
  status-warning: '#B45309'
  status-error: '#B91C1C'
  surface-base-sepia: '#F4ECD8'
  surface-raised-sepia: '#FAF4E6'
  surface-subtle-sepia: '#EAE0C8'
  ink-primary-sepia: '#3B2F23'
  ink-secondary-sepia: '#6E5D4B'
  border-hairline-sepia: '#DFD2B6'
  surface-base-dark: '#141619'
  surface-raised-dark: '#1D2026'
  surface-subtle-dark: '#252931'
  ink-primary-dark: '#ECEAE4'
  ink-secondary-dark: '#A1A7B3'
  ink-disabled-dark: '#64748B'
  accent-dark: '#60A5FA'
  accent-ink-dark: '#0F172A'
  accent-soft-dark: '#1E3A5F'
  verse-num-dark: '#60A5FA'
  border-hairline-dark: '#2D323D'
typography:
  ui-family:
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif'
  reading-family:
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif'
  chapter-title:
    fontFamily: '{typography.reading-family.fontFamily}'
    fontSize: '24px'
    fontWeight: '700'
    lineHeight: '1.25'
    letterSpacing: '-0.02em'
  reading-body:
    fontFamily: '{typography.reading-family.fontFamily}'
    fontSize: '18px'
    fontWeight: '400'
    lineHeight: '1.72'
  verse-number:
    fontFamily: '{typography.ui-family.fontFamily}'
    fontSize: '13px'
    fontWeight: '700'
    lineHeight: '1'
  ui-label:
    fontFamily: '{typography.ui-family.fontFamily}'
    fontSize: '14px'
    fontWeight: '600'
    lineHeight: '1.35'
  ui-meta:
    fontFamily: '{typography.ui-family.fontFamily}'
    fontSize: '12px'
    fontWeight: '600'
    lineHeight: '1.35'
rounded:
  sm: '10px'
  md: '16px'
  full: '9999px'
spacing:
  '1': '4px'
  '2': '8px'
  '3': '12px'
  '4': '16px'
  '5': '20px'
  '6': '24px'
  '8': '32px'
  reading-max-width: '640px'
  touch-min: '44px'
components:
  header-selector:
    background: '{colors.surface-raised}'
    border: '{colors.border-hairline}'
    color: '{colors.ink-primary}'
    radius: '{rounded.sm}'
    minHeight: '{spacing.touch-min}'
  liturgy-tab-active:
    background: '{colors.accent}'
    color: '{colors.accent-ink}'
    radius: '{rounded.full}'
    minHeight: '{spacing.touch-min}'
  floating-explain-bar:
    background: '{colors.accent}'
    color: '{colors.accent-ink}'
    radius: '{rounded.md}'
    minHeight: '48px'
  explanation-sheet:
    background: '{colors.surface-raised}'
    border: '{colors.border-hairline}'
    color: '{colors.ink-primary}'
    radius: '{rounded.md}'
  bottom-nav:
    background: '{colors.surface-raised}'
    border: '{colors.border-hairline}'
    activeColor: '{colors.accent}'
    inactiveColor: '{colors.ink-secondary}'
    height: '60px'
---

# DESIGN.md — Bíblia Explicada (Serena Moderna)

## Brand & Style

O **Bíblia Explicada** adota a direção **Serena Moderna** com **Noturno como tema padrão na primeira abertura**: um aplicativo de leitura diária limpo, arejado e contemporâneo, inspirado na praticidade do app *Liturgia Diária* da Canção Nova, atualizado com respiração editorial, hierarquia clara e zero poluição visual.

O texto sagrado ocupa o centro da tela. A interface funciona como uma moldura silenciosa — controles bem definidos, abas em pílula confortáveis para o polegar e um único azul litúrgico reservado para orientar a atenção e disparar a explicação com IA. Os modos **Noturno** (padrão), **Claro** e **Sépia** garantem conforto tanto na leitura noturna quanto na missa pela manhã.

## Colors

A paleta usa três camadas (valores brutos → tokens semânticos em `colors.*` → tokens de componente em `components.*`), sincronizadas em runtime com CSS Custom Properties no `:root` (`--reading-bg`, `--reading-fg`, `--reading-font-size`, conforme `AD-4`).

- **Superfícies — Noturno (padrão inicial, `{colors.surface-base-dark}` / `{colors.surface-raised-dark}`):** carvão profundo (`#141619`) com tinta off-white quente (`#ECEAE4`, contraste ~14,5:1) para leitura confortável sem ofuscar.
- **Superfícies — Claro (`{colors.surface-base}` / `{colors.surface-raised}`):** branco azulado suave (`#F8FAFC`) como fundo principal para evitar brilho excessivo, com branco puro (`#FFFFFF`) nos cartões, cabeçalho e gaveta de IA.
- **Superfícies — Sépia (`{colors.surface-base-sepia}` / `{colors.surface-raised-sepia}`):** papel creme suave (`#F4ECD8`) com tinta marrom escura (`#3B2F23`, contraste ~10,8:1) como alternativa de descanso ocular diurno.
- **Acento único (`{colors.accent}` / `{colors.accent-dark}`):** azul litúrgico (`#1D4ED8` no claro/sépia, contraste ≥ 6,5:1 sobre branco; `#60A5FA` no noturno com texto `#0F172A`, contraste ~8,4:1). Usado exclusivamente para aba ativa, seleção de versículos, número do versículo e CTA principal ("Explicar" / "Abrir no Gemini").
- **Divisórias (`{colors.border-hairline}` / `{colors.border-hairline-dark}`):** traço fino de 1px apenas para separar cabeçalho, rodapé e cartões sem pesar a leitura.

Evitar: múltiplos acentos concorrentes, gradientes chamativos atrás de texto bíblico, vermelho saturado em áreas de leitura ou fundos escuros puros (`#000000`) com texto branco puro (`#FFFFFF`) que geram halation.

## Typography

Tipografia nativa do sistema (`{typography.ui-family.fontFamily}`) tanto para UI quanto para o corpo de leitura — garante carregamento instantâneo sem download de webfonts externas (`OKR-4` ≤ 3s no 4G) e máxima nitidez em telas móveis.

- **Título de capítulo/leitura (`{typography.chapter-title}`):** `24px`, peso `700`, `line-height: 1.25`, `letter-spacing: -0.02em`.
- **Corpo de leitura (`{typography.reading-body}`):** padrão `18px`, ajustável pelo usuário via `--reading-font-size` entre `14px` e `26px` (passos de `2px`, 7 níveis) em `E02`, sempre mantendo `line-height: 1.72` para respiração entre linhas.
- **Número do versículo (`{typography.verse-number}`):** sobrescrito em `0.72em` do tamanho atual da fonte, negrito, cor `{colors.verse-num}` / `{colors.verse-num-dark}`, distinguível sem quebrar o ritmo de leitura.
- **Rótulos e metadados (`{typography.ui-label}`, `{typography.ui-meta}`):** `14px` para botões/seletores e `12px` para rótulos de tradução, tempo litúrgico e legendas.

## Layout & Spacing

Escala de base 4px (`{spacing.1}` a `{spacing.8}`).

- **Coluna de leitura:** largura máxima de `{spacing.reading-max-width}` (`640px`) centralizada no desktop, garantindo ~55–70 caracteres por linha. No celular (`390px`), margem lateral de `{spacing.5}` (`20px`) e espaçamento vertical de `10px` entre versículos.
- **Alvos de toque:** mínimo de `{spacing.touch-min}` (`44px × 44px`) em todos os controles clicáveis no celular (`OKR-1`).
- **Espaço inferior de respiro:** padding inferior de `110px` na área rolável para que a barra contextual flutuante ("Explicar") nunca cubra o último versículo do capítulo.
- **Breakpoints (Tailwind CSS v4):** mobile-first (`< 768px` coluna única + bottom nav + bottom sheet); desktop (`>= 768px` coluna centralizada `640px`, cabeçalho expandido e gaveta lateral ou modal centrado).

## Elevation & Depth

Hierarquia baseada principalmente em diferença tonal entre `{colors.surface-base}` e `{colors.surface-raised}` + borda de 1px (`{colors.border-hairline}`).

- **Superfícies comuns (cabeçalho, seletor, cartões):** sombra muito suave (`0 4px 14px rgba(15, 23, 42, 0.06)`) apenas no modo claro; no modo noturno, a separação é puramente tonal e por borda.
- **Camada flutuante (barra contextual "Explicar" e Bottom Sheet de IA):** sombra mais marcada (`0 8px 22px rgba(0, 0, 0, 0.20)`) e backdrop translúcido quando o sheet está aberto.

## Shapes

- `{rounded.sm}` (`10px`): botões de ação, seletores do cabeçalho, destaque de versículo selecionado e cartões secundários.
- `{rounded.md}` (`16px`): barra flutuante de explicação, cartões principais e cantos superiores do Bottom Sheet.
- `{rounded.full}` (`9999px`): abas em pílula da Liturgia Diária (`1ª Leitura`, `Salmo`, `2ª Leitura`, `Evangelho`) e badges de tradução/referência.

## Components

- **Seletor de Referência (`header-selector`):** botão no topo esquerdo (`João 15 ▾` na Bíblia; `21 Dez · Hoje ▾` na Liturgia) com altura mínima `44px`. Na Bíblia abre o sheet de **Livro (campo de busca `44px` + filtros `Todos`/`AT`/`NT`) → Capítulo (grade `44×44px`) → Versículo (grade `44×44px` + atalho "Capítulo inteiro")**.
- **Seletor de Bíblia / Tradução:** pílula no topo (`BLivre · PT ▾`, altura mínima `44px`) que abre o sheet de seleção de tradução agrupado por idioma (`PT`, `ES`, `EN`) com subtítulo discreto da fonte aberta.
- **Botão `Aa` (Preferências):** botão `44×44px` no topo direito para abrir tamanho da fonte, tema de fundo e status da conta IA.
- **Bloco de Versículo:** padding `6px 10px`, borda esquerda `3px solid transparent`. Quando selecionado, recebe fundo `{colors.accent-soft}` (ou `{colors.accent-soft-dark}` no noturno) e borda esquerda `{colors.accent}`.
- **Abas da Liturgia (`liturgy-tab-active`):** linha única de pílulas flexíveis sem scroll horizontal — todas as leituras do dia (`1ª Leitura`, `Salmo`, `2ª Leitura` quando houver, `Evangelho`) cabem simultaneamente na largura do celular (`min-height: 44px`), sincronizadas com o gesto de arrastar lateral do texto.
- **Barra Contextual Flutuante (`floating-explain-bar`):** aparece acima da barra inferior quando 1+ versículos estão selecionados na Bíblia (com contador e botão limpar) ou como ação principal de 1 toque na Liturgia ("Explicar esta leitura").
- **Gaveta de Explicação IA (`explanation-sheet`):** bottom sheet no celular (máx. 85% da altura) exibindo badge da referência exata (`INV-6`), blocos **"Em linguagem simples"** e **"Como aplicar hoje"**, estado de streaming progressivo e botão primário **"Copiar prompt e abrir no Gemini ↗"** no fallback (`INV-5`).
- **Barra de Navegação Inferior (`bottom-nav`):** altura fixa `60px`, 2 abas principais (`Bíblia` e `Liturgia`), ícone + rótulo visível.

## Do's and Don'ts

| Fazer | Evitar |
|---|---|
| Usar exclusivamente `--reading-font-size`, `--reading-bg` e `--reading-fg` em todas as telas de leitura (`AD-4`) | Hardcodar cores claras/escuras isoladas dentro de componentes de Bíblia ou Liturgia |
| Reservar `{colors.accent}` para aba ativa, seleção de versículo e CTA principal | Espalhar azul saturado em ícones decorativos ou bordas secundárias |
| Garantir alvos de toque ≥ `44px` e margem lateral confortável no celular | Botões pequenos de `28px` ou texto colado nas bordas da tela |
| Manter a mesma fonte e o mesmo tema de fundo entre Bíblia, Liturgia e corpo da Explicação IA | Mudar o tema ou ignorar o tamanho de fonte do usuário na tela de Liturgia ou IA |
| Exibir sempre o fallback "Abrir no Gemini" em destaque quando não houver sessão ou ocorrer erro 429 | Esconder o fallback atrás de menus ou mostrar códigos técnicos (`429`, `OAuth`, `PKCE`) ao usuário |
