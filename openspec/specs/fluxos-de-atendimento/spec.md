# fluxos-de-atendimento Specification

## Purpose
Define como a categoria e a matrícula de um chamado escolhem o caminho e a etapa de atendimento, como o chamado sobe de etapa, e como o gestor edita, simula e publica o fluxo de cada categoria.

## Requirements

### Requirement: Um fluxo por categoria, com caminhos ordenados
Cada categoria SHALL ter no máximo um fluxo. Cada versão do fluxo SHALL ter de 1 a 10 caminhos em ordem. O último é sempre "Para os demais alunos": não tem condição, não pode ser movido e não pode ser removido. Cada caminho SHALL ter de 1 a 5 etapas. O destino de cada etapa é um setor escolhido, a coordenação do curso do aluno ou a liderança da turma, com prazo opcional de 1 a 720 horas. A última etapa do caminho não tem prazo. A liderança só pode ser a primeira etapa e nunca a última.

#### Scenario: Segundo fluxo na mesma categoria
- **WHEN** o gestor tenta criar um fluxo para uma categoria que já tem fluxo
- **THEN** o sistema recusa com 409 e a mensagem "Esta categoria já tem um fluxo."

#### Scenario: Caminho padrão com condição
- **WHEN** o rascunho enviado tem condição no último caminho, ou não tem caminho sem condição no fim
- **THEN** o sistema recusa com 400 e a mensagem "O último caminho é para os demais alunos e não tem condição."

#### Scenario: Caminho do meio sem condição
- **WHEN** um caminho que não é o último chega sem condição
- **THEN** o sistema recusa com 400 e a mensagem "Só o último caminho fica sem condição."

#### Scenario: Limite de caminhos
- **WHEN** o rascunho enviado tem 11 caminhos
- **THEN** o sistema recusa com 400 e a mensagem "Um fluxo tem até 10 caminhos."

### Requirement: Condições de um caminho
Um caminho com condição SHALL ter de 1 a 4 condições, no máximo uma por atributo: curso, semestre, turno e modalidade. Cada condição SHALL ter pelo menos um valor. Os valores aceitos são:
- curso: um curso da instituição;
- semestre: de 1 a 12;
- turno: `MATUTINO`, `VESPERTINO`, `NOTURNO` ou `INTEGRAL`;
- modalidade: `PRESENCIAL`, `SEMIPRESENCIAL` ou `EAD`.

A condição casa quando o valor da matrícula está entre os valores marcados. O caminho casa quando todas as suas condições casam.

#### Scenario: Atributo repetido
- **WHEN** um caminho tem duas condições de turno
- **THEN** o sistema recusa o rascunho com 400 e a mensagem "Cada atributo aparece uma vez por caminho."

#### Scenario: Condição sem valor
- **WHEN** uma condição de curso chega sem nenhum curso
- **THEN** o sistema recusa o rascunho com 400 e a mensagem "Marque ao menos um valor em cada condição."

#### Scenario: Curso de outra instituição
- **WHEN** uma condição de curso traz o id de um curso de outra instituição
- **THEN** o sistema recusa o rascunho com 400, como faz com setor inválido

### Requirement: Escolha do caminho na entrada do chamado
Quando um chamado é criado numa categoria com fluxo publicado, o sistema SHALL avaliar os caminhos da versão vigente em ordem contra a matrícula do chamado e usar o primeiro que casar. Se nenhum caminho com condição casar, usa "Para os demais alunos". Uma condição sobre um atributo vazio na matrícula não casa. O sistema SHALL gravar no chamado a versão, o caminho e a etapa em que ele entrou.

#### Scenario: Primeiro que casa vence
- **WHEN** o caminho 1 é "curso é Direito" e o caminho 2 é "turno é Noturno", e um aluno de Direito noturno abre um chamado
- **THEN** o chamado entra pelo caminho 1

#### Scenario: Nenhuma condição casa
- **WHEN** um aluno de Enfermagem matutino abre um chamado nesse mesmo fluxo
- **THEN** o chamado entra pelo caminho "Para os demais alunos"

