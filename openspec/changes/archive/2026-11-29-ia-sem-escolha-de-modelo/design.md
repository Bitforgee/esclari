# Design

## Context

A change `provedor-de-ia-por-instituicao` (AD-089) deixou o gestor escolher, com o Google ativo, o modelo do chat (3 opções) e o dos embeddings (1 opção). `ProvedorDeIa.De(linha)` lê `linha.Modelo` e `linha.ModeloEmbeddings` e cai no padrão quando nulos. `AlterarIa` valida os dois contra listas fechadas em `ModelosDeIa`, grava em `ConfiguracaoIa.Ativar(...)` e reindexa quando o provedor **ou** o modelo de embeddings muda. A tela `Ia.tsx` tem dois `SeletorDeModelo`.

## Goals / Non-Goals

**Goals:** o gestor decide só provedor e chave; o modelo é fixo por provedor, definido em código; a tela fica mais simples e clara sobre o que está ativo.

**Non-Goals:** novos provedores, escolher modelo no nível da plataforma por tela, mudar a lista de modelos, mexer no fluxo de reindexação ou no teste da chave, mexer em OpenAI/`Llm:*`.

## Decisions

1. **Modelos fixos em `ModelosDeIa`.** Ficam só as constantes `PadraoChatOpenAi`, `PadraoEmbeddingsOpenAi`, `PadraoChatGoogle`, `PadraoEmbeddingsGoogle`; somem `ChatGoogle` e `EmbeddingsGoogle` (as listas). `ProvedorDeIa.De` passa a usar sempre as constantes do Google.
2. **Remover as colunas** `modelo` e `modelo_embeddings` de `configuracao_ia`. Manter colunas mortas confunde o próximo leitor e deixa um valor antigo "valendo" na cabeça de quem olha o banco. A migration não perde dado que o sistema ainda use: o único modelo de embeddings permitido era o padrão, e o de chat passa ao padrão.
3. **`ConfiguracaoIa.Ativar(provedor, chaveProtegida, agora)`** e `VoltarAoPadrao(agora)`.
4. **Reindexar só quando o provedor muda.** A condição de `AlterarIaHandler.Gravar` perde `ModeloEmbeddings`. Trocar a chave com o mesmo provedor não reindexa (a chave nova já foi testada com uma chamada de embeddings).
5. **Contrato.** `PUT` aceita `{ provedor, chave? }`; `System.Text.Json` ignora `modelo`/`modeloEmbeddings` de clientes antigos (sem 400). `GET`/`PUT` respondem `{ provedor, chaveConfigurada, modelos: { openai: { chat, embeddings }, google: { chat, embeddings } }, trechos, indexados }`. Some `padraoDaPlataforma` (substituído por `modelos.openai`).
6. **Tela por cartões de provedor** (pesquisa de 29/11/2026: o Raycast "bring your own key" escolhe o provedor, pede a chave e valida com o provedor antes de salvar; o dx0 mantém a chave da plataforma até o cliente informar a dele e volta a ela quando a chave é removida; o Cursor pede só a chave, por provedor, e avisa o alcance da chave). Aplicado aqui: dois cartões radio (OpenAI "padrão da plataforma, nada a configurar" e Google "com a chave da instituição"), cada um com a linha "Modelos usados: chat X, busca Y"; o campo da chave e os avisos de LGPD e custo só aparecem no cartão do Google escolhido; a chave guardada aparece como "Chave guardada" com a ação "Trocar a chave"; salvar segue com confirmação e progresso de indexação. Sem componente novo fora de `ui/`: usa `Label`, `Input`, `Alert` e `Button` existentes e os tokens de `index.css`.
7. **Texto da confirmação:** troca de provedor mantém o texto de reindexação; só trocar a chave diz "A nova chave passa a valer na próxima mensagem dos alunos."

## Landing

- **Migration** `RemoverModelosDaConfiguracaoIa`: `ALTER TABLE configuracao_ia DROP COLUMN modelo, DROP COLUMN modelo_embeddings`. Gerada com `dotnet ef migrations add RemoverModelosDaConfiguracaoIa --project Esclari.Api --output-dir Dados/Migracoes`. Rejeitada: manter as colunas sem uso (valor antigo enganoso, alguém volta a lê-las depois).
- **Rotas** (sem mudar método, caminho ou permissão `IntegracoesGerenciar`):
  - `GET /api/admin/ia` → 200 `{ provedor: "openai"|"google", chaveConfigurada: bool, modelos: { openai: { chat: string, embeddings: string }, google: { chat: string, embeddings: string } }, trechos: int, indexados: int }`; 403 sem permissão.
  - `PUT /api/admin/ia` corpo `{ provedor, chave? }` → 200 com o corpo do `GET`; 400 (provedor desconhecido, chave vazia ou acima de 200, `google` sem chave quando não há uma guardada), 403, 422 (Google recusou a chave), 502 (falha de rede). Rejeitada: devolver 400 para `modelo` enviado (quebra clientes antigos sem ganho; o servidor só não o usa).
- **Resposta** `IaDados`: `Provedor`, `ChaveConfigurada`, `Modelos(Openai, Google)` com `ModeloPar(Chat, Embeddings)`, `Trechos`, `Indexados`; somem `Padrao` e `Permitidos`.
- **AD-090** em `openspec/decisoes.md`: os modelos de IA são fixos pela plataforma; a instituição só escolhe provedor e chave. Altera o AD-089, que previa lista fechada de modelos escolhida pelo gestor.

## Risks / Trade-offs

- Uma instituição que usava `gemini-3.6-flash` volta ao `gemini-3.1-flash-lite`: o chat pode ficar um pouco menos capaz. Mitigação: mudar o padrão da plataforma é um commit com teste, não um formulário.
- Cliente antigo que envia `modelo` não percebe que foi ignorado. Mitigação: o único cliente é a própria tela, publicada junto.

## Migration Plan

Aplicada na subida da API (`Database.Migrate`). Reverter: o `Down` da migration recria as duas colunas nulas (sem recuperar os valores).

## Open Questions

Nenhuma: os dois pontos de produto estão em `proposal.md` com o padrão assumido.
