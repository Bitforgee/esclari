# Verificação: leitura-de-pdf-com-ocr

Escopo: `efbd128..HEAD` (4bf0938, d32d344, 976e229). Verificador independente, sem o contexto de quem construiu. Nenhum arquivo de código foi mantido alterado (`git status --short` limpo antes deste arquivo).

## Resultado por tarefa

| Tarefa | Resultado | Prova rodada e saída |
|---|---|---|
| 1.1 Contrato e medições do Docling | PASS | `design.md` traz tag `v1.40.0`, `POST /v1/convert/file` multipart (`files`, `to_formats=text`, `ocr_lang=pt`), resposta `document.text_content`, `curl`, 5 pág. em 8,0 s / 1,2 GiB e 30 pág. em 32,1 s / 1,6 GiB, 7,84 GB de imagem. Plausível e coerente com `ClienteDocling`. Medição não refeita. |
| 1.2 PdfPig x Docling | PASS | Tabela de 3 PDFs e decisão de manter o PdfPig no `design.md`. |
| 2.1 Coluna e migration | PASS | `dotnet test --filter ArquiteturaTests`: `Aprovado! Com falha: 0, Aprovado: 85`; o teste confere `("anexo_conversa","texto_extraido","text",true)`. |
| 2.2 Config lida em um lugar | PASS | Mesmo filtro; `Configuracao_lida_em_um_lugar` exige as 4 chaves `Docling:*` só em `Conhecimento/Documentos/ConversorDePdf.cs`. |
| 3.1 ConversorDePdf e ClienteDocling | PASS | `--filter ConversorDePdfTests`: `Aprovado: 14, Com falha: 0` (PdfPig com texto, Url vazia/nula/branca, 31 vs 30 páginas, 500, fora do ar, tempo esgotado, texto vazio, JSON inválido, ilegível, semáforo com pico 2, log sem texto). |
| 3.2 LeitorDePdf | PASS | `--filter DocumentoEscaneado`: `Aprovado: 6, Com falha: 0` (CriarDocumento 201, NovaVersao 201, sem Docling 400 com `SemTexto`, Docling fora do ar 400, 31 páginas 400 sem chamada). Suíte antiga das rotas segue verde. |
| 3.3 LerAnexosDaJanela | PASS | `--filter AnexoEscaneado`: `Aprovado: 3, Com falha: 0` (1 chamada em 2 mensagens e texto gravado; `sem_base`/`anexo_pdf_sem_texto`; OpenAI com `"type":"file"` e 0 chamadas ao Docling). |
| 4.1 Compose | PASS | `docker compose config -q` exit 0; `Layout_e_compose` confere imagem fixa `v\d+.\d+.\d+`, sem `ports`, `healthcheck`, `Docling__Url: http://docling:5001`. Ver W1 (volume). |
| 4.2 README | PASS | `README.md` cita `Docling__Url` e `docker compose up -d docling`. |
| 5.1 AD | PASS | `--filter NomeDoProdutoTests`: `Aprovado: 3`; AD-094 presente e ativo. |
| 5.2 Suíte completa | PASS | `dotnet build Esclari.slnx -v q -nologo`: 0 Aviso(s), 0 Erro(s). `dotnet test Esclari.Api.Tests --no-build`: `Aprovado: 1603, Com falha: 0` (4 m 33 s). `npm --prefix web test`: exit 0. `cd web && npx tsc --noEmit`: exit 0. |

## Requisitos e cenários da spec

