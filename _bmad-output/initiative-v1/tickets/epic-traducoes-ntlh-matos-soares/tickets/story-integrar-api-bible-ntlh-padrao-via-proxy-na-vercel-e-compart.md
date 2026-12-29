---
tracker_id: "36"
id: 2
type: story
title: "Integrar API.Bible (NTLH padrão) via proxy na Vercel e compartilhar o seletor de tradução na Liturgia Diária"
parent: epic-traducoes-ntlh-matos-soares
covers:
  - E05-REQ-05
  - E05-REQ-06
  - E05-REQ-07
  - E05-REQ-08
  - E05-REQ-09
  - E05-REQ-10
  - E05-REQ-11
  - E05-REQ-12
okrs:
  - OKR-1
  - OKR-3
  - OKR-4
invariants:
  - INV-1
  - INV-3
  - INV-4
context:
  - _bmad-output/initiative-v1/solution-design-api-bible-ntlh-e-matos-soares/solution-design-api-bible-ntlh-e-matos-soares.md
  - _bmad-output/initiative-v1/arch-spine-biblia-explicada-v1/arch-spine-biblia-explicada-v1.md
  - _bmad-output/initiative-v1/ux-system-biblia-explicada-v1/DESIGN.md
  - _bmad-output/initiative-v1/ux-system-biblia-explicada-v1/EXPERIENCE.md
  - _bmad-output/initiative-v1/ux-system-biblia-explicada-v1/mockups/key-screens-serena-moderna.html
  - _bmad-output/initiative-v1/tickets/epic-leitor-biblia-pwa/arch-epic-leitor-biblia-pwa/contract.yaml
  - _bmad-output/initiative-v1/tickets/epic-liturgia-diaria/arch-epic-liturgia-diaria/contract.yaml
after:
  - 1
  - epic-leitor-biblia-pwa
  - epic-liturgia-diaria
assignee: ""
refined: true
hitl: true
risk: high
remote: "https://github.com/edupereira027-maker/biblia-explicada/issues/36"
tracker_status: backlog
---

# Integrar API.Bible (NTLH padrão) via proxy na Vercel e compartilhar o seletor de tradução na Liturgia Diária

## Description

Sobre o provedor local e o cache atualizados em `5.1`, entrega o proxy stateless `/api/bible/*` (Vercel Function + middleware Vite), o adaptador `ApiBibleProvider` com **NTLH** padrão (promoção única de `blivre` + atribuição SBB) e o seletor de tradução compartilhado no cabeçalho da **Liturgia Diária** (base do catálogo usada por `5.3`). Uma pessoa rotaciona `API_BIBLE_KEY` na API.Bible, configura a variável server-side na Vercel e homologa no celular.

## Requirements

- **E05-REQ-05 — Proxy stateless seguro da API.Bible:** WHEN the client requests `/api/bible/*`, the stateless server proxy shall forward validated parameters with `API_BIBLE_KEY` server-side only.
- **E05-REQ-06 — Degradação silenciosa sem chave ou erro upstream:** IF `API_BIBLE_KEY` is absent or API.Bible fails with `429` or `5xx`, THEN the application shall continue serving open Bible translations without blocking.
- **E05-REQ-07 — Licenciamento e atribuição da API.Bible:** WHEN evaluating API.Bible translations, the domain license guard shall require `api-licensed` status with displayed publisher attribution while keeping open providers strictly open-licensed.
- **E05-REQ-08 — Catálogo com NTLH no topo e fontes abertas preservadas:** WHEN API.Bible is configured, the catalog service shall place NTLH first in Portuguese alongside `BLT`, `TB`, `TfTP`, and open translations.
- **E05-REQ-09 (OKR-1) — Padrão NTLH e promoção única local:** WHEN NTLH is available, the reader shall default new devices to NTLH via versioned local storage while promoting saved `blivre` defaults once.
- **E05-REQ-10 (OKR-1) — Seletor de tradução compartilhado na Liturgia Diária:** WHEN the user views the Liturgy screen, the app header shall provide the shared translation selector synced with the Bible tab.
- **E05-REQ-11 (OKR-3) — Fallback de tradução parcial na Liturgia:** IF a partial or NT-only translation lacks a liturgical reading book, THEN the liturgy service shall load it from the default full Portuguese translation.
- **E05-REQ-12 (OKR-4) — Roteamento Vercel e cache PWA do proxy:** WHEN serving `/api/bible/*` requests, Vercel rewrites and Workbox shall exclude API routes from SPA fallback using short-TTL caching for sub-500ms repeat loads.

## Invariants & Boundaries

