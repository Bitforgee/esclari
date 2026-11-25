# Triagem pelo fluxo de "Não classificado"

Profile `ui` (a aba Setores e a aba Fluxos de Cadastros mudam). Base: `d2aa01e`.

## Problem

Toda instituição é obrigada a ter exatamente um setor marcado como triagem, e não consegue ter mais de um. O banco tem o índice único `ux_setor_triagem` (`SetorMapeamento.cs:10`). Criar ou alterar um setor também recusa com "A instituição precisa de exatamente um setor de triagem." (`ValidacaoDeSetor.cs:18-19`). Esse setor recebe sozinho três tipos de chamado:

- todo chamado "Não classificado" (`ConsultasDeFluxo.cs:38`);
- todo chamado cuja categoria não tem fluxo;
- todo chamado cujo fluxo não resolveu nenhuma etapa (`ConsultasDeFluxo.cs:41`).

A triagem também não pode ser uma liderança de semestre (`Setor.cs:9`, `:35`). A categoria "Não classificado" não aceita fluxo (`CriarFluxo.cs:31`).

Quem paga é o gestor da instituição e a equipe que recebe a fila. O dono relatou em 25/11: "obrigatoriamente tem que ter um setor de triagem e não consigo definir mais de um" e "na teoria os líderes de semestre [...] podem ser esse setor de triagem, mas eu tenho que definir". Numa instituição onde os líderes de cada semestre fazem a primeira triagem, todo chamado sem assunto cai numa fila central única. Os líderes não o veem. Não há número de chamados afetados; o produto ainda não está em produção.

Depois desta feature, o gestor define a triagem do mesmo jeito que define o caminho de qualquer categoria: monta fluxos para "Não classificado" em cada abrangência (todos os cursos, um curso ou um semestre), e a primeira etapa pode ser a liderança do semestre. A marca "Setor de triagem" deixa de existir. A única obrigação é o fluxo geral de "Não classificado" (todos os cursos), criado pela migration com o setor de triagem de hoje. Ele é o destino final de todo chamado que nenhum fluxo resolve.

## Flow

Reusa o fluxo, a escolha da abrangência mais específica (`RoteamentoDeFluxo.Escolher`), a resolução das etapas (`RoteamentoDeFluxo.Proximo`), o aviso da liderança (AD-042, `VerDestino`) e a trava que impede desativar um setor usado em fluxo publicado (`AlterarSetor.EmFluxoPublicado`). Nenhum mecanismo novo de roteamento.

1. aluno transfere a conversa ou abre atendimento direto -> `TransferirConversa` / `AtendimentoDireto` (exists) -> `Transferencia.EscolherCategoria` (exists) escolhe a categoria, que pode ser "Não classificado"
2. `AbrirChamado` / `VerDestino` (exists) -> `ConsultasDeFluxo.Rotear` (exists, muda) - se a categoria não é "Não classificado", tenta o fluxo dela, como hoje
3. sem fluxo da categoria, ou nenhuma etapa resolvida, ou categoria "Não classificado" -> `ConsultasDeFluxo.Rotear` roda as mesmas `Escolher` + `Proximo` sobre os fluxos de "Não classificado" (door 2). Assim a liderança do semestre pode ser a primeira etapa, e a etapa seguinte vem depois por subida ou prazo, como em qualquer fluxo
4. se o fluxo de "Não classificado" escolhido não resolve nenhuma etapa -> `ConsultasDeFluxo.Rotear` usa o fluxo geral de "Não classificado" (door 2); se nem ele resolve, usa o setor da última etapa dele (door 3)
5. o chamado grava fluxo, versão, etapa e setor (exists, `Chamado`), e a subida (`SubirChamado`, `SubirPorPrazo`, exists) segue a versão gravada
6. gestor -> `CriarFluxo` (exists, muda) aceita "Não classificado"; `SalvarRascunho` (exists, muda) recusa um rascunho do fluxo geral de "Não classificado" que não termine num setor (door 3); `SimularFluxo` (exists, muda) usa o mesmo destino final do passo 4
7. `Criacao.Gravar` (exists, muda) cria a instituição com o setor "Triagem" comum e o fluxo geral de "Não classificado" já publicado, com uma etapa para esse setor
8. migration `TriagemViraFluxo` (door 1) cria o fluxo geral de "Não classificado" de cada instituição com o setor de triagem atual e remove `setor.triagem` e `ux_setor_triagem`
9. web `Cadastros` (exists) - a aba Setores perde a marca e o selo "Triagem"; a aba Fluxos passa a oferecer "Não classificado" e troca os textos que citam "a Triagem"

