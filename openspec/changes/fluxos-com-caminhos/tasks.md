# Tasks

Prova de todas: comandos rodados da raiz, com `docker compose up -d postgres mailpit minio` de pé.
- `dotnet test Esclari.Api.Tests --no-build -v q --nologo --filter <Classe>` = teste .NET da classe; rode antes `dotnet build Esclari.slnx -v q -nologo`.
- `npm --prefix web test -- <pasta>` = Vitest.
- Testes escritos a partir destas tarefas, nunca lendo a implementação.
- Ordem de construção: 0 → 1 → 2 → 3 → 4 → 5 → 6 → 7 → 8.

## 0. Decisão

- [x] 0.1 `openspec/decisoes.md` ganha a linha **AD-097** (ou o próximo número livre depois de `git pull`), com o mesmo estilo das linhas atuais.
  - Conteúdo: fluxo por categoria com caminhos (condições curso, semestre, turno e modalidade; primeiro que casa vence; "Para os demais alunos" fixo no fim; até 10 caminhos e 5 etapas); condição avaliada só na entrada e caminho gravado no chamado; editor só em lista, sem canvas e sem `@xyflow/react`; turno e modalidade na matrícula; migration que junta os fluxos, reaponta os chamados e descarta os rascunhos juntados (risco aceito, pré-produção).
  - O que substitui: do AD-041, canvas, abrangência e a rejeição do nó de condição; do AD-042, o canvas n8n; do AD-046, só a lista abaixo de 768 px; do AD-086, os atalhos do canvas.
  - Fontes: Dynamics 365 routing rule sets e unified routing, Zapier Paths, Intercom branches, Atlassian e GitHub sobre reordenação acessível, Censo da Educação Superior (turno).
  - Prova: `grep -c "AD-097" openspec/decisoes.md` >= 1, e a linha cita AD-041, AD-042, AD-046 e AD-086.

## 1. Domínio (testes unitários na entidade)

- [x] 1.1 `Fluxo.Validar` recusa estes rascunhos, cada um com sua mensagem exata:
  - 0 caminhos;
  - 11 caminhos ("Um fluxo tem até 10 caminhos.");
  - último caminho com condição ("O último caminho é para os demais alunos e não tem condição.");
  - caminho não final sem condição ("Só o último caminho fica sem condição.");
  - atributo repetido no caminho ("Cada atributo aparece uma vez por caminho.");
  - condição sem valor ("Marque ao menos um valor em cada condição.");
  - semestre 0 ou 13;
  - turno `MADRUGADA`;
  - caminho com 0 ou 6 etapas;
  - liderança fora da 1ª etapa ou na última;
  - prazo na última etapa.

  Aceita um rascunho válido de 3 caminhos. Prova: `FluxoValidacaoDominioTests` com um `[Theory]` por caso passa. Falha injetada: trocar o limite 10 por 11 faz um caso falhar.
- [x] 1.2 O caminho escolhido segue estas regras:
  - casa por AND entre atributos e OR dentro do atributo;
  - matrícula com `turno = null` não casa em condição de turno;
  - o primeiro caminho que casa vence;
  - sem casar, vale o padrão.

  Prova: `FluxoRoteamentoTests` cobre os 4 cenários de "Escolha do caminho" da spec `fluxos-de-atendimento` (Direito noturno → caminho 1, Enfermagem matutino → padrão, sem turno → pula para o seguinte) e passa. Falha injetada: trocar AND por OR faz o teste falhar.
- [x] 1.3 `Matricula` aceita turno `MATUTINO`/`VESPERTINO`/`NOTURNO`/`INTEGRAL`/nulo e modalidade `PRESENCIAL`/`SEMIPRESENCIAL`/`EAD`/nulo. Prova: teste unitário de `Matricula` passa.

## 2. Migration `FluxosComCaminhos`

