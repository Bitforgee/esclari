# Triagem por fluxo verification

**Verdict**: FAIL
**Profile**: ui
**Diff range**: 1fc30ef..aa00898 (provas rodadas no HEAD 1ef9ad5)
**Round**: 1 - full
**Verifier**: independent sub-agent (author != verifier)

Perfil `ui`: o plano declara `Profile ui` e tem `## Observable` com as linhas de celular. O `checks.md` não traz linha `Profile:`, nem `## Coverage` nem `## Swept`, e os checks estão em tabela, fora do formato da skill (achado de formato; os checks aprovados foram verificados como estão).

## Binding sources

| Source | Opened | Contradiction | Uncovered |
| --- | --- | --- | --- |
| plano: nenhuma fonte marcada como binding; `Sources` cita o relato do dono (25/11), a decisão "Triagem vira fluxo" (AD-079) e AD-041/AD-042 | sim: AD-041, AD-042 e AD-079 em `.specs/STATE.md:47-48,86` | nenhuma: os checks não contradizem "a mais específica vence" (AD-041) nem o aviso da liderança (AD-042) | - (a falta de prova do aviso AC 7 aparece em C10 e na Coverage) |

## Checks

| Check | Claim | Proof run | Evidence | Result |
| --- | --- | --- | --- | --- |
| C1 | o fluxo de "Não classificado" do semestre vence; categoria comum sem fluxo segue o fluxo de "Não classificado" e grava versão e etapa | `dotnet test Esclari.Api.Tests --no-build --filter "...NaoClassificadoTests..."` exit 0 (41/41); `Fluxo_do_semestre_vence_e_o_geral_segue_como_destino_final` e `Categoria_sem_fluxo_segue_o_fluxo_de_nao_classificado_e_grava_a_rota` Aprovado | `Esclari.Api.Tests/NaoClassificadoTests.cs:55-56` - `Assert.Equal("Secretaria", ...AlunoDe(m, 3))` / `Assert.Equal("Triagem", ...AlunoDe(m, 5))`; `:68-70` - `Assert.Equal("Financeiro", setor)`, `SingleAsync(c => c.CategoriaId == m.Duvida.Id)`, `Assert.Equal((1, true), (chamado.EtapaOrdem, chamado.VersaoFluxoId is not null))`. Lacuna de precisão: o AC 1 manda gravar fluxo, versão e etapa, mas o teste do semestre só confere o nome do setor; a ordem semestre > curso só é provada contra o geral; não se confere que `VersaoFluxoId` é a versão do fluxo de "Não classificado" | PASS |
| C2 | fluxo sem etapa resolvida cai no geral; geral sem etapa resolvida usa o setor da última etapa, sem fluxo gravado | o mesmo lote; `Fluxo_de_nao_classificado_sem_etapa_resolvida_cai_no_geral` e `Geral_sem_etapa_resolvida_usa_o_setor_da_ultima_etapa` Aprovado | `NaoClassificadoTests.cs:79` - `Assert.Equal("Triagem", await Direto(...))`; `:92` - `Assert.Equal("Secretaria", setor)`; `:94` - `Assert.Equal((null, null), (chamado.VersaoFluxoId, chamado.EtapaOrdem))` | PASS |
| C3 | `POST /fluxos` aceita "Não classificado"; repetido dá `409`; rascunho do geral que não termina em setor dá `400` com `errors.etapas`; o de curso é aceito | o mesmo lote; `Gestor_cria_fluxo_de_nao_classificado_e_so_o_geral_exige_setor_no_fim` Aprovado | `NaoClassificadoTests.cs:111-112` - `Assert.Equal([Created, Conflict, OK, BadRequest], [criado, repetido, doSemestre, doGeral])`; `:113` - `errors.etapas[0] == "O fluxo geral de \"Não classificado\" precisa terminar num setor."`. Lacunas de precisão: o "não gravar o rascunho" do AC 11 não é afirmado; o 409 não confere a mensagem do AC 10; "de curso" é provado num fluxo de semestre | PASS |
| C4 | simulação sem etapa resolvida mostra o destino final | o mesmo lote; `Simulacao_sem_etapa_resolvida_mostra_o_destino_final` Aprovado | `NaoClassificadoTests.cs:136` - `Assert.Equal("Triagem", (await r.Json()).GetProperty("inicial").GetString())` | PASS |
| C5 | setores sem `triagem` na resposta e o campo ignorado no corpo | o mesmo lote; `CadastroTests.Setor_ignora_triagem_no_corpo_e_nao_devolve_o_campo` e `RetratoTests.Corpos_de_sucesso_iguais_aos_da_base` Aprovado | `Esclari.Api.Tests/AdminTests.cs:484` - `Assert.Equal([Created, OK], ...)` com `triagem = true/false` no corpo; `:485-486` - `Assert.False(... .TryGetProperty("triagem", out _))`; GET: `Esclari.Api.Tests/Retratos/sucessos.txt:5` sem `triagem`. Auditoria do AC 17 com `rg -n "não pode ser uma liderança\|exatamente um setor de triagem\|\.Triagem\b" Esclari.Api` (fora de Migracoes): 0 ocorrências | PASS |
| C6 | setor do fluxo geral não desativa (`409`) | o mesmo lote; `Setor_do_fluxo_geral_nao_desativa` Aprovado | `NaoClassificadoTests.cs:124` - `Assert.Equal(HttpStatusCode.Conflict, r.StatusCode)`. Lacuna de precisão: a "mensagem existente" do AC 18 não é conferida | PASS |
| C7 | instituição criada pelo console ou pela CLI tem o fluxo geral v1 com o setor Triagem | o mesmo lote; `PlataformaTests.Criar_instituicao_201_com_tipos_e_gestor` e `InstituicaoComandoTests.Criar_valido_sai_0` Aprovado | `Esclari.Api.Tests/PlataformaTests.cs:166` - `Assert.Equal(("Triagem", 1, setor.Id), (setor.Nome, geral.Vigente!.Numero, geral.Vigente.Etapas.Single().SetorId))`; `Esclari.Api.Tests/InstituicaoComandoTests.cs:61` - `Assert.Equal((1, setor.Id), (geral.Vigente!.Numero, ...SetorId))` | PASS |
| C8 | a migration cria o fluxo geral, remove a coluna e o índice e mantém o chamado | o mesmo lote; `TriagemViraFluxoMigracaoTests.Cria_o_fluxo_geral_com_o_setor_de_triagem_e_remove_a_marca` Aprovado | `NaoClassificadoTests.cs:188` - `Assert.Equal(["1,true,1,SETOR,1"], ...)`; `:192` - coluna `setor.triagem` ausente; `:193` - `to_regclass('public.ux_setor_triagem')` nulo; `:194` - `Assert.Equal(["1,true,true"], ...)` (setor 1, versão e etapa nulas mantidas). Fica sem prova: AC 23, o ramo `NOT EXISTS` (instituição que já tem fluxo geral) e o `Down` (ver Coverage) | PASS |
| C9 | aba Fluxos com "Destino final" e a frase nova; aba Setores sem a marca | `npm --prefix web test -- fluxos.test.tsx cadastros.test.tsx textos.test.tsx admin.test.tsx` exit 0 (34/34; verbose lista `o fluxo geral de Não classificado traz o selo Destino final`, `estado vazio`, `cada aba lista...`, `editar setor grava nome e ativo`, `setor e categoria novos nascem ativos`, `listas de destino sem lideranças`, `textos Cadastros`) | `web/src/administracao/cadastros/fluxos.test.tsx:56` - `expect(new Set(painel.getAllByText('Destino final').map((x) => x.closest('tr'))).size).toBe(1)`, que só conta linhas e não diz qual linha é: o mutante que põe o selo na linha do semestre SOBREVIVEU (Faults). Resto: `fluxos.test.tsx:165` (frase do vazio), `:78` (opção "Não classificado"), `cadastros.test.tsx:54` (`[['Triagem'], ['Financeiro'], ['Antigo','Inativo']]`, sem o selo), `:71`, `:84` (`queryByLabelText(/Setor de triagem/)` ausente), `:223` (opção vazia "Sem coordenação (segue o fluxo de Não classificado)") | FAIL |
| C10 | liderança como 1ª etapa de "Não classificado", atendimento direto, aviso e subida | nenhum: o checks.md diz "coberto pelas provas existentes; sem teste novo" | não há teste: `rg -n "LiderancaSemestre\|LIDERANCA" Esclari.Api.Tests/NaoClassificadoTests.cs` dá 0. Nenhum teste do diff abre chamado com liderança num fluxo de "Não classificado", nem sobe dele, nem chama `/destino` para ele. O mutante que ignora `comLideranca` no passo (b) SOBREVIVEU a 179 testes de Fluxo*, Lideranca*, Transferencia*, AtendimentoDireto*, CadastroTests e NaoClassificado* (Faults) | FAIL |
| C11 | 360×780 e 844×390 | não rodado (e2e fica com o orquestrador) | PENDENTE E2E: `web/e2e/arranjo.spec.ts` / `sem rolagem horizontal` (só cobre Cadastros na aba padrão Setores, em 360×800) e `web/e2e/ux.spec.ts` / `linha inteira de Cadastros é o alvo de 48 px` (AC 25, em 390 e 1280). Nenhum teste e2e abre a aba Fluxos com o selo "Destino final" em 360×780 ou 844×390 (`rg -n "Destino final" web/e2e`: 0). Isso é achado. O selo "Triagem" esperado em `web/e2e/arranjo.spec.ts:1027` (`['/univag/cadastros', 'Secretaria', ['Detalhe'], 'Triagem']`, mock com `triagem: true` em `:1021`) ficou desatualizado: a feature removeu esse selo (`LinhasDosCadastros.tsx` `selosDoSetor`), então o teste `colunas largas somem no estreito` deve falhar. `arranjo.spec.ts:598` (`Cadastros: detalhe pequeno embaixo do nome`) usa o mesmo mock e depende de um detalhe que agora fica vazio; provavelmente falha também | PENDENTE E2E |

