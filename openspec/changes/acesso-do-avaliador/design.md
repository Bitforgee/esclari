## Flow

Login (web) lê `demonstracao` de `GET /api/instituicoes/{slug}` > botão > `POST /api/auth/demonstracao` > o handler confere a lista, acha o usuário pelo e-mail do perfil, emite o mesmo cookie do login > `telaInicial`.

## Surface

| Rota | Entrada | Saída |
|---|---|---|
| `POST /api/auth/demonstracao` (anônima, limite `auth`) | `{ "instituicao": "apresentacao", "perfil": "aluno" }`; perfis `aluno`, `lider`, `gestor` | `200` com `Login.Resposta` e cookie; `400` perfil desconhecido; `404` instituição fora da lista, usuário ausente ou inativo |
| `GET /api/instituicoes/{slug}` | igual | ganha `demonstracao: boolean` |

## Landing

- Configuração em `appsettings.json`: `"Demonstracao": { "Instituicoes": ["apresentacao"] }`. Alternativa rejeitada: variável no compose do servidor, que exige editar arquivo em produção.
- E-mails fixos por perfil: `aluno@avaliador.invalid`, `lider@avaliador.invalid`, `gestor@avaliador.invalid`. Alternativa rejeitada: coluna em `usuario`, que pede migration para algo provisório.
- `EnviadorSmtp.Enviar` retorna sem enviar quando a instituição está na lista. Alternativa rejeitada: deixar o SMTP recusar, que gera retentativas e devoluções na conta real.

## Impact

`Acesso/EntrarNaDemonstracao.cs` (novo), `AcessoExtensoes.cs`, `VerInstituicao.cs`, `EnviadorSmtp.cs`, `appsettings.json`, `web/src/acesso/Acesso.tsx`, `web/src/aparencia`, `ArquiteturaTests` (contagem da fatia Acesso).

## Relations

Reusa `CookieDeSessao.Principal`, `Login.Resposta.De` e `telaInicial`. Na construção, registrar a decisão como próximo `AD-NNN`.
