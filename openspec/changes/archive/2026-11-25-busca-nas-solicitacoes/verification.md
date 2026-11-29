# Busca em Minhas solicitações verification

**Verdict**: FAIL
**Profile**: ui
**Diff range**: 7d24b32..64cf1b4 (provas rodadas no HEAD 1ef9ad5)
**Round**: 1 - full
**Verifier**: independent sub-agent (author != verifier)

O `checks.md` foi aprovado sem a linha `Profile:`. O perfil `ui` vem do `plan.md` ("Profile `ui` (feature com tela)") e a tela confirma.

## Binding sources

O plano não marca nenhuma fonte como binding. Comparei com as decisões concretas que ele mesmo toma: os ACs 1 a 14, o Impact (grupos de situação) e o Landing (nada de rota nova, AD-066 fechado aos alunos).

| Source | Opened | Contradiction | Uncovered |
| --- | --- | --- | --- |
| `plan.md` ACs 1-14 e Impact (`situação`) | yes - `.specs/features/busca-nas-solicitacoes/plan.md` | none: rótulos, opções, mapeamento de estados e frase de vazio do código batem com o plano (`web/src/chamados/Chamados.tsx:119-123`, `:147-156`, `:180-187`) | arranjo sem check: AC 1 "acima da lista" (nenhuma asserção de ordem campo/seletor antes da tabela); AC 11 "empilhados, cada um com a largura toda" e AC 13 "na mesma linha" (só C9, sem prova) |
| `plan.md` Landing / AD-066 (sem escopo `minhas` em `/api/chamados/busca`) | yes - diff `7d24b32..64cf1b4` | none: o diff só toca `web/` (6 arquivos, nenhum em `Esclari.Api/`) | - |
| `.specs/prompt-mobile-first.md` seção 5 (linhas do `## Observable`) | yes - as quatro linhas existem no plano (360×780, 844×390, teclado aberto, toque) | none | as quatro só têm C9, que não tem teste (ver Checks) |

## Checks

