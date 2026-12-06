# Verificação: categoria-descrita-e-confirmada

Verificador independente (AGENTS.md, passo 4 do fluxo OpenSpec). Não escrevi o código. Tudo abaixo foi rodado por mim em 06/12/2026, na `main`, com a árvore limpa antes e depois de cada injeção.

- Faixa verificada: `fe7facd..HEAD` (`2d32076`, `a274324`, `7e12c1e`, `c7de9cd`). `git diff 7e12c1e HEAD -- Esclari.Api web/src` é vazio: o último commit só acrescenta o e2e, as capturas e o `tasks.md`.
- `tasks.md` na faixa: a única mudança é `[ ]` para `[x]` (conferido com `git diff --word-diff`). Nenhum texto ou prova de tarefa foi alterado.
- Docker: reconstruí a imagem da api com o comando do briefing (`docker compose -f docker-compose.yml -f <override do modelo falso em :8090> up -d --build postgres mailpit minio api`, exit 0, `Image esclari-api Built`, api respondendo 200 em `/api/instituicoes/e2e`) e só então rodei o e2e que vale para a 4.1 e a 3.5. A rodada anterior ao rebuild também deu 3 passed.

## Linha de base (rodada por mim)

| Comando | Saída |
|---|---|
| `dotnet build Esclari.slnx -nologo --no-incremental` | `0 Erro(s)` (os avisos são de arquivos de teste fora da change; nenhum arquivo da change gera aviso; CA1502 não quebrou) |
| `dotnet test Esclari.Api.Tests --no-build -v q --nologo` (suíte completa) | `Aprovado!  – Com falha: 0, Aprovado: 1717, Ignorado: 0, Total: 1717, Duração: 5 m 44 s`, exit 0 |
| `cd web && npx tsc --noEmit` | exit 0, sem saída |
| `npm --prefix web test` | `Test Files 155 passed (155)`, `Tests 1362 passed (1362)`, exit 0 |
| `E2E_CAPTURAS=<pasta temporária> npm --prefix web run e2e -- classificacao-real` (duas rodadas, a segunda depois de reconstruir a imagem com `up -d --build`) | as duas: `3 passed (1.1m)`, exit 0; `alturas dos rótulos a 360x780: 44, 44, 44, 44` e `alturas dos rótulos a 844x390: 44, 44, 44, 44` |

Confere com a linha de base informada (1717 e 1362).

## Resultado por tarefa

