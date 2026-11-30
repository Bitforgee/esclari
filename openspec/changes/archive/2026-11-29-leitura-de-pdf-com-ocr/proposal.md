# Proposal

## Why

O `LeitorDePdf` (PdfPig) só lê PDF que já tem texto. Um PDF escaneado hoje é recusado ("O PDF não tem texto. Exporte o documento com texto, não digitalizado.") e, na change `provedor-de-ia-por-instituicao`, vira `sem_base` quando vem anexado numa conversa com o Google ativo. A equipe das instituições recebe documentos escaneados (editais, atas, declarações) e o aluno fotografa documentos; sem OCR esses casos ficam fora do RAG e do assistente. O Docling (MIT, `docling-serve` em Docker, OCR para PDF escaneado e imagem) pode rodar na VPS própria, sem mandar o conteúdo a terceiros.

## What Changes

- Novo serviço `docling` (imagem `docling-serve-cpu`) no `docker-compose.yml`, só na rede interna, sem porta publicada.
- O PdfPig continua sendo o leitor principal. Só quando ele não extrai texto, o servidor chama o Docling e usa o texto devolvido.
- Sem `Docling:Url` configurada, o comportamento é idêntico ao de hoje (mensagem de PDF sem texto).
- O texto extraído de PDF anexado em conversa é guardado uma vez (`anexo_conversa.texto_extraido`), para não repetir o OCR a cada mensagem.
- O motivo `anexo_pdf_sem_texto` da change do Google passa a valer só quando nem o Docling extrai texto, ou quando ele está desligado.
- Nova coluna `anexo_conversa.texto_extraido` (migration).

## Capabilities

### New Capabilities
- `leitura-de-pdf`: extração de texto de PDF com leitura direta e OCR de reserva, para documentos da base e anexos de conversa.

### Modified Capabilities
<!-- openspec/specs está vazio: o comportamento atual está nas features arquivadas (rag, anexos-assistente). -->

## Impact

- API: `Conhecimento/Documentos/LeitorDePdf.cs` (vira reserva em dois passos), `CriarDocumento`, `NovaVersaoDocumento`, `Assistente/Respostas/LerAnexosDaJanela.cs` e `MontarPrompt` (caminho do PDF no Google), nova classe de cliente do Docling.
- Infra: `docker-compose.yml` (serviço novo, imagem de cerca de 4,4 GB no CPU, segundo o README), `Dockerfile` não muda.
- Banco: migration `TextoExtraidoDoAnexo`.
- Dependência externa nova: `docling-serve`, autohospedado. Depende da change `provedor-de-ia-por-instituicao` apenas para o caminho do PDF anexado com o Google; o caminho dos documentos da base é independente.
- Custo operacional: RAM, CPU e disco da VPS. O README do Docling não informa requisitos; a tarefa 1.1 mede.

## Dimensões

- Validação e limites: PDF acima de 20 MB já é recusado hoje; o OCR só roda até `Docling:MaxPaginas` (padrão 30) e acima disso o PDF sem texto segue recusado. Requisito `Limites do OCR`.
- Falha parcial: Docling fora do ar, lento ou com erro faz o fluxo se comportar como "sem texto" (mesma mensagem de hoje), sem derrubar o upload nem a conversa. Requisito `Falha do OCR`.
- Duplicatas: n/a - cada PDF é convertido uma vez; o texto fica guardado no anexo.
- Autorização: n/a - mesma regra de hoje para criar documento e anexar na conversa; o Docling só é chamado depois dessas verificações.
- Concorrência: no máximo `Docling:Simultaneas` (padrão 2) conversões ao mesmo tempo no servidor da API; as demais esperam até o tempo limite. Requisito `Limites do OCR`.
- Ciclo de vida dos dados: o PDF vai ao Docling só pela rede interna e o Docling não guarda arquivo; o texto extraído é apagado junto com o anexo. Requisito `Privacidade`.
- Dependência externa: autohospedada; tempo limite de 120 s por conversão. Requisito `Falha do OCR`.
- Transições de estado: n/a.
- Observabilidade: log de cada conversão com `motor` (`pdfpig` ou `docling`), páginas e duração, sem o texto. Requisito `Observabilidade da leitura`.

## Perguntas em aberto (padrão assumido)

1. O `docling-serve` aceita upload de arquivo por multipart e qual o formato da resposta? O README só mostra `POST /v1/convert/source` com `sources` por URL. Padrão assumido: sim, e a tarefa 1.1 confirma no `/docs` de uma instância de teste; se só aceitar URL, o PDF seria enviado em base64 no JSON, se o esquema permitir.
2. Quanta RAM e CPU a VPS precisa e quanto tempo leva por página? O README não diz. Padrão: o limite de 30 páginas e o tempo de 120 s são provisórios até a medição da tarefa 1.1.
3. O `docling-serve` tem chave de API? O README não diz. Padrão: não depender disso, mantendo o serviço sem porta publicada.
4. Trocar o PdfPig de vez pelo Docling? Padrão: não; só se a tarefa 1.2 mostrar texto claramente melhor nos PDFs reais da Univag.

## Celular

n/a - sem tela nova. A mensagem de PDF sem texto na tela de documentos já existe; só o texto dela muda se o OCR estiver ativo (n/a com motivo: mesma tela, critério em `tasks.md` 3.2).
