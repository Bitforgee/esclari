# Conferência no navegador (tarefa 6.3)

Feita em 07/12 com o Playwright do projeto contra o container em :8080, com dados fictícios e API simulada nas rotas de cadastro. O MCP `playwright` citado na tarefa não existe nesta sessão (mesmo desvio da change `categoria-descrita-e-confirmada`). "Teclado aberto" é simulado com a metade da altura da tela.

## Rolagem horizontal

```
lista 1440x900: scrollWidth=1440 innerWidth=1440
painel 1440x900: scrollWidth=1440 innerWidth=1440
teste 1440x900: scrollWidth=1440 innerWidth=1440
lista 360x780: scrollWidth=360 innerWidth=360
painel 360x780: scrollWidth=360 innerWidth=360
teste 360x780: scrollWidth=360 innerWidth=360
lista 844x390: scrollWidth=844 innerWidth=844
painel 844x390: scrollWidth=844 innerWidth=844
teste 844x390: scrollWidth=844 innerWidth=844
```

As medições acima usaram nomes curtos e poucos valores, o que escondeu a rolagem lateral do painel (achado N-1 da segunda verificação).

## Nomes longos e muitos valores

`web/e2e/editor-fluxo-cheio.spec.ts`, em 1440×900, 360×780, 844×390 e 667×375, com dados fictícios: 10 cursos (um com 65 caracteres), um caminho com 6 cursos, 12 semestres, 4 turnos e 3 modalidades, e um setor de nome longo. Afirma que nada passa da largura na lista, no painel, no diálogo de teste e no resultado, que a contagem e "Remover condição" ficam visíveis e que as opções abertas cabem na tela (`npm run e2e -- editor-fluxo`: 22 passed).

## Alvos de toque e diálogo de teste

A primeira medição deste arquivo dizia "abaixo de 44: nenhum", mas não media links nem conferia se o diálogo cabia na tela. A verificação independente achou o link "Fluxos" da trilha com 43×44 e o diálogo "Testar um aluno" cortado em 844×390. Os dois foram corrigidos e passaram a ser afirmados por `web/e2e/editor-fluxo-celular.spec.ts`, em 360×780 e 844×390 (`npm run e2e -- editor-fluxo`: 18 passed):

- botões da página com 44 px de altura e links com 44×44 px;
- diálogo de teste inteiro dentro da tela, com "Fechar" visível e botões e listas com 44×44 px; em 844×390 o diálogo rola até o botão "Testar";
- painel em tela inteira, com "Concluir" visível e botões, listas, campos e opções com 44×44 px.

## Capturas

- `busca-teclado-360x780.png`
- `busca-teclado-844x390.png`
- `dialogo-360x780.png`
- `dialogo-844x390.png`
- `lista-1440x900.png`
- `lista-360x780.png`
- `lista-844x390.png`
- `painel-1440x900.png`
- `painel-360x780.png`
- `painel-844x390.png`
- `teste-1440x900.png`
- `teste-360x780.png`
- `painel-cheio-1440x900.png`
- `painel-cheio-360x780.png`
- `teste-cheio-360x780.png`
