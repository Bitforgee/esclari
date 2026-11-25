# Verificação em 2 etapas e sessão de 1 hora

Profile `ui` (feature com tela). Base: `d2aa01e`.

## Problem

Quem entra no Esclari por uma instituição só tem a senha. Se alguém descobre a senha de um atendente ou de um gestor, lê os chamados dos alunos (dados pessoais, LGPD) e age em nome dele. Nada no produto impede isso. O console da plataforma tem segundo fator desde o AD-073, mas a equipe da instituição não, e ela vê muito mais dado de aluno. A troca de senha também protege pouco. Com uma sessão aberta e a senha atual, qualquer um troca a senha. A troca não derruba as outras sessões abertas, então quem roubou a sessão continua dentro depois que o dono troca a senha. O link de "Primeiro acesso ou esqueci minha senha" basta para trocar a senha de quem tem o e-mail aberto.

A sessão também dura demais. O cookie `esclari.auth` vale 8 h e se renova a cada requisição, sem teto (`Esclari.Api/Acesso/AcessoExtensoes.cs:22-23`, `CookieDeSessao.cs:33`). Um computador do laboratório ou da secretaria fica logado o dia inteiro se alguém usa de vez em quando, e um celular perdido fica logado para sempre se o ladrão abre o app a cada 8 h.

Quem paga é o aluno, cujos dados ficam expostos, e a instituição, que responde pela LGPD. O pedido veio do dono do projeto (25/11/2026): "melhorar processo de troca de senha permitindo 2 fatores, usar o padrão do mercado" e "deixar sessões de uma hora por acesso". Não há incidente registrado; o produto ainda não está em produção.

Depois desta feature, cada usuário pode ativar a verificação em 2 etapas em Conta, com um aplicativo autenticador (o padrão TOTP do Google Authenticator, Microsoft Authenticator e similares) e 10 códigos de recuperação. Com ela ativa, o login, a troca de senha e a criação de senha por link pedem também o código. Trocar a senha encerra as outras sessões. A sessão cai depois de 1 h sem uso e, de qualquer forma, 8 h depois do login, como no console da plataforma.

## Flow

Reusa o `Totp` do console (HMAC-SHA1, 6 dígitos, janela ±1, bloqueio de repetição por último passo), o padrão de cookie de etapa protegido por `IDataProtector` de `SessaoDaPlataforma`, o teto por claim `inicio` do mesmo arquivo, o `PasswordHasher` e a política de limite `auth`. No web, reusa o `QrCode` e o campo `Codigo` de `web/src/plataforma/Entrada.tsx`.

1. `POST /api/auth/login` (exists) -> `LoginHandler` (exists) confere CPF e senha; sem 2FA, entra como hoje; com 2FA, grava o cookie `esclari.etapa` (door 4) e responde `{ "etapa": "CODIGO" }` (door 3), sem sessão
2. `POST /api/auth/codigo` (new, door 3) -> lê `esclari.etapa`, confere o código TOTP com `Totp` (exists, movido para a raiz, door 5) ou um código de recuperação (door 2), grava o último passo, apaga a etapa e entra
3. entrar (login sem 2FA, código, Moodle LTI) -> `CookieDeSessao.Principal` (exists) põe as claims `inicio` e `versao` (door 4)
4. cada requisição -> `CookieDeSessao.Validar` (exists) rejeita a sessão se passou de 8 h desde `inicio` ou se `versao` difere de `usuario.versao_sessao` (door 1); o cookie expira com 1 h sem uso (`ExpireTimeSpan`, sliding)
5. Conta (exists) -> "Verificação em 2 etapas" -> `POST /api/auth/2fa/segredo` (new) gera o segredo e a URI -> QR -> `POST /api/auth/2fa` (new) confere senha e código, grava o segredo protegido (door 1) e os 10 códigos de recuperação em hash (door 2), e devolve os códigos uma única vez
6. `POST /api/auth/senha` (exists) e `POST /api/auth/definir-senha` (exists) pedem `codigo` quando o usuário tem 2FA; ao trocar, incrementam `versao_sessao`, e `POST /api/auth/senha` regrava o cookie da sessão atual com a versão nova
7. `DELETE /api/auth/2fa` (new) desliga com senha e código; `POST /api/admin/usuarios/{id}/redefinir-2fa` (new) desliga para quem perdeu o aparelho e os códigos; os dois apagam segredo e códigos e incrementam `versao_sessao`