## Coverage

Recalculado a partir do plano (`Surface`, `Landing`, Criteria), porque o `checks.md` não tem `## Coverage`.

| Set (size) | Recomputed from | Member -> proof | Unproven |
| --- | --- | --- | --- |
| `GET /api/admin/setores` (200, 401, 403) | plano `Surface` | 200: C5 (`sucessos.txt:5`); 403: `RetratoTests.Admin_403_com_detail_em_toda_rota_admin` (existente, rodou e passou); 401: sem linha | 401 |
| `POST /api/admin/setores` (201, 400, 401, 403, 409) | plano `Surface` | 201: C5; 403: Retrato existente; 400, 401, 409: nenhum check | 400, 401, 409 |
| `PUT /api/admin/setores/{id}` (200, 400, 401, 403, 404, 409) | plano `Surface` | 200: C5; 409: C6; 403: Retrato existente; 400, 401, 404: nenhum check | 400, 401, 404 |
| `POST /api/admin/fluxos` (201, 400, 401, 403, 409) | plano `Surface` | 201 e 409: C3; 403: Retrato existente; 400 (`categoriaId` inexistente, texto novo "Escolha uma categoria da instituição.") e 401: nenhum check | 400, 401 |
| `PUT /api/admin/fluxos/{id}/rascunho` (200, 400, 401, 403, 404) | plano `Surface` | 200 e 400 novo: C3; 403: Retrato existente; 401, 404: nenhum check | 401, 404 |
| Landing doors (4) | plano `Landing` | door 1: C8 cobre o `Up` sem o ramo `NOT EXISTS`, e o `Down` não tem prova; door 2 (a-d): C1 (a, b), C2 (c, d), mas o (b) com liderança e `comLideranca` não tem prova (mutante vivo); door 3: C3 (mutante morto); door 4: C5 | door 1 `Down`; door 1 idempotência (`NOT EXISTS`); door 2 (b) com `comLideranca` |
| Critérios de aceite (25) | plano `Criteria` | 1, 3: C1; 4, 5: C2; 9-12: C3; 13: C4; 16, 17: C5; 18: C6; 20: C7; 21, 22: C8; 15, 19: C9; 14: C9 sem prova da linha (mutante vivo) | 2, 6, 7, 8 (C10 sem teste); 14 (linha do selo); 23 (nenhum teste abre chamado depois da migration); 24, 25 (e2e pendente) |