| Tarefa | Resultado | Prova rodada e saída |
|---|---|---|
| 0.1 AD-098 | PASS | `grep -c "AD-098" openspec/decisoes.md` -> `1` (linha 146, "User decision 2026-12-05", ativo). O AD entrou em `fe7facd`, a base da faixa; a prova é sobre o estado do HEAD. |
| 1.1 Migration | PASS | `Up` de `20261206025627_CategoriaDescritaEAlternativas.cs` tem exatamente 3 `AddColumn`: `mensagem_conversa.categorias_alternativas bigint[] null`, `categoria.descricao text null`, `categoria.exemplos text[] not null default '{}'::text[]`. O snapshot só ganha essas 3 propriedades e nenhuma migration antiga foi tocada. `--filter CategoriaDescritaMigracaoTests` -> `Aprovado: 1`. O teste migra de `FluxosComCaminhos` para a nova, confere tipo, nulidade e default das 3 colunas, confere que a linha existente fica `nulo`/cardinalidade 0 e desfaz com `Down` conferindo que as colunas somem. |
| 1.2 Validação da `Categoria` | PASS | `--filter CategoriaDominioTests` -> `Aprovado: 14`. Cobre apara e descarte de vazios, descrição vazia vira nula, 300 passa e 301 recusa (depois de aparar), 5×120 passa e 6 ou 121 recusam, e repetido para `["Trancar curso"," trancar CURSO "]`, `["Trancar curso"," trancar  CURSO"]` e `["matrícula","matricula"]` -> `Exemplo repetido.`. Mensagens literais do spec. |
| 1.3 API admin de categorias | PASS | `--filter CategoriasDescritasTests` -> `Aprovado: 9`. POST/PUT/GET devolvem `descricao` e `exemplos`; PUT sem os campos devolve `descricao: null` e `exemplos: []` (resposta e lista); 5 recusas (301; 6; 121; `matrícula/matricula`; `Trancar curso/ trancar CURSO `) exercitadas em POST e PUT com o campo `descricao` ou `exemplos` e a mensagem literal, sem gravar. |
| 1.4 Prompt e retrato | PASS | `--filter "CorpoDoProvedorTests\|MensagemSystemDoGoogleTests\|CorpoParaProvedorTests"` -> `Aprovado: 13`. `CorpoDoProvedorTests.Regras_pedem_alternativas_com_o_literal` compara a linha 7 e a última linha com o literal do design; `Categorias_levam_descricao_e_exemplos_so_quando_ha` compara o JSON exato (`{"id":7,...,"exemplos":[...]},{"id":8,"nome":"Financeiro"}`); `MensagemSystemDoGoogleTests.Categorias_e_regra_7_chegam_ao_provedor_com_o_texto_exato` compara o corpo enviado ao provedor pelo HTTP (regra 7, exemplo de JSON e `Categorias (JSON):`). `Retratos/provedor.txt` mudou só na regra 7 e no exemplo de JSON; `CorpoParaProvedorTests.cs` e `Dourado` não mudaram na faixa, então a comparação do retrato é a mesma de antes. Texto conferido caractere a caractere com o literal do `design.md`. |
| 1.5 Formulário e selo (web) | PASS | `npx vitest run formularios.test.tsx cadastros.test.tsx` -> junto com 2.3 e 3.4: `Test Files 4 passed (4)`, `Tests 35 passed (35)`. `formularios.test.tsx`: contador `0/300`, `maxlength=300`, dois `textarea`, e "2 exemplos e uma linha em branco" -> POST com `exemplos` de 2 itens. `cadastros.test.tsx`: selo "Sem descrição" na ativa sem descrição, ausente na descrita e na inativa; PUT leva `descricao` e `exemplos`; erro da API aparece no campo com `aria-invalid`. |
| 2.1 Cálculo do indicador | PASS | `--filter IndicadoresCalculoTests` -> `Aprovado: 8`. `Categoria_certa_na_abertura_por_origem`: 6 IA (2 mudados) + 4 ALUNO -> `0.8`, `[IA 6 0.6667, ALUNO 4 1, ARTIGO 0 null, PADRAO 0 null]`, `MaisCorrigidas [Financeiro 2]`. Ida e volta -> `1.0`; período vazio -> `null` e as 4 origens na ordem; 6 categorias corrigidas -> 5 itens ordenados por total desc e nome asc; sobre `DosSetores`. |
| 2.2 API e MCP | PASS | `--filter "IndicadoresTests.Classificacao_na_abertura\|McpFerramentasTests.Ver_indicadores_traz"` -> `Aprovado: 2`. O teste de integração tem um chamado reclassificado em outro setor: `mantida` 0.5 sem filtro e 1.0 com `setorId`. O do MCP confere `porOrigem` na ordem `IA, ALUNO, ARTIGO, PADRAO` e as chaves `mantida` e `maisCorrigidas`. O retrato `sucessos.txt` traz o bloco novo. |
| 2.3 Tela do indicador | PASS | `classificacao.test.tsx` (dentro dos 35 acima): "80 %" no cartão, dica literal, tabela `Por origem` com `IA/Aluno/Artigo/Padrão` e `66,7%`, `100%`, `—`, `—`, lista "Mais corrigidas"; com `mantida: null` mostra "—". |
| 3.1 Alternativas da IA | PASS | `--filter AlternativasDaIaTests` -> `Aprovado: 8`. `[sugerida, 999999, Financeiro, Financeiro, Não classificado, inativa, Matrícula]` -> `[Financeiro, Matrícula]`; no máximo 2 depois de filtrar; `"8"`, `{"id":8}`, `[8,"x"]`, `null` e ausente -> resposta 200 com o texto normal e nenhuma alternativa; log traz `alternativas=2`. É a mesma estrutura de `[7,999,8,8,1,9]` -> `[8,9]` (ids reais em vez de 7/8/1/9, e com um inativo a mais). |
| 3.2 Opções e destino | PASS | `--filter OpcoesDeAssuntoTests` -> `Aprovado: 6`. IA em dúvida -> `[Trancamento, Dúvida, Não classificado(padrao true)]`; sem dúvida -> `[]`; alternativa desativada some e, com a sugerida e 1 só categoria, `[]`; `Escolha_muda_o_destino`: sem `categoriaId` e com a sugerida `lideranca: false`, com a categoria do fluxo com liderança `true`, com "Não classificado" `false`; `categoriaId` fora das opções, inexistente ou sem opções -> 400 em `categoriaId` com a mensagem literal. |
| 3.3 Transferência | PASS | `--filter AssuntoConfirmadoTests` -> `Aprovado: 9`. Escolha de alternativa -> categoria e original iguais, origem `ALUNO`, setor da liderança do fluxo; marcar a sugerida -> `ALUNO`; "Outro assunto" -> Não classificado `ALUNO`; sem `categoriaId` com opções -> 400, 0 chamados novos e conversa sem desfecho; fora das opções ou sem opções -> 400 e 0 chamados; opção desativada antes -> 400, 0 chamados e a consulta de destino já devolve 0 opções; sem dúvida -> `IA`; segundo POST devolve o mesmo número (200); atendimento direto continua `PADRAO`. |
| 3.4 Diálogo (web) | PASS | `transferencia.test.tsx` (4 testes novos, dentro dos 35 acima): grupo "Sobre o que é seu pedido?" com `Trancamento, Financeiro, Outro assunto` na ordem, nenhum marcado, "Não classificado" ausente, botão desativado; escolher "Financeiro" chama `/destino?categoriaId=8`, o botão vira "Enviar à liderança" e o POST leva `{categoriaId: 8}`; 400 em `categoriaId` mostra a mensagem, desmarca, recarrega as opções (sem Financeiro) e mantém o botão desativado; sem `opcoes` o diálogo é o de antes (sem rádio). |
| 3.5 Celular no navegador | PASS, com desvio registrado | Veja a seção "Tarefa 3.5". `E2E_CAPTURAS=... npm --prefix web run e2e -- classificacao-real` imprimiu `alturas dos rótulos a 360x780: 44, 44, 44, 44` e `alturas dos rótulos a 844x390: 44, 44, 44, 44`. |
| 4.1 E2E | PASS | `npm --prefix web run e2e -- classificacao-real` -> `3 passed (1.1m)`, exit 0: gestor descreve a categoria (selo some, API devolve `descricao` e os 2 exemplos sem o vazio); aluno em dúvida escolhe a categoria "Financeiro" e o chamado nasce; chamado na fila do setor financeiro com a categoria certa e o card de indicadores mostra a linha `Aluno` com `antes + 1`. |

