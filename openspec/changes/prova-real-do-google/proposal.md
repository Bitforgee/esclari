# Proposal

## Why

As duas changes do provedor de IA foram arquivadas com duas ressalvas na verificação:

1. A tarefa 1.1 de `provedor-de-ia-por-instituicao` (prova de que o endpoint compatível do Google aceita o corpo que o Esclari manda) recebeu PASS sem ser reexecutada. O verificador não tinha chave. A prova é uma foto de `curl` feita à mão em 29/11/2026, antes do AD-090 fixar os modelos, e ninguém consegue repeti-la. Se o Google mudar o endpoint ou o adaptador mudar o corpo, a suíte não percebe, porque todo teste usa o `LlmFalso` e nenhum teste pode chamar a API real (AGENTS.md).
2. O WARNING 1 de `ia-sem-escolha-de-modelo`: a prova escrita na tarefa 1.2 (`--filter "MigracaoTiposTests|MapeamentoTests"`) passa sem rodar a migration que remove as colunas. O teste que prova isso é `MigracaoModelosIaTests`, que fica fora desse filtro. O verificador rodou esse teste por conta própria, mas o registro da tarefa continua apontando um comando que não prova nada.

3. Achado da prova real de 29/11/2026, com o comando desta change: o endpoint compatível do Google descarta as três mensagens `system` que o produto envia (`prompt_tokens` 15; com uma só mensagem `system`, 555). Com o Google ativo, o assistente respondia sem as Regras e sem as Fontes. A evidência está em `design.md`, seção `Achado da prova real`.

## What Changes

- Novo comando de terminal `dotnet run --project Esclari.Api -- ia provar-google`. Ele lê uma chave de teste da variável de ambiente `GEMINI_CHAVE` e chama o Google de verdade com o **mesmo código** do produto: a URL, os modelos e o corpo de chat (`max_tokens`, `reasoning_effort` `minimal`, `response_format` `json_object`, partes `text` e `image_url`) saem das mesmas funções que o assistente usa, e os embeddings saem de `Embeddings.Gerar`. Imprime uma linha `ok`/`falha` por item e sai 0 só se todos passarem. Nunca imprime a chave.
- Para o comando e o produto não divergirem, o corpo do chat por provedor e a `ConfigDeIa` do Google passam a ser montados num lugar só, usado pelo assistente (e, por meio de `ProvedorDeIa.De`, pela ativação da chave) e pelo comando. Esse refactor não muda nenhum byte, exceto a correção do achado 3, que é a única mudança do que o produto envia.
- O comando nunca roda no CI nem nos testes. Os testes dele usam o `LlmFalso`.
- A ressalva 1 fecha com a saída real do comando registrada no `design.md` desta change (sem a chave) e com uma nota de "Rodada 2" no `verification.md` arquivado de `provedor-de-ia-por-instituicao`.
- A ressalva 2 fecha com uma nota de "Rodada 2" no `verification.md` arquivado de `ia-sem-escolha-de-modelo`, que registra a prova correta (`--filter MigracaoModelosIaTests`) e a saída dela. O `tasks.md` arquivado não muda, porque tarefa aprovada não muda.
- Correção do achado 3: com o Google, `MontarPrompt` junta Regras, Fontes e Categorias numa única mensagem `system`; a OpenAI segue com três (cache). O item `chat` do comando confere também que o prompt chegou ao modelo (`prompt_tokens` acima de 300).
- Novo `AD-091`: a prova real de um provedor de IA é um comando manual que reaproveita o adaptador, nunca um teste.

## Capabilities

### New Capabilities
<!-- nenhuma -->

### Modified Capabilities
- `provedor-de-ia`: novo requisito `Prova real do Google` (comando manual, saída e código de saída).

## Impact

- API: `Program.cs` (despacho de `ia provar-google` e logs desligados nesse comando); novo `Assistente/Busca/ComandoProvarGoogle.cs` (a subpasta `Busca` tem 5 arquivos e vai para 6, abaixo do limite de 12 do AD-056); `Assistente/Busca/ProvedorDeIa.cs` (passa a expor a `ConfigDeIa` do Google a partir de uma chave); `Assistente/Respostas/MontarPrompt.cs` (passa a expor o corpo por provedor a partir das mensagens, e o ramo do Google entrega uma única mensagem `system`). `AlterarIa.cs` não muda, porque já passa por `ProvedorDeIa.De`.
- Testes: novo `ComandoProvarGoogleTests` (com `LlmFalso`); `ProgramDespachoTests` (uso do `ia`); os testes atuais de chat e embeddings do Google seguem como prova de que nada mudou no corpo.
- Docs: `AGENTS.md` (linha na tabela de comandos), `openspec/decisoes.md` (AD-091), notas nos dois `verification.md` arquivados.
- Dependência externa: só na execução manual, com uma chave do dono. Sem pacote novo.
- Sem migration, sem tela, sem rota HTTP nova.

## Dimensões

- Validação e limites: `GEMINI_CHAVE` ausente ou só com espaços faz o comando sair 1 com uma mensagem, sem chamada HTTP. Argumento extra depois de `provar-google` mostra o uso e sai 1. Requisito `Prova real do Google`.
- Falha parcial: cada item roda mesmo que o anterior falhe, para a saída mostrar tudo de uma vez; um item com falha basta para sair 1. Requisito `Prova real do Google`.
- Duplicatas: n/a, o comando não grava nada.
- Autorização: n/a, é um comando local de quem tem o repositório e a chave. Não abre rota nem lê dado de instituição.
- Concorrência: n/a, não tem estado.
- Ciclo de vida dos dados: n/a, não grava em banco nem em arquivo. A chave fica só na memória do processo.
- Dependência externa: o Google pode responder 503 ou estourar o tempo (visto na prova original). O item sai como `falha` com o código ou o motivo e o comando não tenta de novo, como o adaptador (requisito `Falha do provedor`). Rodar outra vez é decisão de quem opera.
- Transições de estado: n/a.
- Observabilidade: a saída mostra o item, o modelo e o resultado (código HTTP ou motivo). A chave nunca aparece na saída, no erro nem no log; um teste confere isso com uma chave falsa.

## Perguntas em aberto (padrão assumido)

- Repetir as provas negativas da tarefa 1.1 original (`reasoning_effort` `none` dá 400 no `gemini-3.5-flash-lite`; parte `file` dá 400)? Padrão assumido: não. Elas justificaram decisões já tomadas e usam um modelo que o produto não usa mais (AD-090). O comando prova o que o produto manda hoje e, como contraprova, que uma chave inválida é recusada com 400, 401 ou 403. Esse é o comportamento de que depende o 422 do `PUT /api/admin/ia`.
- Conferir que o Google devolve 3072 posições antes do corte? Padrão assumido: não. O produto só precisa de pelo menos 1536 posições (`Embeddings.TamanhoAceito`), e o comando mostra 1536 posições com norma 1 depois do corte.
