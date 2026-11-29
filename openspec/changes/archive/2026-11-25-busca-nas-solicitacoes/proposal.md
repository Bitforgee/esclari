# Busca em Minhas solicitações

Profile `ui` (feature com tela). Base: `d2aa01e`.

## Problem

Em "Minhas solicitações" (`web/src/chamados/Chamados.tsx:244`) o aluno não tem como procurar uma solicitação. A tela é uma tabela por data, com "Mostrar mais" de 50 em 50 (`useMostrarMais`), sem campo de busca e sem filtro de situação. A equipe já tem busca na Fila e em Todos os chamados (`CampoDeBusca`, AD-066). Quem paga é o aluno que voltou para conferir uma resposta antiga ou achar o protocolo `ESC-NNNNNN` que a secretaria pediu. Ele percorre a lista inteira. O dono pediu em 25/11: "campo de pesquisa para solicitações". Não há número de quantas solicitações um aluno acumula; o produto ainda não está em produção.

Depois disso, o aluno digita parte do número ou do título e escolhe a situação ("Em andamento", "Aguardando você", "Encerradas"). A lista se reduz na hora, e o filtro continua lá quando ele volta do detalhe.

## Flow

Reusa `GET /api/chamados?escopo=meus`, que já devolve **todas** as solicitações do aluno sem paginação (`ListarChamados.cs`, `Meus`). Reusa também o `CampoDeBusca` de `chamados/Busca.tsx` (espera de 300 ms), o `useMostrarMais` e o `NativeSelect`. A busca acontece no navegador, sobre a lista que já chegou.

1. aluno abre `/:slug/solicitacoes` -> `Solicitacoes` (exists) -> `ListaDeChamados` (exists) chama `GET /api/chamados?escopo=meus` (exists, sem mudança)
2. aluno digita no campo -> `CampoDeBusca` (exists, ganha o rótulo por parâmetro) -> grava `?q=` na URL com `replace`
3. aluno escolhe a situação -> grava `?situacao=` na URL com `replace`
4. `ListaDeChamados` (exists) filtra os itens já carregados por número ou título (sem maiúsculas nem acentos) e pela situação, e `useMostrarMais` (exists) corta o resultado em 50

## Impact

| Front | What changes |
| --- | --- |
| domain | termo novo: `situação`, que agrupa estados para o aluno: "Em andamento" = `ABERTO`, `EM_ATENDIMENTO`; "Aguardando você" = `AGUARDANDO_ALUNO`; "Encerradas" = `RESOLVIDO`, `FECHADO` |
| web | `CampoDeBusca` (`chamados/Busca.tsx:73`) tem o rótulo fixo "Buscar por número, título ou aluno"; passa a receber o rótulo. Quem o usa hoje: `ListaBuscada` (Fila e Todos os chamados), que continua com o texto atual |
| API | nenhuma mudança: `GET /api/chamados` e a ferramenta MCP `listar_chamados` (AD-055) continuam iguais |
| stored data | nada; a busca fica só na URL |

## Relations

None - nenhuma entidade nova e nenhuma mudança de dados gravados.

## Surface

None - nenhuma rota nova nem assinatura alterada.

## Landing

None. A busca é só de tela, sobre uma resposta que já existe. Os parâmetros `?q=` e `?situacao=` vivem só na URL desta tela e mudam por refatoração. A alternativa pesada, o escopo `minhas` em `GET /api/chamados/busca` (AD-066), não entra. Ela abriria aos alunos uma rota que hoje é da equipe (`FiltroDeChamados.Recusa` exige `fila.atender` ou `chamados.ver_todos`) e devolve setor, categoria, responsável e atraso. E ela só se paga quando a lista do aluno precisar de paginação no servidor (Assumptions).

## Criteria

### S1: O aluno acha a solicitação (P1)

**Acceptance Criteria**

1. WHILE o aluno tem ao menos uma solicitação the system SHALL mostrar acima da lista o campo de busca com rótulo e placeholder "Buscar por número ou título" e o seletor "Situação" com "Todas", "Em andamento", "Aguardando você" e "Encerradas"
2. WHILE o aluno não tem nenhuma solicitação the system SHALL mostrar só o vazio de hoje ("Nenhuma solicitação", "Falar com o assistente"), sem campo nem seletor
3. WHEN o aluno digita um texto THEN the system SHALL mostrar, 300 ms depois da última tecla, só as solicitações cujo número ou título contém o texto aparado, sem diferenciar maiúsculas nem acentos (`boleto` acha "Emissão do Boleto"; `000123` acha `ESC-000123`)
4. WHEN o aluno escolhe uma situação THEN the system SHALL mostrar só as solicitações nos estados dela (Impact, linha `situação`), combinada com o texto
5. The system SHALL não chamar a API ao digitar nem ao trocar a situação
6. IF nenhum item casa com a busca THEN the system SHALL mostrar "Nenhuma solicitação encontrada." com o botão "Limpar busca", que esvazia o texto e volta a situação para "Todas"
7. The system SHALL manter `?q=` e `?situacao=` na URL com `replace`, de modo que voltar do detalhe da solicitação mostra a lista com a mesma busca, e abrir a URL com eles aplica o filtro
8. IF `?situacao=` traz um valor fora da lista THEN the system SHALL tratar como "Todas"
9. WHEN o filtro muda THEN the system SHALL voltar a mostrar os primeiros 50 resultados, com "Mostrar mais 50" se houver mais
10. The system SHALL manter na Fila e em Todos os chamados o rótulo "Buscar por número, título ou aluno"

