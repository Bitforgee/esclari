# Quem responde o chamado

Profile `ui` (muda o formulário de resposta do detalhe do chamado). Base: `d2aa01e`.

## Problem

Qualquer atendente vinculado ao setor do chamado responde ao aluno, resolve ou marca como duplicado, mesmo quando outra pessoa já é a responsável. `ChamadoDoUsuario.Carregar` (`Esclari.Api/Chamados/Consulta/ChamadoDoUsuario.cs:16`) dá o papel `ATENDENTE` a todo membro do setor, e `PermissoesChamado` (`Esclari.Api/Chamados/Permissao/PermissoesChamado.cs:15`) não olha o `ResponsavelId`. O aluno recebe respostas de duas pessoas que não combinaram nada entre si. O responsável descobre depois que o colega já respondeu ou resolveu. O indicador de quem atendeu também fica errado. O dono do projeto pede, na lista de correções de 25/11: "quem não está com a responsabilidade do chamado não pode responder exceto cargos coordenação e etc..".

O segundo problema é a fila. Uma pessoa que é atendente e também aluna, como o "Líder de semestre" do AD-076 ou um funcionário que estuda, vê na fila do setor o chamado que ela mesma abriu. `ListarChamados.Fila` (`ListarChamados.cs:38`), `FiltroDeChamados.PorCampos` (`FiltroDeChamados.cs:111`), a ferramenta MCP `listar_chamados` e o aviso de chamados atrasados (`AvisarAtrasos.cs:76`) não excluem o solicitante. Ao abrir o chamado, ela já recebe o papel `ALUNO` (`ChamadoDoUsuario.cs:15`), mas o item continua na fila e o atraso chega no e-mail dela como tarefa da equipe. O pedido é: "não deixar atender a própria pessoa". Não há número de ocorrências, porque o produto ainda não está em produção.

Depois desta feature, só o responsável responde ao aluno, resolve ou marca duplicado. A exceção são os tipos com a função nova "Intervir em chamados de outros" (`chamados.intervir`), que o Gestor tem sempre e que o gestor marca em outros tipos, como Coordenação. Os outros membros do setor continuam escrevendo notas internas e podem assumir o chamado. O formulário mostra "Assuma o chamado para responder." com o botão Assumir. Ninguém vê o próprio chamado na fila.

## Flow

Reusa o pipeline `AgirNoChamado` (que já decide 403 por papel antes de validar), o `PermissoesChamado.Acoes` (que já recebe `responsavelId` e `usuarioId` e alimenta `acoes` do detalhe), o catálogo `Funcoes`/`DescricaoDaFuncao` (que a tela Tipos já lista pela API) e o `Usuario.Pode`.

1. ação no chamado (`POST /api/chamados/{numero}/mensagens`, `/resolver`, `/duplicado`) -> `AgirNoChamado` (exists) carrega o papel por `ChamadoDoUsuario` (exists)
2. `AgirNoChamado` (exists) - depois da checagem de papel e antes de `Validar`, recusa com `403` quando a ação é do responsável (door 2), o chamado tem `ResponsavelId` diferente do usuário e o usuário não `Pode(chamados.intervir)` (door 1)
3. `GET /api/chamados/{numero}` (exists) -> `DetalheChamado.Montar` (exists) -> `PermissoesChamado.Acoes` (exists) tira `responder`, `resolver` e `duplicado` de `acoes` pela mesma regra
4. `ChamadoDetalhe.tsx` (exists), `Responder` (exists) - com `nota` e sem `responder`, abre o formulário só como nota interna e mostra o aviso com o botão Assumir; com `assumir` de outro, o `PainelDeAcoes` (exists) segue igual
5. fila: `ListarChamados.Fila` (exists), `FiltroDeChamados.PorCampos` (exists, só no escopo `fila`) e `AvisarAtrasos` (exists, e-mail à equipe do setor) excluem `SolicitanteId == usuario`; `listar_chamados` do MCP (exists) herda de `ListarChamados`

## Impact