## Impact

| Front | What changes |
| --- | --- |
| domain | termo que sai: `setor de triagem` (`Setor.Triagem`, `Setor.CriarTriagem`, `Setor.MotivoTriagemLideranca`, `ValidacaoDeSetor.TriagemENome`). Quem ramifica nele hoje: `ConsultasDeFluxo.Rotear`, `SimularFluxo`, `CriarSetor`, `AlterarSetor`, `SetorResposta`, `Criacao.Gravar`; na web, `Cadastros.tsx` (linhas 30, 40, 55, 182, 205), `comum.tsx:2`, `LinhasDosCadastros.tsx:63` |
| domain | termo novo: `fluxo geral de "Não classificado"`. É o fluxo da categoria `Padrao` sem curso nem semestre. Existe sempre, um por instituição, e é o destino final do roteamento. Mora em `Dados/Fluxos` |
| domain | termo existente: `triagem` passa a ser o nome do caminho de "Não classificado", e não mais uma marca de setor. O setor chamado "Triagem" continua existindo com esse nome, mas é um setor comum: pode ser renomeado e sai do fluxo geral se o gestor publicar outro setor no lugar |
| domain | termo existente: chamado de categoria sem fluxo ou cujo fluxo não resolveu nada. Antes ia ao setor de triagem sem fluxo (`VersaoFluxoId` nulo). Agora entra no fluxo de "Não classificado" que valer para a matrícula, com versão e etapa gravadas. Quem lê `VersaoFluxoId`/`EtapaOrdem`: `SubirChamado`, `SubirPorPrazo`, `TemEtapaSeguinte`, o detalhe do chamado (botão Subir), indicadores de `SUBIDA` (AD-041: subida não conta como encaminhamento) |
| API | `GET/POST/PUT /api/admin/setores*`: o campo `triagem` some da resposta, e `triagem` no corpo passa a ser ignorado (door 4). `POST /api/admin/fluxos` aceita a categoria "Não classificado". `PUT /api/admin/fluxos/{id}/rascunho` ganha uma recusa `400` |
| stored data | backfill na migration: um `fluxo` + uma `versao_fluxo` publicada (número 1) + uma `etapa_fluxo` (`SETOR`, setor de triagem) por instituição que ainda não tenha fluxo geral de "Não classificado"; depois `DROP INDEX ux_setor_triagem` e `DROP COLUMN triagem`. Chamados já abertos não mudam de setor nem de fluxo |
| tests | `RetratoTests` (retrato JSON de setores), `SetorDominioTests`, `AdminTests`, `LiderancaSetorTests`, `FluxoRoteamentoTests`, `TransferenciaTests`, `Infra/Balcao.cs` e `Infra/Semente.cs` (criam a triagem); na web, `cadastros.test.tsx`, `textos.test.tsx`, `fluxos.test.tsx`; no e2e, `simulada.ts:147` e `anexos.spec.ts:75`, `:136` (acham o setor por `s.triagem`) |
| platform | `Criacao.Gravar` (instituição nova pelo console ou pela CLI) e `ModelosDeCarga` `padrao-esclari` (cria setores e fluxos por categoria; continua igual, o fluxo geral já existe antes da carga) |
| docs | AD novo no `STATE.md` (supersede a parte "triagem" do AD-041 e o índice do `Inicial`), `GLOSSARIO.md` (triagem) |

## Relations

```mermaid
erDiagram
    Instituicao ||--|| Fluxo : "fluxo geral de Não classificado - exatamente um, door 2"
    Categoria ||--o{ Fluxo : "Não classificado passa a ter fluxos"
    Fluxo ||--o{ VersaoFluxo : "versões imutáveis + um rascunho"
    VersaoFluxo ||--|{ EtapaFluxo : "1 a 5; no fluxo geral de Não classificado a última é SETOR, door 3"
    EtapaFluxo }o--o| Setor : "SETOR aponta um setor sem turma"
```