- [x] 2.1 A migration é gerada por `dotnet ef migrations add FluxosComCaminhos --project Esclari.Api --output-dir Dados/Migracoes` e tem o schema do Landing do `design.md`:
  - tabelas `caminho_fluxo` e `condicao_caminho`;
  - índice `ux_caminho_fluxo_padrao` e `ux_fluxo_categoria`;
  - `etapa_fluxo.caminho_fluxo_id` NOT NULL;
  - sem `pos_x`/`pos_y`, sem `fluxo.curso_id`/`semestre`;
  - `chamado.caminho_fluxo_id`;
  - `matricula.turno`/`modalidade` com CHECK.

  Prova: teste em `FluxoMigracaoTests` lê `information_schema.columns` e `pg_indexes` do banco de teste e acha cada item. O snapshot não é editado à mão.
- [x] 2.2 Dados, cenário "Financeiro". O estado antigo é montado com SQL cru antes da migration (migrar até a anterior, inserir, migrar até a nova): fluxos "todos os cursos" (2 etapas), "Direito" (3 etapas, prazo 48 na 1ª) e "Direito, 1º semestre" (1 etapa); um rascunho no fluxo "Direito".

  Depois da migration, a categoria tem 1 fluxo, cuja vigente tem os caminhos nesta ordem:
  1. `CURSO=Direito` + `SEMESTRE=1`;
  2. `CURSO=Direito`;
  3. padrão.

  As etapas e prazos são idênticos aos de origem, e o rascunho do fluxo juntado deixou de existir. Prova: o teste passa.
- [x] 2.3 Um chamado aberto na etapa 2 do fluxo "Direito" fica com a versão nova, o caminho `CURSO=Direito` e `etapa_ordem = 2`. Um chamado fechado com `versao_fluxo_id` do fluxo "Direito, 1º semestre" aponta para a versão nova e para o caminho 1. Prova: asserções no mesmo teste da 2.2 passam.
- [x] 2.3b Um chamado aberto na etapa 3 de uma versão antiga do fluxo "Direito", cuja vigente tem 2 etapas, sai do fluxo depois da migration: mesmo `setor_id`, com `versao_fluxo_id`, `caminho_fluxo_id`, `etapa_ordem` e `etapa_desde` nulos. Prova: asserção no teste da 2.2 passa.
- [x] 2.4 Uma categoria só com o fluxo "Direito" (sem "todos os cursos") fica com 2 caminhos. O padrão copia as etapas do caminho padrão do fluxo de "Não classificado". Prova: teste próprio em `FluxoMigracaoTests` passa.
- [x] 2.5 Uma categoria com um único fluxo de todos os cursos fica com 1 caminho padrão e as mesmas etapas, e seus chamados ganham o `caminho_fluxo_id` desse caminho. Prova: teste passa. Falha injetada: comentar o passo 1 do Landing faz a 2.5 falhar.

## 3. API de fluxos

- [x] 3.1 `POST /api/admin/fluxos` com `{categoriaId}`:
  - responde 201 com um rascunho de 1 caminho padrão e 1 etapa `SETOR` com `setorId: null`;
  - repetido, responde 409 "Esta categoria já tem um fluxo.";
  - categoria de outra instituição, 400.

  Prova: `FluxoAdminTests` passa.
- [x] 3.2 `PUT /api/admin/fluxos/{id}/rascunho` com `{caminhos:[...]}` grava e devolve a forma do Landing, sem `cursoId`, `semestre`, `x` nem `y`. Cada erro de 1.1 vira 400 com `campo = "caminhos"`. Curso de outra instituição numa condição dá 400. Prova: `FluxoAdminTests` passa e lê o JSON com `JsonDocument`, conferindo que as chaves antigas não existem.
- [x] 3.3 `GET /api/admin/fluxos` devolve uma linha por categoria com `vigente.caminhos[*].condicoes`/`etapas`. Prova: teste passa.
- [x] 3.4 `POST .../simular` com `{versao:"RASCUNHO", cursoId, semestre:3, turno:"NOTURNO"}` devolve `caminho.ordem = 1` quando o caminho 1 é `TURNO=NOTURNO`, e `caminho.padrao = true` sem turno. Prova: `FluxoSimulacaoTests` passa.
- [x] 3.5 `PUT .../rascunho` do fluxo de "Não classificado", com o caminho padrão terminando em `COORDENACAO_CURSO`, dá 400 com a mensagem `MotivoGeralTerminaEmSetor`. Prova: teste passa.

