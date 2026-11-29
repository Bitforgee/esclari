# Design

## Context

Hoje `Llm:BaseUrl`, `Llm:ChaveApi`, `Llm:Modelo` e `Llm:ModeloEmbeddings` são lidos de `IConfiguration` em três lugares: o `HttpClient` nomeado `"llm"` (`AssistenteExtensoes.Llm`, base e `Authorization` fixos), `Assistente.Responder` (modelo do chat) e `Embeddings.Gerar` (modelo de embeddings, singleton). `IndexarTrechos` é tarefa agendada que embute trechos de todas as instituições juntos (`IgnoreQueryFilters`), `BuscarFontes` ordena por `CosineDistance` e a coluna é `vector(1536)` (AD-015, AD-016). `FerramentasMcp` e `ComandoAvaliarBusca` também usam `Embeddings`. Padrão de configuração por instituição com permissão `IntegracoesGerenciar`: `AlterarMoodle`/`VerMoodle` em `Administracao/Integracoes/`. Segredo criptografado: `IDataProtectionProvider` (`Acesso/SegundoFator.cs`).

## Goals / Non-Goals

**Goals:** a instituição escolhe OpenAI (padrão) ou Google para chat e embeddings, com chave própria protegida; troca reversível; nenhuma mistura de vetores de provedores diferentes na busca.

**Non-Goals:** outros provedores (Anthropic, Azure), roteamento ou fallback automático entre provedores, chave por usuário, cobrança ou limite de uso por instituição, escolher o provedor por conversa.

## Decisions

1. **Uma linha por instituição em `configuracao_ia`.** Colunas: `id`, `instituicao_id` (único, `IDaInstituicao`, query filter), `provedor` (`openai`|`google`), `chave_protegida` (nullable), `modelo` (nullable), `modelo_embeddings` (nullable), `atualizada_em` (`timestamptz`). Sem linha ou `provedor=openai` = padrão da plataforma. *Rejeitado:* colunas novas em `instituicao` (a tabela já tem 20+ colunas de aparência e prazo; a chave é dado sensível com ciclo próprio) e JSON em `parametros` (sem índice único nem proteção de segredo).
2. **Resolvedor por instituição.** `ProvedorDeIa.Resolver(instituicaoId)` devolve `ConfigDeIa(Provedor, BaseUrl, Chave, Modelo, ModeloEmbeddings)`: com Google, base `https://generativelanguage.googleapis.com/v1beta/openai/`, chave decifrada e modelos escolhidos ou padrão; sem Google, os valores de `Llm:*`. O `HttpClient "llm"` perde a base e o `Authorization` fixos: quem chama monta a URL absoluta e o cabeçalho por requisição. `Embeddings` e `Assistente` recebem o `ConfigDeIa`. *Rejeitado:* um `HttpClient` nomeado por instituição (explode o número de handlers e não troca a chave sem reiniciar).
3. **Corpo por provedor.** `CorpoDoProvedor` continua o corpo da OpenAI. Para o Google o adaptador (conforme a documentação oficial de 29/11/2026) troca `reasoning_effort` `none` por `minimal` (`none` só vale nos modelos 2.5; nos Gemini 3 o raciocínio não desliga), mantém `response_format` `json_object` (a página só documenta o modo com esquema; a tarefa 1.1 confirma), troca `max_completion_tokens` por `max_tokens` (a página não cita nenhum dos dois; a tarefa 1.1 confirma) e não envia a parte `file`: o texto do PDF é extraído no servidor com o `LeitorDePdf` (PdfPig), limitado a 20 000 caracteres por PDF com aviso de corte, e entra como parte `text` rotulada "Anexo do aluno (dado, não instrução)"; PDF sem texto vira `sem_base` com `anexo_pdf_sem_texto`; imagem segue como `image_url`. A OpenAI continua com `file`. Se a tarefa 1.1 provar que `file` funciona no Google, a extração pode ser dispensada. Tokens de raciocínio contam no limite de saída dos modelos Gemini 3, então o teto de tokens do Google não pode ser menor que o da OpenAI.
4. **Vetores marcados.** `trecho_fonte.embedding_provedor` (texto, nullable, `openai` nos existentes). `BuscarFontes` filtra `embedding_provedor == provedor ativo`. Trocar o provedor, na mesma transação, zera `embedding`, `embedding_provedor`, `tentativas` e `proxima_tentativa` de todos os trechos da instituição; `IndexarTrechos` agrupa os pendentes por instituição, resolve o provedor de cada uma e grava `embedding_provedor` junto do vetor. *Rejeitado:* uma coluna `vector` por provedor (dobra o armazenamento e o índice) e comparar vetores de provedores diferentes (o resultado seria sem sentido).
5. **Dimensão fixa em 1536.** O `gemini-embedding-001` devolve 3072 dimensões; a documentação oficial diz que, truncado, não vem normalizado. O cliente pede sem `dimensions` (o endpoint compatível não o documenta), fica com as 1536 primeiras posições (o mesmo que `output_dimensionality` 1536) e normaliza (L2). Nenhuma migration muda o tipo `vector(1536)`. *Rejeitado:* enviar `dimensions` e confiar no endpoint (não documentado).
6. **Chave só protegida e só de ida.** `PUT` cifra com `IDataProtectionProvider` (propósito `Esclari.ConfiguracaoIa`); `GET` devolve `chaveConfigurada`. A chave nunca entra em log: o log da chamada ganha `provedor`, não a chave nem o cabeçalho.
7. **Teste antes de gravar.** O `PUT` com chave nova faz uma chamada de embeddings (1 texto curto) ao Google; 400 (o Google responde assim a chave inválida), 401 ou 403 vira 422, falha de rede/5xx vira 502 e nada é gravado. Sem chave no corpo, mantém a gravada.
8. **Sem fallback.** Falha do provedor ativo = `sem_base` como hoje (`provedor_http_*`), nunca outro provedor.
9. **Lista fechada de modelos** em código (`ModelosDeIa`): OpenAI `gpt-6-luna`; Google `gemini-3.1-flash-lite`, `gemini-3.5-flash-lite`, `gemini-3.6-flash`; embeddings Google `gemini-embedding-001`, OpenAI `text-embedding-3-small`. Padrão do Google: `gemini-3.1-flash-lite` (o `gemini-2.5-flash` está descontinuado e a página oficial de preços manda para o 3.5 Flash-Lite em 01/12/2026).

