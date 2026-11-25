# Fluxos e listas mais próximos do n8n, em partes testáveis

Profile `ui` (feature com tela). Base: a definir no início do Build (`git rev-parse HEAD`).

## Problem

O dono do projeto pediu (25/11) para "melhorar a tela de fluxo e a tela de listas deixando mais parecido com o n8n e melhorando a testabilidade e os componentes". O pedido não diz o que incomoda hoje. O canvas já seguiu o n8n duas vezes: grade pontilhada, cartões com ícone, "+" no fim da cadeia e painel lateral da etapa (AD-042), e editor dentro do app (AD-046). O que ainda difere do n8n, lido no código e na documentação do n8n:

- **Lista de fluxos** (`Cadastros.tsx`, aba Fluxos). Cada linha mostra a categoria, a abrangência, a mini cadeia e um selo de estado, e a busca casa só o nome da categoria. A lista de workflows do n8n tem um menu de ordenação (nome A-Z/Z-A, últimos criados ou atualizados) e um filtro por situação. Ela também diz quando cada item mudou. Hoje um gestor com 20 fluxos (6 categorias × curso/semestre) não acha os rascunhos pendentes sem ler linha por linha, e não vê quando um fluxo foi publicado.
- **Canvas** (`Canvas.tsx`). Só `Ctrl/Cmd+S` (salvar) tem atalho. No n8n, `N` abre o painel de nós, `Delete` apaga o nó selecionado, `1` enquadra, `0` volta ao zoom normal, `+`/`-` aproximam e afastam, e `Ctrl/Cmd` + roda do mouse dá zoom. Aqui o zoom pela roda está desligado (`zoomOnScroll={false}`) e não há outra forma de zoom além dos botões. Apagar uma etapa pelo teclado exige chegar ao botão "Remover etapa selecionada" no painel, e não há onde consultar os atalhos.
- **Testabilidade.** Três arquivos concentram a tela: `Cadastros.tsx` (359 linhas, cinco formulários, a lista, a busca e a navegação), `EdicaoDoFluxo.tsx` (319 linhas, barra, trilha, alternador, diálogos e atalho) e `Canvas.tsx` (294 linhas, desenho dos nós, tradução das mudanças do React Flow e painel). As funções puras de `Canvas.tsx` (`desenhar`, `preservarMedidas`, `nosSoltos`, `gravarPosicoes`) só se testam montando o React Flow no jsdom. É por isso que `canvas.test.tsx` tem 411 linhas.

Não há número de uso, porque o produto não está em produção.

Depois desta feature, a aba Fluxos ordena, filtra pela situação e mostra a data de publicação. O canvas responde aos atalhos do n8n e lista esses atalhos num botão "Atalhos". Os três arquivos ficam divididos em partes com testes próprios, sem mudar o que a tela já faz.

## Flow

Reusa `Tabela`/`BlocoVazio` (`web/src/Tabela.tsx`), `useBuscaNaUrl` (`urlDaTela.ts`), o `MenuDeAdicionar` (`AdicionarEtapa.tsx`) como "painel de nós", o `pedirRemocao` e o `ConfirmarRemocao` do canvas para o `Delete`, o `enquadrar` existente para o `1`, e o padrão de `useAtalhoDeSalvar` para os demais atalhos.

1. gestor abre `/:slug/cadastros?aba=fluxos` -> `Cadastros` (exists) lê `GET /api/admin/fluxos` (exists, door 1: cada versão ganha `publicadaEm`)
2. `PainelDaAba` (exists, sai de `Cadastros.tsx` para arquivo próprio) aplica busca, filtro `situacao` e ordem `ordem` lidos da URL (`?aba=fluxos&situacao=rascunho&ordem=recentes`, door 2) e entrega as linhas a `Tabela` (exists)
3. gestor toca numa linha -> `/:slug/cadastros/fluxos/:id` -> `EdicaoDoFluxo` (exists) -> `Canvas` (exists, lazy)
4. `Canvas` (exists) instala os atalhos de teclado do canvas. Cada tecla passa por `acaoDaTecla` (new, no door - placement per conventions), uma função pura que diz qual ação disparar ou nenhuma, e a ação chama o que já existe (`MenuDeAdicionar` aberto, `pedirRemocao`, `enquadrar`, `zoomTo(1)`, `zoomIn`/`zoomOut`)
5. out: nada muda no rascunho além do que as ações existentes já gravam; salvar e publicar continuam em `PUT .../rascunho` e `POST .../publicar` (exists)

## Impact