## Tarefa 3.5: evidência e desvio

- A tarefa pede o MCP `playwright`. O MCP não existe na sessão de quem construiu e também não existe na minha. As medidas vêm do Playwright do projeto, dentro de `web/e2e/classificacao-real.spec.ts`, com asserções (`getBoundingClientRect().height >= 44` para cada `label`, e o botão "Falar com atendente" dentro do viewport depois de `scrollIntoViewIfNeeded`) e o toque (`tap`, contexto `hasTouch`) no texto da opção.
- A prova que a própria tarefa exige é "capturas anexadas em `verification.md` e a altura medida dos `label` registrada". Ela se cumpre: reexecutei o e2e apontando `E2E_CAPTURAS` para uma pasta temporária (a pasta da change não foi tocada) e obtive de novo 44, 44, 44, 44 a 360×780 e 44, 44, 44, 44 a 844×390. 44 é exatamente `min-h-11`.
- Capturas anexadas (versionadas pelo autor, na pasta `capturas/` desta change, com `capturas/medidas.md`):

  ![Diálogo a 360×780](capturas/dialogo-360x780.png)

  ![Diálogo a 844×390](capturas/dialogo-844x390.png)

  As minhas, geradas na reexecução, ficaram numa pasta temporária fora do repositório e mostram a mesma tela. Vi as duas e as minhas, geradas agora: o diálogo mostra "Sobre o que é seu pedido?", 4 rádios (Trancamento, Financeiro, Matrícula, Outro assunto) sem nenhum marcado, e o botão "Falar com atendente" desativado, visível dentro da tela. Mesma disposição nas duas execuções (só o sufixo numérico do nome da categoria muda).
