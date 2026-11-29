# anexos-dos-artigos verification

**Verdict**: FAIL
**Profile**: ui
**Diff range**: e32c02a..552bc05 (provas rodadas no HEAD 1ef9ad5)
**Round**: 1 - full
**Verifier**: independent sub-agent (author != verifier)

Perfil `ui`: o plano tem `## Observable` com as linhas de celular (360×780, 844×390, teclado aberto, toque). O `checks.md` não declara `Profile:`.

## Binding sources

| Source | Opened | Contradiction | Uncovered |
| --- | --- | --- | --- |
| nenhuma fonte marcada como binding no plano; `## Sources` cita AD-012, AD-021, AD-069 e o pedido do dono | AD-012/AD-021 lidos em `.specs/STATE.md:18,27` | none | - |

Comparação estreita: AD-012 diz que o aluno não vê o artigo e que toda URL é conferida contra os links do artigo. O plano trata disso (linha "AD-012" do Impact; door 3 só serve Documento ligado a artigo `ATIVO`), e o código segue: `BaixarArquivoDoDocumento.cs` exige `v.Artigo!.Estado == EstadosArtigo.Ativo && v.Links.Contains(referencia)`. Nenhuma contradição. Não há mock de tela, então a composição da tela é coberta só pelos ACs 5–12 e 21–24.

## Checks

| Check | Claim | Proof run | Evidence | Result |
| --- | --- | --- | --- | --- |
| C1 | Link de terceiros em `POST`/`PUT /api/admin/artigos`: `400` com `errors.links` na frase do plano e nada gravado | `dotnet test Esclari.Api.Tests --no-build --filter "...ArquivosDosArtigosTests|...LinksDeTerceirosTests|...CargaValidacaoTests.Um_caso_por_motivo|...RetratoTests.Tabela_de_rotas..."` exit 0, 24/24 | `Esclari.Api.Tests/ArquivosDosArtigosTests.cs:68` - `Assert.Equal([BadRequest, Created, BadRequest], [criar, ok, alterar])`; `:70-71` - `errors.links[0] == "Arquivo hospedado fora do Esclari não é aceito: {link}. Anexe o PDF com \"Anexar PDF\"."`; `:72-73` - `Artigos.CountAsync() == 1`, `VersoesArtigo.CountAsync() == 1` | PASS |
| C2 | Regra da door 2: domínios com subdomínio, extensões em qualquer host, sem falso positivo em `notdropbox.com` | mesmo lote | `ArquivosDosArtigosTests.cs:22` - `Assert.True(LinksDeArtigo.DeTerceiros(link))` sobre 8 casos (drive, docs, www.dropbox, univag.sharepoint.com, 1drv.ms, we.tl, `.PDF`, `.xlsx?v=2`); `:30` - `Assert.False(...)` sobre `notdropbox.com/x` | PASS |
| C3 | `univag.edu.br/estagio`, `docs.google.com/forms/...` e `portal.univag.edu.br/aluno?id=3` aceitos | mesmo lote | `ArquivosDosArtigosTests.cs:84` - `Assert.Equal(HttpStatusCode.Created, r.StatusCode)` com forms e portal; `:30` - `Assert.False(DeTerceiros)` com os três; `:68` - `Created` para `univag.edu.br/estagio` | PASS |
| C4 | `documento:{id}` inexistente ou arquivado: `400` com a frase do plano | mesmo lote | `ArquivosDosArtigosTests.cs:99-100` - `BadRequest` e `errors.links[0] == "O PDF anexado não existe mais. Remova-o e anexe de novo."` para `999_999` e para o arquivado | PASS |
| C5 | Carga com link de terceiros: erro `artigos[i].links[j]: arquivo hospedado fora do Esclari; ...` | mesmo lote | `Esclari.Api.Tests/CargaValidacaoTests.cs:49` - caso esperado `["artigos[0].links[1]: arquivo hospedado fora do Esclari; envie o PDF em Documentos depois da implantação"]`, verificado por `Assert.True(esperado.SequenceEqual(Erros(arquivo)))` | PASS |
| C6 | "Anexar PDF" (`accept` PDF), envio com título e categoria, item "PDF · título" removível, "Enviando PDF…" com botões desabilitados, aviso sem título/categoria, mensagem de `errors.arquivo`, `documento:{id}` depois dos links, item fora do campo | `npm --prefix web test -- src/conhecimento/anexos.test.tsx --reporter=verbose` exit 0, 7/7 | `web/src/conhecimento/anexos.test.tsx:53` accept; `:58` corpo `[titulo, categoriaId, arquivo.name]`; `:56,37-38` item e "Remover PDF"; `:72-74` "Enviando PDF…" + `toBeDisabled()` nos dois; `:87-88` aviso e nenhum POST; `:98-99` mensagem e sem item; `:61` links `['https://univag.edu.br/estagio', 'documento:77']`; `:35-36` campo só com a URL e item à parte | PASS |
| C7 | `BuscarFontes.Buscar` entrega `{UrlBase}/api/documentos/{id}/arquivo` e descarta terceiros e arquivado | mesmo lote .NET | `ArquivosDosArtigosTests.cs:175` - `Assert.Equal([$"{Url}/api/documentos/{ativo}/arquivo", "https://univag.edu.br/estagio"], doArtigo.Links)` com arquivado, dropbox `.pdf` e drive na entrada | PASS |
| C8 | `GET /api/documentos/{id}/arquivo`: `200` PDF só com artigo `ATIVO`; `404` solto, arquivado, outra instituição, artigo arquivado; `401` sem sessão | mesmo lote | `ArquivosDosArtigosTests.cs:119-122` - `NotFound` antes de ativar, `OK`, `application/pdf`, bytes `%PDF`; `:124` - `NotFound` após arquivar o artigo; `:144-145` - `[NotFound, NotFound, Unauthorized]` e `detail == "Documento não encontrado."`; `:158` - `NotFound` de outra instituição | PASS |
| C9 | `arquivoExterno` na lista, selo e aviso no editor | ambos os lotes | `ArquivosDosArtigosTests.cs:188` - `Assert.Equal((false, true), (marcas[limpo.Id], marcas[antigo.Id]))`; `anexos.test.tsx:117-118` selo só na linha marcada; `:107` - texto "Troque https://dropbox.com/s/x.pdf por um PDF anexado; ..." | PASS |
| C10 | Rota nova autenticada, sem limite próprio | mesmo lote .NET | `Esclari.Api.Tests/Retratos/rotas.txt:50` - `GET /api/documentos/{id:long}/arquivo anonimo=False autorizacao=True limite=-`; `RetratoTests.cs:51` - `Assert.Equal(File.ReadAllLines(Retrato("rotas.txt"))..., viva...)` | PASS |
| C11 | Celular 360×780, 844×390, 360×420 e alvos de 44 px | não rodado (e2e fica com o orquestrador) | PENDENTE E2E: nenhum teste e2e existe. `rg -n -i "anexar pdf|documento:|Remover PDF" web/e2e` não acha nada; `web/e2e/anexos.spec.ts` testa anexos do chat (`:64`, `:128`), não o editor de artigos; `artigo-do-chamado.spec.ts` é outra tela. Auditoria estática só do AC 24: `web/src/conhecimento/Artigos.tsx:153` `h-11` em "Anexar PDF" e `:169` `size-11` em "Remover PDF" (44 px no Tailwind). ACs 21–23 sem prova | FAIL |

