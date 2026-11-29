# Checks: tutorial-guiado

Profile: ui
Plan: `.specs/features/tutorial-guiado/plan.md`

## Intent

Base `d6beca0`. Plano aprovado pelo dono em 25/11 (AD-087). Nada vai ao servidor.

## Checks

**C1** - Sem a chave o tutorial abre no passo 1 "Bem-vindo ao Esclari", com "{n} de {total}", "Pular tutorial" e "Próximo" (AC 1, 7)
Proof: `npm --prefix web test -- tutorial` exit 0

**C2** - Um passo por item de `itensDo`, na ordem do menu, com o texto da tabela; "Em Gerir: " e aba Gerir no celular; Pronto aponta o menu da conta ou a aba Conta (AC 3, 4, 5, 6)
Proof: `npm --prefix web test -- tutorial -t "passos do tutorial por perfil"`

**C3** - Não abre em `trocar-senha` (AC 2)
Proof: `npm --prefix web test -- tutorial`

**C4** - Na tela do Assistente entram "Escreva sua pergunta", "Anexar arquivo" e "Falar com atendente" depois do passo Assistente; passo sem alvo no DOM é pulado e o total conta só os mostrados (AC 8, 9, 10)
Proof: `npm --prefix web test -- tutorial`; `tutorial.ts` filtra pelo DOM

**C5** - Concluir, Pular, fechar e Esc gravam `visto`; com a chave não abre sozinho (AC 11, 12, 13)
Proof: `npm --prefix web test -- tutorial`

**C6** - "Tutorial" na Conta abre no passo 1 mesmo com a chave (AC 14)
Proof: `npm --prefix web test -- tutorial`

**C7** - `localStorage` que lança: não abre sozinho, "Tutorial" abre (AC 15)
Proof: `npm --prefix web test -- tutorial`

**C8** - `import()` falha: nada sozinho, aviso ao abrir por "Tutorial" (AC 16)
Proof: `npm --prefix web test -- tutorial`

**C9** - Navegar com o tutorial aberto fecha sem gravar (AC 17)
Proof: `npm --prefix web test -- tutorial`

**C10** - Foco no "Próximo"; Esc e setas; `role="dialog"` com título e descrição (do driver.js); foco devolvido; sem animação com `prefers-reduced-motion` (AC 18, 19, 20, 21, 22)
Proof: foco: `npm --prefix web test -- tutorial.test.tsx`; o resto é do driver.js e só foi lido no código (`allowKeyboardControl`, `animate`)

**C11** - `driver.js` só no chunk carregado por `import()`: JS 11,3 KB gzip e CSS 1,3 KB gzip, fora do `index-*.js` (AC 26)
Proof: `npm --prefix web test -- tutorial.test.tsx` (só `tutorial.ts` cita `driver.js`) e `npm --prefix web run build`

**C12** - Balão dentro da área em 360×780 e 844×390; botões e entradas "Tutorial" com 44 px (AC 23, 24, 25)
Proof: e2e Playwright (não rodado: sem a API de pé neste ciclo); CSS em `index.css` com `min-height: 44px`

## Coverage

