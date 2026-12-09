# Proposal

## Why

A tela Indicadores empilha 7 seções, cerca de 20 medidas em texto e 2 rankings. O gestor rola a página inteira para responder "está tudo bem?" e não a reconhece como um dashboard. Além disso, ao entrar no sistema ele cai na Fila (ou em Chamados, se não está vinculado a um setor), que são telas de quem atende.

O dono pediu em 09/12 um dashboard no estilo Power BI, com um gráfico certo para cada objetivo, aberto por padrão para os gestores. As decisões abaixo são as respostas dele. O visual proposto está em `prototipo.html`, nesta pasta.

## What Changes

- **Dashboard em cartões.** A tela Indicadores vira uma grade de cartões. No topo ficam os números-chave; embaixo, os gráficos. O mais importante fica no canto superior esquerdo.
- **Quatro abas por assunto**, como as páginas de um relatório do Power BI: "Visão geral", "Assistente", "Equipe" e "Conhecimento". Nenhuma medida atual some da tela; o que é detalhe sai da primeira vista.
- **Um gráfico para cada objetivo**, sem rosca, pizza, medidor ou 3D:

  | Pergunta do gestor | Forma | Aba |
  |---|---|---|
  | Estamos bem? | Cartões com número grande e variação | Visão geral |
  | A fila cresce ou diminui? | Linhas: abertos × resolvidos | Visão geral |
  | Como terminam as conversas? | Barra 100% empilhada | Visão geral |
  | A equipe cumpre a meta? | Barra com marca de meta (*bullet graph*) | Visão geral |
  | O que está envelhecendo? | Colunas por faixa de idade (**novo**) | Visão geral |
  | Quando chega mais pedido? | Mapa de calor dia × hora (**novo**) | Visão geral |
  | Quais assuntos pesam? | Barras ordenadas | Visão geral e Assistente |
  | Quantas conversas por dia? | Colunas | Assistente |
  | Melhoramos os prazos? | Barras: este período × anterior | Equipe |
  | Em que estado está a fila? | Barra 100% empilhada | Equipe |
  | A categoria nasce certa? | Barras por origem | Equipe |

- **Filtro por setor**, ao lado do período, válido para todas as abas que dependem de chamados.
- **Ler o valor ao passar o mouse**, além do toque e das setas do teclado, que já existem.
- **Tela de entrada do gestor.** Quem tem "ver todos os chamados" e "ver os indicadores" passa a entrar em Indicadores. O Atendente continua na Fila e o aluno, no Assistente.
- **API, só com acréscimos.** `GET /api/indicadores/detalhe` ganha `porIdade` e `porDiaEHora`. `GET /api/auth/me` e as respostas de login ganham `soLideranca`. `GET /api/indicadores` e o MCP `ver_indicadores` não mudam.
- **Fora do escopo:** clicar num gráfico para filtrar os outros, montar o próprio painel, exportar, metas configuráveis em percentual, atualização em tempo real e minigráficos de tendência nas taxas (a API não tem série por taxa).

## Capabilities

### New Capabilities

- `painel-de-indicadores`: o que o dashboard mostra, em que aba e forma, como filtra, como se lê cada gráfico e o que a API de detalhe entrega.
- `tela-de-entrada`: qual tela cada usuário abre ao entrar, conforme as funções do tipo dele.

### Modified Capabilities

(nenhuma; Indicadores e tela de entrada ainda não tinham spec)

## Impact

- **Web.** `web/src/indicadores/` é reorganizada em cartões e abas. `web/src/sessao.ts` (`telaInicial`) ganha a regra do gestor. Reaproveita `ui/card`, `ui/tabs` e `ui/native-select`. Nenhuma dependência nova.
- **API.** `Esclari.Api/Indicadores/` (dois campos novos no detalhe) e `Esclari.Api/Acesso/` (`Eu`, `Login`, `CodigoDeEntrada`: `soLideranca`). Sem migration e sem mudança de schema.
- **Testes que mudam porque o comportamento aprovado muda:**
  - `menuPorFuncao.test.tsx` e `ux.test.tsx` (tela inicial do gestor);
  - os testes de `web/src/indicadores/` que fixam seções e textos;
  - `web/e2e/` (`arranjo`, `casca`, `celular`, `guidelines`, `identidade`, `prazos`, `validade`), inclusive os que exigem "sem caixa" em Indicadores;
  - os retratos da API `sucessos.txt`, só com os campos novos.
- **Decisões.** Vira o AD-101 quando aprovada. Substitui o AD-060 na organização da tela em seções e emenda o AD-037 só em Indicadores, que volta a ter cartões. Continuam valendo: SVG e HTML próprios sem biblioteca, sem rosca nem medidor, "Ver como tabela" e contraste de 3:1.

## Dimensões

- **Validação e limites:** `de`, `ate`, `aba` e `setor` inválidos na URL caem no padrão (requisito "Filtros na URL"). Setor inexistente recebe 400 da API e a mensagem aparece na tela.
- **Falha parcial:** se só o detalhe falhar, os cartões que vêm da rota principal continuam e há um único aviso com "Tentar de novo" (requisito "Carregamento e falha").
- **Duplicatas:** chamados fechados como duplicados seguem fora de todas as contas, inclusive as novas.
- **Autorização:** as regras de hoje não mudam. Atendente vê só os próprios setores; só liderança recebe 403 e não é levada para lá ao entrar (requisito "Só liderança não entra em Indicadores").
- **Concorrência:** n/a - tela só de leitura.
- **Ciclo de vida dos dados:** n/a - nada é gravado; os campos novos são calculados na leitura.
- **Dependência externa:** n/a - nenhum serviço externo.
- **Transições de estado:** n/a - nenhum estado de chamado muda.
- **Observabilidade:** n/a - nenhuma rota nova.
- **Pergunta em aberto, nome:** o menu e a rota continuam "Indicadores" e `/indicadores`. Padrão assumido para não quebrar links e o tutorial.
- **Pergunta em aberto, período inicial:** continua do dia 1º até hoje. Como a tela vira a entrada do gestor, um mês ainda sem atendimentos mostra a situação atual da fila em vez de uma tela vazia (requisito "Período sem atendimentos").

## Celular

- **celular 360×780:** uma coluna, sem rolagem horizontal, na mesma ordem de leitura. As abas viram uma lista de escolha "Seção". Gráficos de linhas e colunas com no mínimo 160 px de altura. A rolagem vertical é esperada.
- **celular deitado 844×390:** sem rolagem horizontal e sem texto cortado; cartões em 1 ou 2 colunas.
- **teclado aberto:** n/a - a tela não tem campo de texto; data e setor usam os controles nativos.
- **toque:** botões, links e listas com no mínimo 44 px. Tocar num ponto do gráfico mostra o valor; nada depende só do mouse.
