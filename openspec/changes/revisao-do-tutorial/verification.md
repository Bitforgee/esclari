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