One-way constraints: `setor.triagem` deixa de existir (door 1). O fluxo geral de "Não classificado" existe para toda instituição desde a migration e desde `Criacao.Gravar` (door 2). A unicidade dele já vem de `ux_fluxo_abrangencia` (`instituicao_id, categoria_id, curso_id, semestre`, nulos não distintos). Não existe rota para apagar ou despublicar fluxo, e esta feature não cria nenhuma.

## Surface

| Route | In | Out | Status |
| --- | --- | --- | --- |
| `GET /api/admin/setores` | (sem mudança) | lista de `{ id, nome, ativo, cursoId, semestre }`, sem `triagem` | `200`, `401`, `403` |
| `POST /api/admin/setores` | `nome`, `ativo`, `cursoId`, `semestre` (`triagem` ignorado) | `{ id, nome, ativo, cursoId, semestre }` | `201`, `400`, `401`, `403`, `409` |
| `PUT /api/admin/setores/{id}` | `nome`, `ativo` (`triagem` ignorado) | `{ id, nome, ativo, cursoId, semestre }` | `200`, `400`, `401`, `403`, `404`, `409` |
| `POST /api/admin/fluxos` | `categoriaId` (agora também "Não classificado"), `cursoId`, `semestre` | fluxo criado (sem mudança de corpo) | `201`, `400`, `401`, `403`, `409` |
| `PUT /api/admin/fluxos/{id}/rascunho` | `etapas` (sem mudança) | versão rascunho (sem mudança) | `200`, `400` (inclui a recusa nova da última etapa), `401`, `403`, `404` |

## Landing

| One-way door | Literal shape | Alternative rejected |
| --- | --- | --- |
| 1. migration `TriagemViraFluxo` remove a marca | `Up`: para cada `instituicao` com setor `triagem = true` e sem fluxo `(categoria Padrao, curso_id NULL, semestre NULL)`, `INSERT` em `fluxo`, `versao_fluxo` (`numero = 1`, `publicada_em = now()`) e `etapa_fluxo` (`ordem = 1`, `destino = 'SETOR'`, `setor_id` = o setor de triagem, `prazo_horas`/`pos_x`/`pos_y` nulos); depois `DROP INDEX ux_setor_triagem` e `ALTER TABLE setor DROP COLUMN triagem`. `Down` recria a coluna `false` e o índice, e marca como triagem o setor da última etapa do fluxo geral | manter a coluna sem uso: ninguém mais a lê, e um campo morto `triagem` no banco convida a próxima feature a voltar a usá-lo. Ela também faria o `RetratoTests` mentir sobre o modelo. Permitir várias marcas de triagem por curso ou semestre (opção que o dono preteriu em 25/11): a liderança continuaria fora da triagem, e seriam duas regras de roteamento, a do fluxo e a da marca |
| 2. destino final do roteamento | `Rotear(categoria, matricula, comLideranca)`: (a) categoria comum: `Escolher` + `Proximo` nos fluxos dela; (b) sem passo: `Escolher` + `Proximo` nos fluxos de "Não classificado" para a matrícula; (c) sem passo: `Proximo` no fluxo geral de "Não classificado"; (d) sem passo: setor da última etapa da versão vigente do fluxo geral. O chamado grava a `Rota` do passo usado (fluxo de "Não classificado" em b e c; `Fluxo` nulo em d) | ir de (a) direto ao fluxo geral: a liderança do semestre só poderia triar chamados "Não classificado", e o pedido do dono é que ela seja "a triagem", isto é, o destino de tudo que não tem caminho. Tentar abrangências menos específicas da própria categoria antes de (b): muda a regra "a mais específica vence" do AD-041 para todas as categorias, fora do pedido |
| 3. fluxo geral de "Não classificado" termina num setor | `Fluxo.Validar(etapas, setoresValidos, geralDeNaoClassificado)`: quando `geralDeNaoClassificado`, a última etapa tem `Destino == "SETOR"`, senão `Invalido("O fluxo geral de \"Não classificado\" precisa terminar num setor.")` com campo `etapas`, em `SalvarRascunho` (`400`). Como publicar só publica o rascunho já validado, a versão vigente sempre termina num setor | recusar em `PublicarFluxo`: o gestor descobriria só ao publicar e o `409` do rascunho já salvo seria um estado inválido gravado. Aceitar qualquer última etapa e cair num setor fixo: voltaria a ser uma "triagem" escondida e sem tela |
| 4. contrato de setores sem `triagem` | `SetorResposta(long Id, string Nome, bool Ativo, long? CursoId, int? Semestre)`; `CriarSetor.Entrada(string? Nome, bool? Ativo, long? CursoId, int? Semestre)`; `AlterarSetor.Entrada(string? Nome, bool? Ativo)`. Um `triagem` enviado é ignorado pelo desserializador (o padrão do `System.Text.Json` aceita campo desconhecido) | devolver `triagem: false` fixo por compatibilidade: o único consumidor é a web deste repositório e o e2e, mudados no mesmo commit; o MCP (`FerramentasMcp`) não expõe setores |

