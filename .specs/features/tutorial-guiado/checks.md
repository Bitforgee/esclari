# Checks: tutorial-guiado

Base `d6beca0`. Plano aprovado pelo dono em 25/11 (AD-087). Nada vai ao servidor.

| # | AC | Afirmação observável | Prova |
|---|---|---|---|
| C1 | 1, 7 | Sem a chave o tutorial abre no passo 1 "Bem-vindo ao Esclari", com "{n} de {total}", "Pular tutorial" e "Próximo" | `npm --prefix web test -- tutorial` exit 0 |
| C2 | 3, 4, 5, 6 | Um passo por item de `itensDo`, na ordem do menu, com o texto da tabela; "Em Gerir: " e aba Gerir no celular; Pronto aponta o menu da conta ou a aba Conta | idem (`passos do tutorial por perfil`) |
| C3 | 2 | Não abre em `trocar-senha` | idem |
| C4 | 8, 9, 10 | Na tela do Assistente entram "Escreva sua pergunta", "Anexar arquivo" e "Falar com atendente" depois do passo Assistente; passo sem alvo no DOM é pulado e o total conta só os mostrados | idem; `tutorial.ts` filtra pelo DOM |
| C5 | 11, 12, 13 | Concluir, Pular, fechar e Esc gravam `visto`; com a chave não abre sozinho | idem |
| C6 | 14 | "Tutorial" na Conta abre no passo 1 mesmo com a chave | idem |
| C7 | 15 | `localStorage` que lança: não abre sozinho, "Tutorial" abre | idem |
| C8 | 16 | `import()` falha: nada sozinho, aviso ao abrir por "Tutorial" | idem |
| C9 | 17 | Navegar com o tutorial aberto fecha sem gravar | idem |
| C10 | 18, 19, 20, 21, 22 | Foco no "Próximo"; Esc e setas; `role="dialog"` com título e descrição (do driver.js); foco devolvido; sem animação com `prefers-reduced-motion` | foco: `tutorial.test.tsx`; o resto é do driver.js e só foi lido no código (`allowKeyboardControl`, `animate`) |
| C11 | 26 | `driver.js` só no chunk carregado por `import()`: JS 11,3 KB gzip e CSS 1,3 KB gzip, fora do `index-*.js` | `tutorial.test.tsx` (só `tutorial.ts` cita `driver.js`) e `npm --prefix web run build` |
| C12 | 23, 24, 25 | Balão dentro da área em 360×780 e 844×390; botões e entradas "Tutorial" com 44 px | e2e Playwright (não rodado: sem a API de pé neste ciclo); CSS em `index.css` com `min-height: 44px` |

Notas:

- **`onDestroyed` do driver.js:** não é chamado nem no jsdom nem ao destruir por `destroy()` direto. A gravação da chave usa `onDestroyStarted` (chamado por fechar, Esc e Concluir) e o botão "Pular tutorial" chama a mesma função.
- **Testes globais:** `test/setup.ts` troca `acesso/tutorial` por um módulo que não abre nada, para o tutorial não tapar os outros testes; `acesso/tutorial.test.tsx` volta ao módulo real.
- **"10 MB":** o texto do passo usa espaço sem quebra (`10 MB`), exigido pelo teste de guideline C36.
- **Passo "Nova conversa":** entra pelo AC 9 quando o botão existe (`data-tutorial="nova-conversa"`).
