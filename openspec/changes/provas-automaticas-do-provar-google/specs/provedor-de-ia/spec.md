# Spec Delta

## MODIFIED Requirements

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
