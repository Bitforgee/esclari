# matriculas Specification

## Purpose
Define quais dados de matrícula o Esclari guarda para rotear chamados (curso, semestre, situação, turno e modalidade) e como eles chegam pela importação de CSV.

## Requirements

### Requirement: Turno e modalidade da matrícula
Cada matrícula SHALL ter turno e modalidade opcionais.
- Turno: `MATUTINO`, `VESPERTINO`, `NOTURNO` ou `INTEGRAL`.
- Modalidade: `PRESENCIAL`, `SEMIPRESENCIAL` ou `EAD`.

Só a matrícula com situação `ATIVA` pode abrir conversa e chamado. Quando o aluno tem uma única matrícula ativa, ela é usada. Quando tem várias, o aluno escolhe qual. A matrícula escolhida fica gravada no chamado e é a que as condições do fluxo avaliam.

#### Scenario: Matrícula trancada e matrícula ativa
- **WHEN** o aluno tem uma matrícula `INATIVA` em Direito e uma `ATIVA` em Administração
- **THEN** o chamado usa a matrícula de Administração sem perguntar, e as condições do fluxo avaliam o curso Administração

#### Scenario: Duas matrículas ativas
- **WHEN** o aluno tem duas matrículas ativas e pede atendimento sem informar `matriculaId`
- **THEN** o sistema recusa com 400 e a mensagem "Escolha uma das suas matrículas ativas.", e a tela pede a escolha

### Requirement: CSV com turno e modalidade
A importação de matrículas SHALL aceitar dois cabeçalhos:
- `cpf;nome;email;matricula;curso;semestre;situacao` (7 colunas);
- `cpf;nome;email;matricula;curso;semestre;situacao;turno;modalidade` (9 colunas).

No cabeçalho de 9 colunas, um turno ou uma modalidade vazios gravam nulo. O valor é lido sem diferenciar caixa, espaços nas pontas e acentos. Um valor fora da lista dá erro naquela linha, com os valores aceitos. Com o cabeçalho de 7 colunas, o turno e a modalidade de uma matrícula já existente não mudam. "Baixar modelo" SHALL baixar o cabeçalho de 9 colunas.

#### Scenario: Turno com caixa e espaços
- **WHEN** a linha traz `" noturno "` no turno e `"Semipresencial"` na modalidade
- **THEN** a matrícula fica com `NOTURNO` e `SEMIPRESENCIAL`

#### Scenario: Turno inválido
- **WHEN** a linha 4 traz `"madrugada"` no turno
- **THEN** a importação lista "Linha 4: turno deve ser MATUTINO, VESPERTINO, NOTURNO ou INTEGRAL"

#### Scenario: CSV antigo
- **WHEN** um CSV de 7 colunas atualiza uma matrícula que tinha turno `NOTURNO`
- **THEN** a matrícula continua com turno `NOTURNO`

#### Scenario: Cabeçalho desconhecido
- **WHEN** o cabeçalho não é nenhum dos dois aceitos
- **THEN** a importação recusa o arquivo e cita os dois cabeçalhos aceitos
