# classificacao-do-pedido Specification

## Purpose

Define como a categoria de um pedido do aluno é escolhida: descrição e exemplos dados pela instituição, sugestão e alternativas da IA, confirmação do aluno quando há dúvida e a ordem das origens. Define também como a instituição mede se essa escolha acertou.

## Requirements

### Requirement: Descrição e exemplos da categoria
Cada categoria SHALL aceitar uma descrição opcional de até 300 caracteres e de 0 a 5 exemplos de até 120 caracteres cada. A descrição é aparada e, vazia, vira nula. Cada exemplo é aparado; os vazios são descartados. Exemplos repetidos, ignorando caixa, acentos e espaços nas pontas, são recusados.

#### Scenario: Categoria com descrição e exemplos
- **WHEN** o gestor salva "Trancamento" com descrição "Pedidos para trancar ou destrancar o curso" e exemplos ["quero trancar o curso", "  ", "como destranco minha matrícula"]
- **THEN** a resposta traz `descricao` "Pedidos para trancar ou destrancar o curso" e `exemplos` ["quero trancar o curso", "como destranco minha matrícula"]

#### Scenario: Descrição longa demais
- **WHEN** o gestor salva uma descrição de 301 caracteres
- **THEN** o sistema recusa com 400, campo `descricao`, mensagem "A descrição tem no máximo 300 caracteres."

#### Scenario: Exemplos demais ou longos
- **WHEN** o gestor salva 6 exemplos, ou um exemplo de 121 caracteres
- **THEN** o sistema recusa com 400, campo `exemplos`, mensagem "Use até 5 exemplos de até 120 caracteres."

#### Scenario: Exemplo repetido
- **WHEN** o gestor salva os exemplos ["Trancar curso", " trancar CURSO "] ou ["matrícula", "matricula"]
- **THEN** o sistema recusa com 400, campo `exemplos`, mensagem "Exemplo repetido."

### Requirement: Categoria sem descrição na lista
A lista de categorias do cadastro SHALL marcar com o selo "Sem descrição" cada categoria ativa sem descrição.

#### Scenario: Categoria ativa sem descrição
- **WHEN** o gestor abre a aba Categorias e "Financeiro" está ativa e sem descrição
- **THEN** a linha de "Financeiro" mostra o selo "Sem descrição"

### Requirement: Categorias no prompt
Cada pergunta à IA SHALL listar as categorias ativas com id, nome e, quando houver, descrição e exemplos. Um campo vazio não é enviado. A regra de classificação SHALL pedir a categoria sugerida e até 2 alternativas.

#### Scenario: Categoria descrita no prompt
- **WHEN** o aluno pergunta, e "Trancamento" (id 7) tem descrição e um exemplo enquanto "Financeiro" (id 8) não tem nenhum dos dois
- **THEN** as Categorias do prompt contêm `{"id":7,"nome":"Trancamento","descricao":"Pedidos para trancar ou destrancar o curso","exemplos":["quero trancar o curso"]}` e `{"id":8,"nome":"Financeiro"}`

### Requirement: Alternativas da IA
O sistema SHALL guardar, com a mensagem do assistente, as alternativas devolvidas pela IA que são categorias ativas, diferentes da sugerida e diferentes de "Não classificado", sem repetição, na ordem devolvida, no máximo 2. Um valor ausente ou inválido equivale a nenhuma alternativa e não muda a resposta ao aluno.

#### Scenario: Alternativas filtradas
- **WHEN** a IA devolve `categoriaId` 7 e `alternativas` [7, 999, 8, 8, 1, 9], sendo 999 inexistente, 1 "Não classificado" e 9 ativa
- **THEN** a mensagem guarda as alternativas [8, 9]

#### Scenario: Alternativas fora do formato
- **WHEN** a IA devolve `"alternativas": "8"`
- **THEN** o aluno recebe a resposta normalmente e a mensagem guarda nenhuma alternativa

### Requirement: Opções de assunto
Ao preparar a transferência de uma conversa, o sistema SHALL calcular as opções: a categoria sugerida mais recente da IA que ainda está ativa, seguida das alternativas ainda ativas da mesma mensagem, e por último "Não classificado". Se houver menos de 2 categorias antes de "Não classificado", não há opções.

