# Checks: anexos-dos-artigos

Profile: ui
Plan: `.specs/features/anexos-dos-artigos/plan.md`

## Intent

Base `e32c02a`. Plano aprovado pelo dono em 25/11 (AD-085).

## Checks

**C1** - Link de terceiros em `POST`/`PUT /api/admin/artigos`: `400` com `errors.links` na frase do plano e nada gravado (AC 1)
Proof: `dotnet test Esclari.Api.Tests --filter "FullyQualifiedName~ArquivosDosArtigosTests"` exit 0 (`Link_de_terceiros_400_nas_tres_rotas_sem_gravar`)

**C2** - A regra da door 2: domínios (com subdomínio), extensões em qualquer host, sem falso positivo em `notdropbox.com` (AC 1)
Proof: `dotnet test Esclari.Api.Tests --filter "FullyQualifiedName~LinksDeTerceirosTests"`

**C3** - `univag.edu.br/estagio`, `docs.google.com/forms/...` e `portal.univag.edu.br/aluno?id=3` continuam aceitos (AC 2)
Proof: `dotnet test Esclari.Api.Tests --filter "FullyQualifiedName~Formulario_e_pagina_continuam_aceitos|FullyQualifiedName~LinksDeTerceirosTests.Aceita_pagina_e_formulario"`

**C4** - `documento:{id}` inexistente ou arquivado: `400` "O PDF anexado não existe mais. Remova-o e anexe de novo." (AC 3)
Proof: `dotnet test Esclari.Api.Tests --filter "FullyQualifiedName~Documento_inexistente_ou_arquivado_400"`

**C5** - Carga com link de terceiros: erro `artigos[i].links[j]: arquivo hospedado fora do Esclari; ...` (AC 4)
Proof: `dotnet test Esclari.Api.Tests --filter "FullyQualifiedName~CargaValidacaoTests.Um_caso_por_motivo"`

**C6** - "Anexar PDF" (`accept` PDF), envio com título e categoria, item "PDF · título" removível, "Enviando PDF…" com botões desabilitados, aviso sem título ou categoria, mensagem de `errors.arquivo`, `documento:{id}` depois dos links ao salvar, item fora do campo de links (AC 5–12)
Proof: `npm --prefix web test -- anexos` exit 0

**C7** - `BuscarFontes.Buscar` entrega `{UrlBase}/api/documentos/{id}/arquivo`, e descarta link de terceiros e documento arquivado (o MCP usa a mesma função) (AC 13, 14)
Proof: `dotnet test Esclari.Api.Tests --filter "FullyQualifiedName~Prompt_e_mcp_recebem_o_link_do_esclari_e_nunca_o_de_terceiros_nem_o_arquivado"`

**C8** - `GET /api/documentos/{id}/arquivo`: `200` PDF só com artigo `ATIVO` na versão atual; `404` para documento solto, arquivado, de outra instituição ou artigo arquivado; `401` sem sessão (AC 15, 16, 17)
Proof: `dotnet test Esclari.Api.Tests --filter "FullyQualifiedName~Artigo_com_pdf_grava_a_referencia_e_o_aluno_baixa_pelo_esclari|FullyQualifiedName~Download_404_de_documento_solto_ou_arquivado_e_401_sem_sessao|FullyQualifiedName~Download_404_de_documento_de_outra_instituicao"`

**C9** - `arquivoExterno` na lista, selo "Link de arquivo externo" e aviso "Troque {link} por um PDF anexado…" no editor (AC 18, 19, 20)
Proof: `dotnet test Esclari.Api.Tests --filter "FullyQualifiedName~Lista_marca_arquivoExterno_em_artigo_antigo_com_link_de_terceiros"`; `npm --prefix web test -- anexos.test.tsx`

**C10** - rota nova autenticada, sem limite próprio (AC Landing)
Proof: `dotnet test Esclari.Api.Tests --filter "FullyQualifiedName~RetratoTests.Tabela_de_rotas_sem_regras_e_com_as_rotas_do_plano"` e `Retratos/rotas.txt`

