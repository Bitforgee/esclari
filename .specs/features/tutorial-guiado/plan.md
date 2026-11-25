# Tutorial guiado por perfil

Profile `ui` (feature com tela). Base: a definir no início do Build (`git rev-parse HEAD`).

## Problem

Quem entra no Esclari pela primeira vez não tem nada que mostre por onde começar. Nenhum arquivo de `web/src` tem tour, tutorial, onboarding ou "primeiros passos" (busca de 25/11). O aluno cai no Assistente e precisa descobrir sozinho três coisas: que pode anexar arquivo, que pode falar com um atendente a qualquer momento e onde acompanhar o que pediu ("Minhas solicitações"). O atendente cai na Fila e não sabe que precisa assumir o chamado antes de responder. O gestor recebe até 13 itens de menu, conforme as funções do seu tipo (AD-076), sem saber para que serve cada um. Quem paga é cada usuário no primeiro dia e a equipe da instituição, que responde o "como faço?" fora do sistema.

O pedido veio do dono do projeto (25/11): "colocar tutorial intuitivo para aprender a usar o sistema". Não há número de chamados de dúvida de uso, porque o produto não está em produção.

Depois desta feature, o primeiro acesso de cada usuário abre um tutorial curto. Ele destaca, um por um, os itens de menu que as funções do tipo do usuário liberam. Na tela do Assistente, destaca também o campo de mensagem, "Anexar arquivo" e "Falar com atendente". O usuário avança, volta, pula ou conclui pelo toque ou pelo teclado. O tutorial reabre por "Tutorial" no menu da conta e na tela Conta.

## Flow

Reusa `itensDo(permissoes)` e `abasDe` (`Autenticado.tsx`), que já decidem quais itens de menu cada tipo vê na barra lateral e na barra inferior. Reusa também o `Me` de `GET /api/auth/me` (`id` e `permissoes`) e o padrão `esclari-*` de `localStorage` (AD-058 door 3, AD-077 door 2), sem nada novo no servidor.

1. `Autenticado` (exists) monta a casca com `me` -> `useTutorial` (new, no door - placement per conventions, em `web/src/acesso/`) lê `localStorage['esclari-tutorial-1-{me.id}']` (door 2)
2. sem a chave e fora de `trocar-senha` -> `useTutorial` monta os passos com `passosDo(permissoes, tela)` (new, função pura): boas-vindas, um passo por item de `itensDo(permissoes)` (o alvo é `[data-tutorial="menu-{caminho}"]`, ou `menu-gerir` quando o item fica em "Gerir" no celular), os passos da tela do Assistente quando ela está aberta, e o encerramento
3. `useTutorial` carrega `driver.js` sob demanda (`import()`, door 1), descarta os passos cujo alvo não está no DOM e chama `drive()`
4. usuário avança, volta, pula (`Esc`, "Pular") ou conclui ("Concluir") -> `useTutorial` grava `'visto'` na chave (door 2)
5. "Tutorial" no menu da conta (`MenuUsuario`, exists) ou na tela `Conta` (exists) -> `useTutorial` abre os mesmos passos de novo, com ou sem a chave
6. out: nada vai ao servidor

## Impact

