# Walkthrough — Épico E03: Liturgia diária católica

Target: `d65ab57..HEAD` (commits `fdff48a` até `b85a896`)
Bloco atual: **Concluído (todos os 8 blocos aceitos)**

## Blocos

- [x] **Bloco 1 — Intenção** *(concluído)*
- [x] **Bloco 2 — Visão geral (Broad strokes)** *(concluído)*
- [x] **Bloco 3 — Domínio do Ordo e recorte de versículos** *(concluído)*
- [x] **Bloco 4 — Lecionário perpétuo e santoral brasileiro** *(concluído)*
- [x] **Bloco 5 — Acervo deuterocanônico Figueiredo (CC-BY-4.0)** *(concluído)*
- [x] **Bloco 6 — Serviço de liturgia e fallback automático** *(concluído)*
- [x] **Bloco 7 — Tela `/liturgia`, carrossel lateral e E2E mobile** *(concluído)*
- [x] **Bloco 8 — Periferia (docs, arquitetura e ajustes)** *(concluído)*

---

## Bloco 1 — Intenção

*Fonte: verbatim de [epic-liturgia-diaria.md](../tickets/epic-liturgia-diaria/epic-liturgia-diaria.md) (Description e Outcome).*

**Description:**

> Entregar a tela de Liturgia Diária inspirada no app da Canção Nova, combinando calendário litúrgico público (referências do dia), texto das traduções abertas e acervo em domínio público para livros deuterocanônicos em português, com navegação por arrastar lateral e preferências visuais do aparelho para a [iniciativa v1](../initiative-v1.md).

**Outcome:**

> O usuário abre a liturgia de um dia comum ou domingo e arrasta a tela lateralmente de forma fluida entre 1ª leitura, salmo, 2ª leitura (quando houver) e evangelho em ≤ 3s, sem usar textos protegidos por direitos autorais (`OKR-1`, `OKR-3`, `OKR-4`, `INV-1`).

---

## Bloco 2 — Visão geral (Broad strokes)

Abra estes cinco pontos em ordem para entender o mecanismo completo do E03:

1. [ordo.ts](../../../src/domain/liturgy/ordo.ts) — motor local determinístico do Ordo brasileiro que calcula Páscoa, tempos litúrgicos, cores, ciclos dominicais (`A`/`B`/`C`) e feriais (`I`/`II`), solenidades e santoral perpétuo.
2. [local-ordo-liturgy-provider.ts](../../../src/adapters/liturgy/local-ordo-liturgy-provider.ts) — adaptador `LiturgyProvider` que carrega sob demanda as tabelas JSON perpétuas do lecionário e resolve as referências USFM do dia.
3. [local-pd-bible-provider.ts](../../../src/adapters/pd-local/local-pd-bible-provider.ts) — provedor local da Bíblia Figueiredo (`CC-BY-4.0`) que faz lazy-load de `public/pd-bible/pt/{BOOK}.json` com cache em memória e deduplicação de requisições.
4. [liturgy-service.ts](../../../src/features/liturgy/liturgy-service.ts) — orquestra calendário, busca de capítulos nas traduções abertas, recorte exato de versículos, fallback deuterocanônico e medição local `liturgy:load-day`.
5. [LiturgyPage.tsx](../../../src/features/liturgy/LiturgyPage.tsx) — tela `/liturgia` com carrossel horizontal `scroll-snap`, abas sincronizadas, troca de datas com retorno "Hoje", subtítulo completo da leitura e gancho `onExplainReading` para `E04`.

---

## Bloco 3 — Domínio do Ordo e recorte de versículos

A camada `src/domain/liturgy/` concentra toda a lógica pura e sem dependências de I/O: tipos canônicos do dia litúrgico, cálculo determinístico do calendário romano/brasileiro (incluindo datas móveis e santoral) e recorte preciso de trechos contínuos ou descontínuos sobre `Passage`.

- [types.ts](../../../src/domain/liturgy/types.ts) — define `LiturgicalSeason`, `LiturgicalColor`, `LiturgicalReadingSlot`, `VerseRange`, `LiturgicalReadingRef`, `LiturgicalReading`, `LiturgicalDaySchedule`, `LiturgicalDay` e a porta `LiturgyProvider`.
- [ordo.ts](../../../src/domain/liturgy/ordo.ts) — implementa `parseIsoDate`, `computeEasterUtcMs` (Meeus/Jones/Butcher) e `resolveOrdoDay`, resolvendo Advento, Natal, Quaresma, Tríduo, Páscoa, Tempo Comum e festas/memórias do santoral.
- [trim-passage.ts](../../../src/domain/liturgy/trim-passage.ts) — `trimPassageByRanges` recorta um ou mais intervalos de versículos de um mapa de capítulos, deduplica chaves `cap:vers`, ordena e retorna um `Passage` com `scope: { kind: 'verses' }`.
- [index.ts](../../../src/domain/liturgy/index.ts) — reexporta a superfície pública do domínio litúrgico.
- [ordo.test.ts](../../../src/domain/liturgy/__tests__/ordo.test.ts) — testa datas móveis (Páscoa, Cinzas, Corpus Christi, Advento), ciclos e dias comuns.
- [trim-passage.test.ts](../../../src/domain/liturgy/__tests__/trim-passage.test.ts) — testa recortes simples, descontínuos, deduplicação e erros de validação.

