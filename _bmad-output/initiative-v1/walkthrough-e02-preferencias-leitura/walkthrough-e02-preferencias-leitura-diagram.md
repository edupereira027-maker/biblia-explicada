# Diagrama de sequência — E02 Preferências de leitura (6c962e1)

Legenda: `[NEW]` arquivo novo · `[CHANGED]` arquivo alterado.

```mermaid
sequenceDiagram
  autonumber
  participant User as Usuário
  participant App as App.tsx [CHANGED]
  participant Shell as AppShell.tsx [CHANGED]
  participant Sheet as PreferencesSheet.tsx [NEW]
  participant Ctx as PreferencesContext.tsx [NEW]
  participant Store as preferences-store.ts [NEW]
  participant Storage as StoragePort (local) [CHANGED key]
  participant Root as DOM :root + meta theme-color

  Note over App,Root: Inicialização e restauração local (E02-REQ-01, 07, 08)
  App->>Ctx: monta PreferencesProvider com defaultStorage
  Ctx->>Store: chama loadPreferences(storage)
  Store->>Storage: lê chave biblia_explicada:v1:preferences
  Storage-->>Store: retorna registro salvo ou null ou erro
  Store->>Store: valida via validatePreferences (fallback 18px dark)
  Store-->>Ctx: retorna ReadingPreferences válido
  Ctx->>Store: useLayoutEffect chama applyPreferencesToRoot
  Store->>Root: define data-theme, --reading-font-size, tokens e theme-color

  Note over User,Root: Abertura do painel Aa e troca exclusiva (E02-REQ-02)
  User->>Shell: toca em Aa (header z-50 nas abas Bíblia/Liturgia)
  Shell->>App: chama onOpenPreferences
  App->>App: alterna activeOverlay para preferences (fecha outro sheet)
  App->>Sheet: renderiza PreferencesSheet (role=dialog)

  Note over User,Root: Ajuste de fonte ou tema (E02-REQ-03..06, 09)
  User->>Sheet: clica em A− / A+ ou Noturno / Claro / Sépia
  Sheet->>Ctx: chama decreaseFontSize / increaseFontSize / setTheme
  Ctx->>Store: calcula stepFontSize (14..26, passo 2) se fonte
  Ctx->>Store: chama savePreferences(storage, next)
  Store->>Storage: grava ReadingPreferences v1 (ignora falha silenciosamente)
  Ctx->>Store: useLayoutEffect chama applyPreferencesToRoot(next)
  Store->>Root: atualiza tokens CSS imediatamente em todas as abas
```