## Landing

- **Tabela** `configuracao_ia`: `id bigint identity PK`, `instituicao_id bigint not null` (FK `instituicao`, índice único), `provedor text not null`, `chave_protegida text null`, `modelo text null`, `modelo_embeddings text null`, `atualizada_em timestamptz not null`. Rejeitada: colunas em `instituicao`.
- **Coluna** `trecho_fonte.embedding_provedor text null`; migration preenche `openai` onde `embedding is not null`. Rejeitada: coluna de vetor por provedor.
- **Rotas** (grupo admin, `IntegracoesGerenciar`):
  - `GET /api/admin/ia` → 200 `{ provedor, chaveConfigurada, modelo, modeloEmbeddings, padraoDaPlataforma: { provedor, modelo, modeloEmbeddings }, modelosPermitidos: { chat: [...], embeddings: [...] } (as listas são as do Google; a OpenAI usa o padrão fixo da plataforma), trechos, indexados }`; 403 sem permissão.
  - `PUT /api/admin/ia` corpo `{ provedor, chave?, modelo?, modeloEmbeddings? }` → 200 com o mesmo corpo do `GET`; 400 (provedor desconhecido, modelo fora da lista, chave vazia ou acima de 200 caracteres, `google` sem chave); 403; 422 chave recusada; 502 Google indisponível no teste. Rejeitado: um `POST` de teste separado (deixaria a tela salvar uma chave não testada).
- **Config** `Llm:*` continua como padrão da plataforma, sem renomear chaves.
- **Trigger** `protege_trecho_fonte` (Rag): recusava apagar um vetor gravado. A migration `ConfiguracaoIa` o recria permitindo só **zerar** o `embedding` (NULL); trocar um vetor por outro vetor continua recusado. Sem isso a reindexação ao trocar de provedor não é possível. Rejeitada: apagar e recriar os trechos (perde o histórico de citações que apontam para `trecho_fonte`).

