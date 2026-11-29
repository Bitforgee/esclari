# Verification: prova-real-do-google

Base `bbca843`, revisão `bbca843..HEAD` (2 commits, árvore limpa antes e depois). Verificador sem `GEMINI_CHAVE`: nenhuma chamada ao Google foi feita.

## Tarefas

| Tarefa | Resultado | Prova rodada / saída |
|---|---|---|
| 1.1 | PASS | `--filter "ConfigDoGoogleTests\|ProvedorDeIaTests"`: `Aprovado! Com falha: 0, Aprovado: 13`. `ProvedorDeIaTests.cs` com `git diff --numstat` vazio. |
| 1.2 | PASS | `--filter ProvedorDeIaTests` incluído no filtro de 1.3 (28 aprovados). `Corpo_com_google_usa_2000_minimal_e_json_object` e `Corpo_com_openai_usa_800_e_none` aprovados. Numstat do arquivo vazio. |
| 1.3 | PASS (ver W1) | `--filter "CorpoDoProvedorTests\|ProvedorDeIaTests\|LlmRequisicaoTests"`: `Aprovado: 28, Com falha: 0`. Numstat de `ProvedorDeIaTests.cs` e `LlmRequisicaoTests.cs` vazio. |
| 2.1 | PASS | `--filter ComandoProvarGoogleTests`: `Aprovado: 10, Com falha: 0` (inclui `Tudo_aceito_sai_0_com_4_linhas_ok`). |
| 2.2 | PASS | `Chat_vai_ao_google_com_o_corpo_do_produto` aprovado (mesmo filtro). |
| 2.3 | PASS | `Chat_recusado_marca_falha_e_segue`, `Embeddings_curtos_marcam_falha`, `Chave_invalida_aceita_marca_falha` aprovados. |
| 2.4 | PASS | `Sem_chave_sai_1_sem_chamar_o_google` (3 casos) aprovado. |
| 2.5 | PASS | `Chave_nunca_aparece_na_saida_nem_no_log` aprovado. |
| 2.6 | PASS | `--filter ProgramDespachoTests`: `Aprovado: 15, Com falha: 0`. `grep -rn '"provar-google"' Esclari.Api.Tests` só acha `ProgramDespachoTests.cs:82` (caso com `"extra"`). |
| 2.7 | PASS | `Chat_sem_o_prompt_marca_falha` aprovado. |
| 3.1 | NÃO REEXECUTADA | Sem `GEMINI_CHAVE`. Conferido só o registro: `design.md` `## Prova real (2026-11-29)` traz as 4 linhas `ok` e `exit=0`; seção `Achado da prova real` guarda a falha anterior. `git grep -n "AQ\.\|AIza" -- openspec Esclari.Api Esclari.Api.Tests AGENTS.md` achou: (1) `Esclari.Api.Tests/IaAdminTests.cs:16`, chave fictícia `AIza-chave-secreta-da-univag-0001` (falso positivo conhecido); (2) dois PNGs binários de `archive/2026-11-17-interface-marca-esclari/capturas` (bytes aleatórios); (3) `prova-real-do-google/tasks.md:23`, o próprio texto do comando de grep. Nenhuma chave real. |
| 3.2 | PASS (texto) | Diff de `archive/2026-11-29-provedor-de-ia-por-instituicao/verification.md`: seção `## Rodada 3: prova real do Google` com comando, 4 `ok`, "Código de saída: 0" e "Tarefa 1.1: PASS (reexecutada contra o Google real)". Veracidade da saída não verificável sem chave. |
| 3.3 | PASS | `--filter MigracaoModelosIaTests`: `Aprovado: 1, Com falha: 0`. Nota "WARNING 1 fechado..." presente. `git diff bbca843..HEAD -- .../ia-sem-escolha-de-modelo/tasks.md` vazio. |
| 4.1 | PASS | AD-091 em `openspec/decisoes.md`; linha "Prova real do Google" em `AGENTS.md`; frase "single `system` message" no AD-089. `--filter "NomeDoProdutoTests\|ArquiteturaTests"`: `Aprovado: 88, Com falha: 0`. `openspec validate` não rodado (CLI não confirmado neste ambiente). |
| 4.2 | PASS | `dotnet build Esclari.slnx -v q -nologo --no-incremental`: `20 Aviso(s)  0 Erro(s)`, nenhum em arquivo novo (todos preexistentes: CS8604, CS8631, EF1002, xUnit2013/2031). `dotnet test Esclari.Api.Tests --no-build -v q --nologo`: `Aprovado! Com falha: 0, Aprovado: 1553, Total: 1553`. `git diff --numstat bbca843..HEAD -- web` vazio. |