**Independent test:** com 30 solicitações simuladas, digitar "boleto", escolher "Encerradas", abrir uma, voltar e ver o mesmo filtro.

### S2: A busca funciona no celular (P1)

**Acceptance Criteria**

11. WHEN a tela abre em 360×780 THEN the system SHALL mostrar o campo e o seletor empilhados, cada um com a largura toda, e nenhuma rolagem horizontal
12. WHEN o campo recebe foco com a área visível reduzida a 360×420 (teclado aberto) THEN the system SHALL manter o campo e o primeiro resultado inteiros dentro da área visível
13. WHEN a tela abre em 844×390 THEN the system SHALL mostrar campo e seletor na mesma linha, sem rolagem horizontal
14. The system SHALL dar ao campo, ao seletor e a "Limpar busca" um alvo de toque de pelo menos 44 px de altura

**Independent test:** Playwright em 360×780, 360×420 e 844×390 com a API simulada.

## Out of scope

| Excluded | Why |
| --- | --- |
| busca no texto das mensagens da solicitação | `GET /api/chamados?escopo=meus` não traz mensagens; exigiria rota nova |
| filtro por período, categoria ou setor | ninguém pediu; o aluno não vê setor nem categoria na lista |
| paginação no servidor para o aluno | a lista inteira já chega hoje; ver Assumptions |
| mudar a ordem (hoje, mais recentes primeiro) | ninguém pediu |

## Assumptions

| Assumption | Chosen default | Rationale | Confirmed? |
| --- | --- | --- | --- |
| volume por aluno | a lista inteira continua vindo numa resposta, e a busca é no navegador | um aluno abre poucas solicitações por semestre; se passar de algumas centenas, a saída é o escopo `minhas` em `/api/chamados/busca` (Landing) | n |
| grupos de situação | "Em andamento", "Aguardando você", "Encerradas" | segue o `ProximoPasso` que a lista já mostra ("A equipe vai responder", "Responda para continuar", "Resolvida"/"Encerrada") | n |
| busca por nome do aluno | não | a lista é só do próprio aluno | n |

**Open questions:** none - all resolved or logged above.

## Observable

| Surface | Decision | Landing |
| --- | --- | --- |
| screen `Minhas solicitações` | empty state | AC 2 (sem solicitações), AC 6 (busca sem resultado) |
| screen `Minhas solicitações` | loading state | existing - `Tabela` mostra o esqueleto enquanto `itens` não chegou |
| screen `Minhas solicitações` | error state | existing - `ErroDe` com "Tentar de novo"; campo e seletor ficam ocultos sem itens (AC 1) |
| screen `Minhas solicitações` | unauthorised state | existing - rota exige `assistente.usar` (AD-076) |
| screen `Minhas solicitações` | density and ordering | AC 9 (50 por vez), ordem de hoje (Out of scope) |
| screen `Minhas solicitações` | destructive action confirms | n/a - buscar não apaga nada; "Limpar busca" só limpa o filtro |
| screen `Minhas solicitações` celular 360×780 | layout | AC 11 |
| screen `Minhas solicitações` celular deitado 844×390 | layout | AC 13 |
| screen `Minhas solicitações` teclado aberto | layout | AC 12 |
| screen `Minhas solicitações` toque | alvos | AC 14 |
| API | error shape, versioning, rate limits | n/a - nenhuma rota nova nem mudança |

### As nove dimensões (resumo; o registro com checks vai em `checks.md` `## Swept`)

| Dimension | Landing |
| --- | --- |
| Validation and bounds | AC 3 (texto aparado), AC 8 (situação inválida) |
| Failure and partial failure | existing - `ErroDe` da lista |
| Idempotency, retry, duplicates | n/a - leitura sem efeito |
| Authorization and rate limits | n/a - a rota já devolve só as do próprio aluno; nada novo é chamado (AC 5) |
| Concurrency and ordering | n/a - filtro síncrono sobre dados já carregados; o último texto vence |
| Data lifecycle | AC 7 (filtro só na URL) |
| External-dependency failure | existing - `ErroDe` |
| State transitions | n/a - sem estado persistido |
| Observability | n/a - mudança só de tela |

## Sources

- Pedido do dono, 25/11/2026 (item 12 da lista de correções): "campo de pesquisa para solicitações"
- AD-066 (`filtros-e-relatorios`): busca da equipe, que esta feature não abre ao aluno
