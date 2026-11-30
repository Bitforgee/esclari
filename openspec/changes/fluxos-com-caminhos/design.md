# Design: fluxos com caminhos, só em lista

## Context

Hoje (lido no código em 30/11):

- **Escolha do fluxo.** `RoteamentoDeFluxo.Escolher` escolhe o fluxo publicado mais específico da categoria (curso+semestre, depois curso, depois todos). Sem fluxo, ou com todas as etapas puladas, `ConsultasDeFluxo.NaoClassificado` usa o fluxo de "Não classificado" (AD-079).
- **Avanço do chamado.** O chamado guarda `versao_fluxo_id`, `etapa_ordem` e `etapa_desde`. `Proximo`, `SubirChamado`, `SubirPorPrazo`, `DetalheChamado` e `ConsultasDoDetalhe` leem `etapa_fluxo` por (versão, ordem).
- **Pulo de etapa.** É decidido em `RoteamentoDeFluxo.Situacao`: setor inativo, curso sem coordenação, sem liderança, atendimento direto sem liderança.
- **Instituição nova.** `Plataforma/Criacao.Gravar` cria o setor "Triagem", a categoria "Não classificado" e `Fluxo.CriarGeral`. `CargaInicial` cria um fluxo geral de uma etapa por regra da carga JSON.
- **Matrícula.** Tem `curso_id`, `semestre` e `situacao` (`ATIVA`/`INATIVA`). Só entra por CSV (`CsvMatriculas`, cabeçalho fixo de 7 colunas). `Transferencia.Matricula` usa a única ativa ou a que o aluno escolheu.
- **Web.** Tem 2 676 linhas em `web/src/administracao/fluxos/`, das quais cerca de 1 000 são só do canvas (com testes). `@xyflow/react` só é importado ali.

## Goals / Non-Goals

**Goals:**
- Condição por curso, semestre, turno e modalidade, avaliada uma vez na entrada.
- Um editor só, em lista, igual em todas as larguras.
- Manter rascunho/publicação, Simulador, pulo em código e `SUBIDA`.

**Non-Goals:**
- Canvas, ramos que se juntam, etapas em paralelo, condição avaliada depois da entrada, condição sobre texto do chamado, horário ou prioridade.
- Unidade/campus, situações do Censo além de `ATIVA`/`INATIVA`, atendimento a egresso.
- Fluxo criado automaticamente para categoria nova.
- Turno e modalidade vindos do Moodle.

## Decisions

### D1. Caminho = condições + cadeia linear; primeiro que casa vence (AD-097)
A versão tem caminhos ordenados. O último (`padrao = true`) não tem condição. Avaliação: AND entre atributos e OR dentro de um atributo. Uma condição sobre um atributo nulo na matrícula não casa.

Referências:
- Dynamics 365 routing rule sets e unified routing `hit-first` com fila de fallback;
- Zapier Paths com "Fallback";
- Intercom branches com "Else";
- a ordem do específico para o geral é a recomendação do Dynamics.

Alternativas rejeitadas:
- **Canvas livre estilo n8n.** Grafo, validação de ciclo e de caminho sem saída, editor some no celular. Nenhum helpdesk pesquisado roteia chamado assim.
- **Regras soltas fora do fluxo** (gatilhos do Zendesk). A cadeia fica espalhada e não dá para ler de uma vez.
- **Árvore aninhada de "se/senão".** Um nível basta para os exemplos do dono, e o Zapier e o Jira limitam o aninhamento a 2 ou 3 níveis justamente porque ele confunde.

### D2. O caminho é escolhido na entrada e fica no chamado
`chamado.caminho_fluxo_id` é gravado junto com `versao_fluxo_id` e `etapa_ordem`. `Proximo(etapas do caminho, depoisDe, ...)` não muda. Só a fonte das etapas passa a ser o caminho. Assim subir nunca reavalia condição, e mudar o turno da matrícula não move o chamado. Isso responde à objeção do AD-041 ("percurso de grafo").

### D3. O nome do caminho é gerado pelas condições
Exemplo: "Se curso é Direito e turno é Noturno". Não há campo de nome, para evitar o rótulo que mente ("Noturno" com condição de curso). O último caminho é sempre "Para os demais alunos".

### D4. Matrícula: turno e modalidade como texto com CHECK
É o mesmo padrão de `situacao` e de `destino`. Os valores seguem o Censo da Educação Superior (turno 1–4). `SEMIPRESENCIAL` fica como pergunta em aberto, com padrão "entra".