#### Scenario: Matrícula sem turno
- **WHEN** a matrícula do chamado não tem turno, e o caminho 1 é "turno é Noturno"
- **THEN** o caminho 1 não casa e o sistema avalia o caminho seguinte

#### Scenario: Primeira etapa pulada
- **WHEN** a primeira etapa do caminho escolhido é a coordenação e o curso não tem coordenação
- **THEN** o chamado entra na próxima etapa não pulada do mesmo caminho

#### Scenario: Todas as etapas puladas
- **WHEN** todas as etapas do caminho escolhido são puladas
- **THEN** o chamado segue o fluxo de "Não classificado"

#### Scenario: Categoria sem fluxo
- **WHEN** a categoria do chamado não tem fluxo publicado
- **THEN** o chamado segue o fluxo de "Não classificado"

### Requirement: Subir dentro do mesmo caminho
Subir um chamado, pelo botão do atendente ou pelo prazo vencido da etapa, SHALL levar à próxima etapa não pulada do mesmo caminho e da mesma versão gravados no chamado. Subir não conta como encaminhamento. Uma versão nova publicada não muda o caminho nem a versão de chamados já abertos.

#### Scenario: Prazo vencido
- **WHEN** o chamado está na etapa 1 do caminho 2, com prazo de 48 h, e passam 48 h sem resposta pública da equipe
- **THEN** o chamado vai para a etapa 2 do caminho 2 e o Histórico registra uma `SUBIDA`

#### Scenario: Publicação durante o atendimento
- **WHEN** o gestor publica uma versão que remove o caminho 2 enquanto um chamado está nele
- **THEN** o chamado continua na versão e no caminho antigos e sobe pelas etapas deles

### Requirement: Fluxo padrão de toda instituição
Ao criar uma instituição, o sistema SHALL criar o setor "Triagem", a categoria "Não classificado" e um fluxo publicado dela. Esse fluxo tem um único caminho, "Para os demais alunos", com uma etapa: o setor Triagem. No fluxo de "Não classificado", o caminho "Para os demais alunos" SHALL terminar numa etapa de setor.

#### Scenario: Instituição nova
- **WHEN** o operador da plataforma cria uma instituição
- **THEN** `GET /api/admin/fluxos` dessa instituição devolve um fluxo da categoria "Não classificado" com a versão vigente de um caminho sem condição e uma etapa `SETOR` apontando para "Triagem"

#### Scenario: Padrão terminando em coordenação
- **WHEN** o gestor salva o fluxo de "Não classificado" com o último caminho terminando na coordenação
- **THEN** o sistema recusa com 400 e a mensagem "O fluxo geral de \"Não classificado\" precisa terminar num setor."

### Requirement: Editor do fluxo em lista
O editor SHALL mostrar, em qualquer largura de tela, os caminhos como uma lista de linhas numeradas, na ordem de avaliação, com a frase "Cada chamado entra no primeiro caminho que combinar com a matrícula do aluno, de cima para baixo." acima da lista. Cada linha traz a frase das condições e a cadeia de etapas em texto, com o prazo de cada etapa que tem prazo. O último caminho é "Para os demais alunos", com o selo "Padrão". Não há canvas. Tocar numa linha SHALL abrir o caminho num painel lateral, que ocupa a tela inteira abaixo de 768 px. No painel, o gestor SHALL poder:
- adicionar e remover condições, escolhendo os valores num campo de escolha múltipla com busca;
- adicionar, mover e remover etapas pelo menu "Ações da etapa N";
- escolher o prazo entre "Sem prazo", "24 h", "48 h", "72 h" e "Personalizado…" (de 1 a 720 h);
- aplicar com "Concluir" ou fechar, e ao fechar com alterações o sistema pergunta "Descartar as alterações deste caminho?".

Na lista, o gestor SHALL poder adicionar um caminho, que entra antes de "Para os demais alunos". Também SHALL poder mover e remover caminhos pelo menu "Ações do caminho N". Cada etapa SHALL dizer em texto quando é pulada. A última etapa do caminho SHALL mostrar "Fim do caminho" e não tem prazo.