## Impact

| Front | What changes |
| --- | --- |
| domain | novo termo: `verificação em 2 etapas` (2FA). É o código de 6 dígitos de um aplicativo autenticador, pedido depois da senha. É opcional por usuário e mora em `Usuario` |
| domain | novo termo: `código de recuperação`. São 10 códigos de uso único, gerados ao ativar o 2FA e mostrados uma vez. Cada um vale no lugar do código do aplicativo |
| domain | novo termo: `versão da sessão`. É um número em `usuario` copiado para o cookie. Quando ele muda, todas as sessões abertas daquele usuário caem |
| domain | termo existente: `sessão` era um cookie de 8 h renovado sem teto; passa a ter 1 h sem uso e teto de 8 h. Quem ramifica nela: `CookieDeSessao.Validar`, `SessaoTests`, os e2e que avançam o relógio (nenhum hoje) e o `FakeTimeProvider` dos testes de API que dependem de sessão longa |
| API | `POST /api/auth/login` passa a ter duas respostas `200`: a de hoje, ou `{ "etapa": "CODIGO" }`. O web (`Login` em `Acesso.tsx`) é o único consumidor; o MCP não usa login por senha |
| API | `GET /api/auth/me` e a resposta do login ganham `doisFatores` (bool) |
| API | `POST /api/auth/senha` e `POST /api/auth/definir-senha` ganham o campo opcional `codigo`, obrigatório só para quem tem 2FA |
| code | `Esclari.Api/Plataforma/Totp.cs` vai para `Esclari.Api/Totp.cs` (namespace `Esclari.Api`). `ArquiteturaTests.Referencias_entre_fatias` não permite `Acesso -> Plataforma` (door 5) |
| tests | `ArquiteturaTests` conta casos de uso por fatia (`Acesso` = 10), `Map*` (121) e handlers (116). Os números sobem com as rotas novas. `TotpTests` muda o `using`. Os retratos `rotas.txt`/`RetratoTests` e a lista `Publicas` de `SessaoTests` ganham as rotas novas |
| stored data | colunas novas em `usuario` com valor inicial que mantém o comportamento (2FA desligado, versão 0) e tabela nova vazia. Nenhum backfill |
| sessões abertas no deploy | cookies emitidos antes do deploy não têm `inicio` nem `versao`. São rejeitados, e todo mundo entra de novo uma vez (Assumptions) |
| docs | AD novo no `STATE.md` (2FA de instituição, versão da sessão, 1 h/8 h), `GLOSSARIO.md` |

## Relations

```mermaid
erDiagram
    instituicao ||--o{ usuario : "tem"
    usuario ||--o{ codigo_recuperacao : "tem 0 ou 10 - door 2"
```

One-way constraints: `codigo_recuperacao` pertence a um `usuario` (`ON DELETE CASCADE`) e tem `instituicao_id` não nulo com filtro global (AD-008). O código é guardado só como hash, e um código usado nunca volta a valer (door 2). `usuario` ganha o segredo TOTP protegido, o último passo aceito e a versão da sessão (door 1). Nada de colunas e tipos aqui.

## Surface

| Route | In | Out | Status |
| --- | --- | --- | --- |
| `POST /api/auth/login` | `instituicao`, `cpf`, `senha` (sem mudança) | o corpo de hoje + `doisFatores`, ou `{ etapa: "CODIGO" }` com o cookie `esclari.etapa` | `200`, `400`, `401`, `429` |
| `POST /api/auth/codigo` | `codigo` (6 dígitos, ou código de recuperação `xxxx-xxxx`), cookie `esclari.etapa` | o mesmo corpo do login sem 2FA, com o cookie de sessão | `200`, `400`, `401`, `429` |
| `POST /api/auth/2fa/segredo` | nada (sessão) | `segredo` · `uri` | `200`, `401`, `409` |
| `POST /api/auth/2fa` | `senha`, `segredo`, `codigo` | `codigosDeRecuperacao` (10 textos) | `200`, `400`, `401`, `409`, `429` |
| `DELETE /api/auth/2fa` | `senha`, `codigo` | nada | `204`, `400`, `401`, `409`, `429` |
| `POST /api/auth/senha` | `senhaAtual`, `novaSenha`, `codigo` (novo) | nada | `204`, `400`, `401`, `403` |
| `POST /api/auth/definir-senha` | `token`, `novaSenha`, `codigo` (novo) | nada | `204`, `400` |
| `GET /api/auth/me` | sessão | o corpo de hoje + `doisFatores` | `200`, `401` |
| `POST /api/admin/usuarios/{id}/redefinir-2fa` | nada | nada | `204`, `401`, `403`, `404`, `409` |

