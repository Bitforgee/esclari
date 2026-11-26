# Rodapé do chat e cabeçalho de Instituições verification

**Verdict**: PASS
**Profile**: ui
**Diff range**: 635dd50..5768725
**Round**: 2 - scoped (all 8 checks re-proven at `5768725`; faults re-run on the surfaces of the fix and one new fault per area; binding sources carried from `cb4561e`, because the fix commit `5768725` only touches `web/e2e/rodape-do-chat.spec.ts` and `checks.md`)
**Verifier**: independent sub-agent, fresh context, did not write the code (author != verifier)

Os 8 checks passam em `5768725` com asserção localizada. Os dois mutantes que sobreviveram na rodada 1 agora morrem: F2 ("rola sempre") cai no C4 a 844×390 (`scrollY` 163 em vez de 0) e F12 (sem `pendente` nas dependências) cai no teste novo do indicador de digitação (19,5 px abaixo do topo do rodapé). As três falhas novas, uma por área (ícone de mão, título de Instituições, Handle do canvas a 100%), também morrem. Coverage sem membro sem prova e as duas linhas do `## Test policy` cumpridas.

O que mudou entre as rodadas: `git diff --stat cb4561e 5768725` mostra só `checks.md` (emenda E1, sem mudar o texto de C1-C8) e `web/e2e/rodape-do-chat.spec.ts` (+1 teste do C3, C4 também a 844×390). Nenhum código de produto mudou.

## Binding sources

Carried from `cb4561e` (rodada 1). A correção não tocou nenhuma tela nem o texto dos checks; a emenda E1 só acrescenta provas. Releitura feita só do AD-088 (`.specs/STATE.md:95`), sem mudança.

| Source | Opened | Contradiction | Uncovered |
| --- | --- | --- | --- |
| `chat-como-chatgpt/plan.md` AC 15 (botões na linha acima da caixa) | yes (rodada 1, linha 103 e porta 4 na linha 71) | none | - |
| `chat-como-chatgpt/plan.md` AC 16 (placeholder), emendado pelo AD-088 item 1 | yes (rodada 1, linha 104) | none | - |
| `chat-como-chatgpt/plan.md` AC 17 e porta 4 | yes (rodada 1, linhas 112 e 71) | none | - |
| `chat-como-chatgpt/plan.md` AC 37 (360×780) | yes (rodada 1, linha 153) | none | - |
| `instituicoes-plataforma/plan.md` Screens (título e botão à direita) | yes (rodada 1, linhas 81-100) | none | - |
| `ajustes-guidelines-web/plan.md` AC 9 e AC 10 | yes (rodada 1, linhas 94 e 102) | none | - |
| AD-042 e AD-088 em `.specs/STATE.md` | yes (AD-088 relido nesta rodada, linha 95) | none | - |

A enumeração por tela da rodada 1 (rodapé do Assistente, Instituições ≥ 768 px, Auditoria e detalhe) continua valendo. A observação do AC 37 ("Nova conversa" sai da tela numa conversa longa a 360×780, porque a página rola até o fim) segue em aberto para o dono e não conta no veredito.

## Checks

Verified at `5768725`. Build de HEAD regerado antes (`npm --prefix web run build`, exit 0), servido em 5182.