### D5. Remover o canvas inteiro
Saem os arquivos listados no Impact da proposta, a dependência `@xyflow/react` e as posições x/y. `AreaDoRascunho` perde `FalhaDoCanvas` e o `lazy`. `BarraDoEditor` perde o `Alternador`. `grafo.ts` vira `caminhos.ts`, com funções puras testáveis: `acrescentarCaminho`, `moverCaminho`, `removerCaminho`, `mudarCondicao`, `acrescentarEtapa`, `moverEtapa`, `removerEtapa`, `fraseDasCondicoes`, `caminhosRepetidos` e `paraApi`. Cada componente fica com no máximo 200 linhas (AD-086).

### D5b. Toda busca de etapa passa pelo caminho
Hoje `SubirPorPrazo`, `ConsultasDoDetalhe`, `ConsultasDeFluxo.Seguinte` e `VersaoFluxo.Substituir` buscam a etapa por (versão, ordem). Com vários caminhos, uma versão tem várias etapas 1, e essas buscas devolveriam a etapa de outro caminho sem dar erro. Toda busca de etapa passa a filtrar por `caminho_fluxo_id`. `VersaoFluxo` expõe `Caminhos`, e cada caminho tem suas `Etapas`. Todo ponto que grava `VersaoFluxoId`/`EtapaOrdem` no `Chamado` também grava o caminho.

### D6. Migration única, em transação, com SQL explícito
Os passos estão no Landing. Ela é testada por um teste de integração que monta o estado antigo com SQL cru antes de aplicar a migration, usando o `EsclariFactory` com migração até a anterior.

## Landing

### Schema (migration `FluxosComCaminhos`)

```sql
CREATE TABLE caminho_fluxo (
  id bigint GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
  instituicao_id bigint NOT NULL REFERENCES instituicao(id),
  versao_fluxo_id bigint NOT NULL REFERENCES versao_fluxo(id) ON DELETE CASCADE,
  ordem int NOT NULL CHECK (ordem BETWEEN 1 AND 10),
  padrao boolean NOT NULL,
  UNIQUE (versao_fluxo_id, ordem)
);
CREATE UNIQUE INDEX ux_caminho_fluxo_padrao ON caminho_fluxo (versao_fluxo_id) WHERE padrao;

CREATE TABLE condicao_caminho (
  id bigint GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
  instituicao_id bigint NOT NULL REFERENCES instituicao(id),
  caminho_fluxo_id bigint NOT NULL REFERENCES caminho_fluxo(id) ON DELETE CASCADE,
  atributo text NOT NULL CHECK (atributo IN ('CURSO','SEMESTRE','TURNO','MODALIDADE')),
  valor text NOT NULL,
  UNIQUE (caminho_fluxo_id, atributo, valor)
);

ALTER TABLE etapa_fluxo ADD caminho_fluxo_id bigint REFERENCES caminho_fluxo(id) ON DELETE CASCADE; -- NOT NULL depois do passo 2
DROP INDEX <(versao_fluxo_id, ordem) único>;  CREATE UNIQUE INDEX ON etapa_fluxo (caminho_fluxo_id, ordem);
ALTER TABLE etapa_fluxo DROP CONSTRAINT ck_etapa_fluxo_posicao, DROP pos_x, DROP pos_y;
ALTER TABLE chamado ADD caminho_fluxo_id bigint NULL REFERENCES caminho_fluxo(id);
ALTER TABLE chamado ADD CONSTRAINT ck_chamado_caminho CHECK ((caminho_fluxo_id IS NULL) = (versao_fluxo_id IS NULL) OR etapa_ordem IS NULL);
DROP INDEX ux_fluxo_abrangencia; ALTER TABLE fluxo DROP CONSTRAINT ck_fluxo_semestre_com_curso, DROP CONSTRAINT ck_fluxo_semestre, DROP curso_id, DROP semestre;  -- depois do passo 3
CREATE UNIQUE INDEX ux_fluxo_categoria ON fluxo (instituicao_id, categoria_id);
ALTER TABLE matricula ADD turno text NULL CHECK (turno IN ('MATUTINO','VESPERTINO','NOTURNO','INTEGRAL')),
                      ADD modalidade text NULL CHECK (modalidade IN ('PRESENCIAL','SEMIPRESENCIAL','EAD'));
```

`etapa_fluxo.versao_fluxo_id` continua existindo (filtro por versão sem join). A condição de curso guarda o id como texto em `valor`; o salvamento valida que o curso é da instituição.

Rejeitado:
- **`condicoes jsonb` no caminho.** Não tem CHECK por atributo, a validação fica só no código e a migration de dados fica mais difícil de provar.
- **`valores text[]` por condição.** Não tem unicidade por valor e tem o mesmo problema de CHECK.
- **Coluna por atributo no caminho** (`cursos bigint[]`, `turnos text[]`...). Cada atributo novo exigiria uma migration de schema.