## Landing

| One-way door | Literal shape | Alternative rejected |
| --- | --- | --- |
| 1. colunas em `usuario` | `totp_segredo text null` (texto do `IDataProtector` de propósito `acesso.totp`, nunca o segredo puro), `totp_ultimo_passo bigint null`, `versao_sessao integer not null default 0`. 2FA ativo = `totp_segredo is not null` | tabela `segundo_fator` separada: só existe um fator por usuário, e uma tabela 1:1 obriga a um join em toda validação de sessão. Segredo em texto puro: quem lê um backup do banco gera os códigos de todos |
| 2. tabela `codigo_recuperacao` | `id`, `instituicao_id`, `usuario_id` (FK `ON DELETE CASCADE`), `hash text not null` (SHA-256 do código normalizado, sem hífen e em minúsculas, como `Tokens.Hash`), `usado_em timestamptz null`; 10 por ativação; código mostrado como `xxxx-xxxx` (8 caracteres de `a-z0-9`) | `PasswordHasher` por código: 10 verificações PBKDF2 por tentativa de login (o código tem 41 bits de entropia, e o limite de taxa já freia o chute). Códigos num `text[]` em `usuario`: marcar um como usado vira reescrever a lista inteira, sem `usado_em` por código |
| 3. contrato do login em duas etapas | `POST /api/auth/login` responde `200 { "etapa": "CODIGO" }` (só esse campo) quando há 2FA. `POST /api/auth/codigo` recebe `{ "codigo": "123456" }` e responde o corpo do login de hoje. Erros: `400 errors.codigo` "Informe os 6 dígitos do aplicativo ou um código de recuperação.", `401` "Código inválido." e `401` "Sua entrada expirou. Entre de novo." | responder `401` com um código de erro "precisa de 2FA": o web teria de tratar erro como sucesso parcial, e a senha certa e a errada ficariam no mesmo status. Mandar senha e código no mesmo pedido: o usuário sem 2FA não sabe que não precisa, e o pedido revela quem tem 2FA antes de conferir a senha |
| 4. cookies | `esclari.etapa`: `HttpOnly`, `Secure`, `SameSite=Strict`, `Path=/api/auth`, `MaxAge` 5 min, texto `usuarioId\|instituicaoId\|expiraEm` protegido por `acesso.etapa`. `esclari.auth` ganha as claims `inicio` (Unix s do login) e `versao` (`versao_sessao`), com `ExpireTimeSpan` 1 h e `SlidingExpiration` verdadeiro; `Validar` rejeita se `agora - inicio > 8 h` ou se `versao` difere | guardar a etapa no banco: uma tabela e uma limpeza agendada para um estado de 5 min que o cookie protegido já resolve (padrão da plataforma, AD-073). Validar sessão por lista de sessões no banco: daria "sair de um aparelho", mas ninguém pediu, e a versão já cobre "sair de todos" |
| 5. `Totp` compartilhado | `Esclari.Api/Totp.cs`, `namespace Esclari.Api`, mesma API pública (`NovoSegredo`, `Verificar`, `Uri`, `Codigo`, `Base32`) | `Acesso` usar `Esclari.Api.Plataforma.Totp`: a regra de referências entre fatias só permite `Plataforma -> Acesso`. Copiar o arquivo para `Acesso`: duas implementações de cripto para manter. Pacote `Otp.NET`: dependência nova para 60 linhas que já existem e têm teste |

- Nada mais nesta mudança é difícil de desfazer. Os textos, os 10 códigos, a tela de Conta e o limite de taxa mudam por refatoração. O teto de 8 h e a hora sem uso são constantes, como as da plataforma.

## Criteria

### S1: A sessão cai com 1 h sem uso ou 8 h depois do login (P1)

**Acceptance Criteria**