| Front | What changes |
| --- | --- |
| domain | novo termo: `situação do fluxo`, o filtro da lista: `publicado` (tem vigente e não tem rascunho), `rascunho` (tem rascunho, com ou sem vigente) e `sem-versao` (nem vigente nem rascunho). Deriva de `estadoDoFluxo` (`LinhasDosCadastros.tsx`), que continua dando o selo |
| API | `GET /api/admin/fluxos`: cada objeto `vigente`/`rascunho` ganha `publicadaEm` (ISO 8601 ou `null`). Campo novo, nenhum removido. Quem lê hoje: `Cadastros`, `PaginaDoFluxo` e os testes de `FluxosTests`. O MCP não lê fluxos (AD-049). O retrato `rotas.txt` não muda, porque a rota é a mesma |
| tests | `canvas.test.tsx`, `paginaDoFluxo.test.tsx`, `cadastros.test.tsx` e `fluxos.test.tsx` continuam com as asserções de hoje; só os `import` mudam de arquivo quando a peça muda de lugar |
| outra feature | `triagem-por-fluxo` muda o selo "Triagem" dos setores, a frase "Sem fluxo, os chamados vão para a Triagem." e a regra que hoje esconde "Não classificado" da escolha de categoria do fluxo. Esta feature não mexe nesses textos nem nessa regra. Quem chegar depois rebaseia sobre o que estiver na `main` |
| stored data | nada a migrar: `publicada_em` já existe em `versao_fluxo` |
| docs | `GLOSSARIO.md` (situação do fluxo) |

## Relations

None - no stored-data shape change.

## Surface

| Route | In | Out | Status |
| --- | --- | --- | --- |
| `GET /api/admin/fluxos` | nada (sem mudança) | lista de `{ id, categoriaId, cursoId, semestre, vigente, rascunho }`, cada versão com `numero`, `etapas` e o novo `publicadaEm` | `200`, `401`, `403` |

## Landing

| One-way door | Literal shape | Alternative rejected |
| --- | --- | --- |
| 1. campo novo no contrato dos fluxos | `"vigente": { "numero": 2, "publicadaEm": "2026-11-20T13:05:00Z", "etapas": [...] }`, `"rascunho": { "numero": 3, "publicadaEm": null, "etapas": [...] }` | `atualizadoEm` no fluxo: o rascunho não grava quando mudou (não há coluna), e criar a coluna é migration para um dado que o n8n mostra mas o gestor não pediu. Calcular a data no web: impossível, porque o web não tem a data |
| 2. filtro e ordem na URL | `?aba=fluxos&situacao=publicado\|rascunho\|sem-versao&ordem=categoria\|recentes`, com ausência = todos e `categoria`. Segue `?aba=` (AD-046) e `?busca=` (`useBuscaNaUrl`), para o "Voltar" do editor devolver a lista como estava | estado só em memória: o "Voltar" do editor (AD-046) perderia filtro e ordem, que é justamente o caminho de ida e volta mais usado nesta tela |
| 3. atalhos de teclado do canvas | `N` abre "Adicionar etapa"; `Delete` e `Backspace` removem a etapa selecionada pelo mesmo `pedirRemocao` (com a confirmação de hoje); `1` enquadra; `0` volta a 100%; `+`/`=` aproxima; `-` afasta; `Ctrl/Cmd` + roda dá zoom; `?` abre "Atalhos". Teclas iguais às do n8n, ignoradas com o foco em `input`, `select`, `textarea` ou `[contenteditable]` e com qualquer modificador além de `Shift` (a regra de `Ctrl+S` não muda) | outro jogo de teclas: o pedido é "parecido com o n8n", e quem vem do n8n leva o hábito; mudar depois quebra a memória de quem aprendeu. `Tab` para o painel de nós (n8n antigo): `Tab` é a navegação por foco do teclado, e o próprio n8n trocou para `N` |

- Nada mais é difícil de desfazer. A divisão dos arquivos, os nomes das peças e os textos mudam por refatoração.

## Criteria

### S1: A lista de fluxos ordena, filtra pela situação e mostra a publicação (P1)

**Acceptance Criteria**

