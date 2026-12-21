---
name: "Bíblia Explicada — v1"
status: final
sources:
  - ../initiative-v1.md
  - ../prd-biblia-explicada-v1/prd-biblia-explicada-v1.md
  - ../arch-spine-biblia-explicada-v1/arch-spine-biblia-explicada-v1.md
updated: "2026-12-21"
---

# EXPERIENCE.md — Bíblia Explicada v1

## Foundation

- **Escopo:** Contrato comportamental compartilhado entre os épicos `E01` (Leitor da Bíblia PWA), `E02` (Preferências de Leitura), `E03` (Liturgia Diária) e `E04` (Explicar com IA).
- **Formato:** PWA mobile-first (`390×844` como viewport primário), com layout responsivo centralizado no desktop (`>= 768px`).
- **Relação com contratos:** [DESIGN.md](DESIGN.md) define tokens visuais, cores, tipografia e anatomia; este documento define navegação, voz, padrões comportamentais, estados globais e fluxos entre épicos. Ambos prevalecem sobre qualquer protótipo HTML em caso de conflito.
- **Padrão inicial:** O app abre no tema **Noturno** por padrão, com opção instantânea para **Claro** e **Sépia** persistida apenas no aparelho (`INV-4`).

## Information Architecture

| Superfície | Rota | Como acessar | Propósito |
|---|---|---|---|
| **Bíblia** (`E01`) | `/` | Abertura do app / aba `Bíblia` | Ler capítulos em traduções abertas (`PT`, `ES`, `EN`), trocar livro/capítulo/tradução e selecionar versículos ou capítulo para explicar |
| **Liturgia Diária** (`E03`) | `/liturgia` | Aba `Liturgia` | Exibir a **data de hoje em destaque** (no fuso local), navegar por arrastar lateral ou abas entre `1ª Leitura`, `Salmo`, `2ª Leitura` (quando houver) e `Evangelho`, e pedir explicação com 1 toque |
| **Seletor de Livro, Capítulo e Versículo** (`E01`) | Overlay (sheet) | Toque na referência do topo (`João 15 ▾`) | Filtrar/buscar o livro (com filtro de texto + `AT`/`NT`), escolher o **capítulo** e opcionalmente ir direto a um **versículo** específico |
| **Seletor de Bíblia / Tradução** (`E01`) | Overlay (sheet) | Toque na pílula da tradução no topo (`BLivre · PT ▾`) | Escolher qual Bíblia/tradução aberta ler, agrupada por idioma (`PT`, `ES`, `EN`) com indicação da fonte (`Bible-API.com`, `helloao.org` e futuras fontes) |
| **Preferências de Leitura & Conta IA** (`E02` / `E04`) | Popover / sheet | Botão `Aa` no topo | Ajustar tamanho da fonte (`A−` / `A+`), escolher tema (**Noturno**, **Claro**, **Sépia**) e ver/gerenciar status da conta gratuita OpenRouter |
| **Gaveta de Explicação IA** (`E04`) | Bottom sheet (mobile) / painel lateral (desktop) | Barra **"Explicar N versículos"**, **"Explicar capítulo"** ou **"Explicar esta leitura"** | Exibir explicação em **"Em linguagem simples"** e **"Como aplicar hoje"**, conectar OpenRouter ou acionar fallback **"Abrir no Gemini"** |
| **Retorno OAuth OpenRouter** (`E04`) | `/auth/callback` | Redirecionamento externo do OpenRouter | Trocar o código PKCE pelo token local (`INV-4`) e retornar automaticamente à leitura anterior |

**Regras de chrome e navegação:**
- **Rodapé fixo (`bottom-nav`):** apenas 2 abas principais (**Bíblia** e **Liturgia**), sem menu hambúrguer nem 3ª aba fixa na v1.
- **Data de hoje na Liturgia:** a tela `/liturgia` exibe sempre a data atual por extenso (ex.: *Segunda-feira, 21 de dezembro*) e o tempo litúrgico no topo da leitura; ao consultar outra data, exibe atalho rápido **"Hoje"** para retornar.
- **Profundidade máxima de modais:** no máximo **1 camada** aberta sobre a leitura (nunca empilhar um sheet sobre outro). Abrir `Aa` fecha qualquer seletor anterior; abrir a gaveta de Explicação IA substitui a barra contextual flutuante.
- **Breakpoints:** `< 768px` (mobile: coluna única, `bottom-nav`, bottom sheet de até 85% da altura); `>= 768px` (desktop: coluna de leitura centralizada até `640px`, cabeçalho expandido e gaveta de explicação em painel lateral ou modal centrado).

