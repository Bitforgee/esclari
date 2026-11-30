# Verification: revisao-do-tutorial

Notas do construtor (30/11). O Verify independente (tarefa 4.3) ainda não foi rodado: ele vem de um agente novo, depois do commit.

## 1.1 Reprodução (causas do proposal)

Não consegui entrar com o admin e2e no navegador (a senha vem de um fluxo de token por e-mail), então reproduzi o balão numa página de teste local do Vite que usa o `tutorial.ts`, o `passosDoTutorial.ts` e o `index.css` do HEAD `e993599`, com os 5 itens de um gestor no celular (Assistente, Minhas solicitações e três itens em Gerir). Medições com `getBoundingClientRect`:

- **Causa 1 confirmada.** No balão antigo o texto de progresso fica espremido em 37 px e quebra em duas linhas ("7 de" / "7"), "Pular tutorial" também quebra em duas linhas, e os quatro itens disputam 318 px.
- **Defeito novo, não previsto no proposal:** o botão primário ("Próximo"/"Concluir") fica **invisível** quando recebe foco, e o tutorial foca esse botão em todo passo. O CSS do driver.js `.driver-popover-footer-btn:focus` (fundo `#f7f7f7`) vence a regra do tema e deixa texto claro (`--primary-foreground`) sobre fundo claro; medido `background rgb(247,247,247)` com `color oklch(0.985 0 0)`. Corrigido em `index.css` com seletores mais específicos para `:hover` e `:focus`.
- **Defeito novo:** "Anterior" aparecia (esmaecido) no passo 1 porque o driver.js põe `display: block` inline e a regra `display: none` do tema perdia. Corrigido com `!important`.
- **Causa 2 confirmada.** Com `usuarios`, `tipos` e `cadastros` em Gerir, os passos 4, 5 e 6 de 7 destacaram todos o mesmo alvo `menu-gerir`: o contador anda e o destaque não.
- **Causa 3 (salto por alvo que some):** reproduzida em teste de unidade, não no navegador. Com o alvo removido do DOM, o driver.js não pulou o passo: mostrou o passo no centro e o contador passou de "Passo 2 de 3" para "Passo 3 de 4" (o total mudou no meio do tour). Corrigido pulando o passo por `onNextClick`/`onPrevClick`.

Limite desta evidência: o tamanho 1280×800 não foi medido de novo depois do CSS final (o balão usa `min(22rem, 100vw - 2rem)`, então só difere do 360 pela posição).

## 3.3 / 3.4 Medições do balão novo

| Tamanho | Resultado |
| --- | --- |
| 360×780 (iframe) | `scrollWidth` 360 = `innerWidth` 360; balão 328 px de largura dentro da viewport; Anterior, Próximo e Pular com 44 px de altura nos 5 passos; progresso e barra em linha própria |
| 844×390, tema escuro | balão 352×273 em (246, 58), `bottom` 331 ≤ 390; `scrollWidth` 844; "Anterior" com `display: none` no passo 1 |
| contraste (tema escuro) | `--popover-foreground` sobre `--popover` 15,50; `--primary-foreground` sobre `--primary` 16,23; `--muted-foreground` sobre `--popover` 6,99 (todos ≥ 4,5) |

## Provas de comando

- `npm --prefix web test`: `Test Files 157 passed (157)`, `Tests 1388 passed (1388)`.
- `npx tsc --noEmit` dentro de `web/`: exit 0. (`npm --prefix web exec tsc -- --noEmit`, a forma do AGENTS.md, imprime a ajuda do tsc neste computador; o check obrigatório do cctk cobre o mesmo.)
- `npm --prefix web run build`: gerou `Esclari.Api/wwwroot/sw.js`, 25 entradas no precache.
- `crapper` e `dryer`: **não rodei**, as ferramentas não existem neste computador (`npx crapper` retorna 404). Fica pendente para quem as tem.

## Verify independente (30/11, agente novo, e993599..HEAD)

Não revisei as medições de navegador do construtor (1.1, 3.3, 3.4): não rodei Playwright. Elas ficam como evidência declarada, não reproduzida. Árvore limpa depois das injeções (`git status --short` vazio).

### Provas rodadas
- `npm --prefix web test -- acesso`: `Test Files 19 passed (19)`, `Tests 211 passed (211)`.
- `npm --prefix web test`: `Test Files 157 passed (157)`, `Tests 1388 passed (1388)`.
- `cd web && npx tsc --noEmit`: exit 0.
- 1.2: `grep -o "https://[^)]*" design.md | wc -l` = 7. 4.1: `grep -n AD-095 openspec/decisoes.md` acha a linha 104.

### Falhas injetadas (todas desfeitas com `git checkout`)
| Área | Injeção | Resultado |
| --- | --- | --- |
| textos | texto de Integrações com mais de 140 caracteres | 2 testes falham (limite; tabela) |
| textos | texto com 3 frases | 2 testes falham |
| textos | texto começando por "Aqui você pode" | 2 testes falham |
| contador | total = `passos.length` em vez dos presentes | falha "alvo que some ... sem saltar" |
| contador | sem pular passo cujo alvo sumiu (`irPara`) | falha o mesmo teste |
| contador | `aria-valuenow` = n+1 | 2 testes falham |
| contador | sem "Pular tutorial" | 3 testes falham |
| contador | {N} das boas-vindas errado | 1 teste falha |
| CSS | `min-height` 44px -> 20px, `padding-right` do título -> 0, `display: none !important` -> `display: none` | **211 passam: nenhum teste detecta** |