## Coverage

Recalculada a partir do plano (Surface, Landing, Criteria). Não há migration (o plano diz "Não há tabela"; o diff não toca `Dados/Migracoes/`).

| Set (size) | Recomputed from | Member -> proof | Unproven |
| --- | --- | --- | --- |
| statuses de `GET /api/documentos/{id}/arquivo` (3) | Surface | 200 C8 `:120`; 401 C8 `:144`; 404 C8 `:119,124,144,158` | - |
| motivos de `404` da door 3 / AC 16 (5) | Landing door 3 e AC 16 | inexistente/solto C8 `:144`; outra instituição C8 `:158`; Documento arquivado C8 `:144`; artigo não `ATIVO` C8 `:119,124`; Documento vencido: nenhum teste (`rg -n "vencid|ValidoAte" Esclari.Api.Tests/ArquivosDosArtigosTests.cs` sem resultado) | Documento vencido (AC 16, door 3) |
| filtro do prompt/MCP AC 14 (3) | AC 14 | link de terceiros C7; Documento arquivado C7; Documento vencido: nenhum teste | Documento vencido (AC 14) |
| statuses de `GET /api/admin/artigos` (3) | Surface | 200 C9 `:188`; 401/403 sem mudança, prova existente `AutorizacaoPorFuncaoTests.cs:151` (fora do diff, não rodada aqui) | - |
| rotas que ganham `400` em `links` (3) | Surface linha 3 e AC 1 | `POST /api/admin/artigos` C1 `:68`; `PUT /api/admin/artigos/{id}` C1 `:68`; `POST /api/chamados/{numero}/artigo`: nenhum teste, apesar do nome `Link_de_terceiros_400_nas_tres_rotas_sem_gravar` (o corpo só chama duas rotas) | `POST /api/chamados/{numero}/artigo` 400 |
| doors do Landing (3) | Landing | door 1 `documento:{id}` gravado e expandido na leitura: C6 `anexos.test.tsx:61` + C7 `:175`; door 2: C2; door 3: C8 + C10 | - |
| estados da tela (Observable) | Observable | loading AC 7: texto e botões `anexos.test.tsx:72-74`, mas a região `aria-live="polite"` não é verificada (existe em `Artigos.tsx:157`); erro AC 8/9: C6; layout 360×780, 844×390, teclado: nenhum teste; toque AC 24: só auditoria estática | AC 7 `aria-live`; AC 21; AC 22; AC 23 |

