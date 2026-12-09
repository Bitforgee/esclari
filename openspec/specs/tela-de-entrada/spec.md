# tela-de-entrada Specification

## Purpose
Define qual tela cada usuário abre ao entrar no Esclari, ou ao ser devolvido de um endereço que não pode abrir, conforme as funções liberadas ao tipo dele.

## Requirements

### Requirement: Gestor entra em Indicadores
O sistema SHALL abrir Indicadores para quem tem as funções `chamados.ver_todos` e `indicadores.ver`, mesmo que também tenha `fila.atender`.

#### Scenario: Gestor com as 11 funções
- **WHEN** um usuário do tipo Gestor, com as 11 funções que não são de aluno, conclui o login
- **THEN** a tela aberta é `/<instituição>/indicadores`, na aba "Visão geral"

#### Scenario: Gestor com verificação em 2 etapas
- **WHEN** o mesmo gestor conclui o login informando o código do autenticador
- **THEN** a tela aberta é `/<instituição>/indicadores`

#### Scenario: Tipo personalizado
- **WHEN** um usuário do tipo "Coordenador de curso", com `chamados.ver_todos`, `indicadores.ver` e `usuarios.gerenciar`, conclui o login
- **THEN** a tela aberta é Indicadores

### Requirement: Demais usuários mantêm a tela de entrada
O sistema SHALL manter a tela de entrada atual de quem não tem as duas funções juntas e de quem usa o assistente.

#### Scenario: Atendente
- **WHEN** um usuário com `fila.atender`, `indicadores.ver` e `mcp.usar` conclui o login
- **THEN** a tela aberta é a Fila

#### Scenario: Aluno e líder de semestre
- **WHEN** um usuário com `assistente.usar` conclui o login, com ou sem outras funções
- **THEN** a tela aberta é o Assistente

#### Scenario: Vê chamados, mas não indicadores
- **WHEN** um usuário com `chamados.ver_todos` e sem `indicadores.ver` nem `fila.atender` conclui o login
- **THEN** a tela aberta é Chamados

### Requirement: Só liderança não entra em Indicadores
O sistema SHALL informar, no login e na leitura da sessão, se o usuário é só liderança de turma, e SHALL NOT usar Indicadores como tela de entrada nesse caso, porque a consulta responde 403.

#### Scenario: Coordenador que é só liderança
- **WHEN** um usuário com `chamados.ver_todos` e `indicadores.ver`, sem `conhecimento.gerenciar` e vinculado apenas a setores de curso, conclui o login
- **THEN** a resposta traz `soLideranca` verdadeiro e a tela aberta é Chamados

### Requirement: Troca de senha vem antes
O sistema SHALL abrir "Trocar senha" quando a troca é obrigatória, seja qual for a função do usuário.

#### Scenario: Gestor com senha temporária
- **WHEN** um gestor com troca de senha obrigatória conclui o login
- **THEN** a tela aberta é "Trocar senha" e, depois da troca, Indicadores