## Falhas injetadas (todas desfeitas com `git checkout --`; `git status` limpo no fim)

| Área | Falha | Teste que pegou |
|---|---|---|
| (a) corpo | `MontarPrompt.Corpo` Google `minimal` vira `none` | FALHOU: `Corpo_com_google_usa_2000_minimal_e_json_object`, `Pergunta_com_google_usa_url_chave_e_corpo_do_google` |
| (a) | `Sistemas` nunca junta (Google com 3 mensagens) | FALHOU: `Google_junta_o_prompt_numa_unica_mensagem_system` |
| (a) | `Sistemas` sempre junta (OpenAI com 1) | FALHOU: `Openai_mantem_tres_mensagens_system`, `LlmRequisicaoTests.Corpo_so_traz_o_permitido`, `Parametros_e_ordem_do_prompt` |
| (a) | `Montar` chama `Sistemas` com config tratada como OpenAI (Google volta a 3 mensagens em produção) | NENHUM teste falhou (46 aprovados). Ver W1. |
| (b) | `PromptMinimo` 300 vira 10 | FALHOU: `Chat_sem_o_prompt_marca_falha` |
| (b) | `Executar` sempre sai 0 | FALHOU: 4 testes (`Embeddings_curtos_marcam_falha`, `Chave_invalida_aceita_marca_falha`, `Chat_recusado_marca_falha_e_segue`, `Chat_sem_o_prompt_marca_falha`) |
| (c) | remover o braço `["ia", ..]` de `Despachar` | FALHOU: 3 casos de `Ia_desconhecido_sai_1_com_o_uso_da_ia` |
| (c) | `["ia","provar-google"]` passa a aceitar argumento extra | FALHOU: caso `["ia","provar-google","extra"]` |

## Spec delta (`specs/provedor-de-ia/spec.md`)

- Prova real do Google: os 7 cenários (todos aceitos, prompt não chegou, chat recusado, embeddings curtos, chave inválida aceita, sem chave, chave fora da saída) têm implementação em `ComandoProvarGoogle.cs` e teste que falha com a regra errada (confirmado por injeção).
- Instruções do sistema no Google, cenário OpenAI: coberto. Cenário Chat com o Google: coberto só na função `Sistemas`/`Corpo`, não no caminho de produção `Montar` (W1).

## Dimensões e casos de borda

Cada linha de `## Dimensões` aponta um requisito ou traz "n/a" com motivo. Bordas listadas (chave nula/vazia/espaços, argumento extra, falha parcial, 503/timeout como `falha`) têm teste. Nenhum teste chama o Google real; nenhum teste usa `Despachar` com `provar-google` sozinho.

## Achados

### CRITICAL
Nenhum.

### WARNING
- W1. O caminho de produção do requisito "Instruções do sistema no Google" não tem teste. `Esclari.Api/Assistente/Respostas/MontarPrompt.cs:43` (`Montar` chamando `Sistemas`) pode voltar a mandar 3 mensagens `system` ao Google sem que nada falhe (injeção `Sistemas(config with { Provedor = "openai" }, ...)` passou em 46 testes de `ProvedorDeIaTests|AssistenteTests|LlmRequisicaoTests|CorpoDoProvedorTests`). `Pergunta_com_google_usa_url_chave_e_corpo_do_google` não confere as mensagens `system`. É exatamente a regressão do achado 3 (prompt descartado pelo Google). A tarefa 1.3 diz "`Montar` usa o mesmo caminho" sem prova. Falta um teste de integração que confira `["system","user"]` no corpo HTTP de uma pergunta com o Google ativo.
- W2. Tarefa 3.1 NÃO REEXECUTADA (sem chave). Pelo próprio `tasks.md` (Workflow follow-up), a change não fecha até alguém com `GEMINI_CHAVE` rodar o comando. As saídas registradas em `design.md` e na Rodada 3 são de autoria do construtor e não foram confirmadas aqui.

