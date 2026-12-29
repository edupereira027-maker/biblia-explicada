---
title: "Solution Design — Integração API.Bible (NTLH) e Acervo Deuterocanônico Pe. Matos Soares"
template: solution-design
version: 1.0.0
status: final
created: "2026-12-29"
updated: "2026-12-29"
sources:
  - AGENTS.md
  - _bmad-output/initiative-v1/arch-spine-biblia-explicada-v1/arch-spine-biblia-explicada-v1.md
  - vercel.json
  - package.json
  - src/domain/bible/types.ts
  - src/domain/bible/helpers.ts
  - src/features/bible/bible-catalog-service.ts
  - src/features/bible/bible-reader-service.ts
  - src/features/liturgy/liturgy-service.ts
  - src/features/liturgy/LiturgyPage.tsx
  - src/adapters/pd-local/local-pd-bible-provider.ts
  - src/adapters/liturgy/local-ordo-liturgy-provider.ts
  - src/app/App.tsx
  - src/shared/ui/AppShell.tsx
  - src/app/pwa-config.ts
  - scripts/fetch-pd-deutero.mjs
---

# Solution Design — Integração API.Bible (NTLH) e Acervo Deuterocanônico Pe. Matos Soares

## Table of Contents

- [Executive summary](#executive-summary) — síntese da proposta, trade-offs e aprovação
- [Problem and constraints](#problem-and-constraints) — motivação, não-objetivos, OKRs e invariantes herdados
- [Options considered](#options-considered) — comparação entre status quo, scraping, API.Bible no cliente e proxy fino na Vercel
- [Proposed solution](#proposed-solution) — arquitetura com proxy fino na Vercel + middleware Vite, `ApiBibleProvider`, promoção automática para NTLH e Pe. Matos Soares (1956)
- [Integration and data flows](#integration-and-data-flows) — fluxos de catálogo, leitura, promoção única de padrão, fallback deuterocanônico e falhas
- [Operational and security posture](#operational-and-security-posture) — proteção da `API_BIBLE_KEY`, validação de rotas, cache PWA, atribuição SBB e privacidade
- [Rollout and risks](#rollout-and-risks) — implantação em fases, rollback instantâneo, riscos e aprovação
- [Cost and effort](#cost-and-effort) — esforço estimado, custo R$ 0 em uso pessoal/familiar e limites

## Executive summary

O leitor bíblico e a Liturgia Diária do `biblia-explicada` usam hoje a **Bíblia Livre** (`bible-api:blivre`) nos 66 livros protocanônicos e a **Bíblia Figueiredo** (séc. XVIII) nos 7 livros deuterocanônicos locais, resultando em uma leitura formal ou arcaica para o uso diário pessoal e familiar.

Este desenho adota a **API.Bible** (`rest.api.bible`, conta gratuita não comercial do autor) por meio de um **proxy serverless fino e stateless na Vercel (`/api/bible/*`)**, com espelho local em middleware do `vite.config.ts` para `npm run dev`, mantendo `API_BIBLE_KEY` fora do repositório e do navegador. A **NTLH** (`acef2bc597c450a1-01`, 66 livros) passa a abrir como tradução padrão na Bíblia e na Liturgia Diária — com promoção automática única em aparelhos que tinham o padrão anterior (`bible-api:blivre`) salvo — mantendo todas as demais traduções da API.Bible (`BLT`, `TB`, `TfTP`) e das fontes abertas (`bible-api`, `helloao`) disponíveis no seletor, agora **acessível tanto na Bíblia quanto na Liturgia Diária** (compartilhando o mesmo seletor e a mesma tradução ativa no cabeçalho). Para os 7 livros deuterocanônicos ausentes na NTLH, o acervo estático local troca de **Figueiredo (séc. XVIII)** para **Pe. Matos Soares (1956, Novo Acordo Ortográfico)** em domínio público/`CC0`.

**Por que vence:** elimina fricção de configuração para os demais aparelhos da casa, protege `API_BIBLE_KEY` no servidor (`INV-3`), respeita o licenciamento (`INV-1`) sem recorrer a scraping da Canção Nova/CNBB e degrada silenciosamente para as fontes abertas em deploys sem a variável configurada.

**Trade-off e headline de custo/risco:** introduz uma emenda pontual ao `AD-1` (1 função serverless opcional na Vercel, zero banco de dados), com custo **R$ 0/mês** no plano pessoal/familiar. O principal risco operacional é a exposição prévia da chave atual no chat — mitigado rotacionando a chave antes do deploy na Vercel. **Decisão solicitada:** aprovar o desenho para seguir à implementação.

## Problem and constraints

### Problema
Hoje o leitor da Bíblia e a Liturgia Diária do `biblia-explicada` usam como padrão a **Bíblia Livre** (`bible-api:blivre`, `CC BY 3.0 BR`) para os 66 livros protocanônicos e a **Bíblia Figueiredo** (`local-pd:figueiredo`, tradução do séc. XVIII) em `public/pd-bible/pt/` para os 7 livros deuterocanônicos da Liturgia Diária. Além disso, o seletor de tradução só aparece no cabeçalho da aba **Bíblia** ([AppShell.tsx](../../../src/shared/ui/AppShell.tsx)), enquanto a **Liturgia Diária** fica travada em `DEFAULT_LITURGY_TRANSLATION_ID` em [App.tsx](../../../src/app/App.tsx). Para uso pessoal e familiar, o português dessas fontes soa formal ou arcaico e o usuário não consegue trocar a tradução diretamente na Liturgia Diária.

Na conta gratuita (não comercial) do autor na **API.Bible** (`https://rest.api.bible`), foi verificada a disponibilidade de 4 traduções em português: **NTLH — Nova Tradução na Linguagem de Hoje** (`acef2bc597c450a1-01`, 66 livros completos com códigos USFM padrão), **BLT** (`d63894c8d9a7a503-01`), **TB** (`75a75f8742d7f40f-01`, 66 livros) e **TfTP** (`90799bb5b996fddc-01`). Como a NTLH não inclui os 7 livros deuterocanônicos usados na Liturgia Diária católica, a edição **Pe. Matos Soares (1956, Novo Acordo Ortográfico)** em domínio público/`CC0` oferece cobertura completa dos 7 livros com linguagem bem mais legível que a Figueiredo (séc. XVIII).

### Público e criticidade (stakes)
- **Uso:** pessoal e familiar (estritamente não comercial), hospedado no deploy pessoal da Vercel, mantendo o repositório público open source limpo para terceiros.
- **Aprovador:** autor do projeto.

### Não-objetivos (fora de escopo)
- Não fazer *web scraping* da Canção Nova ou CNBB nem embutir textos com direitos autorais (NTLH, NVI, Ave Maria, Lecionário CNBB) no repositório Git.
- Não criar contas de usuário, login ou banco de dados próprio no servidor.
- Não introduzir monetização ou uso comercial sobre o plano não comercial da API.Bible.
- Não alterar as regras do calendário litúrgico local em [local-ordo-liturgy-provider.ts](../../../src/adapters/liturgy/local-ordo-liturgy-provider.ts), apenas a tradução textual usada para resolver as leituras.

### Restrições e invariantes herdados
Referência: [Architecture Spine v1](../arch-spine-biblia-explicada-v1/arch-spine-biblia-explicada-v1.md#context-and-inherited-invariants) e [AGENTS.md](../../../AGENTS.md).

- **Licenciamento compatível (`INV-1`):** textos embutidos no repositório devem ser domínio público/`CC0`/`CC-BY`/`CC-BY-SA`; traduções protegidas (como NTLH) entram somente via API oficialmente licenciada (`rest.api.bible`) sob seus termos não comerciais.
- **Zero segredos no repositório (`INV-3`):** `API_BIBLE_KEY` nunca entra no Git nem no bundle JS do navegador; vive apenas em `.env.local` e nas variáveis de ambiente server-side da Vercel.
- **Dados apenas no aparelho (`INV-4`):** o proxy é 100% *stateless* — não armazena preferências, histórico de leitura nem dados pessoais em servidor.
- **Tempo de resposta (`OKR-4`):** leitura/liturgia ≤ 3s (Aceitável), ≤ 1,5s (Bom) e troca em cache ≤ 500ms (Excelente).
- **Contrato USFM (`AD-2`):** todos os provedores expõem livros exclusivamente pelos 73 códigos USFM canônicos em [types.ts](../../../src/domain/bible/types.ts).
- **Lazy-load deuterocanônico (`AD-3`):** os 7 livros deuterocanônicos permanecem em arquivos JSON estáticos separados em `public/pd-bible/pt/` fora do bundle JS inicial.
- **Persistência local versionada (`AD-6`):** qualquer sinalização de promoção automática do padrão usa o namespace `biblia_explicada:v1:` via `StoragePort`.
- **Emenda controlada ao `AD-1` (SPA estática sem backend):** o [Architecture Spine v1](../arch-spine-biblia-explicada-v1/arch-spine-biblia-explicada-v1.md#invariants-and-decisions) já prevê uma válvula de escape pontual via Function na Vercel. Este desenho adota **uma camada serverless fina e opcional** (`/api/bible/*`) apenas para isolar `API_BIBLE_KEY` no servidor, degradando para o modo 100% estático original quando a variável não está configurada.

## Options considered

| Opção | Pontos fortes | Custos e riscos | Aderência a OKRs / INV |
| :--- | :--- | :--- | :--- |
| **1. Manter o status quo (`blivre` + Figueiredo)** | Zero código novo; 100% estático (`AD-1` intacto); zero dependência de chave externa. | Mantém leitura formal/arcaica (especialmente Figueiredo séc. XVIII nos deuterocanônicos); não resolve a dor principal. | Atende `INV-1`–`INV-4`, mas falha no objetivo de leitura em linguagem atual. |
| **2. Scraping da Canção Nova / CNBB ou API comunitária não oficial** | Texto idêntico ao Lecionário da Missa no Brasil, incluindo deuterocanônicos e orações próprias. | Viola direitos autorais (CNBB/Canção Nova) e `INV-1`; scraping quebra quando o HTML muda; APIs comunitárias saem do ar sem aviso. | **Rejeitada:** viola `INV-1` e [AGENTS.md](../../../AGENTS.md). |
| **3. API.Bible direto do navegador (chave em Preferências / `localStorage`)** | Mantém app 100% estático (`AD-1` intacto); não exige função serverless na Vercel; zero segredo no repositório. | Cada pessoa da casa precisa colar a chave no próprio aparelho; se colocada em `VITE_*`, a chave vaza no bundle público. | Atende `INV-1` e `INV-3`, mas gera fricção desnecessária para uso familiar. |
| **4. Proxy fino na Vercel (`/api/bible/*`) + `ApiBibleProvider` + Pe. Matos Soares (1956) (Recomendada)** | Zero configuração para a família; `API_BIBLE_KEY` protegida no servidor; NTLH padrão nos 66 livros + Matos Soares (1956) nos 7 deuterocanônicos; mantém demais traduções no seletor; fallback transparente para fontes abertas sem chave. | Emenda pontual ao `AD-1` (adiciona função serverless na Vercel e middleware dev no Vite); exige ajuste de exclusão de `/api/` em `vercel.json` e no Workbox (`pwa-config.ts`); sujeito à cota da conta gratuita da API.Bible. | Atende `INV-1`, `INV-3`, `INV-4`, `AD-2`, `AD-3`, `AD-6` e `OKR-4` com emenda mínima ao `AD-1`. |

**Por que a Opção 4 vence:** entrega a fluidez da **NTLH** para toda a família sem configuração por aparelho e sem vazar a chave no cliente, mantém o repositório open source funcionando sem chave via fontes abertas, e substitui a tradução mais arcaica da Liturgia (Figueiredo séc. XVIII) por **Pe. Matos Soares (1956)** em domínio público.

## Proposed solution

### Visão geral dos componentes

```mermaid
flowchart LR
    Browser["PWA React (Navegador)"]
    SW["Service Worker (Workbox)"]
    Proxy["Proxy /api/bible/* (Vercel Function em prod / Vite Middleware em dev)"]
    ApiBible["API.Bible (rest.api.bible) — NTLH, BLT, TB, TfTP"]
    OpenApis["Fontes Abertas (Bible-API.com, helloao.org)"]
    LocalPd["Assets Estáticos /pd-bible/pt/*.json (Pe. Matos Soares 1956)"]
    Ordo["LocalOrdoLiturgyProvider (Calendário BR)"]

    Browser --> SW
    SW -->|NetworkFirst /api/bible/*| Proxy
    Proxy -->|Header api-key via env API_BIBLE_KEY| ApiBible
    SW -->|CacheFirst / SWR| OpenApis
    SW -->|CacheFirst pd-bible-pt-v2| LocalPd
    Browser --> Ordo
```

### Mudanças por camada

1. **Domínio (`src/domain/bible/`):**
   - Estender `BibleSource` em [types.ts](../../../src/domain/bible/types.ts) para `'bible-api' | 'helloao' | 'local-pd' | 'api-bible'`.
   - Atualizar `TRANSLATION_ID_PATTERN` em [helpers.ts](../../../src/domain/bible/helpers.ts) para aceitar `api-bible:<rawId>`.
   - Manter `evaluateTranslationLicense` estritamente fechado para `bible-api` e `helloao`; aceitar a categoria `api-licensed` exclusivamente para traduções vindas de `source === 'api-bible'`, exigindo exibição de `attribution` (copyright retornado pela editora via API.Bible, ex.: Sociedade Bíblica do Brasil para a NTLH).
2. **Núcleo compartilhado do Proxy + Vercel Function + Vite Dev Middleware:**
   - Criar módulo puro de handler (`server/api-bible-proxy.ts`) com validação estrita de parâmetros e normalização das respostas de `rest.api.bible/v1`.
   - Expor em produção via Vercel Function em `api/bible/[route].ts` (rotas: `translations`, `books`, `chapter`), lendo `process.env.API_BIBLE_KEY` e `process.env.API_BIBLE_BASE_URL` (default `https://rest.api.bible/v1`).
   - Montar o mesmo handler em `vite.config.ts` via plugin/middleware de dev (`/api/bible/*`), carregando `API_BIBLE_KEY` de `.env.local` via `loadEnv`, para que `npm run dev` funcione identicamente ao deploy na Vercel.
   - Se `API_BIBLE_KEY` estiver ausente, `/api/bible/translations` responde `200` com `{ configured: false, translations: [] }` e demais rotas respondem `503`, permitindo degradação silenciosa sem erros na UI.
3. **Adaptador Frontend (`src/adapters/api-bible/api-bible-provider.ts`):**
   - Implementa `BibleProvider` (`source: 'api-bible'`).
   - Lista todas as traduções habilitadas na conta em PT (`NTLH`, `BLT`, `TB`, `TfTP`) mantendo a **NTLH** (`api-bible:acef2bc597c450a1-01`) em primeiro lugar.
   - Converte o capítulo retornado pelo proxy em `Passage` canônico (`Verse[]` numerados e limpos) preservando a atribuição de copyright.
4. **Catálogo, Padrão NTLH, Seletor na Liturgia e Promoção Automática (`src/features/bible/`, `src/features/liturgy/`, `src/app/`, `src/shared/ui/`):**
   - [bible-catalog-service.ts](../../../src/features/bible/bible-catalog-service.ts) adiciona `SOURCE_LABELS['api-bible'] = 'API.Bible'` e ordena `api-bible:acef2bc597c450a1-01` (**NTLH**) no topo do grupo Português, preservando todas as demais traduções da API.Bible (`BLT`, `TB`, `TfTP`) e das fontes abertas (`bible-api`, `helloao`) para escolha livre.
   - **Seletor de tradução também na Liturgia Diária:**
     - [AppShell.tsx](../../../src/shared/ui/AppShell.tsx) passa a exibir o mesmo botão de tradução (`translationLabel ▾`) no cabeçalho da aba **Liturgia Diária**, ao lado do botão `Aa`, mantendo o layout compacto e acessível (`min-h-[44px]`).
     - [App.tsx](../../../src/app/App.tsx) habilita `onOpenTranslations` em ambas as abas (`bible` e `liturgy`), compartilha a tradução selecionada (e seu `language`) entre Bíblia e Liturgia Diária e renderiza `TranslationSheet` acessível a partir das duas abas, substituindo o `DEFAULT_LITURGY_TRANSLATION_ID` fixo passado à [LiturgyPage.tsx](../../../src/features/liturgy/LiturgyPage.tsx).
     - Em [liturgy-service.ts](../../../src/features/liturgy/liturgy-service.ts), se o usuário escolher uma tradução parcial/somente Novo Testamento (ex.: `BLT`) na Liturgia Diária e a leitura for do Antigo Testamento protocanônico, o serviço faz fallback automático para a tradução completa padrão (`NTLH` se ativa, senão `bible-api:blivre`), mantendo o fallback local `Pe. Matos Soares` para os 7 livros deuterocanônicos em PT.
   - **Padrão e promoção automática única:** quando o catálogo confirmar que `api-bible:acef2bc597c450a1-01` está disponível:
     - Novos aparelhos iniciam diretamente em **NTLH** tanto na Bíblia ([bible-reader-service.ts](../../../src/features/bible/bible-reader-service.ts)) quanto na Liturgia Diária ([LiturgyPage.tsx](../../../src/features/liturgy/LiturgyPage.tsx)).
     - Aparelhos que já tinham o padrão anterior (`bible-api:blivre`) salvo em `LAST_READING_KEY` (e ainda sem a flag `biblia_explicada:v1:ntlh-promoted`) são promovidos automaticamente uma única vez para **NTLH**, gravando a flag no `localStorage` (`AD-6`). Se o usuário escolher outra tradução depois (na Bíblia ou na Liturgia), a escolha dele é preservada nas duas abas.
   - Caso o proxy não esteja configurado (`configured: false`), o padrão permanece `bible-api:blivre` sem alteração visível.
5. **Acervo Deuterocanônico Local (`scripts/fetch-pd-deutero.mjs`, `public/pd-bible/pt/`, `local-pd-bible-provider.ts`):**
   - Atualizar [fetch-pd-deutero.mjs](../../../scripts/fetch-pd-deutero.mjs) para baixar e normalizar os 7 livros deuterocanônicos (`TOB`, `JDT`, `WIS`, `SIR`, `BAR`, `1MA`, `2MA`) da **Pe. Matos Soares (1956, Novo Acordo Ortográfico)** em domínio público/`CC0`, mantendo o schema JSON v1 em `public/pd-bible/pt/`.
   - Atualizar [local-pd-bible-provider.ts](../../../src/adapters/pd-local/local-pd-bible-provider.ts) (`local-pd:matos-soares`, `Bíblia Pe. Matos Soares (1956)`) e o fallback em [liturgy-service.ts](../../../src/features/liturgy/liturgy-service.ts).
6. **Roteamento Vercel e PWA (`vercel.json`, `src/app/pwa-config.ts`):**
   - Excluir `api/` do rewrite catch-all em [vercel.json](../../../vercel.json): `/((?!api/|assets/|icons/|pd-bible/|sw\.js$|manifest\.webmanifest$|workbox-.*\.js$).*)`.
   - Incluir `/^\/api\//` em `navigateFallbackDenylist` em [pwa-config.ts](../../../src/app/pwa-config.ts), configurar cache `NetworkFirst` com TTL curto para `/api/bible/chapter` e `StaleWhileRevalidate` para `/api/bible/translations` e `/api/bible/books`, e atualizar o cache deuterocanônico para `pd-bible-pt-v2`.

## Integration and data flows

### Fluxo ponta a ponta — Promoção NTLH, leitura de capítulo e fallback deuterocanônico

```mermaid
sequenceDiagram
    participant U as Usuário (PWA)
    participant S as Catalog / Reader / LiturgyService
    participant P as ApiBibleProvider
    participant V as Proxy /api/bible/*
    participant A as rest.api.bible
    participant PD as LocalPdBibleProvider (Matos Soares)

    U->>S: Abre o app (Bíblia ou Liturgia)
    S->>P: listTranslations()
    P->>V: GET /api/bible/translations?lang=por
    alt API_BIBLE_KEY configurada
        V->>A: GET /v1/bibles?language=por (api-key)
        A-->>V: NTLH, BLT, TB, TfTP
        V-->>P: 200 { configured: true, translations: [...] }
        S->>S: Promove padrão anterior (blivre) -> NTLH (1x via flag localStorage)
        alt Livro protocanônico (66 livros)
            S->>P: getChapter("acef2bc597c450a1-01", bookId, ch)
            P->>V: GET /api/bible/chapter?bibleId=...&bookId=...&chapter=...
            V->>A: GET /v1/bibles/{id}/chapters/{book}.{ch}
            A-->>V: Conteúdo + copyright SBB
            V-->>P: 200 Passage (NTLH) + attribution
            P-->>U: Exibe texto NTLH + atribuição SBB
        else Livro deuterocanônico na Liturgia (TOB/JDT/WIS/SIR/BAR/1MA/2MA)
            S->>PD: getChapter("matos-soares", bookId, ch)
            PD-->>U: Exibe texto Pe. Matos Soares (1956)
        end
    else API_BIBLE_KEY ausente ou proxy indisponível
        V-->>P: 200 { configured: false, translations: [] } ou erro 5xx/429
        S-->>U: Mantém bible-api:blivre e demais fontes abertas sem bloqueio
    end
```

### Contratos internos do proxy `/api/bible/*`
- `GET /api/bible/translations?lang=por` → `200 { configured: boolean, translations: ApiBibleTranslationDto[] }`.
- `GET /api/bible/books?bibleId=<id>` → `200 { books: BibleBook[] }` (validando `bibleId` contra `^[a-zA-Z0-9-]+$`).
- `GET /api/bible/chapter?bibleId=<id>&bookId=<USFM>&chapter=<int>` → `200 { verses: Verse[], copyright: string }` (validando `bookId` contra os 73 USFM e `chapter` entre `1` e `150`; retorna `404` se inexistente, `429` em rate-limit, `502`/`503` em indisponibilidade upstream).
- **Otimização e fallback na Liturgia:** quando `language === 'pt'` e `book.canon === 'deutero'` com tradução ativa de 66 livros (`scope !== 'with-deutero'`), [liturgy-service.ts](../../../src/features/liturgy/liturgy-service.ts) consulta `LocalPdBibleProvider` diretamente sem disparar chamada HTTP desnecessária ao proxy. Se o usuário selecionar uma tradução `nt-only` (como `BLT`) na Liturgia Diária e a leitura for do Antigo Testamento protocanônico, o serviço faz fallback para a tradução completa padrão (`NTLH` quando ativa, senão `bible-api:blivre`), preservando a leitura completa do dia.

## Operational and security posture

- **Gestão de segredos (`INV-3`):** `API_BIBLE_KEY` fica apenas em `.env.local` (ignorado pelo `.gitignore`) e nas Environment Variables da Vercel (escopo server-side, **sem** prefixo `VITE_`). `.env.example` documenta `API_BIBLE_KEY=` vazio.
- **Rotação preventiva:** a chave exibida durante a investigação deve ser revogada/rotacionada no painel da API.Bible antes do deploy na Vercel.
- **Proteção contra abuso do proxy:**
  - Nenhuma rota aceita URL livre (anti-SSRF); apenas os 3 endpoints whitelisted com validação rígida de `bibleId`, `bookId` (USFM) e `chapter`.
  - Validação opcional de `Origin`/`Referer` em produção restringindo ao domínio do próprio deploy na Vercel (`process.env.VERCEL_URL` / domínio configurado) e `localhost` em desenvolvimento.
- **Cache, latência (`OKR-4`) e termos da API.Bible:**
  - Respostas de `/api/bible/translations` e `/api/bible/books` usam `Cache-Control: public, s-maxage=86400, stale-while-revalidate=604800` (metadados estáveis).
  - Respostas de `/api/bible/chapter` usam cache de curta duração (`s-maxage=3600` + `NetworkFirst` com expiração de 24h e teto de 60 entradas no Workbox), atendendo `OKR-4` (≤ 500ms em leituras repetidas) sem manter cópia permanente de texto protegido.
  - A atribuição de copyright devolvida pela API.Bible (ex.: SBB para NTLH) é exibida no rodapé da leitura via `Translation.attribution`.
- **Privacidade (`INV-4`):** o proxy é stateless, não usa cookies nem persiste histórico de leitura; logs de erro não imprimem headers nem `API_BIBLE_KEY`.
- **Isolamento de falhas:** erro `429`, `5xx` ou ausência de `API_BIBLE_KEY` nunca bloqueiam o app — o usuário segue lendo normalmente pelas fontes abertas (`bible-api`, `helloao`, `local-pd`).

## Rollout and risks

### Plano de implantação
1. **Passo 1 — Acervo Deuterocanônico:** atualizar `scripts/fetch-pd-deutero.mjs` para Pe. Matos Soares (1956, Novo Acordo Ortográfico), gerar e validar os 7 arquivos JSON em `public/pd-bible/pt/`, atualizar `LocalPdBibleProvider`, `LiturgyService` e subir cache para `pd-bible-pt-v2`.
2. **Passo 2 — Proxy + `ApiBibleProvider` + Seletor na Liturgia:** implementar `server/api-bible-proxy.ts`, `api/bible/[route].ts`, middleware em `vite.config.ts`, `ApiBibleProvider`, ordenação NTLH no catálogo, promoção automática única (`biblia_explicada:v1:ntlh-promoted`), botão/sheet de tradução compartilhado no cabeçalho da Liturgia Diária (`AppShell.tsx` + `App.tsx` + fallback `nt-only` em `liturgy-service.ts`) e exclusão de `/api/` em `vercel.json` + `pwa-config.ts`.
3. **Passo 3 — Verificação e Deploy:** rodar `typecheck`, `lint`, `vitest run` (com fixtures reais da NTLH para parser de versículos/Salmos) e testes E2E mockados; rotacionar a chave na API.Bible, configurar `API_BIBLE_KEY` na Vercel e validar no celular da família (Bíblia em NTLH, Liturgia em NTLH + dia deuterocanônico em Matos Soares, e comportamento sem chave).

### Rollback
- **Instantâneo sem novo deploy:** remover `API_BIBLE_KEY` nas variáveis de ambiente da Vercel reverte o app automaticamente para `bible-api:blivre` sem quebrar nenhuma tela.
- **Rollback de código:** `git revert` restaura os JSONs da Figueiredo e remove `api/bible/` e `src/adapters/api-bible/`.

### Principais riscos e mitigações

| Risco | Impacto | Mitigação |
| :--- | :--- | :--- |
| Chave da API.Bible exposta no histórico deste chat | Uso indevido da cota da conta | Gerar nova chave no painel da API.Bible e revogar a anterior antes de publicar na Vercel. |
| Formatação de texto/JSON da API.Bible (subtítulos, versículos combinados, quebras em Salmos) | Numeração incorreta ou texto faltando no leitor/explicação (`INV-6`) | Usar formato estruturado da API.Bible (`content-type=json` ou `text` com `include-verse-numbers=true` e `include-titles=false`) validado por testes unitários em capítulos variados (ex.: Salmo 119, João 3, Gênesis 1). |
| Qualidade de OCR ou divergência de versículos nos 7 JSONs de Pe. Matos Soares | Versículos ausentes no recorte da Liturgia Diária | Validar contagem de capítulos/versículos no script `fetch-pd-deutero.mjs` e rodar testes de recorte litúrgico sobre os 7 livros antes de commitar. |
| Estouro da cota gratuita da API.Bible | Erro `429` temporário nas traduções da API.Bible | Cache curto de capítulos (1h CDN / 24h SW), roteamento direto de deuterocanônicos para `local-pd` e fallback claro para `bible-api:blivre`. |

### Aprovação

| Aprovador | Área | Status |
| :--- | :--- | :--- |
| Autor do projeto | Produto & Arquitetura (uso pessoal/familiar) | Aprovado |

## Cost and effort

- **Infraestrutura e APIs:** **R$ 0/mês** para uso pessoal/familiar (Vercel Hobby cobre facilmente as chamadas da casa; API.Bible plano gratuito não comercial cobre o volume diário).
- **Esforço estimado:** ~1 sessão focada de implementação (1 a 2 stories: troca Figueiredo → Pe. Matos Soares 1956 nos 7 deuterocanônicos; proxy `/api/bible/*` na Vercel/Vite + `ApiBibleProvider` + promoção automática NTLH + seletor de tradução na Liturgia Diária + ajustes `vercel.json`/Workbox e testes).
- **Dependências:** gerar nova `API_BIBLE_KEY` na conta `rest.api.bible` e selecionar a fonte JSON limpa verificada de Pe. Matos Soares (1956, Novo Acordo Ortográfico) no momento da execução do script `fetch-pd-deutero.mjs`.
