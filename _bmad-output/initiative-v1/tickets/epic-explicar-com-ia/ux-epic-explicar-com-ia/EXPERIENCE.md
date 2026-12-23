---
name: "E04 — Explicar com IA (Bíblia e Liturgia)"
status: final
updated: "2026-12-23"
sources:
  - ../epic-explicar-com-ia.md
  - ../arch-epic-explicar-com-ia/arch-epic-explicar-com-ia.md
  - ../../../ux-system-biblia-explicada-v1/DESIGN.md
  - ../../../ux-system-biblia-explicada-v1/EXPERIENCE.md
  - ../../../../src/features/bible/BibleReaderPage.tsx
  - ../../../../src/features/bible/ChapterView.tsx
  - ../../../../src/features/liturgy/LiturgyPage.tsx
  - ../../../../src/features/preferences/PreferencesSheet.tsx
  - ../../../../src/shared/ui/AppShell.tsx
---

# EXPERIENCE.md — E04: Explicar com IA (Bíblia e Liturgia)

Este contrato define as telas, fluxos, estados, padrões de componentes e microcopy do épico **E04: Explicar com IA**, herdando sem alteração todos os tokens visuais de [DESIGN.md](../../../ux-system-biblia-explicada-v1/DESIGN.md) e as regras globais de [EXPERIENCE.md (v1)](../../../ux-system-biblia-explicada-v1/EXPERIENCE.md). Em caso de conflito, os contratos markdown (`DESIGN.md` e `EXPERIENCE.md`) prevalecem sobre o protótipo HTML.

## Screens and IA

| Superfície | Como acessar | Propósito | Cobre REQ |
|---|---|---|---|
| **Leitor da Bíblia — Seleção e Gatilhos IA** (`ChapterView` + `BibleReaderPage`) | Aba `Bíblia` (`/`) | Permitir seleção múltipla de versículos por toque simples, exibir barra flutuante **"Explicar N versículos"** com botão limpar (`×`) e oferecer o botão discreto **"Explicar capítulo"** no topo e no rodapé do capítulo | `E04-REQ-01`, `E04-REQ-02` |
| **Leitor da Liturgia — Gatilho IA** (`LiturgyPage`) | Aba `Liturgia` (`/liturgia`) | Conectar o botão flutuante existente **"Explicar esta leitura"** à gaveta global de explicação para `1ª Leitura`, `Salmo`, `2ª Leitura` (quando houver) e `Evangelho` | `E04-REQ-03` |
| **Gaveta de Explicação IA** (`ExplanationDrawer` via `AppShell`) | Barra flutuante na Bíblia/Liturgia ou botão **"Explicar capítulo"** | Exibir referência exata da passagem, streaming progressivo em **"Em linguagem simples"** e **"Como aplicar hoje"**, fallback **"Copiar prompt e abrir no Gemini ↗"** (com fallback manual se clipboard falhar) e aviso para passagens > 12.000 caracteres | `E04-REQ-04`, `E04-REQ-07`, `E04-REQ-08`, `E04-REQ-09`, `E04-REQ-10`, `E04-REQ-11`, `E04-REQ-12` |
| **Sheet `Aa` — Seção "Conta gratuita de IA"** (`PreferencesSheet`) | Botão `Aa` no cabeçalho (`Bíblia` ou `Liturgia`) | Mostrar status da sessão local (`Conectado à sua conta gratuita` ou `Nenhuma conta conectada`) e permitir conectar ou desconectar em 1 toque | `E04-REQ-05`, `E04-REQ-06` |
| **Retorno OAuth** (`/auth/callback`) | Redirecionamento automático do OpenRouter | Trocar o código PKCE pelo token salvo apenas no aparelho, restaurar a rota anterior (`/` ou `/liturgia`) e reabrir a gaveta retomando a explicação pendente | `E04-REQ-05`, `E04-REQ-06` |

- **Profundidade máxima de overlays:** `AppShell` mantém no máximo 1 overlay aberto (`ShellOverlay`: `'none' | 'reference' | 'translation' | 'preferences' | 'ai-explanation'`). Abrir a Gaveta de Explicação IA oculta a barra contextual flutuante e fecha qualquer outro sheet aberto.
- **Responsividade da Gaveta IA:**
  - **Celular (`< 768px`):** *bottom sheet* sobre backdrop translúcido (`max-height: 85dvh`, cantos superiores `{rounded.md}`).
  - **Desktop (`>= 768px`):** **painel lateral direito** (`420px`, borda esquerda `{colors.border-hairline}`) mantendo a coluna de leitura visível ao lado para comparação direta com o texto bíblico.

