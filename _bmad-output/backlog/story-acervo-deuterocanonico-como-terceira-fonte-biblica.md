---
id: 1
type: story
title: "Oferecer o acervo deuterocanônico PT como terceira fonte no leitor da Bíblia"
okrs:
  - OKR-1
invariants:
  - INV-1
  - INV-3
context: []
after: []
refined: false
hitl: false
risk: low
---

# Oferecer o acervo deuterocanônico PT como terceira fonte no leitor da Bíblia

## Description

Permitir que, nas próximas versões (pós-v1), o usuário escolha o acervo deuterocanônico em português em domínio público como uma terceira fonte direta no leitor da Bíblia — além de `Bible-API.com` e `helloao.org` — exibindo somente os livros desse acervo a partir de dados embutidos no app.

## Requirements

- **REQ-01 — Seleção da terceira fonte:** WHEN the user opens the Bible translation selector, the reader shall list the Portuguese deuterocanonical collection as a selectable source.
- **REQ-02 — Escopo de livros da fonte local:** WHEN the user selects the Portuguese deuterocanonical source, the reader shall display only the books included in that collection.
- **REQ-03 — Leitura sem chamada externa:** WHEN the user opens a chapter from the Portuguese deuterocanonical source, the reader shall render the chapter from local assets without external API requests.

## Invariants & Boundaries

- Binding invariants: `INV-1` (Licenciamento aberto de textos), `INV-3` (Zero segredos no repositório)
- Must not change: Manter intacto o acesso às duas APIs abertas (`Bible-API.com` e `helloao.org`) e o uso do acervo deuterocanônico como fallback da liturgia (`E03`).

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| REQ-01 | Usuário abre o seletor de traduções da Bíblia | Acervo deuterocanônico PT aparece como 3ª opção ao lado das 2 APIs | Teste funcional / UI |
| REQ-02 | Usuário seleciona o acervo deuterocanônico PT | Lista de livros mostra apenas os livros presentes nesse acervo | Teste automatizado / UI |
| REQ-03 | Usuário abre um capítulo do acervo com rede desabilitada | Capítulo renderiza a partir dos arquivos locais sem requisições externas | Teste DevTools (offline) |

Verify: Selecionar o acervo deuterocanônico PT no leitor da Bíblia, confirmar que apenas os livros do acervo aparecem e abrir um capítulo sem requisições de rede externas.

## References

- initiative — _bmad-output/initiative-v1/initiative-v1.md, section Boundaries
- epic — _bmad-output/initiative-v1/tickets/epic-liturgia-diaria/epic-liturgia-diaria.md, section Notes

## Notes

- Parked: Item de backlog para próximas versões (fora do escopo da v1).
- Decision (2026-12-21): Registrado a pedido do autor para próximas versões: expor o acervo deuterocanônico PT como terceira via de acesso à Bíblia contendo somente seus livros, avaliando carregamento no bundle inicial.
- Open question: Confirmar a edição em domínio público definida em `OQ-1` (`E03`) e avaliar na arquitetura o impacto de carregar o acervo no bundle inicial versus carregamento sob demanda.