1. WHEN `GET /api/admin/fluxos` responde THEN the system SHALL incluir em cada versão `vigente` e `rascunho` o campo `publicadaEm`: a data e hora UTC em ISO 8601 da publicação, ou `null` na versão de rascunho
2. WHEN a aba Fluxos abre THEN the system SHALL mostrar, acima da lista e ao lado da busca, o seletor "Situação" com "Todas", "Publicados", "Com rascunho" e "Sem versão", e o seletor "Ordenar" com "Categoria (A-Z)" e "Publicados por último primeiro"
3. WHEN o gestor escolhe "Publicados" THEN the system SHALL mostrar só os fluxos com versão vigente e sem rascunho, e gravar `situacao=publicado` na URL com `replace`
4. WHEN o gestor escolhe "Com rascunho" THEN the system SHALL mostrar só os fluxos com rascunho, com ou sem vigente (`situacao=rascunho`)
5. WHEN o gestor escolhe "Sem versão" THEN the system SHALL mostrar só os fluxos sem vigente e sem rascunho (`situacao=sem-versao`)
6. WHEN o gestor escolhe "Publicados por último primeiro" THEN the system SHALL ordenar pelo `publicadaEm` da versão vigente, do mais novo ao mais antigo, com os fluxos sem vigente no fim em ordem de categoria (`ordem=recentes`)
7. WHILE a ordem é "Categoria (A-Z)" the system SHALL ordenar pelo nome da categoria em `localeCompare` pt-BR e, no empate, pela abrangência na ordem todos os cursos, curso, semestre
8. WHEN um fluxo tem versão vigente THEN the system SHALL mostrar no detalhe da linha "Publicado em {dd/mm/aaaa}" no fuso do navegador, ao lado do selo de estado
9. WHEN a busca, a situação e a ordem estão na URL e o gestor volta do editor por "Voltar" ou pela trilha "Fluxos" THEN the system SHALL abrir a lista com os mesmos três valores aplicados
10. IF a combinação de busca e situação não deixa nenhum fluxo THEN the system SHALL mostrar "Nenhum fluxo nesta situação" com o botão "Limpar filtros", que apaga `busca` e `situacao` da URL
11. IF `situacao` ou `ordem` na URL têm um valor fora da lista THEN the system SHALL tratá-los como ausentes ("Todas", "Categoria (A-Z)")
12. The system SHALL mostrar os seletores "Situação" e "Ordenar" só na aba Fluxos; as outras abas de Cadastros continuam só com a busca

**Independent test:** com três fluxos (um publicado, um com rascunho, um sem versão), escolher cada situação e cada ordem, abrir um fluxo, tocar "Voltar" e ver a lista com o mesmo filtro.

### S2: O canvas responde aos atalhos do n8n (P1)

**Acceptance Criteria**

13. WHEN o foco está no canvas e o gestor aperta `N` THEN the system SHALL abrir o menu "Para onde o chamado vai depois?" do botão "Adicionar etapa", com o foco no primeiro destino
14. WHILE a cadeia tem 5 etapas, WHEN o gestor aperta `N` THEN the system SHALL não abrir o menu
15. WHEN uma etapa está selecionada e o gestor aperta `Delete` ou `Backspace` THEN the system SHALL chamar a mesma remoção do botão "Remover etapa selecionada": com setor ou prazo definido abre "Remover a etapa?", e sem eles remove direto
16. WHEN o gestor aperta `1` THEN the system SHALL enquadrar a cadeia como o botão "Enquadrar o fluxo"
17. WHEN o gestor aperta `0` THEN the system SHALL levar o zoom a 100%
18. WHEN o gestor aperta `+` ou `=` THEN the system SHALL aproximar um passo, e com `-` SHALL afastar um passo, dentro dos limites de zoom de hoje (máximo 100%, AD-042)
19. WHEN o gestor gira a roda do mouse segurando `Ctrl` ou `Cmd` sobre o canvas THEN the system SHALL dar zoom; sem o modificador a roda SHALL continuar rolando a página
20. IF o foco está num `input`, `select`, `textarea` ou `[contenteditable]`, ou a tecla vem com `Ctrl`, `Cmd` ou `Alt` THEN the system SHALL ignorar `N`, `Delete`, `Backspace`, `1`, `0`, `+`, `=`, `-` e `?`, e a tecla SHALL fazer o que faria no campo
21. IF um diálogo ou menu está aberto THEN the system SHALL ignorar os atalhos do canvas
22. WHEN o gestor toca o botão "Atalhos" nos controles do canvas ou aperta `?` THEN the system SHALL abrir o diálogo "Atalhos do canvas", com uma linha por atalho (tecla em `<kbd>` e o que faz), incluindo `Ctrl/Cmd+S` "Salvar rascunho"
23. The system SHALL anunciar no `aria-keyshortcuts` do botão "Adicionar etapa" o valor `N`, e no do botão "Enquadrar o fluxo" o valor `1`

**Independent test:** abrir um fluxo com duas etapas, selecionar a segunda, apertar `Delete` (confirma e remove), `N` (abre o menu), `1` (enquadra) e `?` (diálogo); digitar "1" no campo de prazo e ver o "1" no campo, sem enquadrar.