- Veredito do desvio: aceito. O Playwright do projeto é o mesmo motor do MCP, e a prova automatizada (asserção `>= 44` e botão dentro do viewport) é mais forte do que uma inspeção manual. Fica o registro de que o texto da tarefa cita uma ferramenta que a sessão não tinha.

## Falhas injetadas

Cada injeção: editei o arquivo, rodei `dotnet build Esclari.slnx` (ou `vitest`), rodei o teste que deveria pegar, e reverti com `git checkout -- <arquivo>`. `git status --short` e `git diff --stat` vazios depois de cada uma. Ao final fiz `dotnet build --no-incremental` no HEAD e rodei de novo as provas por tarefa (todas verdes).

### (a) Validação de categoria

| Id | Arquivo:linha | Injeção | Falhou |
|---|---|---|---|
| a1 | `Esclari.Api/Dados/Cadastros/Categoria.cs:46` | tirar o filtro de acento (`NonSpacingMark` -> `true`) | `CategoriaDominioTests.Exemplo_repetido_ignorando_caixa_acento_e_espacos(matrícula, matricula)` e `CategoriasDescritasTests.Post_e_put_recusam...(exemplos: ["matrícula","matricula"])`; `Com falha: 2` |
| a2 | `Categoria.cs:31` | descrição `> 300` -> `> 301` | `Descricao_aceita_300_depois_de_aparada_e_recusa_301` e `Post_e_put_recusam...(descricao 301)`; `Com falha: 2` |
| a3 | `Categoria.cs:36` | `Count > 5` -> `> 6` | `Exemplos_aceitam_5_de_120_e_recusam_6_ou_121` e `Post_e_put_recusam...(6 exemplos)`; `Com falha: 2` |
| a4 | `Categoria.cs:36` | `Length > 120` -> `> 121` | os mesmos 2 testes (121 caracteres); `Com falha: 2` |
| a5 | `Categoria.cs:41` | não aparar exemplos | `Descrever_apara_a_descricao_e_os_exemplos_e_descarta_vazios`; `Com falha: 1` |
| a6 | `Categoria.cs:55` | descrição vazia não vira nula | `Descricao_vazia_vira_nula("")`, `("   ")`, `Descrever_apara...`, `Cria_com_descricao_e_exemplos_aparados...`; `Com falha: 4` |
| a7 | `AlterarCategoria.cs:24` | PUT sem validar exemplos | 4 casos de `Post_e_put_recusam...`; `Com falha: 4` |
| a8 | `AlterarCategoria.cs:27` | PUT não grava descrição e exemplos | `Altera_a_descricao_e_os_exemplos` e `Put_sem_os_campos_limpa_os_dois`; `Com falha: 2` |
| a9 | `CriarCategoria.cs:20` | POST sem validar descrição | `Post_e_put_recusam...(descricao 301)`; `Com falha: 1` |
| a10 | `CategoriaResposta.cs:5` | resposta devolve `descricao` nula | 7 testes de `CategoriasDescritasTests`; `Com falha: 7` |
| a11 (web) | `web/src/administracao/cadastros/Cadastros.tsx:29` | não descartar linhas em branco dos exemplos | `formularios.test.tsx > categoria: 2 exemplos e uma linha em branco...` e `cadastros.test.tsx > setor e categoria novos nascem ativos`; `2 failed \| 119 passed` |
| a12 (web) | `web/src/administracao/LinhasDosCadastros.tsx:76` | selo "Sem descrição" também na inativa | `cadastros.test.tsx` (2 testes); `2 failed \| 119 passed` |
| m1 | `Migracoes/20261206025627_CategoriaDescritaEAlternativas.cs:31` | default `'{x}'::text[]` | `CategoriaDescritaMigracaoTests.Cria_as_tres_colunas_com_os_defaults_e_desfaz`; `Com falha: 1` |
| m2 | mesma migration, `Down` | tirar o `DropColumn` de `exemplos` | o mesmo teste; `Com falha: 1` |