## Test policy rows

O `checks.md` não traz seção `Test policy`; a convenção do `AGENTS.md` decide (integração bate na rota HTTP, regra de domínio com teste unitário). Atendida: C1, C3, C4, C8, C9 batem na rota; C2 é unitário sobre `LinksDeArtigo`; C7 chama `BuscarFontes.Buscar` direto, que é a função usada pelo prompt e pelo MCP.

## Faults injected

Num worktree de rascunho em HEAD, com a junction de `node_modules`. As duas falhas .NET foram compiladas juntas porque atingem asserções diferentes; os testes que caíram mostram qual falha cada um pegou.

| Mutation | Location | Killed |
| --- | --- | --- |
| subdomínio sem o ponto: `host.EndsWith("." + d)` -> `host.EndsWith(d)` | `Esclari.Api/Dados/Artigos/LinksDeArtigo.cs:25` | yes - `Aceita_pagina_e_formulario(notdropbox.com/x)` falhou |
| download sem exigir artigo ativo: `ligado = true` | `Esclari.Api/Conhecimento/Documentos/BaixarArquivoDoDocumento.cs:22` | yes - `Artigo_com_pdf_grava_a_referencia...` e `Download_404_de_documento_solto...` falharam |
| "Salvar" não desabilita durante o envio: `desabilitado={enviandoPdf}` -> `desabilitado={false}` | `web/src/conhecimento/Artigos.tsx:292` | yes - `durante o envio mostra "Enviando PDF…"...` falhou em `toBeDisabled()` |

Depois do teste, a junction e o worktree foram removidos e `git status --porcelain` da árvore real foi conferido. As únicas linhas novas são `verification.md` de outras features, gravados pelos verificadores que rodam em paralelo.

## Findings

1. C11 (ACs 21–24): não existe teste e2e para o editor de artigos no celular. Os ACs 21–23 não têm prova; o AC 24 só tem auditoria estática (`h-11`/`size-11`).
2. Coverage: o `400` de link de terceiros em `POST /api/chamados/{numero}/artigo` (AC 1, linha 3 do Surface) não tem teste. O nome do teste diz "tres rotas", mas o corpo exercita duas. O código passa pelo `ValidacaoDeArtigo` (`CriarArtigoDoChamado.cs:4`), mas isso não está provado.
3. Coverage: "Documento vencido" (ACs 14 e 16, door 3) não tem teste no download nem no filtro do prompt; o código tem `ValidoAte >= hoje` nos dois lugares (`BaixarArquivoDoDocumento.cs`, `BuscarFontes.cs`).
4. Precision gap, AC 7: a região `aria-live="polite"` não é verificada (só o texto).
5. Precision gap, AC 5: o plano fixa `accept=".pdf"`; o código e o teste usam `.pdf,application/pdf`.
6. Formato: o `checks.md` não segue a skill. Falta `Profile:`, `## Coverage` e `## Swept`, e os checks estão em tabela. Os checks aprovados foram verificados como estão.

## Gate

`dotnet test Esclari.Api.Tests --no-build --filter "FullyQualifiedName~ArquivosDosArtigosTests|FullyQualifiedName~LinksDeTerceirosTests|FullyQualifiedName~CargaValidacaoTests.Um_caso_por_motivo|FullyQualifiedName~RetratoTests.Tabela_de_rotas_sem_regras_e_com_as_rotas_do_plano"` - 24 passed, 0 failed
`npm --prefix web test -- src/conhecimento/anexos.test.tsx` - 7 passed, 0 failed
