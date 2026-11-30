# provedor-de-ia Specification

## Purpose
Define como cada instituição escolhe o provedor de IA (OpenAI como padrão da plataforma, Google opcional com chave própria), como a chave é testada e protegida, e como a busca e a indexação passam a usar só os vetores do provedor ativo.

## Requirements

### Requirement: Padrão da plataforma
O sistema SHALL usar o provedor, a chave e os modelos da configuração da plataforma (`Llm:*`, OpenAI) para toda instituição que não ativou o Google.

#### Scenario: Instituição sem configuração
- **WHEN** uma instituição sem registro em `configuracao_ia` recebe uma pergunta do aluno
- **THEN** o chat chama `https://api.openai.com/v1/chat/completions` com `gpt-6-luna` e a busca usa `text-embedding-3-small`

### Requirement: Ativar o Google
O sistema SHALL permitir que quem tem `IntegracoesGerenciar` ative o Google como provedor da própria instituição informando uma chave de API.

#### Scenario: Ativação com chave válida
- **WHEN** o gestor envia `PUT /api/admin/ia` com `provedor` `google` e uma chave aceita pelo Google
- **THEN** a resposta é 200 e `GET /api/admin/ia` devolve `provedor` `google` e `chaveConfigurada` `true`, sem o texto da chave

#### Scenario: Chave ausente
- **WHEN** o gestor envia `provedor` `google` sem chave e a instituição ainda não tem uma
- **THEN** a resposta é 400 e nada é gravado

### Requirement: Testar a chave
O sistema SHALL testar a chave com uma chamada de embeddings antes de gravá-la.

#### Scenario: Chave recusada pelo Google
- **WHEN** o Google responde 400, 401 ou 403 ao teste
- **THEN** a resposta é 422 com a mensagem "O Google recusou a chave." e a configuração anterior continua valendo

### Requirement: Proteção da chave
O sistema SHALL guardar a chave criptografada e MUST NOT devolvê-la em resposta, log ou erro.

#### Scenario: Leitura da configuração
- **WHEN** o gestor consulta `GET /api/admin/ia` com o Google ativo
- **THEN** o corpo traz `chaveConfigurada` `true` e nenhum campo com o valor da chave

### Requirement: Chat e busca no provedor ativo
Com o Google ativo, o sistema SHALL enviar o chat e os embeddings da instituição ao endpoint do Google com a chave dela.

#### Scenario: Pergunta com o Google ativo
- **WHEN** um aluno da instituição pergunta algo
- **THEN** o chat vai a `https://generativelanguage.googleapis.com/v1beta/openai/chat/completions` com `Authorization: Bearer <chave da instituição>` e o pedido de embeddings usa `gemini-embedding-001`, sem `dimensions`, e o vetor gravado tem 1536 posições, normalizado

#### Scenario: Isolamento entre instituições
- **WHEN** a instituição A usa o Google e a B não configurou nada
- **THEN** as perguntas da B continuam indo à OpenAI com a chave da plataforma

### Requirement: Anexos com o Google
Com o Google ativo, o sistema SHALL enviar imagens como `image_url`, SHALL extrair o texto do PDF anexado em conversa no servidor e enviá-lo como parte de texto, e MUST NOT enviar PDF como parte `file`.

#### Scenario: PDF com texto na conversa
- **WHEN** a janela da conversa tem um PDF com texto e a instituição usa o Google
- **THEN** o chat recebe o texto extraído como parte `text` identificada como anexo do aluno e nenhuma parte `file`

#### Scenario: PDF sem texto na conversa
- **WHEN** a janela da conversa tem um PDF escaneado, sem texto, e a instituição usa o Google
- **THEN** o assistente responde `sem_base` com o motivo `anexo_pdf_sem_texto` e nenhuma chamada de chat é feita

#### Scenario: Imagem na conversa
- **WHEN** a janela da conversa tem uma imagem e a instituição usa o Google
- **THEN** o chat recebe a imagem como `image_url` com `data:` base64

### Requirement: Reindexar ao trocar
Ao ativar ou desativar o Google, o sistema SHALL apagar os vetores da instituição, reindexar todos os trechos com o provedor novo e MUST consultar só vetores marcados com o provedor ativo.