### (b) Prompt e `CorpoDoProvedor`

| Id | Arquivo:linha | Injeção | Falhou |
|---|---|---|---|
| b1 | `Assistente/Respostas/MontarPrompt.cs:40` | mandar `exemplos: []` em vez de omitir | `MensagemSystemDoGoogleTests.Categorias_e_regra_7_chegam_ao_provedor_com_o_texto_exato` e os 2 retratos `CorpoParaProvedorTests.*_igual_ao_golden`; `Com falha: 3`. `CorpoDoProvedorTests` sozinho não pega (monta `CategoriaDoPrompt` à mão): quem pega é o teste de integração |
| b2 | `MontarPrompt.cs:25` | inverter "da mais provável para a menos provável" | `CorpoDoProvedorTests.Regras_pedem_alternativas_com_o_literal`, `MensagemSystemDoGoogleTests...texto_exato` e os 2 retratos; `Com falha: 4` |
| b3 | `MontarPrompt.cs:29` | tirar `"alternativas":[]` do exemplo de JSON | os mesmos 4; `Com falha: 4` |
| b4 | `CorpoDoProvedor.cs:38` | tirar `JsonIgnore` de `descricao` (enviaria `null`) | `CorpoDoProvedorTests.Categorias_levam_descricao_e_exemplos_so_quando_ha`, `...texto_exato` e os 2 retratos; `Com falha: 4` |
| b5 | `MontarPrompt.cs:40` | não enviar a descrição | `MensagemSystemDoGoogleTests.Categorias_e_regra_7_chegam_ao_provedor_com_o_texto_exato`; `Com falha: 1` |

### (c) Indicador

| Id | Arquivo:linha | Injeção | Falhou |
|---|---|---|---|
| c1 | `Dados/Chamados/OrigensCategoria.cs:10` | `Todas = [Aluno, Ia, Artigo, Padrao]` | `Categoria_certa_na_abertura_por_origem`, `Periodo_vazio_tem_mantida_nula_e_as_quatro_origens_na_ordem`, `Conta_so_os_chamados...`, `IndicadoresTests.Classificacao_na_abertura_respeita_o_filtro_de_setor`, `McpFerramentasTests.Ver_indicadores_traz_a_classificacao_na_abertura`; `Com falha: 5` |
| c2 | `Indicadores/CalculoIndicadores.cs:54` | passar `m.Chamados` em vez de `criados` | `Periodo_vazio_tem_mantida_nula_e_as_quatro_origens_na_ordem`; `Com falha: 1` (só este isola o período: no teste `Conta_so_os_chamados_criados_no_periodo_e_nos_setores_do_filtro` o chamado de fora sai pelo filtro de setor, não pelo período) |
| c3 | `Indicadores/ClassificacaoNaAbertura.cs:14` | `Mantido` invertido (`!=`) | 5 testes (`Categoria_certa_na_abertura_por_origem`, `Ida_e_volta...`, `Mais_corrigidas...`, `Conta_so_os_chamados...`, `IndicadoresTests...filtro_de_setor`); `Com falha: 5` |
| c4 | `ClassificacaoNaAbertura.cs:12` | `MaisCorrigidas` inclui os mantidos | `Ida_e_volta...`, `Categoria_certa_na_abertura_por_origem`, `IndicadoresTests...filtro_de_setor`; `Com falha: 3` |
| c5 | `Indicadores/LeitorIndicadores.cs:39` | o leitor passa a categoria original como atual | `IndicadoresTests.Classificacao_na_abertura_respeita_o_filtro_de_setor`; `Com falha: 1` |
| c6 (web) | `web/src/indicadores/Classificacao.tsx:9` | `—` vira `0%` | os 2 testes de `classificacao.test.tsx`; `Com falha: 2` |
| c7 (web) | `Classificacao.tsx:7` | rótulo "Aluno" vira "Estudante" | `mostra a porcentagem, a dica, a quebra por origem...`; `1 failed` |

