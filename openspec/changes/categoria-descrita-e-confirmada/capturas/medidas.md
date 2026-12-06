# Tarefa 3.5: diálogo "Falar com um atendente?" no celular

Medido por `web/e2e/classificacao-real.spec.ts` (Playwright do projeto, Chromium, API local em :8080 com o modelo falso em :8090 devolvendo `alternativas`), com `E2E_CAPTURAS` apontando para esta pasta. O MCP `playwright` não existe nesta sessão; o mesmo roteiro é executado pelo Playwright do projeto.

| Tela | Altura de cada `label` das 4 opções (`getBoundingClientRect().height`) | Botão "Falar com atendente" |
|---|---|---|
| 360×780 | 44, 44, 44, 44 | visível depois de `scrollIntoViewIfNeeded` (`0 <= y` e `y + altura <= 780`) |
| 844×390 | 44, 44, 44, 44 | visível depois de `scrollIntoViewIfNeeded` (`0 <= y` e `y + altura <= 390`) |

- Nenhum rádio marcado ao abrir; botão desativado até a escolha (capturas `dialogo-360x780.png` e `dialogo-844x390.png`).
- Tocar (`tap`, contexto com `hasTouch`) no texto "Financeiro …" marca o rádio e habilita o botão; tocar no botão cria o chamado.

Comando: `E2E_CAPTURAS=<esta pasta> npm --prefix web run e2e -- classificacao-real` → 3 passed.