### SUGGESTION
- S1. `Program.cs:62` (leitura de `GEMINI_CHAVE` em `Despachar`) não tem teste por decisão do design (evitar chamada real); ler a variável errada não seria pego. Risco aceito pelo design.
- S2. `openspec validate prova-real-do-google` (4.1) não foi rodado por este verificador.

Sem regressão nos bytes da OpenAI (`LlmRequisicaoTests` e `ProvedorDeIaTests` inalterados e passando), sem comentários no código novo, nomes em português, `Busca` com 6 arquivos (limite 12), CA1502 sem aviso novo, sem segredo vazando.

## Veredito

PASS COM RESSALVAS: 14 de 15 tarefas PASS, 3.1 NÃO REEXECUTADA. Não fechar até (1) alguém com chave rodar 3.1 e (2) tratar W1 (ou aceitar o risco).

## Rodada 2

Verificador independente, sem apoiar-se na rodada 1. Revisão `bbca843..HEAD`, árvore limpa antes e depois (`git status --short` vazio).

Build: `dotnet build Esclari.slnx -v q -nologo --no-incremental` -> `20 Aviso(s)`, `0 Erro(s)` (mesmos 20 avisos antigos, nenhum novo, nenhum CA1502).
Suíte completa: `dotnet test Esclari.Api.Tests --no-build -v q --nologo` -> `Aprovado! Com falha: 0, Aprovado: 1555, Total: 1555`.

### Tarefas

| Tarefa | Prova rodada | Resultado |
|---|---|---|
| 1.1 | `--filter "ConfigDoGoogleTests|ProvedorDeIaTests"` | PASS (13 aprovados, 0 falhas) |
| 1.2 | `--filter ProvedorDeIaTests` (12 aprovados); `git diff --numstat bbca843..HEAD -- Esclari.Api.Tests/ProvedorDeIaTests.cs` vazio; `CorpoDoProvedorTests` cobre 2000/minimal/json_object e 800/none | PASS |
| 1.3 | `--filter "CorpoDoProvedorTests|ProvedorDeIaTests|LlmRequisicaoTests"` (28 aprovados); numstat de `ProvedorDeIaTests.cs` e `LlmRequisicaoTests.cs` vazio | PASS |
| 2.1 | `--filter ComandoProvarGoogleTests` (10 aprovados, inclui `Tudo_aceito_sai_0_com_4_linhas_ok`) | PASS |
| 2.2 | `Chat_vai_ao_google_com_o_corpo_do_produto` (mesmo filtro) | PASS |
| 2.3 | `Chat_recusado_marca_falha_e_segue`, `Embeddings_curtos_marcam_falha`, `Chave_invalida_aceita_marca_falha` | PASS |
| 2.4 | `Sem_chave_sai_1_sem_chamar_o_google` (3 casos) | PASS |
| 2.5 | `Chave_nunca_aparece_na_saida_nem_no_log` | PASS |
| 2.6 | `--filter ProgramDespachoTests` (15 aprovados); `grep -rn '"provar-google"' Esclari.Api.Tests` só acha `ProgramDespachoTests.cs:82` (caso com `"extra"`) | PASS |
| 2.7 | `Chat_sem_o_prompt_marca_falha` | PASS |
| 3.1 | NÃO REEXECUTADA (sem `GEMINI_CHAVE`; não procurei chave). Conferido só o registro: `design.md` tem `## Prova real (2026-11-29)` (4 linhas `ok`, `exit=0`) e `## Achado da prova real` (tabela com `prompt_tokens` 15 vs 555). | NÃO REEXECUTADA |
| 3.2 | O arquivo arquivado de `provedor-de-ia-por-instituicao` termina com `## Rodada 3: prova real do Google`, 4 linhas `ok`, `Código de saída: 0` e "Tarefa 1.1: PASS (reexecutada contra o Google real)". Conteúdo é registro do construtor, não confirmado aqui. | PASS (forma) |
| 3.3 | `--filter MigracaoModelosIaTests` -> `Aprovado: 1`, exit 0; `git diff --numstat bbca843..HEAD` do `tasks.md` arquivado de `ia-sem-escolha-de-modelo` vazio; nota "WARNING 1 fechado" presente | PASS |
| 4.1 | `grep -n AD-091 openspec/decisoes.md` (linha 100) e `grep -n "ia provar-google" AGENTS.md` (linha 25) acham uma linha cada; AD-089 ganhou a frase do `system` único; `--filter "NomeDoProdutoTests|ArquiteturaTests"` 88 aprovados; `openspec validate prova-real-do-google` -> `Change 'prova-real-do-google' is valid`, exit 0 | PASS |
| 4.2 | build 0 erros / 20 avisos (igual ao base); suíte 1555 aprovados, 0 falhas; `git diff --stat bbca843..HEAD -- web` vazio | PASS |