| Check | Claim | Proof run | Evidence | Result |
| --- | --- | --- | --- | --- |
| C1 | 360×780: dois botões na mesma fileira e mão com largura 0; 390×844: mão com 16 px | e2e em lote (ver Gate): `C1 a 360x780 ...` e `C1 a 390x844 ...` passed | `web/e2e/rodape-do-chat.spec.ts:29` - `expect(Math.abs(atendente.y - encerrar.y)).toBeLessThanOrEqual(1)`; `:30` - `expect(await larguraDaMao(page)).toBe(0)`; `:35` - `expect(await larguraDaMao(page)).toBe(16)` | PASS |
| C2 | placeholder "Pergunte à instituição…" e campo vazio com 44 px ±1 a 360×780 | e2e `C2 ...` passed; Vitest `textos Assistente` passed | `web/e2e/rodape-do-chat.spec.ts:41` - `toHaveAttribute('placeholder', 'Pergunte à instituição…')`; `:42` - `expect(Math.abs((await caixa(campo)).height - 44)).toBeLessThanOrEqual(1)`; `web/src/assistente/textos.test.tsx:81` - `expect(campo).toHaveAttribute('placeholder', 'Pergunte à instituição…')` | PASS |
| C3 | 360×740: base do último balão, do aviso "Falha no serviço." e (E1) do indicador de digitação no máximo 1 px abaixo do topo do rodapé | e2e `C3 ... resposta e o aviso de erro`, `C3 ... indicador de digitação de um envio com foto`, `arranjo` "erro abaixo do compositor", `guidelines` C72 360x780 e 390x844 - todos passed | `web/e2e/rodape-do-chat.spec.ts:49-51` - `expect.poll(... .is-assistant last bottom - rodape.y).toBeLessThanOrEqual(1)`; `:57` - `expect.poll(... aviso bottom - rodape.y).toBeLessThanOrEqual(1)`; `:87` - `expect.poll(... digitando bottom - rodape.y).toBeLessThanOrEqual(1)`, com as pré-condições `:74` `toHaveCount(0)` em "Isso resolveu?" e `:75` `scrollHeight > innerHeight` | PASS |
| C4 | sem mensagens, abre com `scrollY` 0 e o título das boas-vindas inteiro (360×780 e, pela E1, 844×390) | e2e `C4 ... 360x780` e `C4 ... 844x390` passed | `web/e2e/rodape-do-chat.spec.ts:91-94` - laço `[360, 780], [844, 390]`; `:99` - `expect(await page.evaluate(() => window.scrollY)).toBe(0)`; `:101-102` - `titulo.y >= 0`, `titulo.y + titulo.height <= altura` | PASS |
| C5 | 1440×900: um só h1 "Instituições", centro do botão na faixa do título, borda direita = tabela ±1, topo do botão ≤ 25 px da área | e2e `instituicoes` `C5 1440 px ...` e `1440 px: um só título ...` passed | `web/e2e/instituicoes.spec.ts:30` - `toHaveCount(1)`; `:34-35` - `centro >= titulo.y`, `centro <= titulo.y + titulo.height`; `:16` - heading level 1 `toHaveCount(1)`; `:20` - borda direita `toBeLessThanOrEqual(1)`; `:21` - `botao.y - area.y` `toBeLessThanOrEqual(24 + 1)` | PASS |
| C6 | Auditoria com um só h1 "Auditoria"; detalhe com h1 "Instituição" | Vitest `C6 auditoria tem um só título de nível 1` e `criar leva a implantacao ...` passed | `web/src/plataforma/menu.test.tsx:43` - `findByRole('heading', { name: 'Auditoria', level: 1 })`; `:44` - `getAllByRole('heading', { level: 1 })).toHaveLength(1)`; `web/src/plataforma/implantacao.test.tsx:53` - `getByRole('heading', { name: 'Instituição', level: 1 })` | PASS |
| C7 | C10 só a 390×844, com anexos de nomes curtos e longos, link sem cruzar o compositor | e2e `C10 celular 390x844` (curtos e longos) passed; nenhum C10 a 360×780 na saída | `web/e2e/ajustes.spec.ts:79` - `for (const [largura, altura] of [[390, 844]] as const)`; `:98` - `expect(cruza, ...).toBe(false)` | PASS |
| C8 | C9 afirma zoom máximo = 1 e Handle ≥ 44×44 nele | e2e `C9 o Handle mede 44 x 44 ...` passed | `web/e2e/ajustes.spec.ts:71` - `expect(maximo).toBe(1)`; `:72` - `expect(await medirAlcas(page), ...).toEqual([])` | PASS |

Todos os testes nomeados existem e aparecem um a um na saída (Gate). O teste novo do C3 e o C4 a 844×390 entraram no diff (`5768725`); as provas antigas reaproveitadas (`arranjo`, C72, `instituicoes` "1440 px", `implantacao`) mataram mutantes desta feature na rodada 1.

## Coverage

Recomputed at `5768725` for the two rows the fix touched; the others carried from `cb4561e` (the product code they are recomputed from did not change).

