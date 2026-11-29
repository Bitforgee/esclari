# Checks: escopo-do-assistente

Profile: ui
Plan: `.specs/features/escopo-do-assistente/plan.md`

## Intent

Base `d2aa01e`. Plano aprovado pelo dono em 25/11 ("execute as features na ordem").

## Checks

**C1** - O prompt enviado ao modelo contém a regra 10 literal do AC 1 e `"fora_do_escopo"` no formato JSON (AC 1, 2)
Proof: `dotnet test Esclari.Api.Tests --filter "FullyQualifiedName~ForaDoEscopoTests"` exit 0

**C2** - `LlmFalso` devolve `{tipo:"fora_do_escopo",texto:"SELECT 1"}`; `POST /api/conversas` responde `201` com `resposta.tipo`=`fora_do_escopo` e `texto` igual ao texto fixo; `tipo_final` gravado igual (AC 3)
Proof: `dotnet test Esclari.Api.Tests --filter "FullyQualifiedName~ForaDoEscopoTests"` exit 0

**C3** - `resposta` com trecho literal válido e `texto` "Use: SELECT nome FROM alunos;" mostra o texto fixo e grava `fora_do_escopo` (AC 5)
Proof: `dotnet test Esclari.Api.Tests --filter "FullyQualifiedName~ForaDoEscopoTests"` exit 0

**C4** - `pergunta` válida com texto "Qual tabela? ```sql```" vira `fora_do_escopo` (AC 6)
Proof: `dotnet test Esclari.Api.Tests --filter "FullyQualifiedName~ForaDoEscopoTests"` exit 0

**C5** - `Conferencia.TemCodigo` é verdadeiro para crases triplas, `<script`, `SELECT a FROM b`, `insert into`, `UPDATE t SET`, `DELETE FROM`, `CREATE TABLE`, `ALTER TABLE`, `DROP TABLE`, `JOIN t ON` e linha começando com `def `, `function `, `class `, `import `, `#include`, `public class`, `public static`, `const `, `let `, `var `; falso para as 3 frases do AC 8 (AC 7, 8)
Proof: `dotnet test Esclari.Api.Tests --filter "FullyQualifiedName~ForaDoEscopoTests"` exit 0

**C6** - O log de aviso traz motivo `codigo` (guarda) e `pedido_fora_do_escopo` (tipo do modelo) (AC 9)
Proof: `dotnet test Esclari.Api.Tests --filter "FullyQualifiedName~ForaDoEscopoTests"` exit 0

**C7** - Conversa com uma `fora_do_escopo` e outra `sem_base`: `GET /api/indicadores` conta só a segunda na taxa sem base (AC 10)
Proof: `dotnet test Esclari.Api.Tests --filter "FullyQualifiedName~ForaDoEscopoTests"` exit 0

**C8** - `Assistente.tsx` com `tipo` `fora_do_escopo` mostra o texto, sem aviso de IA, sem "Sim/Não" e mantém o campo de mensagem (AC 4)
Proof: `npm --prefix web test -- assistente/foraDoEscopo` exit 0

**C9** - `Tipos.ForaDoEscopo` é `"fora_do_escopo"` (Landing 1)
Proof: coberto por C2

## Coverage

| Set (size) | Member -> proof | Unproven |
| --- | --- | --- |
| `POST /api/conversas` statuses (4) | 201 C2 | 400, 409, 429 |
| `POST /api/conversas/{id}/mensagens` statuses (5) | nenhum check | 200, 400, 404, 409, 429 |
| Landing doors (1) | door 1 C2, C9 | - |
| padrões de código AC 7 (20) | C5, table-driven sobre os 20 | - |
| frases sem código AC 8 (3) | C5, table-driven sobre as 3 | - |
| tipos que passam pela guarda AC 5, 6 (2) | `resposta` C3 · `pergunta` C4 | - |
| motivos do log AC 9 (2) | `codigo` C6 · `pedido_fora_do_escopo` C6 | - |
| campos do log AC 9 (3) | motivo C6 · conversa C6 (o `Logou` do teste filtra `ConversaId`) | instituição |
| contagens de `sem_base` AC 10 (2) | taxa "sem base" de `GET /api/indicadores` C7 | `SemBase30Dias` do console da plataforma |
| desfechos de tela AC 4 (5) | texto mostrado C8 · sem aviso de IA C8 · sem "Sim/Não" C8 · campo de mensagem mantido C8 | botão de falar com atendente mantido sem destaque |

- Relations: none - o plano não declara entidade nova; `tipo_final` só ganha um valor.
- C8: o arquivo de teste da prova não existe (`No test files found`, exit 1 no `verification.md`), então os quatro membros ligados a C8 seguem sem prova que rode.
- C5 e C7: o filtro `~ForaDoEscopoTests` da prova não seleciona `CodigoNoTextoTests` nem `IndicadoresTests` (`verification.md`, achado 2).

## Swept

- validation: Unresolved - o `plan.md` não tem a tabela "As nove dimensões"
- failure modes: Unresolved - o `plan.md` não tem a tabela "As nove dimensões"
- idempotency: Unresolved - o `plan.md` não tem a tabela "As nove dimensões"
- authorization: Unresolved - o `plan.md` não tem a tabela "As nove dimensões"
- concurrency: Unresolved - o `plan.md` não tem a tabela "As nove dimensões"
- data lifecycle: Unresolved - o `plan.md` não tem a tabela "As nove dimensões"
- dependency failure: Unresolved - o `plan.md` não tem a tabela "As nove dimensões"
- state transitions: Unresolved - o `plan.md` não tem a tabela "As nove dimensões"
- observability: Unresolved - o `plan.md` não tem a tabela "As nove dimensões"