| Requisito / cenário | Implementado | Teste que falha se a regra errar |
|---|---|---|
| Leitura direta primeiro / PDF com texto | `ConversorDePdf.cs:62` | `Pdf_com_texto_nao_chama_o_docling`, `Pdf_com_texto_nao_vai_ao_docling` (M1) |
| OCR de reserva / escaneado | `ConversorDePdf.cs:62-64` | `Pdf_escaneado_cria_o_documento_com_o_texto_do_docling`, log `motor=docling` |
| Docling desligado | `OpcoesDoDocling.Ligado` | `Sem_texto_e_sem_url...`, `Sem_docling_pdf_escaneado_continua_400...` |
| Falha do OCR / fora do ar | `ClienteDocling.Converter` (catch, 120 s, texto vazio) | `Docling_fora_do_ar...`, `..._500`, `..._lento...`, `..._texto_vazio`, JSON inválido (M6, M11) |
| Limites / 31 páginas | `ConversorDePdf.cs:62`; semáforo `:22,31` | `..._mais_paginas_que_o_limite...`, `No_maximo_as_conversoes_simultaneas...` (M2, M8) |
| Anexo lido uma vez | `LerAnexosDaJanela.cs` `TextoDoPdf` | `Duas_mensagens_com_o_mesmo_pdf_escaneado...` (M5) |
| Privacidade / compose | `docker-compose.yml` sem `ports` | `Layout_e_compose` (M10) |
| Observabilidade | `ConversorDePdf.cs:65` loga motor, paginas, duracaoMs, comTexto | `Sucesso_devolve_o_texto_..._loga_sem_o_texto` (M3) |
| OpenAI continua com `file` | `comoTexto &&` em `LerAnexosDaJanela` | `Com_a_openai_o_pdf_escaneado_continua_como_file...` (M7) |

## Dimensões do proposal.md

Conferidas contra os requisitos acima. Nenhuma regra de domínio esperada ficou sem cenário (privacidade, falha, limite, log sem conteúdo, texto guardado uma vez, rollback por `Docling:Url` vazia).

## Falhas injetadas (todas revertidas com `git checkout --`)

| Id | Alteração | Arquivo | Resultado |
|---|---|---|---|
| M1 | `if (texto is null && !ilegivel ...` vira `if (!ilegivel ...` (PdfPig com texto chama o Docling) | ConversorDePdf.cs | VERMELHO: 2 falhas |
| M2 | removeu `paginas <= MaxPaginas` | ConversorDePdf.cs | VERMELHO: 2 falhas |
| M3 | log passou a incluir o texto extraído | ConversorDePdf.cs | VERMELHO: 1 falha |
| M5 | não grava `texto_extraido` | LerAnexosDaJanela.cs | VERMELHO: 1 falha |
| M6 | exceção `HttpRequestException` escapa | ConversorDePdf.cs | VERMELHO: 2 falhas |
| M7 | OpenAI passa a usar texto em vez de `file` | LerAnexosDaJanela.cs | VERMELHO: 1 falha |
| M8 | removeu o semáforo | ConversorDePdf.cs | VERMELHO: 1 falha |
| M9 | PDF sem texto vira `""` em vez de `sem_base` | LerAnexosDaJanela.cs | VERMELHO: 1 falha |
| M10 | `ports` no serviço `docling` | docker-compose.yml | VERMELHO: 1 falha |
| M11 | aceita texto vazio do Docling | ConversorDePdf.cs | VERMELHO: 2 falhas |

Estado final: `git status --short` sem alterações de código; build refeito com 0 erros.

## Issues

- CRITICAL: nenhum.
- WARNING W1: a tarefa 4.1 aprovada pede "volume de modelos", e o serviço `docling` em `docker-compose.yml:44-51` não tem volume (decisão do 976e229: os modelos vêm na imagem, medido e registrado no AD-094 e no `design.md`). O texto da tarefa e a Decisão 3 e a Landing do `design.md` ("volume para o cache de modelos") seguem dizendo o contrário, e nenhum teste confere volume. Alinhar o texto ou o dono aceitar o desvio explicitamente; não afeta a correção do comportamento.
- WARNING W2: o `Context` do `design.md` ainda diz imagem de 4,4 GB, e as Medições dizem 7,84 GB (README diz ~8 GB). Só documentação.
- SUGGESTION S1: `ClienteDocling.Converter` captura só `HttpRequestException` e `JsonException`; uma `IOException` ao ler o corpo fora desses tipos escaparia e quebraria o upload, contra "falha = sem texto". Sem teste para isso.
- SUGGESTION S2: PDF escaneado em anexo de conversa cujo Docling falha não grava nada e tenta de novo a cada mensagem (até 120 s por mensagem). É coerente com o design, mas vale registrar como risco conhecido.
