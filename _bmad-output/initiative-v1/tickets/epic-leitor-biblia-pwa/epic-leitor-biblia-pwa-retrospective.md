---
epic: epic-leitor-biblia-pwa
date: 2026-12-22
verdict: rejected
criteria: declared
headless: false
---

# Retrospectiva — E01: Leitor da Bíblia multilíngue e base PWA

## Epic summary

- Épico: [epic-leitor-biblia-pwa.md](./epic-leitor-biblia-pwa.md). As histórias 1.1, 1.2 e 1.3 estão `built`/`done`; `pending_tickets` está vazio. As três ainda aparecem como `built` no tracker local.
- Faixas verificadas:
  - 1.1: `fb248c4..0dbcc68` — 1 commit, sem merges.
  - 1.2: `0dbcc68..23401a6` — 1 commit, sem merges.
  - 1.3: `23401a6..955dda7` — 1 commit, sem merges.
  - O último commit de implementação é `955dda7`; `9e609a2` foi excluído por ser posterior e somente atualizar status do tracker.
- Evidência agregada dos três commits: 55 arquivos, 14.634 inserções, nenhuma remoção e 3 revisões binárias de ícones. Os títulos dos commits não citam IDs de história; a atribuição vem das baselines dos planos.
- `tickets.py trace epic-leitor-biblia-pwa`: `clean: true`; os 11 requisitos estão cobertos, sem IDs descobertos, deriva de `covers`, contexto ausente, OKRs sem mapeamento ou links de plano faltantes.
- Evidência disponível: épico, histórias, três planos, arquitetura E01 e `contract.yaml`, companions citados, diff/commits e uma sessão posterior de revisão do PO. Não há sessões de build por história nem retrospectiva anterior. A sessão posterior contém apenas um resumo, sem logs detalhados.
- O worktree já contém alterações em histórias E01 e documentos E02/backlog; elas não pertencem às faixas auditadas e não foram alteradas nesta retrospectiva.
- O issue #1 está fechado no GitHub desde 2026-12-22T12:25:26Z e o tracker local do épico ainda indica `in-progress`. Nenhum estado foi alterado nesta retrospectiva.

## Findings

### Aggregate views