`git grep -n "AQ\.\|AIza"`: (1) `Esclari.Api.Tests/IaAdminTests.cs:16`, `AIza-chave-secreta-da-univag-0001`, chave fictícia de teste; (2) dois PNGs binários de `archive/2026-11-17-interface-marca-esclari/capturas` casam por acaso; (3) `tasks.md:23` e `verification.md:19` citam o próprio padrão do grep. Nenhuma chave real.

### Falhas injetadas (cada uma desfeita com `git checkout --`, rebuild; `git status` limpo no fim)

| Área | Injeção | Resultado |
|---|---|---|
| (a) | `Montar` chama `Sistemas` com `Provedor = "openai"` (caminho de produção) | FALHOU em `MensagemSystemDoGoogleTests.Pergunta_com_google_envia_uma_unica_mensagem_system` (W1 da rodada 1 fechado) |
| (a) | `Corpo` Google `minimal` para `none` | FALHOU: `CorpoDoProvedorTests`, `ComandoProvarGoogleTests.Chat_vai_ao_google...`, `ProvedorDeIaTests.Pergunta_com_google...` |
| (a) | `Corpo` Google 2000 para 800 | FALHOU: `CorpoDoProvedorTests`, `Chat_vai_ao_google...` |
| (a) | `Sistemas` sempre com uma única `system` (inclui OpenAI) | FALHOU: `Openai_mantem_tres_mensagens_system`, `Pergunta_com_openai_envia_tres...`, 2 de `LlmRequisicaoTests` |
| (a) | `ProvedorDeIa.Google` com modelo de chat da OpenAI | FALHOU: `ConfigDoGoogleTests`, `ProvedorDeIaTests`, 4 do comando |
| (a) | `UrlGoogle` v1beta para v1 | FALHOU: `ConfigDoGoogleTests`, `ProvedorDeIaTests` (2), `IaAdminTests` |
| (a) | `De` ignora o Google | FALHOU: `ProvedorDeIaTests`, `LlmRequisicaoTests`, `IaAdminTests` |
| (a) | `De` descarta a chave decifrada | FALHOU: 2 de `ProvedorDeIaTests` |
| (b) | `PromptMinimo` 300 para 0 | FALHOU: `Chat_sem_o_prompt_marca_falha` |
| (b) | conferência de `prompt_tokens` desligada | FALHOU: `Chat_sem_o_prompt_marca_falha` |
| (b) | conferência só com `SemCache` | FALHOU: `Tudo_aceito_sai_0_com_4_linhas_ok` |
| (b) | `chat-imagem` passa a conferir `prompt_tokens` | FALHOU: `Chat_sem_o_prompt_marca_falha` |
| (b) | código de saída sempre 0 | FALHOU: 4 testes de falha por item |
| (b) | `All` para `Any` no código de saída | FALHOU: 4 testes |
| (b) | `IsNullOrWhiteSpace` para `IsNullOrEmpty` | FALHOU: `Sem_chave_sai_1...(chave: "   ")` |
| (b) | item de embeddings duplicado | FALHOU: 4 testes |
| (c) | remover o braço `["ia", ..]` de `Despachar` | FALHOU: 3 casos de `Ia_desconhecido_sai_1_com_o_uso_da_ia` |
| (c) | `["ia","provar-google", ..]` aceita extra | FALHOU: caso `"extra"` |
| (c) | `UsoDaIa` devolve 0 | FALHOU: 3 casos |

