# Checks: segundo-fator-e-sessao

Profile: ui
Plan: `.specs/features/segundo-fator-e-sessao/plan.md`

## Intent

Base `aa00898`. Plano aprovado pelo dono em 25/11 (AD-081). Acréscimo pedido pelo dono na construção: `POST /api/auth/definir-senha` também ganha o limite `auth` (5 por minuto por IP), porque agora confere um código de 6 dígitos.

## Checks

**C1** - Cookie com `inicio` e `versao` entra; sem `inicio` ou sem `versao` dá `401` e apaga `esclari.auth` (AC 1, 4)
Proof: `dotnet test Esclari.Api.Tests --filter "FullyQualifiedName~SegundoFatorTests"` exit 0 (`Cookie_sem_inicio_ou_sem_versao_401_e_completo_200`)

**C2** - 61 min sem requisição: `401` (AC 2)
Proof: `dotnet test Esclari.Api.Tests --filter "FullyQualifiedName~SegundoFatorTests.Sessao_cai_com_1h_sem_uso"` exit 0

**C3** - Uma requisição a cada 50 min: `200` até 7 h 30; a de 8 h 20 dá `401` e apaga o cookie (AC 3)
Proof: `dotnet test Esclari.Api.Tests --filter "FullyQualifiedName~SegundoFatorTests.Sessao_em_uso_cai_8h_depois_do_login"` exit 0

**C4** - `versao` diferente de `usuario.versao_sessao`: `401` (AC 5)
Proof: `dotnet test Esclari.Api.Tests --filter "FullyQualifiedName~SegundoFatorTests.Versao_da_sessao_diferente_401"` exit 0

**C5** - O web leva ao Login quando recebe `401` numa tela autenticada (comportamento que já existia, AD-050) (AC 6)
Proof: `Autenticado.tsx` `semSessao`; sem teste novo

**C6** - `POST /api/auth/2fa/segredo`: 32 caracteres Base32, `uri` com CPF mascarado, nada gravado (AC 7)
Proof: `dotnet test Esclari.Api.Tests --filter "FullyQualifiedName~SegundoFatorTests.Segredo_200_com_uri_do_aplicativo_e_nada_gravado"` exit 0

**C7** - Ativar de novo: `409` "A verificação em 2 etapas já está ativa." nas duas rotas (AC 8)
Proof: `dotnet test Esclari.Api.Tests --filter "FullyQualifiedName~SegundoFatorTests.Ativar_de_novo_409"` exit 0

**C8** - Ativar grava o segredo protegido (não contém o segredo puro), o passo, 10 códigos `xxxx-xxxx` distintos, só como hash (AC 9, 12)
Proof: `dotnet test Esclari.Api.Tests --filter "FullyQualifiedName~SegundoFatorTests.Ativar_grava_segredo_protegido_e_devolve_10_codigos_em_hash"` exit 0

**C9** - Senha ou código errados: `400` em `errors.senha`/`errors.codigo`, nada gravado (AC 10, 11)
Proof: `dotnet test Esclari.Api.Tests --filter "FullyQualifiedName~SegundoFatorTests.Ativar_com_senha_ou_codigo_errados_400_e_nao_grava"` exit 0

**C10** - Desativar com senha e código de recuperação: `204`, apaga segredo e códigos, `versao_sessao + 1`, a sessão atual continua (AC 13)
Proof: `dotnet test Esclari.Api.Tests --filter "FullyQualifiedName~SegundoFatorTests.Desativar_com_codigo_de_recuperacao_204_apaga_tudo_e_mantem_a_sessao"` exit 0

**C11** - Desativar com senha ou código errados: `400` e o 2FA fica (AC 14)
Proof: `dotnet test Esclari.Api.Tests --filter "FullyQualifiedName~SegundoFatorTests.Desativar_com_senha_ou_codigo_errados_400_e_mantem"` exit 0