| Check | Claim | Proof run | Evidence | Result |
| --- | --- | --- | --- | --- |
| C1 | campo "Buscar por número ou título" e seletor "Situação" com Todas, Em andamento, Aguardando você, Encerradas | `npm --prefix web test -- src/chamados/buscaSolicitacoes.test.tsx ... --reporter=verbose` exit 0; "mostra campo e seletor com as quatro opções" ✓ | `web/src/chamados/buscaSolicitacoes.test.tsx:36` - `expect(opcoes).toEqual(['Todas', 'Em andamento', 'Aguardando você', 'Encerradas'])`; `:37` - `toHaveAttribute('placeholder', 'Buscar por número ou título')`; o nome acessível vem de `:24` `findByRole('searchbox', { name: 'Buscar por número ou título' })` | PASS |
| C2 | sem solicitações só o vazio de hoje, sem campo nem seletor | mesma invocação; "sem solicitações só mostra o vazio de hoje..." ✓ | `buscaSolicitacoes.test.tsx:43-46` - `findByText('Nenhuma solicitação')`, `getByRole('link', { name: 'Falar com o assistente' })`, `queryByRole('searchbox')).not.toBeInTheDocument()`, `queryByLabelText('Situação')).not.toBeInTheDocument()` | PASS |
| C3 | filtra por título e número sem maiúsculas nem acentos, texto aparado, sem nova chamada à API | mesma invocação; "filtra por título sem maiúsculas nem acentos e por número..." ✓ | `buscaSolicitacoes.test.tsx:53` - `'BOLETO'` -> `toEqual(['ESC-000123', 'ESC-000125', 'ESC-000127'])`; `:56` - `'declaracao de matricula'` -> `['ESC-000124']`; `:59` - `'  000126  '` -> `['ESC-000126']`; `:61` - `chamadas.filter((c) => c.url === MEUS)).toHaveLength(1)` | PASS |
| C4 | a situação agrupa os estados e combina com o texto | mesma invocação; "a situação agrupa estados e combina com o texto" ✓ | `buscaSolicitacoes.test.tsx:69` - Em andamento -> `['ESC-000123', 'ESC-000124']`; `:71` - Aguardando você -> `['ESC-000125']`; `:73` - Encerradas -> `['ESC-000126', 'ESC-000127']`; `:76` - + `boleto` -> `['ESC-000127']` | PASS |
| C5 | sem resultado: "Nenhuma solicitação encontrada." e "Limpar busca" esvazia texto e situação | mesma invocação; "sem resultado mostra a frase e \"Limpar busca\" volta a tudo" ✓ | `buscaSolicitacoes.test.tsx:84` - `findByText('Nenhuma solicitação encontrada.')`; `:87-89` - `numeros()).toHaveLength(5)`, `campo()).toHaveValue('')`, `situacao()).toHaveValue('')` | PASS |
| C6 | `?q=` e `?situacao=` aplicam o filtro ao abrir; valor inválido vira Todas | mesma invocação; "o filtro vive na URL..." ✓ | `buscaSolicitacoes.test.tsx:95-97` - `?q=boleto&situacao=encerradas` -> `toEqual(['ESC-000127'])`, `toHaveValue('boleto')`, `toHaveValue('encerradas')`; `:101-102` - `?situacao=qualquer` -> `toHaveLength(5)`, `situacao()).toHaveValue('')` | PASS |
| C7 | o filtro volta ao primeiro lote de 50 | mesma invocação; "o filtro volta ao primeiro lote de 50 quando muda" ✓ | `buscaSolicitacoes.test.tsx:109` - `toHaveLength(100)` antes; `:113-114` - depois de digitar `toHaveLength(50)` e `getByRole('button', { name: 'Mostrar mais 50' })).toBeInTheDocument()` | PASS |
| C8 | Fila e Todos os chamados mantêm "Buscar por número, título ou aluno" | mesma invocação; `filtros.test.tsx` 15 testes ✓ (ex.: "busca 300 ms depois", "url inicial preenche"), `chamadosAdmin.test.tsx` "tela chamados com a barra e o painel da fila" ✓ | Fila: `web/src/chamados/filtros.test.tsx:18` - `findByRole('searchbox', { name: 'Buscar por número, título ou aluno' })`, usado em `:36`, `:45`, `:135`; Todos os chamados: `web/src/chamados/chamadosAdmin.test.tsx:50` - `getByRole('searchbox', { name: 'Buscar por número, título ou aluno' })).toBeInTheDocument()` (a prova do checks.md, `-- filtros`, só cobre a Fila; Todos os chamados está provado por `chamadosAdmin.test.tsx`) | PASS |
| C9 | celular 360×780, 360×420, 844×390 e alvos de 44 px | não rodado (e2e fica com o orquestrador) | PENDENTE E2E: nenhum teste e2e existe. `rg -n "Buscar por número ou título\|situacao-solicitacoes\|Situação'" web/e2e` volta vazio; os specs que abrem `/univag/solicitacoes` (`web/e2e/arranjo.spec.ts:290`, `:1059`, `web/e2e/guidelines.spec.ts:126`, `web/e2e/identidade.spec.ts:197`) medem linhas da lista, abertura do detalhe e `scroll-padding`, nunca o campo, o seletor ou "Limpar busca". A varredura genérica de alvos (`guidelines.spec.ts:153-182`, C72) roda só no Assistente | FAIL |

## Coverage

O `checks.md` não traz `## Coverage`; recalculei a partir do plano.

| Set (size) | Recomputed from | Member -> proof | Unproven |
| --- | --- | --- | --- |
| rotas do Surface (0) | `plan.md` `## Surface` = None; diff sem `Esclari.Api/` | - | - |
| valores do filtro de situação (4 + inválido) | `plan.md` AC 1 e AC 8 | Todas -> C5 `:89`, C6 `:102`; Em andamento -> C4 `:69`; Aguardando você -> C4 `:71`; Encerradas -> C4 `:73`, C6 `:95`; inválido -> C6 `:101-102` | - |
| estados -> situação (5) | `plan.md` Impact, linha `situação` | ABERTO `ESC-000123` e EM_ATENDIMENTO `ESC-000124` -> C4 `:69`; AGUARDANDO_ALUNO `ESC-000125` -> C4 `:71`; RESOLVIDO `ESC-000126` e FECHADO `ESC-000127` -> C4 `:73` | - |
| parâmetros da URL (q, situacao) x (abrir, gravar com `replace`, voltar do detalhe) | `plan.md` AC 7 | abrir -> C6 `:95-97`; gravar com `replace` -> sem asserção (o código usa `{ replace: true }` em `web/src/chamados/Chamados.tsx:138` e `web/src/urlDaTela.ts:14`, mas nenhum teste o verifica); voltar do detalhe -> sem teste (a própria nota do checks.md admite) | `replace` e ida e volta do detalhe |
| gatilhos que não chamam a API (AC 5: digitar, trocar a situação) | `plan.md` AC 5 | digitar -> C3 `:61`; trocar a situação -> o teste de C4 não conta chamadas | trocar a situação |
| espera de 300 ms (AC 3) | `plan.md` AC 3 | o componente compartilhado tem prova na Fila (`filtros.test.tsx:49-55`, "busca 300 ms depois"); nesta tela não há asserção de tempo e o C3 nem cita os 300 ms (lacuna de precisão no check) | 300 ms nesta tela |
| viewports e toque (4: 360×780, 360×420, 844×390, 44 px) | `plan.md` ACs 11-14 | C9 -> nenhum teste | os 4 |

