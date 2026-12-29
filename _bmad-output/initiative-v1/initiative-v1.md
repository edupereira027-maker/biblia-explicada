---
tracker_id: "1"
remote: "https://github.com/edupereira027-maker/biblia-explicada/milestone/1"
type: initiative
title: "Bíblia Explicada — v1"
okrs:
  - OKR-1
  - OKR-2
  - OKR-3
  - OKR-4
sources:
  - _bmad-output/initiative-v1/prd-biblia-explicada-v1/prd-biblia-explicada-v1.md
  - _bmad-output/initiative-v1/prototype-plan-biblia-explicada/prototype-plan-biblia-explicada.md
  - _bmad-output/initiative-v1/solution-design-api-bible-ntlh-e-matos-soares/solution-design-api-bible-ntlh-e-matos-soares.md
companions:
  - _bmad-output/initiative-v1/prd-biblia-explicada-v1/prd-biblia-explicada-v1.md
  - _bmad-output/initiative-v1/arch-spine-biblia-explicada-v1/arch-spine-biblia-explicada-v1.md
  - _bmad-output/initiative-v1/ux-system-biblia-explicada-v1/ux-system-biblia-explicada-v1.md
  - _bmad-output/initiative-v1/ux-system-biblia-explicada-v1/DESIGN.md
  - _bmad-output/initiative-v1/ux-system-biblia-explicada-v1/EXPERIENCE.md
  - _bmad-output/initiative-v1/solution-design-api-bible-ntlh-e-matos-soares/solution-design-api-bible-ntlh-e-matos-soares.md
status: in-progress
risk: medium
---

# Bíblia Explicada — v1

## Description

Construir do zero, com qualidade e testes, o aplicativo web open source e instalável no celular (PWA) para leitura da Bíblia em traduções gratuitas e abertas (PT, ES, EN), acompanhamento da liturgia diária católica com preferências visuais salvas no aparelho e explicações com IA em linguagem simples e aplicação prática via conta gratuita do próprio usuário ou fallback sem login. Baseado no [PRD v1](prd-biblia-explicada-v1/prd-biblia-explicada-v1.md) e nos aprendizados validados (`proven`) do [plano do protótipo](prototype-plan-biblia-explicada/prototype-plan-biblia-explicada.md), cujo código foi descartado.

## Outcome

Católicos que acompanham a missa diária e cristãos em geral leem a Bíblia em PT, ES e EN e a liturgia diária com conforto visual no celular e obtêm explicações precisas e práticas em ≤ 15s sem assinatura nem chave de API centralizada (`OKR-1` a `OKR-4`).

## OKRs

| ID | Measure | Baseline | Passable | Good | Excellent | How Measured | Owning Children |
| --- | --- | --- | --- | --- | --- | --- | --- |
| OKR-1 — Conforto de leitura | Legibilidade e fluidez no celular (fonte, cor de fundo, leitura de capítulo e arrastar entre leituras da liturgia) | Não existe (protótipo descartado) | Leitura sem zoom manual nem quebra de layout em 100% dos fluxos testados (capítulo e liturgia) | Ajuste de fonte e fundo aplica na hora em Bíblia e liturgia; arrastar entre leituras é fluido sem travar | Experiência percebida pelo autor como igual ou superior ao app Canção Nova para leitura diária | Checklist manual do autor no celular com 3 capítulos e 1 dia de liturgia na homologação da v1 | E01, E02, E03, E05 |
| OKR-2 — Qualidade das explicações bíblicas | Precisão e aderência da explicação ao trecho pedido (1 versículo, vários versículos juntos ou capítulo inteiro) | Validado só para 1 versículo/capítulo no protótipo | 100% das explicações testadas correspondem ao trecho selecionado e trazem "Em linguagem simples" e "Como aplicar hoje" | ≥ 90% das explicações julgadas corretas e úteis pelo autor sem refazer o pedido | Explicações coerentes, sem inventar referências, mantendo contexto mesmo em trechos longos | Teste manual do autor em ≥ 10 pedidos variados (1 versículo, bloco de versículos e capítulo) na homologação da v1 | E04 |
| OKR-3 — Explicações da liturgia diária | Cobertura de explicação para cada leitura do dia (1ª leitura, salmo, 2ª leitura quando houver, evangelho) | Não existe | Todas as leituras disponíveis no dia geram explicação individual com 1 toque | Explicação contextualiza cada leitura (1ª, salmo, 2ª e evangelho) no formato simples e aplicação prática | Cobertura completa inclusive em domingos/solenidades (com 2ª leitura) e livros deuterocanônicos | Teste manual do autor em 1 dia comum e 1 domingo na homologação da v1 | E03, E04, E05 |
| OKR-4 — Tempo de resposta | Tempo para carregar uma leitura/liturgia e tempo para receber a explicação de IA | Não medido | Leitura/liturgia carrega em ≤ 3s; explicação de IA responde (ou inicia exibição) em ≤ 15s | Leitura/liturgia em ≤ 1,5s; explicação em ≤ 8s com aviso claro de carregamento | Troca de capítulo/leitura em ≤ 500ms (cache local); explicação com texto aparecendo em ≤ 3s | Medição manual/DevTools em rede 4G e Wi-Fi durante o teste de aprovação da v1 | E01, E03, E04, E05 |

