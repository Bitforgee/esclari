# Verificação: provedor-de-ia-por-instituicao

Revisor: agente novo (spec-reviewer). Faixa: b1d29fa..HEAD (6 commits).
Obs.: a árvore já tinha mudanças não commitadas alheias a esta change (migração .specs para openspec, AGENTS.md, ROADMAP.md, 3 testes web de textos/guia/logo, NomeDoProdutoTests.cs, ProvedorTests.cs). Nada disso foi tocado.

## Comandos rodados (saída real)

| Comando | Saída |
|---|---|
| dotnet build Esclari.slnx -v q -nologo | Compilação com êxito. 0 Aviso(s) 0 Erro(s) |
| dotnet test Esclari.Api.Tests --no-build -v q --nologo | Aprovado! Com falha: 0, Aprovado: 1531, Ignorado: 0, Total: 1531, Duração: 4 m 26 s |
| cd web; npx tsc --noEmit (o npm --prefix web exec tsc -- --noEmit só imprime a ajuda do tsc: não acha o tsconfig a partir da raiz; o check do repo usa cd web e npx tsc --noEmit) | exit=0 |
| npm --prefix web test | Test Files 157 passed (157), Tests 1383 passed (1383) |
| vite build com --outDir fora do repo (para não tocar Esclari.Api/wwwroot) | files generated, exit=0 |

## PASS/FAIL por tarefa

| Tarefa | Veredito | Prova |
|---|---|---|
| 1.1 Prova do endpoint do Google | PASS (registro conferido; NÃO reexecutada, sem chave) | design.md, seção "Prova do endpoint do Google": tabela com max_tokens, minimal (none = 400 no 3.5-flash-lite), response_format, file = 400, embeddings 3072 e 1536. A chave não aparece. |
| 2.1 Entidade ConfiguracaoIa | PASS | ConfiguracaoIaDominioTests (2 testes) passam; F1 detectada. Nota: a entidade está em Dados/Ia/, não em Dados/ConfiguracaoIa/ como a tarefa diz. |
| 2.2 Tabela, coluna e migration | PASS | ArquiteturaTests passa (tabela configuracao_ia na lista); ConfiguracaoIaMigracaoTests.Trecho_com_vetor_vira_openai_e_trecho_sem_vetor_fica_sem_provedor passa. |
| 3.1 ProvedorDeIa.Resolver | PASS | Sem_linha_devolve_o_padrao_da_plataforma; Com_google_devolve_a_base_do_google_o_modelo_escolhido_e_a_chave_decifrada. |
| 3.2 Embeddings e chat com ConfigDeIa | PASS | Pergunta_com_google_usa_url_chave_e_corpo_do_google; Instituicoes_nao_se_misturam; F3 e F4 detectadas. |
| 3.3 Indexar, MCP, Avaliar busca, BuscarFontes | PASS PARCIAL (ver W1) | Busca_ignora_vetores_de_outro_provedor_ate_reindexar cobre BuscarFontes e IndexarTrechos (F2, F9 detectadas). FerramentasMcp e ComandoAvaliarBusca com Google NÃO têm teste (F7 e F8 passaram sem falha). |
| 3.5 Anexos com o Google | PASS | Pdf_com_texto_vai_como_texto_no_google_e_como_file_na_openai; Pdf_sem_texto_no_google_responde_sem_base_sem_chamar_o_chat; Imagem_vai_como_image_url_no_google; F11 detectada. |
| 3.6 minimal no Google, none na OpenAI | PASS | Pergunta_com_google_usa_url_chave_e_corpo_do_google e Openai_continua_com_none_e_max_completion_tokens; F3 detectada. |
| 3.4 Falha do Google = sem_base, sem OpenAI | PASS | Falha_do_google_responde_sem_base_sem_chamar_a_openai (confere o log com provedor); F10 detectada. |
| 4.1 GET /api/admin/ia | PASS | Get_sem_configuracao_devolve_o_padrao_sem_chave; Get_mostra_progresso_3_de_2; Sem_permissao_403_e_sem_sessao_401. |
| 4.2 PUT /api/admin/ia | PASS | Ativar_o_google_grava_cifrado_reindexa_e_nunca_devolve_a_chave (banco e logs sem a chave); Entrada_invalida_400; Chave_acima_de_200_caracteres_400; Chave_recusada_pelo_google_422 (401/403); Google_fora_do_ar_502; Reindexar_afeta_so_a_instituicao_e_zera_as_tentativas; F1, F5, F6, F12 detectadas. |
| 5.1 Seção IA na tela | PASS | web/src/administracao/integracoes/ia.test.tsx passa (confirmação, 422, progresso, mostrar/ocultar); F13 e F14 detectadas; tsc exit 0. |
| 5.2 Celular (Playwright) | NÃO REEXECUTADA | web/e2e/ia.spec.ts existe e cobre 360x780, 844x390, teclado 360x400 e boundingBox >= 44 (conferido na leitura); exige docker compose up -d --build, não rodei. |
| 6.1 AD-089 e AGENTS.md | PASS | AD-089 em openspec/decisoes.md:98 descreve PDF, minimal, corte e trigger; AGENTS.md:86 traz a regra de Llm:*; NomeDoProdutoTests passa na suíte completa. O AGENTS.md com a linha só está na árvore de trabalho (HEAD não tem AD-089). |
| 6.2 Suíte e gates | PASS | Tabela de comandos acima (build, 1531 testes .NET, 1383 testes web, build web). |