| Front | What changes |
| --- | --- |
| domain | novo termo: `tutorial`, a sequência de passos que destaca os itens de menu liberados pelo tipo do usuário e, no Assistente, os controles da conversa. Mora só no navegador |
| dependências | nova dependência de produção `driver.js` 1.11.0 (MIT), carregada sob demanda (door 1) |
| `Autenticado.tsx` | os links da barra lateral (`Barra`) e da barra inferior (`BarraDeAbas`) ganham `data-tutorial="menu-{caminho}"`; `MenuUsuario` ganha o item "Tutorial" antes de "Sair" |
| `acesso/Conta.tsx` | a lista ganha a linha "Tutorial" antes de "Trocar senha" |
| `assistente/Assistente.tsx` e `Anexos.tsx` | o campo de mensagem, "Anexar arquivo" e "Falar com atendente" ganham `data-tutorial` (`mensagem`, `anexar`, `atendente`). Se a feature do chat criar "Nova conversa" com `data-tutorial="nova-conversa"`, o passo entra sozinho (AC 9) |
| `index.css` | a classe do balão do tutorial usa os tokens existentes (`--popover`, `--popover-foreground`, `--border`, `--radius`, `--primary`) |
| tests | `web/src/test/estrutura.test.ts` não muda: o código entra na fatia `acesso`. Os testes de `Autenticado` que contam itens do menu do usuário passam a ver "Tutorial" |
| stored data | nada no banco. No aparelho, uma chave por usuário |
| docs | AD novo no `STATE.md` (dependência e chave), `GLOSSARIO.md` |

## Relations

None - nenhuma entidade nova e nenhum dado gravado no banco.

## Surface

None - nada novo é consumido fora do web; nenhuma rota muda.

## Landing

| One-way door | Literal shape | Alternative rejected |
| --- | --- | --- |
| 1. nova dependência de tour | `"driver.js": "1.11.0"` em `web/package.json` (MIT, sem dependências, publicada em 08/11/2026, mais de duas semanas antes de 25/11), importada só por `web/src/acesso/tutorial.ts` via `import('driver.js')` e `import('driver.js/dist/driver.css')`, fora do chunk de entrada | feito à mão com o `Popover` do shadcn já copiado: o `Popover` posiciona um balão, mas não escurece a página em volta do alvo, não rola até o alvo, não reposiciona com `ResizeObserver` quando a barra inferior ou o teclado mudam a área, e não prende o `Tab` entre o balão e o elemento destacado. O driver.js faz os quatro (`trapFocus`, `requireRefresh`, `allowKeyboardControl` com `Esc` e setas). Refazer isso é a parte difícil de um tour, e o `prompt-mobile-first.md` só pede justificativa para biblioteca nova, não a proíbe. As versões 1.12 a 1.14 têm menos de duas semanas e foram recusadas |
| 2. chave "já vi" no aparelho | `localStorage['esclari-tutorial-1-{id do usuário}'] = 'visto'`. O `1` é a versão dos passos: mudar os passos de forma que todos devam rever sobe para `2` | coluna `tutorial_visto_em` em `usuario`: precisa de migration, rota nova e mudança no `Me` para poupar o usuário de ver o tutorial uma segunda vez em outro aparelho, que custa um toque em "Pular". Chave sem o id do usuário: no computador do laboratório, o primeiro aluno marcaria o tutorial como visto para todos os seguintes |

- Nada mais é difícil de desfazer. Textos, ordem dos passos e o momento de abrir mudam por refatoração.

## Criteria

### S1: O primeiro acesso abre o tutorial com os passos do tipo do usuário (P1)

**Acceptance Criteria**

1. WHEN a casca autenticada abre e `localStorage['esclari-tutorial-1-{id}']` não existe THEN the system SHALL abrir o tutorial no passo 1, "Bem-vindo ao Esclari", com o texto "Vamos mostrar em poucos passos onde fica cada coisa. Use Próximo, ou as setas do teclado, para avançar."
2. WHILE a rota é `/:slug/trocar-senha` the system SHALL não abrir o tutorial; ele SHALL abrir na próxima tela da casca depois da troca
3. The system SHALL montar um passo para cada item de `itensDo(permissoes)`, na ordem do menu, com o título igual ao rótulo do item e o texto da tabela abaixo, e não SHALL montar passo para item que o tipo do usuário não libera
4. WHILE a largura é menor que 768 px (ou o celular está deitado, AD-052) the system SHALL apontar o passo de um item fixo para a aba dele na barra inferior, e o de um item que fica em "Gerir" para a aba "Gerir", com o texto do item precedido de "Em Gerir: "
5. WHILE a largura é de 768 px ou mais the system SHALL apontar cada passo de item para o link dele na barra lateral, aberta ou recolhida
6. The system SHALL terminar com o passo "Pronto", apontado para o menu da conta (barra lateral) ou para a aba "Conta" (barra inferior), com o texto "Você pode rever este tutorial quando quiser em Conta › Tutorial."
7. The system SHALL mostrar em cada passo o progresso "{n} de {total}" e os botões "Anterior" (oculto no primeiro), "Próximo" ("Concluir" no último) e "Pular tutorial"

