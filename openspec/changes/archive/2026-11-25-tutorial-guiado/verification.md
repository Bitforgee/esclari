# Tutorial guiado verification

**Verdict**: FAIL
**Profile**: ui
**Diff range**: d6beca0..4c959b8 (provas rodadas no HEAD 1ef9ad5)
**Round**: 1 - full
**Verifier**: independent sub-agent (author != verifier)

## Binding sources

| Source | Opened | Contradiction | Uncovered |
| --- | --- | --- | --- |
| `plan.md` (AC 1 a 26, tabela de textos, Landing doors 1 e 2) | yes | AC 20: o `aria-describedby` do driver.js aponta só `driver-popover-description`, não o progresso (`node_modules/driver.js/dist/driver.js.mjs`, `setAttribute('aria-describedby','driver-popover-description')`); AC 21: `useTutorial.ts:65` usa `document.activeElement`, que é o `body` quando o tutorial abre sozinho, então o recuo para `#conteudo` (o `main`) nunca acontece | AC 10 (conversa encerrada), AC 23, AC 24 e AC 25 sem prova executada; independent test do S1 com `GESTOR` (11 itens) sem teste |
| `AGENTS.md` (fatias, `ui/`, textos pt-BR) | yes | none | - |
| `.specs/STATE.md` AD-087, AD-052, AD-076 | yes (`STATE.md:94`) | none | - |
| `.specs/prompt-mobile-first.md` seção 5 (linhas de celular no Observable) | yes, via `## Observable` do plano | none | 360×780, 844×390 e toque só têm CSS, sem e2e (ver C12) |

Desvio conhecido `driver.js` 1.11.0: o plano o decide no Landing, door 1 (`"driver.js": "1.11.0"`, importado só por `tutorial.ts` via `import()`). Conferido: `web/package.json` traz `"driver.js": "1.11.0"`, `node_modules/driver.js/package.json` diz `1.11.0`, e AD-087 registra a dependência. Não é desvio do plano.

## Checks

| Check | Claim | Proof run | Evidence | Result |
| --- | --- | --- | --- | --- |
| C1 | sem a chave abre no passo 1, com "{n} de {total}", "Pular tutorial" e "Próximo" | `npm --prefix web test -- src/acesso/tutorial.test.tsx ...` exit 0 (38/38) | `web/src/acesso/tutorial.test.tsx:85` título, `:86` texto, `:87` `'1 de 4'`, `:88` Pular, `:89` Próximo com foco | PASS |
| C2 | um passo por item de `itensDo`, texto da tabela, "Em Gerir: " e aba Gerir no celular, Pronto no menu da conta ou aba Conta | idem | `tutorial.test.tsx:29` ordem, `:30` e `:45` só 2 dos 13 textos literais (o resto só `length > 10`, `:54`), `:44-46` Gerir/Conta testados só na função pura. Auditoria: os 13 textos de `passosDoTutorial.ts:8-22` batem com a tabela do plano. Falha F3 (`celular: abas` -> `false` em `Autenticado.tsx`) sobreviveu: a ligação da casca com o celular/Gerir não tem prova | FAIL |
| C3 | não abre em `trocar-senha` | idem | `tutorial.test.tsx:140` `popover()` null, `:141` chave null | PASS |
| C4 | passos da conversa depois do Assistente; passo sem alvo no DOM é pulado e o total conta só os mostrados | idem | `tutorial.test.tsx:150` só confere "Escreva sua pergunta"; a metade "em outra tela não" do teste `:144` não tem asserção. Falha F1 (tirar o filtro de DOM em `tutorial.ts:9`) sobreviveu: AC 9 sem prova; AC 10 sem teste | FAIL |
| C5 | Concluir, Pular, fechar e Esc gravam `visto`; com a chave não abre sozinho | idem | `tutorial.test.tsx:95` Concluir, `:106` Pular, `:116` Esc, `:125` com chave não abre. O botão fechar (X) do balão não é exercitado por nenhum teste; só lido no driver.js (`onCloseClick` -> destroy -> `onDestroyStarted`) | FAIL |
| C6 | "Tutorial" na Conta abre no passo 1 com a chave | idem | `tutorial.test.tsx:127-130` | PASS |
| C7 | `localStorage` que lança: não abre sozinho, "Tutorial" abre | idem | `tutorial.test.tsx:181` null, `:185` abre | PASS |
| C8 | `import()` falha: nada sozinho, aviso ao abrir por "Tutorial" | idem | `tutorial.test.tsx:196` null, `:200` texto do aviso | PASS |
| C9 | navegar com o tutorial aberto fecha sem gravar | idem | `tutorial.test.tsx:162-163`; falha F2 morta por este teste | PASS |
| C10 | foco no Próximo; Esc e setas; `role="dialog"` com título e descrição; foco devolvido; sem animação com reduced motion | idem + auditoria `grep` no `driver.js.mjs` | foco: `tutorial.test.tsx:89`; Esc: `:113`. Auditoria: `role=dialog` e `aria-labelledby=driver-popover-title` existem no driver.js, `aria-describedby` só aponta a descrição (AC 20 incompleto); setas e Tab tratados pelo driver.js, sem teste; reduced motion só no código (`tutorial.ts:27`); foco devolvido sem teste e recuo para o `main` morto (`useTutorial.ts:65`) | FAIL |
| C11 | `driver.js` só no chunk do `import()`: JS 11,3 KB e CSS 1,3 KB gzip, fora do `index-*.js` | `tsc --noEmit` exit 0 + `vite build --outDir <scratchpad>` exit 0 | `tutorial.test.tsx:211-213`; build: `driver.js-JriXPh6y.js` 38,69 kB / gzip 11,32 kB, `driver-Co0UYw8_.css` gzip 1,31 kB, `index-sfYe_AET.js` só cita o nome de classe `driver-popover-footer-btn` vindo do próprio `tutorial.ts` | PASS |
| C12 | balão dentro da área em 360×780 e 844×390; alvos de 44 px | e2e não rodado (por ordem do orquestrador) | PENDENTE E2E: nenhum teste e2e existe (`rg -n -i tutorial web/e2e` sem resultado). Só CSS: `web/src/index.css:235-240` (44 px), `Autenticado.tsx` `min-h-11`, `Conta.tsx:14` `h-[52px]` | FAIL |