## Falhas injetadas (todas revertidas com git checkout; Esclari.Api/ e web/src/administracao limpos ao final)

| # | Arquivo | Falha | Resultado |
|---|---|---|---|
| F1 | Dados/Ia/ConfiguracaoIa.cs | VoltarAoPadrao mantém a chave | DETECTADA (2 testes) |
| F2 | Conhecimento/BuscarFontes.cs | remove o filtro EmbeddingProvedor == provedor | DETECTADA (Busca_ignora_vetores...) |
| F3 | Respostas/MontarPrompt.cs | minimal vira none | DETECTADA (Pergunta_com_google...) |
| F4 | Busca/Embeddings.cs | não normaliza o vetor do Google | DETECTADA (Pergunta_com_google...) |
| F5 | Integracoes/AlterarIa.cs | reindexação não zera tentativas | DETECTADA (Reindexar_afeta_so_a_instituicao...) |
| F6 | Integracoes/AlterarIa.cs | limite da chave 200 vira 2000 | DETECTADA (Chave_acima_de_200...) |
| F7 | Mcp/FerramentasMcp.cs | busca MCP filtra sempre openai | NÃO DETECTADA (140 testes passam) |
| F8 | Busca/ComandoAvaliarBusca.cs | usa provedor.Padrao() em vez de Resolver | NÃO DETECTADA (140 testes passam) |
| F9 | Busca/IndexarTrechos.cs | grava embedding_provedor fixo openai | DETECTADA (2 testes) |
| F10 | Respostas/Assistente.cs | log de sem_base sem o provedor real | DETECTADA (Falha_do_google...) |
| F11 | Respostas/MontarPrompt.cs | PDF no Google volta como parte file | DETECTADA (Pdf_com_texto...) |
| F12 | Integracoes/AlterarIa.cs | 403 do Google deixa de virar 422 | DETECTADA (Chave_recusada...Forbidden) |
| F13 | web/.../Ia.tsx | progresso mostra indexados de indexados | DETECTADA (2 testes) |
| F14 | web/.../Ia.tsx | campo da chave sempre visível | DETECTADA (2 testes) |

## Problemas

### CRITICAL
Nenhum.

### WARNING