| Item (`caminho`) | Texto do passo |
| --- | --- |
| `assistente` | "Tire suas dúvidas aqui. O assistente responde com as orientações publicadas pela instituição." |
| `solicitacoes` | "Acompanhe aqui os atendimentos que você abriu e responda quando a equipe pedir." |
| `fila` | "Os chamados do seu setor chegam aqui. Abra um, toque em Assumir para ficar responsável e responda ao aluno; se não for com o seu setor, use Encaminhar." |
| `chamados` | "Todos os chamados da instituição, com busca e filtros, para consulta." |
| `indicadores` | "Os números do atendimento: quanto o assistente resolve, quanto chega e se a equipe responde no prazo." |
| `artigos` | "A base de conhecimento: os artigos que o assistente usa como fonte para responder." |
| `documentos` | "Os documentos em PDF da instituição, também usados como fonte pelo assistente." |
| `usuarios` | "Cadastre as pessoas da equipe e defina o tipo de cada uma." |
| `tipos` | "Os tipos de usuário e as funções que cada tipo libera." |
| `matriculas` | "Importe as matrículas dos alunos por planilha CSV." |
| `cadastros` | "Setores, categorias, cursos, respostas prontas e os fluxos que levam cada chamado ao setor certo." |
| `aparencia` | "O nome, a cor e o logotipo da instituição no Esclari." |
| `integracoes` | "A ligação com o Moodle e com outros sistemas." |

**Independent test:** entrar com um tipo que tem só `assistente.usar` (vê boas-vindas, Assistente, Minhas solicitações, os passos da conversa e Pronto) e com o `GESTOR` (vê os 11 itens de menu da equipe e Pronto).

### S2: Na tela do Assistente o tutorial mostra a conversa (P1)

**Acceptance Criteria**

8. WHILE a tela aberta é `/:slug/assistente`, WHEN o tutorial monta os passos THEN the system SHALL incluir, logo depois do passo do item `assistente`, os passos "Escreva sua pergunta" (campo de mensagem: "Escreva aqui e aperte Enter para enviar. Shift+Enter quebra a linha."), "Anexar arquivo" ("Envie uma foto ou um PDF de até 10 MB junto com a pergunta.") e "Falar com atendente" ("A qualquer momento, peça para falar com uma pessoa da equipe.")
9. IF o alvo de um passo não está na página quando o tutorial abre THEN the system SHALL pular esse passo, sem erro, e o total do progresso SHALL contar só os passos mostrados
10. WHILE a conversa está encerrada e o campo de mensagem não aparece the system SHALL pular os três passos da conversa (AC 9)

**Independent test:** abrir `/univag/assistente` sem a chave e ver os três passos da conversa depois do passo "Assistente"; abrir em `/univag/solicitacoes` e não vê-los.

### S3: Pular, concluir, reabrir (P1)

**Acceptance Criteria**