**C12** - `doisFatores` em `/api/auth/me` e no login (AC 15)
Proof: `dotnet test Esclari.Api.Tests --filter "FullyQualifiedName~SegundoFatorTests.Ativar_grava_segredo_protegido_e_devolve_10_codigos_em_hash|FullyQualifiedName~SegundoFatorTests.Login_com_2fa_so_pede_o_codigo_e_o_codigo_abre_a_sessao|FullyQualifiedName~RetratoTests.Corpos_de_sucesso_iguais_aos_da_base"` exit 0 (`Ativar_grava…` (me), `Login_com_2fa…` (login))

**C13** - Conta mostra Ativada/Desativada; ativação mostra QR, chave em grupos, "Abrir no aplicativo" só com toque, senha e código; depois os 10 códigos com aviso, Copiar, Baixar .txt e Já guardei (AC 16, 17, 18)
Proof: `npm --prefix web test -- doisFatores` exit 0

**C14** - Login com 2FA: `200` exatamente `{"etapa":"CODIGO"}`, cookie `esclari.etapa` HttpOnly, SameSite=Strict, Path=/api/auth, sem sessão (AC 19)
Proof: `dotnet test Esclari.Api.Tests --filter "FullyQualifiedName~SegundoFatorTests.Login_com_2fa_so_pede_o_codigo_e_o_codigo_abre_a_sessao"` exit 0

**C15** - Código válido abre a sessão, apaga a etapa e devolve o corpo do login (AC 20)
Proof: `dotnet test Esclari.Api.Tests --filter "FullyQualifiedName~SegundoFatorTests.Login_com_2fa_so_pede_o_codigo_e_o_codigo_abre_a_sessao"` exit 0

**C16** - O mesmo passo duas vezes: `401` "Código inválido." (AC 21)
Proof: `dotnet test Esclari.Api.Tests --filter "FullyQualifiedName~SegundoFatorTests.Mesmo_codigo_do_aplicativo_nao_vale_duas_vezes"` exit 0

**C17** - Código de recuperação entra uma vez e fica com `usado_em`; o segundo dá `401` (AC 22, 23)
Proof: `dotnet test Esclari.Api.Tests --filter "FullyQualifiedName~SegundoFatorTests.Codigo_de_recuperacao_entra_uma_vez_e_fica_com_usado_em"` exit 0

**C18** - Sem etapa, etapa vencida (6 min) ou usuário desativado: `401` "Sua entrada expirou. Entre de novo." (AC 24)
Proof: `dotnet test Esclari.Api.Tests --filter "FullyQualifiedName~SegundoFatorTests.Codigo_sem_etapa_vencida_ou_com_usuario_desativado_401_entrada_expirou"` exit 0

**C19** - Código fora do formato: `400` em `errors.codigo` (AC 25)
Proof: `dotnet test Esclari.Api.Tests --filter "FullyQualifiedName~SegundoFatorTests.Codigo_fora_do_formato_400"` exit 0 (4 casos)

**C20** - Limite `auth` em `codigo`, `2fa` (POST e DELETE) e `definir-senha` (AC 26 + acréscimo)
Proof: `dotnet test Esclari.Api.Tests --filter "FullyQualifiedName~RetratoTests.Tabela_de_rotas_sem_regras_e_com_as_rotas_do_plano"` exit 0 e `Retratos/rotas.txt`

**C21** - Login troca o formulário pelo campo do código, envia sozinho aos 6 dígitos, link de recuperação troca o campo, erro `401` mostra o aviso, entrada vencida volta ao formulário com aviso (AC 27, 28)
Proof: `npm --prefix web test -- doisFatores`

**C22** - Trocar senha com 2FA exige o código; trocar derruba as outras sessões e mantém a atual (AC 29, 30)
Proof: `dotnet test Esclari.Api.Tests --filter "FullyQualifiedName~SegundoFatorTests.Trocar_senha_com_2fa_exige_o_codigo|FullyQualifiedName~SegundoFatorTests.Trocar_senha_derruba_as_outras_sessoes_e_mantem_a_atual"` exit 0

**C23** - Criar senha com 2FA exige o código (link continua válido) e derruba as sessões (AC 31, 32)
Proof: `dotnet test Esclari.Api.Tests --filter "FullyQualifiedName~SegundoFatorTests.Definir_senha_com_2fa_exige_o_codigo_e_derruba_as_sessoes"` exit 0