1. WHEN um usuário entra (senha, código ou Moodle LTI) THEN the system SHALL emitir o cookie `esclari.auth` com as claims `inicio` (o instante do login) e `versao` (o `versao_sessao` do usuário)
2. IF passa 1 h sem nenhuma requisição autenticada THEN the system SHALL responder `401` à próxima requisição (o cookie expirou)
3. WHILE o usuário faz requisições com menos de 1 h entre elas, WHEN se completam 8 h desde `inicio` THEN the system SHALL responder `401` e apagar o cookie
4. IF o cookie não tem `inicio` ou `versao` (emitido antes desta feature) THEN the system SHALL responder `401` e apagar o cookie
5. IF `versao` do cookie difere de `usuario.versao_sessao` THEN the system SHALL responder `401` e apagar o cookie
6. WHEN o web recebe `401` numa tela autenticada THEN the system SHALL levar ao Login da instituição com o aviso "Sua sessão terminou. Entre de novo." (o padrão do AD-050 para `401`)

**Independent test:** `FakeTimeProvider` avançado 61 min sem requisição (401) e 8 h com uma requisição a cada 50 min (401 na que passa de 8 h).

### S2: Ativar e desativar a verificação em 2 etapas (P1)

**Acceptance Criteria**

7. WHEN um usuário sem 2FA chama `POST /api/auth/2fa/segredo` THEN the system SHALL responder `200` com `segredo` (Base32, 32 caracteres) e `uri` `otpauth://totp/Esclari:{cpf mascarado}?secret={segredo}&issuer=Esclari`, sem gravar nada
8. IF o usuário já tem 2FA THEN `POST /api/auth/2fa/segredo` e `POST /api/auth/2fa` SHALL responder `409` "A verificação em 2 etapas já está ativa."
9. WHEN `POST /api/auth/2fa` recebe a senha certa, o `segredo` e um código válido para ele THEN the system SHALL gravar o segredo protegido e o passo, criar 10 códigos de recuperação e responder `200` com os 10 códigos em claro, no formato `xxxx-xxxx`
10. IF `POST /api/auth/2fa` recebe a senha errada THEN the system SHALL responder `400` com `errors.senha` "A senha está incorreta." e não gravar nada
11. IF `POST /api/auth/2fa` recebe um código que não vale para o `segredo` THEN the system SHALL responder `400` com `errors.codigo` "Código inválido. Confira o horário do celular e tente de novo." e não gravar nada
12. The system SHALL guardar os códigos de recuperação só como hash e nunca devolvê-los de novo por nenhuma rota
13. WHEN `DELETE /api/auth/2fa` recebe a senha certa e um código válido (do aplicativo ou de recuperação) THEN the system SHALL apagar o segredo e os códigos de recuperação, incrementar `versao_sessao`, regravar o cookie da sessão atual e responder `204`
14. IF `DELETE /api/auth/2fa` recebe senha ou código errados THEN the system SHALL responder `400` no campo errado e manter o 2FA
15. The system SHALL incluir `doisFatores` (verdadeiro quando há segredo gravado) em `GET /api/auth/me` e na resposta de entrada
16. WHEN o usuário abre Conta THEN the system SHALL mostrar a linha "Verificação em 2 etapas" com o valor "Ativada" ou "Desativada"
17. WHEN o usuário escolhe ativar THEN the system SHALL mostrar, em ordem, o QR code do `uri`, a chave em grupos de 4 para digitar à mão, o link "Abrir no aplicativo" só em tela de toque, e os campos "Senha" e "Código de 6 dígitos"
18. WHEN a ativação responde `200` THEN the system SHALL mostrar os 10 códigos, o aviso "Guarde estes códigos. Cada um entra uma vez se você perder o celular. Eles não aparecem de novo." e os botões "Copiar" e "Baixar .txt", e só sair dessa tela pelo botão "Já guardei"

**Independent test:** em Conta, ativar com um código gerado por `Totp.Codigo` do segredo devolvido; a linha passa a "Ativada"; desativar com um código de recuperação.

### S3: Entrar com o código (P1)

**Acceptance Criteria**