| Front | What changes |
| --- | --- |
| domain | novo termo: `intervir`. Responder ao aluno, resolver ou marcar duplicado num chamado cujo responsável é outra pessoa. Mora em `Funcoes.ChamadosIntervir` |
| domain | termo existente: `atendente do setor` podia responder, resolver e marcar duplicado em todo chamado do setor; passa a poder isso só sem responsável ou sendo o responsável. Quem ramifica nele hoje: `PermissoesChamado.Acoes` e `Estados`, `ChamadoDetalhe.tsx` (`Responder`, `acoesDaBarra`, `semEnvio`), `ferramentas` do MCP que leem `acoes` (nenhuma age) |
| domain | termo existente: `fila` era todo chamado não fechado dos setores do usuário; passa a excluir os que ele mesmo abriu. Quem ramifica: `ListarChamados.Fila`, `FiltroDeChamados` escopo `fila`, `listar_chamados` (MCP), `AvisarAtrasos` (e-mail à equipe), contagem da fila na web (lê a mesma rota) |
| catálogo AD-076 | 12 códigos passam a 13. O Gestor ganha `chamados.intervir` sozinho, porque é calculado como "todos menos `assistente.usar`". `FuncoesDoTipoTests.Catalogo_tem_os_12_codigos_e_recusa_outro` passa a afirmar 13. `Atendente` e "Líder de semestre" não ganham o código |
| stored data | nada a migrar: `tipo_usuario_funcao` guarda o código como texto, e nenhum tipo tem o código novo até um gestor marcar |
| tests | testes de API em que um segundo atendente responde ou resolve chamado já atribuído a outro passam a esperar `403`; o builder lista os que quebram e confere que cada um afirmava a regra antiga, e não outra coisa |
| docs | AD novo no `STATE.md` (13º código, regra do responsável), `GLOSSARIO.md` (`intervir`) |

## Relations

None - nenhuma entidade nova; o código novo entra como mais uma linha possível de `tipo_usuario_funcao`, que já existe.

## Surface

| Route | In | Out | Status |
| --- | --- | --- | --- |
| `POST /api/chamados/{numero}/mensagens` (tipo `PUBLICA`) | sem mudança | sem mudança | `201`, `400`, `403` (novo motivo: não responsável), `404`, `409` |
| `POST /api/chamados/{numero}/resolver` | sem mudança | sem mudança | `200`, `400`, `403` (novo motivo), `404`, `409` |
| `POST /api/chamados/{numero}/duplicado` | sem mudança | sem mudança | `200`, `400`, `403` (novo motivo), `404`, `409` |
| `GET /api/admin/tipos` | sem mudança | `catalogo` ganha o item `chamados.intervir` | `200`, `403` |

## Landing

| One-way door | Literal shape | Alternative rejected |
| --- | --- | --- |
| 1. código novo no catálogo fechado | `Funcoes.ChamadosIntervir = "chamados.intervir"`, rótulo "Intervir em chamados de outros", descrição "Responder, resolver e marcar duplicado em chamados que estão com outra pessoa do setor.", `ExpoeDadosPessoais` falso, `DeAluno` falso. É gravado em `tipo_usuario_funcao` e nunca é renomeado (AD-076) | Regra fixa "Gestor e coordenador do curso": o dono escolheu a função (25/11), e a regra fixa não deixa a instituição dar o poder a outro cargo sem mudar código. Reusar `chamados.ver_todos`: essa função hoje é só leitura (papel `LEITURA`) e já foi dada a tipos que só exportam |
| 2. lista de ações do responsável | `PermissoesChamado.DoResponsavel = ["responder", "resolver", "duplicado"]`, e a recusa `403` com `detail` "Assuma o chamado para responder." (`responder`) ou "Assuma o chamado para resolver." (`resolver`, `duplicado`) | Incluir `encaminhar`, `subir` e `reclassificar`: são roteamento interno, sem texto ao aluno, e o setor usa isso para tirar o chamado de quem está ausente. Incluir `nota`: o dono pediu nota liberada para o setor |

- Nada mais é difícil de desfazer. Excluir o próprio chamado da fila é um filtro de consulta, e o aviso na tela é texto.

## Criteria

### S1: Só o responsável fala com o aluno (P1)

**Acceptance Criteria**