## Key Flows

### Fluxo 1 — Explicar 1 ou mais versículos na Bíblia (`E04-REQ-01`, `E04-REQ-04`, `E04-REQ-07`, `E04-REQ-12`)
*Protagonista: Lucas, lendo João 15 no celular.*

1. Lucas toca nos versículos `4` e `5` em `ChapterView`. O leitor destaca cada versículo selecionado com fundo `{colors.accent-soft}` e borda esquerda `{colors.accent}`.
2. A barra contextual flutuante sobe acima da navegação inferior exibindo **"Explicar 2 versículos"**, a referência compacta `João 15:4–5` e o botão limpar (`×`).
3. Lucas toca na barra flutuante. O app oculta a barra, abre a `ExplanationDrawer` com o badge `João 15:4–5` e inicia o streaming SSE enviando exatamente os versículos 4 e 5 (`INV-6`).
4. **Clímax:** O texto aparece progressivamente sob **"Em linguagem simples"** e **"Como aplicar hoje"**, usando o mesmo tema e `--reading-font-size` da leitura (`AD-20`). Lucas fecha a gaveta e continua a leitura exatamente onde parou.

*Ramificações de recuperação:*
- **Sem conta conectada (`E04-REQ-10`):** a gaveta exibe o estado `disconnected` com o botão primário **"Copiar prompt e abrir no Gemini ↗"** e o botão secundário **"Conectar conta gratuita OpenRouter"**.
- **Troca de capítulo ou tradução:** o leitor limpa automaticamente a seleção de versículos e cancela qualquer streaming ativo (`E04-REQ-09`).

### Fluxo 2 — Explicar capítulo inteiro na Bíblia (`E04-REQ-02`, `E04-REQ-04`)
*Protagonista: Lucas, querendo uma visão geral de João 15 ou Salmo 119.*

1. Lucas toca no botão discreto **"Explicar capítulo"** posicionado logo abaixo do título `João 15` (ou no botão equivalente ao fim do capítulo, após concluir a leitura).
2. A `ExplanationDrawer` abre com o badge `João 15 (capítulo inteiro)` e inicia o streaming com o texto completo do capítulo.
3. **Clímax:** Lucas recebe a explicação do capítulo inteiro sem precisar selecionar versículo por versículo.

*Ramificação de limite (`E04-REQ-04`):* se o capítulo ultrapassar **12.000 caracteres** (ex.: Salmo 119), a gaveta exibe o estado `too-long`, informa o limite sem truncar o texto e orienta o usuário a voltar e selecionar um bloco de versículos.

### Fluxo 3 — Explicar leitura da Liturgia Diária (`E04-REQ-03`, `E04-REQ-07`)
*Protagonista: Clara, acompanhando a missa de domingo no celular.*

1. Na aba `Liturgia`, Clara navega até o `Evangelho` (ou `1ª Leitura`, `Salmo`, `2ª Leitura`) e toca no botão flutuante **"Explicar esta leitura"**.
2. A `ExplanationDrawer` abre com o badge da leitura ativa (ex.: `Evangelho · Jo 15:1–8`), incluindo o refrão do salmo no contexto quando aplicável, e exibe a explicação em streaming.
3. **Clímax:** Clara lê a aplicação prática durante a reflexão e fecha a gaveta voltando instantaneamente à mesma leitura.

### Fluxo 4 — Conectar conta gratuita OpenRouter com retomada automática e gerenciar no sheet `Aa` (`E04-REQ-05`, `E04-REQ-06`)
*Protagonista: Lucas, conectando sua conta pela primeira vez.*

1. Na `ExplanationDrawer` (estado `disconnected`), Lucas toca em **"Conectar conta gratuita OpenRouter"**.
2. O app salva o pedido pendente e a rota atual em `sessionStorage` e redireciona para a autorização do OpenRouter.
3. Ao retornar em `/auth/callback`, o app troca o código PKCE pelo token local (`INV-4`), limpa `?code=` da URL, restaura a rota anterior e reabre automaticamente a `ExplanationDrawer` iniciando a explicação pendente.
4. **Clímax:** Lucas não precisa selecionar o trecho novamente. Sempre que quiser, pode abrir `Aa`, conferir **"Conectado à sua conta gratuita"** e tocar em **"Desconectar conta"**.

