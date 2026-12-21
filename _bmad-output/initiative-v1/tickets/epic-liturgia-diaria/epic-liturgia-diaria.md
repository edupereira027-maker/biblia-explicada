---
tracker_id: "3"
remote: "https://github.com/edupereira027-maker/biblia-explicada/issues/3"
type: epic
title: "E03: Liturgia diária católica"
parent: initiative-v1
covers:
  - CAP-3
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
  - _bmad-output/initiative-v1/prd-biblia-explicada-v1/prd-biblia-explicada-v1.md
companions:
  - _bmad-output/initiative-v1/prd-biblia-explicada-v1/prd-biblia-explicada-v1.md
after:
  - epic-leitor-biblia-pwa
  - epic-preferencias-leitura
refined: false
risk: high
---

# E03: Liturgia diária católica

## Description

Entregar a tela de Liturgia Diária inspirada no app da Canção Nova, combinando calendário litúrgico público (referências do dia), texto das traduções abertas e acervo em domínio público para livros deuterocanônicos em português, com navegação por arrastar lateral e preferências visuais do aparelho para a [iniciativa v1](../../initiative-v1.md).

## Outcome

O usuário abre a liturgia de um dia comum ou domingo e arrasta a tela lateralmente de forma fluida entre 1ª leitura, salmo, 2ª leitura (quando houver) e evangelho em ≤ 3s, sem usar textos protegidos por direitos autorais (`OKR-1`, `OKR-3`, `OKR-4`, `INV-1`).

## OKRs

| ID | Measure | Baseline | Passable | Good | Excellent | How Measured | Owning Stories |
| --- | --- | --- | --- | --- | --- | --- | --- |
| OKR-1 — Conforto de leitura | Legibilidade e fluidez no celular (fonte, cor de fundo, leitura de capítulo e arrastar entre leituras da liturgia) | Não existe (protótipo descartado) | Leitura sem zoom manual nem quebra de layout em 100% dos fluxos testados (capítulo e liturgia) | Ajuste de fonte e fundo aplica na hora em Bíblia e liturgia; arrastar entre leituras é fluido sem travar | Experiência percebida pelo autor como igual ou superior ao app Canção Nova para leitura diária | Checklist manual do autor no celular com 3 capítulos e 1 dia de liturgia na homologação da v1 | A definir no refinamento |
| OKR-3 — Explicações da liturgia diária | Cobertura de explicação para cada leitura do dia (1ª leitura, salmo, 2ª leitura quando houver, evangelho) | Não existe | Todas as leituras disponíveis no dia geram explicação individual com 1 toque | Explicação contextualiza cada leitura (1ª, salmo, 2ª e evangelho) no formato simples e aplicação prática | Cobertura completa inclusive em domingos/solenidades (com 2ª leitura) e livros deuterocanônicos | Teste manual do autor em 1 dia comum e 1 domingo na homologação da v1 | A definir no refinamento |
| OKR-4 — Tempo de resposta | Tempo para carregar uma leitura/liturgia e tempo para receber a explicação de IA | Não medido | Leitura/liturgia carrega em ≤ 3s; explicação de IA responde (ou inicia exibição) em ≤ 15s | Leitura/liturgia em ≤ 1,5s; explicação em ≤ 8s com aviso claro de carregamento | Troca de capítulo/leitura em ≤ 500ms (cache local); explicação com texto aparecendo em ≤ 3s | Medição manual/DevTools em rede 4G e Wi-Fi durante o teste de aprovação da v1 | A definir no refinamento |

## Invariants

- **INV-1 — Licenciamento aberto de textos:** The application shall display only Bible and liturgical texts from public-domain or openly licensed sources.
- **INV-3 — Zero segredos no repositório:** The repository shall contain zero API keys, user tokens, or private credentials.
- **INV-4 — Dados apenas no aparelho:** The application shall store Reading Preferences and the User AI Session exclusively on the user device.

## Done when

- Em 1 dia comum e 1 domingo (com 2ª leitura), a liturgia carrega em ≤ 3s e o usuário arrasta lateralmente entre 1ª leitura, salmo, 2ª leitura (quando houver) e evangelho sem quebra de layout (`OKR-1`, `OKR-4`).
- As preferências de fonte e cor de fundo salvas no aparelho (`E02`) aplicam-se automaticamente às leituras da liturgia (`OKR-1`, `INV-4`).
- Leituras de livros deuterocanônicos em português são exibidas via acervo em domínio público embutido, sem nunca usar texto da CNBB ou de traduções fechadas (`INV-1`, `OKR-3`).
- Cada leitura do dia fica estruturada com referência e texto exato prontos para acionamento de explicação com IA em `E04` (`OKR-3`).

## Boundaries

- Non-goal: Geração de explicações com IA para as leituras (coberta em `E04`).
- Non-goal: Reprodução de textos protegidos da CNBB, Ave Maria ou editoras comerciais (`INV-1`).
- Touch point: Acervo local em domínio público — texto estático de livros deuterocanônicos em PT servido junto ao app; owner: `epic-liturgia-diaria`.
- Touch point: Fonte aberta de Calendário/Lecionário Católico — referências das leituras por data sem texto protegido; owner: `epic-liturgia-diaria`.

## References

- parent — _bmad-output/initiative-v1/initiative-v1.md, section Capabilities
- prd — _bmad-output/initiative-v1/prd-biblia-explicada-v1/prd-biblia-explicada-v1.md, section Epic map (E03)

## Notes

- Saved from PRD: Primeira leitura, salmo, segunda leitura (quando houver) e evangelho aparecem lado a lado e o usuário arrasta a tela para ver a próxima leitura; Opção A (calendário público + texto das traduções abertas, nunca CNBB); Opção B (texto em domínio público embutido no projeto para deuterocanônicos em PT, ex.: Figueiredo).
- Open question: OQ-1 — Confirmar qual edição em domínio público para livros deuterocanônicos em PT (ex.: Padre António Pereira de Figueiredo), repositório confiável e em quais livros entra como fallback das APIs (owner: E03 / autor, no detalhamento de E03).
- Open question: OQ-2 — Escolher a fonte aberta das referências do calendário/lecionário católico do Brasil (ex.: LiturgicalCalendarAPI `/calendar/nation/BR`, dataset aberto ou cálculo local do Ordo) (owner: E03, no detalhamento de E03).