- Nada mais nesta mudança é difícil de desfazer. Textos, o selo da lista de fluxos e a ordem das abas mudam por refatoração.

## Criteria

### S1: A triagem segue o fluxo de "Não classificado" (P1)

**Acceptance Criteria**

1. WHEN um chamado é aberto com a categoria "Não classificado" THEN the system SHALL escolher entre os fluxos publicados de "Não classificado" o mais específico para a matrícula (semestre do curso, depois curso, depois todos os cursos) e gravar no chamado o fluxo, a versão, a etapa e o setor do primeiro passo resolvido
2. WHEN o fluxo de "Não classificado" escolhido tem `LIDERANCA_SEMESTRE` na primeira etapa e a liderança do semestre do aluno tem um membro ativo que não é o aluno THEN the system SHALL abrir o chamado no setor da liderança, na etapa 1
3. WHEN um chamado de categoria comum não tem fluxo publicado que valha para a matrícula, ou o fluxo dela não resolve nenhuma etapa THEN the system SHALL rotear o chamado pelos fluxos de "Não classificado" como no critério 1, mantendo a categoria do chamado
4. IF o fluxo de "Não classificado" escolhido não resolve nenhuma etapa THEN the system SHALL usar o primeiro passo resolvido do fluxo geral de "Não classificado"
5. IF nenhuma etapa do fluxo geral de "Não classificado" resolve THEN the system SHALL abrir o chamado no setor da última etapa da versão vigente do fluxo geral, sem fluxo gravado no chamado
6. WHILE o chamado é aberto por atendimento direto (sem conversa) the system SHALL pular a etapa de liderança também nos fluxos de "Não classificado", como já faz nas outras categorias (AD-042)
7. WHEN o aluno vai transferir a conversa e o destino calculado é uma liderança vinda de um fluxo de "Não classificado" THEN the system SHALL mostrar o mesmo aviso de liderança de AD-042 antes de enviar
8. WHEN o chamado está numa etapa de um fluxo de "Não classificado" e há etapa seguinte THEN the system SHALL permitir subir pelo botão e pelo prazo da etapa, como em qualquer fluxo, registrando o evento `SUBIDA`

**Independent test:** publicar um fluxo de "Não classificado" para "ADS, 3º semestre" com Liderança -> Secretaria, transferir uma conversa sem citação de um aluno do 3º semestre de ADS e ver o chamado na fila dos líderes; subir e ver na Secretaria.

### S2: O gestor monta a triagem na tela de Fluxos (P1)

**Acceptance Criteria**

9. WHEN o gestor cria um fluxo THEN the system SHALL oferecer "Não classificado" na lista de categorias e aceitar `POST /api/admin/fluxos` com essa categoria e qualquer abrangência (`201`)
10. IF já existe um fluxo de "Não classificado" na mesma abrangência THEN the system SHALL responder `409` com "Já existe um fluxo para esta categoria e esta abrangência." (regra existente, agora também para "Não classificado")
11. IF o gestor salva um rascunho do fluxo geral de "Não classificado" cuja última etapa não é `SETOR` THEN the system SHALL responder `400` com ProblemDetails, `errors.etapas` = "O fluxo geral de \"Não classificado\" precisa terminar num setor." e não gravar o rascunho
12. WHEN o gestor salva um rascunho de um fluxo de "Não classificado" de curso ou de semestre THEN the system SHALL aplicar só as regras de qualquer fluxo (1 a 5 etapas, liderança só na primeira e nunca na última), sem exigir setor no fim
13. WHEN o simulador roda um fluxo cujas etapas não resolvem para o curso e semestre informados THEN the system SHALL mostrar como setor inicial o destino dos critérios 3 a 5, e não mais "Triagem" fixo
14. The aba Fluxos SHALL mostrar na linha do fluxo geral de "Não classificado" o selo "Destino final" e, no vazio da aba, a frase "Sem fluxo, os chamados seguem o fluxo de Não classificado."
15. The campo "Setor de coordenação" da aba Cursos SHALL mostrar como opção vazia "Sem coordenação (segue o fluxo de Não classificado)"