| Set (size) | Recomputed from | Member -> proof | Unproven |
| --- | --- | --- | --- |
| telas do Assistente medidas (3, mais 844×390 pela E1) | checks C1-C4 | 360×780 C1 C2 C4 · 390×844 C1 · 360×740 C3 · 844×390 C4 (`rodape-do-chat.spec.ts:93`) | - |
| gatilhos da rolagem até o fim (4) | dependências do efeito em `web/src/assistente/Assistente.tsx:456` (`quantas`, `pendente`, `erro`, `arquivos`) | `quantas` (resposta chega) C3 `:49` · `erro` C3 `:57` · `pendente` (indicador de digitação) C3 `:87`, matou F12 · `arquivos` C3 via `guidelines.spec.ts` C72 (matou F11 na rodada 1) | - |
| quando não rolar (1) | condição `quantas > 0` em `web/src/assistente/Assistente.tsx:455` | abertura sem mensagens C4 a 844×390 `:99`, matou F2 | - |
| largura do ícone de mão (2) | `max-[379px]:hidden` em `web/src/assistente/Assistente.tsx:280` | < 380 px C1 `:30` · ≥ 380 px C1 `:35`, matou F13 (limite em 399) | - |
| telas do console com título (3) | `web/src/plataforma/Plataforma.tsx:85` e `web/src/plataforma/Instituicoes.tsx:221` | Instituições C5 (matou F14) · Auditoria C6 · Instituição C6 | - |
| decisões do AD-088 (4) | AD-088 em `.specs/STATE.md:95` | placeholder C2 · ícone C1 · AC 10 só a 390 C7 · zoom 100% C8 (matou F15) | - |

## Test policy rows

Re-judged at `5768725` (the row "Layout e rolagem" was unmet in round 1).

| Row | Files it classifies | Required proof | Expectation met |
| --- | --- | --- | --- |
| Layout e rolagem (um caso por gatilho e o caso de não rolar) | `web/src/assistente/Assistente.tsx`, `web/src/plataforma/Plataforma.tsx`, `web/src/plataforma/Instituicoes.tsx` | e2e na tela medida: C1, C3, C4, C5, C7, C8 | yes - os 4 gatilhos têm caso (ver Coverage) e o caso de não rolar roda a 844×390, onde o mutante rola |
| Texto da interface | `web/src/assistente/Assistente.tsx` (placeholder) | Vitest `textos.test.tsx:81` com o texto literal | yes (carried from `cb4561e`; arquivo não mudou) |

## Faults injected

Verified at `5768725`. Isolamento: `git worktree add` com HEAD numa pasta de rascunho, `node_modules` por junção (removida com `rmdir` antes de `git worktree remove`), `vite build` no worktree servido por `vite preview --port 5184`, provas do repositório real rodadas com `E2E_URL=http://localhost:5184`. A árvore real nunca foi alterada: `git status --porcelain` igual ao baseline no fim, worktree removido, 5182 segue servindo o build de HEAD. F13, F14 e F15 rodaram num mesmo build, porque cada um cai numa tela e numa prova diferentes; cada prova falhou pela asserção do seu mutante.

| Mutation | Location | Killed |
| --- | --- | --- |
| F2 (re-run) rola sempre, também sem mensagens (`quantas > 0` -> `quantas >= 0`) | `web/src/assistente/Assistente.tsx:455` | yes - `C4 ... 844x390` (`Expected: 0, Received: 163`); o C4 a 360×780 passa, como na rodada 1 |
| F12 (re-run) efeito sem `pendente` nas dependências | `web/src/assistente/Assistente.tsx:456` | yes - `C3 ... indicador de digitação de um envio com foto` (`Expected: <= 1, Received: 19.49`); as outras provas do C3 e do C4 passaram |
| F13 (novo, S1) ícone de mão some até 399 px (`max-[379px]` -> `max-[399px]`) | `web/src/assistente/Assistente.tsx:280` | yes - `C1 a 390x844` (`Expected: 16, Received: 0`) |
| F14 (novo, S2) casca volta a pôr o h1 em Instituições (`titulo !== 'Instituições' &&` -> `true &&`), título duplicado | `web/src/plataforma/Plataforma.tsx:85` | yes - `C5 1440 px` e `1440 px: um só título` (`toHaveCount` `Expected: 1, Received: 2`) |
| F15 (novo, S3) Handle encolhe para 40 px a partir de 100% (`AlvoEmTela / zoom` -> `zoom >= 1 ? 40 : AlvoEmTela / zoom`) | `web/src/administracao/fluxos/NosDoCanvas.tsx:16` | yes - `C9` na asserção "zoom máximo 1" (`ajustes.spec.ts:72`) |

Os faults F1 e F3-F11 da rodada 1 não foram re-rodados: o código de produto sob eles não mudou depois de `cb4561e` (carried from `cb4561e`, todos killed).

## Findings

