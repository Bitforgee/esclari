# Verificação independente: acesso-do-avaliador

Feita por agente novo (`spec-reviewer`), sem o contexto de quem construiu. Rodada 1 em `9f136a4..37d0c86`, rodada 2 escopada a `d770e48` (só `DemonstracaoTests.cs`).

| Tarefa | Resultado | Saída |
|---|---|---|
| 1.1 | PASS na rodada 2 (FAIL na 1: o teste não distinguia aluno de líder) | filtro `DemonstracaoTests`: 11 de 11 |
| 1.2 | PASS | mesmo filtro |
| 1.3 | PASS | mesmo filtro |
| 1.4 | PASS | mesmo filtro |
| 2.1 | PASS | `demonstracao.test.tsx`: 6 de 6 |
| 3.1 | PASS | build com 0 erros; API 1766 de 1766; `tsc` 0; web 1552 de 1552 (rodada 1) |

Falhas injetadas: 9 na API e 3 no web. Na rodada 1 escaparam 3 (e-mails de aluno e líder trocados, `IgnoreQueryFilters` na busca do usuário, instituição inativa aceita); na rodada 2 as 3 foram pegas. Nenhuma asserção existente enfraquecida.

## Riscos apontados e ainda abertos

1. O gestor de demonstração pode trocar o e-mail ou pôr senha temporária num dos três perfis, e o botão dele para de funcionar até a instituição ser refeita.
2. O limite de mensagens é por usuário; um visitante pode criar usuários e gastar mais da chave de IA da plataforma.
3. O gestor de demonstração pode configurar URLs de saída (Moodle, push), inclusive um redirecionamento a partir do domínio.
4. Cinco entradas por minuto por IP: numa rede compartilhada pode aparecer 429.
