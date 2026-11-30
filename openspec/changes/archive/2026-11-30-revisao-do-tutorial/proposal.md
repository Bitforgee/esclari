# Revisão do tutorial de primeiro acesso

Profile `ui` (feature com tela). Base: `git rev-parse HEAD` no início do Apply. Revisa a change arquivada `2026-11-25-tutorial-guiado` (AD-087).

## Why

O tutorial de primeiro acesso é a primeira coisa que cada usuário vê e hoje passa má impressão: o balão (driver.js 1.11.0) aparece quebrado e a contagem das etapas ("n de total") não bate com o que o usuário vê. Os textos descrevem a tela em vez de dizer o que fazer nela. Relatado pelo dono em 30/11: "o popup é meio quebrado visualmente e não está funcionando principalmente a contagem das etapas".

Causas prováveis, lidas no código (ainda sem reprodução no navegador; a tarefa 1.1 confirma ou corrige esta lista antes de qualquer correção):

1. **Rodapé sobrecarregado.** `web/src/acesso/tutorial.ts` prepende "Pular tutorial" ao rodapé do driver.js, que já tem o texto de progresso, "Anterior" e "Próximo"; com botões de 44 px (`index.css`, `.tutorial-esclari .driver-popover-footer-btn`) e balão de no máximo 22 rem, quatro itens não cabem em uma linha e quebram. O botão fechar de 44×44 também cobre o título.
2. **Vários passos no mesmo alvo.** No celular, todo item que mora em "Gerir" aponta para `menu-gerir` (`passosDo`), então o contador avança ("5 de 12", "6 de 12", "7 de 12") com o destaque parado na mesma aba.
3. **Total que muda e salta.** O driver.js conta `steps.length` e pula, na navegação, passos cujo alvo sumiu do DOM depois da abertura (barra lateral recolhida, aba que reflui). O contador salta de 3 para 5 e o total nunca fecha com o que apareceu. O total também muda de tela para tela (+4 passos no Assistente) sem o usuário saber por quê.

## What Changes

- Balão sem quebra visual em 360×780, 844×390 e 1280×800: progresso em linha própria, botões em uma linha que cabe, "Pular tutorial" como link discreto e fechar sem cobrir o título.
- Contagem das etapas honesta: o total é o número de passos que de fato aparecem, o contador nunca salta e o destaque muda a cada número.
- Itens de "Gerir" no celular viram **um** passo ("Gerir") que lista o que há dentro, em vez de um passo por item.
- Textos reescritos: cada passo diz para que serve a tela e o que fazer primeiro, em até 2 frases curtas, tom direto e sem jargão.
- Apresentação: boas-vindas informa quantos passos vêm; o último passo diz como rever o tutorial.
- Sem dependência nova: continua `driver.js` 1.11.0 (AD-087), só CSS e configuração.
- **Não muda:** chave `esclari-tutorial-1-{id}` e quando abre (AD-087), `data-tutorial` dos alvos, rotas, API e banco.

## Capabilities

### New Capabilities

- `tutorial-de-primeiro-acesso`: o tour guiado que abre no primeiro acesso e reabre por "Tutorial": quais passos monta, como conta e mostra o progresso, o balão, os textos, fechar/pular e acessibilidade. (A change arquivada `tutorial-guiado` é anterior ao OpenSpec e não deixou spec em `openspec/specs/`; esta é a primeira.)

### Modified Capabilities

Nenhuma.

## Impact

| Onde | O que muda |
| --- | --- |
| `web/src/acesso/passosDoTutorial.ts` | textos novos; passo único "Gerir" no celular; boas-vindas com a contagem |
| `web/src/acesso/tutorial.ts` | contagem própria do progresso; rodapé reorganizado; "Pular" fora da linha dos botões |
| `web/src/index.css` | bloco `.tutorial-esclari` refeito com os tokens existentes |
| `web/src/acesso/tutorial.test.tsx`, `textos.test.tsx` | testes seguem as tarefas; asserções de texto antigas mudam porque o texto mudou (decisão do dono, não enfraquecimento) |
| API, banco, dependências | nada |

## Critérios de aceite (EARS)

### S1: Contagem das etapas

1. WHEN o tutorial abre THEN o sistema SHALL mostrar "Passo 1 de N", em que N é o número de passos que serão mostrados nesta tela e neste tamanho de tela.
2. WHEN o usuário avança ou volta THEN o sistema SHALL mudar o número de um em um, sem saltos, e SHALL destacar um alvo diferente do passo anterior (ou o centro da tela nas boas-vindas).
3. WHILE a largura é menor que 768 px, WHEN o tipo do usuário tem itens em "Gerir" THEN o sistema SHALL mostrar um único passo "Gerir" que lista os rótulos desses itens, e N SHALL contá-lo uma vez.
4. IF o alvo de um passo some do DOM depois da abertura THEN o sistema SHALL tirar o passo da contagem e SHALL recalcular N, sem saltar o número.
5. WHEN o usuário está no passo 1 THEN o botão "Anterior" SHALL ficar oculto, e no último passo "Próximo" SHALL virar "Concluir".