1. Os dois achados da rodada 1 estão fechados: F2 e F12 morrem, e a linha "Layout e rolagem" do `## Test policy` está cumprida.
2. Observação do AC 37 (carried, não conta no veredito): "Nova conversa" fica no fluxo da página e, com a rolagem até o fim, sai da tela numa conversa longa a 360×780. Decisão do dono.
3. Nota de teste (não bloqueia): o teste novo do C3 libera a rota retida (`liberar()`, `rodape-do-chat.spec.ts:88`) só depois da asserção; se a asserção falha, a rota fica presa até o fim do teste. Não afeta o resultado, porque o contexto do teste é descartado.

## Gate

`cd web && E2E_URL=http://localhost:5182 npx playwright test e2e/rodape-do-chat.spec.ts e2e/instituicoes.spec.ts e2e/ajustes.spec.ts e2e/arranjo.spec.ts e2e/guidelines.spec.ts -g "C1 |C2 |C3 |C4 |C5 |1440 px|C10 |C9 |erro abaixo do compositor|C72 todos os alvos" --reporter=list` - 16 passed, 0 failed, exit 0 (inclui, pelo filtro "C1 ", `guidelines` "C1 movimento reduzido")

`cd web && npx vitest run src/assistente/textos.test.tsx src/plataforma/menu.test.tsx src/plataforma/implantacao.test.tsx -t "textos Assistente|C6 |criar leva a implantacao"` - 3 passed, 9 skipped, 0 failed

## Rodada 1 (arquivada)

Relatório da rodada 1 (`635dd50..cb4561e`, FAIL), guardado sem mudança. Fica num bloco de texto para o `validate_verification.py` ler só a rodada atual.

```text
# Rodapé do chat e cabeçalho de Instituições verification

**Verdict**: FAIL
**Profile**: ui
**Diff range**: 635dd50..cb4561e
**Round**: 1 - full
**Verifier**: independent sub-agent (author != verifier)

Os 8 checks passam em HEAD com asserção localizada. O FAIL vem de dois pontos da rolagem do Assistente: (1) o mutante "rolar sempre, mesmo sem mensagens" sobrevive à prova do C4, porque a 360×780 a página aberta sem mensagens não tem o que rolar quando o efeito roda; (2) o gatilho "indicador de digitação" que o `## Coverage` atribui ao C3 não tem asserção, e o mutante que tira `pendente` das dependências do efeito sobrevive a todas as provas do C3. Com isso a linha "Layout e rolagem" do `## Test policy` ("um caso por gatilho e o caso de não rolar") fica sem cumprir.

## Binding sources

| Source | Opened | Contradiction | Uncovered |
| --- | --- | --- | --- |
| `chat-como-chatgpt/plan.md` AC 15 (botões na linha acima da caixa) | yes - linhas 103 e porta 4 (linha 71) | none | - |
| `chat-como-chatgpt/plan.md` AC 16 (placeholder) | yes - linha 104; emendado pelo AD-088 item 1 para "Pergunte à instituição…", que é o que o C2 afirma | none | - |
| `chat-como-chatgpt/plan.md` AC 17 e porta 4 (cartões 64 px, campo até `min(30dvh, 4lh)`) | yes - linhas 112 e 71; a porta 4 não muda, o C7 segue o AD-088 item 3 | none | - |
| `chat-como-chatgpt/plan.md` AC 37 (360×780: compositor inteiro, "Nova conversa", sem rolagem horizontal) | yes - linha 153 | none | - |
| `instituicoes-plataforma/plan.md` Screens (≥ 768 px: "cabeçalho com o título 'Instituições' e o botão 'Nova instituição' à direita") | yes - linhas 81-100 | none | - |
| `ajustes-guidelines-web/plan.md` AC 9 (Handle ≥ 44×44 em qualquer zoom entre mínimo e máximo) | yes - linha 94 | none | - |
| `ajustes-guidelines-web/plan.md` AC 10 (link sem cruzar o compositor a 390×844, 3 anexos, 6 linhas) | yes - linha 102 | none | - |
| AD-042 (zoom máximo 100%) e AD-088 em `.specs/STATE.md` | yes - linhas 48 e 95 | none | - |

Enumeração por tela:

- Assistente, rodapé: dois botões na mesma fileira acima da caixa (C1, e AC 15 "alinhados à borda esquerda" segue no C7 de `chat-como-chatgpt`), ícone de mão some abaixo de 380 px e tem 16 px a partir dele (C1), placeholder literal (C2), altura do campo vazio (C2). Nada que a tela desenhe sem check.
- Instituições ≥ 768 px: um só h1 "Instituições" (C5), botão na faixa vertical do título (C5), borda direita do botão = borda direita da tabela e topo do botão a até 25 px da área (C5, prova "1440 px"). A < 768 px o plano decide só os cartões, que o diff não toca; o teste "390 px" passou em HEAD.
- Console: Auditoria e detalhe "Instituição" com h1 da casca (C6).
- Observação (não bloqueia, não é contradição): o AC 37 pede "Nova conversa" visível com mensagens a 360×780. O botão fica no fluxo da página (`Assistente.tsx:603`), e a rolagem nova leva a página ao fim. Medido em HEAD a 360×780: depois de 1 envio `scrollY` 0 e o botão em y 145; depois de 2 envios `scrollY` 46 e o botão em y 99, ainda visível. Numa conversa mais longa ele sai da tela. O AC fala da abertura ("WHEN o assistente abre"), onde não há rolagem, por isso fica como observação para o dono.

## Checks

| Check | Claim | Proof run | Evidence | Result |
| --- | --- | --- | --- | --- |
| C1 | 360×780: dois botões na mesma fileira e mão com largura 0; 390×844: mão com 16 px | `E2E_URL=http://localhost:5182 npx playwright test e2e/rodape-do-chat.spec.ts -g "C1 "` (no lote abaixo) - 2 passed | `web/e2e/rodape-do-chat.spec.ts:29` - `expect(Math.abs(atendente.y - encerrar.y)).toBeLessThanOrEqual(1)`; `:30` - `expect(await larguraDaMao(page)).toBe(0)`; `:35` - `expect(await larguraDaMao(page)).toBe(16)` | PASS |
| C2 | placeholder "Pergunte à instituição…" e campo vazio com 44 px ±1 a 360×780 | e2e `-g "C2 "` - 1 passed; `npx vitest run src/assistente/textos.test.tsx -t "textos Assistente"` - passed | `web/e2e/rodape-do-chat.spec.ts:41` - `toHaveAttribute('placeholder', 'Pergunte à instituição…')`; `:42` - `expect(Math.abs((await caixa(campo)).height - 44)).toBeLessThanOrEqual(1)`; `web/src/assistente/textos.test.tsx:81` - `expect(campo).toHaveAttribute('placeholder', 'Pergunte à instituição…')` | PASS |
| C3 | 360×740: base do último balão e base do aviso "Falha no serviço." no máximo 1 px abaixo do topo do rodapé | e2e `rodape-do-chat -g "C3 "`, `arranjo -g "erro abaixo do compositor"`, `guidelines -g "C72 todos os alvos"` - 4 passed | `web/e2e/rodape-do-chat.spec.ts:49-51` - `expect.poll(... .is-assistant last bottom - rodape.y).toBeLessThanOrEqual(1)`; `:57` - `expect.poll(... aviso bottom - rodape.y).toBeLessThanOrEqual(1)` | PASS |
| C4 | sem mensagens, 360×780 abre com `scrollY` 0 e o título das boas-vindas inteiro | e2e `-g "C4 "` - 1 passed | `web/e2e/rodape-do-chat.spec.ts:64` - `expect(await page.evaluate(() => window.scrollY)).toBe(0)`; `:66-67` - `titulo.y >= 0`, `titulo.y + titulo.height <= 780`. Precision gap: a 360×780 a prova não distingue o mutante F2 (ver Faults) | PASS |
| C5 | 1440×900: um só h1 "Instituições", centro do botão na faixa do título, borda direita = tabela ±1, topo do botão ≤ 25 px da área | e2e `instituicoes -g "C5 "` e `-g "1440 px"` - 2 passed | `web/e2e/instituicoes.spec.ts:30` - `toHaveCount(1)`; `:34-35` - `centro >= titulo.y`, `centro <= titulo.y + titulo.height`; `:16` - heading level 1 `toHaveCount(1)`; `:20` - borda direita `<= 1`; `:21` - `botao.y - area.y <= 24 + 1` | PASS |
| C6 | Auditoria com um só h1 "Auditoria"; detalhe com h1 "Instituição" | `npx vitest run src/plataforma/menu.test.tsx src/plataforma/implantacao.test.tsx -t "C6 \|criar leva a implantacao"` - 2 passed | `web/src/plataforma/menu.test.tsx:43` - `findByRole('heading', { name: 'Auditoria', level: 1 })`; `:44` - `getAllByRole('heading', { level: 1 })).toHaveLength(1)`; `web/src/plataforma/implantacao.test.tsx:53` - `getByRole('heading', { name: 'Instituição', level: 1 })` | PASS |
| C7 | C10 só a 390×844, com anexos de nomes curtos e longos, link sem cruzar o compositor | e2e `ajustes -g "C10 "` - 2 passed (só `C10 celular 390x844` aparece na saída) | `web/e2e/ajustes.spec.ts:79` - `for (const [largura, altura] of [[390, 844]] as const)`; `:98` - `expect(cruza, ...).toBe(false)` | PASS |
| C8 | C9 afirma zoom máximo = 1 e Handle ≥ 44×44 nele | e2e `ajustes -g "C9 "` - 1 passed | `web/e2e/ajustes.spec.ts:71` - `expect(maximo).toBe(1)`; `:72` - `expect(await medirAlcas(page), ...).toEqual([])` | PASS |

