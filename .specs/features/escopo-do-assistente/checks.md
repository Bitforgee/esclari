# Checks: escopo-do-assistente

Base `d2aa01e`. Plano aprovado pelo dono em 25/11 ("execute as features na ordem").

| # | Critério | Afirmação observável | Prova |
|---|---|---|---|
| C1 | AC 1, 2 | O prompt enviado ao modelo contém a regra 10 literal do AC 1 e `"fora_do_escopo"` no formato JSON | `dotnet test Esclari.Api.Tests --filter "FullyQualifiedName~ForaDoEscopoTests"` exit 0 |
| C2 | AC 3 | `LlmFalso` devolve `{tipo:"fora_do_escopo",texto:"SELECT 1"}`; `POST /api/conversas` responde `201` com `resposta.tipo`=`fora_do_escopo` e `texto` igual ao texto fixo; `tipo_final` gravado igual | idem |
| C3 | AC 5 | `resposta` com trecho literal válido e `texto` "Use: SELECT nome FROM alunos;" mostra o texto fixo e grava `fora_do_escopo` | idem |
| C4 | AC 6 | `pergunta` válida com texto "Qual tabela? ```sql```" vira `fora_do_escopo` | idem |
| C5 | AC 7, 8 | `Conferencia.TemCodigo` é verdadeiro para crases triplas, `<script`, `SELECT a FROM b`, `insert into`, `UPDATE t SET`, `DELETE FROM`, `CREATE TABLE`, `ALTER TABLE`, `DROP TABLE`, `JOIN t ON` e linha começando com `def `, `function `, `class `, `import `, `#include`, `public class`, `public static`, `const `, `let `, `var `; falso para as 3 frases do AC 8 | idem |
| C6 | AC 9 | O log de aviso traz motivo `codigo` (guarda) e `pedido_fora_do_escopo` (tipo do modelo) | idem |
| C7 | AC 10 | Conversa com uma `fora_do_escopo` e outra `sem_base`: `GET /api/indicadores` conta só a segunda na taxa sem base | idem |
| C8 | AC 4 | `Assistente.tsx` com `tipo` `fora_do_escopo` mostra o texto, sem aviso de IA, sem "Sim/Não" e mantém o campo de mensagem | `npm --prefix web test -- assistente/foraDoEscopo` exit 0 |
| C9 | Landing 1 | `Tipos.ForaDoEscopo` é `"fora_do_escopo"` | coberto por C2 |