**C24** - Campo "Código do aplicativo" na troca (só com 2FA) e na criação (depois do `400`), com a nova senha mantida (AC 33, 34)
Proof: `npm --prefix web test -- doisFatores`

**C25** - Gestor redefine: `204`, apaga tudo, `versao + 1`, sessão do usuário cai, ele entra só com a senha; `409` sem 2FA; `403` sem permissão; `404` de outra instituição (AC 35, 36, 37)
Proof: `dotnet test Esclari.Api.Tests --filter "FullyQualifiedName~SegundoFatorTests.Gestor_redefine_o_2fa_e_o_usuario_entra_so_com_a_senha|FullyQualifiedName~SegundoFatorTests.Redefinir_2fa_409_sem_2fa_403_sem_permissao_404_de_outra_instituicao"` exit 0

**C26** - Lista de Usuários mostra a ação só para quem usa 2FA e pede confirmação (AC 38)
Proof: `npm --prefix web test -- usuarios` exit 0; `dotnet test Esclari.Api.Tests --filter "FullyQualifiedName~SegundoFatorTests.Lista_de_usuarios_mostra_quem_usa_2fa"` exit 0

**C27** - Celular 360×780, 360×420, 844×390 e alvos de 44 px (AC 39–42)
Proof: e2e Playwright (não rodado: sem a API de pé neste ciclo)

**C28** - Colunas em `usuario` e tabela `codigo_recuperacao` por migration `VerificacaoEmDuasEtapas` (Landing 1, 2)
Proof: `dotnet test Esclari.Api.Tests` exit 0 (todos os testes rodam sobre o banco migrado)

**C29** - `Totp` em `Esclari.Api/Totp.cs`, console da plataforma segue passando (Landing 5)
Proof: `dotnet test Esclari.Api.Tests --filter "FullyQualifiedName~TotpTests|FullyQualifiedName~PlataformaAcessoTests"` exit 0

## Coverage