Contra-métricas: 0 falhas bloqueantes sem saída clara (fallback "Abrir no Gemini" funciona em 100% dos casos de erro 429 ou ausência de sessão); 0 explicações inventam versículos ausentes do trecho enviado.

## Capabilities

| ID | Capability / Workstream | Owning Children | OKRs Moved |
| --- | --- | --- | --- |
| CAP-1 | Leitura bíblica multilíngue (PT, ES, EN) em fontes abertas (Bible-API.com e `helloao.org`) e PWA instalável na tela inicial | E01 | OKR-1, OKR-4 |
| CAP-2 | Preferências visuais de leitura (tamanho de fonte e cor de fundo) salvas somente no aparelho e aplicadas na Bíblia e na liturgia | E02 | OKR-1 |
| CAP-3 | Liturgia diária católica (formato Canção Nova) com navegação por arrastar lateral entre leituras, calendário público e acervo deuterocanônico PT em domínio público | E03 | OKR-1, OKR-3, OKR-4 |
| CAP-4 | Explicação com IA ("Em linguagem simples" e "Como aplicar hoje") para 1 versículo, bloco de versículos, capítulo inteiro e cada leitura da liturgia via OpenRouter OAuth PKCE (`:free`) ou fallback sem login "Abrir no Gemini" | E04 | OKR-2, OKR-3, OKR-4 |
| CAP-5 | Traduções em português atual com NTLH padrão via proxy stateless da API.Bible, seletor compartilhado na Liturgia Diária e acervo deuterocanônico Pe. Matos Soares (1956) na Liturgia e no leitor da Bíblia | E05 | OKR-1, OKR-3, OKR-4 |

Sequência de épicos: `E01` (Leitor da Bíblia multilíngue e base PWA) → `E02` (Preferências de leitura) → `E03` (Liturgia diária católica) → `E04` (Explicar com IA — Bíblia e Liturgia) → `E05` (Traduções em português atual: API.Bible NTLH e Pe. Matos Soares).

## Invariants

- **INV-1 — Licenciamento compatível de textos:** The application shall display only Bible and liturgical texts from public-domain, openly licensed, or officially licensed non-commercial API sources with attribution.
- **INV-2 — Zero chave de IA do projeto:** The application shall never embed or require a centralized project AI API key.
- **INV-3 — Zero segredos no repositório:** The repository shall contain zero API keys, user tokens, or private credentials.
- **INV-4 — Dados apenas no aparelho:** The application shall store Reading Preferences and the User AI Session exclusively on the user device.
- **INV-5 — Saída sem login na IA:** IF the User AI Session is absent or fails, THEN the application shall offer the Gemini Web Fallback with the prepared prompt.
- **INV-6 — Fidelidade ao trecho selecionado:** The application shall send the exact selected Passage text to the AI provider and cite no external text as selected.

## Done when

