# Proposal

## Why

Na aba Integrações → IA, o gestor da instituição escolhe o modelo do chat e o modelo da busca (embeddings) do Google. Isso não é seguro nem inteligente: o gestor não tem como saber qual modelo responde bem, custa quanto ou respeita o prompt do assistente, e um modelo trocado sem teste degrada as respostas; já trocar o modelo de embeddings obrigaria a reindexar tudo. O que a instituição precisa decidir é só **se usa o Google** e, se usar, **com qual chave**. Modelo é decisão da plataforma, testada por nós.

## What Changes

- A tela deixa de mostrar os seletores "Modelo do chat" e "Modelo da busca (embeddings)". Fica: escolha do provedor (OpenAI padrão, Google opcional), campo da chave do Google e os avisos de LGPD e custo.
- Cada provedor vira um cartão de escolha (inspirado nos fluxos "traga sua chave" do Raycast, do Cursor e do dx0: o padrão da plataforma já vem ativo e não pede nada; a chave só aparece no cartão do provedor escolhido; tirar a chave volta ao padrão). Os modelos aparecem só como texto informativo ("Modelos usados: ...").
- A API deixa de aceitar `modelo` e `modeloEmbeddings` no `PUT /api/admin/ia` (campos desconhecidos são ignorados) e deixa de devolver `modelo`, `modeloEmbeddings` e `modelosPermitidos` no `GET`; passa a devolver `modelos` com o chat e os embeddings de cada provedor, fixos pela plataforma.
- Os modelos do Google ficam fixos em código: chat `gemini-3.1-flash-lite`, embeddings `gemini-embedding-001`. OpenAI continua `Llm:*` da plataforma.
- As colunas `configuracao_ia.modelo` e `configuracao_ia.modelo_embeddings` são removidas por migration.
- Trocar só a chave (mesmo provedor) não promete reindexação e não reindexa.

## Capabilities

### New Capabilities
<!-- nenhuma -->

### Modified Capabilities
- `provedor-de-ia`: o requisito `Modelos` (lista fechada escolhida pelo gestor) vira `Modelos fixos pela plataforma`.

## Impact

- API: `Administracao/Integracoes/AlterarIa.cs`, `IaDados.cs`; `Dados/Ia/ModelosDeIa.cs` e `ConfiguracaoIa.cs`; `Dados/Mapeamento/ConfiguracaoIaMapeamento.cs`; `Assistente/Busca/ProvedorDeIa.cs` (usa os padrões fixos).
- Banco: migration que remove duas colunas nulas. Linhas existentes com modelo diferente do padrão passam a usar o padrão: no chat o efeito é só a troca de modelo; nos embeddings só existe um modelo permitido hoje, então nenhum vetor fica inválido e nada é reindexado.
- Web: `web/src/administracao/integracoes/Ia.tsx`, `ia.test.tsx`, `web/e2e/ia.spec.ts`.
- Testes da API: `IaAdminTests`, `ConfiguracaoIaDominioTests`, `ProvedorDeIaTests`, retrato de rotas (inalterado: as rotas não mudam).
- Contrato muda (resposta do `GET`/`PUT`); o único consumidor é a própria tela.
- Sem dependência externa nova.

## Dimensões

- Validação e limites: chave vazia, só espaços ou acima de 200 caracteres segue 400; `modelo`/`modeloEmbeddings` enviados por cliente antigo são ignorados, sem 400. Requisitos `Ativar o Google` e `Modelos fixos pela plataforma`.
- Falha parcial: n/a - a mudança só remove campos; o teste da chave antes de gravar continua (422/502).
- Duplicatas: n/a - uma configuração por instituição, como antes.
- Autorização: n/a - rotas e permissão `IntegracoesGerenciar` não mudam; requisito `Permissão e isolamento` segue valendo.
- Concorrência: n/a - sem estado novo.
- Ciclo de vida dos dados: a migration descarta o modelo escolhido antes; a reindexação passa a acontecer só ao trocar de provedor. Requisito `Reindexar ao trocar`.
- Dependência externa: n/a - o Google segue como está; modelos fixos reduzem o risco de a instituição escolher um modelo que o Google descontinua.
- Transições de estado: openai → google → openai como antes; trocar a chave com o Google já ativo não muda de estado nem reindexa.
- Observabilidade: o log da chamada continua com `provedor`; o modelo usado passa a ser sempre o fixo da plataforma.

## Celular

- celular 360×780: cartões de provedor e campo da chave em uma coluna, largura total, sem rolagem horizontal.
- celular deitado 844×390: mesma tela; Salvar alcançável por rolagem vertical, sem corte.
- teclado aberto: o campo da chave continua visível ao digitar.
- toque: cartões, botão mostrar/ocultar e Salvar com alvo mínimo de 44 px.

## Perguntas em aberto (padrão assumido)

- Mostrar os modelos em uso? Padrão assumido: sim, só como texto, para transparência com o gestor (e para o DPO da instituição saber o que recebe os dados). Fácil de tirar.
- Atualizar a lista de modelos no futuro? Padrão assumido: muda em código, com teste e AD novo; a instituição não é consultada.
