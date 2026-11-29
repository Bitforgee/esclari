# Tasks

## 1. Prova do endpoint do Google (manual, fora do CI)

- [x] 1.1 Com uma chave de teste do dono (variável `GEMINI_CHAVE`, nunca impressa), chamar `chat/completions` e `embeddings` do endpoint compatível com um corpo igual ao de hoje e anotar no `design.md` quais campos foram aceitos: `max_tokens`, `reasoning_effort` `minimal`, `response_format` `json_object`, e a parte `file` (PDF, só para informar; o plano já extrai o texto); verificação: saída dos `curl` colada no `design.md` sem a chave, e o vetor do `gemini-embedding-001` sem `dimensions` tem 3072 posições (o corte para 1536 e a normalização são feitos no código).

## 2. Dados

- [x] 2.1 Criar a entidade `ConfiguracaoIa` em `Dados/ConfiguracaoIa/` com `Ativar(provedor, chaveProtegida, modelo, modeloEmbeddings, agora)` e `VoltarAoPadrao(agora)`; verificação: teste unitário na entidade em que `VoltarAoPadrao` deixa `ChaveProtegida` nula e `Provedor` igual a `openai`.
- [x] 2.2 Mapear a tabela `configuracao_ia` (snake_case, `timestamptz`, índice único em `instituicao_id`, query filter) e a coluna `trecho_fonte.embedding_provedor`; gerar a migration `ConfiguracaoIa` com `dotnet ef`; verificação: `dotnet test Esclari.Api.Tests --filter ArquiteturaTests` passa e a migration preenche `openai` nos trechos com vetor (teste de migration em banco com 1 trecho vetorizado).

## 3. Provedor por instituição

- [x] 3.1 Criar `ProvedorDeIa.Resolver(instituicaoId)` e `ModelosDeIa`; verificação: testes em que instituição sem linha devolve `https://api.openai.com/v1/`, `gpt-6-luna` e `text-embedding-3-small`, e com Google devolve a base do Google, o modelo escolhido e a chave decifrada.
- [x] 3.2 `Embeddings.Gerar` e `Assistente.Responder`/`ChamarProvedor` usam o `ConfigDeIa` (URL absoluta e `Authorization` por requisição; Google com `max_tokens`, embeddings cortados em 1536 posições e normalizados); o log da chamada ganha `provedor`; verificação: testes de integração com handler falso conferem URL, cabeçalho e corpo para OpenAI e para Google, e que as 2 instituições do cenário de isolamento não se misturam.
- [x] 3.3 `IndexarTrechos`, `FerramentasMcp` e `ComandoAvaliarBusca` resolvem o provedor da instituição; `IndexarTrechos` grava `embedding_provedor`; `BuscarFontes` filtra pelo provedor ativo; verificação: teste com 3 trechos `openai` e provedor `google` ativo, a busca devolve 0 fontes até a indexação gerar vetores `google`.
- [x] 3.5 Com o Google ativo, imagem vai como `image_url`, o PDF com texto vai como parte `text` (texto extraído com `LeitorDePdf`, até 20 000 caracteres) sem parte `file`, e PDF sem texto gera `sem_base` com `anexo_pdf_sem_texto`, sem chamada de chat; com a OpenAI nada muda; verificação: testes de integração com handler falso (imagem: corpo com `image_url`; PDF com texto: corpo com o texto e sem `file`; PDF escaneado: 0 chamadas ao Google; OpenAI: corpo com `file`).
- [x] 3.6 O adaptador do Google envia `reasoning_effort` `minimal` no lugar de `none`; verificação: teste do corpo para o Google com `minimal` e teste do corpo da OpenAI ainda com `none`.
- [x] 3.4 Falha do Google responde `sem_base` sem chamar a OpenAI; verificação: teste com handler falso devolvendo 500 para o Google e que falha se qualquer requisição chegar à OpenAI; o log traz `provedor=google`.

## 4. Rotas

- [x] 4.1 `GET /api/admin/ia` (200; 403 sem permissão; nunca devolve a chave; `trechos` e `indexados`); verificação: testes de integração batendo na rota para cada status e para o progresso 3/2.
- [x] 4.2 `PUT /api/admin/ia` com validação (400), teste da chave (422 para 400, 401 e 403, 502 para falha de rede), cifragem da chave, `VoltarAoPadrao` ao enviar `openai`, e reindexação na mesma transação (zera vetores, `tentativas` e `proxima_tentativa` dos trechos da instituição e só dela); verificação: testes de integração para 200, 400, 403, 422 e 502, e que a chave não aparece no banco em texto puro nem nos logs capturados.

## 5. Tela

- [x] 5.1 Seção "IA" em Integrações (`web/src/administracao/integracoes/`): escolha OpenAI/Google, campo de chave com mostrar/ocultar, modelos, aviso de LGPD e de custo, confirmação antes de salvar, progresso "X de Y trechos indexados"; verificação: `npm --prefix web test` com testes da tela (salvar, erro 422, progresso) e `npm --prefix web exec tsc -- --noEmit` com exit 0.
- [x] 5.2 Celular: a tela em 360×780, 844×390 e com teclado aberto não rola na horizontal, o botão Salvar é alcançável e os alvos têm 44 px; verificação: spec Playwright em `web/e2e/` com os 3 tamanhos e `boundingBox` ≥ 44 px.

## 6. Fechamento

- [x] 6.1 O `AD-089` já está em `openspec/decisoes.md`; atualizar a linha dele se a tarefa 1.1 mudar o adaptador (PDF, `max_tokens`, `minimal`) e a seção Arquitetura do `AGENTS.md` se a regra de `Llm:*` mudar; verificação: `dotnet test Esclari.Api.Tests --filter NomeDoProdutoTests` passa.
- [x] 6.2 Suíte completa e gates; verificação: `dotnet build Esclari.slnx`, `dotnet test Esclari.Api.Tests`, `npm --prefix web test` e `npm --prefix web run build` com exit 0.

## Workflow follow-up

- Verify por agente novo (`/openspec-verify-change` e `spec-reviewer`) com PASS/FAIL por tarefa e uma falha injetada por área.
- `/openspec-archive-change` depois do PASS.