Falhas injetadas NÃO pegas por nenhum teste:

| Injeção | Observação |
|---|---|
| `Sistemas` junta com string vazia em vez de linha em branco | nenhum teste confere a linha em branco |
| `ChaveRecusada` passa a aceitar 500 como recusa | nenhum teste devolve 5xx ou 404 na chave inválida |
| `Embeddings`: `Length == Dimensoes` para `Length > 0`, ou remover a faixa da norma | cada checagem mascara a outra (o teste usa 1000 zeros) |
| `chave.Trim()` removido | nenhum teste com espaços ao redor de chave válida |
| `prompt_tokens` `<=` para `<` (fronteira 300) | nenhum teste em exatamente 300 |
| `GEMINI_CHAVE` para `GEMINI_KEY` em `Program.Despachar` | sem teste, por decisão do design (S1 da rodada 1 confirmado) |
| remover `ia` do `ClearProviders` em `Program.Montar` | sem teste (efeito só cosmético) |

A injeção de ordem Fontes/Categorias não compilou (erro de sed meu) e não foi reavaliada. A ordem Fontes antes de Categorias é conferida por `IndexOf`; as Regras primeiro, só por `Contains`.

### Spec delta

- `Prova real do Google`, 7 cenários: implementados em `ComandoProvarGoogle.cs` e cobertos. Parcial: "status diferente de 400, 401 e 403" na chave inválida só tem teste para o 200 (W1).
- `Instruções do sistema no Google`: Google (`MensagemSystemDoGoogleTests` no caminho `Montar`, `CorpoDoProvedorTests`) e OpenAI (`LlmRequisicaoTests`, `Openai_mantem_tres...`) cobertos e provados por injeção.
- Dimensões: cada linha aponta requisito ou traz n/a com motivo. Bordas (chave nula/vazia/espaços, argumento extra, falha parcial, `prompt_tokens` 15, 400 no chat) têm teste; falta 503/tempo esgotado no comando (S3).

### Outras checagens

- Bytes da OpenAI: `ProvedorDeIaTests.cs` e `LlmRequisicaoTests.cs` intocados e passando; a injeção que unificava o `system` quebrou `LlmRequisicaoTests`. Sem regressão.
- Nenhum teste chama a API real (tudo via `LlmFalso`); nenhum teste usa `Despachar` com `provar-google` sozinho.
- Sem segredo: a chave só existe em memória; `Motivo(e)` imprime `e.Message`, sem a chave.
- AGENTS.md: sem comentários no código novo, nomes em português, `Busca` com 6 arquivos (limite 12), `ArquiteturaTests` atualizado, CA1502 sem aviso novo.

### Achados

CRITICAL: nenhum.

WARNING
- W1. `Esclari.Api/Assistente/Busca/ComandoProvarGoogle.cs:68-72` (`ChaveRecusada`): requisito "Chave inválida não recusada" (status diferente de 400, 401, 403 vira `falha`). Nenhum teste devolve 5xx ou 404 nessa chamada; só existe o caso 200. O código está correto hoje, mas um filtro de status frouxo passa na suíte.
- W2. Tarefa 3.1 NÃO REEXECUTADA (sem `GEMINI_CHAVE`). Pelo `tasks.md` (Workflow follow-up) a change não fecha até alguém com chave rodar o comando e confirmar as 4 linhas `ok`. A Rodada 3 arquivada (3.2) é registro do construtor.

SUGGESTION
- S1. `Esclari.Api/Assistente/Respostas/MontarPrompt.cs:57`: o separador de linha em branco (tarefa 1.3) não tem asserção.
- S2. `ComandoProvarGoogle.cs:56`: as checagens de 1536 posições e de norma não têm teste individual (a de norma é redundante, pois `Embeddings.Gerar` já normaliza). `Program.cs:62` (nome `GEMINI_CHAVE`) e `Program.cs:47` (`ClearProviders` para `ia`) sem teste; risco aceito pelo design.
- S3. Dimensão "Dependência externa": nenhum teste do comando cobre `TaskCanceledException` ("tempo esgotado") nem 503.
- S4. Bordas de `chave.Trim()` (`ComandoProvarGoogle.cs:19`) e de `PromptMinimo` (exatamente 300) sem teste.

