# Fluxos de atendimento com caminhos, só em lista

Profile `ui` (feature com tela). Base: `git rev-parse HEAD` no início do Apply. Revê `fluxos-atendimento` (AD-041, AD-042), `editor-fluxo-integrado` (AD-046, AD-047) e `fluxos-e-listas-n8n` (AD-086). Decisão nova reservada: **AD-097** (entra em `openspec/decisoes.md` na aprovação).

## Why

O cadastro de fluxo tem duas telas para a mesma coisa: um canvas estilo n8n (`@xyflow/react`) e uma lista. O fluxo, porém, é só uma fila de 1 a 5 etapas. O canvas desenha uma linha reta e traz problemas que a lista não tem: etapa "Fora da cadeia", "Ligue todas as etapas ao Início", posições x/y no banco, zoom e atalhos. No celular ele nem aparece.

O que falta ao gestor é **condição**, não desenho. Hoje "Direito noturno vai para um setor, o resto para a coordenação" exige um fluxo separado por curso e semestre ("abrangência"). Não há como usar turno nem modalidade, porque a matrícula não tem esses dados. Pedido do dono em 30/11: "quero simplificar e deixar o mais simples possível", "tem também modalidade, turno", "deixe sempre um fluxo padrão ao criar uma instituição", e o curso do aluno vem da matrícula ("o aluno pode estar em mais de um curso", "iniciou um, trancou e está em outro").

As pesquisas (30/11) apontaram três padrões:
- **Roteamento por lista de regras.** Os helpdesks roteiam chamados com regras em lista ou formulário: Dynamics 365 routing rule sets, gatilhos do Zendesk, branches do Intercom, Jira Automation. O canvas livre aparece em automação e bot (n8n, Freshservice, Blip, Typebot), não em roteamento de chamado.
- **Primeira regra que casar, mais um padrão.** É o padrão do Dynamics 365 (`hit-first` e fila de fallback), do Zapier Paths ("Fallback") e do Intercom ("Else"). Ordena-se do específico para o geral.
- **Lista acessível.** Reordenar por botões subir/descer com nome é a forma acessível (Atlassian Design, GitHub Blog). O React Flow só "ajuda" na WCAG.

## What Changes

- **Um fluxo por categoria, com caminhos.** Cada versão do fluxo tem uma lista ordenada de **caminhos**.
  - Cada caminho tem condições sobre a matrícula do chamado (curso, semestre, turno, modalidade) e uma cadeia de 1 a 5 etapas, como a de hoje.
  - Vale o **primeiro caminho que casar**. O último caminho é sempre **"Para os demais alunos"** (o "senão"): não tem condição e não pode ser removido nem movido.
  - **BREAKING (dados):** a abrangência (`fluxo.curso_id`, `fluxo.semestre`) deixa de existir. A migration junta os fluxos de cada categoria num só, e cada fluxo por curso ou semestre vira um caminho.
- **A condição vale na entrada.** O sistema escolhe o caminho quando o chamado é criado e guarda essa escolha no chamado. Subir (botão ou prazo) continua sendo "a próxima etapa do mesmo caminho". Não há percurso de grafo, que é a objeção do AD-041 ao nó de condição.
- **Editor só em lista, igual no celular e no desktop.**
  - **BREAKING (web):** sai o canvas, o alternador Lista/Canvas, os atalhos do canvas (AD-086), a dependência `@xyflow/react` e as posições x/y.
  - Continuam: rascunho e publicação, o Simulador (agora com turno e modalidade, mostrando qual caminho vale), Ctrl+S e "Sair sem salvar?".
- **Cada etapa diz quando é pulada.** O editor escreve, sem precisar simular, quando cada etapa é pulada (setor inativo, curso sem coordenação, turma sem liderança, atendimento direto). As regras de pulo não mudam: o código continua decidindo, nunca o gestor (AD-041).
- **Criar fluxo só pede a categoria.** O diálogo não pede mais abrangência. Uma categoria tem no máximo um fluxo. A aba Fluxos lista uma linha por categoria, com o número de caminhos e a situação.
- **Matrícula ganha turno e modalidade**, ambos opcionais.
  - Turno: `MATUTINO`, `VESPERTINO`, `NOTURNO` ou `INTEGRAL` (Censo da Educação Superior).
  - Modalidade: `PRESENCIAL`, `SEMIPRESENCIAL` ou `EAD`.
  - O CSV de matrículas aceita o cabeçalho de 7 colunas de hoje e um novo, de 9 colunas, que acrescenta `turno;modalidade`; "Baixar modelo" passa a baixar o de 9. Hoje matrícula só entra por CSV (não há edição por usuário) e assim continua.