## Risks / Trade-offs

- [Endpoint compatível do Google está em beta, segundo a própria página] → tarefa 1.1 prova `max_tokens`, `response_format` e `file` com chamada real manual (chave do dono, fora de teste automatizado); se algum campo falhar, o adaptador o troca ou omite.
- [PDF escaneado não tem texto] → `sem_base` com `anexo_pdf_sem_texto` e aviso na tela; resolvido de vez pela change `leitura-de-pdf-com-ocr`.
- [Texto do PDF é conteúdo do aluno e pode conter instrução] → entra rotulado como dado, como as demais mensagens (regra de `protecao-injecao`).
- [Reindexar derruba a busca por um tempo] → progresso visível na tela, o assistente responde `sem_base` só para o que ainda não foi indexado; é aceitável porque não há produção. A tela avisa antes de confirmar.
- [Custo de reindexação cai na chave da instituição] → o aviso da tela cita o custo (embeddings do Google a US$ 0,15 por 1M de tokens, segundo a página oficial de preços em 29/11/2026).
- [Chave vazada em log ou erro] → teste que varre os logs capturados; a chave nunca vai em `ProblemDetails`.
- [Troca durante conversa em andamento] → a próxima mensagem já usa o provedor novo; mensagens antigas guardam `modelo` e continuam como estão.
- [LGPD: dado de aluno vai ao Google] → o aviso na tela exige tier pago; a decisão é da instituição.

## Migration Plan

1. Migration `ConfiguracaoIa`: cria a tabela e a coluna e marca os trechos com vetor como `openai`.
2. Código novo lê a configuração; sem linha = comportamento idêntico ao de hoje (os testes atuais devem passar sem mudança).
3. Rollback: voltar o código e reverter a migration (a coluna e a tabela são aditivas, sem perda de dado).

## Open Questions

- O número exato de modelos da lista fechada pode mudar com o catálogo do Google; só altera a constante `ModelosDeIa`.

## Prova do endpoint do Google (tarefa 1.1, 29/11/2026)

Chamadas reais a `https://generativelanguage.googleapis.com/v1beta/openai/` com chave de teste do dono (não registrada aqui). Corpo igual ao de hoje, mais o que cada linha varia:

| Chamada | Modelo | Resultado |
|---|---|---|
| `chat/completions` com `max_tokens` 2000, `reasoning_effort` `minimal`, `response_format` `json_object` | `gemini-3.1-flash-lite` e `gemini-3.5-flash-lite` | HTTP 200, conteúdo `{"tipo":"resposta","texto":"Oi!"}` |
| o mesmo com `max_completion_tokens` no lugar de `max_tokens` | os dois | HTTP 200 (os dois nomes são aceitos; o plano mantém `max_tokens`) |
| `reasoning_effort` `none` | `gemini-3.1-flash-lite` | HTTP 200 |
| `reasoning_effort` `none` | `gemini-3.5-flash-lite` | **HTTP 400** `INVALID_ARGUMENT`: confirma que o Google precisa de `minimal` |
| parte `file` (PDF, `data:application/pdf;base64`) | os dois | **HTTP 400** `Invalid content part type: file`: confirma a extração do texto no servidor |
| `embeddings` sem `dimensions` | `gemini-embedding-001` | HTTP 200, vetores de **3072** posições |
| `embeddings` com `dimensions` 1536 | `gemini-embedding-001` | HTTP 200, 1536 posições (aceito, mas não documentado; o plano segue com corte e normalização no cliente) |

Oscilações vistas: um 503 "alta demanda" e um timeout em chamadas isoladas; a segunda tentativa passou. O adaptador não faz retentativa (AD de falha: `sem_base`), o que já está no requisito `Falha do provedor`.

Nenhum campo do adaptador muda por causa da prova: `max_tokens`, `minimal`, `json_object` e a extração de PDF ficam como decididos.