*Ramificação de falha no retorno OAuth:* se a troca de código falhar ou expirar, o app restaura a rota anterior e abre a gaveta exibindo aviso claro + botão primário **"Copiar prompt e abrir no Gemini ↗"**.

## State Patterns

### Matriz de estados das superfícies de E04

| Estado | Superfície | Comportamento obrigatório | Cobre REQ |
|---|---|---|---|
| **Seleção vazia (`idle`)** | Bíblia (`ChapterView`) | O leitor não exibe a barra contextual flutuante e mantém visíveis os botões discretos **"Explicar capítulo"** no topo e no rodapé. | `E04-REQ-01`, `E04-REQ-02` |
| **Versículos selecionados (`selected`)** | Bíblia (`ChapterView`) | O leitor destaca cada versículo selecionado com `{colors.accent-soft}` e borda esquerda `{colors.accent}` e exibe a barra flutuante **"Explicar N versículos"** + referência compacta + botão limpar (`×`). | `E04-REQ-01` |
| **Desconectado (`disconnected`)** | Gaveta IA | A gaveta exibe aviso acolhedor sem bloquear o usuário, mostra o botão primário **"Copiar prompt e abrir no Gemini ↗"** e o botão secundário **"Conectar conta gratuita OpenRouter"**. | `E04-REQ-10` |
| **Conectando (`connecting`)** | Gaveta IA | A gaveta exibe o badge da referência e o indicador **"Preparando explicação…"** com pulso sutil (desativado em `prefers-reduced-motion: reduce`) e inicia timer de 15 segundos. | `E04-REQ-07`, `E04-REQ-09` |
| **Streaming (`streaming`)** | Gaveta IA | A gaveta revela o texto progressivamente com cursor de escrita nas seções **"Em linguagem simples"** e **"Como aplicar hoje"**; fechar a gaveta ou trocar de aba/capítulo aciona `AbortController.abort()`. | `E04-REQ-07`, `E04-REQ-09` |
| **Completo (`complete`)** | Gaveta IA | A gaveta exibe as duas seções estruturadas com `--reading-font-size` e tema ativo, sem salvar histórico em disco (`INV-4`). | `E04-REQ-07`, `E04-REQ-12` |
| **Resposta fora do padrão (`raw`)** | Gaveta IA | Se o modelo omitir os cabeçalhos esperados, a gaveta renderiza o texto bruto completo no corpo de leitura sem exibir erro. | `E04-REQ-08` |
| **Limite gratuito (`RATE_LIMITED` / `429`)** | Gaveta IA | A gaveta não faz retry automático; exibe aviso de limite atingido, botão primário **"Copiar prompt e abrir no Gemini ↗"** e botão secundário **"Tentar novamente"**. | `E04-REQ-11` |
| **Sessão expirada (`AUTH_EXPIRED` / `401`)** | Gaveta IA | O app limpa a sessão local; a gaveta exibe aviso de conexão expirada, botão primário **"Copiar prompt e abrir no Gemini ↗"** e botão secundário **"Reconectar conta gratuita"**. | `E04-REQ-11` |
| **Timeout 15s ou erro de rede (`NETWORK`)** | Gaveta IA | O app cancela a requisição após 15s sem primeiro token; a gaveta exibe aviso de demora/conexão, botão primário **"Copiar prompt e abrir no Gemini ↗"** e botão secundário **"Tentar novamente"**. | `E04-REQ-09`, `E04-REQ-11` |
| **Clipboard bloqueado (`manual-copy`)** | Gaveta IA | Se `navigator.clipboard.writeText` falhar, a gaveta exibe um bloco discreto com o prompt pronto em `<textarea readonly>`, botão **"Copiar texto"** e botão primário **"Abrir Gemini ↗"**. | `E04-REQ-10` |
| **Passagem > 12.000 caracteres (`too-long`)** | Gaveta IA | A gaveta bloqueia o envio sem truncar o texto, informa o limite de 12.000 caracteres e oferece o botão **"Voltar e selecionar versículos"**. | `E04-REQ-04` |
| **Conta IA no sheet `Aa`** | `PreferencesSheet` | Exibe indicador visual + texto (`Conectado à sua conta gratuita` com botão **"Desconectar conta"** ou `Nenhuma conta conectada` com botão **"Conectar conta gratuita"**). | `E04-REQ-05`, `E04-REQ-06` |

### Keyframe Storyboard — Gaveta de Explicação IA