Todos os testes nomeados existem e aparecem individualmente na saída (lista abaixo em Gate). Todos foram tocados pelo diff, menos `arranjo` "erro abaixo do compositor", `guidelines` C72, `instituicoes` "1440 px" e `implantacao` "criar leva a implantacao", que são provas antigas reaproveitadas; cada uma matou ao menos um mutante desta feature (ver Faults), então provam o comportamento novo.

## Coverage

| Set (size) | Recomputed from | Member -> proof | Unproven |
| --- | --- | --- | --- |
| telas do Assistente medidas (3) | checks C1-C4 | 360×780 C1 C2 C4 · 390×844 C1 · 360×740 C3 | - |
| gatilhos da rolagem até o fim (4) | dependências do efeito em `Assistente.tsx:452-456` (`quantas`, `pendente`, `erro`, `arquivos`) | resposta chega C3 (`rodape-do-chat.spec.ts:49`) · envio com erro C3 (`:57`) · arquivo escolhido C3 via `guidelines.spec.ts` C72 360×780 (matou F7) | indicador de digitação (`pendente`): nenhuma asserção mede o indicador; o C3 mede depois da resposta e o mutante F8 sobreviveu |
| quando não rolar (1) | condição `quantas > 0` em `Assistente.tsx:455` | abertura sem mensagens C4 | abertura sem mensagens: a prova a 360×780 não exercita a condição; o mutante F2 sobreviveu (a 844×390 o mutante rola 163 px) |
| largura do ícone de mão (2) | `max-[379px]:hidden` em `Assistente.tsx:280` | < 380 px C1 · ≥ 380 px C1 | - |
| telas do console com título (3) | `Plataforma.tsx:77,85` e `Instituicoes.tsx:221` | Instituições C5 · Auditoria C6 · Instituição C6 | - |
| decisões do AD-088 (4) | AD-088 em `STATE.md:95` | placeholder C2 · ícone C1 · AC 10 só a 390 C7 · zoom 100% C8 | - |

## Test policy rows

| Row | Files it classifies | Required proof | Expectation met |
| --- | --- | --- | --- |
| Layout e rolagem (um caso por gatilho e o caso de não rolar) | `web/src/assistente/Assistente.tsx`, `web/src/plataforma/Plataforma.tsx`, `web/src/plataforma/Instituicoes.tsx` | e2e na tela medida: C1, C3, C4, C5, C7, C8 | no - o gatilho do indicador de digitação não tem caso e o caso de não rolar não exercita a decisão (F2 e F8 sobreviveram) |
| Texto da interface | `web/src/assistente/Assistente.tsx` (placeholder) | Vitest `textos.test.tsx:81` com o texto literal | yes |

## Faults injected

Isolamento: `git worktree add` em scratch com HEAD, `node_modules` por junção, build do worktree servido por `vite preview --port 5183`, testes do repositório real rodados com `E2E_URL=http://localhost:5183`. A árvore real nunca foi alterada: `git status --porcelain` igual ao baseline no fim; o build de HEAD em 5182 foi regerado no início e não mudou.