| Set (size) | Member -> proof | Unproven |
| --- | --- | --- |
| `POST /api/auth/login` statuses (4) | 200 C12, C14 | 400 e 429: sem check nesta feature (testes que já existiam, `LoginTests`) · 401: sem check (só o teste `SegundoFatorTests.Login_com_senha_errada_continua_401_sem_revelar_o_2fa`) |
| `POST /api/auth/codigo` statuses (4) | 200 C15 · 400 C19 · 401 C16, C17, C18 · 429 C20 | - |
| `POST /api/auth/2fa/segredo` statuses (3) | 200 C6 · 409 C7 | 401: sem check nesta feature (`SessaoTests.Sem_cookie_401_em_toda_rota_privada`, que já existia) |
| `POST /api/auth/2fa` statuses (5) | 200 C8 · 400 C9 · 409 C7 · 429 C20 | 401: sem check nesta feature (`SessaoTests`, que já existia) |
| `DELETE /api/auth/2fa` statuses (5) | 204 C10 · 400 C11 · 429 C20 | 401: sem check nesta feature (`SessaoTests`, que já existia) · 409: nenhum teste (o código existe em `DesativarDoisFatores.cs`) |
| `POST /api/auth/senha` statuses (4) | 204 C22 · 400 C22 | 401: sem check nesta feature (`SessaoTests`, que já existia) · 403: sem check nesta feature (testes que já existiam, `LivresDaTroca`) |
| `POST /api/auth/definir-senha` statuses (3) | 204 C23 · 400 C23 · 429 (acréscimo do dono, fora do plano) C20 | - |
| `GET /api/auth/me` statuses (2) | 200 C12 · 401 C1, C2, C3, C4 | - |
| `POST /api/admin/usuarios/{id}/redefinir-2fa` statuses (5) | 204 C25 · 403 C25 · 404 C25 · 409 C25 | 401: sem check nesta feature (`SessaoTests`, que já existia) |
| Landing doors (5) | door 1 C8, C28 · door 2 C8 (hash), C17 (`usado_em`), C28 (Cascade) · door 3 C14, C15, C16, C18, C19 · door 4 C1 (claims), C2, C3, C14 (HttpOnly/Strict/Path), C18 (etapa vence em 6 min) · door 5 C29 | door 4: nenhuma asserção cobre `Secure` nem `MaxAge` 5 min no `Set-Cookie` de `esclari.etapa` |
| entidades do Relations (3) | `usuario` C8, C10, C28 · `codigo_recuperacao` C8, C17, C28 · `instituicao` C25 (404 de outra instituição) | - |
| códigos de recuperação por usuário (2) | 10 C8 · 0 C10, C25 | - |
| motivos de `401` da sessão (4) | 1 h sem uso C2 · teto de 8 h C3 · sem `inicio` ou `versao` C1 · `versao` diferente C4 | - |
| formas de entrar que emitem `inicio` e `versao`, AC 1 (3) | senha C3 · código C15 | Moodle LTI: sem check |
| rotas que devolvem `409` ao ativar de novo, AC 8 (2) | `POST /api/auth/2fa/segredo` C7 · `POST /api/auth/2fa` C7 | - |
| tipos de código em `POST /api/auth/codigo` (2) | aplicativo C15, C16 · recuperação C17 | - |
| tipos de código em `DELETE /api/auth/2fa`, AC 13 (2) | recuperação C10 | aplicativo: sem check (o teste usa só código de recuperação) |
| tipos de código em `definir-senha`, AC 31 (2) | recuperação C23 | aplicativo: sem check (o teste usa só código de recuperação) |
| `doisFatores` nas respostas, AC 15 (2) | `GET /api/auth/me` C12 · login C12 | - |
| causas de "Sua entrada expirou", AC 24 (3) | sem etapa C18 · etapa vencida C18 · usuário desativado C18 | - |
| rotas com limite `auth`, AC 26 + acréscimo (4) | `POST /api/auth/codigo` C20 · `POST /api/auth/2fa` C20 · `DELETE /api/auth/2fa` C20 · `POST /api/auth/definir-senha` C20 | - |
| campo do código, AC 27 (6) | `inputmode="numeric"` C21 · `autocomplete="one-time-code"` C21 · envio sozinho aos 6 dígitos C21 · sem envio duplo C21 | mono e 24 px ou mais: nenhuma asserção |
| valores da linha de Conta, AC 16 (2) | Ativada C13 · Desativada C13 | - |
| ordem da ativação, AC 17 (4) | QR C13 · chave em grupos de 4 C13 · "Abrir no aplicativo" só com toque C13 · campos Senha e Código C13 | - |
| ações da tela dos 10 códigos, AC 18 (3) | Copiar C13 · Baixar .txt C13 · Já guardei C13 | - |
| AC 6, web com `401` (2) | redirecionamento ao Login C5 | aviso "Sua sessão terminou. Entre de novo." no Login da instituição: não implementado |
| Observable de celular, AC 39-42 (4) | 360×780 C27 · 360×420 (teclado aberto) C27 · 844×390 C27 · toque de 44 px C27 | os quatro: o C27 não tem nenhum teste e2e |

## Swept

- validation: C19, C9, C22
- failure modes: C9 (nada gravado quando falha); C18 (etapa vencida)
- idempotency: C16, C17 (código e passo não valem duas vezes); C7 (ativar duas vezes = 409)
- authorization: C20, C25, C14 (sem sessão antes do código)
- concurrency: C16: dois envios do mesmo código; o passo gravado é conferido e atualizado na mesma transação, e o segundo vê o passo já usado. Para o código de recuperação, o `UPDATE ... WHERE usado_em IS NULL` decide quem ganha (C17)
- data lifecycle: C10, C25 (apagam segredo e códigos); C17 (código usado fica com `usado_em`)
- dependency failure: n/a - o TOTP é calculado localmente; não há serviço externo. O relógio do celular fora de ±30 s cai no AC 11
- state transitions: sem 2FA -> ativo (C8) -> sem 2FA (C10, C25); sessão válida -> encerrada (C2, C3, C4)
- observability: n/a - o produto não tem log de segurança da instituição hoje; o `429` sai pelo limitador existente (Out of scope: auditoria)