19. WHEN `POST /api/auth/login` recebe CPF e senha certos de um usuário com 2FA THEN the system SHALL responder `200` com exatamente `{ "etapa": "CODIGO" }`, gravar o cookie `esclari.etapa` válido por 5 min e não criar sessão
20. WHEN `POST /api/auth/codigo` recebe um código TOTP válido com uma etapa válida THEN the system SHALL criar a sessão, apagar `esclari.etapa`, gravar o passo usado e responder `200` com o mesmo corpo do login sem 2FA
21. IF o mesmo código TOTP (mesmo passo) é enviado de novo THEN the system SHALL responder `401` "Código inválido."
22. WHEN `POST /api/auth/codigo` recebe um código de recuperação não usado THEN the system SHALL criar a sessão e marcar o código com `usado_em`
23. IF o código de recuperação já foi usado THEN the system SHALL responder `401` "Código inválido."
24. IF falta `esclari.etapa`, ou ela venceu, ou o usuário foi desativado THEN `POST /api/auth/codigo` SHALL responder `401` "Sua entrada expirou. Entre de novo."
25. IF o `codigo` não tem 6 dígitos nem o formato de código de recuperação THEN the system SHALL responder `400` com `errors.codigo` "Informe os 6 dígitos do aplicativo ou um código de recuperação."
26. The system SHALL aplicar a política de limite `auth` (5 por minuto por IP) a `POST /api/auth/codigo`, `POST /api/auth/2fa` e `DELETE /api/auth/2fa`
27. WHEN o Login recebe `{ etapa: "CODIGO" }` THEN the system SHALL trocar o formulário pelo campo "Código de 6 dígitos" (o mesmo do console: mono, 24 px ou mais, `inputmode="numeric"`, `autocomplete="one-time-code"`, envio sozinho ao completar 6 dígitos, sem envio duplo), com o link "Usar um código de recuperação" que troca o campo por um de texto
28. IF `POST /api/auth/codigo` responde `401` "Sua entrada expirou. Entre de novo." THEN the system SHALL voltar ao formulário de CPF e senha com esse aviso

**Independent test:** login de um usuário com 2FA: a primeira resposta não abre sessão (`GET /api/auth/me` = 401); o código abre.

### S4: Trocar e criar a senha com o segundo fator (P1)

**Acceptance Criteria**

29. WHILE o usuário tem 2FA, IF `POST /api/auth/senha` vem sem `codigo` válido THEN the system SHALL responder `400` com `errors.codigo` "Informe o código do aplicativo." e não trocar a senha
30. WHEN `POST /api/auth/senha` troca a senha THEN the system SHALL incrementar `versao_sessao`, regravar o cookie da sessão atual com a versão nova e responder `204`, de modo que as outras sessões do usuário recebam `401` na próxima requisição e a atual continue
31. WHILE o usuário tem 2FA, IF `POST /api/auth/definir-senha` vem sem `codigo` válido (do aplicativo ou de recuperação) THEN the system SHALL responder `400` com `errors.codigo` "Informe o código do aplicativo." e manter o link válido
32. WHEN `POST /api/auth/definir-senha` define a senha THEN the system SHALL incrementar `versao_sessao`
33. WHILE o usuário tem 2FA, the Trocar senha screen SHALL mostrar o campo "Código do aplicativo" depois de "Nova senha"
34. WHEN a tela Criar senha recebe `400` com `errors.codigo` THEN the system SHALL mostrar o campo "Código do aplicativo" com o erro e manter a nova senha digitada

**Independent test:** duas sessões do mesmo usuário; trocar a senha na primeira com o código; a segunda recebe `401`, a primeira segue.

### S5: O gestor redefine o 2FA de quem perdeu o aparelho (P2)

**Acceptance Criteria**

35. WHEN quem tem `usuarios.gerenciar` chama `POST /api/admin/usuarios/{id}/redefinir-2fa` para um usuário com 2FA THEN the system SHALL apagar o segredo e os códigos de recuperação, incrementar `versao_sessao` e responder `204`
36. IF o usuário não tem 2FA THEN the system SHALL responder `409` "Este usuário não usa a verificação em 2 etapas."
37. IF quem chama não tem `usuarios.gerenciar` THEN the system SHALL responder `403`; IF o `id` não é da instituição THEN `404`
38. WHEN a lista de Usuários mostra um usuário com 2FA THEN the system SHALL mostrar a ação "Redefinir verificação em 2 etapas", que pede confirmação ("O usuário vai entrar só com a senha até ativar de novo.") antes de chamar a rota

**Independent test:** gestor redefine; o usuário entra só com a senha.

### S6: Telas no celular (P1)

**Acceptance Criteria**

