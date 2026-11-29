# Verificação: segundo-fator-e-sessao

**Verdict**: FAIL
**Profile**: ui
**Diff range**: aa00898..e32c02a (provas rodadas no HEAD 1ef9ad5)
**Round**: 1 - full
**Verifier**: subagente independente (autor != verificador)

O perfil é `ui` porque o plano diz `Profile ui` e tem as linhas de celular no `## Observable`.

A feature falha por quatro motivos. O C27 (celular) não tem nenhum teste e2e. O `409` do `DELETE /api/auth/2fa` não tem prova. A parte de mensagem do AC 6 ("Sua sessão terminou. Entre de novo.") não existe no web da instituição. E os atributos `Secure` e `MaxAge` do cookie `esclari.etapa` (door 4) nunca são verificados por uma asserção. As três falhas de segurança injetadas foram todas mortas.

## Binding sources

| Source | Opened | Contradiction | Uncovered |
| --- | --- | --- | --- |
| `plan.md` (Surface, Landing, Criteria 1-42, Observable) | yes - lido inteiro | O AC 6 exige que o Login mostre o aviso "Sua sessão terminou. Entre de novo." depois de um `401`. Em `web/src/Autenticado.tsx:372`, `desvio` só redireciona para `/${slug}`. A frase só existe em `web/src/plataforma/Plataforma.tsx:19` | A mensagem do AC 6. O `409` do `DELETE /api/auth/2fa` (Surface). Os atributos `Secure` e `MaxAge` 5 min do cookie `esclari.etapa` (door 4). Os AC 39-42 (celular, C27) |
| `checks.md` (29 checks, aprovado) | yes | Desvio de formato da skill: faltam `Profile:`, `## Coverage` e `## Swept`, e os checks estão numa tabela em vez de linhas de check. Não editei, conforme a regra | O C20 inclui o limite `auth` em `definir-senha`, um acréscimo do dono registrado só no cabeçalho do `checks.md`. O plano não foi emendado: o AC 26 lista só `codigo` e `2fa`, e o Surface de `definir-senha` dá apenas `204, 400`, sem `429` |
| `AGENTS.md` (regras do projeto) | yes | none | - |
| `STATE.md` AD-081 | yes | none | O AD-081 não menciona o acréscimo do limite em `definir-senha` |

## Checks

