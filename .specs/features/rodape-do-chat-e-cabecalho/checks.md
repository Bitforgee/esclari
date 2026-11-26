# Rodapé do chat e cabeçalho de Instituições checks

Profile: ui
Plan: none - mudança em 3 arquivos de produto sem porta difícil de desfazer (`## Intent` abaixo). Decisões do dono no AD-088.
Base: `635dd50`

## Intent

A rodada de e2e de 26/11 achou dois defeitos de tela. No Assistente, a conversa fica no fluxo da página e o rodapé com o compositor é `sticky`: quando chega uma resposta ou o aviso de erro do envio, nada rola a página, e o conteúdo novo nasce embaixo do rodapé (a 360×740 o aviso "Falha no serviço." fica atrás de "Enviar"). O rodapé também cresceu a 360 px: o placeholder aprovado quebra em 2 linhas (o campo vazio vai de 44 para 68 px) e "Falar com atendente" e "Encerrar conversa" precisam de 331 px numa linha de 328 px, então caem em 2 fileiras. No console da plataforma, a casca põe o título "Instituições" (h1 de 28 px) acima da página, e o botão "Nova instituição" fica uma linha abaixo, contra o plano `instituicoes-plataforma` ("cabeçalho com o título e o botão à direita"); vem de 18/11.

Depois desta mudança, a página do Assistente rola até o fim quando chega mensagem, o indicador de digitação ou o aviso de erro, sem rolar na abertura sem mensagens; o placeholder é "Pergunte à instituição…" numa linha; abaixo de 380 px de largura o ícone de mão some e os dois botões ficam numa fileira. Em Instituições, título e botão ficam na mesma linha. Dois testes antigos passam a afirmar o que o dono decidiu no AD-088: o C10 de `ajustes-guidelines-web` só a 390×844 (o AC 10 dele) e o C9 com zoom máximo igual a 100% (AD-042).

8 checks in 3 slices · 0 one-way doors · 0 open

## Checks

### S1 - rodapé do Assistente · 3 files · 31 KB · ~8k

**C1** - Em 360×780 com a conversa em andamento, "Falar com atendente" e "Encerrar conversa" ficam na mesma fileira (topo com diferença de até 1 px) e o ícone de mão de "Falar com atendente" não ocupa espaço (largura 0); em 390×844 o ícone aparece com 16 px de largura (AC 15 de `chat-como-chatgpt`; AD-088 item 2)
Proof: `npm --prefix web run e2e -- rodape-do-chat.spec.ts -g "C1 "`

**C2** - O campo "Mensagem" tem o placeholder "Pergunte à instituição…" e, vazio, mede 44 px de altura (±1) em 360×780 (AC 16 de `chat-como-chatgpt` emendado pelo AD-088 item 1)
Proof: `npm --prefix web run e2e -- rodape-do-chat.spec.ts -g "C2 "`
Proof: `npm --prefix web test -- src/assistente/textos.test.tsx -t "textos Assistente"`

**C3** - Em 360×740, depois que a resposta do assistente chega, a base do último balão do assistente fica no máximo 1 px abaixo do topo do rodapé fixo; depois de um envio que volta 500, a base do aviso "Falha no serviço." também (AC 37 de `chat-como-chatgpt`)
Proof: `npm --prefix web run e2e -- rodape-do-chat.spec.ts -g "C3 "`
Proof: `npm --prefix web run e2e -- arranjo.spec.ts -g "erro abaixo do compositor"`
Proof: `npm --prefix web run e2e -- guidelines.spec.ts -g "C72 todos os alvos"`

**C4** - Sem mensagens, abrir o Assistente em 360×780 deixa a página no topo (`scrollY` 0) e o título das boas-vindas inteiro na tela
Proof: `npm --prefix web run e2e -- rodape-do-chat.spec.ts -g "C4 "`

### S2 - cabeçalho de Instituições · 4 files · 22 KB · ~6k

**C5** - Em 1440×900, em `/plataforma/instituicoes`, há um só heading "Instituições", de nível 1, e o centro vertical do botão "Nova instituição" fica dentro da faixa vertical desse heading; a borda direita do botão alinha com a da tabela (±1 px) e o topo do botão fica a até 25 px do topo da área de conteúdo (plano `instituicoes-plataforma`, Screens)
Proof: `npm --prefix web run e2e -- instituicoes.spec.ts -g "C5 "`
Proof: `npm --prefix web run e2e -- instituicoes.spec.ts -g "1440 px"`

**C6** - As outras telas do console seguem com o título da casca: `/plataforma/auditoria` mostra um só heading "Auditoria" de nível 1, e o detalhe de uma instituição mostra o heading "Instituição" de nível 1
Proof: `npm --prefix web test -- src/plataforma/menu.test.tsx -t "C6 "`
Proof: `npm --prefix web test -- src/plataforma/implantacao.test.tsx -t "criar leva a implantacao"`