- **Fluxo padrão ao criar instituição.** Toda instituição continua nascendo com o setor "Triagem", a categoria "Não classificado" e um fluxo publicado cujo caminho "Para os demais alunos" termina na Triagem, agora no modelo novo. Categoria sem fluxo segue o fluxo de "Não classificado", como hoje.
- **Matrícula do chamado: nada muda.** Só conta matrícula `ATIVA`, então a trancada fica de fora. Se o aluno tem uma matrícula ativa, ela é usada. Se tem várias, ele escolhe (`Transferencia.Matricula`). As condições olham a matrícula guardada no chamado.

## Capabilities

### New Capabilities

- `fluxos-de-atendimento`: como a categoria e a matrícula do chamado escolhem o caminho e a etapa, como o chamado sobe, e como o gestor edita, simula e publica o fluxo. Os ADs 041/042/046/079/086 são anteriores ao OpenSpec e não deixaram spec. Esta é a primeira.
- `matriculas`: os dados da matrícula que o roteamento usa (curso, semestre, situação, turno, modalidade) e as formas de carregá-los (importação por CSV).

### Modified Capabilities

Nenhuma (não há spec de fluxo nem de matrícula em `openspec/specs/`).

## Impact

| Onde | O que muda |
| --- | --- |
| Banco | nova `caminho_fluxo` e nova `condicao_caminho`. `etapa_fluxo` ganha `caminho_fluxo_id` e perde `pos_x`/`pos_y`. `fluxo` perde `curso_id`/`semestre`, e a chave única passa a ser (instituição, categoria). `chamado` ganha `caminho_fluxo_id`. `matricula` ganha `turno` e `modalidade`. A migration junta os fluxos e reaponta os chamados (design, Landing) |
| API | `GET /api/admin/fluxos`, `POST /api/admin/fluxos`, `PUT .../rascunho` e `POST .../simular` mudam de forma (design, Landing). A importação de matrículas aceita `turno` e `modalidade`. Nenhuma rota é removida |
| Domínio | `Fluxo`, `VersaoFluxo`, `EtapaFluxo`, novos `CaminhoFluxo` e `CondicaoCaminho`, `RoteamentoDeFluxo` (escolhe o caminho em vez da abrangência), `ConsultasDeFluxo`, `SubirPorPrazo`, `Criacao.Gravar`, `CargaInicial`, `CargaValidacao`, `Matricula`, `CsvMatriculas` |
| Web removido | `Canvas.tsx`, `NosDoCanvas.tsx`, `LigacaoComMais.tsx`, `desenho.ts`, `acoesDoCanvas.ts`, `apresentacaoDoCanvas.ts`, `useAtalhosDoCanvas.ts`, `PainelDoNo.tsx`, `DialogosDoCanvas.tsx`, `AdicionarEtapa.tsx` (menu do canvas) e os testes desse comportamento (`canvas`, `desenho`, `acoesDoCanvas`, `atalhosDoCanvas`). Também saem a regra de `@xyflow/react` em `web/src/test/estrutura.test.ts` e os mocks `ResizeObserver`/`DOMMatrixReadOnly` de `setup.ts`, se nada mais os usar. Os testes saem porque o **comportamento** sai, não para a suíte passar |
| Web novo ou mudado | `EdicaoDoFluxo`, `AreaDoRascunho` (só lista), `ListaDeEtapas`, novo `ListaDeCaminhos` e editor de condições, `Simulador`, `BarraDoEditor` (sem alternador), `grafo.ts` vira modelo de caminhos, aba Fluxos (`FormulariosDeCadastro`, `ordemDosFluxos`, `LinhasDosCadastros`), `Matriculas` (modelo do CSV) |
| E2E | `editor-fluxo.spec.ts`, `fluxos.spec.ts` e `fluxos-real.spec.ts` são reescritos para a lista com caminhos |
| ADs | AD-097 substitui, do AD-041, o canvas, a abrangência e a rejeição do nó de condição (no lugar dela: condição só na entrada); do AD-042, o canvas n8n; do AD-046, "abaixo de 768 px só a lista"; do AD-086, os atalhos do canvas. Continuam valendo: os três destinos, o pulo decidido em código, rascunho e publicação, `SUBIDA` sem contar como encaminhamento, a página dentro do app (AD-046/047) e a triagem por fluxo (AD-079) |
| Não muda | as regras de pulo, a escolha da matrícula, a liderança (AD-042), os indicadores, o MCP e o Moodle (que não traz turno nem modalidade) |

## Critérios de aceite (EARS)

### S1: Roteamento por caminhos