11. WHEN o usuário toca "Concluir" no último passo THEN the system SHALL fechar o tutorial e gravar `localStorage['esclari-tutorial-1-{id}'] = 'visto'`
12. WHEN o usuário toca "Pular tutorial", o botão fechar do balão ou aperta `Esc` THEN the system SHALL fechar o tutorial e gravar a mesma chave
13. WHILE a chave existe the system SHALL não abrir o tutorial sozinho
14. WHEN o usuário escolhe "Tutorial" no menu da conta da barra lateral ou na lista da tela Conta THEN the system SHALL abrir o tutorial no passo 1, com ou sem a chave
15. IF ler ou gravar o `localStorage` lança exceção THEN the system SHALL não abrir o tutorial sozinho, e "Tutorial" SHALL continuar abrindo-o
16. IF `import('driver.js')` falha THEN the system SHALL não mostrar nada sozinho e, ao abrir por "Tutorial", SHALL mostrar o aviso "Não foi possível abrir o tutorial. Verifique a conexão e tente de novo." (Sonner)
17. WHEN o usuário navega para outra tela com o tutorial aberto THEN the system SHALL fechar o tutorial sem gravar a chave

**Independent test:** concluir, recarregar (não abre), tocar "Tutorial" na Conta (abre), apertar `Esc` (fecha).

### S4: Teclado e leitor de tela (P1)

**Acceptance Criteria**

18. WHEN um passo abre THEN the system SHALL mover o foco para o botão "Próximo" (ou "Concluir") do balão
19. WHILE o tutorial está aberto the system SHALL avançar com `→`, voltar com `←`, fechar com `Esc` e manter o `Tab` dentro do balão e do elemento destacado
20. The system SHALL dar ao balão `role="dialog"`, `aria-labelledby` apontando o título do passo e `aria-describedby` apontando o texto e o progresso
21. WHEN o tutorial fecha THEN the system SHALL devolver o foco ao elemento que o tinha antes de abrir (ou ao `main` quando abriu sozinho)
22. WHILE o usuário pede menos movimento (`prefers-reduced-motion: reduce`) the system SHALL abrir o tutorial sem animação (`animate: false`)

**Independent test:** abrir o tutorial só com teclado, percorrer com as setas, fechar com `Esc` e ver o foco de volta em "Tutorial".

### S5: Celular, deitado e toque (P1)

**Acceptance Criteria**

23. WHEN o tutorial abre em 360×780 THEN the system SHALL mostrar o balão inteiro dentro da área visível, com margem de pelo menos 16 px das laterais, sem rolagem horizontal, e o elemento destacado visível
24. WHEN o tutorial abre em 844×390 THEN the system SHALL mostrar o balão inteiro dentro da área visível ao lado ou acima do alvo, sem rolagem horizontal
25. The system SHALL dar aos botões "Anterior", "Próximo", "Concluir", "Pular tutorial" e fechar do balão, e às entradas "Tutorial" do menu e da Conta, um alvo de toque de pelo menos 44 px de altura
26. The system SHALL não carregar o código do driver.js no chunk de entrada do build (só no chunk carregado por `import()`)

**Independent test:** Playwright em 360×780 e 844×390, com um tipo de 5 itens (barra inferior com "Gerir").

## Out of scope

| Excluded | Why |
| --- | --- |
| tutorial dentro das telas da equipe (chamado aberto, editor de fluxo, Cadastros) | as ações do atendente só existem com um chamado aberto, que o primeiro acesso não tem; o texto do passo "Fila" explica Assumir, Responder e Encaminhar |
| lembrar "já vi" no servidor, entre aparelhos | ver door 2; rever o tutorial num segundo aparelho custa um toque |
| tutorial no console da plataforma (`/plataforma`) | o operador é da equipe do Esclari, não da instituição |
| vídeo, central de ajuda ou artigos de ajuda | não foi pedido; o tutorial é o "aprender a usar" pedido |
| passo de "Nova conversa" | o botão é criado por outra feature (chat); o passo entra pela regra do AC 9 quando o alvo existir, com o texto que essa feature definir |

## Assumptions