**C11** - Celular 360×780, 844×390, 360×420 e alvos de 44 px (botões com `h-11`/`size-11`) (AC 21–24)
Proof: e2e Playwright (não rodado: sem a API de pé neste ciclo)

Limites conhecidos: a regra de link de terceiros existe em C# (`LinksDeArtigo`) e em TypeScript (`linksDeArquivo.ts`, só para o aviso do editor); as duas devem mudar juntas. A tela que mostra a versão citada ao atendente não existe no web hoje, então a linha "PDF anexado (documento {id})" do plano não tem tela para mudar.

## Coverage

| Set (size) | Member -> proof | Unproven |
| --- | --- | --- |
| statuses de `GET /api/documentos/{id}/arquivo` (3) | 200 C8 · 401 C8 · 404 C8 | - |
| statuses de `GET /api/admin/artigos` (3) | 200 C9 | 401 e 403 sem check nesta feature (prova existente `AutorizacaoPorFuncaoTests.cs:151`, fora do diff) |
| rotas que ganham `400` em `links` (3) | `POST /api/admin/artigos` C1 · `PUT /api/admin/artigos/{id}` C1 | `POST /api/chamados/{numero}/artigo` 400 (o teste de C1 chama só duas rotas) |
| doors do Landing (3) | door 1 C6, C7 · door 2 C2 · door 3 C8, C10 | - |
| entidades do Relations (2) | `VersaoArtigo` C8 · `Documento` C8 | - |
| domínios da door 2 (13) | `drive.google.com` C2 · `docs.google.com` C2 · `dropbox.com` C2 · `sharepoint.com` C2 · `1drv.ms` C2 · `we.tl` C2 | `dropboxusercontent.com`, `onedrive.live.com`, `box.com`, `mega.nz`, `wetransfer.com`, `icloud.com`, `scribd.com` sem caso em C2 |
| extensões da door 2 (12) | `.pdf` C2 · `.xlsx` C2 | `.doc`, `.docx`, `.xls`, `.ppt`, `.pptx`, `.odt`, `.ods`, `.odp`, `.rtf`, `.zip` sem caso em C2 |
| links aceitos do AC 2 (3) | `univag.edu.br/estagio` C3 · `docs.google.com/forms/...` C3 · `portal.univag.edu.br/aluno?id=3` C3 | - |
| motivos de `404` da door 3 / AC 16 (5) | inexistente/solto C8 · outra instituição C8 · Documento arquivado C8 · artigo não `ATIVO` C8 | Documento vencido (AC 16, door 3) |
| filtro do prompt/MCP AC 14 (3) | link de terceiros C7 · Documento arquivado C7 | Documento vencido (AC 14) |
| campos de erro do AC 9 (3) | `errors.arquivo` C6 | `errors.titulo`, `errors.categoriaId` |
| estados da tela do Observable (6) | loading AC 7 texto e botões C6 · erro AC 8/9 C6 · toque AC 24 C11 (só auditoria estática) | AC 7 `aria-live`; AC 21; AC 22; AC 23 (C11 sem e2e) |

## Swept

- validation: Unresolved - o plano não tem a tabela "As nove dimensões"
- failure modes: Unresolved - o plano não tem a tabela "As nove dimensões"
- idempotency: Unresolved - o plano não tem a tabela "As nove dimensões"
- authorization: Unresolved - o plano não tem a tabela "As nove dimensões"
- concurrency: Unresolved - o plano não tem a tabela "As nove dimensões"
- data lifecycle: Unresolved - o plano não tem a tabela "As nove dimensões"
- dependency failure: Unresolved - o plano não tem a tabela "As nove dimensões"
- state transitions: Unresolved - o plano não tem a tabela "As nove dimensões"
- observability: Unresolved - o plano não tem a tabela "As nove dimensões"