1. Quando um chamado é criado numa categoria que tem fluxo publicado, o sistema deve usar o primeiro caminho, na ordem da versão vigente, cujas condições casam todas com a matrícula do chamado. Dentro de um atributo vale qualquer um dos valores marcados; entre atributos, todos precisam casar.
2. Quando nenhum caminho com condição casa, o sistema deve usar o caminho "Para os demais alunos".
3. Se a matrícula não tem o atributo de uma condição (turno ou modalidade vazio), então essa condição não casa e o sistema deve seguir para o próximo caminho.
4. Quando o caminho é escolhido, o sistema deve gravar no chamado a versão, o caminho e a etapa. Subir por botão ou por prazo deve ir para a próxima etapa não pulada do **mesmo** caminho.
5. Se todas as etapas do caminho escolhido forem puladas, ou se a categoria não tem fluxo publicado, então o sistema deve seguir o fluxo de "Não classificado", como hoje.
6. Quando o gestor publica uma versão nova, os chamados abertos devem continuar na versão e no caminho que já tinham.

### S2: Editor em lista

7. Quando o gestor abre `/:slug/cadastros/fluxos/:id`, em qualquer largura, o sistema deve mostrar os caminhos como cartões numerados, cada um com uma frase das condições (ex.: "Se curso é Direito e turno é Noturno") e a cadeia de etapas. O canvas e o alternador Lista/Canvas não existem.
8. O cartão "Para os demais alunos" deve ficar sempre por último, sem condições e sem os botões mover e remover.
9. Quando o gestor toca em "Adicionar caminho", o sistema deve inserir um caminho antes de "Para os demais alunos". Com 10 caminhos (contando o último), o botão deve ficar desativado com o motivo escrito.
10. O sistema deve permitir mover um caminho para cima ou para baixo por botões com nome ("Mover caminho 2 para cima") e anunciar a nova posição numa região `aria-live`.
11. Quando o gestor adiciona uma condição, o sistema deve pedir o atributo (Curso, Semestre, Turno, Modalidade, cada um no máximo uma vez por caminho) e os valores marcáveis. Uma condição sem valor deve impedir o salvamento, com a mensagem no próprio cartão.
12. Cada etapa deve mostrar, em texto, quando é pulada: setor, "Pulada se o setor estiver inativo"; coordenação, "Pulada se o curso não tiver coordenação"; liderança, "Pulada se a turma não tiver liderança ou se for atendimento direto". A última etapa do caminho deve mostrar "Fim do caminho", sem campo de prazo.
13. Quando dois caminhos com condição têm exatamente as mesmas condições, o sistema deve avisar no segundo: "Este caminho nunca será usado: o caminho N tem as mesmas condições". O aviso não bloqueia. Quando um caminho tem condição de turno ou de modalidade, o cartão deve avisar "Matrículas sem turno não entram neste caminho" (ou "sem modalidade").
14. Rascunho e publicação continuam: "Salvar rascunho" (e Ctrl+S), "Publicar", "Descartar rascunho" e "Sair sem salvar?" fazem o que fazem hoje.

### S3: Simulador

15. Quando o gestor informa curso e semestre (turno e modalidade são opcionais) e toca em "Simular", o sistema deve mostrar qual caminho vale ("Vale o caminho 2: Direito noturno") e, para cada etapa, o setor ou o motivo do pulo, usando a mesma função do roteamento real.

### S4: Criação e lista de fluxos

16. Quando o gestor cria um fluxo, o sistema deve pedir só a categoria e oferecer apenas as categorias sem fluxo. O fluxo nasce com um rascunho de um caminho "Para os demais alunos" e uma etapa de setor.
17. A aba Fluxos deve ter uma linha por categoria, com o nome, "N caminhos", a mini cadeia do caminho "Para os demais alunos" e a situação. Os filtros por situação e a ordenação de hoje continuam; a ordem por abrangência sai.
18. Quando uma instituição é criada, o sistema deve criar o setor "Triagem", a categoria "Não classificado" e um fluxo publicado dela com um único caminho "Para os demais alunos" de uma etapa: setor Triagem.
19. O caminho "Para os demais alunos" do fluxo de "Não classificado" deve terminar numa etapa de setor (regra de hoje, `MotivoGeralTerminaEmSetor`, aplicada ao caminho).

### S5: Migração dos fluxos de hoje