### PASS/FAIL por tarefa
- 1.1 PASS (declarada, não reproduzida; causas 1, 2 e 3 registradas, duas causas novas anotadas e corrigidas)
- 1.2 PASS (7 links)
- 2.1 PASS · 2.2 PASS (injeção falha o teste) · 2.3 PASS · 2.4 PASS (injeção em {N} falha)
- 3.1 PASS · 3.1b PASS · 3.2 PASS (injeções em total e em pulo falham o teste)
- 3.3 FAIL parcial quanto à prova automática: AC 7/8 (44 px, título fora do X, "Anterior" oculto no passo 1) só têm medição manual do construtor, e a injeção de CSS passou sem nenhum teste falhar. A tarefa pede screenshot Playwright; o verification.md traz medições em página de teste, sem screenshot citado. Também não foi remedido 1280×800 depois do CSS final (o próprio construtor admite).
- 3.4 PASS por declaração (contrastes 15,50 / 16,23 / 6,99 registrados); não reproduzido.
- 3.5 PASS (suíte inteira exit 0)
- 4.1 PASS · 4.2 pendente (crapper/dryer ausentes; tsc e testes OK; build declarado pelo construtor) · 4.3 este registro.

### Lacunas
1. `web/src/index.css` (blocos `.tutorial-esclari`): AC 6, 7, 8 e o cenário "Celular deitado" não têm teste que falhe se o CSS estiver errado (alvo 44 px, `padding-right` do título, `display:none` do "Anterior"). jsdom não carrega o CSS; só e2e/Playwright cobriria. Sem e2e novo no intervalo.
2. 1280×800 sem medição após o CSS final.

## 3.3 fechada com e2e (30/11, depois do Verify)

O Verify apontou que o CSS do balão não tinha teste. Foi criado `web/e2e/tutorial.spec.ts` (Playwright, API simulada), que abre o tutorial por Conta › Tutorial em 360×780, 844×390 e 1280×800, percorre todos os passos e confere em cada um: sem rolagem horizontal, balão dentro da viewport, botões visíveis com 44 px ou mais, título fora da área do botão fechar, "Anterior" oculto só no passo 1, "Pular tutorial" presente, cor do "Próximo" diferente do fundo e contador "Passo n de N" sem saltos. Há um teste extra no tema escuro.

- `npm --prefix web run e2e -- tutorial.spec` contra a stack do Docker reconstruída com o web novo: `6 passed (3.3s)`.
- Falha injetada: `min-height` do botão de 44 px para 20 px em `index.css` fez o spec falhar (`Expected: >= 44, Received: 20.1875`); revertida com `git checkout`.
- Screenshots (`E2E_PRINTS=... npx playwright test tutorial.spec`): `openspec/changes/revisao-do-tutorial/telas/` (passo 1 e tema escuro nos três tamanhos). O 1280×800 agora está medido pelo spec.

## Re-verify (30/11, depois do commit 2655847)

### 4.2 PASS
- `cd web && npx tsc --noEmit`: exit 0 (sem saída).
- `npm --prefix web test`: `Test Files 157 passed (157)`, `Tests 1388 passed (1388)`.
- `npm --prefix web run build`: `built in 31ms`, PWA `precache 25 entries`, `sw.js` gerado; exit 0.
- crapper e dryer fora do projeto (AD-096): não rodados.

### 3.3 PASS
O container do :8080 embute o web na imagem, então não serve para injetar CSS sem rebuild. O spec foi rodado contra o Vite dev (`E2E_URL=http://localhost:5199 npx playwright test tutorial.spec`), com a API simulada pelo próprio spec.
- Linha de base: `6 passed (25.6s)`.
- Injeção A, `min-height` do botão 44px -> 20px (index.css:285): falha, `passo 1: Bem-vindo ao Esclari, botão Próximo  Expected: >= 44  Received: 20.1875`.
- Injeção B, `padding-right` do título 2.75rem -> 0 (index.css:230): falha, `Expected: <= 299  Received: 327` (e 553/581 no deitado).
- Injeção C, `display: none !important` do "Anterior" -> `display: block` (index.css:308): falha, `anteriorVisivel Expected: false  Received: true`.
- Cada injeção foi desfeita com `git checkout -- web/src/index.css`.
- A lacuna 1 do Verify anterior (CSS sem teste que falhe) está fechada. A lacuna 2 também: o 1280×800 é medido pelo spec, 1 passada completa em 11.8s.
- Ressalva: o spec só roda no e2e (Playwright), não no `npm test`. A prova da tarefa é o e2e.

### 4.3 PASS
Este registro. `git status --short` vazio depois das injeções. Todas as tarefas têm PASS: 1.1 a 4.3. 3.4 segue PASS por declaração (contrastes registrados), sem reprodução.
