---
tracker_id: "34"
remote: "https://github.com/edupereira027-maker/biblia-explicada/issues/34"
type: epic
title: "E05: Traduções em português atual (API.Bible NTLH e Pe. Matos Soares)"
parent: initiative-v1
covers:
  - CAP-5
okrs:
  - OKR-1
  - OKR-3
  - OKR-4
invariants:
  - INV-1
  - INV-3
  - INV-4
sources:
  - _bmad-output/initiative-v1/initiative-v1.md
  - _bmad-output/initiative-v1/solution-design-api-bible-ntlh-e-matos-soares/solution-design-api-bible-ntlh-e-matos-soares.md
companions:
  - _bmad-output/initiative-v1/solution-design-api-bible-ntlh-e-matos-soares/solution-design-api-bible-ntlh-e-matos-soares.md
  - _bmad-output/initiative-v1/arch-spine-biblia-explicada-v1/arch-spine-biblia-explicada-v1.md
  - _bmad-output/initiative-v1/ux-system-biblia-explicada-v1/DESIGN.md
  - _bmad-output/initiative-v1/ux-system-biblia-explicada-v1/EXPERIENCE.md
  - _bmad-output/initiative-v1/ux-system-biblia-explicada-v1/mockups/key-screens-serena-moderna.html
  - _bmad-output/initiative-v1/tickets/epic-leitor-biblia-pwa/arch-epic-leitor-biblia-pwa/contract.yaml
  - _bmad-output/initiative-v1/tickets/epic-liturgia-diaria/arch-epic-liturgia-diaria/contract.yaml
after:
  - epic-leitor-biblia-pwa
  - epic-liturgia-diaria
refined: true
risk: high
---

# E05: Traduções em português atual (API.Bible NTLH e Pe. Matos Soares)

## Description

Evoluir a leitura bíblica e litúrgica da [iniciativa v1](../../initiative-v1.md) para português atual conforme o [Design de Solução](../../solution-design-api-bible-ntlh-e-matos-soares/solution-design-api-bible-ntlh-e-matos-soares.md): substituir o acervo deuterocanônico local da Bíblia Figueiredo (séc. XVIII) por **Pe. Matos Soares (1956, Novo Acordo Ortográfico)** em domínio público/`CC0`, integrar a **API.Bible** (`NTLH` padrão, mais `BLT`, `TB`, `TfTP`) via proxy stateless seguro na Vercel (`/api/bible/*`) e middleware Vite em dev, compartilhar o seletor de tradução no cabeçalho da **Liturgia Diária** e expor o acervo deuterocanônico local de Pe. Matos Soares também no leitor da **Bíblia**.

## Outcome

O usuário lê a Bíblia e a Liturgia Diária em português fluido (`NTLH` nos 66 livros e `Pe. Matos Soares 1956` nos 7 deuterocanônicos) sem configurar chaves no celular, alterna traduções diretamente nas duas abas em ≤ 3s (≤ 500ms em cache) e lê os 7 livros deuterocanônicos offline na Bíblia, mantendo degradação silenciosa para fontes abertas em deploys sem `API_BIBLE_KEY` (`OKR-1`, `OKR-3`, `OKR-4`).

## OKRs