## 4. Roteamento, subida e detalhe

- [x] 4.1 Transferir conversa ou abrir atendimento direto grava no chamado a versão, o caminho e a etapa do caminho que casou. Prova: `FluxoRoteamentoTests` (integração pela rota `POST /api/conversas/{id}/transferir`) cobre aluno Direito noturno → caminho 1 e aluno sem turno → padrão.
- [x] 4.2 A primeira etapa pulada leva à próxima do mesmo caminho. Todas as etapas puladas levam ao fluxo de "Não classificado". Categoria sem fluxo vai para "Não classificado". Prova: testes de integração passam.
- [x] 4.3 Fixture obrigatória da 4.3 e da 4.4: uma versão publicada com 2 caminhos cuja etapa 1 tem `prazoHoras` e destino diferentes (caminho 1: setor A, 24 h; caminho 2: coordenação, 72 h), com o chamado no caminho 2. `SubirChamado` e `SubirPorPrazo` levam à próxima etapa do mesmo caminho. Publicar uma versão que remove o caminho não muda a versão nem o caminho de chamado aberto, e ele continua subindo pelas etapas antigas. Prova: `FluxoSubirTests` e `FluxoPrazoTests` passam com os 2 cenários de "Subir dentro do mesmo caminho". `ChamadoFluxoTests` confirma que `Encaminhamentos` não muda.
- [x] 4.4 Com a fixture da 4.3, o detalhe do chamado (equipe) mostra `caminho.ordem = 2`, o destino da etapa do caminho 2 e a etapa "n de m" contada dentro do caminho. `SubirPorPrazo` usa 72 h, e não 24. Prova: teste de `GET /api/chamados/{id}` e de `FluxoPrazoTests` passam. Falha injetada: tirar o filtro por caminho da busca do prazo faz o teste falhar.
- [x] 4.6 Nenhuma busca de etapa usa só a versão: `grep -rn "VersaoFluxoId ==" Esclari.Api --include=*.cs | grep -v Migracoes` só lista linhas que também filtram por `CaminhoFluxoId`, ou que não leem `EtapasFluxo`. Todo ponto que grava `VersaoFluxoId` ou `EtapaOrdem` no `Chamado` grava também `CaminhoFluxoId`. Prova: a saída do grep, revisada em `verification.md`, e o teste de domínio do `Chamado` (criar, subir, reclassificar) confere os três campos juntos.
- [x] 4.5 Criar instituição gera "Triagem", "Não classificado" e um fluxo publicado com 1 caminho padrão e 1 etapa `SETOR` = Triagem. A carga inicial (`CargaInicial`) cria fluxos no formato novo. Prova: teste de `Criacao.Gravar` (rota da plataforma) e teste de carga passam.

## 5. Matrículas

- [x] 5.1 O CSV de 9 colunas grava turno e modalidade normalizados (`" noturno "` → `NOTURNO`, `"Semipresencial"` → `SEMIPRESENCIAL`). Vazio grava nulo. `"madrugada"` gera o erro de linha com a lista aceita. Prova: `CsvMatriculasTests` passa.
- [x] 5.2 O CSV de 7 colunas importa como hoje e não altera turno nem modalidade já gravados. Um cabeçalho desconhecido cita os 2 aceitos. Prova: testes passam, e as asserções atuais de `CsvMatriculasTests` continuam passando sem mudança.
- [x] 5.3 Na web, "Baixar modelo" baixa `cpf;nome;email;matricula;curso;semestre;situacao;turno;modalidade`. Prova: teste Vitest da tela de matrículas passa.