**Independent test:** na aba Fluxos, criar "Não classificado · Um semestre de um curso"; tentar salvar o fluxo geral terminando em Coordenação e ler o erro.

### S3: A marca de triagem sai dos setores (P1)

**Acceptance Criteria**

16. The system SHALL responder `GET`, `POST` e `PUT /api/admin/setores*` sem o campo `triagem`, e ignorar `triagem` no corpo
17. The system SHALL permitir criar, renomear e desativar qualquer setor sem a recusa "A instituição precisa de exatamente um setor de triagem." e sem a recusa "O setor de triagem não pode ser uma liderança."
18. IF o gestor tenta desativar um setor usado no fluxo geral de "Não classificado" publicado THEN the system SHALL responder `409` com a mensagem existente de setor em fluxo publicado
19. The aba Setores SHALL não mostrar a caixa "Setor de triagem (exatamente um na instituição)" nem o selo "Triagem" na lista
20. WHEN uma instituição é criada pelo console ou pela CLI THEN the system SHALL criar o setor "Triagem", a categoria "Não classificado" e o fluxo geral de "Não classificado" publicado (versão 1) com uma etapa `SETOR` para esse setor

**Independent test:** criar um segundo setor "Recepção" sem marca nenhuma e desativar o "Triagem" depois de publicar o fluxo geral com "Recepção".

### S4: A migração preserva o roteamento de hoje (P1)

**Acceptance Criteria**

21. WHEN a migration `TriagemViraFluxo` roda numa instituição com o setor de triagem `T` e sem fluxo geral de "Não classificado" THEN the system SHALL criar esse fluxo com uma versão publicada número 1 e uma única etapa `SETOR` para `T`
22. WHEN a migration roda THEN the system SHALL remover o índice `ux_setor_triagem` e a coluna `setor.triagem`, e manter `setor_id`, `versao_fluxo_id` e `etapa_ordem` de todos os chamados existentes
23. WHEN um chamado "Não classificado" é aberto logo depois da migration, sem outro fluxo de "Não classificado" THEN the system SHALL abrir o chamado no setor `T`, o mesmo de antes da migration

**Independent test:** `FluxoMigracaoTests` no estilo existente: banco na migration anterior com uma triagem, aplicar `TriagemViraFluxo`, abrir um chamado "Não classificado".

### S5: As telas mudadas funcionam no celular (P2)

**Acceptance Criteria**

24. WHEN a aba Setores ou a aba Fluxos abre em 360×780 THEN the system SHALL manter a lista sem rolagem horizontal, como hoje, com o selo "Destino final" dentro da linha
25. The system SHALL manter a opção "Não classificado" da lista de categorias e o selo "Destino final" sem criar alvo de toque novo (o selo não é clicável), e os alvos existentes continuam com pelo menos 44 px

**Independent test:** Playwright em 360×780 e 844×390 nas abas Setores e Fluxos com a API simulada.

## Out of scope

| Excluded | Why |
| --- | --- |
| apagar ou despublicar um fluxo | não existe rota para isso hoje; o fluxo geral de "Não classificado" fica garantido justamente porque nenhum fluxo some |
| rotear de novo os chamados já abertos | mudaria a fila de quem já atende; a migration só garante que os novos sigam o caminho de hoje |
| tentar abrangências menos específicas da própria categoria antes de "Não classificado" | muda a regra de escolha do AD-041 para todas as categorias; não foi pedido |
| etapa de condição ou ramificação no fluxo | adiada no AD-041 |
| mudar a tela do editor de fluxo (estilo n8n) | é o item 5 da lista, feature própria |

