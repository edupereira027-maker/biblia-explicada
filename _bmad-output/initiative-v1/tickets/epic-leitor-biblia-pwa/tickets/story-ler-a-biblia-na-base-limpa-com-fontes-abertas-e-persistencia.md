---
id: 1
type: story
title: "Ler a Bíblia na base limpa com fontes abertas e persistência local"
parent: epic-leitor-biblia-pwa
covers:
  - E01-REQ-02
  - E01-REQ-06
  - E01-REQ-08
  - E01-REQ-09
  - E01-REQ-10
  - E01-REQ-11
okrs:
  - OKR-1
  - OKR-4
invariants:
  - INV-1
  - INV-3
  - INV-4
context:
  - _bmad-output/initiative-v1/ux-system-biblia-explicada-v1/DESIGN.md
  - _bmad-output/initiative-v1/ux-system-biblia-explicada-v1/EXPERIENCE.md
  - _bmad-output/initiative-v1/ux-system-biblia-explicada-v1/mockups/key-screens-serena-moderna.html
  - _bmad-output/initiative-v1/tickets/epic-leitor-biblia-pwa/arch-epic-leitor-biblia-pwa/arch-epic-leitor-biblia-pwa.md
  - _bmad-output/initiative-v1/tickets/epic-leitor-biblia-pwa/arch-epic-leitor-biblia-pwa/contract.yaml
after: []
refined: true
hitl: false
risk: medium
tracker_id: "5"
remote: "https://github.com/edupereira027-maker/biblia-explicada/issues/5"
tracker_status: backlog
---

# Ler a Bíblia na base limpa com fontes abertas e persistência local

## Description

Substitui o protótipo pela base limpa da v1 (contratos `src/domain/bible/` e `src/domain/shared/`, adaptadores `Bible-API.com` e `helloao.org`, shell mobile-first com barra inferior de 2 abas e tema Noturno padrão via `:root`) consumida pelas histórias 2 e 3. Entrega a primeira leitura bíblica completa (`João 1` em `bible-api:blivre`) com skeleton não bloqueante, persistência local da última leitura, recuperação de erro em `pt-BR`, fallback em memória e medição local de latência.

## Requirements

- **E01-REQ-02 — Navegação inferior e abertura padrão:** WHEN the user opens the app, the shell shall display the Bible screen and a two-tab bottom bar (`Bíblia`, `Liturgia`).
- **E01-REQ-06 (OKR-1) — Renderização confortável e persistência da última leitura:** WHEN a chapter loads, the reader shall render numbered verses using `:root` reading tokens without horizontal overflow.
- **E01-REQ-06 — Persistência local da última leitura:** WHEN a chapter loads, the reader shall save the active translation, USFM book, and chapter to `StoragePort`.
- **E01-REQ-06 — Abertura inicial padrão:** WHEN `StoragePort` holds no valid `last-reading` record, the reader shall load `bible-api:blivre` at `JHN` chapter `1`.
- **E01-REQ-08 — Carregamento não bloqueante:** WHILE a chapter loads, the reader shall display a text skeleton while keeping the header and bottom bar interactive.
- **E01-REQ-09 — Recuperação de erro em português:** IF a Bible provider fails with `AppError`, THEN the reader shall display a Portuguese error message with a `"Tentar novamente"` button.
- **E01-REQ-10 — Fallback de storage em memória:** IF browser `localStorage` throws an exception, THEN the storage adapter shall fall back to in-memory storage without throwing.
- **E01-REQ-11 (OKR-4) — Medição local de latência:** WHEN a chapter load completes, the Bible service shall record a local `performance.measure('bible:load-chapter')` entry.

## Invariants & Boundaries

