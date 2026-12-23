---
title: "Architecture Spine — Bíblia Explicada v1"
template: arch-spine
version: 1.0.0
status: final
created: "2026-12-21"
updated: "2026-12-21"
sources:
  - _bmad-output/initiative-v1/initiative-v1.md
  - _bmad-output/initiative-v1/prd-biblia-explicada-v1/prd-biblia-explicada-v1.md
  - _bmad-output/initiative-v1/prototype-plan-biblia-explicada/prototype-plan-biblia-explicada.md
  - AGENTS.md
---

# Architecture Spine — Bíblia Explicada v1

## Table of Contents

- [Context and inherited invariants](#context-and-inherited-invariants) — artefatos-base, OKRs numéricos (`OKR-1`–`OKR-4`), invariantes (`INV-1`–`INV-6`) e estado do repositório
- [Coupling radar](#coupling-radar) — sinais transversais entre `E01`–`E04` extraídos do PRD
- [Design paradigm and boundaries](#design-paradigm-and-boundaries) — SPA/PWA modular client-side, Ports & Adapters, posse de entidades e telemetria local
- [AI and probabilistic boundaries](#ai-and-probabilistic-boundaries) — fronteira determinística vs. LLM, streaming SSE, circuit breakers e fallback Gemini
- [Invariants and decisions](#invariants-and-decisions) — decisões arquiteturais vinculantes (`AD-1` a `AD-7`)
- [Consistency conventions](#consistency-conventions) — convenções de idioma, arquivos, IDs USFM, datas locais, `AppError` e testes
- [Stack](#stack) — versões verificadas de React, Vite, TypeScript, Tailwind CSS v4, Workbox, Vitest, Playwright e Vercel
- [Structural seed and operations](#structural-seed-and-operations) — ambientes, custo zero, CI/homologação, estrutura de pastas e ERD
- [Contract index](#contract-index) — índice dos 5 contratos compartilhados entre épicos
- [Capability map](#capability-map) — mapeamento entre `E01`–`E04`, módulos do código e `AD-n`/`INV-n`
- [Explicitly deferred decisions](#explicitly-deferred-decisions) — decisões deixadas para cada `arch-epic` e para `v1.1`
- [Open questions](#open-questions) — status de perguntas abertas herdadas do PRD

## Context and inherited invariants

- **Artefatos-base:** [Initiative v1](../initiative-v1.md), [PRD v1](../prd-biblia-explicada-v1/prd-biblia-explicada-v1.md), [Prototype Plan](../prototype-plan-biblia-explicada/prototype-plan-biblia-explicada.md) e [AGENTS.md](../../../AGENTS.md). Não há `arch-enterprise` acima desta iniciativa.
- **Estado do repositório:** Greenfield lógico sobre um repositório que ainda mantém os arquivos descartados do protótipo (`React 19`, `Vite 6`, `TypeScript 5.8`, `Vitest 3` em `package.json`). Nenhuma convenção interna de `src/` do protótipo é ratificada; `E01` substitui `src/` do zero com testes automatizados.
- **Criticidade (stakes):** Aplicativo web open source público e gratuito (PWA), sem backend próprio nem coleta de dados em servidor, validado pelo autor em homologação mobile antes do lançamento.
- **OKRs herdados** ([PRD OKRs](../prd-biblia-explicada-v1/prd-biblia-explicada-v1.md#okrs)):
  - **Conforto de leitura (`OKR-1`):** Aceitável: 100% dos fluxos de capítulo e liturgia sem zoom manual nem quebra de layout. Bom: ajuste de fonte e cor de fundo aplica imediatamente em Bíblia e liturgia, com arrastar lateral fluido.
  - **Qualidade das explicações bíblicas (`OKR-2`):** Aceitável: 100% correspondem ao trecho selecionado com "Em linguagem simples" e "Como aplicar hoje". Bom: ≥ 90% corretas e úteis sem refazer o pedido.
  - **Explicações da liturgia diária (`OKR-3`):** Aceitável: 100% das leituras disponíveis do dia geram explicação com 1 toque. Bom: contextualiza 1ª leitura, salmo, 2ª leitura e evangelho no formato padrão.
  - **Tempo de resposta (`OKR-4`):** Aceitável: leitura/liturgia ≤ 3s e explicação de IA ≤ 15s. Bom: leitura/liturgia ≤ 1,5s e IA ≤ 8s. Excelente: troca de capítulo/leitura em cache ≤ 500ms e início da exibição da IA ≤ 3s.
  - **Contra-métricas:** 0 falhas bloqueantes sem saída clara (fallback Gemini funciona em 100% dos casos sem sessão ou erro 429); 0 versículos inventados fora da `Passage` enviada.
- **Invariantes herdados** ([PRD Invariants](../prd-biblia-explicada-v1/prd-biblia-explicada-v1.md#invariants)):
  - Licenciamento aberto de textos (`INV-1`)
  - Zero chave de IA do projeto (`INV-2`)
  - Zero segredos no repositório (`INV-3`)
  - Dados apenas no aparelho (`INV-4`)
  - Saída sem login na IA (`INV-5`)
  - Fidelidade ao trecho selecionado (`INV-6`)
- **Conceitos compartilhados (Shared Nouns)** ([Shared nouns and seams](../prd-biblia-explicada-v1/prd-biblia-explicada-v1.md#shared-nouns-and-seams)): `Translation`, `Passage`, `Liturgical Day`, `Reading Preferences`, `User AI Session` e `Explanation`.

## Coupling radar

Varredura das notas `Saved for this epic` de `E01`–`E04` no PRD:

| Sinal transversal | Épicos acoplados | Risco se não houver contrato único |
|---|---|---|
| **Identidade canônica de `Passage` e `Translation`** | `E01`, `E03`, `E04` | `E01` consome 2 APIs (`Bible-API.com` e `helloao.org`), `E03` resolve referências litúrgicas com intervalos de versículos e deuterocanônicos, e `E04` envia o texto exato à IA (`INV-6`). Todos precisam usar códigos de livro **USFM de 3 letras** (`GEN`, `PSA`, `TOB`, `JHN`) e um contrato único de `Passage` (1 versículo, bloco de versículos ou capítulo). |
| **Abstração de fontes bíblicas + fallback local** | `E01`, `E03` | `E03` integra o acervo estático em domínio público para deuterocanônicos em PT; a UI de `E01` não pode falar direto com HTTP das APIs externas. |
| **Tokens globais de leitura (fonte e cor de fundo)** | `E01`, `E02`, `E03` | `E02` altera fonte e fundo em tempo real na Bíblia (`E01`) e na Liturgia (`E03`); ambas as telas precisam consumir os mesmos CSS custom properties globais. |
| **Persistência local versionada no aparelho** | `E01`, `E02`, `E04` | Última tradução/capítulo (`E01`), preferências visuais (`E02`) e sessão OAuth PKCE (`E04`) compartilham `localStorage` (`INV-4`) e precisam de namespace único, versionamento e tolerância a falhas de storage. |
| **Service Worker (PWA) x Cache x OAuth/Streaming** | `E01`, `E03`, `E04` | O SW de `E01` faz cache do app shell, de capítulos/liturgias visitados (`OKR-4` ≤ 500ms) e dos assets estáticos de `E03`, mas não pode interceptar o callback OAuth PKCE nem chamadas de streaming do OpenRouter (`E04`). |
| **Gatilho único de explicação com IA** | `E01`, `E03`, `E04` | Seleção na Bíblia (`E01`) e botão "Explicar" por leitura na Liturgia (`E03`) precisam invocar o mesmo contrato de `E04` com `Passage` + contexto de origem (`bible` ou `liturgy`), garantindo `INV-5` e `INV-6`. |

## Design paradigm and boundaries

**Paradigma:** Monólito Modular Client-Side (SPA/PWA) com **Ports & Adapters leve**, 100% estático no navegador (zero backend próprio na v1).

### Camadas e direção de dependência
- **`domain/`:** núcleo puro em TypeScript (sem React, sem `fetch`, sem `localStorage`). Define as entidades canônicas (`Translation`, `Passage`, `LiturgicalDay`, `ReadingPreferences`, `UserAiSession`, `Explanation`), as interfaces (portas) de acesso a fontes externas e as regras puras (normalização USFM, recorte de versículos, montagem de prompt fiel ao trecho).
- **`adapters/`:** implementações das portas para `Bible-API.com`, `helloao.org`, acervo estático em domínio público (deuterocanônicos PT sob *lazy-load*), calendário litúrgico, OpenRouter OAuth PKCE/Chat, fallback Gemini Web e `localStorage`. Isola detalhes HTTP/CORS; se a fonte litúrgica em `E03` exigir proxy ou JSON estático de build, a troca ocorre apenas no adaptador.
- **`features/`:** módulos de UI e estado por épico (`bible`, `preferences`, `liturgy`, `ai`), dependendo apenas de `domain/` e `shared/ui`.
- **`shared/ui/`:** layout mobile-first e tokens visuais globais de leitura (CSS custom properties para fonte e cor de fundo compartilhadas entre `E01` e `E03`).
- **`app/`:** composição raiz (injeção de adaptadores nas features), roteamento SPA e registro controlado do Service Worker (PWA).

```mermaid
flowchart TD
    App["app/ (Composição, Rotas SPA, PWA Shell)"]
    Features["features/ (bible, preferences, liturgy, ai)"]
    SharedUI["shared/ui/ (Layout Mobile, Tokens de Leitura)"]
    Domain["domain/ (Entidades, Portas, Regras Puras)"]
    Adapters["adapters/ (Bible-API, helloao, PD Local, Liturgia, OpenRouter, Gemini, Storage)"]

    App --> Features
    App --> Adapters
    Features --> SharedUI
    Features --> Domain
    Adapters --> Domain
```

### Propriedade das entidades centrais
- **`Translation` e `Passage`:** dono `E01` (`features/bible` + `domain/bible`); consumidos em leitura por `E03` (`liturgy`) e `E04` (`ai`).
- **`ReadingPreferences`:** dono `E02` (`features/preferences`); aplicado globalmente via `shared/ui` em `E01` e `E03`.
- **`LiturgicalDay`:** dono `E03` (`features/liturgy`); compõe `Passage` via porta bíblica + adaptador local deuterocanônico sob demanda.
- **`UserAiSession` e `Explanation`:** dono `E04` (`features/ai`); sessão isolada no aparelho (`INV-4`).

### Autenticação, privacidade e ganchos de telemetria (`OKR-4`)
- **Auth e tenancy:** sem contas próprias do app nem multi-tenancy em servidor (`INV-4`). A única autenticação é o OpenRouter OAuth PKCE do próprio usuário (`E04`), com desconexão local em 1 toque.
- **Telemetria local (zero tracking externo):** nenhum SDK de analytics ou envio de dados para terceiros na v1. Para verificar `OKR-4` na homologação, os adaptadores registram `performance.mark` / `performance.measure` locais (carregamento de capítulo, liturgia e primeiro token da IA), inspecionáveis no DevTools.

## AI and probabilistic boundaries

### Fronteira determinística vs. probabilística
- **Caminho determinístico:**
  - Fluxo OpenRouter OAuth PKCE (`code_verifier`, `code_challenge`, troca do código pelo token do usuário e persistência/limpeza em `localStorage`).
  - Grounding estrutural (`INV-6`): o domínio recorta e injeta o texto literal da `Passage` selecionada (1 versículo, bloco de versículos, capítulo ou leitura litúrgica) junto à referência canônica e ao contexto (`bible` ou `liturgy`), sem RAG ou busca aberta.
  - Renderização defensiva: o parser extrai *"Em linguagem simples"* e *"Como aplicar hoje"*; se o modelo retornar texto fora do formato, a UI renderiza o texto bruto sem erro bloqueante.
  - Fallback sem login (`INV-5`): gera o mesmo prompt determinístico, copia para a área de transferência e abre `https://gemini.google.com/app`.
- **Etapa probabilística (LLM):**
  - Chamada única (*single-turn*), sem tool calling, sem loop de agente e sem efeitos colaterais no estado persistido.
  - Roteamento por configuração: o identificador do tier gratuito (padrão `openrouter/free`, sobrescrevível por `VITE_OPENROUTER_MODEL`) fica centralizado em configuração de aplicação, nunca hardcoded em múltiplos módulos.

### Circuit breakers, streaming e fallback
- **Streaming SSE com timeout de 15s:** a chamada usa `stream: true` para buscar o nível *Excelente* de `OKR-4` (primeiro texto em ≤ 3s). Se nenhum token chegar em 15s (`OKR-4` Aceitável), o `AbortController` encerra a requisição e exibe imediatamente **"Abrir no Gemini"**. Fechar o painel ou trocar de capítulo também cancela a requisição em andamento.
- **Zero retry automático em falha de cota:** em `401`, `429`, timeout ou falha de rede, o app não executa retries em loop; exibe o fallback **"Abrir no Gemini"** em 1 toque e ações manuais ("Tentar novamente" ou "Reconectar conta").
- **Privacidade e custo zero do projeto (`INV-2`, `INV-3`, `INV-4`):** nenhuma chave centralizada, nenhum log remoto de prompts e token do usuário nunca registrado em `console`.

### Portões de verificação e avaliação (`OKR-2`, `OKR-3`)
- **Testes automatizados (`E04`):** garantem que o prompt inclui 100% do texto literal da `Passage` (`INV-6`), que `401`/`429`/timeout/ausência de sessão oferecem o fallback Gemini (`INV-5`) e que respostas malformadas degradam de forma segura.
- **Avaliação qualitativa (homologação v1):** validação manual do autor em ≥ 10 trechos variados da Bíblia e em 1 dia comum + 1 domingo da liturgia (meta `OKR-2` ≥ 90% corretas/úteis e 0 versículos inventados). Detalhes de prompt e heurísticas ficam em `E04`.

## Invariants and decisions

### AD-1 — App 100% client-side estático (PWA sem backend) [ADOPTED]
- **Binds:** `all`
- **Prevents:** Custo operacional de servidor, superfície de abuso em proxies abertos e risco de violação de `INV-2` (zero chave centralizada) e `INV-4` (dados apenas no aparelho).
- **Rule:** Todo o aplicativo executa no navegador como SPA/PWA estática; todas as integrações externas ficam isoladas atrás de interfaces em `domain/` e implementações em `adapters/`.
- **Why:** Capítulos bíblicos são textos leves (~2–25 KB), não há dados compartilhados entre usuários na v1 e o isolamento em adaptadores preserva a válvula de escape (JSON estático de build ou *Edge Function* pontual) caso alguma fonte futura em `E03` bloqueie CORS.

### AD-2 — Contrato canônico USFM para `Translation` e `Passage`
- **Binds:** `E01`, `E03`, `E04`
- **Prevents:** Divergência de nomes/índices de livros entre `Bible-API.com`, `helloao.org`, acervo deuterocanônico PT e prompts de IA (`INV-6`).
- **Rule:** O domínio identifica livros exclusivamente por códigos USFM de 3 letras (`GEN`..`REV` mais deuterocanônicos `TOB`, `JDT`, `WIS`, `SIR`, `BAR`, `1MA`, `2MA`, além de adições deuterocanônicas em `EST` e `DAN`); `Passage` modela 1 versículo, conjunto/intervalo de versículos ou capítulo inteiro com o texto literal exibido ao usuário.
- **Why:** Garante que `E03` (referências litúrgicas com intervalos) e `E04` (explicação fiel ao trecho) consumam o mesmo modelo produzido por `E01`.

### AD-3 — Acervo deuterocanônico PT em JSON estático sob lazy-load
- **Binds:** `E01`, `E03`
- **Prevents:** Aumento do bundle inicial acima da meta de carga no 4G (`OKR-4` ≤ 3s) e uso de traduções com direitos reservados (`INV-1`).
- **Rule:** O adaptador local (`adapters/pd-local`) carrega cada livro deuterocanônico em domínio público (PT) de um arquivo JSON estático separado em `public/pd-bible/pt/` (fora do bundle JS inicial) somente quando requisitado.
- **Why:** Mantém a primeira abertura da PWA leve enquanto garante cobertura completa de domingos/solenidades em `OKR-3`.

### AD-4 — Tailwind CSS v4 + Tokens globais de leitura em CSS Custom Properties
- **Binds:** `E01`, `E02`, `E03`
- **Prevents:** Inconsistência visual entre Bíblia e Liturgia e atraso na troca de tamanho de fonte ou cor de fundo (`OKR-1`).
- **Rule:** A interface usa Tailwind CSS v4 para layout mobile-first, mas tamanho de fonte e cor de fundo das superfícies de leitura são controlados exclusivamente por variáveis CSS no `:root` (`--reading-font-size`, `--reading-bg`, `--reading-fg`) atualizadas por `E02`.
- **Why:** A mudança visual aplica instantaneamente em todas as telas de leitura sem duplicar classes nem acoplar `E02` aos componentes internos de `E01` e `E03`.

### AD-5 — Service Worker (Workbox) com runtime cache de leituras e bypass de OAuth/IA
- **Binds:** `E01`, `E03`, `E04`
- **Prevents:** Troca lenta de capítulo já visitado (`OKR-4` Excelente ≤ 500ms) e interceptação indevida do retorno OpenRouter OAuth PKCE ou streaming SSE.
- **Rule:** O Service Worker gerado via `vite-plugin-pwa` faz precache do app shell e runtime cache com limite de entradas/TTL para catálogos, capítulos bíblicos e JSONs deuterocanônicos; a rota de callback OAuth (`/auth/callback` ou query `?code=`) e requisições para `openrouter.ai` permanecem estritamente `NetworkOnly`.
- **Why:** Entrega instalação PWA real e navegação sub-500ms em leituras recorrentes sem quebrar autenticação nem respostas em tempo real da IA.

### AD-6 — Persistência local namespaced, versionada e tolerante a falhas
- **Binds:** `E01`, `E02`, `E04`
- **Prevents:** Colisão de chaves, perda silenciosa por mudança de formato ou crash em navegadores com storage bloqueado (`INV-4`).
- **Rule:** Toda persistência local passa por um adaptador central de storage usando prefixo `biblia_explicada:v1:`, separando preferências/estado de leitura da chave de `UserAiSession`, com fallback seguro em memória quando `localStorage` lançar exceção.
- **Why:** Centraliza validação de schema e limpeza de sessão em um único ponto testável.

### AD-7 — Hospedagem estática na Vercel em raiz (`/`) com HTTPS estável [ADOPTED]
- **Binds:** `E01`, `E04`
- **Prevents:** Quebra de manifest PWA, escopo de Service Worker e URL de callback fixa do OpenRouter OAuth PKCE em subpaths (fecha `OQ-3` do PRD).
- **Rule:** A Vercel publica a v1 como site estático na raiz (`/`) via subdomínio gratuito `*.vercel.app` com rewrite SPA (`vercel.json`), HTTPS estável para o callback OAuth e previews automáticos por PR antes do merge em `main`.
- **Why:** Zero configuração manual de subpath, deploy contínuo integrado ao GitHub e disponibilidade de *Vercel Functions* caso `E03` futuramente precise de um proxy CORS fino.

## Consistency conventions

| Tema | Convenção |
|---|---|
| **Idioma (código x UI)** | Código, tipos e testes em inglês usando exatamente os Shared Nouns do PRD (`Translation`, `Passage`, `LiturgicalDay`, `ReadingPreferences`, `UserAiSession`, `Explanation`); interface e mensagens ao usuário em `pt-BR`. |
| **Arquivos e testes** | Componentes React em `PascalCase.tsx`; módulos de domínio, hooks e adaptadores em `kebab-case.ts`; testes unitários/componente colocalizados (`*.test.ts`, `*.test.tsx`) e testes E2E em `e2e/*.spec.ts`. |
| **IDs canônicos** | Livros em **USFM 3 letras maiúsculas** (`GEN`, `PSA`, `TOB`, `JHN`); idiomas em **ISO 639-1** (`pt`, `es`, `en`); traduções em `<source>:<id>` (ex.: `bible-api:blivre`, `helloao:por_blj`, `local-pd:figueiredo`). |
| **Datas da liturgia** | String `YYYY-MM-DD` calculada no **fuso horário local do aparelho** (nunca UTC puro via `toISOString().slice(0, 10)`). |
| **Envelope de erro** | Adaptadores convertem falhas externas para `AppError` (`code`: `NETWORK` \| `NOT_FOUND` \| `RATE_LIMITED` \| `AUTH_EXPIRED` \| `PARSE_ERROR` \| `UNAVAILABLE`; `message`; `retryable`). A UI nunca depende de status HTTP cru. |
| **Armazenamento local** | Prefixo único `biblia_explicada:v1:<chave>` via adaptador central (`preferences`, `last-reading`, `ai-session`), sem acesso direto espalhado a `localStorage`. |
| **Configuração (`env`)** | Apenas variáveis públicas opcionais `VITE_*` (ex.: `VITE_OPENROUTER_MODEL`) documentadas em `.env.example` sem valores sensíveis; zero segredos no repositório (`INV-3`). |
| **Logs e privacidade** | Proibido registrar `UserAiSession` (token OAuth) ou prompts completos em `console`; medições de `OKR-4` usam `performance.mark`/`measure` localmente. |
| **Portão de qualidade por PR/épico** | `npm run typecheck`, `npm run lint`, `npm test` (Vitest + Testing Library) e `npm run build` limpos obrigatórios; E2E (Playwright) cobrindo os fluxos críticos mobile/PWA. |

## Stack

Versões estáveis verificadas na web (dezembro de 2026) e compatíveis com Node `24.18.0` local (`E01` atualiza `package.json` ao substituir o protótipo):

| Name | Version | Papel |
|---|---|---|
| **Node.js / npm** | `>= 20.19` (local `24.18.0`) / `11.x` | Runtime de build, testes e CI |
| **React** (`react`, `react-dom`) | `^19.3.x` | UI client-side (`AD-1`) |
| **TypeScript** | `^5.8.x` (`strict: true`) | Contratos estritos entre módulos e adaptadores (`AD-2`) |
| **Vite** (`vite`, `@vitejs/plugin-react`) | `^8.4.x` / `^6.3.x` | Bundler estático e dev server |
| **Tailwind CSS** (`tailwindcss`, `@tailwindcss/vite`) | `^4.3.x` | Layout mobile-first + CSS Custom Properties (`AD-4`) |
| **vite-plugin-pwa** (Workbox) | `^2.0.0` (Workbox `^7.4.x`) | Manifest PWA, precache e runtime cache (`AD-5`) |
| **Vitest** (`vitest`, `jsdom`) | `^5.1.x` | Testes unitários de domínio e adaptadores |
| **Testing Library** (`@testing-library/react`, `@testing-library/jest-dom`) | `^16.3.x` | Testes de componente e integração de UI |
| **Playwright** (`@playwright/test`) | `^1.66.x` | Testes E2E em viewport mobile/PWA |
| **ESLint** (`eslint`, `typescript-eslint`, `eslint-plugin-react-hooks`) | `^9.x` (flat config) | Lint estático e regras de hooks |
| **Vercel** + **GitHub Actions** | Gerenciado | Hospedagem estática em `/` (`AD-7`) e CI de PR |

**Roteamento e estado:** React Context para estado transversal mínimo (`ReadingPreferences` e `UserAiSession`) e roteamento SPA leve para 3 rotas (`/`, `/liturgia`, `/auth/callback`), sem gerenciador de estado externo (Redux/Zustand).

## Structural seed and operations

### Deploy, ambientes e provedor
- **Local (`dev`):** `http://localhost:5173` com rota de retorno OAuth `/auth/callback`.
- **Preview (PR):** URLs de preview geradas automaticamente pela **Vercel** em cada pull request para testes em celular antes do merge.
- **Produção (`main`):** Deploy estático automático na **Vercel** servido na raiz `/` via subdomínio gratuito `*.vercel.app` com HTTPS (`AD-7`), `vercel.json` aplicando rewrite SPA (`/liturgia`, `/auth/callback` → `/index.html`) e headers de cache adequados (`sw.js` e `manifest.webmanifest` sem cache imutável; assets com hash imutáveis).

### Envelope operacional, custos e portões pré-release
- **Envelope de custo:** **custo fixo zero** na v1 (plano Hobby/open source estático da Vercel, APIs bíblicas abertas, acervo estático no repositório e IA na conta `:free` do usuário — `INV-2`). Sem dependências pagas ou *metered* do projeto; se necessário no futuro, a troca de hospedagem estática (ex.: Cloudflare Pages) não altera o código (`AD-1`).
- **Backups e escala:** sem banco de dados em servidor (`INV-4`); código e acervo deuterocanônico em domínio público ficam versionados no Git; entrega estática pela CDN da Vercel escala automaticamente.
- **Rails de SLO (`OKR-4`):** leitura/liturgia ≤ 3s (Bom ≤ 1,5s; cache ≤ 500ms); início de exibição da explicação de IA ≤ 15s (Bom ≤ 8s; Excelente ≤ 3s via SSE).
- **Portões pré-release:**
  - **CI (GitHub Actions em todo PR):** `npm run typecheck`, `npm run lint`, `npm test`, `npm run build` e smoke E2E Playwright em viewport mobile (`390×844`).
  - **Homologação manual do autor (v1):** teste no celular em rede 4G e Wi-Fi cobrindo `OKR-1` (3 capítulos PT/ES/EN + 1 dia de liturgia), `OKR-2` (≥ 10 explicações variadas), `OKR-3` (1 dia comum + 1 domingo com 2ª leitura e deuterocanônico) e `INV-5` (fallback Gemini em `429`/sem sessão).

### Estrutura mínima de diretórios
```text
biblia-explicada/
├── public/
│   ├── icons/                # Ícones PWA (192x192, 512x512, maskable)
│   └── pd-bible/pt/          # JSONs estáticos por livro deuterocanônico (E03, lazy-load)
├── src/
│   ├── app/                  # Composição raiz, rotas SPA, config.ts, registro do SW
│   ├── domain/               # Tipos canônicos, portas (interfaces) e regras puras
│   │   ├── bible/            # Translation, Passage, USFM, BibleProvider
│   │   ├── preferences/      # ReadingPreferences, PreferencesStore
│   │   ├── liturgy/          # LiturgicalDay, LiturgyProvider
│   │   ├── ai/               # UserAiSession, Explanation, AiProvider, prompt builder
│   │   └── shared/           # AppError, StoragePort, data local YYYY-MM-DD
│   ├── adapters/             # bible-api, helloao, pd-local, liturgy, openrouter, gemini, local-storage
│   ├── features/             # UI por épico: bible/, preferences/, liturgy/, ai/
│   └── shared/ui/            # Layout mobile, tokens CSS (:root), componentes base
├── e2e/                      # Fluxos críticos Playwright (mobile/PWA)
├── vercel.json               # Rewrites SPA + headers PWA
└── .env.example              # Apenas VITE_* públicas opcionais (zero segredos)
```

### ERD das entidades centrais
```mermaid
erDiagram
    TRANSLATION ||--o{ PASSAGE : "fornece texto de"
    LITURGICAL_DAY ||--|{ PASSAGE : "compõe leituras de"
    PASSAGE ||--o{ EXPLANATION : "origina"
    USER_AI_SESSION ||--o{ EXPLANATION : "autoriza"
    READING_PREFERENCES ||--o{ PASSAGE : "estiliza exibição de"
    READING_PREFERENCES ||--o{ LITURGICAL_DAY : "estiliza exibição de"
```

## Contract index

Índice dos contratos compartilhados entre épicos (os schemas detalhados e payloads concretos pertencem aos respectivos `arch-epic` e módulos em `src/domain/`):

| Contract | Status | Owning epic | Consumidores | Canonical path |
|---|---|---|---|---|
| **Bible Content (`Translation`, `Passage`, `BibleProvider`, USFM)** | `Defined` | `E01` (`epic-leitor-biblia-pwa`) | `E03`, `E04` | [contract.yaml](../tickets/epic-leitor-biblia-pwa/arch-epic-leitor-biblia-pwa/contract.yaml) → `src/domain/bible/` |
| **Shared Platform (`AppError`, `StoragePort`, data local)** | `Defined` | `E01` (`epic-leitor-biblia-pwa`) | `E02`, `E03`, `E04` | [contract.yaml](../tickets/epic-leitor-biblia-pwa/arch-epic-leitor-biblia-pwa/contract.yaml) → `src/domain/shared/` |
| **Reading Preferences & Tokens (`ReadingPreferences`, `:root` CSS vars)** | `Planned` | `E02` (`epic-preferencias-leitura`) | `E01`, `E03` | `tickets/epic-preferencias-leitura/` → `src/domain/preferences/` |
| **Daily Liturgy & PD Fallback (`LiturgicalDay`, `LiturgyProvider`, `pd-bible/pt/`)** | `Defined` | `E03` (`epic-liturgia-diaria`) | `E04` | [contract.yaml](../tickets/epic-liturgia-diaria/arch-epic-liturgia-diaria/contract.yaml) → `src/domain/liturgy/` |
| **AI Explanation & Session (`Explanation`, `UserAiSession`, `AiProvider`)** | `Defined` | `E04` (`epic-explicar-com-ia`) | `E01`, `E03` | [contract.yaml](../tickets/epic-explicar-com-ia/arch-epic-explicar-com-ia/contract.yaml) → `src/domain/ai/` |

## Capability map

| Épico / Capacidade | Módulos no repositório | Decisões (`AD-n`) e Invariantes | OKRs movidos |
|---|---|---|---|
| **E01 (`CAP-1`)** — Leitor da Bíblia multilíngue e base PWA | `src/app/`, `src/domain/bible/`, `src/domain/shared/`, `src/adapters/bible-api/`, `src/adapters/helloao/`, `src/adapters/local-storage/`, `src/features/bible/`, `src/shared/ui/` | `AD-1`, `AD-2`, `AD-4`, `AD-5`, `AD-6`, `AD-7`; `INV-1`, `INV-3`, `INV-4` | `OKR-1`, `OKR-4` |
| **E02 (`CAP-2`)** — Preferências visuais de leitura | `src/domain/preferences/`, `src/features/preferences/`, tokens `:root` em `src/shared/ui/` | `AD-1`, `AD-4`, `AD-6`; `INV-4` | `OKR-1` |
| **E03 (`CAP-3`)** — Liturgia diária católica e deuterocanônicos PT | `src/domain/liturgy/`, `src/adapters/liturgy/`, `src/adapters/pd-local/`, `src/features/liturgy/`, `public/pd-bible/pt/` | `AD-1`, `AD-2`, `AD-3`, `AD-4`, `AD-5`; `INV-1` | `OKR-1`, `OKR-3`, `OKR-4` |
| **E04 (`CAP-4`)** — Explicação com IA (Bíblia e Liturgia) | `src/domain/ai/`, `src/adapters/openrouter/`, `src/adapters/gemini/`, `src/features/ai/` | `AD-1`, `AD-2`, `AD-5`, `AD-6`, `AD-7`; `INV-2`, `INV-3`, `INV-4`, `INV-5`, `INV-6` | `OKR-2`, `OKR-3`, `OKR-4` |

## Explicitly deferred decisions

| Decisão adiada | Dono | Gatilho para revisitar |
|---|---|---|
| **Lista curada de traduções (`pt`, `es`, `en`) e mapeamento de payloads de `Bible-API.com` e `helloao.org`** | `E01` | Validação ao vivo de `available_translations.json` (`helloao.org`) e endpoints da `bible-api.com` no início de `E01` |
| **Limites exatos de entradas/TTL do runtime cache Workbox e UX de atualização do Service Worker** | `E01` | Configuração concreta de `vite-plugin-pwa` em `E01` |
| **Escala de tamanhos de fonte (min/max/passo) e paleta de cores de fundo com contraste** | `E02` | Refinamento e design de `E02` |
| **Edição em domínio público dos deuterocanônicos PT e schema JSON em `public/pd-bible/pt/` (`OQ-1`)** | `E03` (com autor) | Refinamento de `E03` |
| **Fonte aberta do calendário/lecionário católico do Brasil e eventual JSON estático de build ou *Vercel Function* caso haja bloqueio CORS (`OQ-2`)** | `E03` | Refinamento de `E03` e teste real de CORS no navegador |
| **Mecânica do gesto de arrastar lateral entre leituras (CSS `scroll-snap` nativo vs. biblioteca de gestos)** | `E03` | Detalhamento técnico de `E03` |
| **Texto exato do prompt, `max_tokens`, parser das seções da `Explanation` e UX de seleção múltipla de versículos** | `E04` | Detalhamento técnico de `E04` |
| **Leitura lado a lado (ES/EN/PT) e favoritos locais** | `v1.1` | Pós-homologação da v1 |

## Open questions

Nenhuma pergunta arquitetural aberta permanece no nível da espinha dorsal (`OQ-3` do PRD foi resolvida em `AD-7` com deploy na Vercel no subdomínio gratuito `*.vercel.app`). As perguntas abertas herdadas do PRD permanecem atribuídas ao épico dono:

- **OQ-1 (herdada do PRD):** Edição em domínio público dos livros deuterocanônicos em PT e repositório-fonte — **quem responde:** `E03` + autor, no refinamento de `E03`.
- **OQ-2 (herdada do PRD):** Fonte aberta das referências do calendário/lecionário católico do Brasil e validação de CORS — **quem responde:** `E03`, no refinamento de `E03`.