1. IF um usuário com papel `ATENDENTE` ou `LIDER` num chamado cujo `ResponsavelId` é outro usuário e sem a função `chamados.intervir` envia `POST /api/chamados/{numero}/mensagens` com `tipo` `PUBLICA` THEN the system SHALL responder `403` com ProblemDetails `detail` "Assuma o chamado para responder." e não gravar mensagem
2. IF a mesma condição vale para `POST /api/chamados/{numero}/resolver` ou `POST /api/chamados/{numero}/duplicado` THEN the system SHALL responder `403` com `detail` "Assuma o chamado para resolver." e não mudar o estado
3. The system SHALL decidir o `403` dos AC 1 e 2 antes da validação do corpo e do estado, de modo que um corpo inválido de um não responsável recebe `403`, não `400`
4. WHEN um usuário com `chamados.intervir` e papel `ATENDENTE` ou `LIDER` responde, resolve ou marca duplicado num chamado de outro responsável THEN the system SHALL aceitar a ação e manter o `ResponsavelId` anterior
5. WHEN um atendente do setor responde a um chamado sem responsável THEN the system SHALL aceitar e torná-lo o responsável, como hoje
6. WHEN um atendente do setor que não é o responsável envia `tipo` `NOTA` THEN the system SHALL aceitar a nota interna
7. WHEN um atendente do setor que não é o responsável chama `POST /api/chamados/{numero}/assumir` THEN the system SHALL torná-lo o responsável e registrar o evento de atribuição, como hoje
8. WHEN `GET /api/chamados/{numero}` responde a quem não é o responsável e não tem `chamados.intervir`, num chamado com responsável THEN the system SHALL omitir `responder`, `resolver` e `duplicado` de `acoes`
9. The system SHALL listar `chamados.intervir` em `catalogo` de `GET /api/admin/tipos` com o rótulo "Intervir em chamados de outros"
10. The system SHALL dar `chamados.intervir` ao tipo `GESTOR` sempre, e não dá-lo aos tipos `ATENDENTE` e "Líder de semestre" criados pela migration do AD-076
11. WHEN um gestor marca `chamados.intervir` num tipo personalizado e grava THEN the system SHALL aplicar o AC 4 aos usuários desse tipo na próxima requisição

**Independent test:** atendente A assume; atendente B do mesmo setor tenta responder (403 com a frase), escreve nota (201); um usuário do tipo "Coordenação" com a função responde (201).

### S2: O formulário mostra quem pode responder (P1)

**Acceptance Criteria**

12. WHILE `acoes` do chamado tem `nota` e não tem `responder` the system SHALL mostrar o formulário de resposta só como nota interna (rótulo "Nota interna", sem o seletor de nota, sem campo de anexos e sem "Aguardando o aluno")
13. WHILE `acoes` tem `nota`, não tem `responder` e tem `assumir` the system SHALL mostrar acima do formulário o texto "Assuma o chamado para responder." e o botão "Assumir", que chama `POST /api/chamados/{numero}/assumir`
14. WHEN o "Assumir" do AC 13 conclui THEN the system SHALL recarregar o detalhe e mostrar o formulário completo de resposta
15. IF uma ação do formulário recebe `403` THEN the system SHALL mostrar o `detail` da resposta no aviso de erro existente

**Independent test:** abrir como B o chamado assumido por A: ver o aviso, enviar uma nota, tocar em Assumir e ver o formulário completo.

### S3: Ninguém atende o próprio chamado (P1)

**Acceptance Criteria**

16. The system SHALL excluir de `GET /api/chamados?escopo=fila` os chamados cujo `SolicitanteId` é o usuário da sessão
17. The system SHALL excluir de `GET /api/chamados/busca?escopo=fila` os chamados cujo `SolicitanteId` é o usuário da sessão
18. The system SHALL excluir da ferramenta MCP `listar_chamados` com escopo `fila` os chamados do próprio usuário
19. WHEN `AvisarAtrasos` avisa a equipe do setor de um chamado sem responsável THEN the system SHALL não enviar o aviso ao solicitante desse chamado
20. WHEN o solicitante que também atende o setor abre o próprio chamado THEN the system SHALL tratá-lo como `ALUNO`, de modo que `POST /assumir`, `/resolver`, `/encaminhar` e `tipo` `NOTA` respondam `403`
21. WHILE o chamado é do próprio usuário the system SHALL mostrar no detalhe só as ações de aluno, sem "Assumir"

**Independent test:** um "Líder de semestre" abre um chamado que cai no setor dele; a fila dele não mostra o chamado; `POST /assumir` responde 403.

### S4: Funciona no celular (P2)

**Acceptance Criteria**

22. WHEN o detalhe abre em 360×780 para quem não é o responsável THEN the system SHALL mostrar o aviso e o botão "Assumir" inteiros, sem rolagem horizontal
23. The system SHALL dar ao botão "Assumir" do aviso um alvo de toque de pelo menos 44 px de altura

**Independent test:** Playwright em 360×780 e 844×390 com a API simulada devolvendo `acoes: ["nota","assumir"]`.

## Out of scope