| ID | Measure | Baseline | Passable | Good | Excellent | How Measured | Owning Stories |
| --- | --- | --- | --- | --- | --- | --- | --- |
| OKR-1 — Conforto de leitura | Legibilidade e fluidez no celular (fonte, cor de fundo, leitura de capítulo e arrastar entre leituras da liturgia) | Bíblia Livre (`blivre`) + Figueiredo séc. XVIII; seletor ausente na Liturgia | Leitura sem zoom manual nem quebra de layout em 100% dos fluxos testados (capítulo e liturgia) | Ajuste de fonte e fundo aplica na hora em Bíblia e liturgia; arrastar entre leituras é fluido sem travar | Experiência percebida pelo autor como igual ou superior ao app Canção Nova para leitura diária | Checklist manual do autor no celular com capítulos NTLH/Matos Soares e 1 dia de liturgia | 5.1, 5.2, 5.3 |
| OKR-3 — Explicações da liturgia diária | Cobertura de explicação para cada leitura do dia (1ª leitura, salmo, 2ª leitura quando houver, evangelho) | Deuterocanônicos em Figueiredo séc. XVIII e tradução fixa na Liturgia | Todas as leituras disponíveis no dia geram explicação individual com 1 toque | Explicação contextualiza cada leitura (1ª, salmo, 2ª e evangelho) no formato simples e aplicação prática | Cobertura completa inclusive em domingos/solenidades (com 2ª leitura) e livros deuterocanônicos | Teste manual do autor em dia comum, domingo e data deuterocanônica com NTLH + Matos Soares | 5.1, 5.2 |
| OKR-4 — Tempo de resposta | Tempo para carregar uma leitura/liturgia e tempo para receber a explicação de IA | Cache `pd-bible-pt-v1` (Figueiredo); sem proxy `/api/bible/*` | Leitura/liturgia carrega em ≤ 3s; explicação de IA responde (ou inicia exibição) em ≤ 15s | Leitura/liturgia em ≤ 1,5s; explicação em ≤ 8s com aviso claro de carregamento | Troca de capítulo/leitura em ≤ 500ms (cache local); explicação com texto aparecendo em ≤ 3s | Medição manual/DevTools em rede 4G e Wi-Fi com proxy CDN/Workbox | 5.1, 5.2 |

## Invariants

- **INV-1 — Licenciamento compatível de textos:** The application shall display only Bible and liturgical texts from public-domain, openly licensed, or officially licensed non-commercial API sources with attribution.
- **INV-3 — Zero segredos no repositório:** The repository shall contain zero API keys, user tokens, or private credentials.
- **INV-4 — Dados apenas no aparelho:** The application shall store Reading Preferences and the User AI Session exclusively on the user device.

## Requirements

- **E05-REQ-01 (OKR-1) — Acervo local Pe. Matos Soares (1956):** The local public-domain provider shall serve the seven Portuguese deuterocanonical books from Pe. Matos Soares (1956) JSON files under lazy loading.
- **E05-REQ-02 (OKR-3) — Fallback litúrgico em Pe. Matos Soares:** IF a Portuguese liturgical reading uses a deuterocanonical book, THEN the liturgy service shall load Pe. Matos Soares (1956) locally with attribution.
- **E05-REQ-03 (OKR-4) — Cache PWA versionado do acervo local:** WHEN the service worker caches local deuterocanonical JSON files, the service worker shall store them in the versioned `pd-bible-pt-v2` cache.
- **E05-REQ-04 — Validação de integridade do acervo deuterocanônico:** IF a local deuterocanonical book asset fails schema or verse validation, THEN the local provider shall reject it with an explicit error.
- **E05-REQ-05 — Proxy stateless seguro da API.Bible:** WHEN the client requests `/api/bible/*`, the stateless server proxy shall forward validated parameters with `API_BIBLE_KEY` server-side only.
- **E05-REQ-06 — Degradação silenciosa sem chave ou erro upstream:** IF `API_BIBLE_KEY` is absent or API.Bible fails with `429` or `5xx`, THEN the application shall continue serving open Bible translations without blocking.
- **E05-REQ-07 — Licenciamento e atribuição da API.Bible:** WHEN evaluating API.Bible translations, the domain license guard shall require `api-licensed` status with displayed publisher attribution while keeping open providers strictly open-licensed.
- **E05-REQ-08 — Catálogo com NTLH no topo e fontes abertas preservadas:** WHEN API.Bible is configured, the catalog service shall place NTLH first in Portuguese alongside `BLT`, `TB`, `TfTP`, and open translations.
- **E05-REQ-09 (OKR-1) — Padrão NTLH e promoção única local:** WHEN NTLH is available, the reader shall default new devices to NTLH via versioned local storage while promoting saved `blivre` defaults once.
- **E05-REQ-10 (OKR-1) — Seletor de tradução compartilhado na Liturgia Diária:** WHEN the user views the Liturgy screen, the app header shall provide the shared translation selector synced with the Bible tab.
- **E05-REQ-11 (OKR-3) — Fallback de tradução parcial na Liturgia:** IF a partial or NT-only translation lacks a liturgical reading book, THEN the liturgy service shall load it from the default full Portuguese translation.
- **E05-REQ-12 (OKR-4) — Roteamento Vercel e cache PWA do proxy:** WHEN serving `/api/bible/*` requests, Vercel rewrites and Workbox shall exclude API routes from SPA fallback using short-TTL caching for sub-500ms repeat loads.
- **E05-REQ-13 — Seleção da fonte deuterocanônica local na Bíblia:** WHEN the user opens the Bible translation selector, the catalog service shall list Pe. Matos Soares (1956) as a selectable Portuguese local source.
- **E05-REQ-14 — Escopo de livros da fonte deuterocanônica:** WHEN the user selects Pe. Matos Soares (1956) in the Bible reader, the reference selector shall display only its seven deuterocanonical books.
- **E05-REQ-15 (OKR-1) — Leitura local sem chamada externa:** WHEN the user opens a Pe. Matos Soares (1956) chapter in the Bible reader, the local provider shall render verses without external network requests.

