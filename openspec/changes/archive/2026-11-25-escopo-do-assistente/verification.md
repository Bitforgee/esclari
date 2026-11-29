# escopo-do-assistente verification

**Verdict**: FAIL
**Profile**: ui
**Diff range**: d2aa01e..d2660df (proofs run at HEAD 1ef9ad5)
**Round**: 1 - full
**Verifier**: independent sub-agent (author != verifier)

Profile note: `plan.md` declares `standard`, but its `## Observable` has the screen `Assistente` and the four phone lines (all `n/a` with a reason), so this round uses `ui`. No new element exists on screen, so the screen step was limited to reading `Assistente.tsx` (no browser run).

## Binding sources

| Source | Opened | Contradiction | Uncovered |
| --- | --- | --- | --- |
| `plan.md` (criteria AC 1-10, Surface, Landing door 1) | yes - `.specs/features/escopo-do-assistente/plan.md` | none | AC 4 has no test (C8 proof missing); AC 10 second half (`SemBase30Dias` in the platform console) has no check |
| AD-012 (fixed text on failure, transfer button) | yes - `.specs/STATE.md:18` | none - `fora_do_escopo` shows a fixed text and keeps the button, as `sem_base` does | - |
| AD-015 (provider and cost) | yes - `.specs/STATE.md` | none - no extra provider call; the guard is a regex (`Conferencia.cs:41`) | - |
| Owner report 25/11 ("consultas sql") | quoted in plan only | none | - |

## Checks

