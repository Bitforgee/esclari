# Design

## Context

Hoje o corpo do chat é montado só dentro de `MontarPrompt.Montar(db, conversa, config, fontes, anexos)`, que exige banco e conversa. O ramo Google usa `max_completion_tokens` 2000, `minimal` e `json_object`. Depois, `ChamarProvedor.Conteudo` troca `max_completion_tokens` por `max_tokens` quando `config.EhGoogle`. A `ConfigDeIa` do Google só nasce em `ProvedorDeIa.De(linha)`, a partir de uma `ConfiguracaoIa` com a chave cifrada. `Embeddings.Gerar(config, textos)` já é independente de banco. Os comandos de terminal passam por `Program.Despachar(args, servicos, saida, erro)`. Os testes deles chamam `Despachar` ou o `Executar` estático com `f.Services`, em que o cliente `llm` é o `LlmFalso`. O motivo da change está em `proposal.md`, na seção Why.

## Goals / Non-Goals

**Goals:** uma prova real, repetível por qualquer pessoa com chave, que exercita o código do adaptador e não uma cópia dele. As duas ressalvas ficam fechadas com saída registrada.

**Non-Goals:** testar a OpenAI de verdade, rodar a prova no CI ou de forma agendada, retentativa, mudar o que o produto envia além da mensagem `system` única do Google (seção `Achado da prova real`), repetir as provas negativas antigas (`none` e `file`, ver as perguntas em aberto da proposta).

## Flow

1. `dotnet run --project Esclari.Api -- ia provar-google` → `Program.Despachar` casa `["ia", "provar-google"]` e lê `GEMINI_CHAVE` do ambiente nesse ponto.
2. `ComandoProvarGoogle.Executar(servicos, chave, saida, erro)`: com a chave vazia, escreve o erro e sai 1 antes de pedir serviços HTTP.
3. `config = provedor.Google(chave)` dá a mesma URL e os mesmos modelos do produto.
4. Os itens rodam em sequência e cada um captura a própria falha:
   - `chat`: `MontarPrompt.Corpo(config, [.. Sistemas([], []), usuário "Qual o horário da biblioteca?"])` → `ChamarProvedor.Chamar`. Passa com erro nulo (HTTP 2xx e um `tipo` conhecido) e com `prompt_tokens` (`ComCache + SemCache` do `Uso`) acima de 300. Abaixo disso, o modelo não recebeu as Regras: `falha chat <modelo>: prompt não chegou ao modelo (prompt_tokens N)`.
   - `chat-imagem`: o mesmo, com o usuário em partes `text` + `image_url` (PNG 1×1 em `data:image/png;base64`, a mesma parte que `MontarPrompt` usa para imagem).
   - `embeddings`: `Embeddings.Gerar(config, ["teste de busca"])` → passa com 1 vetor de 1536 posições e norma entre 0,999 e 1,001.
   - `chave-invalida`: `Embeddings.Gerar(provedor.Google("chave-invalida-esclari"), ["teste"])` → passa se lançar `HttpRequestException` com status 400, 401 ou 403. É o contrato de que depende o 422 do `PUT /api/admin/ia`.
5. Imprime uma linha por item. Sai 0 se todos passaram e 1 se algum falhou.

## Surface

- **Comando:** `ia provar-google`, sem argumentos. Entrada: variável `GEMINI_CHAVE`. Saída (stdout): 4 linhas no formato literal do Landing. Erro (stderr): mensagem de uso ou de chave ausente. Código de saída: 0 ou 1.
- **Uso:** `["ia"]`, `["ia", <outro>]` ou `["ia", "provar-google", <extra>]` → stderr `uso: ia provar-google (lê a chave de GEMINI_CHAVE)`, código 1, sem pedir serviços.
- Sem rota HTTP, sem tela, sem schema.

## Impact

- `Program.cs`: um braço novo em `Despachar`; `Montar` passa a limpar os providers de log também quando `args` começa com `ia`, como já faz com `instituicao` e `plataforma`. Assim, o `LogWarning` de rede de `ChamarProvedor` não polui a saída.
- `ProvedorDeIa`: `public ConfigDeIa Google(string? chave)` com `UrlGoogle`, `PadraoChatGoogle` e `PadraoEmbeddingsGoogle`. `De(linha)` passa a chamar `Google(decifrada)`.
- `MontarPrompt`: `public static CorpoDoProvedor Corpo(ConfigDeIa config, IReadOnlyList<MensagemDoProvedor> mensagens)` com os dois ramos de hoje (Google 2000/`minimal`; OpenAI 800/`none`), mais `public static IReadOnlyList<MensagemDoProvedor> Sistemas(config, fontes, categorias)`: três mensagens de sistema para a OpenAI e uma única, com as três partes separadas por linha em branco, para o Google. `Montar` e o comando usam as duas.
- Novo `Assistente/Busca/ComandoProvarGoogle.cs` (classe com DI via `ActivatorUtilities`, como `ComandoAvaliarBusca`).
- `AGENTS.md`: linha "Prova real do Google" na tabela de comandos. `openspec/decisoes.md`: AD-091.