| Check | Claim | Proof run | Evidence | Result |
| --- | --- | --- | --- | --- |
| C1 | cookie sem `inicio`/`versao` dá 401 e apaga; completo dá 200 | lote .NET (abaixo) exit 0 | `Esclari.Api.Tests/SegundoFatorTests.cs:108` (200), `:112` e `:113` (401 + `esclari.auth=;`) | PASS |
| C2 | 61 min sem uso dá 401 | lote .NET exit 0 | `SegundoFatorTests.cs:76` | PASS |
| C3 | uma requisição a cada 50 min dá 200 até 7h30; a de 8h20 dá 401 e apaga o cookie | lote .NET exit 0 | `SegundoFatorTests.cs:87`, `:93`, `:94` | PASS |
| C4 | `versao` diferente dá 401 | lote .NET exit 0 | `SegundoFatorTests.cs:125` | PASS |
| C5 | o web leva ao Login quando recebe 401 | `npm --prefix web test -- src/chamados/sessao.test.tsx` exit 0 (12 testes) | `web/src/chamados/sessao.test.tsx:97` (`findByLabelText('CPF')`), código em `web/src/Autenticado.tsx:372`. O redirecionamento está provado; a mensagem do AC 6 falta (ver Binding sources) | PASS |
| C6 | segredo de 32 caracteres em Base32, uri com CPF mascarado, nada gravado | lote .NET exit 0 | `SegundoFatorTests.cs:138`, `:139`, `:141` | PASS |
| C7 | ativar de novo dá 409 com o texto, nas duas rotas | lote .NET exit 0 | `SegundoFatorTests.cs:168`, `:169` | PASS |
| C8 | segredo protegido, passo gravado, 10 códigos `xxxx-xxxx` distintos, guardados só como hash | lote .NET exit 0 | `SegundoFatorTests.cs:149`, `:150`, `:153`, `:156` | PASS |
| C9 | senha ou código errados dão 400 no campo e nada é gravado | lote .NET exit 0 | `SegundoFatorTests.cs:182-187` | PASS |
| C10 | desativar com código de recuperação dá 204, apaga tudo, `versao+1` e a sessão continua | lote .NET exit 0 | `SegundoFatorTests.cs:198`, `:200`, `:201`, `:203` | PASS |
| C11 | desativar com senha ou código errados dá 400 e mantém o 2FA | lote .NET exit 0 | `SegundoFatorTests.cs:215-218` | PASS |
| C12 | `doisFatores` em `/me` e no login | lote .NET exit 0 (inclui `RetratoTests`) | `SegundoFatorTests.cs:157` (me), `:241` (login), `Esclari.Api.Tests/Retratos/sucessos.txt:1`, `:3` (`RetratoTests.cs:287`) | PASS |
| C13 | Conta Ativada/Desativada; QR, chave, "Abrir no aplicativo" só com toque; 10 códigos, Copiar, Baixar .txt, Já guardei | `npm --prefix web test -- doisFatores usuarios` exit 0 | `web/src/acesso/doisFatores.test.tsx:87`, `:103`, `:104`, `:109-112`, `:117`, `:131` | PASS |
| C14 | login com 2FA responde exatamente `{"etapa":"CODIGO"}`; cookie de etapa HttpOnly, Strict, Path=/api/auth; sem sessão | lote .NET exit 0 | `SegundoFatorTests.cs:229`, `:231-235` | PASS |
| C15 | o código abre a sessão, apaga a etapa e devolve o corpo do login | lote .NET exit 0 | `SegundoFatorTests.cs:239`, `:241-243` | PASS |
| C16 | o mesmo passo duas vezes dá 401 "Código inválido." | lote .NET exit 0 | `SegundoFatorTests.cs:268`, `:269` | PASS |
| C17 | o código de recuperação vale uma vez e fica com `usado_em` | lote .NET exit 0 | `SegundoFatorTests.cs:282`, `:283`, `:285` | PASS |
| C18 | sem etapa, etapa vencida ou usuário desativado: 401 "Sua entrada expirou." | lote .NET exit 0 | `SegundoFatorTests.cs:305`, `:306` | PASS |
| C19 | código fora do formato dá 400 em `errors.codigo` (4 casos) | lote .NET exit 0 | `SegundoFatorTests.cs:322`, `:323` | PASS |
| C20 | limite `auth` em `codigo`, POST e DELETE de `2fa` e em `definir-senha` | lote .NET exit 0 | `Esclari.Api.Tests/RetratoTests.cs:45`, `Retratos/rotas.txt:4`, `:8`, `:10`, `:11`. A prova é a política presa na rota, não um 429 observado. O 429 do limitador `auth` já tem prova em `PlataformaLimiteTests.cs:15` | PASS |
| C21 | Login troca o formulário pelo código, envia sozinho uma vez, link de recuperação, aviso de 401, etapa vencida volta ao formulário | `npm --prefix web test -- doisFatores usuarios` exit 0 | `doisFatores.test.tsx:38-40`, `:44`, `:55`, `:64`, `:74`, `:75` | PASS |
| C22 | trocar a senha com 2FA exige o código; trocar derruba as outras sessões e mantém a atual | lote .NET exit 0 | `SegundoFatorTests.cs:335-338`, `:351-353` | PASS |
| C23 | criar a senha com 2FA exige o código e derruba as sessões | lote .NET exit 0 | `SegundoFatorTests.cs:366-368` | PASS |
| C24 | campo "Código do aplicativo" na troca (só com 2FA) e na criação (depois do 400), mantendo a senha | web exit 0 | `doisFatores.test.tsx:173`, `:182`, `:195-197` | PASS |
| C25 | gestor redefine: 204, apaga, `versao+1`, entra só com senha; 409, 403 e 404 | lote .NET exit 0 | `SegundoFatorTests.cs:380-387`, `:403`, `:404` | PASS |
| C26 | Usuários mostra a ação só para quem tem 2FA, com confirmação | web exit 0 + lote .NET exit 0 | `web/src/administracao/cadastros/usuarios.test.tsx:95`, `:100`, `SegundoFatorTests.cs:417`, `:418` | PASS |
| C27 | celular 360×780, 360×420, 844×390, alvos de 44 px | não rodado (e2e fica para o orquestrador) | Nenhum teste e2e existe: `rg` em `web/e2e/` não acha 2FA, etapa do código, ativação nem os 10 códigos | FAIL |
| C28 | colunas e tabela criadas pela migration `VerificacaoEmDuasEtapas` | lote .NET exit 0 (159 testes; cada classe cria o banco aplicando as migrations). A suíte inteira não foi rodada, por restrição do orquestrador | `Esclari.Api/Dados/Migracoes/20261125195730_VerificacaoEmDuasEtapas.cs:16`, `:28`, `:35`, `:59` (Cascade); exercitada por `SegundoFatorTests.cs:153`, `:200`, `:285` | PASS |
| C29 | `Totp` em `Esclari.Api/Totp.cs` e o console continua passando | lote .NET exit 0 (`TotpTests`, `PlataformaAcessoTests`) | `Esclari.Api/Totp.cs` (`namespace Esclari.Api;`), `Esclari.Api.Tests/ArquiteturaTests.cs:300` (`"Totp"` entre os tipos da raiz). `Esclari.Api/Plataforma/Totp.cs` não existe mais | PASS |

