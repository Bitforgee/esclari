# Tasks

Prova de todas: comandos rodados da raiz. `npm --prefix web test` = Vitest; `npm --prefix web exec tsc -- --noEmit` = tipos. Telas conferidas no navegador (MCP `playwright`) antes de "pronto".

## 1. Reproduzir e confirmar a causa

- [x] 1.1 Com a API e o web rodando (`docker compose up -d --build`, depois `npm --prefix web run e2e:preparar`) e um gestor da instituição `demo` sem a chave `esclari-tutorial-1-{id}`, o tutorial é aberto em 360×780, 844×390 e 1280×800 e cada passo é registrado com screenshot e o texto do progresso; a saída é a lista "causa 1/2/3 confirmada ou descartada" em `verification.md` da change. Prova: a lista existe com ao menos um screenshot por tamanho; se uma causa do `proposal.md` for descartada ou surgir outra, parar e perguntar antes da 2.
- [x] 1.2 Conferir que a seção "Pesquisa de UI/UX" do `design.md` tem as 7 fontes com link. Prova: `grep -o "https://[^)]*" openspec/changes/revisao-do-tutorial/design.md | wc -l` >= 7.

## 2. Passos e textos (`passosDoTutorial.ts`)

- [x] 2.1 Os 20 textos da tabela do `design.md` entram em `Textos` e `DaConversa`, e a boas-vindas e o "Pronto" usam o texto da tabela. Prova: teste novo em `tutorial.test.tsx` compara cada texto com a tabela; `npm --prefix web test -- acesso` passa.
- [x] 2.2 Nenhum texto passa de 140 caracteres nem de 2 frases, para o tipo que libera todos os itens (desktop e celular). Prova: teste `todos os textos cabem no limite` passa; ao subir um texto para 141 caracteres à mão o teste falha (falha injetada, desfeita depois).
- [x] 2.3 No celular, `passosDo` devolve exatamente um passo `menu-gerir`, com título "Gerir" e texto "Aqui ficam " + os rótulos dos itens de Gerir liberados, e nenhum passo de item que mora em Gerir. Prova: teste com `GESTOR` em `celular: true` conta 1 passo `menu-gerir`; `npm --prefix web test -- acesso` passa.
- [x] 2.4 A boas-vindas informa N = número de passos que serão mostrados. Prova: teste abre o tutorial do tipo só-aluno e lê "Em 6 passos" (ou o N real do cenário) igual ao "Passo 1 de 6".

## 3. Contagem, balão e CSS (`tutorial.ts`, `index.css`)

- [x] 3.1 O balão mostra "Passo n de N" por conta própria (`showProgress: false`), n e N calculados sobre os alvos presentes no DOM; ao avançar 3 vezes mostra "Passo 2", "3" e "4" de N sem saltos. Prova: teste em `tutorial.test.tsx` clica "Próximo" 3 vezes e lê os textos; passa.
- [x] 3.1b A barra de progresso mostra largura n/N com `role="progressbar"` e `aria-valuenow`=n, `aria-valuemax`=N, já preenchida no passo 1; "Pular tutorial" aparece em todos os passos. Prova: teste lê `aria-valuenow` nos passos 1, 2 e último e acha o botão Pular em cada um.
- [x] 3.2 Quando o alvo de um passo some do DOM depois da abertura, o contador recalcula N e não salta. Prova: teste remove um alvo do DOM no passo 2 e confere que o passo 3 mostra "Passo 3 de N-1" e que nenhum número é pulado; falha injetada: voltar ao `progressText` do driver faz o teste falhar.
- [x] 3.3 O rodapé tem três linhas (progresso; Anterior + Próximo; Pular tutorial) e o título não fica sob o botão fechar. Prova: screenshot em 360×780, 844×390 e 1280×800 (Playwright MCP) mostra o balão inteiro, sem rolagem horizontal; `document.documentElement.scrollWidth <= innerWidth` e cada botão com altura >= 44 px, lidos por `evaluate` no mesmo script.
- [x] 3.4 Tema escuro: texto e botões do balão legíveis (contraste AA) com os tokens existentes. Prova: screenshot no tema escuro e a razão de contraste de `--popover-foreground` sobre `--popover` e de `--primary-foreground` sobre `--primary` calculada e registrada em `verification.md` (>= 4.5).
- [x] 3.5 Continua valendo o AD-087: chave, esc, Pular, navegação, foco, `prefers-reduced-motion`, falha de `localStorage` e de `import()`. Prova: `npm --prefix web test` (suíte inteira) sai com exit 0, sem teste apagado nem asserção enfraquecida além dos textos trocados.

## 4. Fechamento

- [x] 4.1 `AD-095` entra em `openspec/decisoes.md` (contador próprio sobre alvos presentes; limite de 140 caracteres e 2 frases). Prova: `grep -n "AD-095" openspec/decisoes.md` mostra a linha, e o número foi conferido depois de `git pull`.
- [ ] 4.2 Gates do `web/` e build. Prova: `npm --prefix web exec tsc -- --noEmit`, `npm --prefix web test`, `npm --prefix web run build`, `crapper` abaixo de CRAP 10 e `dryer` sem candidato a 0.8 (dentro de `web/`) saem com exit 0.
- [ ] 4.3 Verify independente (subagente `spec-reviewer`, `<base>..HEAD`): PASS/FAIL por tarefa, com ao menos uma falha injetada por área testada (textos, contador, CSS), em `verification.md`. Prova: `verification.md` com todos os itens PASS.