### Veredito

PASS COM RESSALVAS: 14 de 15 tarefas PASS (3.1 NÃO REEXECUTADA; 3.2 só quanto à forma). A W1 da rodada 1 foi fechada por `MensagemSystemDoGoogleTests`. Antes de arquivar, alguém com `GEMINI_CHAVE` precisa rodar `dotnet run --project Esclari.Api -- ia provar-google` e confirmar as 4 linhas `ok` com exit 0.

## Rodada 3

Verificador independente (rodada 3), sem apoio nas rodadas 1 e 2: as provas foram refeitas do zero. Base `bbca843`, `bbca843..HEAD`, árvore limpa no início e no fim.

Comandos de base: `dotnet build Esclari.slnx -v q -nologo --no-incremental` (0 erros, 20 avisos, os mesmos 20 do base); `dotnet test Esclari.Api.Tests --no-build -v q --nologo --filter ...`. Suíte completa: `Aprovado!  – Com falha: 0, Aprovado: 1558, Ignorado: 0, Total: 1558, Duração: 3 m 59 s`, exit 0.

### PASS/FAIL por tarefa

| Tarefa | Resultado | Prova rodada e saída |
|---|---|---|
| 1.1 | PASS | `--filter "ConfigDoGoogleTests\|ProvedorDeIaTests"`: Aprovado 13, Falha 0 |
| 1.2 | PASS | `--filter ProvedorDeIaTests`: Aprovado 12, Falha 0; `git diff --numstat bbca843..HEAD -- Esclari.Api.Tests/ProvedorDeIaTests.cs` vazio |
| 1.3 | PASS | `--filter "CorpoDoProvedorTests\|ProvedorDeIaTests\|LlmRequisicaoTests"`: Aprovado 28, Falha 0; numstat de `ProvedorDeIaTests.cs` e `LlmRequisicaoTests.cs` vazio |
| 2.1 | PASS | `--filter ComandoProvarGoogleTests`: Aprovado 13, Falha 0 (inclui `Tudo_aceito_sai_0_com_4_linhas_ok`) |
| 2.2 | PASS | `Chat_vai_ao_google_com_o_corpo_do_produto` no filtro acima |
| 2.3 | PASS | `Chat_recusado_marca_falha_e_segue`, `Embeddings_curtos_marcam_falha`, `Chave_invalida_aceita_marca_falha` no filtro acima |
| 2.4 | PASS | `Sem_chave_sai_1_sem_chamar_o_google` (3 casos) no filtro acima |
| 2.5 | PASS | `Chave_nunca_aparece_na_saida_nem_no_log` no filtro acima |
| 2.6 | PASS | `--filter ProgramDespachoTests`: Aprovado 15, Falha 0; `grep -rn '"provar-google"' Esclari.Api.Tests` só acha `ProgramDespachoTests.cs:82` (caso `"extra"`) |
| 2.7 | PASS | `Chat_sem_o_prompt_marca_falha` no filtro de 2.1 |
| 3.1 | NÃO REEXECUTADA | Sem `GEMINI_CHAVE`; o comando não foi rodado contra o Google. Conferido só o registro: `design.md` `## Prova real (2026-11-29)` traz as 4 linhas `ok` e `exit=0`, e `## Achado da prova real` traz a tabela da falha original. Grep de chaves: ver "Segredos" abaixo |
| 3.2 | PASS (só o registro) | O `verification.md` arquivado de `provedor-de-ia-por-instituicao` termina com `## Rodada 3: prova real do Google`, o comando, as 4 linhas `ok`, `Código de saída: 0` e a frase "Tarefa 1.1: PASS (reexecutada contra o Google real)". As 4 linhas são idênticas às do `design.md`. Não é verificável sem chave |
| 3.3 | PASS | `--filter MigracaoModelosIaTests`: Aprovado 1, Falha 0, exit 0; `## Rodada 2: prova da tarefa 1.2` presente com a nota "WARNING 1 fechado"; `git diff bbca843..HEAD --stat` do `tasks.md` arquivado de `ia-sem-escolha-de-modelo` vazio |
| 4.1 | PASS | `grep -n "AD-091" openspec/decisoes.md` (linha 100) e `grep -n "ia provar-google" AGENTS.md` (linha 25) acham uma linha cada; AD-089 tem a frase da mensagem `system` única; `--filter "NomeDoProdutoTests\|ArquiteturaTests"`: Aprovado 88, Falha 0; `openspec validate prova-real-do-google`: valid, exit 0 |
| 4.2 | PASS | build 0 erros e 20 avisos (igual ao base); suíte completa 1558/1558; `git diff --stat bbca843..HEAD -- web` vazio |