## Relations

- Requisitos: `Prova real do Google` (novo); `Chat e busca no provedor ativo`, `Anexos com o Google` e `Testar a chave` (o comando prova contra o Google real o que esses requisitos supõem).
- ADs: AD-089 (adaptador do Google), AD-090 (modelos fixos), AD-056 (subpasta `Busca`), AD-018 (CA1502: `Executar` dividido por item para ficar abaixo de complexidade 10).
- Regra do AGENTS.md "Nunca chame a API real de IA em teste": os testes do comando usam só o `LlmFalso`. Nenhum teste passa por `Despachar` com `provar-google`, porque, se o verificador tiver `GEMINI_CHAVE` definida, esse caminho chamaria o Google de verdade.

## Decisions

1. **Comando no próprio `Esclari.Api`, não script `curl`.** Um script copiaria o corpo e divergiria em silêncio na primeira mudança do adaptador. O comando chama `MontarPrompt.Corpo`, `ChamarProvedor.Chamar` e `Embeddings.Gerar`. Alternativa rejeitada: um teste xUnit com `Skip` quando falta a chave. Isso viola a regra de nunca chamar a IA real em teste e rodaria sem querer em qualquer máquina com a variável definida.
2. **Chave lida em `Despachar`, passada como parâmetro.** Os testes chamam `ComandoProvarGoogle.Executar` com uma chave falsa, sem mexer no ambiente do processo (o xUnit roda classes em paralelo). Não usa `IConfiguration`, para não abrir outra porta de configuração de IA além de `ProvedorDeIa` (AD-089).
3. **Prefixo `ia`, não `plataforma`.** `plataforma` hoje é a gestão de operadores (`PlataformaComando` só conhece `operador`), e a prova não é da instituição. Um prefixo próprio deixa espaço para `ia provar-openai`, se um dia fizer falta.
4. **Itens independentes, sem retentativa.** Uma falha não esconde as outras. Um 503 isolado aparece como `falha` e quem opera roda de novo. É o mesmo comportamento do adaptador (`Falha do provedor`).
5. **A prova usa as Regras reais do prompt, com fontes vazias.** Isso confere que o `json_object` com o nosso prompt devolve um `tipo` que o produto aceita. Sem fontes, o esperado é `sem_base`, mas qualquer `tipo` conhecido passa: o que a prova cobre é o contrato, não a qualidade da resposta.

## Achado da prova real (2026-11-29)

A primeira execução de `ia provar-google` contra o Google real deu `falha chat ...: provedor_tipo_desconhecido` e `falha chat-imagem ...: provedor_json_invalido` (embeddings e chave inválida `ok`). Um script descartável (fora do repositório) mandou o mesmo corpo e variantes, com a mesma chave de teste:

| Variante | `prompt_tokens` | Resposta |
|---|---|---|
| 3 mensagens `system` (o produto hoje) | 15 | JSON fora do formato (`{"mensagem": ...}`) |
| 3 mensagens `developer` | 15 | JSON fora do formato |
| 1 `system`, sem `response_format` | 555 | JSON do produto, `tipo` `sem_base` |
| tudo dentro do `user`, com `json_object` | 559 | JSON do produto, `tipo` `sem_base` |
| 1 `system`, com `json_object` | n/a | 503 do Google (a confirmar na 3.1) |

Conclusão: o endpoint compatível ignora as mensagens `system` quando são várias seguidas. Os 15 tokens são só a pergunta do aluno. A prova antiga de `curl` só conferia HTTP 200 e não viu isso. A correção é uma única mensagem `system` para o Google; a OpenAI não muda. O item `chat` passa a conferir `prompt_tokens` para a prova pegar essa falha. O item `chat-imagem` não ganha essa conferência, porque a imagem sozinha soma ~1100 tokens; ele continua pegando o JSON inválido.

## Landing

Formato literal da saída (contrato com quem opera e com o verificador):