#### Scenario: Troca para o Google
- **WHEN** a instituição com 3 trechos indexados na OpenAI ativa o Google
- **THEN** os 3 trechos ficam sem vetor, a tarefa agendada gera vetores com `embedding_provedor` `google` e a busca ignora qualquer vetor `openai`

### Requirement: Progresso da indexação
O sistema SHALL informar quantos trechos da instituição já têm vetor do provedor ativo.

#### Scenario: Meio da reindexação
- **WHEN** 2 de 3 trechos já foram reindexados
- **THEN** `GET /api/admin/ia` devolve `trechos` `3` e `indexados` `2`

### Requirement: Desativar
Ao voltar ao padrão, o sistema SHALL apagar a chave da instituição.

#### Scenario: Volta para a OpenAI
- **WHEN** o gestor envia `provedor` `openai`
- **THEN** `chaveConfigurada` passa a `false` e os trechos são reindexados na OpenAI

### Requirement: Falha do provedor
Se o provedor ativo falhar, o sistema MUST NOT usar outro provedor e SHALL responder `sem_base`.

#### Scenario: Google responde 500
- **WHEN** o Google responde 500 a uma pergunta de uma instituição com o Google ativo
- **THEN** o assistente responde `sem_base`, nenhuma chamada vai à OpenAI e o log traz `provedor=google`

### Requirement: Permissão e isolamento
O sistema SHALL negar a rota a quem não tem `IntegracoesGerenciar` e MUST NOT expor a configuração de outra instituição.

#### Scenario: Sem permissão
- **WHEN** um atendente sem `IntegracoesGerenciar` chama `PUT /api/admin/ia`
- **THEN** a resposta é 403

### Requirement: Modelos fixos pela plataforma
O sistema SHALL usar sempre o modelo de chat e o modelo de embeddings definidos pela plataforma para cada provedor e MUST NOT permitir que a instituição os escolha. Com o Google: chat `gemini-3.1-flash-lite` e embeddings `gemini-embedding-001`. Com a OpenAI: os de `Llm:*` (`gpt-6-luna`, `text-embedding-3-small`).

#### Scenario: Campos de modelo enviados são ignorados
- **WHEN** o gestor envia `PUT /api/admin/ia` com `provedor` `google`, uma chave aceita e `modelo` `gemini-3.6-flash`
- **THEN** a resposta é 200, nenhum modelo é gravado e a próxima pergunta usa `gemini-3.1-flash-lite`

#### Scenario: Leitura sem escolha de modelo
- **WHEN** o gestor consulta `GET /api/admin/ia`
- **THEN** o corpo não traz `modelo`, `modeloEmbeddings` nem `modelosPermitidos` e traz `modelos` com `openai` e `google`, cada um com `chat` e `embeddings`

#### Scenario: Trocar só a chave
- **WHEN** a instituição com o Google ativo e 3 trechos indexados envia `provedor` `google` com uma chave nova aceita
- **THEN** a chave é trocada, os 3 trechos continuam indexados e nenhum vetor é apagado

### Requirement: Prova real do Google
O sistema SHALL oferecer o comando manual `ia provar-google`, que chama o Google real com a chave de `GEMINI_CHAVE` usando a mesma URL, os mesmos modelos e o mesmo corpo do produto, imprime `ok` ou `falha` por item e sai 0 só se todos passarem. O comando MUST NOT expor a chave nem rodar em teste automatizado ou CI.

#### Scenario: Todos os itens aceitos
- **WHEN** quem opera roda `ia provar-google` com `GEMINI_CHAVE` válida e o Google aceita as chamadas
- **THEN** a saída tem uma linha começando com `ok` para cada item (chat só com texto, chat com imagem, embeddings e chave inválida recusada) e o código de saída é 0

#### Scenario: Prompt não chegou ao modelo
- **WHEN** o Google responde ao chat de texto com sucesso, mas `prompt_tokens` é 300 ou menos
- **THEN** a linha do chat começa com `falha`, diz `prompt não chegou ao modelo` e traz o `prompt_tokens`, e o código de saída é 1

