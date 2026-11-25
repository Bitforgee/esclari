# Checks: anexos-dos-artigos

Base `e32c02a`. Plano aprovado pelo dono em 25/11 (AD-085).

| # | AC | Afirmação observável | Prova |
|---|---|---|---|
| C1 | 1 | Link de terceiros em `POST`/`PUT /api/admin/artigos`: `400` com `errors.links` na frase do plano e nada gravado | `dotnet test Esclari.Api.Tests --filter "FullyQualifiedName~ArquivosDosArtigosTests"` exit 0 (`Link_de_terceiros_400_nas_tres_rotas_sem_gravar`) |
| C2 | 1 | A regra da door 2: domínios (com subdomínio), extensões em qualquer host, sem falso positivo em `notdropbox.com` | `LinksDeTerceirosTests` |
| C3 | 2 | `univag.edu.br/estagio`, `docs.google.com/forms/...` e `portal.univag.edu.br/aluno?id=3` continuam aceitos | `Formulario_e_pagina_continuam_aceitos`, `LinksDeTerceirosTests.Aceita_pagina_e_formulario` |
| C4 | 3 | `documento:{id}` inexistente ou arquivado: `400` "O PDF anexado não existe mais. Remova-o e anexe de novo." | `Documento_inexistente_ou_arquivado_400` |
| C5 | 4 | Carga com link de terceiros: erro `artigos[i].links[j]: arquivo hospedado fora do Esclari; ...` | `CargaValidacaoTests.Um_caso_por_motivo` |
| C6 | 5–12 | "Anexar PDF" (`accept` PDF), envio com título e categoria, item "PDF · título" removível, "Enviando PDF…" com botões desabilitados, aviso sem título ou categoria, mensagem de `errors.arquivo`, `documento:{id}` depois dos links ao salvar, item fora do campo de links | `npm --prefix web test -- anexos` exit 0 |
| C7 | 13, 14 | `BuscarFontes.Buscar` entrega `{UrlBase}/api/documentos/{id}/arquivo`, e descarta link de terceiros e documento arquivado (o MCP usa a mesma função) | `Prompt_e_mcp_recebem_o_link_do_esclari_e_nunca_o_de_terceiros_nem_o_arquivado` |
| C8 | 15, 16, 17 | `GET /api/documentos/{id}/arquivo`: `200` PDF só com artigo `ATIVO` na versão atual; `404` para documento solto, arquivado, de outra instituição ou artigo arquivado; `401` sem sessão | `Artigo_com_pdf_grava_a_referencia_e_o_aluno_baixa_pelo_esclari`, `Download_404_de_documento_solto_ou_arquivado_e_401_sem_sessao`, `Download_404_de_documento_de_outra_instituicao` |
| C9 | 18, 19, 20 | `arquivoExterno` na lista, selo "Link de arquivo externo" e aviso "Troque {link} por um PDF anexado…" no editor | `Lista_marca_arquivoExterno_em_artigo_antigo_com_link_de_terceiros`; `anexos.test.tsx` |
| C10 | Landing | rota nova autenticada, sem limite próprio | `RetratoTests.Tabela_de_rotas_sem_regras_e_com_as_rotas_do_plano` e `Retratos/rotas.txt` |
| C11 | 21–24 | Celular 360×780, 844×390, 360×420 e alvos de 44 px (botões com `h-11`/`size-11`) | e2e Playwright (não rodado: sem a API de pé neste ciclo) |

Limites conhecidos: a regra de link de terceiros existe em C# (`LinksDeArtigo`) e em TypeScript (`linksDeArquivo.ts`, só para o aviso do editor); as duas devem mudar juntas. A tela que mostra a versão citada ao atendente não existe no web hoje, então a linha "PDF anexado (documento {id})" do plano não tem tela para mudar.