Também rodado: `--filter MensagemSystemDoGoogleTests`: Aprovado 2, Falha 0.

### Falhas injetadas (cada uma com rebuild, teste e `git checkout -- Esclari.Api Esclari.Api.Tests`)

| Área | Injeção | Resultado |
|---|---|---|
| (a) corpo | `MontarPrompt.Corpo` Google `minimal` para `none` | FALHOU: `Corpo_com_google_usa_2000_minimal_e_json_object`, `Pergunta_com_google_usa_url_chave_e_corpo_do_google` |
| (a) | `Sistemas`: Google passa a mandar 3 `system` | FALHOU: `Google_junta_o_prompt_numa_unica_mensagem_system`, `MensagemSystemDoGoogleTests.Pergunta_com_google_envia_uma_unica_mensagem_system` (caminho `Montar`) |
| (a) | `Sistemas`: OpenAI passa a mandar 1 `system` | FALHOU: 4 testes (`Openai_mantem_tres...`, `Pergunta_com_openai_envia_tres...`, 2 de `LlmRequisicaoTests`) |
| (a) | OpenAI `max` 800 para 900 | FALHOU: `Corpo_com_openai_usa_800_e_none`, `Instituicoes_nao_se_misturam`, `Parametros_e_ordem_do_prompt` |
| (a) | Fontes antes das Regras (OpenAI) | FALHOU: 4 de `LlmRequisicaoTests` |
| (a) | separador de linha em branco em `Sistemas` trocado por vazio | **SOBREVIVEU** (30/30 passam) |
| (b) | conferência de `prompt_tokens` desligada | FALHOU: `Chat_sem_o_prompt_marca_falha` |
| (b) | `PromptMinimo` 300 para 0 | FALHOU: `Chat_sem_o_prompt_marca_falha` |
| (b) | `chat-imagem` passa a conferir `prompt_tokens` | FALHOU: `Chat_sem_o_prompt_marca_falha` |
| (b) | `<=` para `<` em `PromptMinimo` (fronteira 300) | **SOBREVIVEU** |
| (b) | chave inválida aceita 500 / 404 como recusa | FALHOU: `Chave_invalida_com_outro_status_marca_falha` (500 e 404) |
| (b) | chave inválida sem 400 / sem 403 (separadamente) | **SOBREVIVEU** os dois: só o 401 tem teste de "recusada" |
| (b) | exit code sempre 0 | FALHOU: 7 testes |
| (b) | remover cada um dos 4 itens | FALHOU em todos (7 a 8 testes cada) |
| (b) | embeddings: `Length == Dimensoes` para `> 0` | **SOBREVIVEU** |
| (b) | embeddings: remover a faixa da norma | **SOBREVIVEU** |
| (b) | `chave.Trim()` removido | **SOBREVIVEU** |
| (b) | `IsNullOrWhiteSpace` para `IsNullOrEmpty` | FALHOU: `Sem_chave_sai_1...("   ")` |
| (b) | chave colocada na linha de falha | FALHOU: `Chave_nunca_aparece_na_saida_nem_no_log` (+1) |
| (c) | remover o braço `["ia", ..]` de `Despachar` | FALHOU: 3 casos de `Ia_desconhecido_sai_1_com_o_uso_da_ia` |
| (c) | `["ia","provar-google", ..]` aceita extra | FALHOU: caso `"extra"` |
| (c) | `UsoDaIa` devolve 0 | FALHOU: 3 casos |
| (c) | braço `ia` pede serviços | FALHOU: 3 casos |