#### Scenario: Frase das condições
- **WHEN** um caminho tem curso Direito e turno Noturno
- **THEN** a linha mostra "Se curso é Direito e turno é Noturno"

#### Scenario: Cadeia na linha
- **WHEN** o caminho 1 tem as etapas coordenação do curso com prazo de 48 h e setor Financeiro
- **THEN** a linha 1 mostra "Coordenação do curso · 48 h → Financeiro"

#### Scenario: Abrir o caminho
- **WHEN** o gestor toca na linha do caminho 2
- **THEN** abre um diálogo de nome "Caminho 2" com os grupos "Quem entra" e "Etapas", e a lista continua visível atrás dele em 1440×900

#### Scenario: Concluir aplica, fechar pergunta
- **WHEN** o gestor marca o curso Farmácia no painel do caminho 2 e fecha sem "Concluir"
- **THEN** o sistema pergunta "Descartar as alterações deste caminho?" e, se ele confirmar, a linha 2 continua sem Farmácia

#### Scenario: Busca de curso sem acento
- **WHEN** o gestor digita "farm" na busca de curso
- **THEN** a lista de opções mostra "Farmácia" e nenhum curso sem "farm" no nome

#### Scenario: Prazo personalizado
- **WHEN** o gestor escolhe "Personalizado…" no prazo da etapa 1 e digita 36
- **THEN** a etapa salva com prazo de 36 h e, ao reabrir, o prazo mostra "Personalizado (36 h)"

#### Scenario: Prazo fora do limite
- **WHEN** o gestor digita 721 no prazo personalizado
- **THEN** o campo mostra "O prazo vai de 1 a 720 horas." e "Concluir" fica desligado

#### Scenario: Mover caminho
- **WHEN** o gestor escolhe "Mover para cima" no menu "Ações do caminho 2"
- **THEN** o caminho passa a ser o 1 e uma região `aria-live` anuncia "Caminho movido para a posição 1"

#### Scenario: Caminho que nunca será usado
- **WHEN** os caminhos 1 e 3 têm exatamente as mesmas condições
- **THEN** a linha 3 mostra "Este caminho nunca será usado: o caminho 1 tem as mesmas condições", e salvar continua permitido

#### Scenario: Aviso de atributo vazio
- **WHEN** um caminho tem a condição "turno é Noturno"
- **THEN** a linha mostra "Matrículas sem turno não entram neste caminho"

#### Scenario: Celular
- **WHEN** o gestor abre o editor em 360×780 e toca num caminho
- **THEN** a lista aparece em uma coluna sem rolagem horizontal, o painel do caminho ocupa a tela inteira com "Concluir" visível, e todo alvo de toque tem no mínimo 44×44 px

### Requirement: Rascunho, publicação e simulação
O gestor SHALL editar um rascunho e publicá-lo como uma versão nova e imutável. "Salvar rascunho" (e Ctrl/⌘+S), "Publicar", "Descartar rascunho" e "Sair sem salvar?" continuam como hoje. O botão "Testar" SHALL abrir um diálogo com curso e semestre (obrigatórios), turno e modalidade (opcionais). Com alterações não salvas, ele testa o que está na tela, sem gravar nada. Sem alterações, testa o rascunho, ou a versão vigente se não houver rascunho. O resultado SHALL aparecer na própria lista, pelo mesmo cálculo do roteamento real:
- a linha que vale mostra "Este aluno entra aqui";
- a etapa pulada aparece riscada, com o motivo;
- cada caminho acima do que vale diz qual atributo não combinou.

Uma faixa "Testando: …", com "Alterar" e "Sair do teste", fica no topo até o gestor sair do teste ou editar algo. Publicar SHALL ser recusado com 409 ("Escolha o setor de todas as etapas de setor antes de publicar.") enquanto o rascunho tiver etapa de setor sem setor, como o rascunho recém-criado.