### S2: Balão sem quebra visual

6. WHILE a tela é 360×780, 844×390 ou 1280×800 THEN o balão SHALL caber inteiro na viewport, sem rolagem horizontal, sem texto cortado e sem botão fora do balão.
7. The sistema SHALL mostrar o progresso numa linha própria acima dos botões e "Anterior" e "Próximo" lado a lado numa linha, com alvo de toque de pelo menos 44 px.
8. The sistema SHALL mostrar "Pular tutorial" como link de texto fora da linha dos botões de navegação, e o botão fechar SHALL ficar fora da área do título.
9. The sistema SHALL usar só tokens de `index.css` (`--popover`, `--primary`, `--muted-foreground`, `--border`, `--radius`), em tema claro e escuro, com contraste AA do texto.

### S3: Textos e apresentação

10. The sistema SHALL usar os textos da tabela do `design.md`: no máximo 2 frases por passo, no máximo 140 caracteres no texto, título igual ao rótulo do menu.
11. The sistema SHALL abrir com "Bem-vindo ao Esclari" informando "N passos" e SHALL fechar com "Pronto" apontando como rever (Conta › Tutorial).
12. WHEN o passo é o do Assistente na tela do Assistente THEN os passos da conversa SHALL vir logo depois, como hoje (AD-087).

### S3b: Presença e saída (pesquisa de UX, `design.md`)

12b. The sistema SHALL mostrar, junto do número, uma barra fina de progresso (`--primary` sobre `--border`) já com o primeiro passo preenchido.
12c. The sistema SHALL mostrar "Pular tutorial" em todos os passos, inclusive o primeiro e o último, e SHALL não reabrir sozinho depois de pulado.
12d. Cada texto SHALL começar pelo benefício ou pela ação ("Pergunte...", "Acompanhe..."), nunca por "Aqui você pode".

### S4: Continua valendo (AD-087)

13. Chave `esclari-tutorial-1-{id}`, abertura única no primeiro acesso, reabrir por "Tutorial", fechar sem gravar ao navegar, foco no botão principal e devolvido ao fechar, `prefers-reduced-motion` e falhas de `localStorage`/`import()` SHALL continuar como na change `2026-11-25-tutorial-guiado`.

## Dimensões

- validação e limites: textos até 140 caracteres e 2 frases (AC 10); título longo de item de menu quebra linha sem cortar (AC 6).
- falha parcial: alvo que some no meio do tour sai da contagem sem salto (AC 4); `import()` falho segue o AD-087 (AC 13).
- duplicatas: dois passos no mesmo alvo deixam de existir (AC 3); abrir duas vezes fecha o anterior (AC 13, já coberto hoje).
- autorização: n/a - os passos já vêm de `itensDo(permissoes)`; nada novo é exposto.
- concorrência: n/a - estado só no navegador; sem requisição.
- ciclo de vida dos dados: n/a - a chave não muda e ninguém a gravou ainda (pergunta 1 resolvida).
- dependência externa: driver.js 1.11.0 mantido; a contagem própria não depende do `progressText` dele (AC 1, 4).
- transições de estado: primeiro/meio/último passo e fechar por Esc/Pular/Concluir/navegar (AC 5, 13).
- observabilidade: n/a - tutorial é só front, sem log nem métrica.

## Celular

- celular 360×780: AC 6 a 8; título, texto de até 140 caracteres, progresso e botões cabem sem rolar o balão.
- celular deitado 844×390: AC 6; o balão usa no máximo 90% da altura e o texto rola dentro dele só se preciso; botões continuam visíveis.
- teclado aberto: n/a - o tutorial não tem campo de texto; no Assistente o campo de mensagem é só destacado, sem foco.
- toque: AC 7 (44 px) e 8 (fechar e pular com 44 px de área de toque).

## Perguntas em aberto

1. ~~Subir `VersaoDosPassos`~~ Resolvido pelo dono (30/11): ninguém viu o tutorial, o produto ainda não está em produção; a chave continua `esclari-tutorial-1-{id}` e não há migração.
2. Mostrar o total de passos nas boas-vindas ("7 passos") pode soar longo para o gestor (até 16). **Assumido: mostrar**, com "pule quando quiser" ao lado.

## Fora do escopo

Trocar o driver.js, vídeos ou imagens no tutorial, tutorial por tela além do Assistente, estatística de quem concluiu.