### Dados (mesma migration, em ordem)

1. **Um caminho padrão por versão existente.** Cria `caminho_fluxo(ordem=1, padrao=true)` para cada `versao_fluxo`. Liga a ele as etapas dessa versão (`etapa_fluxo.caminho_fluxo_id`). Para os chamados com `versao_fluxo_id` e `etapa_ordem`, grava o caminho da versão em `chamado.caminho_fluxo_id`.
2. **`etapa_fluxo.caminho_fluxo_id` passa a NOT NULL.**
3. **Junta os fluxos de cada categoria que tem mais de um fluxo.**
   - O fluxo que fica é o de todos os cursos ou, se não houver, o de menor id. Ele ganha uma versão nova, `numero = max+1`, `publicada_em = now()`, com estes caminhos:
     - um caminho por fluxo de curso+semestre com vigente, na ordem do nome do curso e depois do semestre, com as condições `CURSO=<id>` e `SEMESTRE=<n>`;
     - um caminho por fluxo só de curso com vigente, com a condição `CURSO=<id>`;
     - por último, o caminho padrão: as etapas do vigente do fluxo de todos os cursos ou, se não houver, as do caminho padrão do vigente de "Não classificado".
   - As etapas são copiadas verbatim: destino, setor e prazo.
   - Fluxos sem vigente (só rascunho) não viram caminho.
   - Os chamados cujo `versao_fluxo_id` pertence a um fluxo que vai ser apagado são reapontados para a versão nova e para o caminho que veio do fluxo deles, com a mesma `etapa_ordem`. O mesmo vale para chamados fechados com `versao_fluxo_id` preenchido.
   - Se a `etapa_ordem` do chamado reapontado não existe no caminho de destino (chamado numa versão antiga do fluxo, com mais etapas que a vigente), o chamado sai do fluxo: `versao_fluxo_id`, `caminho_fluxo_id`, `etapa_ordem` e `etapa_desde` ficam nulos e o `setor_id` não muda, como na reclassificação. Rejeitado: prender o chamado na última etapa do caminho, que inventa uma etapa que ele nunca teve.
   - Os fluxos juntados são apagados, junto com suas versões, rascunhos, caminhos e etapas (cascade).
4. **Categoria com um único fluxo de curso, sem o de todos os cursos.** Também segue o passo 3: um caminho com condição mais o padrão copiado de "Não classificado". Isso preserva o comportamento de hoje, em que quem não casa cai em "Não classificado".
5. **Apaga as colunas de abrangência** e cria `ux_fluxo_categoria`.

Rejeitado:
- **Mudar o pai das versões antigas dos fluxos juntados.** A numeração colide e o histórico fica com versões que nunca existiram no fluxo destino.
- **Manter os fluxos antigos lado a lado.** Quebra "um fluxo por categoria".

Risco aceito, no AD-097: rascunhos dos fluxos juntados se perdem. O produto não está em produção (proposta de `fluxos-e-listas-n8n`, 25/11).

### Contrato da API

`GET /api/admin/fluxos` e `POST /api/admin/fluxos` (201) devolvem `FluxoResposta`:
```json
{ "id": 7, "categoriaId": 3,
  "vigente": { "numero": 4, "publicadaEm": "2026-12-01T12:00:00Z",
    "caminhos": [
      { "padrao": false, "condicoes": [ { "atributo": "CURSO", "valores": ["12"] }, { "atributo": "TURNO", "valores": ["NOTURNO"] } ],
        "etapas": [ { "destino": "SETOR", "setorId": 5, "prazoHoras": 48 }, { "destino": "COORDENACAO_CURSO", "setorId": null, "prazoHoras": null } ] },
      { "padrao": true, "condicoes": [], "etapas": [ { "destino": "SETOR", "setorId": 1, "prazoHoras": null } ] } ] },
  "rascunho": null }
```
- Sai `cursoId`, `semestre`, `x` e `y`.
- `POST /api/admin/fluxos` recebe só `{ "categoriaId": 3 }`. Para categoria que já tem fluxo, responde 409 "Esta categoria já tem um fluxo.".
- `PUT /api/admin/fluxos/{id}/rascunho` recebe `{ "caminhos": [ ...mesma forma, sem "padrao": o último é o padrão... ] }`. Erros 400 com `campo` = `caminhos`.
- `POST /api/admin/fluxos/{id}/simular` recebe `{ versao, cursoId, semestre, turno?, modalidade? }`. Devolve o de hoje mais `"caminho": { "ordem": 1, "padrao": false }`, com as etapas do caminho que vale.
- `GET /api/chamados/{id}` (equipe): o bloco de fluxo ganha `caminho: { ordem, total }`, e a etapa "n de m" conta dentro do caminho.

