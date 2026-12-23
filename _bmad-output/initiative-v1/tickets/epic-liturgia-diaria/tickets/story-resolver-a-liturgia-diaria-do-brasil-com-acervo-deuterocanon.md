---
id: 1
type: story
title: "Resolver a liturgia diária do Brasil com acervo deuterocanônico em domínio público"
parent: epic-liturgia-diaria
covers:
  - E03-REQ-02
  - E03-REQ-03
  - E03-REQ-04
  - E03-REQ-08
  - E03-REQ-09
okrs:
  - OKR-3
  - OKR-4
invariants:
  - INV-1
  - INV-3
context:
  - _bmad-output/initiative-v1/tickets/epic-liturgia-diaria/arch-epic-liturgia-diaria/arch-epic-liturgia-diaria.md
  - _bmad-output/initiative-v1/tickets/epic-liturgia-diaria/arch-epic-liturgia-diaria/contract.yaml
  - _bmad-output/initiative-v1/arch-spine-biblia-explicada-v1/arch-spine-biblia-explicada-v1.md
after:
  - epic-leitor-biblia-pwa
refined: true
hitl: false
risk: high
tracker_id: "16"
remote: "https://github.com/edupereira027-maker/biblia-explicada/issues/16"
tracker_status: backlog
---

# Resolver a liturgia diária do Brasil com acervo deuterocanônico em domínio público

## Description

O motor local do Ordo brasileiro resolve as 3 leituras de dias comuns e 4 leituras de domingos/solenidades com recorte exato de versículos nas traduções abertas e fallback automático para a Bíblia Figueiredo (`CC-BY-4.0`) em livros deuterocanônicos. O serviço registra o tempo local de carregamento e entrega cada leitura estruturada para exibição e explicação com IA.

## Requirements

- **E03-REQ-02 — Cálculo do calendário litúrgico brasileiro:** WHEN `getDaySchedule(dateIso)` is called, `LocalOrdoLiturgyProvider` shall return the Brazilian liturgical title, season, color, and 3 weekday or 4 Sunday/solemnity readings (`OKR-3`).
- **E03-REQ-03 — Carregamento e recorte exato de versículos:** WHEN loading a liturgical day, `LiturgyService` shall fetch each reading from the active open translation and trim it to `ranges` (`OKR-3`, `INV-1`).
- **E03-REQ-04 — Fallback deuterocanônico PT sob lazy-load:** IF a Portuguese deuterocanonical book is unavailable in the active translation, THEN `LocalPdBibleProvider` shall load `public/pd-bible/pt/{BOOK_ID}.json` with `CC-BY-4.0` attribution (`OKR-3`, `INV-1`).
- **E03-REQ-04 — Remoção de fontes fechadas:** The liturgy adapters shall use only open USFM lectionary references and open-licensed Bible texts without copyrighted liturgical prose (`INV-1`).
- **E03-REQ-08 (OKR-4) — Telemetria local de carregamento:** WHEN `LiturgyService.loadDay` finishes, the service shall record `performance.measure('liturgy:load-day')` and keep static lectionary tables code-split (`OKR-4`).
- **E03-REQ-09 — Contrato pronto para explicação com IA:** WHEN returning `LiturgicalDay`, `LiturgyService` shall populate each `LiturgicalReading` with `slot`, `referenceLabel`, and trimmed `Passage` (`OKR-3`).

## Invariants & Boundaries

- Binding invariants: `INV-1` (Licenciamento aberto de textos), `INV-3` (Zero segredos no repositório)
- Must not change: Contratos existentes de `src/domain/bible/types.ts`, adaptadores `Bible-API.com` e `helloao.org`, e regra Workbox `pd-bible-pt` em `src/app/pwa-config.ts`.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E03-REQ-02 | Dia comum e domingo/solenidade (Páscoa, Cinzas, Corpus Christi, Advento) | Retorna 3 leituras em dia comum e 4 em domingo/solenidade com ciclos A/B/C e I/II corretos | Teste unitário Vitest |
| E03-REQ-03 | Leitura com intervalos descontínuos (ex.: `Sl 22,1-3.4.5-6`) | `Passage` contém somente os versículos exatos solicitados em `ranges` | Teste unitário Vitest |
| E03-REQ-04 | Leitura PT de livro deuterocanônico (`WIS`, `SIR`, `TOB`, etc.) ausente na tradução ativa | Carrega JSON estático de `public/pd-bible/pt/`, marca `usedFallbackPd: true` e inclui atribuição Toma e Lê | Teste unitário / integração Vitest |
| E03-REQ-08 | Conclusão de `LiturgyService.loadDay` | Registra `liturgy:load-day` via `performance.measure` sem inflar o bundle inicial da aba Bíblia | Teste unitário + `npm run build` |
| E03-REQ-09 | Qualquer `LiturgicalReading` retornado | Contém `slot`, `referenceLabel` e `passage` com `scope.kind === 'verses'` | Teste unitário + `npm run typecheck` |

Verify: Executar `npm test` e `npm run build` confirmando os testes de datas móveis, dia comum, domingo com 2ª leitura, recorte de versículos, fallback deuterocanônico `CC-BY-4.0` em `public/pd-bible/pt/` e presença da medida `liturgy:load-day`.

## References

- parent — _bmad-output/initiative-v1/tickets/epic-liturgia-diaria/epic-liturgia-diaria.md, section Requirements
- architecture — _bmad-output/initiative-v1/tickets/epic-liturgia-diaria/arch-epic-liturgia-diaria/arch-epic-liturgia-diaria.md (AD-12, AD-13, AD-15)
- contract — _bmad-output/initiative-v1/tickets/epic-liturgia-diaria/arch-epic-liturgia-diaria/contract.yaml
- architecture — _bmad-output/initiative-v1/arch-spine-biblia-explicada-v1/arch-spine-biblia-explicada-v1.md (AD-2, AD-3, AD-5)
