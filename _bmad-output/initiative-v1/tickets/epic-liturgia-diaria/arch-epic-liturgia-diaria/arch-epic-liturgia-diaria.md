---
title: "Epic Technical Design — E03: Liturgia diária católica"
template: arch-epic
version: 1.1.0
status: final
created: "2026-12-23"
updated: "2026-12-23"
sources:
  - _bmad-output/initiative-v1/tickets/epic-liturgia-diaria/epic-liturgia-diaria.md
  - _bmad-output/initiative-v1/arch-spine-biblia-explicada-v1/arch-spine-biblia-explicada-v1.md
  - _bmad-output/initiative-v1/tickets/epic-leitor-biblia-pwa/arch-epic-leitor-biblia-pwa/arch-epic-leitor-biblia-pwa.md
  - _bmad-output/initiative-v1/ux-system-biblia-explicada-v1/EXPERIENCE.md
  - src/domain/bible/types.ts
  - src/domain/shared/local-date.ts
  - src/app/App.tsx
  - src/app/pwa-config.ts
  - src/features/bible/bible-reader-service.ts
companions:
  - contract.yaml
---

# Epic Technical Design — E03: Liturgia diária católica

## Table of Contents

- [Context and inherited spine](#context-and-inherited-spine) — épico `E03`, OKRs, invariantes e decisões herdadas do spine
- [Codebase grounding](#codebase-grounding) — módulos vivos de `E01`/`E02` e validação ao vivo de fontes litúrgicas e deuterocanônicas
- [Story seam contracts](#story-seam-contracts) — contratos TypeScript de `src/domain/liturgy/` e referência a `contract.yaml`
- [Data schema and migrations](#data-schema-and-migrations) — schema JSON estático de `public/pd-bible/pt/` e tabelas de citações do lecionário
- [Component and state flows](#component-and-state-flows) — fluxo de resolução do dia litúrgico, fallback `local-pd`, swipe `scroll-snap` e navegação de datas
- [Invariants and decisions](#invariants-and-decisions) — decisões locais `AD-12` a `AD-15`
- [Stack](#stack) — zero novas dependências de runtime na v1
- [Spine impact and deferred](#spine-impact-and-deferred) — atualização do Contract Index do `arch-spine` e detalhes adiados para `bmad-build`
- [Open questions](#open-questions) — encerramento de `OQ-1` e `OQ-2`

## Context and inherited spine

- **Épico:** [E03: Liturgia diária católica](../epic-liturgia-diaria.md) — cobre `CAP-3` da [iniciativa v1](../../initiative-v1.md).
- **Espinha dorsal:** [Architecture Spine — Bíblia Explicada v1](../../arch-spine-biblia-explicada-v1/arch-spine-biblia-explicada-v1.md) e contratos comportamentais de [EXPERIENCE.md](../../ux-system-biblia-explicada-v1/EXPERIENCE.md).
- **OKRs-alvo:**
  - **Conforto de leitura (`OKR-1`):** Aceitável: leitura da liturgia sem zoom manual nem quebra de layout em 100% dos fluxos mobile (`390×844`). Bom: fonte e cor de fundo de `E02` aplicam na hora; arrastar lateral entre leituras é fluido sem travar.
  - **Explicações da liturgia diária (`OKR-3`):** Aceitável: 100% das leituras do dia (`1ª Leitura`, `Salmo`, `2ª Leitura` quando houver, `Evangelho`) estruturadas com referência e texto exato prontas para `E04`. Excelente: cobertura completa em domingos/solenidades e livros deuterocanônicos.
  - **Tempo de resposta (`OKR-4`):** Aceitável: liturgia carrega em ≤ 3s; Bom: ≤ 1,5s; Excelente: troca de leitura/dia em cache ≤ 500ms.
- **Invariantes vinculantes:** Licenciamento aberto de textos (`INV-1`), Zero segredos no repositório (`INV-3`), Dados apenas no aparelho (`INV-4`).
- **Decisões herdadas do spine (somente leitura):**
  - App 100% client-side estático (`AD-1`), Contrato canônico USFM 73 livros (`AD-2`), Acervo deuterocanônico PT em JSON estático sob lazy-load (`AD-3`), Tailwind CSS v4 + `:root` tokens (`AD-4`), Service Worker Workbox com runtime cache e bypass de OAuth/IA (`AD-5`), Persistência local namespaced (`AD-6`), Hospedagem estática na Vercel (`AD-7`).

## Codebase grounding

### Módulos vivos inspecionados (`E01` + `E02`)
- [src/domain/bible/types.ts](../../../../../../src/domain/bible/types.ts): já define `BibleSource = 'bible-api' | 'helloao' | 'local-pd'`, `UsfmBookId` com todos os 73 livros (incluindo `TOB`, `JDT`, `WIS`, `SIR`, `BAR`, `1MA`, `2MA`), `PassageScope` (`chapter` | `verses`) e `BibleProvider`.
- [src/domain/shared/local-date.ts](../../../../../../src/domain/shared/local-date.ts): já exporta `getLocalDateIso(date)` retornando `YYYY-MM-DD` no fuso horário local do aparelho.
- [src/app/App.tsx](../../../../../../src/app/App.tsx): já roteia `/liturgia` para a aba `liturgy` (atualmente renderizando um placeholder estático) e envolve a aplicação em `PreferencesProvider`, aplicando `--reading-font-size`, `--reading-bg` e `--reading-fg` no `:root`.
- [src/app/pwa-config.ts](../../../../../../src/app/pwa-config.ts): já configura a regra Workbox `pd-bible-pt` (`CacheFirst`, `maxEntries: 20`, `maxAgeSeconds: 2592000`) para `/pd-bible/pt/*.json`.
- [src/features/bible/bible-reader-service.ts](../../../../../../src/features/bible/bible-reader-service.ts): já implementa medição local com `performance.mark`/`performance.measure` (`LOAD_CHAPTER_MEASURE`), padrão que `E03` espelha com `liturgy:load-day`.

### Validação ao vivo de fontes externas (2026-12-23)

| Candidata | Verificação executada | Achado concreto | Decisão para `E03` |
|---|---|---|---|
| **LiturgicalCalendarAPI** (`litcal.johnromanodorazio.com/api/v5/calendar/nation/BR/2026`) | `curl -i` ao vivo em 2026-12-23 | Retornou `HTTP 400`: `"Invalid value 'BR' for parameter 'national_calendar', valid values are: VA, CA, IT, NL, US"`. O endpoint geral `/api/v5/calendar/2026` retornou `HTTP 503`. | **Rejeitada como fonte primária.** Mantida apenas a porta `LiturgyProvider` extensível (`AD-12`) caso uma API aberta estável para o Brasil seja adicionada no futuro. |
| **revinsoftware/biblia-figueiredo** (edição Toma e Lê — Pe. António Pereira de Figueiredo) | `GET https://api.github.com/repos/revinsoftware/biblia-figueiredo` em 2026-12-23 | Licença verificada **`CC-BY-4.0`** (`Creative Commons Attribution 4.0 International`), 73 livros com ortografia atualizada para `pt-BR`, arquivos JSON separados por livro. Atribuição exigida: *"Bíblia Figueiredo, edição Toma e Lê (tomaele.com.br)"*. | **Adotada para `public/pd-bible/pt/` (`AD-13`)**, cumprindo integralmente `INV-1` (`cc-by` já previsto em `OpenLicenseKind`) e `AD-3`. |

## Story seam contracts

O contrato legível por máquina para consumo por `E03` e `E04` reside em [contract.yaml](contract.yaml) ao lado deste documento.

### `src/domain/liturgy/` — Contratos da Liturgia Diária

```ts
import type { Passage, TranslationId, UsfmBookId } from '../bible/types';

export type LiturgicalSeason =
  | 'advent'
  | 'christmas'
  | 'lent'
  | 'triduum'
  | 'easter'
  | 'ordinary';

export type LiturgicalColor = 'green' | 'white' | 'purple' | 'red' | 'rose';

export type LiturgicalReadingSlot =
  | 'first-reading'
  | 'psalm'
  | 'second-reading'
  | 'gospel';

export interface VerseRange {
  readonly chapter: number;
  readonly startVerse: number;
  readonly endVerse: number;
}

export interface LiturgicalReadingRef {
  readonly slot: LiturgicalReadingSlot;
  readonly label: string; // Ex.: "1ª Leitura", "Salmo", "2ª Leitura", "Evangelho"
  readonly bookId: UsfmBookId;
  readonly ranges: readonly VerseRange[]; // Suporta trechos descontínuos (ex.: Sl 22,1-3a.4.5.6)
  readonly referenceLabel: string; // Ex.: "Is 7,10-14"
  readonly psalmResponse?: string; // Refrão curto do salmo quando aplicável
}

export interface LiturgicalReading {
  readonly slot: LiturgicalReadingSlot;
  readonly label: string;
  readonly referenceLabel: string;
  readonly psalmResponse?: string;
  readonly passage: Passage; // Texto literal recortado pronto para exibição e E04 (INV-6)
  readonly usedFallbackPd: boolean;
  readonly attribution?: string; // Ex.: "Bíblia Figueiredo, edição Toma e Lê (tomaele.com.br)"
}

export interface LiturgicalDaySchedule {
  readonly date: string; // YYYY-MM-DD (fuso local do aparelho)
  readonly title: string; // Ex.: "4º Domingo do Advento"
  readonly season: LiturgicalSeason;
  readonly color: LiturgicalColor;
  readonly sundayCycle: 'A' | 'B' | 'C';
  readonly weekdayCycle: 'I' | 'II';
  readonly readings: readonly LiturgicalReadingRef[];
}

export interface LiturgicalDay {
  readonly date: string;
  readonly title: string;
  readonly season: LiturgicalSeason;
  readonly color: LiturgicalColor;
  readonly readings: readonly LiturgicalReading[]; // 3 em dias comuns, 4 em domingos/solenidades
}

export interface LiturgyProvider {
  getDaySchedule(dateIso: string, signal?: AbortSignal): Promise<LiturgicalDaySchedule>;
}
```

### Gancho de saída para `E04` (Explicar com IA)
- Cada `LiturgicalReading` entrega um objeto `Passage` canônico já recortado nos versículos exatos da leitura do dia (`scope: { kind: 'verses', numbers }`), acompanhado de `referenceLabel` e `slot`.
- A UI de `E03` expõe uma prop opcional `onExplainReading?: (reading: LiturgicalReading, day: LiturgicalDay) => void` em `LiturgyPage`, permitindo que `E04` conecte o botão **"Explicar esta leitura"** sem alterar a estrutura interna de `features/liturgy/`.

## Data schema and migrations

`E03` não adiciona chaves obrigatórias ao `localStorage` (`INV-4`); toda a persistência de dados do épico consiste em **assets JSON estáticos** servidos pela CDN da Vercel e cacheados pelo Service Worker (`AD-5`).

### 1. Acervo deuterocanônico PT (`public/pd-bible/pt/{BOOK_ID}.json`)
Arquivos estáticos gerados/curados a partir de `revinsoftware/biblia-figueiredo` (`CC-BY-4.0`) apenas para os 7 livros deuterocanônicos (`TOB.json`, `JDT.json`, `WIS.json`, `SIR.json`, `BAR.json`, `1MA.json`, `2MA.json`) e, se necessário, capítulos adicionais de `EST.json` e `DAN.json`:

```json
{
  "version": 1,
  "translationId": "local-pd:figueiredo",
  "translationName": "Bíblia Figueiredo (Toma e Lê)",
  "language": "pt",
  "license": "CC-BY-4.0",
  "attribution": "Bíblia Figueiredo, edição Toma e Lê (tomaele.com.br)",
  "bookId": "WIS",
  "bookName": "Sabedoria",
  "chapters": {
    "1": [
      { "number": 1, "text": "Amai a justiça, vós que julgais a terra..." }
    ]
  }
}
```

### 2. Tabelas de citações do Lecionário (`src/adapters/liturgy/lectionary/`)
- JSONs estáticos apenas com **referências estruturadas** (`bookId` USFM + `ranges`), sem nenhum texto bíblico ou litúrgico protegido (`INV-1`).
- Organizados por ciclos (`sundays-a.json`, `sundays-b.json`, `sundays-c.json`, `weekdays-1.json`, `weekdays-2.json`, `solemnities-br.json`), carregados via *dynamic import* (code-splitting por ciclo/ano) para não inflar o bundle inicial da aba Bíblia.

## Component and state flows

### Fluxo de carregamento do dia litúrgico e fallback `local-pd`

```mermaid
sequenceDiagram
    actor User as Usuário
    participant UI as LiturgyPage
    participant Svc as LiturgyService
    participant Cal as LocalOrdoLiturgyProvider
    participant Bible as BibleProvider (ativo PT)
    participant PD as LocalPdBibleProvider (/pd-bible/pt/)

    User->>UI: Abre /liturgia (hoje ou escolhe data)
    UI->>Svc: loadDay(dateIso, activeTranslationId)
    Svc->>Cal: getDaySchedule(dateIso)
    Cal-->>Svc: LiturgicalDaySchedule (3 ou 4 LiturgicalReadingRef)
    par Carrega leituras em paralelo
        Svc->>Bible: getChapter(rawId, bookId, chapter)
        alt Livro deuterocanônico ou ausente na tradução ativa
            Svc->>PD: getChapter("figueiredo", bookId, chapter)
            PD-->>Svc: Passage (CC-BY-4.0 + atribuição)
        else Disponível na tradução ativa
            Bible-->>Svc: Passage
        end
    end
    Svc->>Svc: Recorta versículos exatos (ranges) + performance.measure
    Svc-->>UI: LiturgicalDay pronto
    UI-->>User: Renderiza abas + carrossel scroll-snap
```

### Navegação lateral (`scroll-snap`) e navegação de datas
- **Abas + Carrossel sincronizados:** um contêiner horizontal com `scroll-snap-type: x mandatory` e filhos `scroll-snap-align: start; min-width: 100%`.
  - Arrastar lateralmente dispara `IntersectionObserver` (ou `scrollend` / `onScroll` debounced) que atualiza a aba ativa (`1ª Leitura`, `Salmo`, `2ª Leitura`, `Evangelho`).
  - Tocar em uma aba chama `scrollIntoView({ behavior: prefersReducedMotion ? 'auto' : 'smooth', inline: 'start', block: 'nearest' })`.
- **Navegação de datas:** controles discretos no topo da liturgia (`◀` dia anterior, data por extenso clicável com seletor nativo `<input type="date">` ou sheet leve, `▶` próximo dia) + botão **"Hoje"** visível sempre que `selectedDate !== getLocalDateIso()`.
- **Cancelamento:** trocar de data ou sair da aba `/liturgia` dispara `AbortController` para cancelar requisições em andamento.

## Invariants and decisions

### AD-12 — Motor híbrido de calendário/lecionário com Ordo local primário e porta extensível
- **Binds:** `E03`
- **Prevents:** Quebra da tela de Liturgia por indisponibilidade de APIs externas (como o `400` para `BR` e `503` observados na `LiturgicalCalendarAPI`), bloqueios de CORS e latência acima de `OKR-4` (≤ 3s).
- **Rule:** `LocalOrdoLiturgyProvider` calcula o calendário litúrgico católico do Brasil (Páscoa via algoritmo de Meeus/Jones/Butcher, tempos litúrgicos, ciclos A/B/C e I/II e solenidades nacionais do Brasil) e resolve referências USFM a partir de tabelas estáticas locais; `LiturgyService` aceita um `LiturgyProvider` opcional remoto como camada de sobreposição com fallback automático para o motor local.
- **Why:** Garante resposta sub-100ms offline-first para qualquer data e preserva a abertura para integrar uma API aberta futura sem alterar `domain/` ou `features/liturgy/`.

### AD-13 — Edição Figueiredo (Toma e Lê, CC BY 4.0) como acervo local deuterocanônico PT
- **Binds:** `E03` (e futura história de backlog da 3ª fonte no leitor)
- **Prevents:** Violação de `INV-1` (uso de textos protegidos da CNBB/Ave Maria) e lacunas em domingos/solenidades com livros deuterocanônicos (`OKR-3`).
- **Rule:** `LocalPdBibleProvider` implementa `BibleProvider` com `source: 'local-pd'` e carrega arquivos estáticos `public/pd-bible/pt/{BOOK_ID}.json` derivados de `revinsoftware/biblia-figueiredo` (`CC-BY-4.0`) sob lazy-load, exibindo a atribuição obrigatória *"Bíblia Figueiredo, edição Toma e Lê (tomaele.com.br)"* sempre que uma leitura utilizar esse fallback.
- **Why:** Única edição católica em português verificada com licença aberta explícita (`CC-BY-4.0`), 73 livros e ortografia atualizada para `pt-BR`.

### AD-14 — Carrossel lateral nativo com CSS `scroll-snap` sincronizado às abas
- **Binds:** `E03`
- **Prevents:** Peso desnecessário no bundle JS, conflito entre arrastar horizontal e rolagem vertical do texto e travamentos em celulares de entrada (`OKR-1`).
- **Rule:** A navegação lateral entre leituras do dia usa `scroll-snap-type: x mandatory` nativo do navegador sincronizado bidirecionalmente com a barra de abas em linha única, respeitando `prefers-reduced-motion: reduce`.
- **Why:** Entrega 60fps nativos em iOS/Android com zero dependências extras.

### AD-15 — Recorte determinístico de intervalos de versículos e telemetria local `liturgy:load-day`
- **Binds:** `E03`, `E04`
- **Prevents:** Envio de capítulos inteiros quando a liturgia pede apenas um trecho (`INV-6`) e falta de visibilidade do tempo de carga da liturgia (`OKR-4`).
- **Rule:** `LiturgyService` recorta exclusivamente os versículos definidos em `LiturgicalReadingRef.ranges` produzindo `Passage` com `scope: { kind: 'verses', numbers }`, e registra `performance.measure('liturgy:load-day', ...)` ao concluir o carregamento do dia.
- **Why:** Garante fidelidade exata entre o texto lido pelo usuário e o texto enviado para a IA em `E04`, além de medição direta de `OKR-4` no DevTools.

## Stack

`E03` não adiciona novas dependências de runtime ao `package.json`; utiliza exclusivamente a stack já pinada no [Architecture Spine](../../arch-spine-biblia-explicada-v1/arch-spine-biblia-explicada-v1.md#stack) (React 19, TypeScript 5.8, Tailwind CSS v4, Vite/Workbox, Vitest, Playwright).

## Spine impact and deferred

### Impacto no `arch-spine`
- **Contract index:** atualizar a linha **Daily Liturgy & PD Fallback** de `Planned` para `Defined`, apontando para `tickets/epic-liturgia-diaria/arch-epic-liturgia-diaria/contract.yaml` → `src/domain/liturgy/`.
- **Conflitos com `AD-1`–`AD-7`:** nenhum.

### Detalhes adiados para `bmad-build`
- Granularidade de histórias de `E03` (ex.: motor do Ordo + tabelas do lecionário, adaptador `local-pd` + JSONs deuterocanônicos, tela `/liturgia` com swipe + seletor de data).
- Script de importação/normalização dos JSONs de `revinsoftware/biblia-figueiredo` para `public/pd-bible/pt/`.
- Testes unitários de datas móveis (Páscoa, Quarta-feira de Cinzas, Corpus Christi, 1º Domingo do Advento) e E2E Playwright mobile (`390×844`) cobrindo dia comum e domingo com 2ª leitura.

## Open questions

- **OQ-1 (fechada):** Resolvida em `AD-13` — edição **Bíblia Figueiredo (Toma e Lê)** (`revinsoftware/biblia-figueiredo`, `CC-BY-4.0`) em `public/pd-bible/pt/{BOOK_ID}.json` como fallback para os 7 livros deuterocanônicos (e adições em `EST`/`DAN`).
- **OQ-2 (fechada):** Resolvida em `AD-12` — motor local determinístico do Ordo + tabelas de citações USFM do Lecionário como fonte primária, atrás da porta `LiturgyProvider` extensível para eventual API remota aberta.
