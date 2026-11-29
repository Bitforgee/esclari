# Checks: cliques-repetidos

Profile: ui
Plan: `.specs/features/cliques-repetidos/plan.md`

## Intent

Base `a22fe17`. Plano aprovado pelo dono em 25/11 (AD-082).

## Checks

**C1** - `Confirmar` chama `confirmar` uma vez no `dblClick`; pendente mostra `disabled` e `aria-busy` (AC 1, 2)
Proof: `npm --prefix web test -- cliquesRepetidos` exit 0

**C2** - Duplo clique no confirmar de "Assumir" manda 1 `POST /assumir` (AC 3)
Proof: `npm --prefix web test -- cliquesRepetidos` exit 0

**C3** - Duplo clique em "Falar com atendente" (transferência) manda 1 `POST` (AC 4, 5)
Proof: `npm --prefix web test -- transferencia` exit 0

**C4** - `429` mostra "Muitas ações seguidas. Aguarde um minuto e tente de novo." e libera o botão (AC 17)
Proof: `npm --prefix web test -- cliquesRepetidos` exit 0

**C5** - Segundo `POST /transferir` devolve `200` com o mesmo `numero`, `estado`, `setor`, `prazoPrimeiraRespostaHoras` (AC 9)
Proof: `dotnet test Esclari.Api.Tests --filter "FullyQualifiedName~CliquesRepetidosTests"` exit 0

**C6** - Dois `POST /transferir` em paralelo: `200` e `201`, um chamado (AC 10)
Proof: `dotnet test Esclari.Api.Tests --filter "FullyQualifiedName~TransferenciaTests.Transferencia_dupla_um_chamado_201_e_200"` exit 0

**C7** - Conversa encerrada sem chamado: `409` "Esta conversa já foi encerrada." (AC 11)
Proof: `dotnet test Esclari.Api.Tests --filter "FullyQualifiedName~CliquesRepetidosTests"` exit 0

**C8** - Mesmo aluno e descrição aparada em ≤ 120 s: `200` e mesmo chamado; outra descrição ou depois de 120 s: `201` (AC 12, 13)
Proof: `dotnet test Esclari.Api.Tests --filter "FullyQualifiedName~CliquesRepetidosTests"` exit 0

**C9** - `Limites:AcoesPorMinuto=2`: 3ª ação do mesmo usuário `429`, outro usuário não (AC 14–16)
Proof: `dotnet test Esclari.Api.Tests --filter "FullyQualifiedName~AcoesComLimiteTests"` exit 0

**C10** - rotas de ação e `transferir` com `limite=acoes` (AC Landing 1)
Proof: `dotnet test Esclari.Api.Tests --filter "FullyQualifiedName~RetratoTests.Tabela_de_rotas_sem_regras_e_com_as_rotas_do_plano"` exit 0

**C11** - 360×780 com dois toques manda um pedido (AC 18)
Proof: e2e Playwright (não rodado: sem a API de pé neste ciclo)

**C12** - Lista dos botões de gravação fora de `ui/` sem `BotaoAcao` (AC 8)
Proof: auditoria manual pendente

## Coverage

| Set (size) | Member -> proof | Unproven |
| --- | --- | --- |
| `POST /api/conversas/{id}/transferir` statuses (6) | 201 C5/C6 · 200 C5/C6 · 409 C7 · 429 C10 (política `acoes`) + C9 (mesma política em `/assumir`) · 400 sem check · 404 sem check | 400, 404 (pré-existentes, nenhum check aqui) |
| `POST /api/atendimento-direto` statuses (5) | 201 C8 · 200 C8 · 429 C10 (`limite=mensagens` na tabela de rotas) · 400 sem check · 403 sem check | 400, 403 (pré-existentes, nenhum check aqui) |
| `POST /api/chamados/{numero}/mensagens` e demais rotas de ação, 429 (10) | `/mensagens` C10 · `/assumir` C10 + C9 · `/resolver` C10 · `/confirmar` C10 · `/rejeitar` C10 · `/cancelar` C10 · `/encaminhar` C10 · `/reclassificar` C10 · `/duplicado` C10 · `/subir` C10 | - |
| Landing doors (3) | door 1 C9/C10 · door 2 C5/C6/C8 · door 3 (trava `useRef` antes de `mutate`) sem check | door 3 |
| Critérios S1 (8) | AC 1 C1 · AC 2 C1 · AC 3 C2 · AC 7 C4 (só o erro 429) · AC 4 sem check (a prova de transferência clica "Falar com atendente", não "Confirmar transferência") · AC 5 sem check · AC 6 sem check · AC 8 C12 (auditoria pendente) | AC 4, AC 5, AC 6, AC 8 |
| Critérios S2 (5) | AC 9 C5 · AC 10 C6 · AC 11 C7 · AC 12 C8 · AC 13 C8 | - |
| Critérios S3 (4) | AC 14 C9 (429 e ProblemDetails, sem asserção de "sem executar a ação") · AC 15 C9 · AC 16 C9 (só o override para 2) · AC 17 C4 | AC 14 "sem executar a ação", AC 16 padrão 30 |
| Critério S4 (1) | AC 18 C11 (e2e não rodado) | AC 18 |
| AC 2 estado pendente (3) | `disabled` C1 · `aria-busy` C1 · rótulo no gerúndio C1 (o teste busca `/Apagando/`, a afirmação do C1 não o nomeia) | - |
| AC 3 ações nomeadas (3) | "Assumir" C2 · "Resolver" sem check · "Enviar" sem check | "Resolver", "Enviar" |
| AC 6 botões (2) | "Confirmar transferência" sem check · "Reenviar" sem check | "Confirmar transferência", "Reenviar" |
| AC 9 campos do corpo (4) | `numero` C5 · `estado` C5 · `setor` C5 · `prazoPrimeiraRespostaHoras` C5 | - |
| AC 13 casos de chamado novo (2) | outra descrição C8 · mesma depois de 120 s C8 | - |
| AC 17 efeitos do 429 (2) | aviso com o texto C4 · botão liberado C4 | - |

- Relations: nenhuma entidade nova no plano, sem linha.
- Claims naming a status code, route or response shape: C5, C6, C7, C8, C9, C10 - cada um com prova na rota HTTP

## Swept

- validation: C9
- failure modes: C4
- idempotency: C5, C6, C8
- authorization: C9
- concurrency: C1, C2, C6
- data lifecycle: n/a - nenhum dado novo
- dependency failure: n/a - nenhuma dependência nova
- state transitions: C7
- observability: n/a - o `429` já sai pelo limitador; nenhuma métrica nova
