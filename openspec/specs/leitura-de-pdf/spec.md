# leitura-de-pdf Specification

## Purpose
Define como o texto de um PDF é extraído, para documentos da base e anexos de conversa: o PdfPig lê o PDF que já tem texto e o Docling, autohospedado e só na rede interna, faz OCR de reserva quando não há texto, com limites, falha tratada como "sem texto" e log sem o conteúdo.

## Requirements

### Requirement: Leitura direta primeiro
O sistema SHALL extrair o texto de PDF com o PdfPig e MUST NOT chamar o Docling quando o PdfPig devolver texto.

#### Scenario: PDF com texto
- **WHEN** um gestor envia um PDF com texto para um documento da base
- **THEN** o texto vem do PdfPig, nenhuma chamada vai ao Docling e o log da conversão traz `motor=pdfpig`

### Requirement: OCR de reserva
Quando o PdfPig não extrai texto e o Docling está configurado, o sistema SHALL enviar o PDF ao Docling e usar o texto devolvido.

#### Scenario: PDF escaneado em documento da base
- **WHEN** um gestor envia um PDF escaneado e `Docling:Url` está configurada
- **THEN** o documento é criado com o texto do Docling, e o log traz `motor=docling`

#### Scenario: Docling desligado
- **WHEN** um gestor envia um PDF escaneado e `Docling:Url` não está configurada
- **THEN** a resposta continua 400 com "O PDF não tem texto. Exporte o documento com texto, não digitalizado."

### Requirement: Falha do OCR
Se o Docling falhar, demorar mais de 120 s ou devolver texto vazio, o sistema SHALL tratar o PDF como sem texto e MUST NOT interromper o restante do fluxo.

#### Scenario: Docling fora do ar
- **WHEN** o Docling recusa a conexão durante o upload de um PDF escaneado
- **THEN** a resposta é a mesma de PDF sem texto (400) e o log traz o motivo da falha

### Requirement: Limites do OCR
O sistema SHALL enviar ao Docling só PDF de até `Docling:MaxPaginas` páginas e no máximo `Docling:Simultaneas` conversões ao mesmo tempo.

#### Scenario: PDF escaneado grande demais
- **WHEN** um PDF escaneado tem 31 páginas e `Docling:MaxPaginas` é 30
- **THEN** nenhuma chamada vai ao Docling e a resposta é a de PDF sem texto

### Requirement: Anexo de conversa lido uma vez
O sistema SHALL guardar o texto extraído de um PDF anexado em conversa e reutilizá-lo nas mensagens seguintes.

#### Scenario: Duas mensagens com o mesmo PDF escaneado na janela
- **WHEN** o assistente responde duas mensagens seguidas com o mesmo PDF escaneado na janela da conversa
- **THEN** o Docling é chamado uma vez e `anexo_conversa.texto_extraido` guarda o texto

### Requirement: Privacidade
O sistema MUST NOT enviar o PDF a nenhum serviço fora da rede interna para fazer OCR e SHALL manter o Docling sem porta publicada.

#### Scenario: Compose
- **WHEN** o `docker-compose.yml` é lido
- **THEN** o serviço `docling` não tem `ports` e a API o acessa por `http://docling:5001`

### Requirement: Observabilidade da leitura
O sistema SHALL registrar `motor`, páginas e duração de cada conversão e MUST NOT registrar o texto extraído.

#### Scenario: Log de conversão
- **WHEN** uma conversão termina
- **THEN** o log traz `motor`, `paginas` e `duracaoMs` e nenhum trecho do conteúdo
