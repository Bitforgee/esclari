# tutorial-de-primeiro-acesso Specification

## Purpose
Define o tutorial guiado que abre no primeiro acesso de cada usuário e reabre por "Tutorial": quais passos monta, como conta e mostra o progresso, como o balão se apresenta e quais textos usa.

## ADDED Requirements

### Requirement: Contagem das etapas
O sistema SHALL mostrar "Passo n de N", em que N é o número de passos que de fato aparecem nesta tela e neste tamanho de tela, e n SHALL mudar de um em um, sem saltos.

#### Scenario: Avançar sem saltos
- **WHEN** o usuário toca "Próximo" três vezes a partir do passo 1
- **THEN** o progresso mostra "Passo 2 de N", "Passo 3 de N" e "Passo 4 de N", e cada passo destaca um alvo diferente do anterior

#### Scenario: Alvo some durante o tour
- **WHEN** o alvo de um passo deixa de existir no DOM depois da abertura
- **THEN** o passo sai da contagem, N diminui em um e o número seguinte não salta

### Requirement: Gerir é um passo só no celular
Em largura menor que 768 px, o sistema SHALL mostrar um único passo "Gerir" que lista os rótulos dos itens que ficam em "Gerir", em vez de um passo por item.

#### Scenario: Gestor no celular
- **WHEN** um gestor abre o tutorial em 360×780
- **THEN** há exatamente um passo apontado para a aba "Gerir", e o texto dele lista os itens de Gerir liberados ao tipo do usuário

### Requirement: Balão legível
O balão SHALL caber na viewport em 360×780, 844×390 e 1280×800, com o progresso em linha própria, "Anterior" e "Próximo" numa linha com alvo de toque de pelo menos 44 px, "Pular tutorial" fora dessa linha e o botão fechar fora da área do título.

#### Scenario: Celular deitado
- **WHEN** o tutorial abre em 844×390 num passo de texto longo
- **THEN** o balão não passa da viewport, não há rolagem horizontal e os botões de navegação estão visíveis e clicáveis

### Requirement: Textos curtos e diretos
Cada passo SHALL ter título igual ao rótulo do item de menu (ou do controle destacado) e texto de no máximo 2 frases e 140 caracteres que diga para que serve e o que fazer primeiro.

#### Scenario: Todos os textos dentro do limite
- **WHEN** os passos são montados para o tipo que libera todos os itens
- **THEN** nenhum texto passa de 140 caracteres nem de 2 frases

### Requirement: Boas-vindas e encerramento
O tutorial SHALL abrir com "Bem-vindo ao Esclari" informando o número de passos e SHALL fechar com "Pronto", dizendo que ele pode ser revisto em Conta › Tutorial.

#### Scenario: Primeiro acesso
- **WHEN** um usuário sem a chave `esclari-tutorial-1-{id}` entra
- **THEN** o primeiro balão informa o número de passos e o último diz como rever o tutorial