## Test policy rows

O `checks.md` não tem a seção `Test policy`. Vale a convenção do `AGENTS.md`: teste de integração bate na rota HTTP, e as provas de C1 a C8 fazem isso.

## Faults injected

Worktree de rascunho em `HEAD` (`git worktree add .../scratchpad/wt-triagem HEAD`), com junction para `web/node_modules`. Os três mutantes foram aplicados juntos, em superfícies separadas, e cada falha foi atribuída pelo nome do teste. Na árvore real o `git status --porcelain` era `?? docs/pitch/` no começo. No fim aparecem também quatro `verification.md` de outras features, escritos pelos verificadores em paralelo. Nenhum arquivo desta verificação mudou na árvore real, fora este relatório.

| Mutation | Location | Killed |
| --- | --- | --- |
| desliga a regra "geral termina em setor" (`geralDeNaoClassificado &&` -> `false && geralDeNaoClassificado &&`) | `Esclari.Api/Dados/Fluxos/Fluxo.cs:44` | yes - `NaoClassificadoTests.Gestor_cria_fluxo_de_nao_classificado_e_so_o_geral_exige_setor_no_fim` falhou (178/179 aprovados) |
| passo (b) ignora o atendimento direto (`Proximo(escolhido..., comLideranca)` -> `Proximo(escolhido..., true)`) | `Esclari.Api/Chamados/Consulta/ConsultasDeFluxo.cs:49` | no - 179/179 aprovados (Fluxo*, Lideranca*, Transferencia*, AtendimentoDireto*, CadastroTests, NaoClassificado*) |
| selo "Destino final" na linha errada (`!f.cursoId && !f.semestre` -> `!!f.cursoId && !!f.semestre`) | `web/src/administracao/LinhasDosCadastros.tsx:48` | no - `fluxos.test.tsx` e `cadastros.test.tsx`: 21/21 aprovados |