## Story Coverage Matrix

| Story | Chunky Vertical Slice | Requirements Covered | Binding Invariants | OKRs Moved |
| --- | --- | --- | --- | --- |
| **5.1** | Substituir o acervo deuterocanônico local por Pe. Matos Soares (1956) | E05-REQ-01, E05-REQ-02, E05-REQ-03, E05-REQ-04 | INV-1 | OKR-1, OKR-3, OKR-4 |
| **5.2** | Integrar API.Bible (NTLH padrão) via proxy na Vercel e compartilhar o seletor de tradução na Liturgia Diária | E05-REQ-05, E05-REQ-06, E05-REQ-07, E05-REQ-08, E05-REQ-09, E05-REQ-10, E05-REQ-11, E05-REQ-12 | INV-1, INV-3, INV-4 | OKR-1, OKR-3, OKR-4 |
| **5.3** | Expor o acervo deuterocanônico Pe. Matos Soares (1956) no leitor da Bíblia | E05-REQ-13, E05-REQ-14, E05-REQ-15 | INV-1 | OKR-1 |

## Done when

- Os 7 livros deuterocanônicos (`TOB`, `JDT`, `WIS`, `SIR`, `BAR`, `1MA`, `2MA`) carregam sob lazy-load a partir de **Pe. Matos Soares (1956)** com atribuição, cache `pd-bible-pt-v2` e recortes litúrgicos validados (`OKR-1`, `OKR-3`, `OKR-4`, `INV-1`).
- No deploy da Vercel com `API_BIBLE_KEY` rotacionada e configurada no servidor (`INV-3`), novos aparelhos e aparelhos promovidos de `bible-api:blivre` abrem em **NTLH** (com atribuição SBB) na Bíblia e na Liturgia Diária, mantendo `BLT`, `TB`, `TfTP` e fontes abertas disponíveis e sub-500ms em cache repetido (`OKR-1`, `OKR-4`, `INV-1`, `INV-4`).
- O cabeçalho da Liturgia Diária exibe o seletor de tradução compartilhado com a Bíblia, fazendo fallback automático para tradução PT completa quando uma tradução parcial (`nt-only` ou deuterocanônica) não contém o livro da leitura e para `Pe. Matos Soares` nos 7 deuterocanônicos (`OKR-1`, `OKR-3`).
- Sem `API_BIBLE_KEY` configurada (ou em `429`/`5xx`), o app degrada silenciosamente para `bible-api:blivre` e fontes abertas sem erro bloqueante (`INV-1`, `INV-3`).
- No leitor da Bíblia, o usuário consegue escolher **Pe. Matos Soares (1956)** no seletor de traduções, ver apenas os 7 livros deuterocanônicos e ler qualquer capítulo offline sem requisições externas (`OKR-1`, `INV-1`).
- `npm run typecheck`, `npm run lint`, `npm test`, `npm run build` e testes E2E Playwright passam limpos.

