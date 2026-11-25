# Checks: busca-nas-solicitacoes

Base `7d24b32`. Plano aprovado pelo dono em 25/11 (AD-084). Só tela: nenhuma rota muda.

| # | AC | Afirmação observável | Prova |
|---|---|---|---|
| C1 | 1 | Campo "Buscar por número ou título" e seletor "Situação" com Todas, Em andamento, Aguardando você, Encerradas | `npm --prefix web test -- buscaSolicitacoes` exit 0 |
| C2 | 2 | Sem solicitações só o vazio de hoje, sem campo nem seletor | idem |
| C3 | 3, 5 | Filtra por título e por número sem maiúsculas nem acentos, com o texto aparado, sem nova chamada à API | idem |
| C4 | 4 | A situação agrupa os estados e combina com o texto | idem |
| C5 | 6 | Sem resultado: "Nenhuma solicitação encontrada." e "Limpar busca" esvazia texto e situação | idem |
| C6 | 7, 8 | `?q=` e `?situacao=` aplicam o filtro ao abrir; valor inválido vira Todas | idem |
| C7 | 9 | O filtro volta ao primeiro lote de 50 | idem |
| C8 | 10 | Fila e Todos os chamados mantêm "Buscar por número, título ou aluno" | `npm --prefix web test -- filtros` |
| C9 | 11–14 | Celular 360×780, 360×420, 844×390 e alvos de 44 px | e2e Playwright (não rodado: sem a API de pé neste ciclo) |

Nota: voltar do detalhe mostra o mesmo filtro porque `?q=` e `?situacao=` ficam na URL com `replace` (AC 7); não há teste de ida e volta pelo roteador.
