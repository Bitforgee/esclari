# Checks: quem-responde-o-chamado

Profile: ui
Plan: `.specs/features/quem-responde-o-chamado/plan.md`

## Intent

Base `41cd51e`. Plano aprovado pelo dono em 25/11 (AD-080). Prova de API: `dotnet test Esclari.Api.Tests --filter "FullyQualifiedName~QuemRespondeTests"` exit 0; prova web: `npm --prefix web test -- quemResponde` exit 0.

## Checks

**C1** - Atendente B (setor do chamado, sem função) em chamado de A: `POST /mensagens` `PUBLICA` responde `403` com `detail` "Assuma o chamado para responder." e nenhuma mensagem é gravada (AC 1)
Proof: `dotnet test Esclari.Api.Tests --filter "FullyQualifiedName~QuemRespondeTests"`

**C2** - B: `POST /resolver` e `POST /duplicado` respondem `403` "Assuma o chamado para resolver." e o estado não muda (AC 2)
Proof: `dotnet test Esclari.Api.Tests --filter "FullyQualifiedName~QuemRespondeTests"`

**C3** - B com corpo inválido (texto vazio) recebe `403`, não `400` (AC 3)
Proof: `dotnet test Esclari.Api.Tests --filter "FullyQualifiedName~QuemRespondeTests"`

**C4** - Usuário de tipo com `chamados.intervir` responde, resolve e marca duplicado e `ResponsavelId` continua A (AC 4)
Proof: `dotnet test Esclari.Api.Tests --filter "FullyQualifiedName~QuemRespondeTests"`

**C5** - Chamado sem responsável: atendente responde `201` e vira o responsável (AC 5)
Proof: `dotnet test Esclari.Api.Tests --filter "FullyQualifiedName~QuemRespondeTests"`

**C6** - B envia `NOTA` e recebe `201` (AC 6)
Proof: `dotnet test Esclari.Api.Tests --filter "FullyQualifiedName~QuemRespondeTests"`

**C7** - B chama `POST /assumir` e vira o responsável, com o evento de atribuição (AC 7)
Proof: `dotnet test Esclari.Api.Tests --filter "FullyQualifiedName~QuemRespondeTests"`

**C8** - `GET /api/chamados/{n}` para B não tem `responder`, `resolver`, `duplicado` em `acoes`; para A e para quem tem a função tem (AC 8)
Proof: `dotnet test Esclari.Api.Tests --filter "FullyQualifiedName~QuemRespondeTests"`

**C9** - `GET /api/admin/tipos` lista `chamados.intervir` "Intervir em chamados de outros" (13 códigos); `GESTOR` o tem; `ATENDENTE` e "Líder de semestre" não (AC 9, 10)
Proof: `dotnet test Esclari.Api.Tests --filter "FullyQualifiedName~QuemRespondeTests"`

**C10** - Gestor marca a função num tipo, grava, e o usuário desse tipo passa a responder (C4) (AC 11)
Proof: `dotnet test Esclari.Api.Tests --filter "FullyQualifiedName~QuemRespondeTests"`

**C11** - `ChamadoDetalhe` com `acoes` `["nota","assumir"]` mostra "Nota interna", o aviso "Assuma o chamado para responder." e "Assumir"; ao assumir recarrega; `403` mostra o `detail` (AC 12–15)
Proof: `npm --prefix web test -- quemResponde`

**C12** - `GET /api/chamados?escopo=fila` e `/busca?escopo=fila` não trazem o chamado cujo solicitante é o usuário (AC 16, 17)
Proof: `dotnet test Esclari.Api.Tests --filter "FullyQualifiedName~QuemRespondeTests"`

**C13** - `listar_chamados` (MCP, escopo fila) não traz o próprio chamado (AC 18)
Proof: `dotnet test Esclari.Api.Tests --filter "FullyQualifiedName~QuemRespondeTests"`

**C14** - `AvisarAtrasos` não envia o aviso ao solicitante do chamado (AC 19)
Proof: `dotnet test Esclari.Api.Tests --filter "FullyQualifiedName~QuemRespondeTests"`

