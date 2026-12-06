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

### Requirement: Resposta rejeitada do provedor
Quando a chamada ao provedor de IA falha (erro HTTP, tempo esgotado, conteúdo vazio, JSON inválido, provedor indisponível) ou devolve um `tipo` que o sistema não conhece, o sistema SHALL responder `sem_base` ao aluno e gravar a mensagem do assistente sem categoria sugerida e sem alternativas. Uma mensagem sem sugestão e sem alternativas não cria dúvida; as opções de assunto seguem calculadas como em "Opções de assunto", pela sugestão ativa mais recente da conversa. Um `sem_base` dito pelo próprio modelo é uma saída válida e continua gravando a sugestão e as alternativas que ele devolveu. O mesmo vale para uma resposta que o provedor devolveu com `tipo` conhecido e que o sistema recusa na conferência (fonte inválida, fora do escopo, texto longo, pergunta inválida): a sugestão e as alternativas ficam gravadas.

#### Scenario: Tipo desconhecido com categoria e alternativas
- **WHEN** o provedor devolve `tipo` "outro" com `categoriaId` 7 e `alternativas` [8], sendo 7 e 8 categorias ativas
- **THEN** o aluno recebe a resposta `sem_base`, a mensagem não guarda categoria sugerida nem alternativas, e `GET /api/conversas/{id}/destino` devolve `opcoes` `[]`

#### Scenario: Erro do provedor
- **WHEN** o provedor responde com erro HTTP 500
- **THEN** o aluno recebe a resposta `sem_base` e a mensagem não guarda categoria sugerida nem alternativas

#### Scenario: Sem base dito pelo modelo
- **WHEN** o modelo devolve `tipo` "sem_base" com `categoriaId` 7 e `alternativas` [8], sendo 7 e 8 categorias ativas
- **THEN** a mensagem guarda a categoria 7 e as alternativas [8], e o destino devolve as opções de assunto

#### Scenario: Resposta recusada na conferência
- **WHEN** o modelo devolve `tipo` "resposta" com um `fonteIds` que não está entre as fontes buscadas, `categoriaId` 7 e `alternativas` [8], sendo 7 e 8 categorias ativas
- **THEN** o aluno recebe a resposta `sem_base`, a mensagem guarda a categoria 7 e as alternativas [8], e o destino devolve as opções de assunto

### Requirement: Categoria desativada conserva a descrição e os exemplos
Desativar uma categoria pelo cadastro, que reenvia a descrição e os exemplos, SHALL mantê-los gravados; um PUT que não traz os dois campos os limpa. A categoria desativada sai do prompt e das opções de assunto, e volta a elas, com a descrição e os exemplos de antes, quando for reativada.

#### Scenario: Desativar e listar
- **WHEN** o gestor salva "Trancamento" com `ativa` falso, a descrição "Pedidos para trancar ou destrancar o curso" e o exemplo "quero trancar o curso"
- **THEN** a lista de categorias traz "Trancamento" com a mesma descrição e o mesmo exemplo

### Requirement: Transferência repetida
Um segundo pedido de transferência de uma conversa já transferida SHALL devolver o chamado que já existe, sem criar outro e sem reler o `categoriaId` do pedido. O chamado mantém a categoria e a origem com que nasceu.

#### Scenario: Segundo POST sem escolha
- **WHEN** o aluno confirma a transferência escolhendo "Financeiro" e o POST é repetido sem `categoriaId`
- **THEN** o segundo POST devolve 200 com o mesmo número de chamado

#### Scenario: Segundo POST com outra escolha
- **WHEN** o aluno confirma a transferência escolhendo "Financeiro" e o POST é repetido com o `categoriaId` de "Outro assunto"
- **THEN** o segundo POST devolve 200 com o mesmo número, e o chamado continua em "Financeiro" com origem `ALUNO`