- Binding invariants: `INV-1` (Licenciamento compatível de textos), `INV-3` (Zero segredos no repositório), `INV-4` (Dados apenas no aparelho)
- Must not change: Manter o filtro estrito de licenças abertas para `bible-api` e `helloao`, a persistência exclusivamente no aparelho (`AD-6`), o bypass de OAuth/OpenRouter no Workbox (`AD-5`), o roteamento direto de deuterocanônicos PT para Pe. Matos Soares (`5.1`) sem chamada HTTP desnecessária ao proxy e o layout mobile acessível (`>= 44px`).

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E05-REQ-05 | Chamadas válidas e inválidas a `/api/bible/translations`, `/books` e `/chapter` | Proxy aceita apenas rotas whitelisted com `bibleId`, `bookId` USFM e `chapter` (1–150) válidos, injeta `api-key` no servidor e rejeita parâmetros maliciosos (400) | Teste unitário/integração do handler proxy |
| E05-REQ-06 | `API_BIBLE_KEY` ausente ou upstream retornando `429`/`503` | `/api/bible/translations` retorna `{ configured: false, translations: [] }` (ou erro tratado) e app segue operando em `bible-api:blivre` e fontes abertas | Teste negativo automatizado + E2E |
| E05-REQ-07 | Tradução da API.Bible sem copyright vs. NTLH com copyright SBB; tradução `helloao` com licença restritiva | Apenas `api-bible` aceita `api-licensed` exibindo atribuição SBB no rodapé; `bible-api`/`helloao` seguem fail-closed | Teste unitário de domínio + UI |
| E05-REQ-08 | Catálogo carregado com API.Bible ativa | NTLH aparece no topo de Português; `BLT`, `TB`, `TfTP`, `bible-api` e `helloao` seguem listadas e selecionáveis | Teste unitário de catálogo + E2E |
| E05-REQ-09 (OKR-1) | Aparelho novo vs. aparelho com `bible-api:blivre` salvo vs. aparelho com escolha posterior do usuário | Novo abre em NTLH; `blivre` salvo promove 1 vez gravando flag versionada; troca manual posterior é preservada nas duas abas | Teste unitário + E2E |
| E05-REQ-10 (OKR-1) | Usuário na aba Liturgia toca na pílula de tradução no cabeçalho e muda tradução | Seletor de traduções abre pela Liturgia, aplica a tradução nas leituras e sincroniza com a aba Bíblia com área clicável ≥ 44×44px | Teste de componente + E2E mobile |
| E05-REQ-11 (OKR-3) | Usuário seleciona tradução parcial (`nt-only` como `BLT` ou acervo deuterocanônico de 7 livros) e abre Liturgia com leitura ausente nessa fonte | Serviço faz fallback da leitura faltante para a tradução PT completa padrão (NTLH se ativa, senão `bible-api:blivre`) sem quebrar o dia litúrgico | Teste unitário de serviço + E2E |
| E05-REQ-12 (OKR-4) | Requisições `/api/bible/*` na Vercel/Workbox e recarga repetida de capítulo NTLH | Rewrite SPA não intercepta `/api/*`, Workbox aplica `NetworkFirst` curto (capítulos) / `SWR` (metadados) e releitura fica ≤ 500ms | Teste de configuração + validação na Vercel |

Verify: Após rotacionar e configurar `API_BIBLE_KEY` na Vercel, abrir o app no celular e confirmar NTLH padrão com atribuição SBB na Bíblia e na Liturgia, troca de tradução pelo cabeçalho da Liturgia, fallback de dia deuterocanônico para Pe. Matos Soares e reversão silenciosa para `bible-api:blivre` ao remover a variável.

## References

- parent — _bmad-output/initiative-v1/tickets/epic-traducoes-ntlh-matos-soares/epic-traducoes-ntlh-matos-soares.md, section Requirements
- solution-design — _bmad-output/initiative-v1/solution-design-api-bible-ntlh-e-matos-soares/solution-design-api-bible-ntlh-e-matos-soares.md, sections Proposed solution, Integration and data flows, Operational and security posture, Rollout and risks
- architecture — _bmad-output/initiative-v1/arch-spine-biblia-explicada-v1/arch-spine-biblia-explicada-v1.md, sections Invariants and decisions (AD-1, AD-2, AD-5, AD-6, AD-7)
- design — _bmad-output/initiative-v1/ux-system-biblia-explicada-v1/DESIGN.md, section Components
- design — _bmad-output/initiative-v1/ux-system-biblia-explicada-v1/EXPERIENCE.md#component-patterns
- design — _bmad-output/initiative-v1/ux-system-biblia-explicada-v1/EXPERIENCE.md#state-patterns
- design — _bmad-output/initiative-v1/ux-system-biblia-explicada-v1/mockups/key-screens-serena-moderna.html
- architecture — _bmad-output/initiative-v1/tickets/epic-leitor-biblia-pwa/arch-epic-leitor-biblia-pwa/contract.yaml
- architecture — _bmad-output/initiative-v1/tickets/epic-liturgia-diaria/arch-epic-liturgia-diaria/contract.yaml

## Notes

- HITL steps: (1) Gerar nova `API_BIBLE_KEY` no painel da API.Bible e revogar a chave anterior exposta no chat; (2) Configurar `API_BIBLE_KEY` (sem prefixo `VITE_`) nas variáveis de ambiente da Vercel; (3) Validar no celular da família (Bíblia NTLH, Liturgia NTLH + dia deuterocanônico em Matos Soares, e comportamento sem chave).
- Extra check (high risk): Inspecionar o bundle gerado de produção (`dist/`), o diff Git e `.env.example` (garantindo `API_BIBLE_KEY=` vazio e ausência total da chave no cliente/repositório — `INV-3`), e validar o parser de capítulos da API.Bible com fixtures reais cobrindo Salmo 119, João 3 e Gênesis 1 (subtítulos, versículos combinados e quebras poéticas) protegendo `INV-6`.
- Decision (2026-12-29): Aprovado `plan_checkpoint` antes da implementação por envolver primeira Vercel Function (`AD-1`), segredo server-side (`INV-3`), regras de licença (`INV-1`) e configuração de rewrites/Workbox.
- Decision (2026-12-29): Fallback da Liturgia (`E05-REQ-11`) generalizado para qualquer tradução parcial (`nt-only` ou deuterocanônica de 7 livros) quando faltar o livro da leitura.