```text
K0 Acionamento (Barra flutuante / Explicar capítulo / Explicar esta leitura)
  ├─ Passagem > 12.000 chars ──▶ K-Limit (aviso + "Voltar e selecionar versículos")
  ├─ Sem sessão OpenRouter   ──▶ K-Disconnected (Gemini primário + Conectar secundário)
  └─ Com sessão OpenRouter   ──▶ K1 Conectando ("Preparando explicação…", timer 15s)
                                   ├─ 1º token ≤ 15s ──▶ K2 Streaming ──▶ K3 Completo (2 seções ou raw)
                                   └─ 401/429/rede/15s ─▶ K-Error (sem auto-retry + Gemini primário + ação manual)
```

## Component Patterns

- **Bloco de versículo selecionável (`ChapterView`):** toque simples alterna seleção múltipla (contígua ou não). Mantém distinção visual clara entre destaque temporário de salto (`jumpedVerse`, com anel) e seleção para IA (`selected`, fundo `{colors.accent-soft}` + borda esquerda `{colors.accent}`).
- **Botão "Explicar capítulo" (Opção A):** pílula discreta (`min-height: 44px`, borda `{colors.border-hairline}`, fundo `{colors.surface-raised}`, texto `{colors.accent}`) posicionada logo abaixo do título do capítulo e repetida no rodapé após o último versículo.
- **Barra contextual flutuante (`floating-explain-bar`):** fixa em `bottom-[72px]`, largura máxima `{spacing.reading-max-width}` (`640px`), altura mínima `48px`, raio `{rounded.md}`, fundo `{colors.accent}` e texto `{colors.accent-ink}`. À esquerda: ação principal (**"Explicar 1 versículo"** / **"Explicar N versículos"** + referência compacta); à direita: botão limpar (`×`, `48×48px`) separado por divisória sutil.
- **Gaveta de Explicação IA (`ExplanationDrawer`):**
  - Cabeçalho fixo com badge da referência exata (`{colors.accent-soft}` / `{colors.accent}`) e botão fechar (`×`, `44×44px`).
  - Corpo rolável onde apenas o texto da explicação herda `--reading-font-size` e `line-height: 1.72`; títulos de seção (`13px` caixa alta), alertas (`14px`) e botões (`14px`, altura mínima `44px`–`48px`) permanecem em tamanho fixo de UI (`AD-20`).
  - No desktop (`>= 768px`), ocupa painel lateral direito (`420px`) sem bloquear a leitura ao lado.
- **Seção "Conta gratuita de IA" (`PreferencesSheet`):** cartão discreto ao final do sheet `Aa` com borda `{colors.border-hairline}`, fundo `{colors.surface-base}`, ponto de status (`verde` conectado / `neutro` desconectado), descrição curta de privacidade no aparelho (`INV-4`) e 1 botão de ação (`Conectar conta gratuita` ou `Desconectar conta`).

## Microcopy and Accessibility

### Voz e microcopy (`pt-BR`, zero jargão técnico)

| Usar | Evitar |
|---|---|
| `"Explicar 1 versículo"` / `"Explicar 2 versículos"` / `"Explicar capítulo"` | `"Enviar seleção para LLM"` |
| `"Preparando explicação…"` | `"Aguardando stream SSE..."` |
| `"Em linguagem simples"` e `"Como aplicar hoje"` | `"Resumo"` e `"Conclusão"` |
| `"Copiar prompt e abrir no Gemini ↗"` | `"Fallback Gemini Web"` |
| `"O serviço gratuito atingiu o limite de uso neste momento. Você pode abrir esta explicação direto no Gemini com o texto já pronto."` | `"HTTP 429 Too Many Requests"` |
| `"Sua conexão expirou. Desconectamos sua sessão local por segurança."` | `"401 Unauthorized: AUTH_EXPIRED"` |
| `"Este capítulo passa de 12.000 caracteres. Toque nos versículos que deseja estudar e explique em blocos menores."` | `"Payload exceeded 12000 chars"` |
| `"Conectado à sua conta gratuita"` / `"Desconectar conta"` | `"OpenRouter PKCE key ativa"` |

### Piso de legibilidade e conforto (herdado do sistema v1)
- Todos os alvos de toque (botões de explicar, limpar `×`, fechar `×`, conectar/desconectar) mantêm mínimo de `44×44px` (`48px` na barra flutuante e CTA primário).
- Aumentar `--reading-font-size` até `26px` expande apenas o corpo da explicação sem quebrar cabeçalho, badges ou botões da gaveta.
- `Escape` fecha a gaveta ou o sheet `Aa`; `prefers-reduced-motion: reduce` desativa animações de pulso/cursor mantendo transições instantâneas.