---

## Bloco 4 — Lecionário perpétuo e santoral brasileiro

Em vez de depender de uma API externa instável ou de listas anuais que expiram, o adaptador consulta tabelas JSON estáticas indexadas por chave perpétua de ciclo (`lectionaryKey` e `solemnityKey`), carregadas com dynamic `import()` apenas quando necessárias.

- [local-ordo-liturgy-provider.ts](../../../src/adapters/liturgy/local-ordo-liturgy-provider.ts) — resolve primeiro `solemnityKey` em `solemnities-br.json`, depois `lectionaryKey` na tabela do ciclo dominical (`A`/`B`/`C`) ou ferial (`I`/`II`), com fallback determinístico caso uma chave falte.
- [solemnities-br.json](../../../src/adapters/liturgy/lectionary/solemnities-br.json) — referências USFM de solenidades, festas e memórias próprias brasileiras/perpétuas (ex.: 26/01 São Timóteo e São Tito).
- [sundays-a.json](../../../src/adapters/liturgy/lectionary/sundays-a.json), [sundays-b.json](../../../src/adapters/liturgy/lectionary/sundays-b.json), [sundays-c.json](../../../src/adapters/liturgy/lectionary/sundays-c.json) — tabelas perpétuas dos domingos (4 leituras: 1ª, salmo, 2ª e evangelho).
- [weekdays-1.json](../../../src/adapters/liturgy/lectionary/weekdays-1.json), [weekdays-2.json](../../../src/adapters/liturgy/lectionary/weekdays-2.json) — tabelas perpétuas dos dias de semana (3 leituras).
- [import-lectionary-dates.mjs](../../../scripts/import-lectionary-dates.mjs) — script de importação das referências exatas do lecionário católico romano.
- [build-perpetual-lectionary.mjs](../../../scripts/build-perpetual-lectionary.mjs) — converte as referências por data para chaves perpétuas por ciclo.
- [local-ordo-liturgy-provider.test.ts](../../../src/adapters/liturgy/__tests__/local-ordo-liturgy-provider.test.ts) — valida resolução de solenidades, domingos, dias de semana e cancelamento via `AbortSignal`.

---

## Bloco 5 — Acervo deuterocanônico Figueiredo (CC-BY-4.0)

Para cumprir `INV-1` (apenas licenças abertas) em livros deuterocanônicos em português (`TOB`, `JDT`, `WIS`, `SIR`, `BAR`, `1MA`, `2MA`), o projeto embute JSONs estáticos da Bíblia Figueiredo (edição Toma e Lê, `CC-BY-4.0`) servidos de `public/pd-bible/pt/` sob lazy-load com atribuição obrigatória.

- [local-pd-bible-provider.ts](../../../src/adapters/pd-local/local-pd-bible-provider.ts) — implementa `BibleProvider` (`source: 'local-pd'`), valida schema v1 do JSON, faz cache em `Map` e evita fetches duplicados com `inFlight`.
- [fetch-pd-deutero.mjs](../../../scripts/fetch-pd-deutero.mjs) — script utilitário para baixar e converter os 7 livros deuterocanônicos a partir de `revinsoftware/biblia-figueiredo`.
- Acervo em `public/pd-bible/pt/`: [TOB.json](../../../public/pd-bible/pt/TOB.json), [JDT.json](../../../public/pd-bible/pt/JDT.json), [WIS.json](../../../public/pd-bible/pt/WIS.json), [SIR.json](../../../public/pd-bible/pt/SIR.json), [BAR.json](../../../public/pd-bible/pt/BAR.json), [1MA.json](../../../public/pd-bible/pt/1MA.json), [2MA.json](../../../public/pd-bible/pt/2MA.json).
- [local-pd-bible-provider.test.ts](../../../src/adapters/pd-local/__tests__/local-pd-bible-provider.test.ts) — cobre carregamento, validação, cache, deduplicação e `AbortSignal`.

---

## Bloco 6 — Serviço de liturgia e fallback automático

`createLiturgyService` une calendário e texto bíblico: resolve o cronograma do dia, busca os capítulos únicos necessários em paralelo na tradução ativa, aciona fallback automático para `local-pd` quando um livro deuterocanônico em português não existe ou falha com `NOT_FOUND`/`UNAVAILABLE`, e grava a medida de performance `liturgy:load-day`.