### S3: As telas ficam em partes testáveis isoladas (P2)

**Acceptance Criteria**

24. The system SHALL ter cada arquivo não-teste em `web/src/administracao/cadastros/` e `web/src/administracao/fluxos/` com no máximo 200 linhas
25. The system SHALL ter as funções puras de desenho do canvas (`desenhar`, `ligacoesComoArestas`, `preservarMedidas`, `nosSoltos`, `gravarPosicoes`) e `acaoDaTecla` num módulo sem `@xyflow/react` em tempo de execução (só `import type`), com testes unitários que não montam o React Flow
26. The system SHALL ter os formulários de cada aba de Cadastros num arquivo próprio, com um teste que monta cada formulário sozinho e confere os campos, sem montar `Cadastros`
27. The system SHALL ter a barra do editor (`BarraDoEditor`, `Alternador`, `MaisAcoes`, `PublicarBotao`) e o diálogo `SairSemSalvar` fora de `EdicaoDoFluxo.tsx`, cada um com teste próprio
28. The system SHALL passar `canvas.test.tsx`, `paginaDoFluxo.test.tsx`, `cadastros.test.tsx`, `fluxos.test.tsx`, `guidelinesFluxo.test.tsx` e `guidelinesSimulador.test.tsx` sem mudar nenhuma asserção (só caminhos de `import`)

**Independent test:** `wc -l` nas duas pastas e `npm --prefix web test -- administracao`.

### S4: Celular e toque (P1)

**Acceptance Criteria**

29. WHEN a aba Fluxos abre em 360×780 THEN the system SHALL empilhar busca, "Situação" e "Ordenar" em largura total, sem rolagem horizontal
30. WHEN a aba Fluxos abre em 844×390 THEN the system SHALL mostrar a busca e os dois seletores sem rolagem horizontal
31. The system SHALL dar aos seletores "Situação" e "Ordenar", ao botão "Limpar filtros" e ao botão "Atalhos" um alvo de toque de pelo menos 44 px de altura
32. WHILE a largura é menor que 768 px the system SHALL manter só a lista de etapas no editor (AD-046), sem o botão "Atalhos" e sem atalhos do canvas

**Independent test:** Playwright em 360×780 e 844×390 com a API simulada devolvendo três fluxos.

## Out of scope

| Excluded | Why |
| --- | --- |
| painel de nós lateral com busca, como o do n8n | o fluxo tem 3 destinos (AD-041); buscar entre 3 itens não ajuda. O menu atual já é o "painel de nós" e ganha o `N` |
| minimapa | a cadeia tem no máximo 5 etapas (AD-041) e o `1` enquadra tudo |
| interruptor "Ativo" na linha da lista, como o do n8n | ativar um fluxo aqui é publicar uma versão, que já tem o seu botão e a sua validação no editor; um interruptor na lista pularia o simulador |
| ordenar e filtrar as outras abas (setores, categorias, cursos, respostas prontas) | a busca delas basta para listas curtas; o pedido aponta o n8n, que é sobre fluxos |
| desfazer/refazer (`Ctrl+Z`) no canvas | o n8n tem, mas exige pilha de histórico do grafo; não foi pedido |
| renomear etapa (`F2`) e desativar nó (`D`) do n8n | etapa não tem nome próprio nem estado ativo |

## Assumptions

| Assumption | Chosen default | Rationale | Confirmed? |
| --- | --- | --- | --- |
| o que "mais parecido com o n8n" quer dizer | ordenação, filtro por situação e data na lista; atalhos do n8n e lista de atalhos no canvas | o canvas já tem o visual do n8n (AD-042); o que ainda falta, comparado à documentação do n8n, é isto. Se o incômodo for outro (por exemplo o visual dos cartões), o plano muda | n |
| o que "tela de listas" quer dizer | a aba Fluxos de Cadastros | é a lista que leva ao canvas; as outras abas têm listas curtas e sem estado | n |
| "melhorar a testabilidade e os componentes" | dividir os três arquivos grandes, com teto de 200 linhas e testes por peça, sem mudar comportamento | é a leitura que não inventa escopo; o teto de 200 vem do maior arquivo de `fluxos/` que já é fácil de testar sozinho (`grafo.ts`, 152) | n |
| `Backspace` também remove | sim, como no React Flow (tecla padrão `Backspace`) e no n8n, que aceita os dois | no Mac a tecla `Delete` do teclado é o `Backspace` | n |

**Open questions:** none - all resolved or logged above.

## Observable

