# PDF do artigo guardado no Esclari, nunca em serviço de terceiros

Profile `ui` (o editor de artigos ganha "Anexar PDF"). Base: `d2aa01e`.

## Problem

Hoje um artigo da base de conhecimento aceita qualquer link `http://` ou `https://` (`ValidacaoDeArtigo.cs:25-31`). O gestor cola o link de um PDF no Google Drive, no Dropbox, no OneDrive ou no site, e o assistente entrega esse link ao aluno como botão (regra 4 do prompt). O conteúdo do arquivo nunca entra na busca: só o texto da resposta do artigo é indexado, então a IA não sabe o que o PDF diz. O arquivo fica num lugar que a instituição não controla. Ele pode sumir, mudar sem nova versão no Esclari ou deixar de ser público, e o aluno recebe um link quebrado ou um documento desatualizado com a marca da instituição.

O PDF enviado em Conhecimento › Documentos já vai para o MinIO e é indexado (`CriarDocumento.cs`, `IndexarTrechos`). O artigo, porém, não tem como apontar para ele, e o aluno não tem como baixá-lo, porque `GET /api/documentos/versoes/{id}` é só da equipe.

Quem paga é o aluno, que recebe link de terceiro, e a instituição, que responde por um arquivo fora do seu controle. O dono do projeto pediu em 25/11: "quando anexar documentos tem que indexar e enviar os pdfs para o minIO nada de documento hospedado por terceiros". Ele escolheu os links externos dos artigos como alvo, e não os anexos do chat. O pedido não traz número de artigos afetados.

Depois desta feature, o gestor anexa o PDF no próprio editor do artigo. O arquivo vai para o MinIO como Documento, é indexado e o aluno o baixa do Esclari. Link de arquivo de terceiros não é mais aceito, e links de página continuam.

## Flow

Reusa o Documento inteiro: upload, `LeitorDePdf`, MinIO, versões, validade, arquivamento e `IndexarTrechos`. Não há tabela nem indexação nova. Reusa também `Tokens.UrlBase(cfg)` para o endereço absoluto e o `Armazenamento.Baixar`.

1. gestor toca "Anexar PDF" no editor -> `Artigos.tsx` (exists) envia `POST /api/admin/documentos` (exists, sem mudança) com o título e a categoria do artigo -> recebe o `id` do Documento
2. `Artigos.tsx` (exists) acrescenta `documento:{id}` aos `links` do artigo (door 1) e mostra o PDF como um item "PDF · {título}" removível, fora do campo de links de página
3. `POST`/`PUT /api/admin/artigos` e `POST /api/chamados/{numero}/artigo` (exists) -> `ValidacaoDeArtigo` (exists) recusa link de arquivo de terceiros (door 2) e aceita `documento:{id}` só de um Documento ativo da instituição
4. `CargaValidacao` (exists) aplica a mesma recusa a `artigos[i].links[j]` na carga da plataforma
5. aluno conversa -> `BuscarFontes.Buscar` (exists) troca cada `documento:{id}` de um Documento ativo por `{App:UrlBase}/api/documentos/{id}/arquivo` e descarta links de arquivo de terceiros e `documento:{id}` de Documento arquivado -> `MontarPrompt`, `Conferencia.LinksConferem` e o MCP recebem só links válidos
6. aluno toca o botão do link -> `BaixarArquivoDoDocumento` (new, door 3) entrega o PDF da versão atual pelo `Armazenamento` (exists)
7. `ListarArtigos` (exists) devolve `arquivoExterno` por artigo, e `Artigos.tsx` (exists) mostra o selo "Link de arquivo externo"

## Impact

| Front | What changes |
| --- | --- |
| domain | novo termo: `link de arquivo de terceiros`. É um link de artigo para um arquivo (por extensão) ou para um serviço de compartilhamento de arquivos (por domínio); a regra concreta está no critério 1. Vive em `Conhecimento/Artigos/ValidacaoDeArtigo.cs` |
| domain | termo existente: `links` do artigo eram só URLs `http(s)`; passam a aceitar também a referência interna `documento:{id}`. Quem lê `VersaoArtigo.Links` hoje: `BuscarFontes.cs:60` (fontes do prompt, conferência de links e MCP `buscar_conhecimento`), `ArtigoResposta.cs` (editor), `VerVersaoArtigo.cs` (equipe vê a versão citada), `CriarArtigoDoChamado` (AD-070) e `CargaInicial.cs` |
| stored data | nada a migrar. Artigos com link de terceiros continuam gravados como estão. O link deixa de ir ao modelo na hora (passo 5), e o artigo ganha o selo até o gestor editar. Editar e salvar exige trocar o link |
| API | `GET /api/admin/artigos` ganha `arquivoExterno` por item. `GET /api/documentos/{id}/arquivo` é nova, para qualquer usuário autenticado da instituição. `400` novo em `links` nas três rotas que gravam artigo |
| AD-012 | sem mudança de regra: o aluno continua sem ver o artigo. Baixar o PDF ligado ao artigo equivale a abrir o link externo que ele recebia antes |
| `VerVersaoArtigo` | a equipe passa a ver `documento:{id}` cru numa versão citada. O editor resolve o título; esta tela mostra "PDF anexado (documento {id})" |
| tests | `artigos.test.tsx`, `edicao.test.tsx` e os testes de API de artigo usam `https://univag.edu.br/...` sem extensão, que continua aceito |

