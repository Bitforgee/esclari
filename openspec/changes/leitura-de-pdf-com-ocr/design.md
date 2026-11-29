# Design

## Context

`LeitorDePdf.Ler(IFormFile)` (estático, PdfPig, limite de 20 MB) é chamado por `CriarDocumento` e `NovaVersaoDocumento`; sem texto, devolve `Problemas.Invalido(SemTexto)`. O PDF anexado em conversa fica no MinIO (`AnexosConversa`) e `LerAnexosDaJanela` o lê inteiro e o monta em base64 para a OpenAI (`ParteArquivo`). A change `provedor-de-ia-por-instituicao` extrai o texto desse PDF com o PdfPig quando o Google está ativo. O `docker-compose.yml` tem `postgres`, `mailpit`, `minio` e `api`. Os fatos do Docling vêm dos READMEs do `docling` e do `docling-serve` (lidos em 29/11/2026): MIT, OCR para PDF escaneado, imagem `docling-serve-cpu` de 4,4 GB, porta 5001, `POST /v1/convert/source`; requisitos de hardware, upload multipart, formato da resposta e chave de API não estão nos READMEs.

## Goals / Non-Goals

**Goals:** PDF escaneado vira texto, no upload de documento e no anexo de conversa, sem mandar o conteúdo a terceiros; comportamento atual intacto quando o Docling está desligado.

**Non-Goals:** substituir o PdfPig, converter DOCX/PPTX/imagens, OCR de imagem anexada na conversa (a imagem segue para o modelo de visão), reindexar documentos já recusados, fila assíncrona de conversão.

## Decisions

1. **PdfPig primeiro, Docling de reserva.** Um `ConversorDePdf.Converter(bytes)` devolve `(texto, motor, paginas)`: tenta o PdfPig; se vier vazio e `Docling:Url` existir e `paginas <= Docling:MaxPaginas`, chama o Docling. O `LeitorDePdf` passa a usá-lo. *Rejeitado:* trocar o PdfPig (mais lento, serviço obrigatório, sem ganho provado nos PDFs com texto) e chamar o Docling sempre (custo sem necessidade).
2. **Cliente HTTP próprio.** `ClienteDocling` com `HttpClient` nomeado `"docling"`, base `Docling:Url`, tempo limite 120 s e `SemaphoreSlim` de `Docling:Simultaneas` (padrão 2). O formato exato do pedido e da resposta é fechado pela tarefa 1.1, a partir do `/docs` de uma instância de teste. *Rejeitado:* biblioteca Python embutida na API (a API é .NET).
3. **Serviço só na rede interna.** `docling` no compose com a imagem `docling-serve-cpu` em tag fixa (escolhida na tarefa 1.1; o `v1.18.0` do README é só um exemplo), sem `ports`, `healthcheck` e volume para o cache de modelos. A API depende dele só por configuração, não por `depends_on` obrigatório. *Rejeitado:* imagem `latest` (reprodutibilidade) e porta publicada na VPS.
4. **Falha = "sem texto".** Qualquer exceção, tempo esgotado, status diferente de 2xx ou texto vazio do Docling é tratado como PDF sem texto, com `LogWarning` (motivo, sem conteúdo). Nunca derruba o upload nem a conversa. *Rejeitado:* erro 5xx ao gestor (o fluxo antigo já tem mensagem adequada).
5. **Texto do anexo guardado uma vez.** `anexo_conversa.texto_extraido text null`. `LerAnexosDaJanela`, no caminho do Google, lê o texto guardado ou converte e grava. O OCR de um PDF anexado roda na hora do envio da mensagem do aluno quando o PDF não tem texto, dentro do tempo limite de 120 s; passando disso, o anexo fica sem texto e a resposta é `sem_base` com `anexo_pdf_sem_texto`. *Rejeitado:* converter a cada mensagem (repetiria o OCR) e fila assíncrona (aumenta o escopo; a conversa é síncrona hoje).
6. **Limite de páginas na nossa ponta.** `Docling:MaxPaginas` (padrão 30) usando `PdfDocument.NumberOfPages` do PdfPig, que lê a estrutura mesmo sem texto. O README do Docling não informa limite próprio.
7. **Configuração.** `Docling:Url` (vazia = desligado), `Docling:MaxPaginas`, `Docling:Simultaneas`, `Docling:TempoLimiteSegundos`; no compose a API recebe `Docling__Url: http://docling:5001`.

## Landing

- **Coluna** `anexo_conversa.texto_extraido text null`, sem índice; migration aditiva. Rejeitada: tabela separada (1:1 sem uso próprio) e guardar o texto no MinIO ao lado do arquivo (um acesso a mais por mensagem).
- **Serviço** `docling` no `docker-compose.yml`: `image: quay.io/docling-project/docling-serve-cpu:<tag fixa>`, sem `ports`, `healthcheck`; a API usa `Docling__Url: http://docling:5001`.
- **Configuração** `Docling:*` (7 acima). Rejeitada: chave por instituição (o serviço é da plataforma e interno).
- Sem rota HTTP nova nem mudança de contrato da API (as respostas de 400 atuais permanecem).

## Risks / Trade-offs

- [VPS sem RAM ou CPU para o Docling, e os READMEs não dão números] → tarefa 1.1 mede numa instância de teste antes do compose; se não couber, o serviço fica desligado e nada muda.
- [Imagem de 4,4 GB e download de modelos na primeira subida] → volume de cache e `healthcheck` com `start_period` longo.
- [OCR de 120 s trava a mensagem do aluno] → limite de 30 páginas e mensagem `sem_base` ao estourar; fila assíncrona fica para depois se o uso real pedir.
- [Texto do OCR é conteúdo não confiável] → mesmo tratamento do PDF com texto: rotulado como dado do aluno e passa pelas regras de `protecao-injecao`.
- [Qualidade do OCR em português com acentos] → tarefa 1.2 compara PdfPig e Docling em PDFs reais antes de ligar em produção.

## Migration Plan

1. Migration `TextoExtraidoDoAnexo` (aditiva).
2. Código novo com `Docling:Url` vazia: comportamento idêntico ao atual.
3. Subir o serviço no compose da VPS, configurar `Docling__Url` e reiniciar a API.
4. Rollback: esvaziar `Docling:Url` (volta ao comportamento antigo na hora) e, se quiser, reverter a migration.

## Open Questions

- O número de `Docling:MaxPaginas` e `Docling:Simultaneas` pode mudar depois da medição; só altera configuração.
