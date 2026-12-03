# Tasks

Ordem: o bloco 1 (categoria descrita e prompt) fecha sozinho, depois o 2 (indicador), depois o 3 (alternativas e confirmação). Cada bloco termina com `dotnet build Esclari.slnx -v q -nologo`, `dotnet test Esclari.Api.Tests --no-build -v q --nologo`, `npm --prefix web exec tsc -- --noEmit` e `npm --prefix web test` com exit 0.

## 0. Decisão

- [ ] 0.1 Registrar o AD-098 (texto do design, Landing) em `openspec/decisoes.md` com o número livre depois de `git pull`. Prova: `grep -c "AD-098" openspec/decisoes.md` ≥ 1.

## 1. Categoria descrita e prompt

- [ ] 1.1 Migration `CategoriaDescritaEAlternativas` cria `categoria.descricao text null`, `categoria.exemplos text[] not null default '{}'` e `mensagem_conversa.categorias_alternativas bigint[] null`, e nada mais. Prova: o `Up` gerado tem exatamente esses três `AddColumn`; a nova `CategoriaDescritaMigracaoTests` (no molde de `MigracaoTiposTests`) aplica a migration, confere as colunas e os defaults, e desfaz sem erro.
- [ ] 1.2 `Categoria` valida descrição e exemplos como no spec "Descrição e exemplos da categoria": apara, descarta vazios, limita 300 e 5×120, e recusa repetido ignorando caixa, acentos e espaços. Prova: testes unitários em `CategoriaDominioTests` com os 4 cenários do spec, incluindo `["matrícula","matricula"]` → "Exemplo repetido.".
- [ ] 1.3 `POST` e `PUT /api/admin/categorias` aceitam e devolvem `descricao` e `exemplos`; o `PUT` sem os campos os limpa; `GET` lista ambos; os erros vêm em `descricao` e `exemplos` com as mensagens do spec. Prova: testes de integração na nova `CategoriasDescritasTests` (criar com os dois campos e ler; 301 caracteres → 400 `descricao`; 6 exemplos → 400 `exemplos`; PUT sem campos → `descricao: null`, `exemplos: []`).
- [ ] 1.4 O JSON de Categorias do prompt traz `{"id":7,"nome":"Trancamento","descricao":"...","exemplos":["..."]}` para categoria descrita e `{"id":8,"nome":"Financeiro"}` sem chaves vazias; a regra 7 e o exemplo de JSON ficam iguais ao literal do design. Prova: `CorpoDoProvedorTests` e `MensagemSystemDoGoogleTests` comparam o texto exato novo; `Retratos/provedor.txt` é atualizado para esse literal e o teste de retrato passa com a mesma comparação de antes.
- [ ] 1.5 Na aba Categorias, o formulário tem "Descrição (opcional)" (`textarea`, contador até 300) e "Exemplos de pedidos" (`textarea`, um por linha, até 5), e envia `exemplos` como array sem as linhas vazias. A linha da categoria ativa sem descrição mostra o selo "Sem descrição". Prova: em `web/src/administracao/cadastros/formularios.test.tsx`, digitar 2 exemplos e uma linha em branco envia `exemplos` com 2 itens; em `cadastros.test.tsx`, a categoria ativa sem descrição tem o selo e a inativa não tem.

## 2. Indicador "Categoria certa na abertura"

- [ ] 2.1 `CalculoIndicadores` devolve `classificacaoNaAbertura` com `mantida`, `porOrigem` (sempre IA, ALUNO, ARTIGO e PADRAO, nesta ordem) e `maisCorrigidas` (até 5, total desc, nome asc), sobre os chamados criados no período depois de `DosSetores`. Prova: em `IndicadoresCalculoTests`, o cenário 6 IA (2 mudados) + 4 ALUNO → `mantida` 0.8, IA 0.6667, ALUNO 1, ARTIGO/PADRAO 0 e `null`; ida e volta conta como mantido; período vazio → `mantida` `null`; 6 categorias corrigidas → 5 itens.
- [ ] 2.2 `GET /api/indicadores` e a ferramenta MCP `ver_indicadores` trazem `classificacaoNaAbertura`; o filtro `setorId` restringe os chamados contados. Prova: teste de integração em `IndicadoresTests` com um chamado reclassificado em outro setor fora do filtro; outro teste do MCP confere que a chave existe.
- [ ] 2.3 A tela de indicadores mostra o cartão "Categoria certa na abertura" com a porcentagem (ou "—"), a dica "Chamados do período que não precisaram mudar de categoria.", a tabela por origem com os rótulos "IA", "Aluno", "Artigo" e "Padrão", e a lista "Mais corrigidas". Prova: teste em `web/src/indicadores/` com os dados do cenário 2.1 mostra "80%" e "Aluno"; com `mantida: null`, mostra "—".