Nota sobre "ida e volta" (2.1): o cálculo compara só o estado final (`categoria_id == categoria_original_id`) e o `LeitorIndicadores` nem lê eventos `RECLASSIFICACAO`. O teste `Ida_e_volta_conta_como_mantido` passa com a implementação certa e só falharia se alguém passasse a contar eventos (a regressão que a decisão 5 do design rejeita). Não tem como injetar essa falha sem reescrever o cálculo; o teste protege a invariante, e c3 e c4 o derrubam.

### (d) Opções, alternativas e escolha

| Id | Arquivo:linha | Injeção | Falhou |
|---|---|---|---|
| d1 | `Chamados/Acoes/Transferencia.cs:33` | aceitar qualquer `categoriaId` | `OpcoesDeAssuntoTests.Categoria_fora_das_opcoes_da_400_no_destino`, `AssuntoConfirmadoTests.Categoria_fora_das_opcoes_ou_sem_opcoes_recusa`, `Opcao_desativada_antes_da_confirmacao...`; `Com falha: 3` |
| d2 | `Transferencia.cs:37` | `Opcoes` não filtra categoria inativa | `Sugestao_mais_recente_inativa_usa_as_alternativas_da_mensagem_anterior`, `Alternativa_desativada_some_das_opcoes...`, `Opcao_desativada_antes_da_confirmacao...`; `Com falha: 3` |
| d3 | `Assistente/Respostas/Assistente.cs:84` | `Take(2)` -> `Take(3)` | `AlternativasDaIaTests.Guarda_no_maximo_duas_depois_de_filtrar`; `Com falha: 1` |
| d4 | `Assistente.cs:84` | permitir alternativa igual à sugerida | `Guarda_so_as_alternativas_validas_na_ordem_e_sem_repetir`; `Com falha: 1` |
| d5 | `Assistente.cs:83` | permitir "Não classificado" como alternativa | o mesmo teste; `Com falha: 1` |
| d6 | `Transferencia.cs:42` | opções com só 1 categoria (`< 1`) | 6 testes (`IA_sem_duvida_nao_traz_opcoes`, `Sem_duvida_segue_a_ordem_de_hoje_com_origem_ia`, ...); `Com falha: 6` |
| d7 | `Transferencia.cs:47` | origem da escolha vira `IA` | `Aluno_escolhe_uma_alternativa`, `Aluno_marca_a_sugestao_da_ia...`, `Outro_assunto_vai_para_nao_classificado`; `Com falha: 3` |
| d8 | `Assistente/Conversas/VerDestino.cs:31` | destino ignora a escolha | `OpcoesDeAssuntoTests.Escolha_muda_o_destino`; `Com falha: 1` |
| d9 | `Transferencia.cs:42` | opções sem "Não classificado" | 6 testes; `Com falha: 6` |
| d10 | `Assistente/Conversas/TransferirConversa.cs:31` | POST não confere a escolha | `Categoria_fora_das_opcoes_ou_sem_opcoes_recusa`, `Sem_categoria_com_opcoes_recusa_e_nao_cria_chamado`, `Opcao_desativada_antes...`; `Com falha: 3` |
| d11 | `TransferirConversa.cs:34` | POST não repassa a escolha ao `AbrirChamado` | 3 testes de `AssuntoConfirmadoTests`; `Com falha: 3` |
| d13 | `Transferencia.cs:40` | alternativas antes da sugerida | `IA_em_duvida_traz_a_sugerida_as_alternativas_e_nao_classificado` e outros 2; `Com falha: 3` |
| d15 | `Assistente/Respostas/SaidaModelo.cs:15` | conversor não tolera tipo errado | `Valor_ausente_ou_fora_do_formato...("alternativas":"8")` e `({"id":8})`; `Com falha: 2` |

