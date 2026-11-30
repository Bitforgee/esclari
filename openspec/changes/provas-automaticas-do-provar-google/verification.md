# Verification

## 5.3 Prova real do dono

Commit testado: `3e5c254` (2026-11-29). Comando: `dotnet run --project Esclari.Api -- ia provar-google`, com `GEMINI_CHAVE` definida só no processo (chave não registrada aqui).

```
ok chat gemini-3.1-flash-lite: tipo sem_base
ok chat-imagem gemini-3.1-flash-lite: tipo fora_do_escopo
ok embeddings gemini-embedding-001: 1536 posições, norma 1.000
ok chave-invalida: recusada com 400
exit 0
```

## Verify independente (9d531f1..e715d70)

Agente novo (`spec-reviewer`), sem contexto de quem construiu. Mutações injetadas numa cópia da árvore, repositório real intocado.

Build: 0 erros, 20 avisos no base e 20 no HEAD (sem aviso novo, sem CA1502). `dotnet test Esclari.Api.Tests --no-build -v q --nologo`: `Aprovado! – Com falha: 0, Aprovado: 1580, Total: 1580`. `openspec validate provas-automaticas-do-provar-google`: valid, exit 0. Diff de produto: só `Esclari.Api/Program.cs`. `web`: vazio.

| Tarefa | Resultado | Evidência |
|---|---|---|
| 1.1 | PASS | `"\n\n"`→`""` e `"\n"`: `CorpoDoProvedorTests` falha 1 cada; sem Regras: falha 2 |
| 2.1 | PASS | `<=`→`<`: `ComandoProvarGoogleTests` falha 1 |
| 2.2 | PASS | sem `chave.Trim()`: falha 1 |
| 2.3 | PASS | `>`: falha 1; `>= Dimensoes - 1`: falha 1; sem faixa da norma: falha 1 |
| 3.1 | PASS | texto do catch de `ChamarProvedor.Chamar` trocado: falha 1 |
| 3.2 | PASS | `Motivo` sem ramo: falha 2; filtro de `Embeddings` sem `TaskCanceledException`: falha 1; filtro de `ChaveRecusada`: falha 1 |
| 4.1 | PASS | build sem aviso novo; `ProgramDespachoTests` passa; `GetEnvironmentVariable` só em `Program.cs:20` |
| 4.2 | PASS | `GEMINI_KEY`: `ProgramDespachoTests` falha 1 |
| 4.3 | PASS | sem `"ia"`: falha 2 |
| 5.1 | PASS | AD-093 count 1; AD-092 `superseded by AD-093`; diff só 2 linhas |
| 5.2 | PASS | ver acima |
| 5.3 | PASS (só registro) | commit `3e5c254`, 4 linhas ok, exit 0, sem chave real; risco aceito no AD-093 |

Mutantes equivalentes da 2.3 (sobrevivem, 25/25, não reprovam): `vetor.Length > 0` no comando; faixa da norma apertada para `> 0.9999f and < 1.0001f`.

Achados: WARNING, a linha do AD-093 em `decisoes.md` tem aspas escapadas (`\"user decision\"`) e o `## Landing` não. SUGGESTION, o commit citado na 5.3 (`3e5c254`) é só de docs; o código testado entrou em `6becce5`.

Nota sobre o commit da 5.3: `3e5c254` é só de docs (adiciona a change). O código testado entrou em `6becce5` e nenhum commit de código veio depois; a prova real vale para esse código.
