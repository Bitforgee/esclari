# painel-de-indicadores Specification

## Purpose
Define o dashboard de Indicadores: o que cada aba mostra, a forma de cada gráfico, os filtros, a leitura dos valores e os dados de detalhe que a API entrega.

## Requirements

### Requirement: Abas por assunto
O sistema SHALL dividir Indicadores nas abas "Visão geral", "Assistente", "Equipe" e "Conhecimento", nessa ordem, e SHALL abrir "Visão geral" por padrão. "Assistente" só aparece para quem tem `chamados.ver_todos`, e "Conhecimento" só para quem tem `conhecimento.gerenciar`.

#### Scenario: Gestor
- **WHEN** um gestor abre Indicadores
- **THEN** vê as quatro abas, com "Visão geral" escolhida

#### Scenario: Atendente
- **WHEN** um atendente com `fila.atender` e `indicadores.ver` abre Indicadores
- **THEN** vê só "Visão geral" e "Equipe"

#### Scenario: Trocar de aba não busca de novo
- **WHEN** o gestor passa de "Visão geral" para "Equipe"
- **THEN** nenhuma nova chamada a `/api/indicadores` ou `/api/indicadores/detalhe` é feita

#### Scenario: Tela estreita
- **WHEN** a tela abre em 360×780
- **THEN** as abas aparecem como uma lista de escolha "Seção" com as mesmas opções

### Requirement: Números-chave da Visão geral
O sistema SHALL mostrar no topo da Visão geral, nesta ordem, os cartões "Indicador principal", "Conversas", "Chamados abertos agora", "Em atraso agora" e "Chamados resolvidos", cada um com um número e uma nota curta.

#### Scenario: Gestor sem filtro de setor
- **WHEN** o indicador principal é 0,712 e era 0,67 no período anterior, com 10 casos ou mais nos dois
- **THEN** o primeiro cartão mostra "71,2 %" e "▲ 4,2 pts · melhor"

#### Scenario: Sem dados de conversas
- **WHEN** há filtro de setor, ou quem abre é um atendente
- **THEN** aparecem só "Chamados abertos agora", "Em atraso agora" e "Chamados resolvidos"

#### Scenario: Chamados em atraso
- **WHEN** há 3 chamados em atraso e o mais antigo está atrasado há 5 dias
- **THEN** o cartão mostra "3", um ícone de alerta, "O mais antigo está atrasado há 5 dias" e o link "Ver chamados em atraso", que leva à lista filtrada por atraso e pelo setor escolhido

#### Scenario: Nenhum atraso
- **WHEN** não há chamado em atraso
- **THEN** o cartão mostra "0" e "Nenhum chamado em atraso", sem ícone de alerta e sem link

### Requirement: Gráficos da Visão geral
O sistema SHALL mostrar na Visão geral seis gráficos em cartões, nesta ordem: abertos e resolvidos, desfechos das conversas, prazos da equipe, chamados esperando a equipe por idade, chamados por dia e hora e categorias com mais chamados.

#### Scenario: Seis gráficos
- **WHEN** o gestor abre a Visão geral com dados
- **THEN** os seis títulos aparecem nessa ordem, cada um num cartão próprio

#### Scenario: Sem dados de conversas
- **WHEN** há filtro de setor, ou quem abre é um atendente
- **THEN** o cartão de desfechos não aparece e restam cinco gráficos, sem espaço vazio na grade

### Requirement: Cada gráfico com a forma do seu objetivo
O sistema SHALL usar linhas para abertos × resolvidos, barra 100% para partes de um todo, colunas para quantidade por dia ou faixa, barras ordenadas para ranking e barra com marca de meta para prazo. O sistema SHALL NOT usar pizza, rosca, medidor, 3D nem dois eixos verticais.

#### Scenario: Formas na Visão geral
- **WHEN** a Visão geral é lida por um leitor de tela
- **THEN** cada gráfico se apresenta pelo nome da sua forma e um resumo com os valores principais

### Requirement: Prazo comparado com a meta
O sistema SHALL mostrar, para primeira resposta e para resolução, o percentual dentro da meta e uma barra com a mediana em horas, a faixa até o tempo de 9 em cada 10 chamados e uma marca na meta. Cada medida tem a própria escala, que começa em zero.

#### Scenario: Primeira resposta dentro da meta
- **WHEN** a meta é 24 h, a mediana é 3,5 h, 9 em 10 foram respondidos em até 28,25 h e 82,34 % ficaram no prazo
- **THEN** o cartão mostra "82,3 % dentro da meta", "mediana 3,5 h", "9 em 10 em até 28,25 h" e "meta 24 h", e a marca da meta fica entre o fim da mediana e o fim da faixa

#### Scenario: Poucos casos
- **WHEN** o percentual vem nulo porque há menos de 10 casos
- **THEN** o cartão mostra "—" no percentual e mantém a mediana e a meta