## Test policy rows

O `checks.md` não tem seção `Test policy`. Vale a convenção do repositório (AGENTS.md: Vitest + Testing Library por tela, e2e em `web/e2e/`): as telas têm teste na fatia (`web/src/chamados/buscaSolicitacoes.test.tsx`), e o comportamento de layout no celular ficou sem o e2e que o próprio C9 pede.

## Faults injected

Worktree descartável em `HEAD`, junction para `web/node_modules`. A árvore real ficou com o mesmo `git status --porcelain` do começo; as linhas novas que aparecem são `verification.md` de outras features, escritos por verificadores rodando em paralelo.

| Mutation | Location | Killed |
| --- | --- | --- |
| `useMostrarMais(filtrados, chave)` -> `useMostrarMais(filtrados)` (o filtro não volta a 50) | `web/src/chamados/Chamados.tsx:173` | yes - "o filtro volta ao primeiro lote de 50 quando muda" falhou (1 failed, 6 passed) |
| `semAcento` sem `normalize('NFD')...` -> só `toLowerCase()` | `web/src/chamados/Chamados.tsx:125` | yes - "filtra por título sem maiúsculas nem acentos..." falhou (1 failed, 6 passed) |

## Findings

1. **C9 sem teste (ACs 11-14)**: nenhum e2e mede campo, seletor ou "Limpar busca" em 360×780, 360×420 ou 844×390, nem o alvo de 44 px. O check aprovado diz "não rodado".
2. **Defeito provável no AC 11 (lido no código, não visto no navegador)**: o `NativeSelect` envolve o `<select>` num `div` com `w-fit` (`web/src/ui/native-select.tsx:12`). Em `FiltroDasSolicitacoes`, o `className="w-full"` vai para o `<select>` e não para esse `div` (`web/src/chamados/Chamados.tsx:149`). Numa coluna flex, `w-fit` anula o esticamento, então em 360 px o seletor deve ficar só da largura do texto, e o AC 11 pede "cada um com a largura toda". A outra tela que usa o mesmo seletor resolve isso com `[&>[data-slot=native-select-wrapper]]:w-full` (`web/src/chamados/Busca.tsx:102`).
3. **Arranjo sem check**: nenhum check verifica a posição "acima da lista" (AC 1) nem empilhado ou na mesma linha (AC 11/13).
4. **AC 7 incompleto**: não há teste para o `replace` nem para a volta do detalhe.
5. **AC 5 parcial**: nenhum teste conta as chamadas à API depois de trocar a situação.
6. **Precisão**: o C3 não cita os 300 ms do AC 3. A prova do C8 (`-- filtros`) não cobre Todos os chamados; quem prova esse lado é `chamadosAdmin.test.tsx:50`.
7. **Formato do `checks.md`**: faltam `Profile:`, `## Coverage` e `## Swept` (o plano promete o `## Swept` no `checks.md`), e os checks estão em tabela em vez do formato da skill. Os checks aprovados ficaram como estão.

## Gate

`npm --prefix web test -- src/chamados/buscaSolicitacoes.test.tsx src/chamados/filtros.test.tsx src/chamados/textos.test.tsx src/chamados/chamadosAdmin.test.tsx --reporter=verbose` - 4 arquivos, 30 passed, 0 failed. Uma primeira rodada com o padrão solto `textos` também pegou `src/administracao/cadastros/textos.test.tsx > textos Cadastros`, que estourou o tempo de 5000 ms. Esse arquivo fica fora do diff desta feature.

## Lessons

- Seletor nativo do shadcn em coluna flex: o `w-full` precisa ir para o wrapper (`data-slot=native-select-wrapper`), não só para o `<select>`. Toda tela com "largura toda" no celular precisa de prova e2e da largura.
- Check de layout no celular com prova "não rodado" sai do Build sem prova; o e2e tem de existir antes do Verify.