### S3 - testes alinhados ao AD-088 · 1 file · 9 KB · ~3k

**C7** - O C10 de `ajustes.spec.ts` roda a 390×844, com 3 anexos de nomes curtos e de nomes longos, e o link "Sua solicitação" não cruza o compositor; o 360×780 sai do C10 (AC 10 de `ajustes-guidelines-web`; AD-088 item 3)
Proof: `npm --prefix web run e2e -- ajustes.spec.ts -g "C10 "`

**C8** - O C9 de `ajustes.spec.ts` afirma que o zoom máximo do canvas é 1 (100%, AD-042) e que nele cada `Handle` mede 44×44 px ou mais (AD-088 item 4)
Proof: `npm --prefix web run e2e -- ajustes.spec.ts -g "C9 "`

## Coverage

| Set (size) | Member -> proof | Unproven |
| --- | --- | --- |
| telas do Assistente medidas (3) | 360×780 C1 C2 C4 · 390×844 C1 · 360×740 C3 | - |
| gatilhos da rolagem até o fim (4) | resposta chega C3 · envio com erro C3 · indicador de digitação C3 (teste "indicador de digitação de um envio com foto", com o envio retido) · arquivo escolhido com a conversa aberta C3 (prova `guidelines.spec.ts` -g "todos os alvos", trecho "com arquivo escolhido") | - |
| quando não rolar (1) | abertura sem mensagens C4 | - |
| largura do ícone de mão (2) | abaixo de 380 px C1 · a partir de 380 px C1 | - |
| telas do console com título (3) | Instituições C5 · Auditoria C6 · Instituição (detalhe) C6 | - |
| decisões do AD-088 (4) | placeholder C2 · ícone C1 · teste do AC 10 só a 390 C7 · zoom 100% C8 | - |

- Nenhum check afirma status de rota: nenhuma rota da API muda.
- C3 mede o indicador de digitação com o envio retido, numa conversa sem avaliação na tela e mais alta que a tela.

## Emendas

- **E1 (26/11, depois do Verify da rodada 1, só provas):** a rodada 1 achou dois mutantes vivos. (1) C4 rolava a página na abertura sem mensagens a 844×390 e passava, porque a 360×780 a página ainda não cresceu quando o efeito roda: o teste do C4 passa a medir também 844×390 (a afirmação "abre no topo" vale nas duas). (2) Tirar `pendente` das dependências passava, porque o indicador de digitação não era medido: entrou o teste "C3 ... indicador de digitação de um envio com foto", com três trocas do tipo `pergunta` (sem avaliação) e o envio com foto retido. Nenhum código de produto mudou.

## Test policy

O repositório já responde as duas perguntas para esta mudança: o AGENTS.md (seção Testes) põe arranjo e medida de tela em e2e Playwright com a API simulada e texto da interface em Vitest; não há decisão de domínio nem rota nova.

| Code | Required proofs | Coverage expectation |
| --- | --- | --- |
| Layout e rolagem (decide quando rolar: com ou sem mensagens) | e2e na tela medida | um caso por gatilho e o caso de não rolar |
| Texto da interface | Vitest | o texto literal |

Evidence:

- `web/src/assistente/Assistente.tsx`: a rolagem tem 1 ponto de decisão (há mensagens ou não) -> decides, provado em C3 e C4
- closest analogue: `e2e/arranjo.spec.ts` "erro abaixo do compositor", mesma medida de caixas no Assistente

## Swept

- validation: n/a - nenhuma entrada nova; o campo e seus limites não mudam
- failure modes: C3 (aviso de erro do envio fica visível)
- idempotency: n/a - nada é gravado
- authorization: existing - rotas exigem `assistente.usar` (AD-076) e a sessão `Plataforma` (AD-073)
- concurrency: n/a - só layout e rolagem no navegador
- data lifecycle: n/a - nada no banco nem no aparelho
- dependency failure: C3 (API do envio responde 500)
- state transitions: C4 (sem mensagens não rola), C3 (com mensagens rola)
- observability: n/a - nenhum log novo

## Out of scope

- Teste "o corpo rola" do diálogo "Novo usuário" (`ux.spec.ts`) - falha igual na base `d2aa01e`: o formulário cabe em 609 px; o app não mudou, a premissa do teste (`revisao-ux`) é que ficou velha. Decisão do dono à parte.
- Os 6 e2e do painel de Indicadores antigo (`identidade`, `arranjo`) - reescrita a partir do plano `indicadores-claros`, feature própria.
- Specs `*-real` com 429 do limite de login - investigação própria.
- Compactar o rodapé a 360×780 com 3 anexos (AD-088 item 3 escolheu alinhar o C10 ao AC 10).

## Handoff

- S1 = 8k, S2 entra em `plataforma/` com 14k, S3 fecha em 17k; `wc -c` dos 7 arquivos tocados = 68 KB / 4 = 17k, abaixo do budget de 150k - one builder
