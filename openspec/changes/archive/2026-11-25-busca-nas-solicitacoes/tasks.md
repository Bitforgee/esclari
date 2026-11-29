# Checks: busca-nas-solicitacoes

Profile: ui
Plan: `.specs/features/busca-nas-solicitacoes/plan.md`

## Intent

Base `7d24b32`. Plano aprovado pelo dono em 25/11 (AD-084). Só tela: nenhuma rota muda.

## Checks

**C1** - Campo "Buscar por número ou título" e seletor "Situação" com Todas, Em andamento, Aguardando você, Encerradas (AC 1)
Proof: `npm --prefix web test -- buscaSolicitacoes` exit 0

**C2** - Sem solicitações só o vazio de hoje, sem campo nem seletor (AC 2)
Proof: `npm --prefix web test -- buscaSolicitacoes` exit 0

**C3** - Filtra por título e por número sem maiúsculas nem acentos, com o texto aparado, sem nova chamada à API (AC 3, 5)
Proof: `npm --prefix web test -- buscaSolicitacoes` exit 0

**C4** - A situação agrupa os estados e combina com o texto (AC 4)
Proof: `npm --prefix web test -- buscaSolicitacoes` exit 0

**C5** - Sem resultado: "Nenhuma solicitação encontrada." e "Limpar busca" esvazia texto e situação (AC 6)
Proof: `npm --prefix web test -- buscaSolicitacoes` exit 0

**C6** - `?q=` e `?situacao=` aplicam o filtro ao abrir; valor inválido vira Todas (AC 7, 8)
Proof: `npm --prefix web test -- buscaSolicitacoes` exit 0

**C7** - O filtro volta ao primeiro lote de 50 (AC 9)
Proof: `npm --prefix web test -- buscaSolicitacoes` exit 0

**C8** - Fila e Todos os chamados mantêm "Buscar por número, título ou aluno" (AC 10)
Proof: `npm --prefix web test -- filtros`

**C9** - Celular 360×780, 360×420, 844×390 e alvos de 44 px (AC 11–14)
Proof: e2e Playwright (não rodado: sem a API de pé neste ciclo)

## Coverage

| Set (size) | Member -> proof | Unproven |
| --- | --- | --- |
| valores do filtro de situação, 4 opções + inválido (5) | Todas C5 · Em andamento C4 · Aguardando você C4 · Encerradas C4 · inválido C6 | - |
| estados -> situação (5) | `ABERTO` C4 · `EM_ATENDIMENTO` C4 · `AGUARDANDO_ALUNO` C4 · `RESOLVIDO` C4 · `FECHADO` C4 | - |
| `?q=` e `?situacao=` na URL, AC 7: abrir, gravar com `replace`, voltar do detalhe (3) | abrir C6 | gravar com `replace` (nenhum check afirma) · voltar do detalhe (nenhum check afirma) |
| gatilhos que não chamam a API, AC 5: digitar, trocar a situação (2) | digitar C3 | trocar a situação (C4 não afirma nem conta chamadas) |
| espera de 300 ms, AC 3 (1) | 300 ms nesta tela: nenhum check o cita | 300 ms nesta tela |
| viewports e toque, AC 11-14 (4) | 360×780 C9 · 360×420 C9 · 844×390 C9 · 44 px C9 | os 4: a prova do C9 é e2e não rodado e nenhum spec existe |

- Surface, Landing e Relations: `None` no plano, então não há status de rota, door nem entidade para cobrir.

Nota: voltar do detalhe mostra o mesmo filtro porque `?q=` e `?situacao=` ficam na URL com `replace` (AC 7); não há teste de ida e volta pelo roteador.

## Swept

- validation: C3, C6
- failure modes: existing - `ErroDe` da lista
- idempotency: n/a - leitura sem efeito
- authorization: n/a - a rota já devolve só as do próprio aluno; nada novo é chamado (AC 5)
- concurrency: n/a - filtro síncrono sobre dados já carregados; o último texto vence
- data lifecycle: C6
- dependency failure: existing - `ErroDe`
- state transitions: n/a - sem estado persistido
- observability: n/a - mudança só de tela