- O autor instala a PWA no celular e lê 3 capítulos (em PT, ES e EN) e 1 dia de liturgia sem zoom manual nem quebra de layout, com fonte e cor de fundo persistidos localmente (`OKR-1`, `INV-4`).
- Leitura bíblica e liturgia diária carregam em ≤ 3s e explicações de IA respondem (ou iniciam exibição) em ≤ 15s em rede 4G e Wi-Fi (`OKR-4`).
- Em ≥ 10 pedidos variados na Bíblia (1 versículo, bloco de versículos e capítulo inteiro), 100% das explicações correspondem ao trecho enviado com "Em linguagem simples" e "Como aplicar hoje", sem inventar versículos (`OKR-2`, `INV-6`).
- Em 1 dia comum e 1 domingo (com 2ª leitura e cobertura de deuterocanônicos em PT), o usuário arrasta entre todas as leituras da liturgia e gera explicação individual com 1 toque (`OKR-3`, `INV-1`).
- Em 100% dos casos sem sessão OpenRouter ou com erro 429, o fallback "Abrir no Gemini" funciona sem chave de IA centralizada nem segredos no repositório (`INV-2`, `INV-3`, `INV-5`).
- No deploy pessoal com `API_BIBLE_KEY` server-side configurada, Bíblia e Liturgia Diária abrem em NTLH com atribuição SBB, seletor de tradução compartilhado entre as abas e cobertura deuterocanônica em Pe. Matos Soares (1956) tanto no fallback da Liturgia quanto como fonte local selecionável na Bíblia; sem a chave, o app degrada silenciosamente para `bible-api:blivre` (`OKR-1`, `OKR-3`, `OKR-4`, `INV-1`, `INV-3`, `INV-4`).

## Boundaries

- Non-goal (adiado para v1.1): Leitura lado a lado de duas traduções em idiomas diferentes (ES x PT, EN x PT, ES x EN) e favoritos locais de versículo ou capítulo.
- Non-goal (versões futuras): App nativo Android/iOS, sincronização ou backup em nuvem, busca por palavra na Bíblia, anotações pessoais, leitura em áudio e modo offline completo.
- Non-goal (nunca): Embutir ou redistribuir textos bíblicos ou litúrgicos sem licença aberta ou domínio público no repositório Git (CNBB, Ave Maria, NVI, NTLH, ARA), fazer scraping de sites litúrgicos, usar a API.Bible para fins comerciais, exigir chave de IA paga centralizada ou coletar/armazenar dados pessoais do usuário em servidor próprio.
- Touch point: Bible-API.com — requisições REST de capítulos em traduções abertas; owner: E01.
- Touch point: Free Use Bible API (`bible.helloao.org`) — catálogo (`por`, `spa`, `eng`), livros e capítulos em JSON; owner: E01.
- Touch point: API.Bible (`rest.api.bible`) via proxy stateless `/api/bible/*` — traduções PT licenciadas não comerciais (`NTLH`, `BLT`, `TB`, `TfTP`) com `API_BIBLE_KEY` server-side, atribuição obrigatória e degradação silenciosa sem chave; owner: E05.
- Touch point: Acervo local em domínio público — texto estático dos 7 livros deuterocanônicos em PT (Pe. Matos Soares 1956, domínio público/`CC0`) servido sob lazy-load junto ao app; owner: E03 / E05.
- Touch point: Fonte aberta de Calendário/Lecionário Católico — referências das leituras por data sem texto protegido; owner: E03.
- Touch point: OpenRouter (OAuth PKCE + Chat API `:free`) — autenticação do usuário e geração de explicações; owner: E04.
- Touch point: Gemini Web Fallback (`gemini.google.com/app`) — prompt pronto copiado para a área de transferência sem login; owner: E04.

## References

- prd — _bmad-output/initiative-v1/prd-biblia-explicada-v1/prd-biblia-explicada-v1.md, sections OKRs, Invariants, Capabilities Matrix, Epic map, Deferred decisions and risks
- prototype-plan — _bmad-output/initiative-v1/prototype-plan-biblia-explicada/prototype-plan-biblia-explicada.md, sections Decisions, Outcome
- architecture — _bmad-output/initiative-v1/arch-spine-biblia-explicada-v1/arch-spine-biblia-explicada-v1.md, sections Invariants and decisions (AD-1..AD-7), Stack, Contract index, Capability map
- design — _bmad-output/initiative-v1/ux-system-biblia-explicada-v1/ux-system-biblia-explicada-v1.md, sections Visual identity and tokens, Information architecture, Key system flows
- design — _bmad-output/initiative-v1/ux-system-biblia-explicada-v1/DESIGN.md, sections Visual tokens and Components
- design — _bmad-output/initiative-v1/ux-system-biblia-explicada-v1/EXPERIENCE.md, sections Information architecture, Component patterns, State patterns, Key flows
- solution-design — _bmad-output/initiative-v1/solution-design-api-bible-ntlh-e-matos-soares/solution-design-api-bible-ntlh-e-matos-soares.md, sections Proposed solution, Integration and data flows, Operational and security posture, Rollout and risks
- policy — AGENTS.md, section Policy