→ Referência de composição: [key-screens-serena-moderna.html](mockups/key-screens-serena-moderna.html). Os contratos `DESIGN.md` e `EXPERIENCE.md` prevalecem em caso de conflito.

## Voice and Tone

Microcopy de interface em português brasileiro (`pt-BR`): acolhedor, claro, respeitoso e direto ao ponto. Nunca expor jargão técnico (`OAuth`, `PKCE`, `token`, `HTTP 429`, `USFM`, `CORS`) ao usuário final.

| Usar | Evitar |
|---|---|
| `"Explicar 2 versículos"` / `"Explicar capítulo"` / `"Explicar esta leitura"` | `"Gerar resposta LLM"` / `"Executar prompt"` |
| `"Em linguagem simples"` e `"Como aplicar hoje"` | `"Resumo exegético"` / `"Output da IA"` |
| `"Sem conta conectada — copie o pedido pronto e abra no Gemini"` | `"Erro 401: UserAiSession ausente"` |
| `"O serviço gratuito atingiu o limite agora. Você pode abrir esta explicação direto no Gemini."` | `"Rate limit exceeded (429)"` |
| `"Não foi possível carregar este capítulo. Verifique sua conexão e tente novamente."` | `"NetworkError when attempting to fetch resource"` |
| `"Conectado à sua conta gratuita"` / `"Desconectar conta"` | `"OAuth PKCE token ativo em localStorage"` |

## Component Patterns