20. Quando a migration roda, cada categoria deve ficar com no máximo um fluxo. A versão vigente nova deve ter primeiro um caminho por fluxo de curso e semestre, depois um por fluxo só de curso (ordenados pelo nome do curso, depois pelo semestre), e por último "Para os demais alunos". Cada caminho deve ter as mesmas etapas e prazos do fluxo de origem.
21. Se a categoria não tinha fluxo para todos os cursos, então o caminho "Para os demais alunos" deve copiar as etapas do caminho "Para os demais alunos" do fluxo de "Não classificado". Assim nada que antes caía nele muda de destino.
22. Todo chamado que apontava para uma versão de fluxo apagado deve passar a apontar para a versão nova e para o caminho que veio do fluxo dele, com a mesma `etapa_ordem`. Os rascunhos dos fluxos juntados são descartados. O produto não está em produção (decisões de 25/11), e isso deve ficar registrado no AD-097. Se a `etapa_ordem` do chamado não existe no caminho novo (chamado numa versão antiga, com mais etapas), o chamado sai do fluxo: fica no setor em que está, com versão, caminho e etapa nulos, como na reclassificação.

### S6: Matrícula com turno e modalidade

23. Quando o CSV tem o cabeçalho `cpf;nome;email;matricula;curso;semestre;situacao;turno;modalidade`, o sistema deve gravar o turno e a modalidade de cada linha. Um valor vazio grava nulo, e um valor fora da lista deve dar erro na linha, com a lista aceita.
24. Quando o CSV tem o cabeçalho antigo de 7 colunas, o sistema deve importar como hoje e não deve alterar turno nem modalidade de matrícula já existente.
25. Ao ler turno e modalidade do CSV, o sistema deve ignorar caixa, espaços nas pontas e acentos ("Noturno", " noturno " e "NOTURNO" valem), e "Baixar modelo" deve baixar o cabeçalho de 9 colunas.

## Dimensões

- **Validação e limites:**
  - até 10 caminhos e 5 etapas por caminho;
  - no máximo uma condição por atributo, com pelo menos um valor;
  - semestre de 1 a 12, só cursos da instituição;
  - turno e modalidade numa lista fechada, normalizados (AC 11, 23, 25);
  - o nome do caminho é gerado pelas condições, sem campo livre.
- **Falha parcial:** salvar o rascunho é transação única (como hoje). A migration roda numa transação. CSV com erro numa linha segue a regra atual de importação.
- **Duplicatas:**
  - um fluxo por categoria (índice único, AC 16);
  - condições repetidas entre caminhos geram aviso que não bloqueia (AC 13);
  - atributo repetido no mesmo caminho é recusado (AC 11).
- **Autorização:** as mesmas rotas `/api/admin/fluxos*` e a mesma função de gestor de hoje. Nada novo.
- **Concorrência:** um rascunho por fluxo (como hoje). Quem salva por último vence, sem trava nova. Pergunta em aberto, com o padrão assumido: manter assim.
- **Ciclo de vida dos dados:**
  - a versão publicada nunca muda (AC 6);
  - posições x/y são apagadas;
  - rascunhos dos fluxos juntados são descartados (AC 22);
  - remover um curso usado em condição: os cursos hoje só são editados, não apagados, então n/a; se isso mudar, o salvamento passa a recusar curso inexistente (AC 11).
- **Dependência externa:** n/a. O roteamento não chama serviço externo. O Moodle não traz turno nem modalidade, que ficam nulos por ele.
- **Transições de estado:**
  - rascunho → publicado (como hoje);
  - etapa → próxima etapa do mesmo caminho (AC 4);
  - caminho fixo enquanto o chamado está no fluxo (AC 6).
- **Observabilidade:** o Histórico e o detalhe do chamado mostram o caminho ("Caminho 2 · etapa 1 de 3"). O Simulador explica a escolha (AC 15).
- **Perguntas em aberto (padrão assumido):**
  - criar categoria nova não cria fluxo: ela segue "Não classificado" até o gestor criar um;
  - unidade/campus fica fora, porque a matrícula não tem esse dado, e entra numa change própria;
  - situações do Censo (trancada, formado e outras) além de `ATIVA`/`INATIVA` ficam fora, e egresso continua sem abrir conversa;
  - semipresencial entra na lista de modalidades.

## Celular

- **celular 360×780:** o editor inteiro funciona. Cartões de caminho e de etapa em uma coluna, selects em largura total, sem rolagem horizontal. A barra do editor quebra em duas linhas e "Publicar" continua visível.
- **celular deitado 844×390:** a barra do editor não fica fixa por cima da lista. O Simulador fica abaixo da lista, não ao lado.
- **teclado aberto:** o campo de prazo e os selects ficam visíveis ao focar (`scrollIntoView` padrão do navegador), e nenhum rodapé fixo cobre o campo.
- **toque:** subir, descer, remover, "Adicionar caminho", "Adicionar etapa" e "Adicionar condição" têm alvo de pelo menos 44 px. Não há arrastar.