Rejeitado:
- **Rota nova `/api/admin/fluxos/{id}/caminhos/*` (CRUD por caminho).** O rascunho já é um documento salvo inteiro (`PUT` atômico, como hoje). Um CRUD por caminho criaria estados intermediários inválidos (fluxo sem caminho padrão).

Quem consome: só o `web/` deste repositório e os testes (`FluxosTests`, `SimularFluxoTests` e afins). O MCP não lê fluxos (AD-049). O retrato `rotas.txt` não muda, porque nenhuma rota nova nem removida.

### CSV de matrículas
- Cabeçalho antigo, igual a hoje: `cpf;nome;email;matricula;curso;semestre;situacao`.
- Cabeçalho novo: `cpf;nome;email;matricula;curso;semestre;situacao;turno;modalidade`.

O número de campos exigido por linha segue o cabeçalho (7 ou 9). Erro de cabeçalho: "O cabeçalho deve ser `<7 colunas>` ou `<9 colunas>`." A normalização tira acento (`NormalizationForm.FormD` sem as marcas), faz `Trim` e `ToUpperInvariant`.

Rejeitado:
- **Exigir sempre 9 colunas.** Quebra arquivos de quem já importa.
- **Colunas por nome, em qualquer ordem.** Muda o parser inteiro sem pedido.

## Flow

1. Aluno pede atendimento → `TransferirConversa` / `AtendimentoDireto` (já existem) → `Transferencia.Matricula` (já existe) escolhe a matrícula.
2. `ConsultasDeFluxo.Rotear` (muda) → `RoteamentoDeFluxo.Caminho(versao, matricula)` (nova, pura) → `Proximo(caminho.Etapas, 0, ...)` (já existe) → `Chamado.Criar` grava a versão, o caminho e a etapa.
3. `SubirChamado` e `SubirPorPrazo` (mudam a consulta) leem as etapas por `caminho_fluxo_id`.
4. Gestor → `/:slug/cadastros/fluxos/:id` → `EdicaoDoFluxo` → `ListaDeCaminhos` (nova) → `PUT .../rascunho` → `Fluxo.Validar(caminhos)` (muda) → `POST .../publicar` (já existe).
5. `SimularFluxo` usa `RoteamentoDeFluxo.Caminho` e `Situacao`, as mesmas funções do passo 2.

## Surface

| Rota | Entrada | Saída | Status |
| --- | --- | --- | --- |
| `GET /api/admin/fluxos` | — | `FluxoResposta[]` (forma nova) | 200 |
| `POST /api/admin/fluxos` | `{categoriaId}` | `FluxoResposta` | 201, 400, 409 |
| `PUT /api/admin/fluxos/{id}/rascunho` | `{caminhos}` | `FluxoResposta` | 200, 400, 404 |
| `POST /api/admin/fluxos/{id}/publicar` | — | igual hoje | 200, 400, 404 |
| `POST /api/admin/fluxos/{id}/simular` | `{versao, cursoId, semestre, turno?, modalidade?}` | `Simulacao` + `caminho` | 200, 400, 404 |
| `POST /api/admin/matriculas/importacao` (existe) | CSV de 7 ou 9 colunas | igual hoje | 200, 400 |
| Web `/:slug/cadastros?aba=fluxos` | — | uma linha por categoria | — |
| Web `/:slug/cadastros/fluxos/:id` | — | editor em lista | — |

## Risks / Trade-offs

- **[Migration de dados num ponto central]** → teste de integração com o estado antigo montado em SQL (tarefa 2.3). A migration roda numa transação e o build da API falha se ela falhar na subida.
- **[Gestor cria caminhos que se sobrepõem]** → aviso de caminho nunca usado (AC 13), que pega só o caso de condições idênticas. Sobreposição parcial é resolvida pela ordem, e o Simulador mostra qual caminho vale.
- **[Turno e modalidade vazios no início]** → as condições sobre eles não casam e o aluno cai em "Para os demais alunos". O editor avisa no cartão: "Matrículas sem turno não entram neste caminho".
- **[Removidos ~1 000 linhas e testes do canvas]** → o comportamento sai junto (AD-097). O Verify confere que nenhum teste de comportamento que continua foi apagado.
- **[Perda dos rascunhos juntados]** → risco aceito no AD-097, pré-produção. Vale também para o rascunho do fluxo que fica.
- **[Categoria com mais de 9 fluxos de curso ou semestre]** → o limite de 10 caminhos não comporta a junção. A migration confere antes de mexer em qualquer dado e para com uma mensagem que cita a categoria e a instituição (teste em `FluxoMigracaoTests`). O dono junta ou apaga fluxos e roda de novo.
