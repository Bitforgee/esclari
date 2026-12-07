# Proposal

## Why

O editor de fluxos é a tela mais importante da administração e hoje não se lê. Todos os caminhos ficam abertos ao mesmo tempo. Cada curso vira uma caixa de seleção (com 15 cursos, cada caminho vira um paredão). As etapas são caixas empilhadas com três botões de ícone cada. A regra "o primeiro caminho que combinar vence" não aparece em lugar nenhum. O Simulador fica embaixo da página e responde num texto separado. Ele só roda depois de salvar e não diz por que os outros caminhos não valeram.

O modelo de dados do AD-097 continua certo: caminhos em ordem, o primeiro que casa vence, "Para os demais alunos" fixo no fim. O que falha é a apresentação.

O dono comparou três protótipos em 07/12 (lista densa, canvas vertical automático e lista minimalista) e escolheu a lista minimalista. Ela segue padrões consolidados da web e funciona no celular.

## What Changes

- **Lista de caminhos em uma linha por caminho.** Cada linha tem o número, a frase das condições ("Se curso é Direito e turno é Noturno") e a cadeia de etapas em texto ("Coordenação do curso · 48 h → Financeiro"). O último caminho é "Para os demais alunos", com o selo "Padrão". Acima da lista, uma frase explica a ordem: "Cada chamado entra no primeiro caminho que combinar com a matrícula do aluno, de cima para baixo."
- **Edição num painel lateral.** Abrir um caminho abre um painel à direita (shadcn `Sheet`) com dois grupos, "Quem entra" e "Etapas", e um rodapé com "Remover caminho" e "Concluir". Abaixo de 768 px, o painel ocupa a tela inteira.
- **Condições com escolha múltipla pesquisável.** Curso, semestre, turno e modalidade usam um campo de escolha múltipla (shadcn `Popover` com lista de opções marcáveis), com busca quando há mais de 8 opções. Saem as caixas de seleção por valor.
- **Etapas em sequência vertical numerada.** Cada etapa tem o destino, o setor quando o destino é setor e o prazo numa lista: "Sem prazo", "24 h", "48 h", "72 h" e "Personalizado…", que abre um campo de 1 a 720 h. A última etapa mostra "Fim do caminho" e não tem prazo. Mover e remover etapas e caminhos ficam no menu "⋯", com os nomes acessíveis de hoje.
- **"Testar" no lugar de "Simular".** O botão abre um diálogo com curso, semestre, turno e modalidade. O resultado aparece na própria lista:
  - a linha que vale ganha um destaque e a frase "Este aluno entra aqui";
  - a etapa pulada aparece riscada, com o motivo;
  - cada caminho de cima que não combinou diz qual atributo falhou.

  Uma faixa no topo mostra o aluno testado e oferece "Alterar" e "Sair do teste".
- **Testar sem salvar.** O teste roda sobre o que está na tela, sem gravar rascunho. **BREAKING** (contrato interno): `POST /api/admin/fluxos/{id}/simular` passa a aceitar `versao = "EDICAO"` com os caminhos no corpo e devolve o resultado de cada caminho. `RASCUNHO` e `VIGENTE` continuam iguais.
- Fora do escopo: o diálogo "Novo fluxo", a aba Fluxos da lista de cadastros, o roteamento real, a migration e o schema.

## Capabilities

### New Capabilities

(nenhuma)

### Modified Capabilities

- `fluxos-de-atendimento`: muda o requisito "Editor do fluxo em lista" (linhas-resumo, painel lateral, escolha múltipla pesquisável, prazo em lista, ações no menu "⋯"). Muda também "Rascunho, publicação e simulação": o Simulador vira "Testar", roda sobre a edição não salva, mostra o resultado na lista e explica por que cada caminho não combinou.

## Impact

