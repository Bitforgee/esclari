# Checks: cliques-repetidos

Base `a22fe17`. Plano aprovado pelo dono em 25/11 (AD-082).

| # | AC | Afirmação observável | Prova |
|---|---|---|---|
| C1 | 1, 2 | `Confirmar` chama `confirmar` uma vez no `dblClick`; pendente mostra `disabled` e `aria-busy` | `npm --prefix web test -- cliquesRepetidos` exit 0 |
| C2 | 3 | Duplo clique no confirmar de "Assumir" manda 1 `POST /assumir` | idem |
| C3 | 4, 5 | Duplo clique em "Falar com atendente" (transferência) manda 1 `POST` | `npm --prefix web test -- transferencia` exit 0 |
| C4 | 17 | `429` mostra "Muitas ações seguidas. Aguarde um minuto e tente de novo." e libera o botão | `cliquesRepetidos` |
| C5 | 9 | Segundo `POST /transferir` devolve `200` com o mesmo `numero`, `estado`, `setor`, `prazoPrimeiraRespostaHoras` | `dotnet test Esclari.Api.Tests --filter "FullyQualifiedName~CliquesRepetidosTests"` exit 0 |
| C6 | 10 | Dois `POST /transferir` em paralelo: `200` e `201`, um chamado | `TransferenciaTests.Transferencia_dupla_um_chamado_201_e_200` |
| C7 | 11 | Conversa encerrada sem chamado: `409` "Esta conversa já foi encerrada." | `CliquesRepetidosTests` |
| C8 | 12, 13 | Mesmo aluno e descrição aparada em ≤ 120 s: `200` e mesmo chamado; outra descrição ou depois de 120 s: `201` | `CliquesRepetidosTests` |
| C9 | 14–16 | `Limites:AcoesPorMinuto=2`: 3ª ação do mesmo usuário `429`, outro usuário não | `AcoesComLimiteTests` |
| C10 | Landing 1 | rotas de ação e `transferir` com `limite=acoes` | `RetratoTests.Tabela_de_rotas_sem_regras_e_com_as_rotas_do_plano` |
| C11 | 18 | 360×780 com dois toques manda um pedido | e2e Playwright (não rodado: sem a API de pé neste ciclo) |
| C12 | 8 | Lista dos botões de gravação fora de `ui/` sem `BotaoAcao` | auditoria manual pendente |
