---
title: "Epic Technical Design — E01: Leitor da Bíblia multilíngue e base PWA"
template: arch-epic
version: 1.2.0
status: final
created: "2026-12-21"
updated: "2026-12-22"
sources:
  - _bmad-output/initiative-v1/tickets/epic-leitor-biblia-pwa/epic-leitor-biblia-pwa.md
  - _bmad-output/initiative-v1/arch-spine-biblia-explicada-v1/arch-spine-biblia-explicada-v1.md
  - _bmad-output/initiative-v1/ux-system-biblia-explicada-v1/DESIGN.md
  - _bmad-output/initiative-v1/ux-system-biblia-explicada-v1/EXPERIENCE.md
  - package.json
  - vite.config.ts
  - src/services/bibleApi.ts
  - src/data/books.ts
companions:
  - contract.yaml
---

# Epic Technical Design — E01: Leitor da Bíblia multilíngue e base PWA

## Table of Contents

- [Context and inherited spine](#context-and-inherited-spine) — épico `E01`, requisitos `E01-REQ-01`–`E01-REQ-11`, OKRs, invariantes e decisões herdadas do spine
- [Codebase grounding](#codebase-grounding) — estado do protótipo a substituir e validação ao vivo de `helloao.org` e `bible-api.com`
- [Story seam contracts](#story-seam-contracts) — contratos TypeScript de `src/domain/bible/` e `src/domain/shared/` + referência a `contract.yaml`
- [Data schema and migrations](#data-schema-and-migrations) — schema versionado de `last-reading` em `localStorage`, namespace e fallback em memória
- [Component and state flows](#component-and-state-flows) — fluxo de carga/cache/erro de capítulo e ciclo de vida do leitor e do Service Worker
- [Invariants and decisions](#invariants-and-decisions) — decisões locais `AD-8` a `AD-11` (catálogo, USFM 73 livros, Workbox, abertura e telemetria)
- [Stack](#stack) — dependências concretas instaladas por `E01` sobre a base do spine
- [Spine impact and deferred](#spine-impact-and-deferred) — impacto no Contract Index do `arch-spine` e detalhes adiados para `bmad-build`
- [Open questions](#open-questions) — status de perguntas abertas

## Context and inherited spine

- **Épico:** [E01: Leitor da Bíblia multilíngue e base PWA](../epic-leitor-biblia-pwa.md) — cobre `CAP-1` da [iniciativa v1](../../initiative-v1.md).
- **Espinha dorsal:** [Architecture Spine — Bíblia Explicada v1](../../arch-spine-biblia-explicada-v1/arch-spine-biblia-explicada-v1.md). `prd-epic` e `ux-epic` foram dispensados por decisão registrada nas notas do épico; as especificações visuais e comportamentais vêm diretamente de [DESIGN.md](../../ux-system-biblia-explicada-v1/DESIGN.md) e [EXPERIENCE.md](../../ux-system-biblia-explicada-v1/EXPERIENCE.md).
- **Requisitos motores (`E01-REQ-01` a `E01-REQ-11`):**
  - Instalação PWA (`E01-REQ-01`), navegação inferior `Bíblia` / `Liturgia` (`E01-REQ-02`), catálogo multilíngue `PT`/`ES`/`EN` de `Bible-API.com` e `helloao.org` (`E01-REQ-03`), troca de tradução preservando referência USFM (`E01-REQ-04`), seletor Livro (busca + `AT`/`NT`) → Capítulo → Versículo (`E01-REQ-05`), renderização confortável via `:root` + persistência da última leitura (`E01-REQ-06`), cache local de leituras visitadas (`E01-REQ-07`), skeleton não bloqueante (`E01-REQ-08`), recuperação de falha/indisponibilidade em `pt-BR` (`E01-REQ-09`), fallback em memória se storage lançar exceção (`E01-REQ-10`), medição local `performance.measure` (`E01-REQ-11`).
- **OKRs-alvo:**
  - **Conforto de leitura (`OKR-1`):** Aceitável: leitura sem zoom manual nem quebra de layout em 100% dos fluxos mobile (`390×844`). Bom: aplicação imediata dos tokens `:root` (consumidos por `E01` no tema Noturno padrão; controles em `E02`).
  - **Tempo de resposta (`OKR-4`):** Aceitável: capítulo ≤ 3s; Bom: ≤ 1,5s; Excelente: capítulo em cache ≤ 500ms.
- **Invariantes vinculantes:** Licenciamento aberto de textos (`INV-1`), Zero segredos no repositório (`INV-3`), Dados apenas no aparelho (`INV-4`).
- **Decisões herdadas do spine (somente leitura):**
  - App 100% client-side estático (`AD-1`), Contrato canônico USFM (`AD-2`), Tailwind CSS v4 + `:root` tokens (`AD-4`), Service Worker Workbox com runtime cache e bypass de OAuth/IA (`AD-5`), Persistência local namespaced `biblia_explicada:v1:` com fallback em memória (`AD-6`), Hospedagem estática na Vercel na raiz `/` (`AD-7`).

## Codebase grounding

### Estado atual do repositório (protótipo a substituir)
- [package.json](../../../../../../package.json): React `^19.1.0`, Vite `^6.3.5`, TypeScript `5.8.3`, Vitest `^3.1.4`, `jsdom ^26.1.0`. Ainda sem Tailwind CSS v4, `vite-plugin-pwa`, Testing Library, ESLint ou Playwright.
- [vite.config.ts](../../../../../../vite.config.ts): apenas `@vitejs/plugin-react` e config básica do Vitest (`jsdom`); sem plugin PWA nem Tailwind.
- [src/data/books.ts](../../../../../../src/data/books.ts): já define os 66 livros protocanônicos com códigos USFM de 3 letras (`GEN`–`REV`), nomes em `pt-BR`, testamento `AT`/`NT`, contagem de capítulos e helpers `resolveValidReference` / `getAdjacentChapter`, mas **não** inclui os 7 livros deuterocanônicos exigidos por `AD-2` (`TOB`, `JDT`, `WIS`, `SIR`, `BAR`, `1MA`, `2MA`).
- [src/services/bibleApi.ts](../../../../../../src/services/bibleApi.ts): mistura lógica de domínio, erros específicos (`BibleApiError`) e `fetch` HTTP no mesmo arquivo; lista fixa de 5 traduções PT para `Bible-API.com` e filtro apenas `por` para `helloao.org` (sem `spa`/`eng`, sem suporte a `Passage` com intervalo de versículos nem `performance.measure`). Todo `src/` do protótipo será substituído pela arquitetura em camadas definida no spine (`domain/`, `adapters/`, `features/`, `shared/ui/`, `app/`).

### Validação ao vivo das APIs externas (2026-12-21; revisada em 2026-12-22)

| Fonte | Endpoint validado | HTTP / CORS / Cache-Control | Achados concretos |
|---|---|---|---|
| **helloao.org** | `GET https://bible.helloao.org/api/available_translations.json` | `200` / `CORS: *` / `max-age=86400, public` | 1.530 traduções no total: **5 `por`** (`por_blj`, `por_blt` [27 livros], `por_bsl` [66 livros — revisão 2026-12-22 corrigiu a anotação anterior de 66+15 apócrifos], `por_onbv`, `por_tft` [27 livros]), **9 `spa`** (`spa_bes`, `spa_bll`, `spa_blm`, `spa_onbv`, `spa_pdt`, `spa_r09`, `spa_rvg`, `spa_v2p`, `spa_vbl`) e **55 `eng`** (`BSB`, `ENGWEBP`, `eng_asv`, `eng_bbe`, `eng_dra`, etc., incluindo porções parciais de 1–6 livros). **Atenção (`INV-1`):** o catálogo público inclui entradas com licença restritiva ou ausente (ex.: `eng_emtv`), exigindo filtragem estrita por allow-list de licenças independentemente da quantidade de livros. |
| **helloao.org** | `GET https://bible.helloao.org/api/por_blj/JHN/15.json` | `200` / `CORS: *` / `max-age=86400, public` | Payload JSON com `chapter.content[]` contendo itens `type: 'verse'` (`number`, `content: Array<string \| { text?, lineBreak?, noteId? }>`) e `type: 'line_break'`. Também retorna `nextChapterApiLink`, `previousChapterApiLink` e `numberOfVerses`. |
| **Bible-API.com** | `GET https://bible-api.com/data` | `200` / `CORS: *` / sem `Cache-Control` | Catálogo dinâmico oficial em JSON: **7 `por`** (`arc1911`, `bdl`, `blivre`, `blt` [NT], `bpm`, `onbv`, `tftp` [NT]), **4 `spa`** (`bes`, `pddpt`, `rv1909`, `vbl`) e **10 `eng`** (`asv`, `bsb`, `bbe`, `darby`, `dra`, `kjv`, `web`, `oeb-cw`, `webbe`, `oeb-us`). Entradas retornadas devem passar pela mesma allow-list de licenças (`INV-1`), sem promover licenças ausentes a abertas. |
| **Bible-API.com** | `GET https://bible-api.com/data/{id}/JHN/15` | `200` / `CORS: *` / sem `Cache-Control` | Testado com `blivre`, `web`, `kjv`, `rv1909`, `bbe`, `oeb-us` (todos `200`, 27 versículos, chaves `translation` e `verses`). `almeida` e `rvr` retornam `404` — os IDs válidos são `arc1911` e `rv1909`. |

## Story seam contracts

O contrato legível por máquina para consumo por `E01`–`E04` reside em [contract.yaml](contract.yaml) ao lado deste documento. Abaixo estão as interfaces TypeScript vinculantes de `src/domain/bible/` e `src/domain/shared/`.

### `src/domain/bible/` — Contratos de conteúdo bíblico

```ts
export type BibleLanguage = 'pt' | 'es' | 'en';
export type BibleSource = 'bible-api' | 'helloao' | 'local-pd';
export type Testament = 'AT' | 'NT';
export type BookCanon = 'proto' | 'deutero';

// União estrita dos 73 livros canônicos (66 protocanônicos + 7 deuterocanônicos:
// TOB, JDT, WIS, SIR, BAR, 1MA, 2MA) conforme AD-2.
export type UsfmBookId =
  | 'GEN' | 'EXO' | 'LEV' | 'NUM' | 'DEU' | 'JOS' | 'JDG' | 'RUT'
  | '1SA' | '2SA' | '1KI' | '2KI' | '1CH' | '2CH' | 'EZR' | 'NEH'
  | 'TOB' | 'JDT' | 'EST' | '1MA' | '2MA' | 'JOB' | 'PSA' | 'PRO'
  | 'ECC' | 'SNG' | 'WIS' | 'SIR' | 'ISA' | 'JER' | 'LAM' | 'BAR'
  | 'EZK' | 'DAN' | 'HOS' | 'JOL' | 'AMO' | 'OBA' | 'JON' | 'MIC'
  | 'NAM' | 'HAB' | 'ZEP' | 'HAG' | 'ZEC' | 'MAL'
  | 'MAT' | 'MRK' | 'LUK' | 'JHN' | 'ACT' | 'ROM' | '1CO' | '2CO'
  | 'GAL' | 'EPH' | 'PHP' | 'COL' | '1TH' | '2TH' | '1TI' | '2TI'
  | 'TIT' | 'PHM' | 'HEB' | 'JAS' | '1PE' | '2PE' | '1JN' | '2JN'
  | '3JN' | 'JUD' | 'REV';

export interface BibleBook {
  readonly id: UsfmBookId;
  readonly name: string;         // Nome em pt-BR para exibição na UI
  readonly testament: Testament;
  readonly canon: BookCanon;
  readonly chapters: number;
}

export type TranslationId = `${BibleSource}:${string}`;
export type TranslationScope = 'full' | 'nt-only' | 'with-deutero' | 'partial';

export type OpenLicenseKind = 'public-domain' | 'cc0' | 'cc-by' | 'cc-by-sa';

export interface LicenseEvaluation {
  readonly eligible: boolean;
  readonly kind?: OpenLicenseKind;
  readonly label?: string;
  readonly requiresAttribution: boolean;
  readonly reason?: 'missing' | 'restrictive' | 'unrecognized';
}

export interface Translation {
  readonly id: TranslationId;    // ex.: "bible-api:blivre", "helloao:por_blj"
  readonly source: BibleSource;
  readonly rawId: string;        // ex.: "blivre", "por_blj"
  readonly language: BibleLanguage;
  readonly name: string;
  readonly shortName: string;
  readonly scope: TranslationScope;
  readonly bookCount: number;
  readonly license: string;
  readonly licenseUrl?: string;
  readonly requiresAttribution: boolean;
  readonly attribution?: string; // Texto de crédito/atribuição quando exigido pela licença (ex.: CC BY / CC BY-SA)
}

export interface Verse {
  readonly number: number;
  readonly text: string;
}

export type PassageScope =
  | { readonly kind: 'chapter' }
  | { readonly kind: 'verses'; readonly numbers: readonly number[] };

export interface Passage {
  readonly translationId: TranslationId;
  readonly translationName: string;
  readonly language: BibleLanguage;
  readonly bookId: UsfmBookId;
  readonly bookName: string;
  readonly chapter: number;
  readonly verses: readonly Verse[];
  readonly scope: PassageScope;
  readonly referenceLabel: string; // ex.: "João 15" ou "João 15:4–5"
}

export interface BibleProvider {
  readonly source: BibleSource;
  listTranslations(signal?: AbortSignal): Promise<readonly Translation[]>;
  getBooks(rawTranslationId: string, signal?: AbortSignal): Promise<readonly BibleBook[]>;
  getChapter(
    rawTranslationId: string,
    bookId: UsfmBookId,
    chapter: number,
    signal?: AbortSignal,
  ): Promise<Passage>;
}
```

**Regras puras obrigatórias em `src/domain/bible/`:**
- `evaluateTranslationLicense(license?: string | null, licenseUrl?: string | null): LicenseEvaluation` — valida metadados de licença contra allow-list estrita (`Public Domain`/`PD`, `CC0`, `CC BY`, `CC BY-SA`, rejeitando `NC`/`ND`, copyright restritivo, valores desconhecidos ou ausentes). **Fail-closed (`INV-1`):** licença ausente, vazia ou restritiva retorna `{ eligible: false, requiresAttribution: false, reason }` e exclui a tradução do catálogo **independentemente da quantidade de livros**. Nunca sintetizar ou substituir licença ausente por rótulo aberto padrão.
- `deriveTranslationScope(books: readonly BibleBook[]): TranslationScope` — deriva o escopo exclusivamente a partir dos IDs USFM realmente presentes: `'with-deutero'` se contiver todos os 66 protocanônicos mais ao menos um deuterocanônico; `'full'` se contiver exatamente todos os 66 protocanônicos; `'nt-only'` se contiver exatamente os 27 livros do NT; `'partial'` em qualquer outro subconjunto (ex.: 28–65 livros ou porções incompletas). Proibido inferir `'full'` apenas por faixa numérica (`28..66`).
- `slicePassage(chapter: Passage, verseNumbers: readonly number[]): Passage` — ordena e deduplica `verseNumbers`, filtra `chapter.verses` preservando o texto literal (`INV-6`) e gera `referenceLabel` compacto (ex.: `João 15:4–5` ou `João 15:4, 7`). Lança `AppError('NOT_FOUND')` se nenhum versículo corresponder.
- `resolveValidReference(books: readonly BibleBook[], desiredBookId: UsfmBookId, desiredChapter: number)` — mantém `desiredBookId` e `desiredChapter` quando válidos na nova tradução (`E01-REQ-04`), ajusta o capítulo dentro do intervalo do livro se exceder ou faz fallback para o primeiro livro disponível retornando `adjusted: true` e `notice` em `pt-BR`. Lança `AppError('UNAVAILABLE')` se `books` estiver vazio.
- `parseTranslationId(id: TranslationId): { source: BibleSource; rawId: string }` — valida o formato `<source>:<rawId>`.
- **Nota de implementação para `getBooks` e política anti-fallback inexistente:**
  - O adaptador `helloao` consulta `GET /{rawId}/books.json` (cacheado em `CacheFirst`) e deriva `scope` dos livros reais retornados.
  - O adaptador `bible-api` deriva os livros localmente apenas para `rawId` conhecidos e verificados na tabela estática de traduções abertas (`nt-only` para `blt`/`tftp`, `full` para as completas verificadas); para `rawId` desconhecido, lança `AppError('NOT_FOUND')`.
  - **Proibição de fallback para cânon completo:** se o ID não estiver no seed verificado, o provider não existir, ou `getBooks` falhar/retornar lista vazia, o serviço **não** pode substituir o resultado pelo cânon completo de 66 livros; deve propagar `AppError('UNAVAILABLE' | 'NOT_FOUND', retryable)` para que a UI exiba recuperação em `pt-BR` (`E01-REQ-09`).
- **Exibição de licença e atribuição na UI:**
  - O seletor de traduções (`TranslationSheet`) deve exibir o rótulo da licença (`translation.license`), link clicável (`translation.licenseUrl`, quando disponível, com `target="_blank" rel="noopener noreferrer"`) e o texto de atribuição (`translation.attribution`) sempre que `requiresAttribution === true` (ex.: `CC BY`, `CC BY-SA`).
  - A tela de leitura deve exibir a licença/atribuição da tradução ativa no rodapé do capítulo (ou área de metadados da tradução) quando `requiresAttribution === true`, garantindo cumprimento contínuo de `INV-1`.

### `src/domain/shared/` — Contratos de plataforma compartilhada

```ts
export type AppErrorCode =
  | 'NETWORK'
  | 'NOT_FOUND'
  | 'RATE_LIMITED'
  | 'AUTH_EXPIRED'
  | 'PARSE_ERROR'
  | 'UNAVAILABLE';

export class AppError extends Error {
  readonly code: AppErrorCode;
  readonly retryable: boolean;
  readonly cause?: unknown;

  constructor(options: {
    code: AppErrorCode;
    message: string;      // Mensagem pronta em pt-BR, sem jargão técnico
    retryable: boolean;
    cause?: unknown;
  });
}

export interface StoragePort {
  get<T>(key: string): T | null;
  set<T>(key: string, value: T): void;
  remove(key: string): void;
  readonly isMemoryFallback: boolean;
}

// Retorna "YYYY-MM-DD" calculado no fuso horário local do aparelho (nunca UTC puro).
export function getLocalDateIso(date?: Date): string;
```

### Contrato de consumo de tokens `:root` (`AD-4`)
`E01` declara os valores padrão do tema **Noturno** em `src/shared/ui/tokens.css` no `:root` conforme [DESIGN.md](../../ux-system-biblia-explicada-v1/DESIGN.md):
- `--reading-bg: #141619`
- `--reading-fg: #ECEAE4`
- `--reading-font-size: 18px`
- `--surface-raised: #1D2026`, `--surface-subtle: #252931`, `--ink-secondary: #A1A7B3`, `--accent: #60A5FA`, `--accent-ink: #0F172A`, `--accent-soft: #1E3A5F`, `--verse-num: #60A5FA`, `--border-hairline: #2D323D`.
`E02` sobrescreve essas mesmas variáveis no `:root` em runtime sem alterar os componentes de `E01`.

## Data schema and migrations

`E01` não utiliza banco de dados nem backend (`AD-1`, `INV-4`). Todo estado persistente reside exclusivamente no `localStorage` do navegador via `StoragePort` (`AD-6`), sob o namespace `biblia_explicada:v1:`.

| Chave completa | Dono | Schema JSON | Comportamento em falha / migração |
|---|---|---|---|
| `biblia_explicada:v1:last-reading` | `E01` | `{ "version": 1, "translationId": "bible-api:blivre", "bookId": "JHN", "chapter": 1, "updatedAt": "2026-12-21T17:00:00-03:00" }` | Se JSON inválido, `version !== 1` ou `bookId`/`translationId` malformado, o leitor descarta o registro corrompido e abre o padrão (`bible-api:blivre`, `JHN 1`). |
| `biblia_explicada:v1:preferences` | `E02` (reservada) | Definida no `arch-epic` de `E02` | Não tocada por `E01`. |
| `biblia_explicada:v1:ai-session` | `E04` (reservada) | Definida no `arch-epic` de `E04` | Não tocada por `E01`. |

**Isolamento e fallback em memória (`E01-REQ-10`, `AD-6`):**
- O adaptador `createLocalStorageAdapter(prefix = 'biblia_explicada:v1:')` testa `localStorage` dentro de `try/catch` em cada operação (`get`, `set`, `remove`).
- Se o navegador lançar `SecurityError` ou `QuotaExceededError` (modo privado restrito ou cota cheia), o adaptador alterna silenciosamente para um `Map<string, string>` em memória (`isMemoryFallback = true`) sem propagar exceção à UI.

## Component and state flows

### Fluxo de carga de capítulo, cache Workbox e recuperação de erro

```mermaid
sequenceDiagram
    participant UI as BibleReaderPage
    participant Svc as BibleService (domain/app)
    participant SW as Service Worker (Workbox)
    participant API as Bible-API / helloao.org
    participant Store as StoragePort

    UI->>Svc: getChapter(translationId, bookId, chapter, signal)
    Note over UI: Exibe skeleton de texto (header/nav ativos)
    Svc->>Svc: performance.mark("bible:load-chapter:start")
    Svc->>SW: fetch(providerUrl)
    alt Capítulo em runtime cache (CacheFirst)
        SW-->>Svc: 200 JSON (≤ 500ms, OKR-4 Excelente)
    else Cache miss
        SW->>API: GET chapter JSON (CORS: *)
        alt 200 OK
            API-->>SW: 200 JSON
            SW->>SW: Salva em cache (max 150, TTL 30d)
            SW-->>Svc: 200 JSON
        else Rede offline / 404 / 429 / 5xx
            API-->>SW: Erro HTTP ou falha de rede
            SW-->>Svc: Erro
            Svc-->>UI: throw AppError(code, message pt-BR, retryable)
            Note over UI: Exibe aviso pt-BR + "Tentar novamente" + "Trocar tradução"
        end
    end
    Svc->>Svc: Normaliza para Passage + performance.measure("bible:load-chapter")
    Svc-->>UI: Passage
    UI->>Store: set("last-reading", { version: 1, translationId, bookId, chapter })
    Note over UI: Renderiza versículos com tokens :root
```

### Estados da tela do leitor (`E01-REQ-04`, `E01-REQ-08`, `E01-REQ-09`)

```mermaid
stateDiagram-v2
    [*] --> Loading: Abertura / troca de livro, capítulo ou tradução
    Loading --> Ready: Passage carregada (cancela request anterior via AbortController)
    Loading --> Error: AppError (NETWORK, NOT_FOUND, RATE_LIMITED, PARSE_ERROR)
    Ready --> Loading: Novo livro, capítulo ou tradução
    Error --> Loading: "Tentar novamente" ou "Trocar tradução"
```

**Regras de concorrência, navegação de versículos e limpeza:**
- Toda troca rápida de capítulo ou tradução cancela a requisição anterior via `AbortController`; respostas abortadas nunca sobrescrevem o estado mais recente.
- **Prevenção de salto para versículos inexistentes (`E01-REQ-05`, `E01-REQ-09`):**
  - O seletor de referência (`ReferenceSheet`) **não** pode usar grade fixa arbitrária (ex.: `1–50`) para capítulos cuja contagem real de versículos não é conhecida.
  - Para o capítulo atualmente carregado (ou já disponível no cache/estado), a grade de versículos deve listar **exatamente** os números existentes em `Passage.verses` (cobrindo tanto capítulos curtos `< 50` quanto longos `> 50`, como Salmo 119).
  - Ao escolher outro livro/capítulo ainda não carregado, o seletor deve carregar o capítulo antes de habilitar o salto de versículo (ou desabilitar a etapa de versículo até o carregamento concluir), evitando oferecer números inexistentes.
  - Se um salto para versículo específico for solicitado e o número não existir em `Passage.verses` após a carga, o leitor mantém o capítulo visível e exibe aviso não bloqueante em `pt-BR` informando que o versículo solicitado não está disponível nesta tradução/capítulo.
- Navegar para um versículo existente (`E01-REQ-05`) rola suavemente até `[data-verse-number="<n>"]` (ou instantaneamente quando `prefers-reduced-motion: reduce`) e aplica destaque visual temporário no versículo-alvo.
- Apenas um overlay (sheet de Referência ou sheet de Tradução) pode ficar aberto por vez (`EXPERIENCE.md`).

## Invariants and decisions

### AD-8 — Catálogo híbrido com verificação obrigatória de licença (`INV-1`), seed consistente e filtro ≥ 27 livros
- **Binds:** `E01`, `E03`
- **Prevents:** Exposição de textos com licença ausente ou restritiva (`INV-1`), tela inicial bloqueada em rede lenta, divergência entre seed e catálogo real (como `por_bsl` anunciado com 81 livros quando a API retorna 66), poluição do seletor `EN` com porções parciais de 1–6 livros e fallback silencioso para livros inexistentes.
- **Rule:**
  1. O `BibleCatalogService` exibe imediatamente um seed estático contendo **apenas** traduções com licença aberta verificada e `bookCount`/`scope` aderentes aos dados reais das APIs (ex.: `por_bsl` com `66` livros e `scope: 'full'`).
  2. Ao mesclar `bible-api.com/data` e `helloao.org/api/available_translations.json`, **toda** entrada candidata deve passar por `evaluateTranslationLicense` **independentemente da quantidade de livros** (aplicável antes/junto ao filtro de idioma `por`/`spa`/`eng` e `bookCount >= 27`). Licenças ausentes, desconhecidas ou restritivas são descartadas (`fail-closed`), nunca convertidas em licença aberta padrão.
  3. O `scope` é derivado dos livros reais (`deriveTranslationScope`), classificando subconjuntos incompletos como `'partial'` em vez de `'full'`, e falhas ou ausência de `getBooks` propagam `AppError` em vez de assumir cânon completo.
  4. Traduções exibidas na UI informam licença, link (`licenseUrl`) e atribuição (`attribution`) quando `requiresAttribution === true`.
- **Why:** Garante conformidade verificável com `INV-1`, mantém abertura inicial dentro de `OKR-4` (≤ 3s) e impede que o leitor ofereça livros ou versículos ausentes na tradução escolhida.

### AD-9 — Tabela canônica USFM de 73 livros e `Passage` imutável com recorte puro
- **Binds:** `E01`, `E03`, `E04`
- **Prevents:** Refatoração de tipos quando `E03` introduzir livros deuterocanônicos ou quando `E04` enviar trechos recortados à IA (`INV-6`).
- **Rule:** O módulo `src/domain/bible/` define a tabela canônica dos 73 livros USFM com flag `canon: 'proto' | 'deutero'` e expõe `slicePassage` para extrair versículos literais de uma `Passage`.
- **Why:** Fecha o contrato compartilhado de `AD-2` no épico dono (`E01`) sem exigir lógica de `E03` ou `E04` na UI de `E01`.

### AD-10 — Regras concretas de Runtime Cache Workbox e atualização `autoUpdate`
- **Binds:** `E01`, `E03`, `E04`
- **Prevents:** Falha na meta `OKR-4` Excelente (≤ 500ms) pela ausência de `Cache-Control` na `bible-api.com` e interceptação indevida de OAuth PKCE ou streaming OpenRouter (`AD-5`).
- **Rule:** O `vite-plugin-pwa` usa `registerType: 'autoUpdate'` e `navigateFallbackDenylist: [/^\/auth\/callback/]`. O Workbox aplica `NetworkOnly` em `openrouter.ai` e `?code=`, `StaleWhileRevalidate` nos catálogos e `CacheFirst` em livros e capítulos (tabela em Stack).
- **Why:** Capítulos bíblicos são imutáveis; `CacheFirst` garante resposta sub-500ms no retorno e `autoUpdate` evita banners que interrompem a leitura (`EXPERIENCE.md`).

### AD-11 — Abertura inicial padrão e telemetria local `performance.measure`
- **Binds:** `E01`
- **Prevents:** Tela vazia na primeira abertura sem `last-reading` e incapacidade de auditar `OKR-4` em homologação mobile.
- **Rule:** Sem `last-reading` válido no `StoragePort`, o leitor abre `bible-api:blivre` em `JHN` capítulo `1`; cada carga concluída de capítulo registra `performance.measure('bible:load-chapter')` localmente sem envio externo (`INV-4`).
- **Why:** Entrega leitura imediata em português brasileiro no primeiro acesso e cumpre `E01-REQ-11` mantendo privacidade total.

## Stack

Versões alinhadas ao [Architecture Spine](../../arch-spine-biblia-explicada-v1/arch-spine-biblia-explicada-v1.md#stack) que `E01` instala/atualiza em `package.json` ao substituir o protótipo:

| Name | Version | Papel em `E01` |
|---|---|---|
| **react** / **react-dom** | `^19.3.x` | UI SPA do leitor e shell de navegação |
| **typescript** | `^5.8.x` | Contratos estritos em `src/domain/` (`strict: true`) |
| **vite** / **@vitejs/plugin-react** | `^8.4.x` / `^6.3.x` | Build estático e dev server |
| **tailwindcss** / **@tailwindcss/vite** | `^4.3.x` | Layout mobile-first + tokens `:root` (`AD-4`) |
| **vite-plugin-pwa** | `^2.0.0` (Workbox `^7.4.x`) | Manifest PWA, precache e runtime cache (`AD-10`) |
| **vitest** / **jsdom** | `^5.1.x` / `^26.x` | Testes unitários de domínio, adapters e storage |
| **@testing-library/react** / **@testing-library/jest-dom** | `^16.3.x` / `^6.x` | Testes de componentes do leitor e seletores |
| **@playwright/test** | `^1.66.x` | Smoke E2E mobile (`390×844`) e verificação PWA |
| **eslint** / **typescript-eslint** / **eslint-plugin-react-hooks** | `^9.x` | Lint estático obrigatório no portão de PR |

**Configuração concreta de `vite-plugin-pwa` (Workbox):**

| Rota / Padrão (`urlPattern`) | Estratégia | `cacheName` | Limites / Expiração |
|---|---|---|---|
| `^https:\/\/openrouter\.ai\/.*` e `[?&]code=` | `NetworkOnly` | — | Bypass estrito (`AD-5`) |
| `^https:\/\/bible\.helloao\.org\/api\/available_translations\.json$` e `^https:\/\/bible-api\.com\/data$` | `StaleWhileRevalidate` | `bible-catalogs-v1` | `maxEntries: 10`, `maxAgeSeconds: 604800` (7d), `statuses: [0, 200]` |
| `^https:\/\/bible\.helloao\.org\/api\/[^/]+\/books\.json$` | `CacheFirst` | `bible-books-v1` | `maxEntries: 40`, `maxAgeSeconds: 2592000` (30d), `statuses: [0, 200]` |
| `^https:\/\/bible\.helloao\.org\/api\/[^/]+\/[A-Z0-9]{3}\/\d+\.json$` e `^https:\/\/bible-api\.com\/data\/[^/]+\/[A-Za-z0-9]{3}\/\d+$` | `CacheFirst` | `bible-chapters-v1` | `maxEntries: 150`, `maxAgeSeconds: 2592000` (30d), `statuses: [0, 200]` |
| `^\/pd-bible\/pt\/.*\.json$` (preparado para `E03`) | `CacheFirst` | `pd-bible-pt-v1` | `maxEntries: 20`, `maxAgeSeconds: 2592000` (30d) |

## Spine impact and deferred

### Impacto no `arch-spine`
- **Conflitos com `AD-1`–`AD-7`:** Nenhum. Todas as decisões `AD-8`–`AD-11` refinam o spine sem contradição.
- **Atualização aplicada no [Contract Index](../../arch-spine-biblia-explicada-v1/arch-spine-biblia-explicada-v1.md#contract-index):**
  - **Bible Content (`Translation`, `Passage`, `BibleProvider`, USFM):** status atualizado de `Planned` para `Defined`, apontando para `tickets/epic-leitor-biblia-pwa/arch-epic-leitor-biblia-pwa/contract.yaml` → `src/domain/bible/`.
  - **Shared Platform (`AppError`, `StoragePort`, data local):** status atualizado de `Planned` para `Defined`, apontando para `tickets/epic-leitor-biblia-pwa/arch-epic-leitor-biblia-pwa/contract.yaml` → `src/domain/shared/`.

### Detalhes adiados para `bmad-build` (nível de história)
- Estrutura interna dos componentes de UI (`BibleHeader`, `ReferenceSheet`, `TranslationSheet`, `ChapterView`, `BottomNav`), classes Tailwind exatas e animações de skeleton.
- Arquivos de ícones PWA (`192×192`, `512×512`, `maskable`) e configuração final de `vercel.json` / GitHub Actions CI.
- Detalhes de ordenação interna da busca fuzzy/sem acento de livros em `ReferenceSheet` e tabela de seed estático de traduções.

## Open questions

Nenhuma pergunta técnica bloqueante permanece aberta para o fatiamento e execução de `E01`.