- **Web.** `web/src/administracao/fluxos/` é reescrito na apresentação: `CartaoDoCaminho`, `ListaDeCaminhos`, `ListaDeEtapas`, `EditorDeCondicoes`, `Simulador`, `BarraDoEditor` e `AreaDoRascunho`. `caminhos.ts` (funções puras) continua e ganha a frase da cadeia. Usa os componentes `sheet`, `popover`, `dialog` e `dropdown-menu`, que já existem em `web/src/ui/`. Nenhuma dependência nova. Os testes `paginaDoFluxo.test.tsx`, `guidelinesFluxo.test.tsx` e `guidelinesSimulador.test.tsx` mudam as consultas de cartão para linha e painel.
- **API.** Mudam `Administracao/Fluxos/SimularFluxo.cs` (versão `EDICAO`, caminhos no corpo, resultado por caminho) e `Dados/Fluxos/RoteamentoDeFluxo.cs` (uma função pura que diz qual atributo não casou). Os testes de integração de `/simular` ganham casos novos.
- **Fica igual:** `PUT /rascunho`, `POST /publicar`, `DELETE /rascunho`, `GET /fluxos`, o roteamento na entrada do chamado, `SUBIDA`, o schema e as migrations.
- **Decisões.** Emenda o AD-097 só na apresentação: lista em linhas com painel lateral, sem canvas. Vira um AD novo quando a proposta for aprovada.

## Dimensões

- **Validação e limites:** `EDICAO` passa pela mesma validação de `PUT /rascunho` (`Fluxo.Validar`), com as mesmas mensagens e o status 400. O prazo personalizado aceita de 1 a 720 h. A busca de curso ignora acentos e caixa ("farm" acha "Farmácia") e não corta espaços internos.
- **Falha parcial:** um teste que falha não altera a tela nem o rascunho. O erro aparece no diálogo e a lista fica como estava (cenário "Teste que falha").
- **Duplicatas:** continua o aviso "Este caminho nunca será usado: o caminho N tem as mesmas condições", agora na linha-resumo.
- **Autorização:** n/a, nenhuma rota nova e a permissão é a mesma de hoje (função de gestão de cadastros); `AdminTests.Sem_papel_admin_403` cobre todas as rotas `/api/admin/`. `EDICAO` não grava nada.
- **Concorrência:** "Testar" não grava, então não conflita com outro gestor editando. Salvar e publicar ficam como hoje. Sem alteração na tela, o teste usa a versão do servidor, que outro gestor pode ter mudado (limitação aceita, AD-100).
- **Ciclo de vida dos dados:** `EDICAO` não persiste nada. Sair do teste limpa o destaque. Editar qualquer campo durante o teste também limpa o destaque, porque o resultado deixou de valer.
- **Dependência externa:** n/a, não há serviço externo.
- **Transições de estado:** rascunho e publicado ficam como hoje. O estado de teste (ativo ou inativo) é só da tela.
- **Observabilidade:** n/a, nenhuma rota nova, a simulação não gera evento de Histórico (como hoje).
- **Pergunta em aberto (com padrão assumido):** o teste passa a valer também para a versão publicada quando não há alteração na tela. Padrão: sem alteração e sem rascunho, testa a vigente. Com alteração, testa a edição.

## Celular

- **celular 360×780:** a lista ocupa a largura e não há rolagem horizontal. As linhas-resumo quebram o texto. O painel do caminho abre em tela inteira, com "Concluir" fixo embaixo. "Salvar" e "Publicar" ficam numa barra fixa no rodapé. "Testar" e "⋯" ficam na barra do topo.
- **celular deitado 844×390:** o painel em tela inteira rola por dentro. O rodapé com "Concluir" continua visível. Nenhum conteúdo fica atrás das barras.
- **teclado aberto:** o campo com foco (busca de curso ou prazo personalizado) continua visível acima do teclado. A barra do rodapé não cobre o campo.
- **toque:** linhas com altura mínima de 64 px. Botões, ícones e opções da lista com no mínimo 44×44 px. Nenhuma ação depende de passar o mouse por cima ou de arrastar.
