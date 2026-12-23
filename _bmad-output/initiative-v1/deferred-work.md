- source_plan: `_bmad-output/initiative-v1/tickets/epic-leitor-biblia-pwa/tickets/story-navegar-por-livro-capitulo-versiculo-e-trocar-traducoes-pt-e-plan.md`
  summary: `ReferenceSheet` usa grade fixa `1..50` para capítulos diferentes do atual por não haver tabela de contagem de versículos por capítulo no domínio.
  evidence: Em `src/features/bible/ReferenceSheet.tsx`, `DEFAULT_VERSE_GRID_COUNT = 50` permite selecionar versículos inexistentes em capítulos curtos (ex.: Salmos 23) e oculta versículos > 50 em capítulos longos (ex.: Salmos 119); resolver requer pré-carregar o capítulo no passo 3 ou embutir tabela compacta de versículos.

- source_plan: none
  summary: Implementar a história 1.5 (Navegar somente por livros e versículos disponíveis) após a conclusão da história 1.4.
  evidence: Separada da história 1.4 no Step 1 (multi-goal check) por ser um entregável independente com dependência unidirecional (consome o catálogo filtrado da 1.4) e validação manual própria na PWA instalada.

- source_plan: `C:/Edu/Projetos/biblia-explicada/_bmad-output/initiative-v1/tickets/epic-preferencias-leitura/tickets/story-ajustar-tamanho-da-fonte-e-tema-de-leitura-com-persistencia-local-plan.md`
  summary: Mover `applyPreferencesToRoot` de `src/domain/preferences/preferences-store.ts` para camada de UI (`src/features/preferences/` ou `src/shared/ui/`) para manter `src/domain/` 100% livre de referências a `document`.
  evidence: Atualmente `applyPreferencesToRoot` segue o Code Map do plano aprovado e aceita `doc` opcional injetado, mas o padrão de `arch-spine-biblia-explicada-v1.md` reserva `domain/` apenas para lógica pura sem APIs de navegador.

- source_plan: none
  summary: Implementar a história 3.2 (Ler a liturgia do dia com carrossel lateral, troca de datas e preferências visuais) após a conclusão da história 3.1.
  evidence: Separada da história 3.1 no Step 1 (multi-goal check) por ser um entregável de UI independente que consome o contrato e o serviço de liturgia da 3.1.

- source_plan: none
  summary: Adicionar seletor discreto de celebração na tela `/liturgia` para datas com múltiplas missas (ex.: 24/12 Manhã/Vigília/Noite de Natal e 25/12 Aurora/Dia).
  evidence: Em 24/12 a Missa da manhã (Advento, 3 leituras) e a Missa da Noite de Natal (com 2ª leitura Tt 2,11-14) coexistem na mesma data; o app atual exibe corretamente a Missa da manhã.