39. WHEN a etapa do código e a ativação abrem em 360×780 THEN the system SHALL mostrar sem rolagem horizontal o campo do código e o botão principal, e o QR com pelo menos 200 px de lado
40. WHEN o campo do código recebe foco com a área visível reduzida a 360×420 (teclado aberto) THEN the system SHALL manter o campo e a mensagem de erro dentro da área visível
41. WHEN a etapa do código e a lista dos 10 códigos abrem em 844×390 THEN the system SHALL não ter rolagem horizontal, e o campo do código SHALL ficar visível sem rolar
42. The system SHALL dar a "Usar um código de recuperação", "Copiar", "Baixar .txt", "Já guardei" e à linha de Conta um alvo de toque de pelo menos 44 px de altura

**Independent test:** Playwright em 360×780, 360×420 e 844×390 com a API simulada.

## Out of scope

| Excluded | Why |
| --- | --- |
| 2FA obrigatório para algum tipo de usuário | o pedido é permitir; tornar obrigatório é decisão de política da instituição e pede um parâmetro por tipo (Assumptions) |
| SMS ou e-mail como segundo fator | o NIST 800-63B restringe SMS, e o e-mail é o mesmo canal do link de senha, então não protege o "esqueci a senha". O TOTP já existe no código |
| passkeys / WebAuthn | biblioteca nova e outro fluxo de cadastro; o padrão pedido é o mais comum, o aplicativo autenticador |
| "lembrar este aparelho por 30 dias" | com a sessão de 8 h no máximo, o código seria pedido a cada login de qualquer forma; lembrar aparelho é outro estado guardado |
| lista de sessões abertas e "sair deste aparelho" | a versão da sessão cobre "sair de todos" ao trocar a senha; listar sessões pede tabela de sessões |
| gerar códigos de recuperação novos sem desativar | desativar e ativar de novo gera 10 novos |
| registro de auditoria da instituição para a redefinição pelo gestor | a instituição não tem tabela de auditoria hoje (só a plataforma, AD-073) |
| 2FA no login por Moodle LTI | ver Assumptions |
| mudar o 2FA do console da plataforma | já existe e não muda; só o `Totp` troca de pasta |

## Assumptions

| Assumption | Chosen default | Rationale | Confirmed? |
| --- | --- | --- | --- |
| 2FA opcional ou obrigatório | opcional para todo usuário de instituição, ligado por ele mesmo em Conta | "permitindo 2 fatores" no pedido; obrigar exigiria decidir para quem e como fica o aluno sem celular | n |
| fator escolhido | aplicativo autenticador TOTP + 10 códigos de recuperação de uso único | é o padrão do mercado (Google, Microsoft, GitHub) e o que o NIST e o OWASP recomendam entre os fatores comuns; o código já existe no console | n |
| login pelo Moodle LTI com 2FA ativo | entra sem pedir o código | o LTI só aceita alunos (`LancamentoMoodle.cs`, `use-senha`) e a identidade vem do Moodle, que já autenticou; pedir o código abriria uma etapa nova dentro da janela do Moodle | n |
| identificação no aplicativo | `Esclari:{CPF mascarado}` na URI (ex.: `Esclari:***.456.789-**`) | o e-mail pode estar vazio; o CPF inteiro no celular é dado pessoal à toa | n |
| sessões abertas no deploy | todos entram de novo uma vez | rejeitar cookie sem `inicio` é o único jeito de aplicar o teto de 8 h a quem já está logado | n |
| trocar a senha temporária obrigatória (`DeveTrocarSenha`) | também incrementa `versao_sessao` e pede código se houver 2FA | é a mesma rota `POST /api/auth/senha`; um usuário com senha temporária normalmente ainda não ativou 2FA | n |
| sessão de 1 h sem uso e 8 h de teto | constantes no código, iguais para toda instituição | decisão do dono em 25/11 ("1h sem uso + teto 8h"); torná-las parâmetro por instituição (AD-075) ninguém pediu | y |

**Open questions:** none - all resolved or logged above.

## Observable