## Assumptions

| Assumption | Chosen default | Rationale | Confirmed? |
| --- | --- | --- | --- |
| categoria comum sem caminho segue os fluxos de "Não classificado" (door 2, b) e não direto o fluxo geral | sim | é o que permite à liderança ser "a triagem" de tudo o que não tem caminho, e não só dos chamados sem assunto | n |
| setor de triagem inativo hoje | a migration usa o setor marcado mesmo inativo, e o critério 5 manda para ele, como faz hoje | mantém o comportamento atual sem decidir por cima do gestor; ele troca publicando outro setor | n |
| nome "Triagem" do setor criado para instituição nova | mantido | o modelo `padrao-esclari` e as telas da equipe já falam "Triagem"; agora é só o nome de um setor comum | n |
| selo "Destino final" no fluxo geral | sim, na lista da aba Fluxos | sem ele, o gestor não sabe por que aquele fluxo recusa terminar em coordenação | n |
| chamado da categoria comum que caiu no fluxo de "Não classificado" mantém a categoria original | sim | indicadores por categoria (AD-060) continuam contando pelo assunto; só o caminho muda | n |

**Open questions:** none - all resolved or logged above.

## Observable

| Surface | Decision | Landing |
| --- | --- | --- |
| screen `Cadastros · Setores` | empty, loading, error, unauthorised | existing - sem mudança; só sai a caixa e o selo (AC 19) |
| screen `Cadastros · Setores` | destructive action confirms | existing - desativar setor em fluxo publicado recusa com `409` (AC 18) |
| screen `Cadastros · Fluxos` | empty state | AC 14 |
| screen `Cadastros · Fluxos` | loading, error, unauthorised | existing - sem mudança |
| screen `Cadastros · Fluxos` | density and ordering | existing - ordem por id; AC 14 só acrescenta o selo |
| screen editor de fluxo | error state | AC 11 (erro de `etapas` mostrado no lugar já usado pelo editor para erros do rascunho) |
| screen `Cadastros · Cursos` | empty option | AC 15 |
| screen `Cadastros` celular 360×780 | layout | AC 24 |
| screen `Cadastros` celular deitado 844×390 | layout | AC 24 (mesmo arranjo; o selo não muda a altura da linha) |
| screen `Cadastros` teclado aberto | layout | n/a - nenhum campo novo; a caixa de seleção de categoria já existe |
| screen `Cadastros` toque | alvos | AC 25 |
| API `/api/admin/setores*` | error shape and codes | AC 16, AC 17, AC 18 |
| API `/api/admin/fluxos*` | error shape and codes | AC 10, AC 11 |
| all changed `/api/admin/*` | who may call | existing - `cadastros.gerenciar` (AD-076), sem mudança |
| all changed `/api/admin/*` | versioning, rate limits | n/a - a API não versiona rotas; rotas de gestor sem limite próprio hoje |

### As nove dimensões (resumo; o registro com checks vai em `checks.md` `## Swept`)

| Dimension | Landing |
| --- | --- |
| Validation and bounds | AC 11, AC 12, AC 10 |
| Failure and partial failure | AC 5 (nenhuma etapa resolve); migration numa transação |
| Idempotency, retry, duplicates | AC 21 (só cria onde não há fluxo geral), AC 10 |
| Authorization and rate limits | existing - `cadastros.gerenciar` nas rotas de admin |
| Concurrency and ordering | existing - `ux_fluxo_abrangencia` barra dois fluxos gerais criados ao mesmo tempo |
| Data lifecycle | AC 21, AC 22 (backfill e remoção da coluna) |
| External-dependency failure | n/a - roteamento só lê o banco |
| State transitions | AC 1 a AC 5 (escolha do passo), AC 8 (subida) |
| Observability | existing - o chamado grava fluxo, versão e etapa; o evento de abertura e o `SUBIDA` já registram o caminho |

## Sources

- Relato do dono, 25/11/2026, itens 2 e 3 da lista de correções
- Decisão do dono, 25/11/2026: "Triagem vira fluxo" (opção recomendada entre ela e "vários setores de triagem")
- AD-041 e AD-042 (`.specs/STATE.md`): fluxo por categoria e abrangência, liderança só na primeira etapa, aviso antes de enviar