```
ok chat gemini-3.1-flash-lite: tipo sem_base
ok chat-imagem gemini-3.1-flash-lite: tipo sem_base
ok embeddings gemini-embedding-001: 1536 posições, norma 1.000
ok chave-invalida: recusada com 400
```

Com falha, a linha começa com `falha` e no lugar do resultado vem o motivo: `falha chat gemini-3.1-flash-lite: provedor_http_400`, `falha embeddings gemini-embedding-001: resposta de embeddings fora do formato`, `falha chave-invalida: aceita (esperado 400, 401 ou 403)`. O motivo do chat é o código de erro que `ChamarProvedor` já devolve. Alternativa rejeitada: saída em JSON. Quem lê é uma pessoa ou o `verification.md`, e o código de saída já serve para script.

**AD-091** (em inglês, como os demais): "`prova-real-do-google`: a real call to an AI provider is proven only by the manual command `ia provar-google` (key from `GEMINI_CHAVE`, never printed), which reuses the product's adapter (`ProvedorDeIa.Google`, `MontarPrompt.Corpo`, `ChamarProvedor`, `Embeddings`); never by an automated test and never in CI."

## Fechamento das ressalvas

- **Ressalva 1:** a tarefa de execução real cola neste `design.md`, na seção "Prova real (data)", a saída do comando sem a chave, com o código de saída. O `verification.md` arquivado de `provedor-de-ia-por-instituicao` ganha `## Rodada 3: prova real do Google` com o comando, a saída e um link para esta change. Esse arquivo já tem uma Rodada 2.
- **Ressalva 2:** o `verification.md` arquivado de `ia-sem-escolha-de-modelo` ganha `## Rodada 2: prova da tarefa 1.2` com `dotnet test Esclari.Api.Tests --no-build -v q --nologo --filter MigracaoModelosIaTests` e a saída dele, com a nota de que essa é a prova correta da tarefa 1.2 e de que o texto aprovado da tarefa não foi editado. Notas de rodada em `verification.md` arquivado já têm precedente (Rodada 2 de `provedor-de-ia-por-instituicao`).

## Risks / Trade-offs

- [A chave de teste vaza] → ela só vem do ambiente e nunca entra em arquivo, commit, saída ou log. Um teste confere que a chave falsa não aparece em stdout, stderr nem nos logs capturados. A chave colada no chat desta sessão deve ser trocada pelo dono depois da prova.
- [O Google oscila (503, tempo esgotado)] → o item sai como `falha` com o motivo. Rodar de novo é manual, e a tarefa aceita a segunda execução se a primeira falhou só por 503 ou tempo esgotado, registrando as duas saídas.
- [O refactor de `MontarPrompt` e `ProvedorDeIa` muda o corpo sem querer] → os testes atuais que conferem o corpo enviado (`Pergunta_com_google_usa_url_chave_e_corpo_do_google`, `Openai_continua_com_none_e_max_completion_tokens` e os de anexos) rodam sem alteração antes e depois. Eles não conferem a estrutura de mensagens `system`; `LlmRequisicaoTests` confere as três da OpenAI e segue valendo.
- [`prompt_tokens` varia com o provedor] → o limite de 300 é bem abaixo das Regras (~555) e acima da pergunta sozinha (15). Se o Google não informar `usage`, o item `chat` sai como `falha` com `prompt_tokens 0`, e quem opera decide.
- [O comando sobe a aplicação inteira e aplica as migrations] → igual aos outros comandos. Pede `docker compose up -d postgres`, o que fica escrito no AGENTS.md.

## Migration Plan

Nada a migrar. Para reverter, basta remover o braço `ia` de `Despachar` e o arquivo do comando. Os métodos expostos não fazem mal se ficarem.

## Prova real (2026-11-29)

Depois da correção da mensagem `system` única (tarefa 1.3) e da conferência de `prompt_tokens` (2.7). A primeira execução, antes da correção, está na seção `Achado da prova real`.

Comando: `dotnet run --project Esclari.Api -- ia provar-google` (com `GEMINI_CHAVE` definida no ambiente; a chave não é registrada)

```
ok chat gemini-3.1-flash-lite: tipo sem_base
ok chat-imagem gemini-3.1-flash-lite: tipo fora_do_escopo
ok embeddings gemini-embedding-001: 1536 posições, norma 1.000
ok chave-invalida: recusada com 400
exit=0
```

O `chat-imagem` devolveu `fora_do_escopo`, um `tipo` conhecido: o item prova o contrato, não a qualidade da resposta (decisão 5). O formato com uma `system` e `json_object`, que o produto envia agora, não deu 503 desta vez.