| Surface | Decision | Landing |
| --- | --- | --- |
| screen `Login` etapa do código | empty state | AC 27 (campo vazio com foco) |
| screen `Login` etapa do código | loading state | AC 27 (sem envio duplo enquanto pendente, como o console) |
| screen `Login` etapa do código | error state | AC 23, AC 24, AC 25, AC 28 |
| screen `Login` etapa do código | unauthorised state | AC 28 (etapa vencida volta ao formulário) |
| screen `Login` etapa do código | density and ordering | n/a - um campo e um link |
| screen `Login` etapa do código | destructive action confirms | n/a - nada é apagado |
| screen `Conta` / ativação | empty, loading, error | AC 16, AC 17, AC 10, AC 11 |
| screen `Conta` / ativação | unauthorised state | AC 6 (sessão vencida vai ao Login) |
| screen `Conta` / ativação | destructive action confirms | AC 13 (desativar pede senha e código, que valem como confirmação) |
| screen `Conta` / códigos | ordering | AC 18 (10 códigos na ordem gerada) |
| screen `Trocar senha`, `Criar senha` | error state | AC 29, AC 31, AC 33, AC 34 |
| screen `Usuários` | destructive action confirms | AC 38 |
| telas novas celular 360×780 | layout | AC 39 |
| telas novas celular deitado 844×390 | layout | AC 41 |
| telas novas teclado aberto | layout | AC 40 |
| telas novas toque | alvos | AC 42 |
| API `POST /api/auth/codigo`, `/2fa*`, `/senha`, `/definir-senha`, `/admin/usuarios/{id}/redefinir-2fa` | error shape and codes | ProblemDetails com `errors.<campo>` (AC 10, 11, 14, 25, 29, 31), `401` (AC 21, 23, 24), `409` (AC 8, 36), `403`/`404` (AC 37) |
| API todas as rotas novas | who may call | AC 7-14 (sessão do próprio usuário), AC 19-24 (anônima com etapa), AC 37 (`usuarios.gerenciar`) |
| API todas as rotas novas | rate limits | AC 26 |
| API todas as rotas novas | versioning | n/a - a API não versiona rotas |
| documento códigos de recuperação | estrutura, tom, o que fazer depois | AC 18 (aviso e "Já guardei"); o `.txt` tem o nome da instituição, a data e os 10 códigos |

### As nove dimensões (resumo; o registro com checks vai em `checks.md` `## Swept`)

| Dimension | Landing |
| --- | --- |
| Validation and bounds | AC 25, AC 10, AC 11, AC 29 |
| Failure and partial failure | AC 10, AC 11 (nada gravado quando falha); AC 24 (etapa vencida) |
| Idempotency, retry, duplicates | AC 21, AC 23 (código e passo não valem duas vezes); AC 8 (ativar duas vezes = 409) |
| Authorization and rate limits | AC 26, AC 37, AC 19 (sem sessão antes do código) |
| Concurrency and ordering | AC 21: dois envios do mesmo código; o passo gravado é conferido e atualizado na mesma transação, e o segundo vê o passo já usado. Para o código de recuperação, o `UPDATE ... WHERE usado_em IS NULL` decide quem ganha (AC 23) |
| Data lifecycle | AC 13, AC 35 (apagam segredo e códigos); AC 22 (código usado fica com `usado_em`) |
| External-dependency failure | n/a - o TOTP é calculado localmente; não há serviço externo. O relógio do celular fora de ±30 s cai no AC 11 |
| State transitions | sem 2FA -> ativo (AC 9) -> sem 2FA (AC 13, AC 35); sessão válida -> encerrada (AC 2, AC 3, AC 5) |
| Observability | n/a - o produto não tem log de segurança da instituição hoje; o `429` sai pelo limitador existente (Out of scope: auditoria) |

## Sources

- Pedido do dono, 25/11/2026: "melhorar processo de troca de senha permitindo 2 fatores, usar o padrão do mercado"; "deixar sessões de uma hora por acesso"
- Decisão do dono, 25/11/2026: sessão de 1 h sem uso com teto de 8 h, no modelo do console (`SessaoDaPlataforma.cs`)
- NIST SP 800-63B (autenticadores OTP, reautenticação por inatividade e por tempo máximo; SMS restrito) - https://pages.nist.gov/800-63-4/sp800-63b.html
- OWASP ASVS 4.0.3, V3.3.3 (opção de encerrar as outras sessões depois de trocar a senha) e V2.5/V2.8 (recuperação e OTP) - https://owasp.org/www-project-application-security-verification-standard/ ; OWASP Multifactor Authentication Cheat Sheet (códigos de recuperação, pedir o fator ao trocar a senha) - https://cheatsheetseries.owasp.org/cheatsheets/Multifactor_Authentication_Cheat_Sheet.html