Regras comportamentais compartilhadas (anatomia visual em [DESIGN.md#components](DESIGN.md#components)):

| Componente | Onde vive | Regras comportamentais |
|---|---|---|
| **Seletor de referência** | Topo (`Bíblia` e `Liturgia`) | Na Bíblia abre o sheet de **Livro (com campo de filtro + `AT`/`NT`) → Capítulo → Versículo** (permitindo abrir o capítulo inteiro ou saltar e destacar um versículo específico); na Liturgia exibe a data atual e permite navegar entre datas com retorno em 1 toque para **"Hoje"**. |
| **Seletor de Bíblia / Tradução** | Topo (`Bíblia`) | Exibe a sigla/idioma da tradução ativa (ex.: `BLivre · PT ▾`) e abre um sheet listando todas as Bíblias abertas disponíveis agrupadas por idioma (`PT`, `ES`, `EN`) com indicação da fonte; trocar a tradução recarrega o mesmo livro/capítulo selecionado. |
| **Popover `Aa` (Preferências)** | Topo (ambas as telas) | Aplica tamanho da fonte (`14px`–`26px`, passos de `2px`) e tema (**Noturno**, **Claro**, **Sépia**) instantaneamente em `:root` (`AD-4`) e persiste localmente (`INV-4`). Inclui status discreto da conta OpenRouter. |
| **Seleção de versículos** | `Bíblia` (`E01` + `E04`) | Toque simples alterna seleção de 1 ou mais versículos (contíguos ou não). Enquanto houver ≥ 1 versículo selecionado, a barra contextual sobe exibindo contagem, referência e botão de limpar (`×`). Trocar de capítulo limpa a seleção. |
| **Botão "Explicar capítulo"** | `Bíblia` (`E01` + `E04`) | Botão discreto no topo/fim do capítulo que dispara a explicação do capítulo inteiro sem exigir seleção manual de versículos. |
| **Carrossel + Abas da Liturgia** | `Liturgia` (`E03`) | Abas em pílula em linha única sem barra de rolagem horizontal (todas as 3 ou 4 leituras do dia visíveis juntas), sincronizadas bidirecionalmente com o arrastar lateral (`scroll-snap` horizontal) do texto. |
| **Gaveta de Explicação IA** | Overlay global (`E04`) | Exibe referência exata da `Passage` (`INV-6`). Inicia streaming SSE imediatamente; fechar a gaveta ou trocar de tela dispara `AbortController` para cancelar a chamada em andamento. |

## State Patterns

| Estado | Superfície | Tratamento |
|---|---|---|
| **Carregamento inicial (leitura/liturgia)** | Bíblia / Liturgia | Skeleton de linhas no ritmo do texto (sem spinner bloqueante de tela cheia); mantém cabeçalho e navegação utilizáveis (`OKR-4`). |
| **Carregamento em cache** | Bíblia / Liturgia | Renderização imediata (≤ 500ms via runtime cache do Service Worker — `AD-5`). |
| **Streaming de Explicação IA** | Gaveta IA | Mostra badge da referência + aviso curto `"Preparando explicação…"` e vai revelando o texto progressivamente; se nenhum token chegar em 15s, cancela e exibe fallback Gemini (`OKR-4`, `INV-5`). |
| **Sem conta conectada (`disconnected`)** | Gaveta IA | Sem bloquear com formulário: oferece botão primário **"Copiar prompt e abrir no Gemini ↗"** (copia texto exato + abre `gemini.google.com/app`) e botão secundário **"Conectar conta gratuita OpenRouter"** (`INV-5`). |
| **Limite gratuito (`RATE_LIMITED` / `429`) ou sessão expirada (`AUTH_EXPIRED`)** | Gaveta IA | Zero retry automático em loop. Exibe mensagem clara em português + botão primário **"Copiar prompt e abrir no Gemini ↗"** e ação secundária **"Reconectar conta"** ou **"Tentar novamente"**. |
| **Passagem indisponível na tradução atual** | Bíblia / Liturgia | Na Liturgia em PT, livros deuterocanônicos usam automaticamente o acervo local em domínio público (`AD-3`, `INV-1`). Se uma passagem realmente faltar na fonte escolhida, informa claramente e sugere trocar a tradução. |
| **Offline / erro de rede** | Bíblia / Liturgia / IA | Leituras já em cache abrem normalmente; se não estiver em cache, mostra aviso claro com botão **"Tentar novamente"** sem perder preferências nem travar a navegação. |
| **Foco de teclado** | Global (desktop / teclado) | Todos os botões, abas e versículos exibem anel de foco visível na cor de acento (`outline` de `2px` com offset) ao navegar por `Tab`. |
| **Storage local bloqueado** | Global | Aplica preferências em memória durante a sessão sem quebrar a tela (`AD-6`). |

## Interaction Primitives

- **Toque simples (`tap`):** seleciona/desseleciona versículos na Bíblia, alterna abas, abre seletores e dispara explicações.
- **Arrastar lateral (`swipe` horizontal):** exclusivo para alternar entre as leituras do dia na tela de Liturgia Diária (`1ª Leitura` ↔ `Salmo` ↔ `2ª Leitura` ↔ `Evangelho`), acompanhando a barra de abas.
- **Fechar gaveta (`dismiss`):** tocar fora, arrastar a gaveta para baixo ou tocar no botão fechar (`×`) encerra o sheet e cancela qualquer streaming ativo.
- **Anti-padrões banidos:**
  - Sem streaks, medalhas, notificações de cobrança ou gamificação.
  - Sem modais empilhados (sheet sobre sheet).
  - Sem anúncios, banners promocionais ou pop-ups de avaliação interrompendo a leitura.
  - Sem texto bíblico em fontes com direitos reservados (`INV-1`) nem pedido de chave de API manual do projeto (`INV-2`).

## Accessibility Floor

Piso prático de legibilidade humana e conforto diário (sem auditoria formal WCAG/ARIA na v1, conforme decisão do autor):

- **Contraste de leitura:** todos os três temas (**Noturno**, **Claro**, **Sépia**) mantêm contraste ≥ 7:1 no corpo do texto e ≥ 4,5:1 em rótulos, abas e botões primários.
- **Alvos de toque:** todos os controles interativos no celular possuem área clicável mínima de `44×44px` (`OKR-1`).
- **Escala de fonte sem quebra:** aumentar a fonte até o máximo (`26px`) não causa overflow horizontal, corte de botões nem sobreposição sobre a barra de navegação.
- **Respeito a movimento reduzido:** quando `prefers-reduced-motion: reduce` estiver ativo no aparelho, desativar animações de shimmer/transição de gaveta mantendo transições instantâneas.

## Inspiration & Anti-patterns

- **Inspirado no app *Liturgia Diária* (Canção Nova):** clareza imediata da liturgia do dia, data visível no topo e troca fluida por arrastar lateral entre 1ª leitura, salmo, 2ª leitura e evangelho.
- **Inspirado em leitores digitais calmos (Kindle / Apple Books):** barra `Aa` discreta com controle imediato de tamanho de fonte e 3 fundos (Noturno, Claro, Sépia) que transformam toda a experiência de leitura sem sair da página.
- **Rejeitado — Feeds e gamificação (apps comerciais de Bíblia):** removidos planos com contagem de dias, badges sociais e abas secundárias que distraem da leitura.
- **Rejeitado — Chat livre de IA dentro do leitor:** a explicação é sempre pontual, estruturada em **"Em linguagem simples"** e **"Como aplicar hoje"**, e estritamente ancorada ao trecho selecionado (`INV-6`).

## Key Flows

### Fluxo 1 — Ler a Bíblia e ajustar conforto visual (`UJ-1`, `E01` + `E02`)
*Protagonista: Lucas, lendo no celular antes de dormir.*

1. Lucas abre o PWA na tela inicial do celular; o app abre diretamente em **Bíblia** no tema **Noturno** padrão.
2. Ele toca em `João 15 ▾` no topo, usa o **filtro de busca** para encontrar rapidamente um livro (ou filtra por `AT`/`NT`), escolhe o **capítulo** e, se quiser, toca direto em um **versículo** específico para saltar até ele; para mudar de Bíblia, toca em `BLivre · PT ▾` e escolhe entre as traduções abertas em português, espanhol ou inglês.
3. Ele toca em `Aa` no topo, aumenta a fonte com `A+` (ex.: `20px`) e testa os fundos (**Noturno**, **Claro**, **Sépia**), decidindo manter **Noturno**.
4. **Clímax:** O capítulo atualiza na hora com a nova fonte sem recarregar a página nem exigir zoom manual; ao fechar e reabrir o app no dia seguinte, suas preferências e última leitura continuam exatamente como deixou (`OKR-1`, `INV-4`).

*Caminho de falha:* Se o capítulo não carregar por queda de rede e não estiver em cache, a tela exibe aviso claro com botão **"Tentar novamente"** mantendo o cabeçalho e as preferências funcionando.

### Fluxo 2 — Acompanhar a liturgia diária e explicar cada leitura (`UJ-2`, `E03` + `E02` + `E04`)
*Protagonista: Clara, acompanhando a missa de domingo no celular.*

1. Clara toca na aba **Liturgia** no rodapé.
2. A tela exibe a **data de hoje** em destaque e carrega as leituras do dia com a mesma fonte e o mesmo tema **Noturno** configurados por ela (`E02`).
3. Ela lê a `1ª Leitura`, arrasta a tela para a esquerda para ler o `Salmo`, depois a `2ª Leitura` (domingo) e o `Evangelho` — vendo as abas em pílula acompanharem o gesto.
4. No Evangelho, ela toca em **"Explicar esta leitura"** na barra inferior.
5. **Clímax:** A gaveta de explicação sobe exibindo o texto em **"Em linguagem simples"** e **"Como aplicar hoje"** em ≤ 15s (streaming progressivo) sem perder o lugar na liturgia (`OKR-3`, `OKR-4`).

*Caminho de falha:* Se a leitura do dia vier de um livro deuterocanônico ausente nas APIs externas, o adaptador local em domínio público (`AD-3`) carrega o texto automaticamente em PT sem interromper Clara. Se ela não tiver conta OpenRouter conectada, a gaveta mostra em 1 toque **"Copiar prompt e abrir no Gemini ↗"** (`INV-5`).

### Fluxo 3 — Explicar trecho da Bíblia com conta gratuita ou fallback sem login (`UJ-3`, `E01` + `E04`)
*Protagonista: Lucas, estudando um trecho difícil em João 15.*

1. Lendo `João 15`, Lucas toca nos versículos `4` e `5` — ambos ficam destacados em azul suave e sobe a barra **"Explicar 2 versículos (Jo 15:4–5)"** (ou, se preferir o capítulo inteiro, toca em **"Explicar capítulo"**).
2. Ele toca na barra para abrir a gaveta de Explicação IA.
3. **Caminho principal (conectado):** O app envia apenas o texto exato selecionado (`INV-6`) para o OpenRouter (`:free`) e exibe o streaming com **"Em linguagem simples"** e **"Como aplicar hoje"**.
4. **Clímax:** Lucas lê a aplicação prática, fecha a gaveta com um gesto para baixo e continua a leitura exatamente no versículo 6 (`OKR-2`).

*Caminho de falha (sem login, erro 429 ou timeout > 15s):* A gaveta não fica travada nem tenta em loop; exibe aviso claro em português e o botão primário **"Copiar prompt e abrir no Gemini ↗"**, que copia o prompt fiel ao trecho e abre o Gemini Web (`INV-5`).