## Gate

`dotnet test Esclari.Api.Tests --no-build --filter "FullyQualifiedName~NaoClassificadoTests|FullyQualifiedName~TriagemViraFluxoMigracaoTests|FullyQualifiedName~CadastroTests.Setor_ignora_triagem|FullyQualifiedName~PlataformaTests.Criar_instituicao_201|FullyQualifiedName~InstituicaoComandoTests.Criar_valido_sai_0|FullyQualifiedName~RetratoTests|FullyQualifiedName~FluxoSubirTests|FullyQualifiedName~FluxoRoteamentoTests|FullyQualifiedName~SetorDominioTests"` - 41 passed, 0 failed

`npm --prefix web test -- src/administracao/cadastros/fluxos.test.tsx src/administracao/cadastros/cadastros.test.tsx src/administracao/cadastros/textos.test.tsx src/administracao/cadastros/admin.test.tsx` - 34 passed, 0 failed

## Ranked gaps

1. C10 (AC 2, 6, 7, 8) não tem teste: liderança como primeira etapa de "Não classificado", atendimento direto pulando a liderança, aviso do `/destino` e subida. O mutante em `ConsultasDeFluxo.cs:49` sobreviveu.
2. C9 / AC 14: `fluxos.test.tsx:56` não diz em qual linha está o selo "Destino final". O mutante que troca a linha sobreviveu.
3. C11 / AC 24, 25: nenhum e2e cobre a aba Fluxos em 360×780 ou 844×390. Os testes de `arranjo.spec.ts:1027` e `:598` ficaram desatualizados com o fim do selo "Triagem".
4. AC 23 e door 1: nenhum teste abre chamado depois da migration, nem prova a idempotência (`NOT EXISTS`) ou o `Down`.
5. Lacunas de precisão: AC 11 ("não gravar o rascunho"), a mensagem do 409 nos AC 10 e 18, e o fluxo/versão gravados no AC 1.
6. Formato: o `checks.md` não tem `Profile:`, `## Coverage` nem `## Swept`, e os checks estão em tabela. Statuses 400, 401 e 404 do `Surface` ficaram sem linha.

## Lessons (para quem tiver a skill registrar)

- Asserção de selo por contagem (`Set(...closest('tr')).size === 1`) não prova em qual linha ele está; ancore pela linha (`within(linhaDoGeral)`).
- Check cuja prova é "coberto pelas provas existentes" num caminho novo (passo (b) de `Rotear`) não é prova; o mutante de `comLideranca` sobreviveu.