#### Scenario: IA em dúvida
- **WHEN** o aluno abre "Falar com um atendente?" e a última sugestão é 7 com alternativas [8]
- **THEN** `GET /api/conversas/{id}/destino` devolve `opcoes` [{id 7, "Trancamento", padrao false}, {id 8, "Financeiro", padrao false}, {id 1, "Não classificado", padrao true}]

#### Scenario: IA sem dúvida
- **WHEN** a última sugestão é 7 sem alternativas
- **THEN** `opcoes` é `[]` e o diálogo é o de hoje

### Requirement: Confirmação do assunto pelo aluno
Com opções, o diálogo SHALL perguntar "Sobre o que é seu pedido?", com uma opção para cada categoria ("Não classificado" aparece como "Outro assunto") e nenhuma marcada. "Falar com atendente" só fica ativo depois da escolha. O chamado SHALL nascer na categoria escolhida, com origem `ALUNO`.

#### Scenario: Aluno escolhe uma alternativa
- **WHEN** as opções são 7, 8 e "Outro assunto", e o aluno marca "Financeiro" e confirma
- **THEN** o chamado nasce na categoria 8 com origem `ALUNO`, no setor que o fluxo de "Financeiro" dá para a matrícula dele

#### Scenario: Aluno escolhe Outro assunto
- **WHEN** o aluno marca "Outro assunto" e confirma
- **THEN** o chamado nasce em "Não classificado" com origem `ALUNO`

#### Scenario: Escolha fora das opções
- **WHEN** o POST de transferência traz um `categoriaId` que não está nas opções calculadas naquele momento, ou não traz `categoriaId` quando há opções
- **THEN** o sistema recusa com 400, campo `categoriaId`, mensagem "Escolha o assunto do seu pedido.", e não cria chamado

#### Scenario: Opção desativada antes da confirmação
- **WHEN** o aluno marcou "Financeiro" e o gestor desativou "Financeiro" antes de o aluno confirmar
- **THEN** o POST é recusado com 400 "Escolha o assunto do seu pedido.", e a tela busca as opções de novo

### Requirement: Aviso de destino com a categoria escolhida
O aviso de liderança do diálogo SHALL considerar a categoria escolhida pelo aluno. Sem escolha, considera a categoria que seria usada sem confirmação.

#### Scenario: Escolha muda o destino
- **WHEN** o fluxo de "Financeiro" começa na liderança e o de "Trancamento" não, e o aluno marca "Financeiro"
- **THEN** `GET /api/conversas/{id}/destino?categoriaId=8` devolve `lideranca: true`, e o botão passa a "Enviar à liderança"

### Requirement: Ordem das origens da categoria
Sem confirmação do aluno, o sistema SHALL manter a ordem de hoje: sugestão da IA (`IA`), senão a categoria do artigo citado (`ARTIGO`), senão "Não classificado" (`PADRAO`). Atendimento direto continua `PADRAO`.

#### Scenario: Sem dúvida
- **WHEN** a última sugestão é 7 sem alternativas e o aluno confirma a transferência
- **THEN** o chamado nasce na categoria 7 com origem `IA`

### Requirement: Categoria certa na abertura
Os indicadores SHALL mostrar, entre os chamados criados no período (após o filtro de setor), a fração cuja categoria atual é igual à categoria com que nasceram. Ao lado: a mesma fração por origem (`IA`, `ALUNO`, `ARTIGO`, `PADRAO`, nesta ordem, com o total de cada uma) e até 5 categorias de origem com mais chamados reclassificados.

#### Scenario: Período com reclassificações
- **WHEN** no período nasceram 10 chamados: 6 por `IA`, dos quais 2 mudaram de categoria, e 4 por `ALUNO`, nenhum mudado
- **THEN** `classificacaoNaAbertura.mantida` é 0.8, `porOrigem` traz IA com 6 chamados e 0.6667, ALUNO com 4 e 1, ARTIGO e PADRAO com 0 e `null`

#### Scenario: Ida e volta
- **WHEN** um chamado foi reclassificado de 7 para 8 e depois de volta para 7
- **THEN** ele conta como mantido

#### Scenario: Período sem chamados
- **WHEN** não nasceu chamado no período
- **THEN** `mantida` é `null` e a tela mostra "—"
