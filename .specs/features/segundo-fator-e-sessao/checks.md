# Checks: segundo-fator-e-sessao

Base `aa00898`. Plano aprovado pelo dono em 25/11 (AD-081). Acréscimo pedido pelo dono na construção: `POST /api/auth/definir-senha` também ganha o limite `auth` (5 por minuto por IP), porque agora confere um código de 6 dígitos.

| # | AC | Afirmação observável | Prova |
|---|---|---|---|
| C1 | 1, 4 | Cookie com `inicio` e `versao` entra; sem `inicio` ou sem `versao` dá `401` e apaga `esclari.auth` | `dotnet test Esclari.Api.Tests --filter "FullyQualifiedName~SegundoFatorTests"` exit 0 (`Cookie_sem_inicio_ou_sem_versao_401_e_completo_200`) |
| C2 | 2 | 61 min sem requisição: `401` | idem (`Sessao_cai_com_1h_sem_uso`) |
| C3 | 3 | Uma requisição a cada 50 min: `200` até 7 h 30; a de 8 h 20 dá `401` e apaga o cookie | idem (`Sessao_em_uso_cai_8h_depois_do_login`) |
| C4 | 5 | `versao` diferente de `usuario.versao_sessao`: `401` | idem (`Versao_da_sessao_diferente_401`) |
| C5 | 6 | O web leva ao Login quando recebe `401` numa tela autenticada (comportamento que já existia, AD-050) | `Autenticado.tsx` `semSessao`; sem teste novo |
| C6 | 7 | `POST /api/auth/2fa/segredo`: 32 caracteres Base32, `uri` com CPF mascarado, nada gravado | `SegundoFatorTests.Segredo_200_com_uri_do_aplicativo_e_nada_gravado` |
| C7 | 8 | Ativar de novo: `409` "A verificação em 2 etapas já está ativa." nas duas rotas | `Ativar_de_novo_409` |
| C8 | 9, 12 | Ativar grava o segredo protegido (não contém o segredo puro), o passo, 10 códigos `xxxx-xxxx` distintos, só como hash | `Ativar_grava_segredo_protegido_e_devolve_10_codigos_em_hash` |
| C9 | 10, 11 | Senha ou código errados: `400` em `errors.senha`/`errors.codigo`, nada gravado | `Ativar_com_senha_ou_codigo_errados_400_e_nao_grava` |
| C10 | 13 | Desativar com senha e código de recuperação: `204`, apaga segredo e códigos, `versao_sessao + 1`, a sessão atual continua | `Desativar_com_codigo_de_recuperacao_204_apaga_tudo_e_mantem_a_sessao` |
| C11 | 14 | Desativar com senha ou código errados: `400` e o 2FA fica | `Desativar_com_senha_ou_codigo_errados_400_e_mantem` |
| C12 | 15 | `doisFatores` em `/api/auth/me` e no login | `Ativar_grava…` (me), `Login_com_2fa…` (login), `RetratoTests.Corpos_de_sucesso_iguais_aos_da_base` |
| C13 | 16, 17, 18 | Conta mostra Ativada/Desativada; ativação mostra QR, chave em grupos, "Abrir no aplicativo" só com toque, senha e código; depois os 10 códigos com aviso, Copiar, Baixar .txt e Já guardei | `npm --prefix web test -- doisFatores` exit 0 |
| C14 | 19 | Login com 2FA: `200` exatamente `{"etapa":"CODIGO"}`, cookie `esclari.etapa` HttpOnly, SameSite=Strict, Path=/api/auth, sem sessão | `Login_com_2fa_so_pede_o_codigo_e_o_codigo_abre_a_sessao` |
| C15 | 20 | Código válido abre a sessão, apaga a etapa e devolve o corpo do login | idem |
| C16 | 21 | O mesmo passo duas vezes: `401` "Código inválido." | `Mesmo_codigo_do_aplicativo_nao_vale_duas_vezes` |
| C17 | 22, 23 | Código de recuperação entra uma vez e fica com `usado_em`; o segundo dá `401` | `Codigo_de_recuperacao_entra_uma_vez_e_fica_com_usado_em` |
| C18 | 24 | Sem etapa, etapa vencida (6 min) ou usuário desativado: `401` "Sua entrada expirou. Entre de novo." | `Codigo_sem_etapa_vencida_ou_com_usuario_desativado_401_entrada_expirou` |
| C19 | 25 | Código fora do formato: `400` em `errors.codigo` | `Codigo_fora_do_formato_400` (4 casos) |
| C20 | 26 + acréscimo | Limite `auth` em `codigo`, `2fa` (POST e DELETE) e `definir-senha` | `RetratoTests.Tabela_de_rotas_sem_regras_e_com_as_rotas_do_plano` e `Retratos/rotas.txt` |
| C21 | 27, 28 | Login troca o formulário pelo campo do código, envia sozinho aos 6 dígitos, link de recuperação troca o campo, erro `401` mostra o aviso, entrada vencida volta ao formulário com aviso | `npm --prefix web test -- doisFatores` |
| C22 | 29, 30 | Trocar senha com 2FA exige o código; trocar derruba as outras sessões e mantém a atual | `Trocar_senha_com_2fa_exige_o_codigo`, `Trocar_senha_derruba_as_outras_sessoes_e_mantem_a_atual` |
| C23 | 31, 32 | Criar senha com 2FA exige o código (link continua válido) e derruba as sessões | `Definir_senha_com_2fa_exige_o_codigo_e_derruba_as_sessoes` |
| C24 | 33, 34 | Campo "Código do aplicativo" na troca (só com 2FA) e na criação (depois do `400`), com a nova senha mantida | `npm --prefix web test -- doisFatores` |
| C25 | 35, 36, 37 | Gestor redefine: `204`, apaga tudo, `versao + 1`, sessão do usuário cai, ele entra só com a senha; `409` sem 2FA; `403` sem permissão; `404` de outra instituição | `Gestor_redefine_o_2fa_e_o_usuario_entra_so_com_a_senha`, `Redefinir_2fa_409_sem_2fa_403_sem_permissao_404_de_outra_instituicao` |
| C26 | 38 | Lista de Usuários mostra a ação só para quem usa 2FA e pede confirmação | `npm --prefix web test -- usuarios` exit 0; `Lista_de_usuarios_mostra_quem_usa_2fa` |
| C27 | 39–42 | Celular 360×780, 360×420, 844×390 e alvos de 44 px | e2e Playwright (não rodado: sem a API de pé neste ciclo) |
| C28 | Landing 1, 2 | Colunas em `usuario` e tabela `codigo_recuperacao` por migration `VerificacaoEmDuasEtapas` | `dotnet test Esclari.Api.Tests` exit 0 (todos os testes rodam sobre o banco migrado) |
| C29 | Landing 5 | `Totp` em `Esclari.Api/Totp.cs`, console da plataforma segue passando | `TotpTests`, `PlataformaAcessoTests` |