## Relations

```mermaid
erDiagram
    VersaoArtigo }o--o{ Documento : "links documento:{id} - door 1"
```

One-way constraints: o vínculo vive dentro de `versao_artigo.links` como texto `documento:{id}`, sem chave estrangeira (door 1). Um Documento referenciado pode ser arquivado, e então o link some do prompt e a rota responde `404`.

## Surface

| Route | In | Out | Status |
| --- | --- | --- | --- |
| `GET /api/documentos/{id}/arquivo` | `id` na rota; cookie de sessão | o PDF da versão atual (`application/pdf`, `Content-Disposition` com o nome do arquivo) | `200`, `401`, `404` |
| `GET /api/admin/artigos` | sem mudança | cada item ganha `arquivoExterno` (bool) | `200`, `401`, `403` |
| `POST /api/admin/artigos`, `PUT /api/admin/artigos/{id}`, `POST /api/chamados/{numero}/artigo` | `links` aceita também `documento:{id}` | sem mudança | os de hoje, mais `400` com `errors.links` para link de terceiros ou documento inválido |

## Landing

| One-way door | Literal shape | Alternative rejected |
| --- | --- | --- |
| 1. referência interna gravada nos links | `versao_artigo.links` guarda `"documento:42"`; a expansão para `https://<App:UrlBase>/api/documentos/42/arquivo` acontece só na leitura (`BuscarFontes`) | Gravar a URL absoluta: quebra quando o domínio muda e não se distingue de um link externo. Tabela nova `anexo_artigo` com PDF próprio: duplica upload, versões, validade, arquivamento e indexação que o Documento já tem |
| 2. regra de link de terceiros | recusa quando o host (sem `www.`) é ou termina em `.` + um de `drive.google.com`, `docs.google.com`, `dropbox.com`, `dropboxusercontent.com`, `onedrive.live.com`, `1drv.ms`, `sharepoint.com`, `box.com`, `mega.nz`, `wetransfer.com`, `we.tl`, `icloud.com`, `scribd.com` (exceto caminho iniciado por `/forms/` em `docs.google.com`), ou quando o caminho termina em `.pdf`, `.doc`, `.docx`, `.xls`, `.xlsx`, `.ppt`, `.pptx`, `.odt`, `.ods`, `.odp`, `.rtf` ou `.zip`, em qualquer host | Só a lista de domínios: deixa passar PDF solto em qualquer site, inclusive o da instituição, que continua fora do MinIO e fora da busca. Só a extensão: deixa passar `drive.google.com/file/d/...`, que não tem extensão |
| 3. rota de download para o aluno | `GET /api/documentos/{id}/arquivo`, autenticada, `200` só quando o Documento está ativo, dentro da validade e referenciado por `documento:{id}` na versão atual de um artigo `ATIVO`; senão `404` | Liberar `GET /api/documentos/versoes/{id}` ao aluno: expõe toda versão de todo documento interno, inclusive os que não estão ligados a artigo nenhum (AD-012) |

- Nada mais nesta mudança é difícil de desfazer. O selo, os textos e a disposição do item "PDF" no editor mudam por refatoração.

## Criteria

### S1: Link de arquivo de terceiros é recusado (P1)

**Acceptance Criteria**

1. IF um item de `links` em `POST /api/admin/artigos`, `PUT /api/admin/artigos/{id}` ou `POST /api/chamados/{numero}/artigo` é link de arquivo de terceiros pela regra da door 2 THEN the system SHALL responder `400` com ProblemDetails e `errors.links` = "Arquivo hospedado fora do Esclari não é aceito: {link}. Anexe o PDF com \"Anexar PDF\"." sem gravar o artigo
2. WHEN `links` contém `https://univag.edu.br/estagio`, `https://docs.google.com/forms/d/abc/viewform` ou `https://portal.univag.edu.br/aluno?id=3` THEN the system SHALL aceitar o link como hoje
3. IF `links` contém `documento:{id}` de um Documento que não existe na instituição ou está arquivado THEN the system SHALL responder `400` com `errors.links` = "O PDF anexado não existe mais. Remova-o e anexe de novo."
4. IF a carga da plataforma traz em `artigos[i].links[j]` um link de arquivo de terceiros THEN the system SHALL recusar a carga com o erro `artigos[{i}].links[{j}]: arquivo hospedado fora do Esclari; envie o PDF em Documentos depois da implantação`