| Assumption | Chosen default | Rationale | Confirmed? |
| --- | --- | --- | --- |
| "intuitivo" quer dizer tour guiado com destaque, não página de ajuda | tour de 3 a 18 passos sobre a própria tela | é o padrão de primeiro acesso dos SaaS (destaque + balão), e não tira o usuário da tela | n |
| abrir sozinho no primeiro acesso | sim, sempre que a chave não existe e a rota não é `trocar-senha` | "aprender a usar" pede que o usuário novo o veja sem procurar; "Pular" custa um toque | n |
| quem entrou antes desta feature também vê uma vez | sim (a chave não existe para ninguém) | o sistema não está em produção; a equipe de testes vê uma vez e pula | n |
| aparência do balão | tokens existentes do `Popover` do shadcn e o `Button` (`default` para "Próximo"/"Concluir", `ghost` para "Pular tutorial"), escurecimento do driver.js padrão (`overlayOpacity` 0.7) | AGENTS.md proíbe valor visual inventado; são os valores do tema e o padrão da biblioteca | n |
| tamanho aceitável do chunk do tutorial | até 15 KB gzip, medido no `npm run build` | o driver.js anuncia ser leve e sem dependências; o número exato só sai do build | n |

**Open questions:** none - all resolved or logged above.

## Observable

| Surface | Decision | Landing |
| --- | --- | --- |
| balão do tutorial | empty state | AC 9 (passo sem alvo some); boas-vindas e Pronto sempre existem (AC 1, AC 6) |
| balão do tutorial | loading state | n/a - o `import()` termina antes de mostrar; sem estado intermediário visível |
| balão do tutorial | error state | AC 15, AC 16 |
| balão do tutorial | unauthorised state | AC 3 (só itens liberados pelo tipo) |
| balão do tutorial | density and ordering | AC 3 (ordem do menu), AC 7 (progresso) |
| balão do tutorial | destructive action confirms | n/a - pular não apaga nada; "Tutorial" reabre |
| balão do tutorial | celular 360×780 | AC 23 |
| balão do tutorial | celular deitado 844×390 | AC 24 |
| balão do tutorial | teclado aberto | n/a - o tutorial não põe foco em campo de texto (AC 18 foca o botão), então o teclado do celular não abre durante ele |
| balão do tutorial | toque | AC 25 |
| menu da conta e tela Conta | item "Tutorial" | AC 14, AC 25 |
| copy dos passos | estrutura, tom, o que fazer depois | AC 1, AC 3 (tabela), AC 6, AC 8 |

### As nove dimensões (resumo; o registro com checks vai em `checks.md` `## Swept`)

| Dimension | Landing |
| --- | --- |
| Validation and bounds | AC 3 (só itens do tipo), AC 9 (alvo ausente) |
| Failure and partial failure | AC 15, AC 16 |
| Idempotency, retry, duplicates | AC 13 (não reabre sozinho), AC 14 (reabrir não duplica: abre no passo 1 de um tour só) |
| Authorization and rate limits | AC 3 - o tutorial só nomeia o que o tipo já vê no menu; sem rota |
| Concurrency and ordering | AC 17 (navegar fecha o tutorial, sem passo apontando tela antiga) |
| Data lifecycle | AC 11, AC 12 (chave gravada); door 2 (versão na chave) |
| External-dependency failure | AC 16 (chunk do driver.js não carrega) |
| State transitions | AC 11 a AC 14 (nunca visto -> aberto -> visto -> reaberto) |
| Observability | n/a - nada vai ao servidor; uso do tutorial não é medido nesta feature |

## Sources

- Pedido do dono, 25/11/2026: "colocar tutorial intuitivo para aprender a usar o sistema"
- driver.js: licença MIT e datas de versão (`npm view driver.js`, 25/11/2026); foco preso, `Esc` e setas, refresh por `ResizeObserver` - [repositório, `events.ts`](https://github.com/nilbuild/driver.js/blob/master/packages/driver/src/events.ts); textos dos botões e progresso - [guia do popover](https://github.com/nilbuild/driver.js/blob/master/apps/docs/src/content/guides/popover.mdx)
- AD-052 (barra inferior e "Gerir"), AD-076 (funções por tipo), `.specs/prompt-mobile-first.md` seção 5
