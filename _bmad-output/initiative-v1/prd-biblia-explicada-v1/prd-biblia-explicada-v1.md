---
title: "PRD — Bíblia Explicada v1"
template: prd
version: 1.5.0
status: final
created: "2026-12-21"
updated: "2026-12-21"
sources:
  - _bmad-output/initiative-v1/prototype-plan-biblia-explicada/prototype-plan-biblia-explicada.md
  - _bmad-output/initiative-v1/plan-prototype-biblia-explicada.md
  - AGENTS.md
---

# PRD — Bíblia Explicada v1

## Table of Contents
- [Problem and users](#problem-and-users) — contexto, problema e público católico e cristão geral
- [OKRs](#okrs) — metas de aprovação da v1 (conforto, explicações, liturgia e tempo de resposta)
- [Scope and non-goals](#scope-and-non-goals) — o que entra na v1, o que vai para a v1.1/depois e o que nunca entra
- [Invariants](#invariants) — regras binárias inegociáveis herdadas por todos os épicos
- [Shared nouns and seams](#shared-nouns-and-seams) — conceitos compartilhados e integrações externas
- [Journeys](#journeys) — fluxos ponta a ponta do usuário (UJ-1 a UJ-3)
- [Capabilities Matrix](#capabilities-matrix) — mapa entre capacidades (CAP-1 a CAP-4), épicos e OKRs
- [Epic map](#epic-map) — divisão da v1 em 4 épicos entregáveis (E01 a E04)
- [Deferred decisions and risks](#deferred-decisions-and-risks) — decisões adiadas (OQ-1 a OQ-3) e riscos globais

## Problem and users

- **Leitores e base:** o autor do projeto, arquitetos e agentes de código. Baseado no [plano do protótipo](../prototype-plan-biblia-explicada/prototype-plan-biblia-explicada.md) (veredito `proven`), na [especificação do build do protótipo](../plan-prototype-biblia-explicada.md) e nas políticas em [AGENTS.md](../../../AGENTS.md). O código do protótipo foi descartado; a v1 começa do zero com qualidade e testes.
- **O produto:** aplicativo web open source, desenhado para celular e instalável na tela inicial (PWA), para ler a Bíblia em traduções gratuitas e abertas (PT, ES, EN), acompanhar a liturgia diária com conforto visual configurável e pedir explicações em linguagem simples com aplicação prática usando a conta gratuita de IA do próprio usuário.
- **Problema:** aplicativos populares de Bíblia e liturgia dependem de traduções com direitos autorais fechados ou não unem leitura confortável, liturgia diária e explicação simples com aplicação prática sem cobrar assinatura nem exigir configuração técnica de chave de API.
- **Público principal:** católicos que acompanham a missa e a liturgia diária no celular.
- **Público ampliado:** cristãos em geral que desejam ler a Bíblia em português, espanhol ou inglês e entender trechos difíceis no dia a dia.
- **Fora do público-alvo:** usuários que exigem traduções proprietárias específicas (como CNBB, Ave Maria, NVI, NTLH, ARA) ou ferramentas acadêmicas de exegese em línguas originais.

## OKRs

**Quem avalia a v1:** o próprio autor, em teste prático no celular e no navegador antes de liberar a versão.

**Objetivo 1:** Entregar uma experiência diária de leitura bíblica e litúrgica confortável no celular, com explicações de IA úteis e rápidas.

| ID | Medida | Hoje | Aceitável (Passable) | Bom (Good) | Excelente (Excellent) | Como e quando medir | Épicos |
|---|---|---|---|---|---|---|---|
| **OKR-1 — Conforto de leitura** | Legibilidade e fluidez no celular (fonte, cor de fundo, leitura de capítulo e arrastar entre leituras da liturgia) | Não existe (protótipo descartado) | Leitura sem zoom manual nem quebra de layout em 100% dos fluxos testados (capítulo e liturgia) | Ajuste de fonte e fundo aplica na hora em Bíblia e liturgia; arrastar entre leituras é fluido sem travar | Experiência percebida pelo autor como igual ou superior ao app Canção Nova para leitura diária | Checklist manual do autor no celular com 3 capítulos e 1 dia de liturgia na homologação da v1 | E01, E02, E03 |
| **OKR-2 — Qualidade das explicações bíblicas** | Precisão e aderência da explicação ao trecho pedido (1 versículo, vários versículos juntos ou capítulo inteiro) | Validado só para 1 versículo/capítulo no protótipo | 100% das explicações testadas correspondem ao trecho selecionado e trazem "Em linguagem simples" e "Como aplicar hoje" | ≥ 90% das explicações julgadas corretas e úteis pelo autor sem refazer o pedido | Explicações coerentes, sem inventar referências, mantendo contexto mesmo em trechos longos | Teste manual do autor em ≥ 10 pedidos variados (1 versículo, bloco de versículos e capítulo) na homologação da v1 | E04 |
| **OKR-3 — Explicações da liturgia diária** | Cobertura de explicação para cada leitura do dia (1ª leitura, salmo, 2ª leitura quando houver, evangelho) | Não existe | Todas as leituras disponíveis no dia geram explicação individual com 1 toque | Explicação contextualiza cada leitura (1ª, salmo, 2ª e evangelho) no formato simples e aplicação prática | Cobertura completa inclusive em domingos/solenidades (com 2ª leitura) e livros deuterocanônicos | Teste manual do autor em 1 dia comum e 1 domingo na homologação da v1 | E03, E04 |
| **OKR-4 — Tempo de resposta** | Tempo para carregar uma leitura/liturgia e tempo para receber a explicação de IA | Não medido | Leitura/liturgia carrega em ≤ 3s; explicação de IA responde (ou inicia exibição) em ≤ 15s | Leitura/liturgia em ≤ 1,5s; explicação em ≤ 8s com aviso claro de carregamento | Troca de capítulo/leitura em ≤ 500ms (cache local); explicação com texto aparecendo em ≤ 3s | Medição manual/DevTools em rede 4G e Wi-Fi durante o teste de aprovação da v1 | E01, E03, E04 |

**Contra-métricas:**
- **Erros bloqueantes na leitura ou IA** (mantém OKR-1 e OKR-4 honestos): 0 falhas sem saída clara; se o modelo gratuito atingir limite (429), o fallback "Abrir no Gemini" funciona em 100% dos casos.
- **Alucinação ou desvio do texto** (mantém OKR-2 e OKR-3 honestos): 0 explicações inventam versículos ausentes do trecho enviado.

## Scope and non-goals

**Agora (v1):**
- Web app para celular, instalável na tela inicial (PWA).
- Leitura nas traduções abertas em português (duas fontes validadas no protótipo: Bible-API.com e Free Use Bible API `helloao.org`), além de traduções abertas em espanhol e em inglês.
- Preferências de leitura salvas somente no aparelho e aplicadas à Bíblia e à liturgia: aumentar/diminuir fonte e trocar cor de fundo.
- Liturgia diária no formato do app "Liturgia Diária" da Canção Nova: calendário litúrgico público com texto das traduções abertas e cobertura de livros deuterocanônicos em português via texto em domínio público embutido no projeto (ex.: tradução de Figueiredo), navegando entre leituras ao arrastar a tela.
- Explicação com IA para 1 versículo, vários versículos juntos, capítulo inteiro e cada leitura da liturgia diária (1ª leitura, 2ª leitura quando houver, salmo e evangelho), via conta gratuita do usuário (OpenRouter OAuth PKCE) ou fallback sem login ("Abrir no Gemini").

**Depois — v1.1 (entra logo após aprovação da v1):**
- Leitura lado a lado de duas traduções em idiomas diferentes (ES x PT, EN x PT, ES x EN).
- Favoritos de versículo ou capítulo salvos localmente no aparelho.

**Depois — versões futuras (entra se houver demanda após v1.1):**
- App nativo para celular (Android/iOS).
- Sincronização na nuvem e backup entre dispositivos.
- Busca por palavra na Bíblia.
- Anotações pessoais nos versículos.
- Leitura em áudio.
- Modo offline completo (todos os livros baixados no aparelho).

**Nunca:**
- Distribuir texto bíblico ou litúrgico sem licença livre ou domínio público (como CNBB, Ave Maria, NVI, NTLH, ARA).
- Exigir chave de IA paga e centralizada do projeto.
- Coletar ou armazenar dados pessoais do usuário (preferências, token de IA ou futuros favoritos) em servidor próprio do projeto.

## Invariants

Regras binárias herdadas por todos os épicos:

- **INV-1 — Licenciamento aberto de textos:** The application shall display only Bible and liturgical texts from public-domain or openly licensed sources.
- **INV-2 — Zero chave de IA do projeto:** The application shall never embed or require a centralized project AI API key.
- **INV-3 — Zero segredos no repositório:** The repository shall contain zero API keys, user tokens, or private credentials.
- **INV-4 — Dados apenas no aparelho:** The application shall store Reading Preferences and the User AI Session exclusively on the user device.
- **INV-5 — Saída sem login na IA:** IF the User AI Session is absent or fails, THEN the application shall offer the Gemini Web Fallback with the prepared prompt.
- **INV-6 — Fidelidade ao trecho selecionado:** The application shall send the exact selected Passage text to the AI provider and cite no external text as selected.

## Shared nouns and seams

### Conceitos compartilhados (Shared Nouns)

| Conceito | O que é | Estados principais | Onde fica o registro |
|---|---|---|---|
| **Translation (Tradução)** | Tradução bíblica aberta identificada por fonte, idioma (`pt`, `es`, `en`) e cobertura de livros (66 ou 73 livros). | `available`, `selected` | Catálogo das APIs abertas e acervo local em domínio público |
| **Passage (Passagem)** | Referência canônica (livro USFM, capítulo e 1 versículo, intervalo de versículos ou capítulo inteiro) com o texto correspondente. | `loading`, `loaded`, `unavailable` | Obtida sob demanda das fontes bíblicas |
| **Liturgical Day (Dia Litúrgico)** | Data do calendário católico com a lista ordenada de leituras do dia (1ª leitura, salmo, 2ª leitura opcional, evangelho). | `loading`, `loaded`, `error` | Fonte aberta de calendário/lecionário |
| **Reading Preferences (Preferências de Leitura)** | Tamanho da fonte e cor de fundo escolhidos pelo usuário, aplicados à Bíblia e à liturgia. | `default`, `customized` | Armazenamento local do navegador |
| **User AI Session (Sessão de IA do Usuário)** | Token obtido pelo próprio usuário via OpenRouter OAuth PKCE para usar modelos gratuitos. | `disconnected`, `connecting`, `connected`, `expired` | Armazenamento local do navegador |
| **Explanation (Explicação)** | Resposta estruturada em "Em linguagem simples" e "Como aplicar hoje" gerada para uma Passagem ou leitura litúrgica. | `idle`, `generating`, `ready`, `error` | Memória da sessão (não persistida em servidor) |

```mermaid
erDiagram
    TRANSLATION ||--o{ PASSAGE : "fornece texto de"
    LITURGICAL_DAY ||--|{ PASSAGE : "referencia leituras"
    PASSAGE ||--o{ EXPLANATION : "gera"
    USER_AI_SESSION ||--o{ EXPLANATION : "autoriza"
```

### Integrações externas (Seams)

| Sistema externo | O que trafega | Quem controla o outro lado |
|---|---|---|
| **Bible-API.com** | Requisições REST de capítulos em traduções abertas; retorna JSON de versículos. | Mantenedor externo (`bible-api.com`) |
| **Free Use Bible API (`bible.helloao.org`)** | Catálogo de traduções (`por`, `spa`, `eng`), livros e capítulos em JSON. | Mantenedor externo (`helloao.org`) |
| **Acervo local em domínio público** | Texto estático de livros deuterocanônicos em PT (ex.: Figueiredo) servido junto ao app. | Projeto `biblia-explicada` |
| **Fonte de Calendário/Lecionário Católico** | Consulta por data; retorna referências das leituras do dia (sem texto protegido). | Projeto open source a definir em OQ-2 |
| **OpenRouter (OAuth PKCE + Chat API)** | Fluxo OAuth PKCE e envio do texto da passagem para modelo gratuito (`openrouter/free`). | OpenRouter |
| **Gemini Web Fallback** | Prompt pronto copiado para a área de transferência e abertura de `gemini.google.com/app`. | Google (interação manual do usuário) |

```mermaid
flowchart LR
    App["Bíblia Explicada (PWA no celular)"]
    Local["Armazenamento Local\n(Preferências, Token IA)"]
    BibleAPI["Bible-API.com"]
    HelloAO["Free Use Bible API\n(helloao.org)"]
    PD["Acervo Domínio Público\n(Deuterocanônicos PT)"]
    LitCal["Fonte de Calendário /\nLecionário Católico"]
    OR["OpenRouter\n(OAuth PKCE + :free)"]
    Gem["Gemini Web\n(Fallback sem login)"]

    App <--> Local
    App --> BibleAPI
    App --> HelloAO
    App --> PD
    App --> LitCal
    App <--> OR
    App -.-> Gem
```

## Journeys

- **UJ-1 — Ler a Bíblia e ajustar conforto visual:** Um cristão abre o app no celular (`E01`), escolhe idioma e tradução aberta (PT, ES ou EN), navega até um livro e capítulo (`E01`) e ajusta tamanho da fonte e cor de fundo (`E02`), que permanecem salvos no aparelho para leituras futuras.
- **UJ-2 — Acompanhar a liturgia diária e explicar cada leitura:** Um católico abre a Liturgia Diária (`E03`), lê a 1ª leitura, arrasta a tela para o lado para ver o salmo, a 2ª leitura (quando houver) e o evangelho (`E03`) com as mesmas preferências de fonte e fundo (`E02`), e toca em **Explicar** em qualquer leitura para receber linguagem simples e aplicação prática (`E04`).
- **UJ-3 — Explicar trecho da Bíblia (1 versículo, bloco ou capítulo):** Durante a leitura de um capítulo (`E01`), o usuário seleciona 1 versículo, um bloco de vários versículos ou o capítulo inteiro e pede explicação (`E04`). Se conectado via OpenRouter, vê a explicação no app; se não conectado ou em caso de limite, usa o fallback "Abrir no Gemini" (`E04`).

```mermaid
flowchart TD
    Start["Abre o app (PWA)"] --> Choice{"Modo escolhido"}
    Choice -->|Bíblia| Read["Escolhe tradução PT/ES/EN\ne capítulo (E01)"]
    Read --> Prefs["Ajusta fonte e fundo\nno aparelho (E02)"]
    Read --> Sel["Seleciona 1 versículo,\nbloco ou capítulo (E04)"]
    Choice -->|Liturgia Diária| Lit["Carrega leituras do dia e\narrasta entre leituras (E03)"]
    Lit --> SelLit["Toca Explicar na leitura atual\n(1ª, salmo, 2ª ou evangelho) (E04)"]
    Sel --> AI{"Conta OpenRouter\nconectada?"}
    SelLit --> AI
    AI -->|Sim| Explain["Exibe explicação no app\n(Linguagem simples + Aplicação) (E04)"]
    AI -->|Não ou erro 429| Gemini["Copia prompt e abre\nno Gemini sem login (E04)"]
```

## Capabilities Matrix

| ID | Capability | Owning Epics | OKRs Moved |
|---|---|---|---|
| **CAP-1** | Leitura bíblica multilíngue (PT, ES, EN) em fontes abertas e PWA instalável | E01 | OKR-1, OKR-4 |
| **CAP-2** | Preferências visuais de leitura (fonte e cor de fundo) compartilhadas no aparelho | E02 | OKR-1 |
| **CAP-3** | Liturgia diária católica com navegação por arrastar e cobertura deuterocanônica | E03 | OKR-1, OKR-3, OKR-4 |
| **CAP-4** | Explicação com IA (1 versículo, bloco, capítulo e leituras da liturgia) via conta do usuário ou fallback Gemini | E04 | OKR-2, OKR-3, OKR-4 |

## Epic map

A v1 segue a sequência **E01 → E02 → E03 → E04**, entregando primeiro a fundação de leitura confortável, enfrentando cedo o maior risco técnico (liturgia + deuterocanônicos) e fechando com explicações de IA na Bíblia e na liturgia. Leitura lado a lado (ES x PT, EN x PT, ES x EN) e favoritos locais ficam para a v1.1.

### E01: Leitor da Bíblia multilíngue e base PWA
- **Capacidades:** `CAP-1`
- **O que entrega:** Web app instalável no celular (PWA) para escolher traduções abertas em português (Bible-API.com e helloao.org), espanhol e inglês, e ler qualquer livro e capítulo.
- **Resultado verificável:** O usuário instala o app no celular, abre um capítulo em PT e troca para ES e EN mantendo a referência, em ≤ 3s.
- **OKRs:** `OKR-1`, `OKR-4`
- **Dependências:** Nenhuma (épico base).

Saved for this epic:
- Manter as duas fontes abertas validadas no protótipo (Bible-API.com e Free Use Bible API `helloao.org`).
- Incluir traduções abertas em português, espanhol e inglês.
- App web para celular, instalável na tela inicial (PWA).

### E02: Preferências de leitura
- **Capacidades:** `CAP-2`
- **O que entrega:** Controles de tamanho de fonte e cor de fundo salvos no aparelho e aplicados de forma consistente na Bíblia e na liturgia diária.
- **Resultado verificável:** O usuário aumenta/diminui a fonte e muda a cor de fundo, fecha e reabre o app, e o ajuste continua aplicado em todas as telas de leitura.
- **OKRs:** `OKR-1`
- **Dependências:** `E01` (base de layout e tela de leitura).

Saved for this epic:
- Opção de aumentar ou diminuir a fonte.
- Opção de alterar a cor de fundo.
- Preferências salvas somente no aparelho.

### E03: Liturgia diária católica
- **Capacidades:** `CAP-3`
- **O que entrega:** Tela de Liturgia Diária inspirada no app da Canção Nova, usando calendário litúrgico público e texto das traduções abertas (com acervo em domínio público para livros deuterocanônicos em PT).
- **Resultado verificável:** O usuário abre a liturgia de um dia comum e de um domingo e arrasta a tela lateralmente entre 1ª leitura, salmo, 2ª leitura (quando houver) e evangelho.
- **OKRs:** `OKR-1`, `OKR-3`, `OKR-4`
- **Dependências:** `E01` (carregador de passagens bíblicas) e `E02` (preferências de leitura).

Saved for this epic:
- Primeira leitura, salmo, segunda leitura (quando houver) e evangelho aparecem lado a lado; o usuário arrasta a tela para ver a próxima leitura.
- Opção A: referências do dia vêm de calendário litúrgico público; o texto vem das traduções abertas, nunca da tradução da CNBB.
- Opção B para deuterocanônicos em PT: incluir texto em domínio público (ex.: Figueiredo) no próprio projeto para cobrir livros faltantes nas APIs abertas.

### E04: Explicar com IA (Bíblia e Liturgia)
- **Capacidades:** `CAP-4`
- **O que entrega:** Explicação em "Em linguagem simples" e "Como aplicar hoje" para 1 versículo, vários versículos juntos, capítulo inteiro e cada leitura da liturgia diária, via OpenRouter OAuth PKCE (`:free`) ou fallback sem login "Abrir no Gemini".
- **Resultado verificável:** O usuário seleciona um bloco de versículos na Bíblia e depois cada leitura da liturgia do dia, recebendo explicações corretas em ≤ 15s (ou fallback Gemini funcionando quando desconectado/429).
- **OKRs:** `OKR-2`, `OKR-3`, `OKR-4`
- **Dependências:** `E01` (passagens da Bíblia) e `E03` (leituras da liturgia).

Saved for this epic:
- Explicar 1 versículo, vários versículos juntos (seleção múltipla) ou capítulo inteiro.
- Explicar cada leitura da liturgia diária: primeira leitura, segunda leitura (quando houver), salmo e evangelho.
- Fluxo principal via OpenRouter OAuth PKCE (`:free`) com token somente no aparelho e fallback zero-login "Abrir no Gemini".

**Primeiro épico escolhido:** `E01` (Leitor da Bíblia multilíngue e base PWA).

## Deferred decisions and risks

| ID | Decisão ou pergunta | Quem decide | Quando |
|---|---|---|---|
| **OQ-1 — Fonte em domínio público dos deuterocanônicos PT** | Confirmar qual edição em domínio público (ex.: Padre António Pereira de Figueiredo) será usada, de qual repositório confiável extrair o texto e em quais livros ela entra como fallback das APIs. | E03 (com aprovação do autor) | No detalhamento de E03 |
| **OQ-2 — Fonte das referências litúrgicas do Brasil** | Escolher a fonte aberta das referências do dia (ex.: LiturgicalCalendarAPI `/calendar/nation/BR`, dataset aberto de citações do lecionário ou cálculo local do Ordo). | E03 | No detalhamento de E03 |
| **OQ-3 — Hospedagem estática da PWA** | Definir onde publicar a v1 web (ex.: GitHub Pages, Cloudflare Pages ou Vercel) respeitando o callback fixo do OpenRouter OAuth. | Arquitetura / Autor | Antes do primeiro deploy de E01/E04 |

**Riscos:**
- **Cobertura real de idiomas e livros nas APIs abertas:** a pesquisa preliminar foi bloqueada de consultar os JSONs ao vivo; espanhol pode existir apenas na `helloao.org` e traduções PT podem ter apenas 66 livros. *Mitigação:* validar `available_translations.json` da `helloao.org` e endpoints da `bible-api.com` no início de `E01` e cobrir deuterocanônicos PT com o acervo em domínio público em `E03`.
- **Diferenças entre o calendário litúrgico universal e o do Brasil (CNBB):** solenidades e feriados locais (ex.: Nossa Senhora Aparecida) mudam as leituras do dia. *Mitigação:* priorizar fonte com suporte ao calendário brasileiro (`OQ-2`) e testar datas brasileiras na homologação de `E03`.
- **Instabilidade ou limite de taxa (`429`) em modelos gratuitos do OpenRouter:** modelos `:free` podem variar em latência e disponibilidade. *Mitigação:* manter o fallback "Abrir no Gemini" sempre disponível (`INV-5`) e exibir feedback claro de carregamento (`OKR-4`).
- **Perda de preferências ao limpar dados do navegador:** como os dados ficam só no aparelho (`INV-4`), limpar o cache/site apaga preferências e desconecta a sessão OpenRouter. *Mitigação:* aceito como trade-off de simplicidade na v1; backup/sincronização fica para depois.