## Coverage

| Set (size) | Recomputed from | Member -> proof | Unproven |
| --- | --- | --- | --- |
| `POST /api/auth/login` (4) | Surface | 200 nas duas formas: C14 e `sucessos.txt:1`. 401: `SegundoFatorTests.cs:253`. 400 e 429: testes que já existiam (`LoginTests`) | - |
| `POST /api/auth/codigo` (4) | Surface | 200 C15 · 400 C19 · 401 C16, C17, C18 · 429 C20 (política) | - |
| `POST /api/auth/2fa/segredo` (3) | Surface | 200 C6 · 401 `SessaoTests.Sem_cookie_401_em_toda_rota_privada` (111 rotas) · 409 C7 | - |
| `POST /api/auth/2fa` (5) | Surface | 200 C8 · 400 C9 · 401 SessaoTests · 409 C7 · 429 C20 | - |
| `DELETE /api/auth/2fa` (5) | Surface | 204 C10 · 400 C11 · 401 SessaoTests (o pedido DELETE agora leva corpo) · 429 C20 | 409: o código existe em `DesativarDoisFatores.cs` ("não está ativa"), mas nenhum teste o prova |
| `POST /api/auth/senha` (4) | Surface | 204 e 400 C22 · 401 SessaoTests · 403 testes que já existiam (`LivresDaTroca`) | - |
| `POST /api/auth/definir-senha` (2 + 1 fora do plano) | Surface + cabeçalho do checks.md | 204 e 400 C23 · 429 (fora do plano) C20 | - |
| `GET /api/auth/me` (2) | Surface | 200 C12 · 401 C1-C4 | - |
| `POST /api/admin/usuarios/{id}/redefinir-2fa` (5) | Surface | 204 C25 · 401 SessaoTests · 403, 404 e 409 C25 | - |
| Landing doors (5 + migration) | Landing | door 1: C8, C28 · door 2: C8 (hash), C17 (`usado_em`), C28 (Cascade) · door 3: C14, C15, C16, C18, C19 · door 4: C1 (claims), C2, C3, C14 (HttpOnly/Strict/Path), C18 (etapa vence em 6 min) · door 5: C29 · migration: C28 | door 4: nenhuma asserção cobre `Secure` nem `MaxAge` 5 min no `Set-Cookie` de `esclari.etapa`. O código põe os dois em `SegundoFator.cs` `Opcoes()` |
| Observable de celular (4) | Observable + AC 39-42 | C27 | celular 360×780, 360×420 (teclado aberto), 844×390 e toque de 44 px: nenhum teste e2e |
| AC 6 (web, 401) | Criteria | redirecionamento: C5 | aviso "Sua sessão terminou. Entre de novo." no Login da instituição: não implementado |