### (e) Diálogo web (`web/src/assistente/Assistente.tsx`, `npx vitest run transferencia.test.tsx`)

| Id | Arquivo:linha | Injeção | Falhou |
|---|---|---|---|
| e1 | `Assistente.tsx:116` | não enviar `categoriaId` no POST | `a escolha refaz o destino, troca o rótulo e vai no pedido`: `expected {} to deeply equal { categoriaId: 8 }`; `1 failed \| 7 passed` |
| e2 | `Assistente.tsx:50` | botão habilitado sem escolha (tirar `!assuntoPendente`) | `com opções pergunta o assunto...` e `400 no assunto recarrega...`: `Received element is not disabled`; `2 failed` |
| e3 | `Assistente.tsx:70` | consulta de destino sem `categoriaId` | `a escolha refaz o destino...` e `400 no assunto...`: `Unable to find role="button" and name "Enviar à liderança"`; `2 failed` |
| e4 | `Assistente.tsx:370` | mostrar "Não classificado" em vez de "Outro assunto" | `com opções pergunta o assunto...`; `1 failed` |
| e5 | `Assistente.tsx:625` | o 400 não desmarca a escolha | `400 no assunto recarrega as opções e mostra a mensagem`; `1 failed` |

Nenhum teste deixou passar uma falha injetada: nenhuma tarefa cai por teste fraco.

## Aderência ao design e ao spec

| Item | Situação |
|---|---|
| Regra 7 e exemplo de JSON literais | Idênticos ao `design.md` (`MontarPrompt.cs:25` e `:29`); os testes comparam o texto exato e o retrato foi atualizado para o mesmo literal sem afrouxar a comparação |
| JSON de categorias | `{"id","nome"}` + `descricao` e `exemplos` só quando existem; lista vazia vira `null` com `JsonIgnore` (`CorpoDoProvedor.cs:38-39`, `MontarPrompt.cs:40`) |
| Landing: schema | 3 colunas aditivas com os tipos e defaults do design; `exemplos` com `DEFAULT '{}'::text[]` (equivale a `'{}'`); `origem_categoria` não mudou |
| Landing: contrato | `GET/POST/PUT /api/admin/categorias`, `GET /destino?matriculaId&categoriaId` -> `{lideranca, opcoes[{id,nome,padrao}]}`, `POST /transferir {matriculaId?, categoriaId?}`, `GET /api/indicadores` e `ver_indicadores` com `classificacaoNaAbertura{mantida, porOrigem[4], maisCorrigidas}`. Todos conferidos por teste de integração; `PUT` sem campos limpa |
| Origens | `IA`, `ALUNO`, `ARTIGO`, `PADRAO`; `ALUNO` gravado sempre que há escolha, inclusive quando marca a sugerida; atendimento direto continua `PADRAO` |
| Opções recalculadas no servidor | `Transferencia.Opcoes` usada em `VerDestino` e `TransferirConversa`; o cliente não define o universo; `categoriaId` fora das opções ou ausente com opções -> 400 em `categoriaId` com "Escolha o assunto do seu pedido." e sem chamado |
| "Não classificado" = "Outro assunto" | A opção leva o id real da categoria padrão com `padrao: true`; a tela troca o rótulo (`Assistente.tsx:370`). Sem id mágico |
| Recusa com `categoriaId` | Problemas.Invalido com campo `categoriaId` (`Transferencia.cs:AssuntoInvalido`); a tela lê `errosDeCampo(erro).categoriaId` |
| Duplicata | O segundo POST cai no ramo `Desfecho != null` antes da conferência da escolha e devolve o chamado existente (teste) |
| Restrições do AGENTS | Sem comentário nos arquivos novos ou alterados; nomes em português; sem objeto anônimo em resposta; `ArquiteturaTests` 85/85; nenhuma migration aplicada foi editada (só uma nova e o snapshot); `Esclari.Api/wwwroot/` intocado; build sem erro, CA1502 não dispara |
| Alternativas em `Assistente.cs` (`AlternativasValidas`) | Aceito. A lógica ficou no arquivo existente por causa do inventário fechado de `ArquiteturaTests.Mapa_de_Assistente`; coerente com a nota de quem construiu |