- [liturgy-service.ts](../../../src/features/liturgy/liturgy-service.ts) — implementa `createLiturgyService`, `LITURGY_LOAD_DAY_MEASURE`, `isPortugueseDeuterocanonical`, `shouldFallbackToLocalPd` e propagação de `usedFallbackPd`/`attribution`.
- [liturgy-service.test.ts](../../../src/features/liturgy/__tests__/liturgy-service.test.ts) — valida dia comum (3 leituras), domingo/solenidade (4 leituras), fallback deuterocanônico PT com atribuição `CC-BY-4.0`, medição `liturgy:load-day` e cancelamento/erros.

---

## Bloco 7 — Tela `/liturgia`, carrossel lateral e E2E mobile

A UI espelha a experiência de leitura lateral fluida do app da Canção Nova usando apenas CSS `scroll-snap` nativo, mantendo abas em pílula sincronizadas com o scroll, controles de data com retorno "Hoje", subtítulo descritivo completo abaixo da referência e preferências visuais de `E02` aplicadas via tokens `:root`.

- [LiturgyPage.tsx](../../../src/features/liturgy/LiturgyPage.tsx) — renderiza cabeçalho com data local e cor/tempo litúrgico, seletor de datas, abas sincronizadas, carrossel horizontal de leituras, subtítulos completos (ex.: cartas paulinas, profetas), atribuição `CC-BY-4.0` quando houver fallback e prop opcional `onExplainReading` para `E04`.
- [LiturgySkeleton.tsx](../../../src/features/liturgy/LiturgySkeleton.tsx) — estado de carregamento sem saltos bruscos de layout.
- [LiturgyErrorState.tsx](../../../src/features/liturgy/LiturgyErrorState.tsx) — aviso recuperável de erro de rede com botão "Tentar novamente" sem bloquear a navegação.
- [App.tsx](../../../src/app/App.tsx) — injeta `LocalOrdoLiturgyProvider`, `LocalPdBibleProvider` e `createLiturgyService`, ativando `LiturgyPage` na aba/rota `/liturgia`.
- [LiturgyPage.test.tsx](../../../src/features/liturgy/__tests__/LiturgyPage.test.tsx) — testes de componente cobrindo renderização, abas, troca de data, erro recuperável e preferências.
- [liturgy.spec.ts](../../../e2e/liturgy.spec.ts) — testes E2E Playwright em viewport mobile (`390×844`) validando dia comum, domingo, swipe/abas, navegação de datas e recuperação de erro.

---

## Bloco 8 — Periferia (docs, arquitetura e ajustes)

- [arch-epic-liturgia-diaria.md](../tickets/epic-liturgia-diaria/arch-epic-liturgia-diaria/arch-epic-liturgia-diaria.md) — design técnico do épico (`AD-12` a `AD-15`, validação de fontes).
- [arch-epic-liturgia-diaria.html](../tickets/epic-liturgia-diaria/arch-epic-liturgia-diaria/arch-epic-liturgia-diaria.html) — versão HTML interativa do design técnico.
- [contract.yaml](../tickets/epic-liturgia-diaria/arch-epic-liturgia-diaria/contract.yaml) — contrato legível por máquina consumido por `E03` e `E04`.
- [arch-spine-biblia-explicada-v1.md](../arch-spine-biblia-explicada-v1/arch-spine-biblia-explicada-v1.md) — atualização de referência do índice de contratos.
- [deferred-work.md](../deferred-work.md) — registro de itens adiados.
- [epic-liturgia-diaria.md](../tickets/epic-liturgia-diaria/epic-liturgia-diaria.md) e [tickets.toml](../tickets/epic-liturgia-diaria/tickets/tickets.toml) — épico e stories refinadas.
- [story-resolver-a-liturgia-diaria-do-brasil-com-acervo-deuterocanon.md](../tickets/epic-liturgia-diaria/tickets/story-resolver-a-liturgia-diaria-do-brasil-com-acervo-deuterocanon.md) e [story-resolver-a-liturgia-diaria-do-brasil-com-acervo-deuterocanon-plan.md](../tickets/epic-liturgia-diaria/tickets/story-resolver-a-liturgia-diaria-do-brasil-com-acervo-deuterocanon-plan.md) — story 1 e plano.
- [story-ler-a-liturgia-do-dia-com-carrossel-lateral-troca-de-datas-e.md](../tickets/epic-liturgia-diaria/tickets/story-ler-a-liturgia-do-dia-com-carrossel-lateral-troca-de-datas-e.md) e [story-ler-a-liturgia-do-dia-com-carrossel-lateral-troca-de-datas-e-plan.md](../tickets/epic-liturgia-diaria/tickets/story-ler-a-liturgia-do-dia-com-carrossel-lateral-troca-de-datas-e-plan.md) — story 2 e plano.
- [.memlog.md](../tickets/epic-liturgia-diaria/.memlog.md) — log de decisões do épico.
- [epic-preferencias-leitura-retrospective.md](../tickets/epic-preferencias-leitura/epic-preferencias-leitura-retrospective.md) — retrospectiva do E02 commitada junto ao início do E03.
- [BibleReaderPage.test.tsx](../../../src/features/bible/__tests__/BibleReaderPage.test.tsx) — ajuste pontual de teste após integração da rota `/liturgia`.








