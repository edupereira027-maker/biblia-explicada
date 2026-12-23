# Walkthrough: E02 Story 2.1 — Preferências de leitura

Target: commit `6c962e1` — `feat(preferences): ajustar fonte e tema de leitura com persistência local (#13)`
Current block: **Done (all 6 blocks accepted)**

---

- [x] **Block 1 — Intent** *(done)*
- [x] **Block 2 — Broad strokes** *(done)*
- [x] **Block 3 — Domínio e persistência de preferências** *(done)*
- [x] **Block 4 — Contexto global e tokens `:root`** *(done)*
- [x] **Block 5 — Painel `Aa` e integração no shell** *(done)*
- [x] **Block 6 — Periphery** *(done)*

---

## Block 1 — Intent

> **Problem:** O botão `Aa` no cabeçalho está desabilitado e não existe módulo de preferências de leitura; o leitor fica travado em `18px` e tema Noturno fixo, sem como ajustar conforto visual na Bíblia ou preparar o contrato global para a Liturgia Diária.
>
> **Approach:** Criar o domínio puro `src/domain/preferences/` (tipos, validação, passos `14px`–`26px`, temas `dark`/`light`/`sepia`, tokens CSS `:root` de `DESIGN.md` e store via `StoragePort`), o contexto React + painel `Aa` em `src/features/preferences/`, e conectar o `AppShell`/`App` aplicando as variáveis em `:root` com persistência em `biblia_explicada:v1:preferences`.

*Fonte: extraído literalmente da seção `## Intent` de [story-ajustar-tamanho-da-fonte-e-tema-de-leitura-com-persistencia-local-plan.md](../tickets/epic-preferencias-leitura/tickets/story-ajustar-tamanho-da-fonte-e-tema-de-leitura-com-persistencia-local-plan.md#L21-L27).*

---

## Block 2 — Broad strokes

Para entender o mecanismo de ponta a ponta, abra estes quatro pontos em ordem:

1. [types.ts](../../../src/domain/preferences/types.ts) — define os limites da fonte (`14px`–`26px`, passo `2px`), os padrões (`dark`, `18px`) e os mapas de tokens CSS dos três temas.
2. [preferences-store.ts](../../../src/domain/preferences/preferences-store.ts) — valida dados vindos do `StoragePort`, calcula passos de fonte, faz leitura/escrita com fallback silencioso e aplica os tokens em `:root`.
3. [PreferencesContext.tsx](../../../src/features/preferences/PreferencesContext.tsx) — carrega o estado salvo, sincroniza `:root` em `useLayoutEffect` e expõe `useReadingPreferences()` para qualquer aba.
4. [PreferencesSheet.tsx](../../../src/features/preferences/PreferencesSheet.tsx) — renderiza o painel `Aa` com `A−`/`A+` e seletor **Noturno / Claro / Sépia**, conectado ao [App.tsx](../../../src/app/App.tsx) e ao cabeçalho `z-50` em [AppShell.tsx](../../../src/shared/ui/AppShell.tsx).

---

## Block 3 — Domínio e persistência de preferências

A camada de domínio define um contrato versionado (`version: 1`) persistido exclusivamente no aparelho sob a chave `biblia_explicada:v1:preferences`, reutilizando `StoragePort` e `STORAGE_NAMESPACE`. Valores ausentes, corrompidos ou fora da faixa (`14`–`26` pares) retornam silenciosamente ao padrão (`dark`, `18px`) sem lançar exceções.

- Chave de armazenamento: [storage-port.ts](../../../src/domain/shared/storage-port.ts#L3-L5) (`PREFERENCES_KEY = 'preferences'`) e reexport em [index.ts](../../../src/domain/shared/index.ts#L3).
- Constantes e paletas `DESIGN.md`: [types.ts](../../../src/domain/preferences/types.ts#L9-L81).
- Validação, passo e fallback de storage: [preferences-store.ts](../../../src/domain/preferences/preferences-store.ts#L15-L74).
- Aplicação de tokens e `meta[name="theme-color"]`: [preferences-store.ts](../../../src/domain/preferences/preferences-store.ts#L76-L98).

---

## Block 4 — Contexto global e tokens `:root`

`PreferencesProvider` inicializa o estado a partir do `StoragePort`, aplica `data-theme`, `--reading-font-size` e as variáveis de cor no `:root` via `useLayoutEffect` (mantendo a atualização síncrona antes da pintura) e guarda uma `ref` para evitar stale closures em cliques rápidos consecutivos. As regras estáticas em CSS espelham os mesmos tokens para consistência antes e depois da hidratação.

- Provider e hook `useReadingPreferences()`: [PreferencesContext.tsx](../../../src/features/preferences/PreferencesContext.tsx#L38-L120).
- Variáveis `:root[data-theme="light"]` e `:root[data-theme="sepia"]`: [tokens.css](../../../src/shared/ui/tokens.css#L23-L52).

---

## Block 5 — Painel `Aa` e integração no shell

O cabeçalho agora habilita o botão `Aa` tanto na aba **Bíblia** quanto na aba **Liturgia**, com `z-50` para permanecer clicável mesmo quando outro sheet (`z-40`) está aberto, garantindo troca de overlay em 1 toque (`E02-REQ-02`). O `App` instancia um único `StoragePort` (aceitando injeção opcional para testes) e o compartilha entre o leitor bíblico e o `PreferencesProvider`.

- Painel `Aa` (`role="dialog"`, backdrop, `Esc`, alvos `>= 44×44px`): [PreferencesSheet.tsx](../../../src/features/preferences/PreferencesSheet.tsx#L13-L136).
- Tipo `ShellOverlay`, cabeçalho `z-50` e botão `Aa` nas duas abas: [AppShell.tsx](../../../src/shared/ui/AppShell.tsx#L5-L134).
- Composição do `PreferencesProvider`, toggle exclusivo de overlays e renderização de `PreferencesSheet`: [App.tsx](../../../src/app/App.tsx#L39-L143).

---

## Block 6 — Periphery

- Barrel export do domínio: [index.ts](../../../src/domain/preferences/index.ts) — reexporta tipos, constantes e helpers de preferências.
- Testes unitários de domínio: [preferences-store.test.ts](../../../src/domain/preferences/__tests__/preferences-store.test.ts) — validação, limites, fallback de storage e aplicação em `:root`.
- Testes de componente e integração: [PreferencesSheet.test.tsx](../../../src/features/preferences/__tests__/PreferencesSheet.test.tsx) — defaults, `A−`/`A+`, temas, exclusividade de sheets e persistência no `App`.
- Teste E2E mobile (`390×844`): [preferences.spec.ts](../../../e2e/preferences.spec.ts) — faixa `14px`–`26px`, temas Noturno/Claro/Sépia, reload, abas Bíblia/Liturgia, alvos `>= 44×44px` e zero overflow horizontal.
- Registro de dívida técnica: [deferred-work.md](../deferred-work.md#L9-L11) — mover `applyPreferencesToRoot` fora de `src/domain/` futuramente.
- Plano da story: [story-ajustar-tamanho-da-fonte-e-tema-de-leitura-com-persistencia-local-plan.md](../tickets/epic-preferencias-leitura/tickets/story-ajustar-tamanho-da-fonte-e-tema-de-leitura-com-persistencia-local-plan.md) — specs, matriz I/O e log de triagem.