## Achados

Nenhum CRITICAL. Nenhuma lacuna que afete a correção do que a spec e as tarefas exigem.

- **WARNING W-1 (processo): tarefa 3.5 cita o MCP `playwright`, que não existia nas sessões.** `tasks.md:29`. A prova pedida (capturas anexadas e altura dos `label`) está cumprida pelo Playwright do projeto e reproduzida por mim. Recomendação: o dono do projeto reconhecer o desvio ao arquivar (a tarefa aprovada não muda). Não bloqueia.
- **WARNING W-2 (spec/proposta): linhas de "Dimensões" sem requisito nem "n/a".** `proposal.md:72` (Duplicatas), `:75` (Ciclo de vida dos dados), `:76` (Dependência externa), `:77` (Transições de estado), `:78` (Observabilidade); a linha de Concorrência (`:74`) descreve o cenário "Opção desativada antes da confirmação" sem apontá-lo. O comportamento existe e tem teste para Duplicatas (`AssuntoConfirmadoTests.Segundo_post_sem_categoria_devolve_o_chamado_que_ja_existe`), Observabilidade (`AlternativasDaIaTests.Log_da_chamada_conta_as_alternativas_guardadas`) e Concorrência. Sem teste: "desativar a categoria mantém descrição e exemplos" (nenhum teste desativa com os campos presentes) e "falha do provedor não deixa alternativa". Recomendação: ao sincronizar `classificacao-do-pedido` em `openspec/specs/` no archive, acrescentar um cenário para "Segundo POST de transferência" e apontar as demais linhas para o requisito ou marcar "n/a" com o motivo.
- **SUGGESTION S-2 (borda sem teste; regra: `proposal.md:76`, "Dependência externa"; não bloqueia).** `Esclari.Api/Assistente/Respostas/Assistente.cs:56` e `ChamarProvedor.cs:28`: com `provedor_tipo_desconhecido` a mensagem vira `sem_base`, mas `CategoriaIdSugerida` (já era assim) e agora também `CategoriasAlternativas` continuam gravadas, então a "dúvida" pode existir depois de uma resposta convertida em `sem_base`. A linha "Dependência externa" do proposal diz "não há sugestão nem dúvida" para falha do provedor; vale para os ramos com `saida == null`. Efeito prático mínimo e consistente com o comportamento anterior da sugestão. Sem teste para esse ramo.
- **Nota (sem ação).** O e2e confere `antes + 1` na origem `Aluno` em vez de `1`, porque a instituição `e2e` é reaproveitada entre execuções; equivale a "conta 1" nesse ambiente.

## Veredito

**PASS.** As 15 tarefas têm prova que roda e passa (0.1, 1.1 a 1.5, 2.1 a 2.3, 3.1 a 3.5 e 4.1), a suíte completa (1717 .NET, 1362 web, `tsc`, e2e 3/3) está verde, e as 44 falhas injetadas em 5 áreas (validação, prompt, indicador, opções/alternativas/escolha e diálogo web, mais a migration) foram todas pegas por pelo menos um teste. A 3.5 passa com o desvio registrado em W-1. Feito = todas as tarefas PASS. W-1, W-2 e S-2 não bloqueiam o archive.