**Independent test:** `POST /api/admin/artigos` com `links: ["https://drive.google.com/file/d/x/view"]` responde `400`; com `https://univag.edu.br/estagio` responde `201`.

### S2: Gestor anexa o PDF no editor do artigo (P1)

**Acceptance Criteria**

5. The system SHALL mostrar no editor de artigo, abaixo de "Links", o botão "Anexar PDF", que abre a escolha de arquivo com `accept=".pdf"`
6. WHEN o gestor escolhe um PDF THEN the system SHALL enviar `POST /api/admin/documentos` com `titulo` = título do artigo, `categoriaId` = categoria do artigo e `arquivo`, e SHALL mostrar o item "PDF · {título do documento}" com um botão "Remover PDF" de rótulo acessível
7. WHILE o envio do PDF está em andamento the system SHALL mostrar "Enviando PDF…" numa região `aria-live="polite"` e manter "Anexar PDF" e "Salvar" desabilitados
8. IF o título ou a categoria do artigo estão vazios WHEN o gestor toca "Anexar PDF" THEN the system SHALL não enviar e mostrar "Preencha o título e a categoria antes de anexar o PDF."
9. IF `POST /api/admin/documentos` responde `400` THEN the system SHALL mostrar a mensagem de `errors.arquivo`, `errors.titulo` ou `errors.categoriaId` da resposta (ex.: PDF sem texto, acima de 20 MB) e não acrescentar o item
10. WHEN o gestor salva o artigo THEN the system SHALL enviar em `links` os links de página do campo de texto seguidos de `documento:{id}` de cada PDF anexado
11. WHEN o editor abre um artigo com `documento:{id}` nos links THEN the system SHALL mostrar esse link como item "PDF · {título}" e não dentro do campo de texto dos links
12. WHEN o gestor toca "Remover PDF" THEN the system SHALL tirar o item da lista sem arquivar o Documento, e o link sai do artigo ao salvar

**Independent test:** criar um artigo, anexar um PDF com texto, salvar; o Documento aparece em Documentos e os `links` do artigo trazem `documento:{id}`.

### S3: O aluno recebe o PDF do Esclari (P1)

**Acceptance Criteria**

13. WHEN `BuscarFontes` monta uma fonte de artigo com `documento:{id}` de um Documento ativo THEN the system SHALL entregar ao prompt o link `{App:UrlBase}/api/documentos/{id}/arquivo` no lugar da referência
14. The system SHALL NOT entregar ao prompt nem ao MCP um link de arquivo de terceiros nem `documento:{id}` de um Documento arquivado ou vencido, mesmo em artigo gravado antes desta feature
15. WHEN um usuário autenticado da instituição pede `GET /api/documentos/{id}/arquivo` de um Documento ativo, dentro da validade e referenciado pela versão atual de um artigo `ATIVO` THEN the system SHALL responder `200` com o PDF da versão atual do Documento e `Content-Type` `application/pdf`
16. IF o Documento não existe, é de outra instituição, está arquivado ou vencido, ou nenhum artigo `ATIVO` o referencia na versão atual THEN the system SHALL responder `404` com ProblemDetails "Documento não encontrado."
17. IF não há sessão THEN `GET /api/documentos/{id}/arquivo` SHALL responder `401`

**Independent test:** artigo ativo com `documento:{id}`; a resposta do assistente traz o link `/api/documentos/{id}/arquivo`, e o aluno o baixa com `200`. Arquivado o artigo, o mesmo pedido dá `404`.

### S4: O gestor acha os artigos antigos com link de terceiros (P2)

**Acceptance Criteria**

18. The system SHALL devolver em cada item de `GET /api/admin/artigos` o campo `arquivoExterno` = `true` quando a versão atual tem ao menos um link de arquivo de terceiros
19. WHEN `arquivoExterno` é `true` THEN the system SHALL mostrar na linha do artigo o selo "Link de arquivo externo"
20. WHEN o editor abre um artigo com link de arquivo de terceiros THEN the system SHALL mostrar sob o campo de links o aviso "Troque {link} por um PDF anexado; links de arquivo fora do Esclari não são mais aceitos ao salvar."

**Independent test:** gravar um artigo direto pelo banco de teste com `https://dropbox.com/s/x.pdf`; a lista mostra o selo e o assistente não recebe o link.

### S5: Anexar funciona no celular (P1)

**Acceptance Criteria**