- Binding invariants: `INV-1` (Licenciamento aberto de textos), `INV-3` (Zero segredos no repositório), `INV-4` (Dados apenas no aparelho)
- Must not change: Contrato canônico de 73 livros USFM (`AD-9`), prefixo `biblia_explicada:v1:` (`AD-6`) e tokens `:root` do tema Noturno padrão (`AD-4`).

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E01-REQ-02 | Abertura em `/` com viewport `390×844` | Tela `Bíblia` ativa, barra inferior `60px` com abas `Bíblia` e `Liturgia` (alvos ≥ `44px`) | Teste de componente (Testing Library) |
| E01-REQ-06 (OKR-1) | Sem `last-reading` salvo; resposta 200 de `JHN 1` | Versículos numerados renderizam com tokens `:root`, zero overflow horizontal e `last-reading` salvo | Teste unitário + componente |
| E01-REQ-06 (corrompido) | JSON inválido ou `version !== 1` em `last-reading` | Registro descartado silenciosamente; leitor abre `bible-api:blivre` em `JHN 1` | Teste unitário (Vitest) |
| E01-REQ-08 | Requisição de capítulo pendente | Skeleton de texto visível enquanto cabeçalho e barra inferior seguem clicáveis | Teste de componente |
| E01-REQ-09 | Adaptador rejeita com `AppError('NETWORK')` | Mensagem amigável em `pt-BR` (sem código HTTP/jargão) e botão `"Tentar novamente"` recarrega | Teste de componente |
| E01-REQ-10 | `localStorage.setItem` lança `SecurityError` / `QuotaExceededError` | Adaptador marca `isMemoryFallback = true` e mantém leitura funcionando sem crash | Teste unitário (Vitest) |
| E01-REQ-11 (OKR-4) | Carga concluída de capítulo | `performance.getEntriesByName('bible:load-chapter')` contém duração > 0 sem envio externo | Teste unitário (Vitest) |
| Portão de qualidade | Execução local | `npm run typecheck`, `npm run lint`, `npm test` e `npm run build` passam com saída 0 | CLI |

Verify: Abrir o app em viewport mobile (`390×844`), ver `João 1` carregado no tema Noturno sem overflow horizontal, confirmar `bible:load-chapter` no DevTools, recarregar preservando a última leitura e validar `"Tentar novamente"` ao simular queda de rede.

## References

- parent — _bmad-output/initiative-v1/tickets/epic-leitor-biblia-pwa/epic-leitor-biblia-pwa.md, section Requirements
- design — _bmad-output/initiative-v1/ux-system-biblia-explicada-v1/DESIGN.md, sections Colors, Typography, Layout & Spacing, Components
- design — _bmad-output/initiative-v1/ux-system-biblia-explicada-v1/EXPERIENCE.md#information-architecture
- design — _bmad-output/initiative-v1/ux-system-biblia-explicada-v1/EXPERIENCE.md#voice-and-tone
- design — _bmad-output/initiative-v1/ux-system-biblia-explicada-v1/EXPERIENCE.md#state-patterns
- design — _bmad-output/initiative-v1/ux-system-biblia-explicada-v1/EXPERIENCE.md#accessibility-floor
- design — _bmad-output/initiative-v1/ux-system-biblia-explicada-v1/mockups/key-screens-serena-moderna.html
- architecture — _bmad-output/initiative-v1/tickets/epic-leitor-biblia-pwa/arch-epic-leitor-biblia-pwa/arch-epic-leitor-biblia-pwa.md (AD-8, AD-9, AD-11)
- architecture — _bmad-output/initiative-v1/tickets/epic-leitor-biblia-pwa/arch-epic-leitor-biblia-pwa/contract.yaml

## Notes

- Decision (2026-12-21): `plan_checkpoint = true` mantido nesta história por estabelecer a base limpa da v1 e os contratos compartilhados de `E02`–`E04`.
- Decision (2026-12-21): Implementar `slicePassage`, `resolveValidReference`, `parseTranslationId`, `getLocalDateIso` e a tabela canônica de 73 livros USFM exatamente conforme `contract.yaml`.