- **Architecture delta:** inspeção manual dos imports dos módulos alterados não encontrou inversão óbvia entre domínio, adaptadores, features e UI, nem ciclo evidente. Não há ferramenta de grafo de dependências no `package.json`; esta conclusão é limitada à inspeção dos imports alterados.
- **Duplication map:** `isAbortError`, `mapHttpError` e `fetchJson` têm implementações paralelas em [bible-api-provider.ts](../../../../src/adapters/bible-api/bible-api-provider.ts#L103) e [helloao-provider.ts](../../../../src/adapters/helloao/helloao-provider.ts#L75). **Aceitar como está** neste épico; não há divergência observável que justifique extração agora.
- **Size growth:** os maiores módulos novos têm 332 linhas (`bible-catalog-service.ts`), 326 (`BibleReaderPage.tsx`) e 297 (`ReferenceSheet.tsx`). A inspeção estrutural não encontrou god class. `git_evidence.py` mede churn por faixa; a faixa 1.2 removeu 55 linhas e a 1.3 removeu 2.111, sobretudo na atualização do lockfile. O diff agregado continua em 55 arquivos, 14.634 inserções e zero remoções líquidas; os três ícones PNG têm uma revisão binária cada.
- **Pattern divergence:** sem divergência arquitetural ampla identificada. Os fallbacks silenciosos de catálogo preservam o seed conforme o plano, mas o fallback de livros pode selecionar um escopo incorreto; tratado abaixo.
- **Spec-to-implementation reconciliation:** o trace determinístico permanece `clean: true` para os 11 requisitos, sem requisitos descobertos, deriva de `covers`, contexto ausente, OKR sem mapeamento ou link de plano faltante. Isso confirma cobertura declarada, não conformidade do comportamento. A elegibilidade de licença viola `INV-1`; a seleção de versículo pode emitir referências inexistentes; e os critérios de instalação em aparelho, três capítulos e latência em rede real não têm evidência.

### Findings from diff review

Escopo: faixas `fb248c4..0dbcc68`, `0dbcc68..23401a6` e `23401a6..955dda7`. Foram aplicadas as lentes adversarial, edge-case-hunter e verification-gap; as lentes editoriais não encontraram problemas de estrutura ou prosa nos três planos e no registro de trabalho diferido.

1. **Elegibilidade de licença do HelloAO — corrigir agora.** [helloao-provider.ts](../../../../src/adapters/helloao/helloao-provider.ts#L204-L237) filtra por identificador, idioma e contagem de livros, descarta a licença recebida e rotula todas as entradas como abertas, mesmo sem licença. O catálogo público consultado inclui licenças restritivas ou ausentes; por exemplo, `eng_emtv`. [Catálogo HelloAO](https://bible.helloao.org/api/available_translations.json). Isso pode exibir texto fora dos termos permitidos e viola `INV-1`.
2. **Elegibilidade de licença do Bible-API — corrigir agora.** [bible-api-provider.ts](../../../../src/adapters/bible-api/bible-api-provider.ts#L194-L231) não filtra licenças restritivas e converte licença ausente em “Domínio público / licença aberta”. Um item sem dados de licença passa a parecer autorizado; a suíte não testa licença restritiva nem ausente.
3. **Atribuição não chega à UI — corrigir junto com a política de licença.** [TranslationSheet.tsx](../../../../src/features/bible/TranslationSheet.tsx#L87-L104) mostra fonte e nome curto, mas não exibe licença, link ou atribuição. Quando a licença permitida exigir crédito, o app não apresenta a atribuição ao leitor.
4. **Escopo inferido por contagem — corrigir agora.** [helloao-provider.ts](../../../../src/adapters/helloao/helloao-provider.ts#L104-L110) classifica 27 livros como NT, mais de 66 como deuterocanônicos e todo valor de 28 a 66 como Bíblia completa. Traduções parciais nessa faixa podem oferecer livros inexistentes; [bible-catalog-service.ts](../../../../src/features/bible/bible-catalog-service.ts#L326-L364) também usa esse escopo em falha ou resposta vazia.
5. **Seed de `por_bsl` divergente — corrigir agora com a modelagem do catálogo.** [bible-catalog-service.ts](../../../../src/features/bible/bible-catalog-service.ts#L74-L83) anuncia 81 livros e escopo com deuterocanônicos, enquanto a consulta ao catálogo/API atual retornou 66 livros. Se a busca de livros falhar, o fallback pode permitir referências que a fonte não oferece.
6. **Fallback de livros desconhecidos presume cânon completo — corrigir agora.** Quando o ID não está no seed, o provider não existe, ou `getBooks` falha/retorna vazio, [bible-catalog-service.ts](../../../../src/features/bible/bible-catalog-service.ts#L336-L364) usa `full`. A tela pode aceitar livro e capítulo não disponíveis na tradução selecionada, em vez de informar indisponibilidade.
7. **Grade de versículos fixa em 50 — corrigir agora.** [ReferenceSheet.tsx](../../../../src/features/bible/ReferenceSheet.tsx#L76-L96) usa o total real somente para o capítulo já carregado; nos demais oferece 1–50. Isso omite versículos acima de 50 e oferece números inexistentes em capítulos curtos. A seleção ausente em [BibleReaderPage.tsx](../../../../src/features/bible/BibleReaderPage.tsx#L193-L218) não gera aviso quando o elemento do versículo não existe.
8. **Payload aceita número de versículo inválido — deferir como hardening.** [bible-api-provider.ts](../../../../src/adapters/bible-api/bible-api-provider.ts#L276-L285) e [helloao-provider.ts](../../../../src/adapters/helloao/helloao-provider.ts#L300-L310) aceitam qualquer `number`, inclusive zero, negativo, fracionário ou duplicado. Um payload assim pode produzir numeração e chaves duplicadas na renderização.
9. **Fallback sem `localStorage` não é sinalizado — deferir.** [local-storage-adapter.ts](../../../../src/adapters/local-storage/local-storage-adapter.ts#L11-L30) usa o `Map` quando `localStorage` é `null`, mas não ativa `fallback`; `isMemoryFallback` permanece falso. O teste cobre exceções lançadas, não a ausência do objeto.
10. **Idioma do conteúdo não acompanha a tradução — deferir para correção de acessibilidade.** [index.html](../../../../index.html#L2) fixa `lang="pt-BR"` e [ChapterView.tsx](../../../../src/features/bible/ChapterView.tsx#L14-L18) não define o idioma do capítulo. Em ES/EN, leitores de tela podem pronunciar o texto com regras de português.
11. **Diálogos não gerenciam foco — deferir para correção de acessibilidade.** [ReferenceSheet.tsx](../../../../src/features/bible/ReferenceSheet.tsx#L140-L160) e [TranslationSheet.tsx](../../../../src/features/bible/TranslationSheet.tsx#L35-L54) declaram `aria-modal`, mas não movem, confinam nem restauram o foco. A navegação por teclado pode alcançar o conteúdo de fundo enquanto o diálogo está aberto.
12. **Claim “fontes abertas” não é sustentado pelo filtro implementado — corrigir o claim após corrigir a elegibilidade.** O commit `0dbcc68` declara “fontes abertas”; o provider HelloAO aceita a lista sem validar a licença e o Bible-API aceita licença ausente. Essa alegação não deve ser repetida como evidência de conformidade antes da correção.

#### Verification gaps

- **Licenças:** os testes de [helloao-provider.test.ts](../../../../src/adapters/helloao/__tests__/helloao-provider.test.ts#L5-L33) usam entradas sem licença e esperam que sejam incluídas; [bible-api-provider.test.ts](../../../../src/adapters/bible-api/__tests__/bible-api-provider.test.ts#L5-L37) só usa exemplos licenciados permissivamente. Nenhum teste falha se traduções sem licença ou com licença restritiva forem expostas.
- **Escopo/fallback:** [bible-catalog-service.test.ts](../../../../src/features/bible/__tests__/bible-catalog-service.test.ts#L149-L161) verifica apenas a falha de uma tradução conhecida `nt-only`; não cobre contagens 28–66, ID desconhecido, resposta vazia ou dados de livros divergentes.
- **Contagem de versículos:** [BibleNavigation.test.tsx](../../../../src/features/bible/__tests__/BibleNavigation.test.tsx#L205-L259) seleciona Salmos 23:4 com um mock que sempre fornece seis versículos. Não testa capítulo com menos de 50, capítulo com mais de 50 ou salto para número ausente.
- **Payload e armazenamento:** os testes dos providers cobrem texto vazio e erro de rede, mas não número de versículo inválido/duplicado; [local-storage-adapter.test.ts](../../../../src/adapters/local-storage/__tests__/local-storage-adapter.test.ts#L44-L64) injeta storage que lança, sem cobrir `localStorage` ausente.
- **Critérios de aceitação em ambiente real:** o smoke [pwa-reader.spec.ts](../../../../e2e/pwa-reader.spec.ts#L59-L76) intercepta APIs, cobre João 1 e troca PT/ES/EN. Ele verifica cache e layout com mocks, mas não instalação em aparelho, três capítulos nem a meta de ≤3s em 4G/Wi‑Fi. Nenhum run de CI/deploy foi encontrado.
- **Estrutura e prosa:** sem findings. Os planos seguem uma sequência compreensível de intenção, limites, matriz, mapa de código, tarefas e verificação. A revisão não propõe alterações editoriais.

## Behavior verification

Verificações locais passaram: `npm run build`, `npm run typecheck`, `npm test` (10 suítes, 44 testes), `npm run test:e2e` (1 teste) e `npm run lint`. A primeira execução de lint concorrente com Playwright falhou transitoriamente ao ler `test-results`; a repetição sequencial após o E2E passou.

O smoke executa `vite preview` em viewport `390×844` com APIs mockadas. Observado: João 1, troca PT/ES/EN, manifest `standalone`, Service Worker, cache local de capítulo, reabertura em até 500 ms, alvos ≥44 px, sem overflow horizontal nem erros de console. A medição de latência observada é local e baseada em respostas mockadas. Não houve evidência de instalação em dispositivo, teste em 4G/Wi‑Fi, leitura de três capítulos ou deploy Vercel.

## Previous-retro follow-through

Não aplicável: E01 é o primeiro épico da iniciativa e não há retrospectiva anterior.

## Action items

Propostas; nenhuma correção ou reconciliação foi aplicada nesta retrospectiva.

1. **Remediação — política de licença:** aplicar allow-list baseada em metadados verificáveis nos providers, excluir licenças ausentes/restritivas e mostrar licença/atribuição exigida no seletor. **Owner:** Dev. **Prevenção:** PO registra as licenças aceitas e a fonte de verdade; testes incluem ausência, licença permissiva e licença restritiva.
2. **Remediação — catálogo e referências:** derivar escopo dos livros realmente retornados; não substituir falha/ausência por cânon completo sem sinalizar incerteza; corrigir seed de `por_bsl`. **Owner:** Dev. **Prevenção:** testes de escopo cobrem traduções parciais, resposta vazia e erro de fonte.
3. **Remediação — salto de versículo:** disponibilizar apenas números existentes para o capítulo selecionado, incluindo capítulos longos, ou validar após carregar e informar quando o versículo não existir. **Owner:** Dev. **Prevenção:** testes para limites abaixo/acima de 50 e salto inexistente.
4. **Verificação de aceitação:** registrar instalação em dispositivo via deploy Vercel, leitura de três capítulos em PT/ES/EN e medições em 4G/Wi‑Fi contra os limites do épico. **Owner:** PO/QA. Este item é necessário para demonstrar os critérios `Done when`.
5. **Reconciliação de especificação:** registrar em história aprovada quais licenças são elegíveis, como validar metadados e como exibir atribuição. **Owner:** PO. Proposta pendente de decisão humana; nenhuma história ou critério foi alterado.

Itens **deferidos** sem ação nesta rodada: validação/deduplicação de números de versículo; estado `isMemoryFallback` quando a API de storage está ausente; atributo `lang` por capítulo e gestão de foco dos diálogos. A duplicação dos helpers HTTP foi **aceita como está**.

## Decision records

Nenhum registro proposto. As decisões dos planos são reversíveis ou já governadas pelo contrato/decisões de arquitetura; nenhuma atende ao critério de decisão difícil de reverter, surpreendente e sem registro existente.

## Acceptance verdict

**Rejected (machine verdict).** `pending_tickets` está vazio e as três histórias estão `built`/`done`, mas o estado atual não satisfaz os critérios declarados: traduções sem licença ou com licença restritiva podem aparecer, contrariando `INV-1`; a grade fixa pode emitir referências inválidas; e não há evidência para instalação em aparelho, três capítulos ou latência em rede real. O smoke local valida apenas o fluxo mockado descrito acima. A decisão remota de fechar o issue #1 não foi tratada como override humano deste veredito; nenhum estado local ou remoto foi alterado.

## Open questions

Nenhuma questão factual impediu a conclusão. Uma decisão humana explícita de aceitar E01 apesar do bloqueador de licença alteraria o veredito; ela não foi presumida.