21. WHEN o editor de artigo abre em 360×780 THEN the system SHALL mostrar "Anexar PDF" e cada item "PDF · {título}" inteiros, sem rolagem horizontal, com o título truncado por reticências
22. WHEN o editor abre em 844×390 THEN the system SHALL não ter rolagem horizontal, e "Anexar PDF" SHALL ser alcançável rolando o formulário
23. WHEN o campo de links recebe foco com a área visível reduzida a 360×420 (teclado aberto) THEN the system SHALL manter o campo focado inteiro dentro da área visível
24. The system SHALL dar a "Anexar PDF" e a "Remover PDF" um alvo de toque de pelo menos 44×44 px

**Independent test:** Playwright em 360×780, 844×390 e 360×420 com a API simulada e um artigo com dois PDFs.

## Out of scope

| Excluded | Why |
| --- | --- |
| indexar os PDFs que o aluno anexa no chat | o dono escolheu os links dos artigos (25/11); anexos do chat seguem o AD-031 |
| baixar o arquivo do terceiro e importá-lo sozinho | depende de o link ser público e de autorização da instituição; o gestor anexa o PDF uma vez |
| apagar ou reescrever os links antigos por migration | apagaria informação que o gestor ainda precisa ver para substituir; o selo e o filtro no prompt resolvem sem tocar o dado |
| outros formatos além de PDF (DOCX, planilha) | `LeitorDePdf` só lê PDF com texto; converter é outra feature |
| filtro "só com link externo" na lista de artigos | o selo basta para o volume atual; filtro é refinamento |

## Assumptions

| Assumption | Chosen default | Rationale | Confirmed? |
| --- | --- | --- | --- |
| PDF no site da própria instituição (`univag.edu.br/x.pdf`) | recusado como qualquer arquivo por extensão | o pedido é "enviar os PDFs para o MinIO"; um PDF no site não entra na busca e pode mudar sem versão. Não há cadastro do domínio da instituição para abrir exceção | n |
| Google Forms (`docs.google.com/forms/...`) | aceito, é página e não arquivo | formulário de requerimento é uso comum e não tem PDF equivalente | n |
| título do Documento criado pelo editor | o título do artigo | evita um segundo campo; o gestor renomeia em Documentos se quiser | n |
| quem baixa pela rota nova | qualquer usuário autenticado da instituição, desde que o Documento esteja ligado a um artigo ativo | é o mesmo alcance do link externo que o aluno recebia; sem o vínculo a artigo ativo a rota não expõe documento interno | n |
| artigo vindo de chamado (AD-070) | mesma recusa de link; "Anexar PDF" também aparece no formulário de artigo do chamado só se ele usar o mesmo editor, senão fica para o editor de artigos | a rota aplica a regra de qualquer forma | n |

**Open questions:**

| # | Kind | Question | Until answered |
| --- | --- | --- | --- |
| 1 | open | PDF no site da própria instituição deve ser exceção? | critério 1 recusa por extensão em qualquer host; uma lista de domínios da instituição exigiria campo novo |

## Observable

| Surface | Decision | Landing |
| --- | --- | --- |
| screen `Artigos` editor | empty state | n/a - sem PDF anexado o editor mostra só "Anexar PDF" |
| screen `Artigos` editor | loading state | AC 7 |
| screen `Artigos` editor | error state | AC 1, AC 3, AC 8, AC 9 |
| screen `Artigos` editor | unauthorised state | existing - grupo admin `conhecimento.gerenciar` |
| screen `Artigos` editor | destructive action confirms | AC 12 (remover só tira o vínculo, nada é apagado, sem confirmação) |
| screen `Artigos` lista | density and ordering | AC 19 (selo na linha, ordem existente) |
| screen `Artigos` celular 360×780 | layout | AC 21 |
| screen `Artigos` celular deitado 844×390 | layout | AC 22 |
| screen `Artigos` teclado aberto | layout | AC 23 |
| screen `Artigos` toque | alvos | AC 24 |
| API `GET /api/documentos/{id}/arquivo` | error shape and codes | AC 16, AC 17 |
| API `GET /api/documentos/{id}/arquivo` | who may call | AC 15 |
| API `GET /api/documentos/{id}/arquivo` | versioning, rate limits | n/a - a API não versiona rotas; download autenticado igual a `GET /api/conversas/anexos/{id}`, sem limite próprio |
| API rotas que gravam artigo | error shape | AC 1, AC 3 |
| carga da plataforma | mensagem de erro | AC 4 |

## Sources

- Pedido do dono, 25/11/2026: "quando anexar documentos tem que indexar e enviar os pdfs para o minIO nada de documento hospedado por terceiros"
- Decisão do dono, 25/11/2026: o alvo são os links externos dos artigos (opção recomendada entre links dos artigos, PDF do aluno no chat e os dois)
- AD-012 (artigos internos), AD-021 (MinIO), AD-069 (validade do conhecimento)