## 6. Web: remover o canvas

- [x] 6.1 Saem:
  - os arquivos `Canvas.tsx`, `NosDoCanvas.tsx`, `LigacaoComMais.tsx`, `desenho.ts`, `acoesDoCanvas.ts`, `apresentacaoDoCanvas.ts`, `useAtalhosDoCanvas.ts` e `AdicionarEtapa.tsx`, com os testes `canvas`, `desenho`, `acoesDoCanvas` e `atalhosDoCanvas`, porque esse comportamento sai (AD-097);
  - `@xyflow/react` de `web/package.json`;
  - a regra de `@xyflow/react` em `estrutura.test.ts`;
  - os mocks dela em `setup.ts`, se nada mais os usa.

  Prova: `grep -rn "xyflow" web/src web/package.json` sem saída; `npm --prefix web exec tsc -- --noEmit` exit 0.
- [x] 6.2 A barra do editor não tem "Lista"/"Canvas", e o aviso "O canvas está disponível em telas maiores" não existe. Prova: teste em `barraDoEditor.test.tsx` passa.

## 7. Web: editor de caminhos

- [x] 7.1 As funções puras de `caminhos.ts` passam no teste unitário `caminhos.test.ts`:
  - acrescentar caminho (entra antes do padrão; com 10, não entra);
  - mover caminho (o padrão não se move);
  - remover caminho (o padrão não sai);
  - mudar condição;
  - acrescentar, mover e remover etapa;
  - `fraseDasCondicoes` ("Se curso é Direito e turno é Noturno");
  - `caminhosRepetidos`;
  - `paraApi`.

  Prova: o teste passa. Falha injetada: deixar o padrão se mover faz o teste falhar.
- [x] 7.2 O editor mostra os cartões numerados com a frase das condições. O padrão aparece como "Para os demais alunos", sem mover nem remover. "Adicionar caminho" fica desativado com 10 caminhos e mostra o motivo. Prova: `paginaDoFluxo.test.tsx` passa.
- [x] 7.3 "Mover caminho 2 para cima" troca a ordem e a região `aria-live` diz "Caminho movido para a posição 1". Prova: teste passa.
- [x] 7.4 "Adicionar condição" oferece só atributos ainda não usados no caminho. Os valores aparecem como caixas marcáveis (cursos ativos, semestres de 1 a 12, os 4 turnos, as 3 modalidades). Uma condição sem valor mostra o erro no cartão e "Salvar rascunho" não envia. Prova: teste passa.
- [x] 7.5 Cada etapa mostra o texto de pulo da AC 12 da proposta, e a última etapa mostra "Fim do caminho", sem campo de prazo. Prova: teste passa.
- [x] 7.6 Duas condições idênticas mostram "Este caminho nunca será usado: o caminho 1 tem as mesmas condições" e não bloqueiam salvar. Prova: teste passa.
- [x] 7.7 (AC 13) Um caminho com condição de turno ou modalidade mostra "Matrículas sem turno não entram neste caminho" (ou "sem modalidade"). Prova: teste passa.
- [x] 7.8 O Simulador tem curso e semestre obrigatórios e turno e modalidade opcionais, e mostra "Vale o caminho N: <frase>" ou "Vale o caminho Para os demais alunos". Prova: `guidelinesSimulador.test.tsx` passa.
- [x] 7.9 Salvar rascunho, Ctrl+S, Publicar, Descartar e "Sair sem salvar?" continuam funcionando. Prova: as asserções atuais desse comportamento em `paginaDoFluxo.test.tsx` passam, ajustadas só na forma do JSON enviado.
- [x] 7.10 Nenhum componente de `web/src/administracao/fluxos/` passa de 200 linhas (AD-086). Prova: `wc -l web/src/administracao/fluxos/*.tsx` com o máximo <= 200.

