## ADDED Requirements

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

## REMOVED Requirements

### Requirement: Modelos
**Reason**: o gestor não deve escolher modelo; a escolha é da plataforma (AD-090).
**Migration**: modelos fixos em `ModelosDeIa`; as colunas `modelo` e `modelo_embeddings` de `configuracao_ia` são removidas.