## Mockups and Visual References

- **Protótipo interativo promovido (E04 base):** [mockups/e04-explicar-com-ia.html](mockups/e04-explicar-com-ia.html) — cobre celular (`390px`), desktop (painel lateral direito), os 3 temas (`Noturno`, `Claro`, `Sépia`), escala de fonte, seleção múltipla, barra flutuante, botão **"Explicar capítulo"** (topo e rodapé), todos os 9 estados da `ExplanationDrawer` e a seção **"Conta gratuita de IA"** no sheet `Aa`. Os contratos `DESIGN.md` e `EXPERIENCE.md` prevalecem em caso de conflito.
- **Protótipo interativo promovido (Contexto histórico — Story #9):** [mockups/story-contexto-historico.html](mockups/story-contexto-historico.html) — valida a barra flutuante **Opção A**, os pares de acionadores no capítulo e na Liturgia, e a **janela unificada com abas (`Explicação` | `Contexto histórico`)** em todos os estados e temas.

## Addendum — Contexto histórico na mesma janela (Story #9)

A consulta de **Contexto histórico** vive como uma **aba dedicada dentro da mesma `ExplanationDrawer`** (mantendo 1 único overlay `'ai-explanation'` no `AppShell`, sem empilhar nem criar uma segunda gaveta) com chamada de IA independente.

### Acionadores (Opção A — mobile-first, alvos ≥ `44px`)
- **Bíblia (versículos selecionados):** a barra contextual flutuante passa a usar cartão de 2 linhas (`surface-raised` + borda `border-hairline`):
  - *Linha superior compacta:* referência + contagem (`João 15:4–5 · 2 versículos`) e botão limpar (`×`).
  - *Linha inferior (grade 50/50):* botão primário **`Explicar`** (`{colors.accent}`) e botão secundário **`Contexto histórico`** (`{colors.reading-bg}` com borda `{colors.border-hairline}`), ambos com altura mínima `44px`.
- **Bíblia (capítulo inteiro — topo e rodapé):** par de pílulas lado a lado (`min-height: 44px`): **`Explicar capítulo`** | **`Contexto histórico`**.
- **Liturgia Diária:** barra contextual inferior com 2 botões lado a lado (`min-height: 44px`): **`Explicar leitura`** | **`Contexto histórico`**.

### Comportamento da janela unificada (`Explicação` | `Contexto histórico`)
- **Abas segmentadas no cabeçalho da gaveta:** logo abaixo do badge da referência e do botão `×`, duas abas (`Explicação` | `Contexto histórico`) permitem abrir diretamente no modo acionado ou alternar entre os dois modos sem fechar a janela.
- **Aba `Explicação` inalterada:** preserva integralmente o fluxo de chamada, o parsing e as seções **"Em linguagem simples"** e **"Como aplicar hoje"**.
- **Aba `Contexto histórico` (chamada independente):**
  - Exibe a resposta em **texto contínuo** (parágrafos fluidos, sem dividir em caixas/seções rígidas), herdando `--reading-font-size`, `line-height: 1.72` e o tema ativo (`Noturno`, `Claro` ou `Sépia`), sem persistir histórico (`INV-4`).
  - **Cancelamento:** fechar a gaveta, trocar de aba na gaveta durante o streaming ou mudar de capítulo/leitura dispara `AbortController.abort()`.
  - **Retomada OAuth PKCE:** `pendingRequest` em `sessionStorage` registra a aba de origem (`explanation` vs. `historical-context`) para reabrir a janela exatamente na aba solicitada após `/auth/callback`.

### Microcopy e estados específicos (timeout 60s)
- **Conectando (`connecting`):** `"Reunindo o contexto histórico… pode levar até 1 minuto."` (timer de 60s para o primeiro token).
- **Passagem > 12.000 caracteres (`too-long`):** `"Este trecho passa de 12.000 caracteres. Para manter a resposta fiel ao texto, volte e selecione menos versículos."` + botão **"Voltar e selecionar versículos"**.
- **Sem conta (`disconnected`), limite (`429`), sessão expirada (`401`) ou timeout 60s / rede:** zero auto-retry, mensagem clara em português (sem códigos técnicos) e botão primário **"Copiar prompt e abrir no Gemini ↗"** copiando o prompt exato de contexto histórico (`INV-5`, `INV-6`).