## 8. Web: aba Fluxos e verificação final

- [x] 8.1 "Novo fluxo" pede só a categoria e oculta as categorias que já têm fluxo. A aba lista uma linha por categoria com "N caminhos", mini cadeia do padrão e situação. A ordem por abrangência saiu. Prova: `fluxos.test.tsx` e `ordemDosFluxos.test.ts` passam.
- [x] 8.2 E2E reescritos (`editor-fluxo.spec.ts`, `fluxos.spec.ts`, `fluxos-real.spec.ts`): criar fluxo, adicionar caminho "turno Noturno", simular, publicar, e um aluno noturno abrir chamado e cair no setor do caminho 1. Prova: `npm --prefix web run e2e -- fluxos editor-fluxo` passa contra `docker compose up -d --build`.
- [x] 8.3 O editor funciona na tela, verificado no navegador (MCP `playwright`):
  - em 360×780 e 844×390, sem rolagem horizontal (`scrollWidth <= innerWidth`);
  - todos os botões com altura >= 44 px;
  - em 360×780, foco no prazo com o teclado virtual simulado (viewport 360×400) sem o campo coberto.

  Prova: screenshots e números em `verification.md`.
- [x] 8.4 Suítes completas: `dotnet build Esclari.slnx -v q -nologo` exit 0 (CA1502), `dotnet test Esclari.Api.Tests --no-build -v q --nologo` exit 0, `npm --prefix web test` exit 0, `npm --prefix web run build` exit 0. Nenhum teste apagado fora da lista da 6.1 e nenhuma asserção enfraquecida. Prova: saídas em `verification.md` e `git diff --stat <base>..HEAD -- '*test*'` revisado.

## 9. Correções do primeiro Verify

- [x] 9.1 `CargaInicial` grava o fluxo no formato novo. Prova: `ImplantacaoCargaTests.Carga_grava_o_fluxo_publicado_com_um_caminho_padrao_sem_condicao` passa e falha com o setor da etapa trocado por nulo.
- [x] 9.2 A migration para, antes de alterar dados, quando uma categoria tem mais de 9 fluxos de curso ou semestre publicados, com a mensagem "A categoria 2 da instituição 1 tem 10 fluxos por curso ou semestre…". Prova: `FluxoMigracaoTests.Categoria_com_mais_de_9_fluxos…` passa e falha sem o bloco `DO`.
- [x] 9.3 O rascunho do fluxo que fica também é descartado e o chamado do fluxo mantido tem destino certo (geral: versão antiga; curso: caminho do curso). Prova: `Rascunho_do_fluxo_que_fica_tambem_e_descartado` e `Chamado_do_fluxo_geral_mantido…` passam. As duas migrations de chamado deixam de juntar `_fusao` sem filtro de categoria.
- [x] 9.4 Matrícula sem turno pula o caminho de turno e casa o seguinte. Prova: `FluxoRoteamentoTests.Matricula_sem_turno_pula…` passa e falha se só o primeiro caminho for avaliado.
- [x] 9.5 `POST .../publicar` com etapa de setor sem setor dá 409 e não publica. Prova: `FluxoAdminTests.Publicar_o_rascunho_recem_criado_sem_setor…` passa e falha sem a checagem em `Fluxo.Publicar`.
- [x] 9.6 O Impact da proposta lista `PainelDoNo.tsx` e `DialogosDoCanvas.tsx`. Prova: `grep PainelDoNo openspec/changes/fluxos-com-caminhos/proposal.md`.

## Workflow follow-up

- `/openspec-verify-change` com o subagente `spec-reviewer`, sem o contexto de quem construiu.
- `/openspec-archive-change` só depois do PASS.
- Sem `git push` sem o "ok" do dono.