| Set (size) | Member -> proof | Unproven |
| --- | --- | --- |
| Landing doors (2) | door 1 `driver.js` só via `import()` C11 · door 2 chave `esclari-tutorial-1-{id}` = `visto` C5 | door 1: a versão `"driver.js": "1.11.0"` em `web/package.json` não tem check (só conferida no verification) |
| roteiros por perfil (3) | aluno (só `assistente.usar`) C1 · atendente com `fila` C2 · `GESTOR` com 11 itens C2 | atendente e `GESTOR`: nenhum teste monta a casca com essas permissões |
| passos do aluno no Assistente (7) | boas-vindas C1 · Assistente C2 · Minhas solicitações C2 · "Escreva sua pergunta" C4 · "Anexar arquivo" C4 · "Falar com atendente" C4 · Pronto C2 | "Anexar arquivo" e "Falar com atendente" nunca mostrados pela casca; total no Assistente sem asserção |
| passos pulados sem alvo (AC 9, 10) (2) | alvo ausente no DOM C4 · conversa encerrada C4 | os 2: filtro de DOM sem teste (F1 sobreviveu); conversa encerrada sem teste |
| textos dos itens de menu, tabela do AC 3 (13) | `assistente` C2 · `solicitacoes` C2 · `fila` C2 · `chamados` C2 · `indicadores` C2 · `artigos` C2 · `documentos` C2 · `usuarios` C2 · `tipos` C2 · `matriculas` C2 · `cadastros` C2 · `aparencia` C2 · `integracoes` C2 | 11 textos sem asserção literal (todos menos `assistente` e `usuarios`) |
| alvo por largura (AC 4, 5, 6) (4) | item fixo -> aba da barra inferior C2 · item em Gerir -> aba Gerir com "Em Gerir: " C2 · 768 px ou mais -> link da barra lateral C2 · Pronto -> menu da conta ou aba Conta C2 | ligação na casca (F3 sobreviveu: só a função pura é testada); celular deitado (AD-052) sem teste |
| elementos do balão (AC 7) (5) | progresso "{n} de {total}" C1 · "Anterior" oculto no primeiro C1 · "Próximo" C1 · "Concluir" no último C5 · "Pular tutorial" C1 | "Anterior": nenhum check o afirma |
| saídas do tutorial (AC 11, 12, 17) (5) | Concluir C5 · Pular C5 · fechar (X) C5 · Esc C5 · navegar C9 | fechar (X): nenhum teste o exercita |
| entradas "Tutorial" (AC 14) (2) | menu da conta da barra lateral C6 · lista da tela Conta C6 | menu da conta da barra lateral: C6 só afirma a Conta e o teste só usa `/conta` |
| teclas (AC 19) (4) | `→` C10 · `←` C10 · `Esc` C5 · `Tab` preso no balão C10 | `→` e `←` só lidas no driver.js, sem teste; `Tab` preso: nenhum check o afirma |
| atributos do balão (AC 20) (3) | `role="dialog"` C10 · `aria-labelledby` título C10 · `aria-describedby` texto e progresso C10 | `aria-describedby` aponta só a descrição, não o progresso |
| destino do foco ao fechar (AC 21) (2) | elemento que tinha o foco C10 · `main` quando abriu sozinho C10 | os 2 sem teste; o recuo para o `main` nunca acontece (`useTutorial.ts:65`) |
| telas de celular, `## Observable` (3) | 360×780 C12 · 844×390 C12 · toque C12 | as 3, sem e2e |
| alvos de 44 px (AC 25) (7) | "Anterior" C12 · "Próximo" C12 · "Concluir" C12 · "Pular tutorial" C12 · fechar C12 · "Tutorial" do menu C12 · "Tutorial" da Conta C12 | os 7, sem e2e (só CSS) |

- Surface e Relations são `None` no plano: nenhuma rota e nenhuma entidade, sem linha aqui.

## Swept

- validation: C2 (só itens do tipo), C4 (alvo ausente)
- failure modes: C7, C8
- idempotency: C5 (não reabre sozinho), C6 (reabrir não duplica: abre no passo 1 de um tour só)
- authorization: C2 - o tutorial só nomeia o que o tipo já vê no menu; sem rota
- concurrency: C9 (navegar fecha o tutorial, sem passo apontando tela antiga)
- data lifecycle: C5 (chave gravada); door 2 (versão na chave)
- dependency failure: C8 (chunk do driver.js não carrega)
- state transitions: C5, C6 (nunca visto -> aberto -> visto -> reaberto)
- observability: n/a - nada vai ao servidor; uso do tutorial não é medido nesta feature

## Notas

- **`onDestroyed` do driver.js:** não é chamado nem no jsdom nem ao destruir por `destroy()` direto. A gravação da chave usa `onDestroyStarted` (chamado por fechar, Esc e Concluir) e o botão "Pular tutorial" chama a mesma função.
- **Testes globais:** `test/setup.ts` troca `acesso/tutorial` por um módulo que não abre nada, para o tutorial não tapar os outros testes; `acesso/tutorial.test.tsx` volta ao módulo real.
- **"10 MB":** o texto do passo usa espaço sem quebra (`10 MB`), exigido pelo teste de guideline C36.
- **Passo "Nova conversa":** entra pelo AC 9 quando o botão existe (`data-tutorial="nova-conversa"`).