| Mutation | Location | Killed |
| --- | --- | --- |
| F1 efeito de rolagem não rola (linha trocada por `void pagina`) | `web/src/assistente/Assistente.tsx:455` | yes - C3 (78 px abaixo), `arranjo` "erro abaixo do compositor", C72 360×780 |
| F2 rola sempre, também sem mensagens (`quantas > 0` -> `quantas >= 0`) | `web/src/assistente/Assistente.tsx:455` | no - C4 passou; a 360×780 a página aberta mede 809 px mas o efeito roda antes de a tela crescer e `scrollY` fica 0; a 844×390 o mutante abre com `scrollY` 163 e HEAD com 0 |
| F3 tira `max-[379px]:hidden` do ícone de mão | `web/src/assistente/Assistente.tsx:280` | yes - C1 360×780 (fileiras a 52 px) |
| F4 placeholder volta a "Pergunte sobre a sua instituição…" | `web/src/assistente/Assistente.tsx:314` | yes - C2 e2e e `textos Assistente` |
| F5 campo vazio `min-h-11` -> `min-h-14` | `web/src/assistente/Assistente.tsx:315` | yes - C2 (altura fora por 12 px) |
| F6 h1 "Instituições" de volta à casca e fora do cabeçalho da página | `web/src/plataforma/Plataforma.tsx:85`, `web/src/plataforma/Instituicoes.tsx:221` | yes - C5 (centro 150 > 120) e "1440 px" (topo 71 > 25) |
| F7 casca sem h1 em Auditoria (`titulo === 'Instituição' &&`) | `web/src/plataforma/Plataforma.tsx:85` | yes - C6 `menu.test.tsx` |
| F8 casca sem h1 no detalhe "Instituição" | `web/src/plataforma/Plataforma.tsx:85` | yes - `implantacao.test.tsx` "criar leva a implantacao" |
| F9 zoom máximo do canvas 1 -> 1.2 (e 1 -> 2) | `web/src/administracao/fluxos/Canvas.tsx:159` | yes - C9 (`Expected: 1, Received: 1.2`; com 2, "Aproximar" não desabilita) |
| F10 campo pode crescer até `60dvh` (porta 4 quebrada) | `web/src/assistente/Assistente.tsx:315` | yes - C10 nomes longos 390×844 (link 341-419 dentro do compositor 287-787) |
| F11 efeito sem `pendente` e `arquivos` nas dependências | `web/src/assistente/Assistente.tsx:456` | yes - C72 360×780 "com arquivo escolhido" |
| F12 efeito sem `pendente` nas dependências (indicador de digitação) | `web/src/assistente/Assistente.tsx:456` | no - C3, `arranjo` e C72 passaram; pode ser equivalente, porque `quantas` e `erro` mudam no mesmo envio, mas nenhuma prova mede o indicador |

## Findings

1. Mutante sobrevivente F2 (C4, precision gap): a prova do "não rolar sem mensagens" roda num tamanho onde rolar ou não dá o mesmo `scrollY`. Correção provável: medir também a 844×390 (a linha "celular deitado" do mobile-first), onde HEAD abre em 0 e o mutante em 163.
2. Membro sem prova (Coverage e Test policy): o gatilho "indicador de digitação" está no `## Coverage` do `checks.md` como coberto pelo C3, mas o teste mede depois da resposta. Ou o gatilho ganha uma medida com a resposta segurada (o indicador acima do rodapé enquanto o envio está pendente), ou o dono decide que `pendente` é redundante e o tira do conjunto.
3. Observação AC 37 (não conta no veredito): "Nova conversa" fica no fluxo da página e a rolagem até o fim a tira da tela em conversas longas a 360×780.

## Gate

`cd web && E2E_URL=http://localhost:5182 npx playwright test e2e/rodape-do-chat.spec.ts e2e/instituicoes.spec.ts e2e/ajustes.spec.ts e2e/arranjo.spec.ts e2e/guidelines.spec.ts -g "C1 |C2 |C3 |C4 |C5 |1440 px|390 px|C10 |C9 |erro abaixo do compositor|C72 todos os alvos"` - 15 passed, 0 failed (inclui `instituicoes` "390 px" e, pelo filtro "C1 ", `guidelines` "C1 movimento reduzido")

`cd web && npx vitest run src/assistente/textos.test.tsx src/plataforma/menu.test.tsx src/plataforma/implantacao.test.tsx -t "textos Assistente|C6 |criar leva a implantacao"` - 3 passed, 9 skipped, 0 failed

Lição (para quem tiver a skill registrar com `lessons.py`): um check de "não rolar" só prova algo num tamanho em que a página sem a condição rolaria; escolha a tela em que o mutante "rola sempre" muda o `scrollY`.
```
