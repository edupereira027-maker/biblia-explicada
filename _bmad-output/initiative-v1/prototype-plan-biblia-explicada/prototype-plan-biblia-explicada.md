---
title: "Prototype Plan — Bíblia Explicada"
template: prototype-plan
version: 1.3.0
status: final
created: "2026-12-21"
updated: "2026-12-21"
sources:
  - AGENTS.md
---

# Prototype Plan — Bíblia Explicada

## Ask and goal

- **O que construir:** Protótipo web rápido para ler a Bíblia Sagrada em traduções gratuitas e legalmente abertas em português (comparando duas fontes abertas lado a lado) e clicar em um botão **Explicar** em qualquer capítulo ou versículo para receber uma explicação em linguagem simples + um exemplo prático para aplicar na vida pessoal, usando a conta gratuita de IA do próprio usuário sem exigir chave de API manual nem chave paga centralizada do projeto.
- **Pergunta principal:** As traduções abertas em português entregam leitura agradável para o dia a dia, e o fluxo de conexão via conta gratuita do próprio usuário (OpenRouter OAuth PKCE em 2 cliques + fallback "Abrir no Gemini") é simples o bastante para alguém não técnico usar?
- **Critério de descarte (kill bar):** Descartar ou repensar a abordagem se (1) nenhuma tradução gratuita/aberta disponível tiver leitura agradável o suficiente para uso cotidiano, **ou** (2) o login/conexão com conta gratuita de IA for complicado demais para um usuário comum.

## Timebox

- 1 sessão curta (~2–4 horas de build + teste manual); ao estourar o tempo, encerrar com o que estiver rodando e registrar o veredito em `Outcome`.

## Where to build

- Repositório local em `c:\Edu\Projetos\biblia-explicada` (novo projeto greenfield; inicializar Git e criar uma branch dedicada como `prototype/bible-reader` antes de rodar o build autônomo).

## Platform and technology

- **Plataforma:** Web app rodando no navegador (zero backend pago, projeto aberto).
- **Stack:** Node.js + React + TypeScript com Vite, sem banco de dados.
- **IA no protótipo:**
  - **Fluxo principal:** OpenRouter OAuth PKCE direto do navegador usando modelos gratuitos (`:free`) — o usuário clica em "Conectar conta", entra (inclusive com conta Google) e aprova em 2 cliques, sem copiar/colar chave de API; o token obtido fica apenas no `localStorage` do navegador e nunca é commitado.
  - **Fallback zero-login:** botão/link secundário "Copiar / Abrir no Gemini" com o prompt pronto (capítulo ou versículo selecionado) para quem não quiser conectar nenhuma conta.

## Options to compare

| Opção de fonte bíblica (PT-BR) | O que construir/expor no protótipo | O que decide entre elas |
|---|---|---|
| **Bible-API.com** (`blivre`, `bdl`, `bpm`, `arc1911`) | Seletor de tradução buscando capítulo/versículos via REST JSON | Fluidez do texto em português, completude dos livros (AT/NT), estabilidade e latência |
| **Free Use Bible API (`helloao.org`)** | Seletor de traduções PT-BR disponíveis na API JSON aberta | Qualidade e variedade das traduções PT-BR livres, clareza do JSON por capítulo/versículo e disponibilidade sem cadastro |

## Look and feel

- Interface limpa focada em leitura confortável: seletor de fonte/tradução, livro e capítulo no topo; texto dos versículos bem espaçado; botão **Explicar capítulo** no topo e ação **Explicar** por versículo abrindo um painel/modal com duas seções ("Em linguagem simples" e "Como aplicar hoje").
- Fluxo de conexão de IA claro e amigável para usuário não técnico (botão "Conectar conta gratuita" via OpenRouter OAuth + link discreto "Ou abrir no Gemini sem login").

## Validation

- Teste manual pelo autor lendo 2–3 capítulos conhecidos (ex.: Salmos 23, João 3, Romanos 8) em cada tradução aberta disponível, avaliando conforto de leitura e testando o fluxo de login gratuito (OpenRouter OAuth + fallback Gemini) do zero, como um usuário comum, até gerar explicações de versículo e de capítulo.

## Decisions

- **Não incluir Ave Maria, NTLH, NVI ou ARA no protótipo:** possuem direitos autorais reservados pelas editoras; o projeto é open source e valida apenas fontes com licença livre/domínio público.
- **OpenRouter OAuth PKCE (`:free`) em vez de Google OAuth direto na Gemini API:** a API oficial do Google não permite que apps web terceiros consumam a cota gratuita pessoal do usuário apenas via Google Sign-In sem API key (a cota cai no projeto Google Cloud do app). O fluxo PKCE do OpenRouter entrega login em 2 cliques sem chave manual e funciona em qualquer navegador/celular.
- **Fallback "Abrir no Gemini":** adicionado como alternativa zero-login de baixíssimo custo para comparar a preferência entre explicação integrada vs. zero cadastro.
- **Zero chave de IA centralizada do projeto:** nenhuma credencial ou segredo é armazenado no repositório.

## Build

This is a prototype, to build autonomously with `bmad-build-auto` once the user agrees, stopping as little as possible.

- **O que pode ser simplificado ou pulado:** sem autenticação própria do app, sem banco de dados, sem persistência em nuvem, sem busca textual avançada, sem modo offline completo e sem suporte a múltiplos provedores OAuth além do OpenRouter + fallback Gemini.
- **Profundidade de revisão (`review depth`):** `none` (protótipo descartável focado em aprendizado rápido).

## Outcome

- **Veredito:** `proven` — os dois riscos do critério de descarte foram superados.
- **O que o protótipo ensinou:**
  - Ambas as fontes abertas de traduções bíblicas (**Bible-API.com** e **Free Use Bible API `helloao.org`**) funcionaram satisfatoriamente; a v1 deve manter as duas opções para que o usuário escolha a tradução de sua preferência.
  - O fluxo de login gratuito de IA via **OpenRouter OAuth PKCE** (sem exigir que o usuário copie/cole uma chave de API) não se mostrou complicado para o usuário comum.
- **O que foi simplificado ou simulado:** sem conta própria do app, sem banco de dados ou persistência em nuvem, sem busca textual avançada, sem modo offline completo, sem múltiplos provedores OAuth além do OpenRouter + fallback Gemini, e sem suíte de testes ou revisão formal (`review depth: none`).
- **Decisão:** **Descartar o código do protótipo** e manter apenas os aprendizados validados para planejar e construir a v1 limpa do zero (começando pelo **PRD** com o John, com qualidade e testes planejados).
- **Aviso de esforço:** o esforço gasto para montar este protótipo não serve como estimativa para a construção real da v1 em produção.

