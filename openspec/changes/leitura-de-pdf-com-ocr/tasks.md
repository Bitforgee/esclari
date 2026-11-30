# Tasks

## 1. Provas manuais com o Docling (fora do CI)

- [x] 1.1 Subir `docling-serve-cpu` num container de teste na VPS (ou local), abrir `/docs`, anotar no `design.md` o formato do upload (multipart ou JSON), o da resposta, se há chave de API e a tag fixa escolhida, e medir RAM, tempo por página e tamanho do volume de modelos com um PDF escaneado de 5 e outro de 30 páginas; verificação: números e o `curl` bem-sucedido colados no `design.md`, sem dados reais.
- [x] 1.2 Comparar PdfPig e Docling em 3 PDFs fictícios (um com texto, um escaneado, um com tabela); verificação: tabela de comparação no `design.md` com a decisão de manter o PdfPig como principal (ou de revê-la, se o Docling for claramente melhor no PDF com texto).

## 2. Dados e configuração

- [x] 2.1 Coluna `anexo_conversa.texto_extraido` e migration `TextoExtraidoDoAnexo` com `dotnet ef`; verificação: `dotnet test Esclari.Api.Tests --filter ArquiteturaTests` passa e o teste de migration enxerga a coluna `text` nula.
- [x] 2.2 Opções `Docling:Url`, `Docling:MaxPaginas` (30), `Docling:Simultaneas` (2), `Docling:TempoLimiteSegundos` (120) lidas em um só lugar; verificação: teste de arquitetura de configuração (`Configuracao_lida_em_um_lugar`) continua passando.

## 3. Leitura de PDF

- [x] 3.1 `ConversorDePdf` e `ClienteDocling` (semáforo, tempo limite, falha vira "sem texto", log com `motor`, `paginas` e `duracaoMs`, sem o texto); verificação: testes unitários com handler falso: PdfPig com texto não chama o Docling; sem texto e Url vazia devolve sem texto; sem texto e 31 páginas não chama; Docling 500, tempo esgotado e texto vazio devolvem sem texto; sucesso devolve o texto com `motor=docling`.
- [x] 3.2 `LeitorDePdf` usa o `ConversorDePdf`; verificação: testes de integração em `CriarDocumento` e `NovaVersaoDocumento`: PDF escaneado com Docling falso cria o documento (201) e sem Docling continua 400 com a mensagem de hoje; os testes atuais dessas rotas passam sem mudança.
- [x] 3.3 `LerAnexosDaJanela` e o caminho do PDF no Google usam o texto guardado ou convertem e gravam em `texto_extraido`; verificação: teste com Docling falso: duas mensagens com o mesmo PDF escaneado fazem 1 chamada ao Docling e o texto fica gravado; PDF sem texto gera `sem_base` com `anexo_pdf_sem_texto`; com a OpenAI o corpo continua com `file`.

## 4. Infra

- [x] 4.1 Serviço `docling` em `docker-compose.yml` (tag fixa, sem `ports`, `healthcheck`, sem volume de modelos: eles vêm na imagem, AD-094) e `Docling__Url` na API; verificação: `docker compose config` sai com exit 0, o serviço não tem `ports` e um teste de arquitetura ("Layout_e_compose") confere isso.
- [x] 4.2 Documentar em `README.md` a subida do serviço e a configuração; verificação: o `README.md` cita `Docling__Url` e o comando `docker compose up -d docling`.

## 5. Fechamento

- [x] 5.1 Registrar o AD de `leitura-de-pdf-com-ocr` em `openspec/decisoes.md` (PdfPig principal, Docling de reserva, rede interna, falha = sem texto); verificação: `dotnet test Esclari.Api.Tests --filter NomeDoProdutoTests` passa.
- [x] 5.2 Suíte completa; verificação: `dotnet build Esclari.slnx`, `dotnet test Esclari.Api.Tests` e `npm --prefix web test` com exit 0.

## Workflow follow-up

- Aplicar depois da change `provedor-de-ia-por-instituicao` (a tarefa 3.3 usa o caminho do PDF do Google).
- Verify por agente novo (`/openspec-verify-change` e `spec-reviewer`) e `/openspec-archive-change` depois do PASS.