#### Scenario: Simular aluno noturno
- **WHEN** o gestor testa curso Direito, 3º semestre, turno Noturno, com o caminho 1 "turno é Noturno"
- **THEN** a linha 1 mostra "Este aluno entra aqui" e as etapas desse caminho

#### Scenario: Testar sem salvar
- **WHEN** o gestor muda a condição do caminho 2 para "modalidade é EAD", não salva e testa um aluno EAD
- **THEN** a linha 2 mostra "Este aluno entra aqui", o estado continua "Alterações não salvas" e o rascunho no servidor não muda

#### Scenario: Por que não combinou
- **WHEN** o gestor testa um aluno de Enfermagem, presencial, e o caminho 1 é "curso é Direito" e o caminho 2 é "modalidade é EAD"
- **THEN** a linha 1 mostra "Não combina: o curso é Enfermagem" e a linha 2 mostra "Não combina: a modalidade é Presencial"

#### Scenario: Atributo vazio no teste
- **WHEN** o gestor testa um aluno sem turno e o caminho 1 é "turno é Noturno"
- **THEN** a linha 1 mostra "Não combina: a matrícula não tem turno"

#### Scenario: Etapa pulada no teste
- **WHEN** o caminho que vale começa pela liderança e a turma do aluno não tem liderança
- **THEN** a etapa "Liderança da turma" aparece riscada com "Pulada: sem liderança disponível" e a linha diz em que etapa o chamado abre

#### Scenario: Editar encerra o teste
- **WHEN** o teste está ativo e o gestor conclui uma alteração num caminho
- **THEN** a faixa "Testando" e os destaques somem

#### Scenario: Fechar o diálogo durante o envio
- **WHEN** o gestor fecha o diálogo "Testar um aluno" antes de a resposta chegar
- **THEN** o resultado é descartado: a lista não muda e um diálogo reaberto continua aberto

#### Scenario: Teste que falha
- **WHEN** a API recusa o teste
- **THEN** o erro aparece no diálogo, a lista fica como estava e nada é gravado

#### Scenario: Editar enquanto publica ou descarta
- **WHEN** o gestor altera um caminho depois de pedir "Publicar" ou "Descartar rascunho" e antes de a resposta chegar
- **THEN** o sistema pergunta "Sair sem salvar?" antes de voltar à lista

#### Scenario: Atalho com o painel aberto
- **WHEN** o painel de um caminho está aberto e o gestor aperta Ctrl+S ou ⌘+S
- **THEN** nada é gravado e a janela de salvar do navegador não abre

### Requirement: Criação e lista de fluxos
Criar um fluxo SHALL pedir só a categoria, entre as que ainda não têm fluxo. O fluxo nasce com um rascunho de um caminho "Para os demais alunos" de uma etapa de setor vazia. A aba Fluxos SHALL ter uma linha por categoria, com o nome, o número de caminhos, a mini cadeia do caminho "Para os demais alunos" e a situação (publicado, rascunho, sem versão).

#### Scenario: Categoria já com fluxo
- **WHEN** o gestor abre "Novo fluxo"
- **THEN** a lista de categorias não mostra as categorias que já têm fluxo

### Requirement: Migração dos fluxos por abrangência
A migração SHALL deixar cada categoria com no máximo um fluxo. Na versão nova publicada, os caminhos ficam nesta ordem:
1. um caminho por fluxo de curso e semestre;
2. um caminho por fluxo só de curso;
3. por último, "Para os demais alunos", com as etapas do fluxo de todos os cursos.

Os caminhos de 1 e 2 ficam ordenados pelo nome do curso e depois pelo semestre, e cada um tem as mesmas etapas e prazos do fluxo de origem. Se não havia fluxo de todos os cursos, o caminho "Para os demais alunos" copia o caminho "Para os demais alunos" do fluxo de "Não classificado". Todo chamado que apontava para um fluxo juntado SHALL apontar para a versão nova e para o caminho de origem, com a mesma etapa. O fluxo de todos os cursos que fica guarda os chamados dele na versão em que estão. O rascunho de todo fluxo da categoria, inclusive o do fluxo que fica, é descartado. Se uma categoria tiver mais de 9 fluxos de curso ou semestre publicados, a migração SHALL parar com uma mensagem que cita a categoria e a instituição, sem alterar dados.

