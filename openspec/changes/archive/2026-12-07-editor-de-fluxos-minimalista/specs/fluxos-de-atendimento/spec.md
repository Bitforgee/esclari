# Spec Delta

## MODIFIED Requirements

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

## ADDED Requirements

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