- W1: tarefa 3.3 só em parte provada. Esclari.Api/Mcp/FerramentasMcp.cs (Resolver e config.Provedor na chamada de BuscarFontes) e Esclari.Api/Assistente/Busca/ComandoAvaliarBusca.cs (Resolver) não têm teste com o Google ativo: F7 e F8 passam. Viola, sem prova, os requisitos "Chat e busca no provedor ativo" e "Reindexar ao trocar" (consultar só vetores do provedor ativo): uma instituição Google que use a busca MCP ou a avaliação de busca receberia 0 fontes e a suíte não notaria. Pedir teste com instituição Google nas duas rotas.
- W2: contrato do GET/PUT difere do design.md Landing. O Landing diz padrao e modelosPermitidos por provedor; o código devolve padraoDaPlataforma (Esclari.Api/Administracao/Integracoes/IaDados.cs:8, web/src/administracao/integracoes/Ia.tsx:21) e modelosPermitidos só com a lista do Google. Atualizar o design para refletir o implementado.
- W3: Esclari.Api/Administracao/Integracoes/AlterarIa.cs:87 devolve 422 "O Google recusou a chave." também para HTTP 400 do Google; spec e design falam em 401/403. Não há teste para o 400 (a Theory cobre só 401/403). Se for intencional, registrar no design/spec e testar.

### SUGGESTION

- S1: rodar o Playwright (tarefa 5.2) antes de arquivar: npm --prefix web run e2e com o compose completo.
- S2: a tarefa 2.1 cita Dados/ConfiguracaoIa/; a entidade ficou em Dados/Ia/. Alinhar o texto.
- S3: ArquiteturaTests foi ajustado (teste de Llm:* olha ProvedorDeIa.cs; nova referência Administracao para Assistente), coerente com AD-089; sem enfraquecimento encontrado. AGENTS.md e decisoes.md precisam ser commitados junto.
- S4: o spec não tem cenário para "PUT sem chave reaproveita a chave gravada"; há teste (Trocar_so_a_chave_nao_reindexa_e_sem_chave_no_corpo_mantem_a_gravada), considerar adicioná-lo ao spec.

## Cobertura dos requisitos do spec delta

Padrão da plataforma, Ativar (200 e 400), Testar a chave (422), Proteção da chave (banco, resposta, logs), Anexos (3 cenários), Modelos (400), Reindexar ao trocar, Progresso 3/2, Desativar, Falha do provedor e Permissão (403) estão testados. Chat e busca no provedor ativo: testado para chat e indexação, não para MCP e avaliação (W1). Dimensões do proposal: todas as linhas apontam requisito ou n/a com motivo (Duplicatas). Concorrência sem teste dedicado, mas coerente com a transação única.

## Conclusão

Todas as tarefas com PASS, exceto 3.3 PASS PARCIAL (W1) e 5.2 não reexecutada. Nenhum CRITICAL. Recomendo fechar W1 antes do archive.

## Rodada 2: fechamento dos WARNING (2026-11-29)

- W1 (3.3): testes `Busca_mcp_usa_so_vetores_do_provedor_ativo` e `Avaliacao_de_busca_usa_o_provedor_da_instituicao` em `ProvedorDeIaTests`. As 2 falhas não detectadas na rodada 1 (MCP filtrando `openai` fixo; avaliação com `provedor.Padrao()`) foram reinjetadas e os 2 testes falharam; revertidas.
- W2: `design.md` (Landing) alinhado ao código: `padraoDaPlataforma` e `modelosPermitidos` com as listas do Google.
- W3: `Chave_recusada_pelo_google_422...` ganhou o caso HTTP 400; design, spec e tarefa 4.2 passam a citar 400, 401 e 403.
- `dotnet test Esclari.Api.Tests --no-build -v q --nologo`: 1534 aprovados, 0 falhas.
- 5.2: `npm --prefix web run e2e -- ia.spec.ts` contra o compose: 13 passed (incluindo os 4 de `ia.spec.ts`).
- Todas as tarefas: PASS.

## Rodada 3: prova real do Google

Comando: `dotnet run --project Esclari.Api -- ia provar-google` (change `prova-real-do-google`, com `GEMINI_CHAVE` no ambiente)

```
ok chat gemini-3.1-flash-lite: tipo sem_base
ok chat-imagem gemini-3.1-flash-lite: tipo fora_do_escopo
ok embeddings gemini-embedding-001: 1536 posições, norma 1.000
ok chave-invalida: recusada com 400
```

Código de saída: 0.

A primeira execução desse comando, em 2026-11-29, achou que o Google descartava as três mensagens `system` do produto (`prompt_tokens` 15); a correção e a evidência estão em `openspec/changes/prova-real-do-google/design.md`.

Tarefa 1.1: PASS (reexecutada contra o Google real)