## Notes

- Decision (2026-12-21): Protótipo validado (`proven`) para Bible-API.com, `helloao.org`, OpenRouter OAuth PKCE e fallback Gemini; código do protótipo descartado para construção limpa da v1 do zero com qualidade e testes.
- Decision (2026-12-21): Fatiamento da iniciativa aprovado verbatim a partir do Epic Map do PRD em 4 épicos sequenciais (`E01` → `E02` → `E03` → `E04`): `epic-leitor-biblia-pwa`, `epic-preferencias-leitura`, `epic-liturgia-diaria` e `epic-explicar-com-ia`.
- Decision (2026-12-21): `OQ-3` resolvida em `AD-7` (`arch-spine`): hospedagem estática da PWA na Vercel na raiz (`/`, `*.vercel.app` com HTTPS e rewrite SPA `vercel.json`) garantindo escopo do Service Worker e callback fixo do OpenRouter OAuth PKCE.
- Decision (2026-12-21): Adotados `arch-spine-biblia-explicada-v1.md` (`AD-1`–`AD-7`, React 19 + Vite 8 + TypeScript + Tailwind v4 + Workbox + Vitest/Playwright) e `ux-system-biblia-explicada-v1.md` (direção Serena Moderna, tema Noturno padrão, `DESIGN.md`, `EXPERIENCE.md` e mockup promovido) como contratos parceiros da iniciativa.
- Decision (2026-12-23): `OQ-1` resolvida em `E03` (`AD-13`) — adotada a edição **Bíblia Figueiredo (Toma e Lê)** (`revinsoftware/biblia-figueiredo`, `CC-BY-4.0`) em `public/pd-bible/pt/{BOOK_ID}.json` sob lazy-load com atribuição obrigatória.
- Decision (2026-12-23): `OQ-2` resolvida em `E03` (`AD-12`) — adotado motor local determinístico do Ordo + tabelas estáticas de citações USFM do Lecionário (`LocalOrdoLiturgyProvider`) como fonte primária, mantendo a porta `LiturgyProvider` extensível.
- Decision (2026-12-29): Conciliado diretamente na iniciativa o [Design de Solução — API.Bible (NTLH) e Pe. Matos Soares](solution-design-api-bible-ntlh-e-matos-soares/solution-design-api-bible-ntlh-e-matos-soares.md), reabrindo `initiative-v1` para incluir `E05` (`epic-traducoes-ntlh-matos-soares`, `CAP-5`) sem reescrever `E01`–`E04`; `PRD v1` e `EXPERIENCE.md` permanecem como baseline histórica da v1.
- Decision (2026-12-29): Emenda controlada ao `INV-1`, `AD-1`, `AD-13` e `EXPERIENCE.md` aprovada pelo autor para uso pessoal/familiar: (1) `INV-1` permite APIs oficialmente licenciadas não comerciais (`rest.api.bible`) com atribuição obrigatória sem embutir texto protegido no Git; (2) `AD-1` admite proxy serverless stateless `/api/bible/*` na Vercel (e middleware dev no Vite) degradando para modo estático sem `API_BIBLE_KEY`; (3) `AD-13` substitui Figueiredo por **Pe. Matos Soares (1956, Novo Acordo Ortográfico)** em domínio público/`CC0` sob lazy-load (`AD-3`); (4) cabeçalho da Liturgia Diária compartilha a pílula de tradução e o `TranslationSheet` da Bíblia.
- Decision (2026-12-29): Item anteriormente estacionado em `_bmad-output/backlog/story-acervo-deuterocanonico-como-terceira-fonte-biblica.md` promovido para `E05` como História `5.3` (expor Pe. Matos Soares 1956 como fonte local deuterocanônica no leitor da Bíblia sob `AD-3`).