### Requirement: Chamados esperando a equipe por idade
O sistema SHALL contar os chamados nos estados `ABERTO` e `EM_ATENDIMENTO` em quatro faixas desde a abertura: "até 1 dia", "2 a 3 dias", "4 a 7 dias" e "mais de 7 dias". Contam dias completos, a mesma conta de "O mais antigo espera há N dias". O filtro de período não muda essa contagem.

#### Scenario: Limites das faixas
- **WHEN** há chamados abertos há 47 h 59 min, 48 h, 95 h 59 min, 96 h, 191 h 59 min e 192 h
- **THEN** as faixas contam 1, 2, 2 e 1

#### Scenario: Faixa e texto concordam
- **WHEN** o único chamado esperando foi aberto há 7 dias e 20 horas
- **THEN** o cartão mostra "O mais antigo espera há 7 dias" e a coluna "4 a 7 dias" com 1

#### Scenario: Quem não espera a equipe
- **WHEN** há um chamado `AGUARDANDO_ALUNO`, um `RESOLVIDO` e um `FECHADO`
- **THEN** nenhuma faixa conta esses chamados

### Requirement: Chamados por dia da semana e hora
O sistema SHALL contar os chamados abertos no período por dia da semana e hora, no fuso da instituição, e mostrá-los num mapa de calor de segunda a domingo em blocos de 2 horas. A cor mais forte indica mais chamados, com uma legenda de "menos" a "mais".

#### Scenario: Fuso da instituição
- **WHEN** um chamado abre em 2026-11-11T03:30Z numa instituição em America/Cuiaba
- **THEN** ele conta na terça-feira, às 23 h, no bloco "22h às 24h"

#### Scenario: Maior movimento em texto
- **WHEN** o maior bloco é segunda-feira, das 8h às 10h, com 12 chamados
- **THEN** o cartão mostra "Pico: segunda, 8h às 10h (12 chamados)"

#### Scenario: Nenhum chamado no período
- **WHEN** o período tem conversas e nenhum chamado aberto
- **THEN** o cartão mostra "Nenhum chamado aberto no período." no lugar do mapa

### Requirement: Aba Assistente
O sistema SHALL mostrar na aba Assistente os cartões "Autoatendimento", "Escalonamento", "Abandono", "Perguntas sem artigo" e "Alunos ativos", e os gráficos "Conversas por dia" ou "por semana" e "Categorias por conversas".

#### Scenario: Com filtro de setor
- **WHEN** há um setor escolhido
- **THEN** a aba mostra "As conversas com o assistente não têm setor. Escolha "Todos os setores" para ver esta seção." e nenhum cartão

### Requirement: Aba Equipe
O sistema SHALL mostrar na aba Equipe os cartões "Roteamento correto", "Reabertura" e "Categoria certa na abertura", e os gráficos "Dentro da meta, por período", "Chamados abertos por estado", "Categoria mantida, por origem" e "Categorias mais corrigidas".

#### Scenario: Comparação de prazos
- **WHEN** 82,34 % das primeiras respostas ficaram na meta neste período e 78 % no anterior
- **THEN** o gráfico mostra as duas barras lado a lado e "▲ 4,3 pts · melhor"

### Requirement: Aba Conhecimento
O sistema SHALL mostrar na aba Conhecimento os totais vigentes, que vencem em 30 dias e vencidos, uma barra 100% para artigos e outra para documentos, e os links de vencidos que já existem. A aba não depende do período nem do setor.

#### Scenario: Aviso de que os filtros não valem
- **WHEN** o gestor abre a aba com um setor escolhido
- **THEN** os números são os mesmos de sem filtro e aparece "Situação de hoje. O período e o setor não mudam esta seção."

### Requirement: Filtro por setor
O sistema SHALL oferecer, ao lado do período, o campo "Setor" com "Todos os setores" e os setores que o usuário pode ver. O campo só aparece quando há mais de um setor, e o filtro só vale depois de "Consultar".

#### Scenario: Gestor filtra por setor
- **WHEN** o gestor escolhe "Financeiro" e toca "Consultar"
- **THEN** as consultas do período e do período anterior levam o setor escolhido, e todos os cartões de chamados mostram só esse setor

#### Scenario: Atendente de um setor só
- **WHEN** um atendente vinculado a um único setor abre Indicadores
- **THEN** o campo "Setor" não aparece

#### Scenario: Falha ao carregar os setores
- **WHEN** a lista de setores não carrega
- **THEN** o campo "Setor" não aparece e o restante do painel funciona

### Requirement: Filtros na URL
O sistema SHALL guardar período, setor e aba na URL, de modo que recarregar ou abrir o endereço em outra sessão mostre a mesma visão. Valores inválidos são ignorados e valem os padrões.

#### Scenario: Recarregar
- **WHEN** o gestor recarrega `/indicadores?de=2026-11-01&ate=2026-11-15&setor=2&aba=equipe`
- **THEN** vê a aba Equipe, com esse período e esse setor