| Surface | Decision | Landing |
| --- | --- | --- |
| screen `Cadastros` aba Fluxos | empty state | AC 10 (filtro vazio); existing - "Nenhum fluxo" sem cadastro |
| screen `Cadastros` aba Fluxos | loading state | existing - `Tabela` com `Skeleton` |
| screen `Cadastros` aba Fluxos | error state | existing - `ErroDe` "os cadastros" com "Tentar de novo" |
| screen `Cadastros` aba Fluxos | unauthorised state | existing - `cadastros.gerenciar` no menu e `403` da API (AD-076) |
| screen `Cadastros` aba Fluxos | density and ordering | AC 6, AC 7, AC 8 |
| screen `Cadastros` aba Fluxos | destructive action confirms | n/a - filtrar e ordenar não apagam nada |
| screen `Cadastros` celular 360×780 | layout | AC 29 |
| screen `Cadastros` celular deitado 844×390 | layout | AC 30 |
| screen `Cadastros` teclado aberto | layout | existing - a busca é o primeiro campo da coluna rolável; os seletores são `NativeSelect` e abrem o seletor do sistema, sem teclado |
| screen `Cadastros` toque | alvos | AC 31 |
| screen editor do fluxo (canvas) | empty state | existing - "Adicionar a primeira etapa"; `N` funciona com a cadeia vazia (AC 13) |
| screen editor do fluxo (canvas) | loading, error | existing - `Carregando` e `FalhaDoCanvas` ("Não foi possível abrir o canvas. Use a lista.") |
| screen editor do fluxo (canvas) | unauthorised state | existing - `cadastros.gerenciar` |
| screen editor do fluxo (canvas) | destructive action confirms | AC 15 (mesma confirmação "Remover a etapa?") |
| screen editor do fluxo celular 360×780, deitado 844×390, teclado aberto | layout | AC 32 (só a lista, AD-046) |
| screen editor do fluxo toque | alvos | AC 31 (botão "Atalhos"); existing - os controles do canvas |
| diálogo "Atalhos do canvas" | estados | n/a - conteúdo fixo, sem carga nem erro |
| API `GET /api/admin/fluxos` | error shape and codes | existing - `401`/`403` do grupo admin |
| API `GET /api/admin/fluxos` | versioning, rate limits | n/a - campo aditivo; a API não versiona rotas e o grupo admin não tem limite próprio |

### As nove dimensões (resumo; o registro com checks vai em `checks.md` `## Swept`)

| Dimension | Landing |
| --- | --- |
| Validation and bounds | AC 11 (valores fora da lista na URL), AC 24 (teto de 200 linhas) |
| Failure and partial failure | existing - `FalhaDoCanvas` e `ErroDe`; os atalhos só chamam ações que já tratam erro |
| Idempotency, retry, duplicates | AC 14 (cadeia cheia), AC 21 (diálogo aberto não recebe `Delete` de novo) |
| Authorization and rate limits | existing - `cadastros.gerenciar` (AD-076) |
| Concurrency and ordering | n/a - filtro e ordem são locais sobre a lista já lida; nenhum pedido novo |
| Data lifecycle | n/a - nada gravado; `publicadaEm` já existe |
| External-dependency failure | existing - `FalhaDoCanvas` se o pedaço do React Flow não carregar |
| State transitions | AC 3 a AC 5 (situação derivada de vigente/rascunho, sem estado novo) |
| Observability | n/a - tela de leitura e atalhos locais, sem evento de servidor novo |

## Sources

- Pedido do dono, 25/11/2026: "melhorar a tela de fluxo e a tela de listas deixando mais parecido com o n8n e melhorando a testabilidade e os componentes"
- n8n, atalhos de teclado: `N` painel de nós, `Delete` apaga, `1` enquadra, `0` zoom normal, `+`/`-` zoom, `Ctrl/Cmd` + roda - [docs.n8n.io/build/keyboard-shortcuts](https://docs.n8n.io/build/keyboard-shortcuts); troca de `Tab` para `N` - [community.n8n.io](https://community.n8n.io/t/can-we-please-bring-back-the-tab-shorcut-for-nodes-panel/281867)
- n8n, lista de workflows com ordenação e filtro por situação - [guideflow: ordenar workflows](https://www.guideflow.com/tutorial/how-to-sort-workflows-by-last-created-in-n8n), [guideflow: filtrar por situação](https://www.guideflow.com/et-ee/tutorial/how-to-filter-workflows-by-status-all-in-n8n) (guias de terceiros; a página oficial de visão geral não foi achada)
- AD-041, AD-042, AD-046 (canvas, n8n, editor na casca)