| Excluded | Why |
| --- | --- |
| impedir que outro membro do setor assuma um chamado já atribuído | o dono pediu bloquear a resposta; "Assumir" registra o evento e é o caminho para passar o chamado quando o responsável falta |
| responder em setor ao qual a pessoa não está vinculada | `chamados.intervir` vale dentro do papel do setor; quem só tem `chamados.ver_todos` continua em `LEITURA` |
| tirar o próprio chamado de "Todos os chamados" e dos indicadores | são leitura; o papel `ALUNO` já impede agir |

## Assumptions

| Assumption | Chosen default | Rationale | Confirmed? |
| --- | --- | --- | --- |
| ações do responsável | `responder` (pública), `resolver`, `duplicado`; `encaminhar`, `subir`, `reclassificar`, `nota` e `assumir` continuam para o setor | são as que falam com o aluno ou fecham o chamado; roteamento e nota servem ao setor sem falar com o aluno | n |
| `chamados.intervir` vale para quem não está no setor | não: exige o papel `ATENDENTE` ou `LIDER` no chamado (vínculo com o setor) | o Gestor sem setor hoje só lê (`LEITURA`); dar escrita fora do setor seria uma capacidade nova | n |
| Gestor ganha a função automaticamente | sim, pelo cálculo "todos menos `assistente.usar`" do AD-076 | decisão do dono na pergunta de 25/11 | y |
| texto do `403` de resolver e duplicado | "Assuma o chamado para resolver." | "para responder" engana quem clicou em Resolver | n |

**Open questions:** none - all resolved or logged above.

## Observable

| Surface | Decision | Landing |
| --- | --- | --- |
| screen `ChamadoDetalhe` | empty state | existing - sem mudança |
| screen `ChamadoDetalhe` | loading state | existing - `BotaoAcao` já mostra pendente |
| screen `ChamadoDetalhe` | error state | AC 15 |
| screen `ChamadoDetalhe` | unauthorised state | AC 12, AC 13, AC 21 |
| screen `ChamadoDetalhe` | density and ordering | AC 13 (aviso acima do formulário) |
| screen `ChamadoDetalhe` | destructive action confirms | existing - Resolver e Duplicado já confirmam em diálogo |
| screen `ChamadoDetalhe` celular 360×780 | layout | AC 22 |
| screen `ChamadoDetalhe` celular deitado 844×390 | layout | AC 22 (mesma prova na outra medida) |
| screen `ChamadoDetalhe` teclado aberto | layout | existing - o formulário de nota é o mesmo `Textarea` já testado com teclado aberto |
| screen `ChamadoDetalhe` toque | alvos | AC 23 |
| screen `Fila` | empty state | existing - "Fila em dia" quando só havia o próprio chamado |
| screen `Tipos` | lista de funções | AC 9 (vem do `catalogo` da API) |
| API `POST /mensagens`, `/resolver`, `/duplicado` | error shape and codes | AC 1, AC 2, AC 3 |
| API `GET /api/chamados?escopo=fila`, `/busca` | quem vê o quê | AC 16, AC 17 |
| all routes changed | versioning, rate limits | n/a - a API não versiona; limites ficam com a feature `cliques-repetidos` |

### As nove dimensões (resumo; o registro com checks vai em `checks.md` `## Swept`)

| Dimension | Landing |
| --- | --- |
| Validation and bounds | AC 3 (403 antes de 400) |
| Failure and partial failure | AC 1, AC 2 (nada gravado no 403) |
| Idempotency, retry, duplicates | n/a - a recusa não grava; repetir dá o mesmo 403 |
| Authorization and rate limits | AC 1 a AC 11, AC 16 a AC 20 |
| Concurrency and ordering | AC 1: B carregou o detalhe antes de A assumir e envia depois; a checagem é no servidor, na hora da ação |
| Data lifecycle | n/a - nenhum dado novo |
| External-dependency failure | n/a - nenhuma dependência externa nova |
| State transitions | AC 5, AC 7 (sem responsável -> responsável), AC 14 |
| Observability | n/a - o `403` já sai no log de requisições; a atribuição já gera evento |

## Sources

- Lista de correções do dono, 25/11/2026: "quem não está com a responsabilidade do chamado não pode responder exceto cargos coordenação e etc.." e "não deixar atender a própria pessoa"
- Decisão do dono, 25/11/2026: nova função do tipo `chamados.intervir`, com Gestor incluído (opção recomendada)
- AD-076 (catálogo fechado de funções, Gestor calculado em código)
