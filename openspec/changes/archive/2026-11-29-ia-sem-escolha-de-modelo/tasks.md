# Tasks

## 1. Domínio e dados

- [x] 1.1 `ConfiguracaoIa.Ativar(provedor, chaveProtegida, agora)` sem modelos e sem as propriedades `Modelo`/`ModeloEmbeddings`; `VoltarAoPadrao` deixa `ChaveProtegida` nula e `Provedor` `openai`; verificação: `dotnet test Esclari.Api.Tests --filter ConfiguracaoIaDominioTests` passa, com o teste `Ativar_grava_provedor_e_chave` conferindo `["google", "protegida"]`.
- [x] 1.2 Migration `RemoverModelosDaConfiguracaoIa` removendo `modelo` e `modelo_embeddings` de `configuracao_ia`; verificação: `dotnet test Esclari.Api.Tests --filter "MigracaoTiposTests|MapeamentoTests"` passa e um teste consulta `information_schema.columns` provando que as duas colunas não existem e `chave_protegida` existe.

## 2. Modelos fixos

- [x] 2.1 `ModelosDeIa` fica só com as 4 constantes de padrão; `ProvedorDeIa.De` usa `gemini-3.1-flash-lite` e `gemini-embedding-001` para o Google; verificação: `dotnet test Esclari.Api.Tests --filter ProvedorDeIaTests` passa com o teste `Com_google_devolve_a_base_do_google_os_modelos_fixos_e_a_chave_decifrada` esperando `("google", BaseGoogle, "chave-da-instituicao", "gemini-3.1-flash-lite", "gemini-embedding-001")`.

## 3. Rotas

- [x] 3.1 `GET /api/admin/ia` devolve `modelos` (`openai`: `gpt-6-luna`/`text-embedding-3-small`; `google`: `gemini-3.1-flash-lite`/`gemini-embedding-001`) e não devolve `modelo`, `modeloEmbeddings`, `modelosPermitidos` nem `padraoDaPlataforma`; verificação: `dotnet test Esclari.Api.Tests --filter IaAdminTests` com teste que confere esses valores e a ausência dos 4 campos.
- [x] 3.2 `PUT /api/admin/ia` com `modelo` `gemini-3.6-flash` e `modeloEmbeddings` `text-embedding-3-small` responde 200 e a pergunta seguinte do aluno chama o chat com `gemini-3.1-flash-lite` e os embeddings com `gemini-embedding-001`; verificação: teste de integração com handler falso conferindo o corpo das duas chamadas.
- [x] 3.3 `PUT` com `provedor` `google` e chave nova, com o Google já ativo e 3 trechos indexados, responde 200, grava a chave nova e mantém os 3 trechos com `embedding` não nulo; verificação: teste de integração em `IaAdminTests` conferindo `indexados` `3` antes e depois.
- [x] 3.4 `PUT` de `openai` para `google` (e de volta) continua zerando os vetores e reindexando; chave vazia, acima de 200 caracteres, ausente sem chave guardada, 422 e 502 seguem iguais; verificação: `dotnet test Esclari.Api.Tests --filter "IaAdminTests|ArquiteturaTests"` passa; os testes de `modelo` fora da lista saem porque o campo deixou de existir, sem enfraquecer nem pular nenhum outro.

## 4. Tela

- [x] 4.1 Cartões de provedor em `Ia.tsx`: OpenAI "padrão da plataforma" com a linha "Modelos usados: chat gpt-6-luna, busca text-embedding-3-small"; Google com "Modelos usados: chat gemini-3.1-flash-lite, busca gemini-embedding-001"; sem "Modelo do chat" nem "Modelo da busca (embeddings)" em nenhum estado; verificação: `npm --prefix web test -- ia.test` com testes que escolhem o Google e conferem a ausência dos dois rótulos, a presença das linhas "Modelos usados" e do campo da chave.
- [x] 4.2 Com o Google já ativo e chave guardada, a tela mostra "Chave guardada" e "Trocar a chave"; salvar com chave nova envia `{ provedor: 'google', chave: '<nova>' }` sem `modelo` nem `modeloEmbeddings`, e a confirmação diz "A nova chave passa a valer na próxima mensagem dos alunos."; trocar de provedor mantém o texto de reindexação; verificação: `npm --prefix web test -- ia.test` conferindo o corpo do `PUT` e os dois textos.
- [x] 4.3 Celular: 360×780, 844×390 e com teclado aberto sem rolagem horizontal; cartões, botão mostrar/ocultar e Salvar com `boundingBox` ≥ 44 px; verificação: `npm --prefix web run e2e -- ia.spec` (API simulada, com `modelos` no lugar dos campos antigos) com exit 0.
- [x] 4.4 Conferir a tela no navegador (MCP `playwright`) em 360×780 e em desktop antes de dizer "pronto"; verificação: capturas em `capturas/` da change (`ia-desktop-*.png`, `ia-celular-*.png`).

## 5. Fechamento

- [x] 5.1 Novo `AD-090` em `openspec/decisoes.md` (próximo número depois de `git pull`) e a linha do AD-089 anotada com "modelos fixos desde AD-090"; verificação: `grep -n "AD-090" openspec/decisoes.md` mostra a linha e `openspec validate ia-sem-escolha-de-modelo` sai com exit 0.
- [x] 5.2 Suíte completa e gates; verificação: `dotnet build Esclari.slnx -v q -nologo`, `dotnet test Esclari.Api.Tests --no-build -v q --nologo`, `npm --prefix web exec tsc -- --noEmit`, `npm --prefix web test` e `npm --prefix web run build` todos com exit 0.

## Workflow follow-up

- Verify por agente novo (`spec-reviewer`, `/openspec-verify-change`) com PASS/FAIL por tarefa e uma falha injetada por área testada.
- `/openspec-archive-change` depois do PASS.