## Coverage

| Set (size) | Recomputed from | Member -> proof | Unproven |
| --- | --- | --- | --- |
| roteiros por perfil (3: só `assistente.usar`, atendente com `fila`, `GESTOR` com 11 itens) | plan S1 independent test, AD-076 | aluno -> `tutorial.test.tsx:87` (4 passos pela casca real) | atendente e GESTOR: nenhum teste monta a casca com essas permissões |
| passos do aluno (boas-vindas, Assistente, Minhas solicitações, 3 da conversa, Pronto = 7 no Assistente) | AC 1, 3, 6, 8 | boas-vindas `:85`, ordem `:29`, conversa `:37` (função pura), "Escreva sua pergunta" pela casca `:150`, Pronto `:31` | "Anexar arquivo" e "Falar com atendente" nunca mostrados pela casca; total no Assistente sem asserção |
| textos dos 13 itens de menu | tabela do AC 3 | `assistente` `:30`, `usuarios` `:45`; demais auditados no código | 11 textos sem asserção literal |
| alvo por largura (lateral, aba fixa, Gerir, Pronto lateral/aba) (4) | AC 4, 5, 6 | todos na função pura `:30`, `:44-46` | ligação na casca (F3 sobreviveu); celular deitado (AD-052) sem teste |
| saídas do tutorial (Concluir, Pular, X, Esc, navegar) (5) | AC 11, 12, 17 | `:95`, `:106`, `:116`, `:163` | X (fechar) |
| telas de celular (360×780, 844×390, toque) (3) | `## Observable` | só CSS | as 3, sem e2e |

## Test policy rows

| Row | Files it classifies | Required proof | Expectation met |
| --- | --- | --- | --- |
| Decide, função pura | `passosDoTutorial.ts` | teste unitário dos passos e da chave | yes (`tutorial.test.tsx:26-63`) |
| Decide, atravessa a casca | `useTutorial.ts`, `tutorial.ts`, `Autenticado.tsx` | teste pela casca de cada AC | no: filtro de DOM (F1) e `celular` (F3) sem teste que os pegue |
| Tela no celular | `index.css` (`.tutorial-esclari`) | e2e em 360×780 e 844×390 | no: nenhum spec |

## Faults injected

| Mutation | Location | Killed |
| --- | --- | --- |
| F1: `passos.filter(... querySelector ...)` -> `passos` (não pula alvo ausente) | `web/src/acesso/tutorial.ts:9` | no |
| F2: `if (!navegando.current) marcarComoVisto(id)` -> `marcarComoVisto(id)` | `web/src/acesso/useTutorial.ts:71` | yes (`navegar com o tutorial aberto fecha sem guardar`) |
| F3: `celular: abas` -> `celular: false` | `web/src/Autenticado.tsx` (`Casca`, chamada de `useTutorial`) | no |

Rodadas uma de cada vez num worktree de rascunho, com `npx vitest run src/acesso src/Autenticado* src/assistente` (34 arquivos, 314 testes). Worktree e junction removidos; `git status` da árvore real sem mudança minha.

## Gate

`npm --prefix web test -- src/acesso/tutorial.test.tsx src/acesso/navegacao.test.tsx src/acesso/guidelinesAcesso.test.tsx src/acesso/textos.test.tsx src/administracao/cadastros/textos.test.tsx` - 38 passed, 0 failed. Numa primeira rodada, sob carga de verificadores em paralelo, `cadastros/textos.test.tsx > textos Cadastros` estourou o timeout de 5 s; passou na segunda (3,4 s). Fora desta feature, mas é instável.

## Findings

1. C4 / AC 9 e 10: o filtro que pula passo sem alvo (`tutorial.ts:9`) não tem teste (F1 sobreviveu), e a conversa encerrada não tem teste.
2. C2 / AC 4: a casca pode passar `celular` errado sem que nada falhe (F3 sobreviveu); os roteiros de atendente e GESTOR não têm teste.
3. C12 / AC 23, 24, 25: nenhum e2e do tutorial em `web/e2e/`.
4. C10 / AC 20 e 21: `aria-describedby` sem o progresso; o foco nunca volta ao `main` quando o tutorial abre sozinho (`useTutorial.ts:65`); setas, Tab e reduced motion só foram lidos no código.
5. C5: o botão fechar (X) não é exercitado.
6. Formato: o `checks.md` não segue a skill (sem `Profile:`, `## Coverage` e `## Swept`, checks em tabela). Os checks aprovados ficaram como estão; o perfil `ui` foi declarado aqui e a Coverage recalculada a partir do plano.
7. Menor: o passo "Nova conversa" (`passosDoTutorial.ts:17`) tem o texto definido nesta feature, mas o Out of scope do plano diz que o texto vem da feature do chat.

Lições a registrar por quem tiver a skill: (a) teste com o nome "em outra tela não" sem a asserção dessa metade; (b) lógica da casca testada só na função pura deixa a ligação sem prova.
