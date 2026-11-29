# Proposal

## Why

As instituições têm parceria com o Google e querem o Gemini como IA do assistente, com a conta e a chave delas. Hoje o provedor é um só para a plataforma inteira (`Llm:BaseUrl`, `Llm:Modelo`, `Llm:ModeloEmbeddings`, `Llm:ChaveApi` no `.env`), então uma instituição não pode escolher. Não existe instituição em produção, então a troca de provedor ainda não tem dado real para migrar.

## What Changes

- O gestor da instituição ativa o **Google (Gemini)** na aba Integrações, informando a própria chave. Sem ativar, nada muda: vale o padrão da plataforma (OpenAI, `gpt-6-luna` e `text-embedding-3-small`).
- Com o Google ativo, **chat e busca (embeddings)** da instituição passam a usar o Google. A chave fica criptografada no banco e nunca volta pela API.
- Ao ativar ou desativar, os trechos da instituição são **reindexados** com o provedor novo; a busca só enxerga vetores do provedor ativo.
- O gestor escolhe o modelo de chat e o de embeddings dentro de uma lista fechada; vazio = padrão do provedor.
- Nova tabela `configuracao_ia` e nova coluna `trecho_fonte.embedding_provedor` (migration).
- **BREAKING (interno):** `Embeddings`, `Assistente` e `ChamarProvedor` deixam de ler `Llm:*` direto e passam a receber a configuração resolvida da instituição; `Llm:*` vira o padrão da plataforma.

## Capabilities

### New Capabilities
- `provedor-de-ia`: escolha do provedor de IA por instituição (OpenAI padrão ou Google), chave própria protegida, modelos e reindexação dos trechos ao trocar.

### Modified Capabilities
<!-- openspec/specs está vazio: o comportamento atual do assistente está só nas features arquivadas (rag, escopo-do-assistente). -->

## Impact

- API: `Esclari.Api/Assistente/` (`Embeddings`, `Respostas/Assistente`, `ChamarProvedor`, `CorpoDoProvedor`, `Busca/IndexarTrechos`, `Busca/ComandoAvaliarBusca`), `Mcp/FerramentasMcp`, `Conhecimento/BuscarFontes`, rotas novas em `Administracao/Integracoes/`, entidades em `Dados/`.
- Web: nova seção "IA" em `web/src/administracao/integracoes/`.
- Banco: migration nova (tabela e coluna); os trechos existentes ficam marcados `openai`.
- Dependência externa nova: API OpenAI-compatível do Google (`generativelanguage.googleapis.com/v1beta/openai/`). O custo passa a ser da instituição (chave dela).
- LGPD: com o Google ativo, o texto dos alunos e dos artigos vai ao Google. A tela exige conta paga (o tier pago não usa o conteúdo para treino) e avisa o gestor.

## Dimensões

- Validação e limites: chave vazia, só espaços ou acima de 200 caracteres recusada (400); modelo fora da lista fechada recusado (400). Requisitos `Ativar o Google` e `Modelos`.
- Falha parcial: a chave é testada com uma chamada de embeddings antes de gravar; falha no teste não grava nada (422). Requisito `Testar a chave`.
- Duplicatas: n/a - existe no máximo uma configuração por instituição (índice único); salvar de novo substitui.
- Autorização: só quem tem `Funcoes.IntegracoesGerenciar`; outra instituição nunca lê nem altera (filtro global). Requisito `Permissão e isolamento`.
- Concorrência: duas trocas seguidas deixam vencer a última; a reindexação é idempotente por trecho. Requisito `Reindexar ao trocar`.
- Ciclo de vida dos dados: desativar apaga a chave; trocar o provedor apaga os vetores do anterior. Requisitos `Desativar` e `Reindexar ao trocar`.
- Dependência externa: Google fora do ar ou chave revogada faz o assistente responder `sem_base`, sem cair para a OpenAI sozinho (a instituição não aceitou mandar dados para a OpenAI). Requisito `Falha do provedor`.
- Transições de estado: openai → google → openai, cada uma reindexa. Requisito `Reindexar ao trocar`.
- Observabilidade: o log da chamada ao provedor passa a incluir `provedor`; a tela mostra "X de Y trechos indexados". Requisito `Progresso da indexação`.

## Celular

- celular 360×780: formulário em uma coluna, campos e botão com largura total, sem rolagem horizontal.
- celular deitado 844×390: mesma tela, botão Salvar alcançável por rolagem vertical, sem corte.
- teclado aberto: o campo da chave continua visível ao digitar, como no formulário do Moodle.
- toque: alvos de 44 px; a chave é campo de senha com botão mostrar/ocultar de 44 px.

## Perguntas em aberto (padrão assumido)

Respondidas pela documentação oficial do Google (`aistudio.google.com/docs/openai` e `/docs/embeddings`, lidas em 29/11/2026):

- `reasoning_effort`: aceito (`minimal`, `low`, `medium`, `high`), mas o valor `none` que o código envia hoje só vale para os modelos 2.5; nos Gemini 3 o raciocínio não desliga. Decisão: com o Google o adaptador envia `minimal`.
- `response_format` estruturado: a página só mostra os auxiliares `parse` dos SDKs, que enviam `json_schema`. Tratado como aceito.
- `max_completion_tokens`: a página não cita nem ele nem `max_tokens`. Padrão assumido: o Google recebe `max_tokens`. Confirmar na tarefa 1.1.
- Parte `file` (PDF) no chat: **não existe** na página (só `text`, `image_url`, `input_audio`). Decisão: com o Google ativo, imagens seguem como `image_url` e o PDF anexado em conversa tem o **texto extraído no servidor com o `LeitorDePdf` (PdfPig)** e vai como parte de texto. PDF sem texto (escaneado) gera `sem_base` com o motivo `anexo_pdf_sem_texto`; o OCR fica para a change `leitura-de-pdf-com-ocr`. PDFs de artigos e documentos da base não são afetados (já viram texto). A OpenAI continua recebendo o PDF como `file`.
- Embeddings: o `gemini-embedding-001` sai com 3072 dimensões, não normalizado quando truncado; a página não cita `dimensions` no endpoint compatível. Padrão assumido: pedir sem `dimensions`, cortar para as 1536 primeiras posições (o corte é o que `output_dimensionality` faz) e normalizar (L2) no cliente.
- Se o Google falhar, cair para a OpenAI? Não, por causa da LGPD acima.