**C15** - Solicitante que é atendente do setor: `POST /assumir`, `/resolver`, `NOTA` dão `403` e `acoes` não tem `assumir` (AC 20, 21)
Proof: `dotnet test Esclari.Api.Tests --filter "FullyQualifiedName~QuemRespondeTests"`

**C16** - e2e 360×780 e 844×390: aviso e "Assumir" visíveis sem rolagem horizontal; botão com ≥ 44 px (AC 22, 23)
Proof: e2e (o checks.md aprovado não nomeia o spec)

## Coverage

| Set (size) | Member -> proof | Unproven |
| --- | --- | --- |
| `POST /api/chamados/{numero}/mensagens` statuses (5) | `201` C5, C6 · `403` C1, C3 | `400`, `404`, `409` sem check |
| `POST /api/chamados/{numero}/resolver` statuses (5) | `200` C4 · `403` C2 | `400`, `404`, `409` sem check |
| `POST /api/chamados/{numero}/duplicado` statuses (5) | `200` C4 · `403` C2 | `400`, `404`, `409` sem check |
| `GET /api/admin/tipos` statuses (2) | `200` C9 | `403` sem check |
| door 1, forma literal (5) | código `chamados.intervir` C9 · rótulo "Intervir em chamados de outros" C9 | descrição "Responder, resolver e marcar duplicado...", `ExpoeDadosPessoais` falso, `DeAluno` falso sem check |
| door 2, `DoResponsavel` e os dois textos (5) | `responder` C1 · `resolver` C2 · `duplicado` C2 · "Assuma o chamado para responder." C1 · "Assuma o chamado para resolver." C2 | - |
| door 2, lado rejeitado: ações que seguem com o setor (4) | `nota` C6 | `encaminhar`, `subir`, `reclassificar` sem check |
| papéis recusados sem a função, AC 1-2 (2) | `ATENDENTE` C1, C2 | `LIDER` sem check |
| ações aceitas com `chamados.intervir`, AC 4 (3) | responder C4 · resolver C4 · duplicado C4 | - |
| ações omitidas de `acoes`, AC 8 (3) | `responder` C8 · `resolver` C8 · `duplicado` C8 | - |
| tipos e o código, AC 10 (3) | `GESTOR` tem C9 · `ATENDENTE` não C9 · "Líder de semestre" não C9 | - |
| formulário só de nota, AC 12 (4) | rótulo "Nota interna" C11 | sem seletor de nota, sem anexos, sem "Aguardando o aluno" sem check |
| aviso do não responsável, AC 13 (3) | texto "Assuma o chamado para responder." C11 · botão "Assumir" C11 | posição acima do formulário sem check |
| lugares que excluem o solicitante, AC 16-19 (4) | fila C12 · busca C12 · MCP `listar_chamados` C13 · `AvisarAtrasos` C14 | - |
| recusas ao solicitante, AC 20 (4) | `POST /assumir` C15 · `/resolver` C15 · `NOTA` C15 | `/encaminhar` sem check |
| Observable celular com AC (3) | 360×780 C16 · 844×390 C16 · toque ≥ 44 px C16 | - |

- Relations: none - nenhuma entidade nova; o código entra como mais uma linha de `tipo_usuario_funcao`
- Observable "teclado aberto": existing - o formulário de nota é o mesmo `Textarea` já testado com teclado aberto

## Swept

- validation: C3
- failure modes: C1, C2
- idempotency: n/a - a recusa não grava; repetir dá o mesmo 403
- authorization: C1, C2, C3, C4, C5, C6, C7, C8, C9, C10, C12, C13, C14, C15
- concurrency: C1 - B carregou o detalhe antes de A assumir e envia depois; a checagem é no servidor, na hora da ação
- data lifecycle: n/a - nenhum dado novo
- dependency failure: n/a - nenhuma dependência externa nova
- state transitions: C5, C7, C11
- observability: n/a - o `403` já sai no log de requisições; a atribuição já gera evento
