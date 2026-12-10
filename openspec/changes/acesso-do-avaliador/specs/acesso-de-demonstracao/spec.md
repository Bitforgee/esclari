## ADDED Requirements

### Requirement: Entrada por perfil só em instituição de demonstração
O sistema SHALL abrir sessão sem CPF e senha apenas para os perfis `aluno`, `lider` e `gestor` de instituições listadas em `Demonstracao:Instituicoes`.

#### Scenario: Perfil de gestor
- **WHEN** o visitante escolhe "Entrar como gestor" em `/apresentacao`
- **THEN** a sessão do gestor fictício abre em Indicadores

#### Scenario: Instituição fora da lista
- **WHEN** o pedido cita `univag`
- **THEN** a resposta é 404 e nenhum cookie de sessão é emitido

### Requirement: Login das outras instituições não muda
O sistema SHALL mostrar o aviso e os botões de perfil somente em instituição de demonstração.

#### Scenario: Login da Univag
- **WHEN** o visitante abre `/univag`
- **THEN** a tela mostra só o formulário de CPF e senha

### Requirement: Demonstração não envia e-mail
O sistema SHALL NOT enviar e-mail gerado numa instituição de demonstração.

#### Scenario: Chamado respondido
- **WHEN** um chamado da `apresentacao` gera aviso por e-mail
- **THEN** nenhuma mensagem chega ao servidor de e-mail