#### Scenario: Prompt logo acima do mínimo
- **WHEN** o Google responde ao chat de texto com sucesso e `prompt_tokens` 301
- **THEN** a linha do chat começa com `ok`

#### Scenario: Chat recusado
- **WHEN** o Google responde ao chat com um status diferente de 2xx
- **THEN** a linha do chat começa com `falha` e traz o código HTTP, os outros itens ainda rodam e o código de saída é 1

#### Scenario: Embeddings fora do formato
- **WHEN** o Google devolve vetores com menos de 1536 posições
- **THEN** a linha dos embeddings começa com `falha` e o código de saída é 1

#### Scenario: Embeddings com exatamente 1536 posições
- **WHEN** o Google devolve um vetor com exatamente 1536 posições, não todas zero
- **THEN** a linha dos embeddings é `ok embeddings gemini-embedding-001: 1536 posições, norma 1.000`

#### Scenario: Embeddings sem norma
- **WHEN** o Google devolve um vetor com 1536 posições ou mais, todas zero
- **THEN** a linha dos embeddings é `falha embeddings gemini-embedding-001: 1536 posições, norma 0.000` e o código de saída é 1

#### Scenario: Tempo esgotado
- **WHEN** a chamada do chat, dos embeddings ou da chave inválida passa do tempo limite
- **THEN** a linha desse item começa com `falha` e diz `tempo esgotado` (no chat, `provedor_tempo_esgotado`), os outros itens ainda rodam e o código de saída é 1

#### Scenario: Chave inválida não recusada
- **WHEN** o Google aceita a chamada de embeddings feita com uma chave inválida, ou responde com um status diferente de 400, 401 e 403
- **THEN** a linha da chave inválida começa com `falha` e o código de saída é 1

#### Scenario: Sem chave
- **WHEN** `GEMINI_CHAVE` está ausente, vazia ou só com espaços
- **THEN** o comando escreve no erro `GEMINI_CHAVE: defina a variável com uma chave de teste do Google`, sai com código 1 e não faz nenhuma chamada HTTP

#### Scenario: Chave lida de GEMINI_CHAVE
- **WHEN** quem opera roda `ia provar-google` com a chave só na variável `GEMINI_CHAVE`
- **THEN** o comando usa essa chave e não lê a chave de outra variável

#### Scenario: Chave com espaços ao redor
- **WHEN** a chave em `GEMINI_CHAVE` tem espaços antes ou depois
- **THEN** as chamadas ao Google levam a chave sem esses espaços (`Authorization: Bearer <chave>`)

#### Scenario: Logs fora do terminal
- **WHEN** a API sobe para um comando de terminal `ia`, `instituicao` ou `plataforma`
- **THEN** os providers de log padrão são removidos, e os avisos de rede não aparecem misturados à saída do comando

#### Scenario: Chave fora da saída
- **WHEN** o comando roda com qualquer resultado
- **THEN** o texto da chave não aparece na saída, no erro nem nos logs do processo

### Requirement: Instruções do sistema no Google
Quando o provedor ativo é o Google, o sistema SHALL enviar as Regras, as Fontes e as Categorias do prompt numa única mensagem `system`, porque o endpoint compatível do Google descarta várias mensagens `system` seguidas. Com a OpenAI, o sistema SHALL manter três mensagens `system`.

#### Scenario: Chat com o Google
- **WHEN** o assistente monta o corpo do chat para uma instituição com o Google ativo
- **THEN** o corpo tem exatamente uma mensagem `system`, que contém as Regras, as Fontes e as Categorias, seguida das mensagens da conversa

#### Scenario: Ordem e separador no Google
- **WHEN** o assistente monta a mensagem `system` do Google com as mesmas fontes e categorias que daria à OpenAI
- **THEN** o texto dela é igual aos três textos `system` da OpenAI, na ordem Regras, Fontes, Categorias, unidos por uma linha em branco (`\n\n`)

#### Scenario: Chat com a OpenAI
- **WHEN** o assistente monta o corpo do chat para uma instituição com a OpenAI
- **THEN** o corpo tem três mensagens `system` (Regras, Fontes e Categorias), como antes
