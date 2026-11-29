# Limpeza de arquivos inúteis verification

**Verdict**: FAIL
**Profile**: standard
**Diff range**: b3acdf6~1..49664aa (o pedido era `b3acdf6~1..b3acdf6`, mas a mudança do `.gitignore` está no commit seguinte, `49664aa`; ver C2)
**Round**: 1 - full
**Verifier**: independent sub-agent (author != verifier)
**HEAD das provas**: 1ef9ad5 (working tree de 25/11/2026)

`git status --porcelain` no começo e no fim desta verificação: `?? docs/pitch/` (igual; os rascunhos criados para as faults foram apagados).

## Binding sources

| Source | Opened | Contradiction | Uncovered |
| --- | --- | --- | --- |
| `.specs/features/limpeza-de-arquivos/plan.md` | yes - lido inteiro | none | - |
| `.specs/features/limpeza-de-arquivos/checks.md` | yes - lido inteiro | none | - |
| `AGENTS.md` | yes - regras de SDD e limites | none | - |

## Checks

| Check | Claim | Proof run | Evidence | Result |
| --- | --- | --- | --- | --- |
| C1 | `.tmp-apresentacao` e `web/playwright.verify.config.ts` fora do Git | `test -z "$(git ls-files .tmp-apresentacao web/playwright.verify.config.ts)"` exit 0 | lista vazia em 1ef9ad5; mesma prova sobre a árvore de `b3acdf6~1` (`git ls-tree -r`) sai 1, então ela distingue | PASS |
| C2 | o commit só apaga os 8 arquivos e altera o `.gitignore` | `git diff --name-status <base>..HEAD -- . ':!.specs' \| awk ... \| uniq -c` | com o range pedido `b3acdf6~1..b3acdf6`: `8 D` e nenhum `M` (o `.gitignore` não está em `b3acdf6`); com `b3acdf6~1..49664aa`: `8 D` e `1 M` (`.gitignore`), mais `A` de `plan.md` e `checks.md`. As mensagens estão trocadas: `b3acdf6` ("docs: plan and checks") leva as 8 deleções e `49664aa` ("chore(repo): remove stray screenshots...") só o `.gitignore` | PASS |
| C3 | `dotnet build Esclari.slnx` e `npm --prefix web run build` saem 0 | não rodado por este Verifier (o orquestrador roda builds e suítes à parte) | sem evidência própria | NOT RUN |
| C4 | `dotnet test Esclari.Api.Tests` e `npm --prefix web test` com 0 falhas | não rodado por este Verifier (orquestrador) | sem evidência própria | NOT RUN |
| C5 | arquivo em `.tmp-teste/a.txt` e `.artifacts-teste/a.txt` some do `git status --porcelain` | bloco do checks.md, exit 0 | `git check-ignore -v`: `.gitignore:24:.tmp-*/ .tmp-teste/a.txt` e `.gitignore:25:.artifacts-*/ .artifacts-teste/a.txt` | PASS |
| C6 | nenhum caminho da lista "apagar" existe | bloco `test -z "$(ls -d ...; find ...; ls .tmp-capturas \| grep -vxE 'deploy\|readme')"` exit 0 | saída vazia; `ls -A .tmp-capturas` = `deploy readme` | PASS |
| C7 | `.env` (sha256 `1a81915be7145792...`), `.idea/`, `.metrics/`, `web/node_modules/`, `.tmp-capturas/deploy/docker-compose.yml` e `.tmp-capturas/readme/` existem | bloco `test -d ... && sha256sum .env \| grep -q ^1a81915be7145792` exit 0 | `.tmp-capturas/readme/` = `capturar.mjs semear.mjs` | PASS |
| C8 | rodar a limpeza local de novo sai 0 | `Remove-Item <caminho> -Recurse -Force -ErrorAction SilentlyContinue -WhatIf` para cada caminho da lista fechada + `Get-ChildItem .tmp-capturas -Exclude deploy,readme \| Remove-Item ... -WhatIf` | `exit=0` e nenhuma linha "What if" (nada a apagar); C6 segue verde. Rodado com `-WhatIf` porque este Verifier não apaga nada | PASS |
| C9 | `git status --porcelain` vazio fora de `.specs/features/limpeza-de-arquivos/` | `test -z "$(git status --porcelain \| grep -v limpeza-de-arquivos)"` exit 1 | saída `?? docs/pitch/` (`esclari-pitch.pdf`, `pitch.html`, criados em 25/11 17:41, depois da limpeza de 24/11 13:03; não são sobra da feature). `.tmp-capturas/` já não aparece | FAIL |
| D1 | a limpeza local usou `Remove-Item` na lista fechada, nunca `git clean -fdX` | C7 exit 0 | `.env` com o mesmo hash, `.idea/`, `.metrics/` e `web/node_modules/` presentes | PASS |