## Test policy rows

| Row | Files it classifies | Required proof | Expectation met |
| --- | --- | --- | --- |
| Decide, alcançado por fronteira HTTP | `CookieDeSessao.cs`, `SegundoFator.cs`, `Login.cs`, `CodigoDeEntrada.cs`, `AtivarDoisFatores.cs`, `DesativarDoisFatores.cs`, `TrocarSenha.cs`, `DefinirSenha.cs`, `RedefinirDoisFatores.cs` | teste de integração na rota HTTP | sim (`SegundoFatorTests`), exceto o 409 do DELETE |
| Tela | `Acesso.tsx`, `DoisFatores.tsx`, `Conta.tsx`, `Usuarios.tsx`, `SegundoFator.tsx` | Vitest + Testing Library; e2e em layout de celular | não: os testes de componente existem, mas falta o e2e de celular (C27) |
| Schema | migration `VerificacaoEmDuasEtapas` | testes sobre o banco migrado | sim |

## Faults injected

Feitas num worktree de rascunho, já removido. Rodei `dotnet test` com filtro dentro dele.

| Mutation | Location | Killed |
| --- | --- | --- |
| `SemUso` de 1 h para 2 h (inatividade) | `Esclari.Api/Acesso/CookieDeSessao.cs:16` | yes - `Sessao_cai_com_1h_sem_uso` falhou |
| removido `\|\| agora - inicio > Maxima.TotalSeconds` (teto de 8 h) | `Esclari.Api/Acesso/CookieDeSessao.cs:38` | yes - `Sessao_em_uso_cai_8h_depois_do_login` falhou |
| `u.DoisFatores &&` virou `false &&` (definir-senha deixa de exigir o 2º fator) | `Esclari.Api/Acesso/DefinirSenha.cs:28` | yes - `Definir_senha_com_2fa_exige_o_codigo_e_derruba_as_sessoes` falhou |

## Gate

- `dotnet test Esclari.Api.Tests --no-build --filter "FullyQualifiedName~SegundoFatorTests|FullyQualifiedName~RetratoTests|FullyQualifiedName~TotpTests|FullyQualifiedName~PlataformaAcessoTests|FullyQualifiedName~SessaoTests|FullyQualifiedName~ArquiteturaTests|FullyQualifiedName~LoginTests"`: 159 passed, 0 failed.
- `npm --prefix web test -- doisFatores usuarios`: exit 0 (2 arquivos, 30 testes).
- `npm --prefix web test -- src/chamados/sessao.test.tsx`: 12 passed, 0 failed.
- E2E: não rodado aqui, porque fica para o orquestrador. Para o C27 não há spec para rodar.

## Gaps em ordem de gravidade

1. C27 / AC 39-42: nenhum teste e2e de celular para a etapa do código, a ativação e os 10 códigos.
2. AC 6: o Login da instituição não mostra "Sua sessão terminou. Entre de novo." depois de um 401. O C5 cobre só o redirecionamento.
3. Surface: o `409` do `DELETE /api/auth/2fa` não tem teste.
4. Door 4: nenhuma asserção cobre `Secure` nem `MaxAge` 5 min do cookie `esclari.etapa`.
5. Desvio do plano: o limite `auth` em `definir-senha` foi pedido pelo dono, mas não foi emendado no plano (AC 26 e Surface) nem registrado no AD-081.
6. Formato: o `checks.md` não tem `Profile:`, `## Coverage` nem `## Swept`, e os checks estão numa tabela.

## Lesson candidate

Um check que só diz "sem teste novo" (C5) escondeu que metade do critério (a mensagem do AC 6) não foi feita. Todo check ligado a um AC com texto visível precisa citar um teste que procure esse texto.