| Check | Claim | Proof run | Evidence | Result |
| --- | --- | --- | --- | --- |
| C1 | prompt has rule 10 verbatim and `"fora_do_escopo"` in the JSON format | `dotnet test Esclari.Api.Tests --no-build --filter "FullyQualifiedName~ForaDoEscopoTests\|FullyQualifiedName~CodigoNoTextoTests\|FullyQualifiedName~IndicadoresTests\|FullyQualifiedName~LlmRequisicaoTests"` exit 0 (50 passed) | `Esclari.Api.Tests/ForaDoEscopoTests.cs:35` - `Assert.Contains("10. Você só trata ...", texto)`; `:36` - `Assert.Contains("\"sem_base\"\|\"transferir\"\|\"fora_do_escopo\"", texto)` | PASS |
| C2 | model `fora_do_escopo` -> `201`, `tipo`=`fora_do_escopo`, fixed text, `tipo_final` stored | same run | `ForaDoEscopoTests.cs:47` - `Assert.Equal(HttpStatusCode.Created, status)`; `:48` - `Assert.Equal(("fora_do_escopo", Fixo), ...)`; `:50` - `Assert.Equal("fora_do_escopo", m.TipoFinal)` | PASS |
| C3 | `resposta` with valid excerpt and SQL text -> fixed text | same run | `ForaDoEscopoTests.cs:62` - `Assert.Equal(("fora_do_escopo", Fixo), ...)` (text "Use: SELECT nome FROM alunos; ..." at `:58`). `tipo_final` not asserted here; covered by the same `Classificar` path asserted in C2 | PASS |
| C4 | `pergunta` with "```sql```" -> `fora_do_escopo` | same run | `ForaDoEscopoTests.cs:74` - `Assert.Equal(("fora_do_escopo", Fixo), ...)` | PASS |
| C5 | `TemCodigo` true for the 20 patterns, false for the 3 AC 8 sentences | same run (the check's own filter `~ForaDoEscopoTests` does NOT select `CodigoNoTextoTests`; the wider filter above does) | `ForaDoEscopoTests.cs:102` - `Assert.True(Conferencia.TemCodigo(texto))` over 20 `InlineData` (`:82-101`); `:108` - `Assert.False(...)` over the 3 sentences (`:105-107`) | PASS |
| C6 | warning log with motivo `codigo` and `pedido_fora_do_escopo` | same run | `ForaDoEscopoTests.cs:51` - `Assert.True(Logou(id, "pedido_fora_do_escopo"))`; `:63`, `:75` - `Logou(id, "codigo")`; `Logou` (`:17`) filters `LogLevel.Warning` + `ConversaId` + `Motivo`. `InstituicaoId` is in the template (`Assistente.cs:56`) but not asserted | PASS |
| C7 | indicators count only `sem_base` | same run (the check's own filter `~ForaDoEscopoTests` does NOT select `IndicadoresTests`) | `Esclari.Api.Tests/IndicadoresTests.cs:164` - `Assert.Equal(0.5, Num(j, "taxaPerguntasSemArtigo"))` | PASS |
| C8 | `Assistente.tsx` with `fora_do_escopo`: text, no AI notice, no "Sim/Não", message field kept | `npm --prefix web test -- assistente/foraDoEscopo` exit 1 - "No test files found, exiting with code 1" | no test file exists; `rg -n "fora_do_escopo" web/src` hits only `web/src/assistente/Assistente.tsx:27` (the type). Code reading agrees with AC 4 (notice only for `resposta` at `Assistente.tsx:124`, rating only for `resposta` at `:155`, highlight only for `sem_base` at `:43`), but nothing proves it | FAIL |
| C9 | `Tipos.ForaDoEscopo` is `"fora_do_escopo"` | covered by C2 | `Esclari.Api/Dados/Conversas/Tipos.cs:9`; literal asserted at `ForaDoEscopoTests.cs:50` | PASS |

## Coverage

| Set (size) | Recomputed from | Member -> proof | Unproven |
| --- | --- | --- | --- |
| `POST /api/conversas` statuses (4) | plan Surface | 201 -> C2 | 400, 409, 429 (no check; route unchanged by the diff) |
| `POST /api/conversas/{id}/mensagens` statuses (5) | plan Surface | none | 200 (no test sends a follow-up that ends in `fora_do_escopo`), 400, 404, 409, 429 |
| Landing doors (1) | plan Landing | door 1 -> C2, C9 | - |
| AC 10 consumers of `sem_base` (2) | plan Impact | `LeitorIndicadores.cs:56` -> C7 | `ConsultaDasInstituicoes.cs:66` (`SemBase30Dias`): audited by `rg`, compares `m.tipo_final = 'sem_base'`, so it excludes the new value, but no check or test |
| Guard patterns AC 7 (20) + negatives AC 8 (3) | plan AC 7, 8 | C5, table-driven over all 23 | - |
| UI outcomes AC 4 (3: no AI notice, no rating, button kept without highlight) | plan AC 4 | none | all 3 (C8 test missing) |

## Test policy rows

| Row | Files it classifies | Required proof | Expectation met |
| --- | --- | --- | --- |
| Decides, reached across a boundary | `ConferirResposta.cs`, `Conferencia.cs`, `MontarPrompt.cs`, `Textos.cs`, `Tipos.cs`, `ChamarProvedor.cs` | HTTP C1-C4, C6 · own layer C5 | yes |
| Renders a decision | `web/src/assistente/Assistente.tsx` | component test C8 | no - test file absent |
| Counts a decision | `LeitorIndicadores.cs` (unchanged), `ConsultaDasInstituicoes.cs` (unchanged) | HTTP C7 | partly - console count untested |

## Faults injected

| Mutation | Location | Killed |
| --- | --- | --- |
| guard condition `r.Item1 is Tipos.Resposta or Tipos.Pergunta` -> `r.Item1 is Tipos.Resposta` (code inside a `pergunta` reaches the student) | `Esclari.Api/Assistente/Respostas/ConferirResposta.cs:13` | yes - `ForaDoEscopoTests.Pergunta_com_codigo_vira_fora_do_escopo` failed (1 failed, 26 passed) |

Injected in a throwaway worktree, removed afterwards; `git status --porcelain` of the real tree unchanged (`?? docs/pitch/`). No UI fault injected: with no test touching `fora_do_escopo` in `web/`, any mutation there survives by construction.

## Findings

1. C8 proof file `web/src/assistente/foraDoEscopo.test.tsx` was never written; AC 4 is unproven (FAIL).
2. The proof filter in `checks.md` (`~ForaDoEscopoTests`) does not select `CodigoNoTextoTests` (C5) nor `IndicadoresTests` (C7); with it, those two checks exit 0 without running. Verified here with a wider filter.
3. `POST /api/conversas/{id}/mensagens` returning `fora_do_escopo` (200) has no test; route statuses other than 201 have no check.
4. AC 10 second half (`SemBase30Dias`) has no check; `rg` audit shows the code is correct.
5. `checks.md` does not follow the skill format: no `Profile:`, no `## Coverage`, no `## Swept`, checks in a table. Approved checks left unedited; coverage recomputed above.
6. Lesson for whoever has the skill: a check whose proof is a test file path must be run once before Build closes; `No test files found` exits 1.

## Gate

`dotnet test Esclari.Api.Tests --no-build --filter "FullyQualifiedName~ForaDoEscopoTests|FullyQualifiedName~CodigoNoTextoTests|FullyQualifiedName~IndicadoresTests|FullyQualifiedName~LlmRequisicaoTests"` - 50 passed, 0 failed
`npm --prefix web test -- assistente/foraDoEscopo` - exit 1, no test files found