#### Scenario: Valores inválidos
- **WHEN** a URL traz `aba=xyz` e `setor=abc`
- **THEN** abre "Visão geral" com todos os setores

#### Scenario: Aba sem permissão
- **WHEN** um atendente abre `/indicadores?aba=conhecimento`
- **THEN** abre "Visão geral"

### Requirement: Leitura de cada valor
O sistema SHALL mostrar o valor de um ponto, coluna ou célula ao passar o mouse, ao tocar e pelas setas do teclado, sempre na mesma linha de leitura do cartão.

#### Scenario: Mouse no gráfico de linhas
- **WHEN** o ponteiro passa sobre o dia 02/11, com 2 abertos e 1 resolvido
- **THEN** a linha de leitura mostra "02/11: 2 abertos, 1 resolvido", e fica vazia quando o ponteiro sai

#### Scenario: Setas no mapa de calor
- **WHEN** o foco está na segunda-feira, 8h às 10h, e a pessoa aperta a seta para baixo
- **THEN** a leitura passa para terça, 8h às 10h

### Requirement: Ver como tabela
O sistema SHALL oferecer em cada gráfico "Ver como tabela", que troca o gráfico pela tabela com os mesmos valores dentro do mesmo cartão, e "Ver como gráfico" para voltar. Rankings já são tabelas com barras e não têm o botão.

#### Scenario: Alternar
- **WHEN** a pessoa aciona "Ver como tabela" em "Chamados por dia e hora"
- **THEN** o cartão mostra uma tabela com dia, horário e quantidade, e a grade não muda de lugar

### Requirement: Identidade não depende só da cor
O sistema SHALL identificar cada série por texto além da cor, com contraste mínimo de 3:1 das séries e 4,5:1 dos textos contra o fundo do cartão, nos temas Claro, Escuro e Preto. São exceção os tons claros do mapa de calor e a faixa clara dos prazos, cujos valores também aparecem em texto e na tabela.

#### Scenario: Contraste no cartão
- **WHEN** as cores das séries são comparadas com o fundo do cartão nos três temas
- **THEN** todas têm contraste de pelo menos 3:1

### Requirement: Grade que se adapta
O sistema SHALL distribuir os gráficos em 3 colunas no computador e 1 no celular, sem rolagem horizontal e sem texto cortado por reticências.

#### Scenario: Computador 1440×900
- **WHEN** o gestor abre a Visão geral com a barra lateral aberta
- **THEN** números-chave e os seis gráficos aparecem inteiros, sem rolagem vertical

#### Scenario: Computador 1280×800
- **WHEN** o gestor abre a Visão geral com a barra lateral aberta
- **THEN** os números-chave e a primeira fileira de gráficos aparecem inteiros sem rolar

#### Scenario: Celular
- **WHEN** a tela abre em 360×780
- **THEN** os cartões ficam em uma coluna, na mesma ordem, e os gráficos de linhas e colunas têm pelo menos 160 px de altura

### Requirement: Carregamento e falha
O sistema SHALL mostrar esqueletos no lugar dos cartões enquanto carrega e SHALL manter os cartões já disponíveis quando só o detalhe falha.

#### Scenario: Só o detalhe falha
- **WHEN** `/api/indicadores` responde 200 e `/api/indicadores/detalhe` responde 500
- **THEN** "Indicador principal" e "Categorias com mais chamados" aparecem, e há um único aviso "Não foi possível carregar os gráficos. Verifique sua conexão." com "Tentar de novo"

### Requirement: Período sem atendimentos
O sistema SHALL mostrar "Sem atendimentos neste período." quando não há conversas nem chamados no período, e SHALL manter na Visão geral o que é da situação atual: "Chamados abertos agora", "Em atraso agora" e a fila por idade.

#### Scenario: Primeiro dia do mês
- **WHEN** o gestor entra no dia 1º, sem atendimentos no mês e com 4 chamados abertos do mês anterior
- **THEN** vê a frase, "Chamados abertos agora" com 4, "Em atraso agora" e a fila por idade, sem os demais cartões

### Requirement: Detalhe dos indicadores na API
O sistema SHALL incluir em `GET /api/indicadores/detalhe` os campos `porIdade` e `porDiaEHora`, respeitando o setor pedido e os setores do usuário, sem mudar os campos existentes nem a saída de `GET /api/indicadores` e da ferramenta MCP `ver_indicadores`.

#### Scenario: Só horas com chamados
- **WHEN** o período tem 2 chamados na terça-feira às 23 h e nenhum outro
- **THEN** `porDiaEHora` é `[{"diaDaSemana":2,"hora":23,"chamados":2}]`

#### Scenario: Setor pedido
- **WHEN** há 2 chamados esperando no Financeiro e 1 na Triagem, e a consulta pede o Financeiro
- **THEN** as quatro faixas de `porIdade` somam 2