Final: `git status --short` vazio; rebuild e `--filter` de `ComandoProvarGoogleTests`, `ProgramDespachoTests`, `CorpoDoProvedorTests` e `MensagemSystemDoGoogleTests`: Aprovado 34, Falha 0.

### Segredos

`git grep -n "AQ\.\|AIza" -- openspec Esclari.Api Esclari.Api.Tests AGENTS.md`: (1) `Esclari.Api.Tests/IaAdminTests.cs:16`, `AIza-chave-secreta-da-univag-0001`, chave fictícia de teste, anterior a esta change; (2) dois PNGs binários de `archive/2026-11-17-interface-marca-esclari/capturas/` (bytes aleatórios); (3) as linhas de `tasks.md:23` e deste `verification.md` que citam o próprio padrão do grep. Nenhuma chave real. Nenhum teste chama a API real: o comando só roda por `Executar` com `LlmFalso`, e nenhum teste faz `Despachar` com `["ia","provar-google"]` sozinho.

### Spec delta

- `Prova real do Google`: 7 cenários implementados em `ComandoProvarGoogle.cs`; cobertos, com a ressalva W1 no cenário "Chave inválida não recusada".
- `Instruções do sistema no Google`: Google (`CorpoDoProvedorTests`, `MensagemSystemDoGoogleTests` pelo caminho de produção `Montar`) e OpenAI (`LlmRequisicaoTests`, `Openai_mantem_tres...`) cobertos e provados por injeção. Sem regressão nos bytes da OpenAI: `ProvedorDeIaTests.cs` e `LlmRequisicaoTests.cs` intocados e passando.
- Dimensões: cada linha aponta requisito ou traz "n/a" com motivo. Bordas listadas (chave nula/vazia/espaços, argumento extra, falha parcial, `prompt_tokens` 15, 400 no chat, 404/500/503 na chave inválida) têm teste.
- AGENTS.md: sem comentários no código novo, nomes em português, `Busca` com 6 arquivos (limite 12), `ArquiteturaTests` atualizado (29 arquivos), nenhum aviso CA1502 novo.

### Achados

CRITICAL: nenhum.

WARNING
- W1. `Esclari.Api/Assistente/Busca/ComandoProvarGoogle.cs:68-72` (`ChaveRecusada`): requisito "chave inválida recusada com 400, 401 ou 403". O único teste de recusa devolve 401. Remover o 400 ou o 403 do filtro passa a suíte. O 400 é justamente o que o Google real devolve (`design.md`, `recusada com 400`), então um filtro quebrado só apareceria na prova manual. Falta um `[Theory]` com 400 e 403 recusados.
- W2. Tarefa 3.1 NÃO REEXECUTADA (sem `GEMINI_CHAVE`). Pelo `tasks.md` (Workflow follow-up), a change só fecha quando alguém com chave rodar `dotnet run --project Esclari.Api -- ia provar-google` e confirmar as 4 linhas `ok` com exit 0. A 3.2 arquivada é registro do construtor, não prova independente.

SUGGESTION
- S1. `Esclari.Api/Assistente/Respostas/MontarPrompt.cs:54`: o separador de linha em branco da mensagem `system` do Google (tarefa 1.3) não tem asserção. Para o Google há só `Contains` das Regras, sem ordem.
- S2. `ComandoProvarGoogle.cs:56`: as checagens de 1536 posições e de faixa da norma não são isoladas por teste (cada uma mascara a outra). `ComandoProvarGoogle.cs:19` (`Trim`) e a fronteira exata de `PromptMinimo` (300, linha 41) sem teste.
- S3. Dimensão "Dependência externa": nenhum teste do comando cobre `TaskCanceledException` ("tempo esgotado") no chat ou nos embeddings.
- S4. `Program.cs:62` (nome `GEMINI_CHAVE`) e `Program.cs:47` (`ClearProviders` para `ia`) sem teste; risco aceito pelo design.

### Veredito

PASS COM RESSALVAS. 13 de 15 tarefas com PASS refeito por mim; 3.2 PASS só quanto ao registro; 3.1 NÃO REEXECUTADA. Sem CRITICAL. A change não deve ser arquivada antes de alguém com `GEMINI_CHAVE` rodar a 3.1 (W2); a W1 é recomendada antes do arquivamento.