## Coverage

| Set (size) | Recomputed from | Member -> proof | Unproven |
| --- | --- | --- | --- |
| critérios de aceite (8) | `plan.md` ## Criteria | 1 C1 · 2 C3 · 3 C4 · 4 C5 · 5 C6 · 6 C7 · 7 C8 · 8 C9 | AC 2 (C3) e AC 3 (C4) não rodados aqui; AC 8 (C9) com prova vermelha |
| versionados a remover (2 itens, 8 arquivos) | inventário do `plan.md` | `.tmp-apresentacao/` (7 PNG) C1, C2 · `playwright.verify.config.ts` C1, C2 | - |
| one-way doors (1) | `plan.md` ## Landing | D1 via C7 | o validador de checks acusa a linha sem check próprio (achado conhecido, checks aprovados não são editados) |
| rotas (0) | `plan.md` ## Surface = None | n/a | - |

## Test policy rows

| Row | Files it classifies | Required proof | Expectation met |
| --- | --- | --- | --- |
| sem comportamento novo (remoção de arquivos e `.gitignore`) | `.gitignore`, 8 arquivos removidos | comandos de exit code do checks.md, sem teste novo | yes |

## Faults injected

| Mutation | Location | Killed |
| --- | --- | --- |
| `web/playwright.verify.config.ts` recriado na árvore | raiz `web/` | yes - aparece `?? web/playwright.verify.config.ts` e a variante da prova com `git ls-files --others --exclude-standard` sai 1 |
| regras `.tmp-*/` e `.artifacts-*/` tiradas do `.gitignore` (cópia em `$TEMP`, via `--exclude-from`) com `.tmp-teste/a.txt` criado | `.gitignore:24-25` | yes - `.tmp-teste/a.txt` passa a ser listado e a prova sai 1; com as regras, sai 0 |
| `demo-live-zz.png` recriado na raiz | raiz | yes - a prova do C6 sai 1 |
| arquivos versionados de volta (árvore de `b3acdf6~1`) | `.tmp-apresentacao/`, `web/` | yes - a prova do C1 sobre essa árvore sai 1 |

## Gate

Builds e suítes (C3, C4) ficam com o orquestrador e não foram rodados aqui.

## Achados do validador de checks (registrados, checks aprovados não editados)

- `checks.md` não tem a seção `## Swept`.
- Coverage "one-way doors (1)" sem check próprio: D1 só aponta para o C7.

## Ranked gaps

1. C9 sai 1 por causa de `?? docs/pitch/`, trabalho novo de 25/11 fora da feature. Some se `docs/pitch/` for commitado ou ignorado; a parte da feature (`.tmp-capturas/`) está limpa - C9 - `git status --porcelain`.
2. C3 e C4 não rodados por este Verifier; ficam pendentes do orquestrador - C3, C4 - no evidence.
3. O range pedido `b3acdf6~1..b3acdf6` não contém o `.gitignore`; o range certo é `b3acdf6~1..49664aa`, e as mensagens dos dois commits estão trocadas - C2 - `git show --stat b3acdf6 49664aa`.
4. `checks.md` sem `## Swept` e linha de one-way door sem check próprio (achados do `validate_checks.py`).

## Lições

- Commit que muda o `.gitignore` e commit que remove os arquivos devem ser um só, com a mensagem certa: aqui a mensagem `docs(...)` levou as deleções e o `chore(repo)` só o `.gitignore`, o que fez o range do Verify sair errado.
- Prova de "porcelain vazio" depende do working tree do momento: arquivo novo de outra frente (`docs/pitch/`) a deixa vermelha.
