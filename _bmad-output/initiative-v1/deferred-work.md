- source_plan: `_bmad-output/initiative-v1/tickets/epic-leitor-biblia-pwa/tickets/story-navegar-por-livro-capitulo-versiculo-e-trocar-traducoes-pt-e-plan.md`
  summary: `ReferenceSheet` usa grade fixa `1..50` para capítulos diferentes do atual por não haver tabela de contagem de versículos por capítulo no domínio.
  evidence: Em `src/features/bible/ReferenceSheet.tsx`, `DEFAULT_VERSE_GRID_COUNT = 50` permite selecionar versículos inexistentes em capítulos curtos (ex.: Salmos 23) e oculta versículos > 50 em capítulos longos (ex.: Salmos 119); resolver requer pré-carregar o capítulo no passo 3 ou embutir tabela compacta de versículos.

- source_plan: none
  summary: Implementar a história 1.5 (Navegar somente por livros e versículos disponíveis) após a conclusão da história 1.4.
  evidence: Separada da história 1.4 no Step 1 (multi-goal check) por ser um entregável independente com dependência unidirecional (consome o catálogo filtrado da 1.4) e validação manual própria na PWA instalada.