#### Scenario: Três fluxos de uma categoria
- **WHEN** a categoria "Financeiro" tinha os fluxos "todos os cursos", "Direito" e "Direito, 1º semestre"
- **THEN** depois da migração ela tem um fluxo com os caminhos "curso Direito e semestre 1", "curso Direito" e "Para os demais alunos", nesta ordem

#### Scenario: Chamado numa etapa que não existe mais
- **WHEN** um chamado aberto estava na etapa 3 de uma versão antiga do fluxo "Direito", e a vigente desse fluxo tem 2 etapas
- **THEN** depois da migração o chamado continua no mesmo setor, com versão, caminho e etapa nulos (fora do fluxo)

#### Scenario: Chamado aberto num fluxo de curso
- **WHEN** um chamado aberto estava na etapa 2 do fluxo "Direito" de "Financeiro"
- **THEN** depois da migração ele está na versão nova, no caminho "curso Direito", etapa 2, e sobe para a etapa 3 desse caminho

### Requirement: Teste sobre a edição pela API
`POST /api/admin/fluxos/{id}/simular` SHALL aceitar `versao` `EDICAO` com `caminhos` no mesmo formato de `PUT /rascunho`. Com `EDICAO`, os caminhos passam pela mesma validação do rascunho e o sistema calcula o resultado sem gravar nada. `RASCUNHO` e `VIGENTE` continuam como hoje e ignoram `caminhos`.

#### Scenario: Edição válida
- **WHEN** o gestor envia `versao` `EDICAO` com dois caminhos válidos, curso 7 e semestre 2
- **THEN** o sistema responde 200 com o caminho que vale, e o rascunho e as versões do fluxo continuam iguais no banco

#### Scenario: Edição inválida
- **WHEN** o gestor envia `versao` `EDICAO` com 11 caminhos
- **THEN** o sistema recusa com 400, a mensagem "Um fluxo tem até 10 caminhos." e o campo `caminhos`

#### Scenario: Versão desconhecida
- **WHEN** o gestor envia `versao` `PUBLICADA`
- **THEN** o sistema recusa com 400, a mensagem "A versão deve ser RASCUNHO, VIGENTE ou EDICAO." e o campo `versao`

### Requirement: Resultado de cada caminho no teste
A resposta de `/simular` SHALL trazer `caminhos`, em ordem, do primeiro até o caminho que vale, inclusive. Cada item tem `ordem`, `casa` (verdadeiro só no que vale) e `falhou`. `falhou` é o primeiro atributo, na ordem curso, semestre, turno e modalidade, cujo valor do aluno está vazio ou fora dos valores marcados, e é nulo no caminho que vale. Os campos `etapas`, `inicial` e `caminho` continuam iguais.

#### Scenario: Dois caminhos antes do que vale
- **WHEN** um aluno de Enfermagem, presencial, é testado num fluxo cujo caminho 1 é "curso é Direito", o 2 é "modalidade é EAD" e o 3 casa
- **THEN** `caminhos` é `[{ordem 1, casa false, falhou "CURSO"}, {ordem 2, casa false, falhou "MODALIDADE"}, {ordem 3, casa true, falhou null}]`

#### Scenario: Vale o padrão
- **WHEN** nenhum caminho com condição casa num fluxo de 3 caminhos
- **THEN** `caminhos` traz os itens 1 e 2 com `falhou` preenchido e o item 3 com `casa` verdadeiro, e `caminho.padrao` é verdadeiro

#### Scenario: Duas condições falham
- **WHEN** o caminho 1 é "curso é Direito e turno é Noturno" e o aluno é de Enfermagem, matutino
- **THEN** o item 1 traz `falhou` "CURSO"