## 3. Alternativas da IA e confirmação do aluno

- [ ] 3.1 A mensagem do assistente guarda as alternativas filtradas pela regra do spec ("Alternativas da IA"). `"alternativas":"8"` ou ausente → `null`/vazio, e a resposta ao aluno não muda. O log "Chamada ao provedor de IA" ganha `alternativas={N}`. Prova: testes de integração com o LLM falso: `[7,999,8,8,1,9]` com sugerida 7 → `[8,9]`; `"8"` → resposta 200 com o texto normal e nenhuma alternativa.
- [ ] 3.2 `GET /api/conversas/{id}/destino` devolve `opcoes` pela regra "Opções de assunto" (sugerida, alternativas ativas, "Não classificado" com `padrao: true`, ou `[]` com menos de 2 categorias) e calcula `lideranca` com o `categoriaId` informado; um `categoriaId` fora das opções dá 400. Prova: testes de integração "IA em dúvida", "IA sem dúvida", "alternativa desativada some das opções" e "Escolha muda o destino" (fluxo de 8 com liderança → `lideranca: true`).
- [ ] 3.3 `POST /api/conversas/{id}/transferir` com opções exige um `categoriaId` que esteja nelas e cria o chamado nessa categoria com origem `ALUNO`. Sem opções, segue a ordem IA → ARTIGO → PADRAO. Prova: testes de integração "Aluno escolhe uma alternativa" (categoria 8, `ALUNO`, setor do fluxo de 8), "Outro assunto" (Não classificado, `ALUNO`), sem `categoriaId` com opções → 400 sem chamado criado (contagem de chamados igual), "Opção desativada antes da confirmação" → 400, "Sem dúvida" → `IA`.
- [ ] 3.4 Com `opcoes` não vazio, o diálogo "Falar com um atendente?" mostra "Sobre o que é seu pedido?" com um rádio por opção ("Outro assunto" no lugar de "Não classificado"), nenhum marcado. O botão fica desativado até a escolha, a escolha refaz a consulta de destino com `categoriaId` (o rótulo vira "Enviar à liderança" quando for o caso) e a confirmação envia `categoriaId`. Um 400 em `categoriaId` recarrega as opções e mostra a mensagem. Prova: testes em `web/src/assistente/transferencia.test.tsx` para cada um desses comportamentos; sem `opcoes`, o diálogo continua igual ao teste de hoje.
- [ ] 3.5 No navegador (MCP `playwright`), com a API local e o modelo falso do e2e (`E2E_LLM_PORTA`, como em `fluxos-real.spec.ts`) devolvendo alternativas, o diálogo a 360×780 e a 844×390 mostra as opções com alvo de toque ≥ 44 px e o botão de confirmar visível depois de rolar; marcar tocando no texto da opção funciona. Prova: capturas anexadas em `verification.md` e a altura medida dos `label` (`getBoundingClientRect().height >= 44`) registrada.

## 4. Integração

- [ ] 4.1 E2E `web/e2e/classificacao-real.spec.ts`, com o modelo falso de `fluxos-real.spec.ts` devolvendo `alternativas`: o gestor descreve uma categoria; um aluno com conversa em dúvida escolhe "Financeiro"; o chamado aparece na fila do setor de "Financeiro"; nos indicadores, a origem "Aluno" conta 1. Prova: `npm --prefix web run e2e -- classificacao-real` passa contra `docker compose up -d --build`.

## Workflow follow-up

- Verify independente (`spec-reviewer`) com uma falha injetada por área: validação de categoria, prompt, cálculo do indicador, regra das opções e diálogo.
- Archive depois do PASS, com sync de `classificacao-do-pedido` em `openspec/specs/`.