## Boundaries

- Non-goal: Scraping da Canção Nova/CNBB ou embutir textos com direitos autorais (NTLH, NVI, Ave Maria, Lecionário CNBB) no repositório Git.
- Non-goal: Contas de usuário, login, banco de dados no servidor ou uso comercial sobre o plano gratuito não comercial da API.Bible.
- Non-goal: Alterar as regras do calendário litúrgico brasileiro (`LocalOrdoLiturgyProvider`), apenas a tradução textual usada para resolver as leituras.
- Touch point: API.Bible (`rest.api.bible`) via proxy stateless `/api/bible/*` — traduções PT licenciadas (`NTLH`, `BLT`, `TB`, `TfTP`); owner: `epic-traducoes-ntlh-matos-soares`.
- Touch point: Acervo estático local em `public/pd-bible/pt/` (Pe. Matos Soares 1956, domínio público/`CC0`) sob lazy-load (`AD-3`); owner: `epic-traducoes-ntlh-matos-soares`.

## References

- parent — _bmad-output/initiative-v1/initiative-v1.md, section Capabilities
- solution-design — _bmad-output/initiative-v1/solution-design-api-bible-ntlh-e-matos-soares/solution-design-api-bible-ntlh-e-matos-soares.md, sections Proposed solution, Integration and data flows, Operational and security posture, Rollout and risks
- architecture — _bmad-output/initiative-v1/arch-spine-biblia-explicada-v1/arch-spine-biblia-explicada-v1.md, sections Invariants and decisions (AD-1..AD-7)
- architecture — _bmad-output/initiative-v1/tickets/epic-leitor-biblia-pwa/arch-epic-leitor-biblia-pwa/contract.yaml
- architecture — _bmad-output/initiative-v1/tickets/epic-liturgia-diaria/arch-epic-liturgia-diaria/contract.yaml
- design — _bmad-output/initiative-v1/ux-system-biblia-explicada-v1/DESIGN.md, sections Colors, Typography, Components
- design — _bmad-output/initiative-v1/ux-system-biblia-explicada-v1/EXPERIENCE.md#component-patterns
- design — _bmad-output/initiative-v1/ux-system-biblia-explicada-v1/EXPERIENCE.md#state-patterns
- design — _bmad-output/initiative-v1/ux-system-biblia-explicada-v1/mockups/key-screens-serena-moderna.html

## Notes

- Decision (2026-12-29): `prd-epic` e `ux-epic` dispensados para `E05` — uso pessoal/familiar aprovado pelo autor e todo o desenho técnico, visual e de fluxo está fechado no `solution-design-api-bible-ntlh-e-matos-soares.md`.
- Decision (2026-12-29): Fatiamento aprovado em trilha única sequencial (`5.1 → 5.2 → 5.3`), com `plan_checkpoint` e `hitl: true` em `5.2` (rotação de `API_BIBLE_KEY`, configuração server-side na Vercel e homologação no celular), e promoção do item de backlog deuterocanônico como `5.3`.
- Decision (2026-12-29): `5.2` depende de `5.1` porque ambas alteram `LiturgyService` e `pwa-config.ts`; `5.3` depende de `5.1` (provedor Pe. Matos Soares 1956) e `5.2` (catálogo atualizado com API.Bible e seletor compartilhado).
- Decision (2026-12-29): Na Liturgia Diária, qualquer tradução parcial (`nt-only` ou acervo deuterocanônico de 7 livros) faz fallback automático para a tradução PT completa padrão (`NTLH` se ativa, senão `bible-api:blivre`) sempre que faltar o livro da leitura (`E05-REQ-11`).
- Extra check (high risk): Herda de `5.2` a auditoria do bundle de produção (`dist/`), diff Git e `.env.example` garantindo zero exposição de `API_BIBLE_KEY` (`INV-3`), mais validação do parser da API.Bible com fixtures reais de Salmo 119, João 3 e Gênesis 1 (`INV-6`).
