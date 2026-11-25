# Chat do assistente como o do ChatGPT

Profile `ui` (feature com tela). Base: `d2aa01e`.

## Problem

O aluno não consegue começar uma conversa nova sem sair da tela do assistente. A tela guarda a conversa no estado do componente `Assistente` (`web/src/assistente/Assistente.tsx:425`), e não há botão "Nova conversa" nem rota por conversa. Tocar em "Assistente" no menu, estando na própria rota `/:slug/assistente`, não remonta a tela. Depois de encerrar ou transferir, o compositor some e só resta o aviso. O dono relatou (25/11): "não está intuitivo como começar sempre um novo chat, pois atualmente tenho que ir para minhas solicitações e voltar".

O compositor e os anexos também ficam aquém do que o aluno conhece do ChatGPT:

- O compositor é uma caixa de canto reto com o botão "Enviar" escrito (AD-045).
- O arquivo escolhido aparece como um selo de texto de `max-h-16` com um "x" de 16 px (`Anexos.tsx:63-80`), abaixo dos 44 px de toque do AGENTS e do `prompt-mobile-first.md`.
- A foto enviada aparece só como link com clipe (`LinkDeAnexo.tsx`), que abre outra aba. O aluno e o atendente não veem a imagem na conversa.
- Só Enter e Shift+Enter funcionam como atalho no chat.

O dono pediu (25/11): "melhorar o campo de enviar mensagem, deixar igual o do ChatGPT", "quando anexamos um documento está muito pequeno, vamos copiar o ChatGPT", "abrir visualização de fotos no chat" e "deixar atalhos de acessibilidade como Enter etc.". Não há medida de uso, porque não há produção.

Depois desta feature:

- **Nova conversa:** o aluno começa uma conversa nova pelo botão "Nova conversa", pelo atalho Ctrl+Shift+O (o mesmo do ChatGPT) ou pelo item "Assistente" do menu quando a conversa já terminou.
- **Compositor:** é uma caixa arredondada com "+" à esquerda e um botão redondo de seta à direita.
- **Anexos no compositor:** aparecem como cartões, a foto com miniatura e o PDF com ícone, nome e tipo.
- **Fotos na conversa:** aparecem como miniatura e abrem num visualizador na própria tela, também no detalhe do chamado.
- **Atalhos:** Ctrl+/ mostra a lista deles.

## Flow

O que já existe é reusado, sem criar outro igual:

- O `Dialog` do shadcn (`web/src/ui/dialog.tsx`) para o visualizador, a confirmação e a lista de atalhos.
- O `Tooltip` (exists) de `web/src/ui/tooltip.tsx`.
- `useAnexos` (exists) e `BotaoAnexar` (exists), de `Anexos.tsx`.
- O `enviarComEnter` (exists).
- As rotas `GET /api/conversas/anexos/{id}` e `GET /api/anexos/{id}`. Elas já devolvem o arquivo com o `Content-Type` gravado e servem de `src` para a miniatura.

Nenhuma rota da API muda.

1. aluno toca "Nova conversa", aperta Ctrl+Shift+O ou toca "Assistente" no menu -> `Assistente` (exists) decide: conversa em andamento pede confirmação (door 1); conversa terminada ou vazia volta ao estado inicial (boas-vindas, compositor vazio, 0 anexos)
2. o primeiro envio da conversa nova -> `POST /api/conversas` (exists, sem mudança); a conversa anterior fica aberta no servidor e é fechada pela tarefa de abandono que já existe (AD-075, `prazo_abandono`)
3. aluno escolhe arquivos -> `useAnexos` (exists) -> `Selos` (exists, refeito como cartões) mostra a miniatura por `URL.createObjectURL` e libera a URL ao remover ou desmontar
4. mensagem com anexo de imagem -> `LinkDeAnexo` (exists, em `Assistente.tsx` e `chamados/Conversa.tsx`) passa a mostrar miniatura para `image/jpeg` e `image/png`; o toque abre o visualizador (door 3) com as imagens da mesma conversa; PDF continua link
5. tecla pressionada em qualquer tela autenticada -> `Autenticado` (exists) trata Ctrl+Shift+O e Ctrl+/ (door 2); "/" é tratado só no `Assistente`; Ctrl+B (`ui/sidebar.tsx`) e Ctrl+S (`EdicaoDoFluxo.tsx`) não mudam

## Impact

| Front | What changes |
| --- | --- |
| domain | termo novo: `nova conversa`. É o estado inicial do `Assistente` sem `conversaId`; não cria nada no servidor até o primeiro envio |
| domain | termo existente: `compositor` (AD-045) era caixa de canto reto com "Enviar" escrito e botões rentes à borda. Passa a caixa arredondada com "+" e seta redonda com folga interna. Quem ramifica nele hoje: `e2e/chat.spec.ts` ("bordas alinhadas" afirma a direita do Enviar rente à caixa, com 1 px de tolerância), `src/assistente/icones.test.tsx:8` ("Enviar escrito", sem ícone), `e2e/ux.spec.ts:674`, `e2e/arranjo.spec.ts:57` e `:478`, `e2e/ajustes.spec.ts:90`, `e2e/casca.spec.ts:495`, `e2e/identidade.spec.ts:604`, `e2e/guidelines.spec.ts:179` |
| domain | termo existente: `selos` dos anexos (`Anexos.tsx`) viram cartões; `e2e/chat.spec.ts` "selos dentro da caixa" e `src/assistente/anexos.test.tsx` acham pelo rótulo "Remover {nome}", que fica |
| web | `LinkDeAnexo` ganha a forma de miniatura para imagem; quem o usa: `Assistente.tsx:119`, `chamados/Conversa.tsx:98` e `:113` |
| nomes acessíveis | ficam iguais: "Mensagem", "Anexar arquivo", "Enviar", "Remover {nome}", "Falar com atendente", "Encerrar conversa". Os testes que acham por nome continuam valendo |
| API | nenhuma rota nova nem mudança de corpo |
| stored data | nada no banco nem no aparelho |
| docs | AD novo no `STATE.md`: o compositor do AD-045 é substituído, e os atalhos viram contrato com o usuário |

## Relations

None - nenhuma entidade nova e nenhuma mudança de dados gravados.

## Surface

None - nenhuma rota nova nem assinatura alterada; a tela usa as rotas de anexo e de conversa que já existem.

## Landing

| One-way door | Literal shape | Alternative rejected |
| --- | --- | --- |
| 1. nova conversa com uma em andamento | diálogo "Começar uma nova conversa?" com o texto "A conversa atual não poderá ser retomada aqui." e os botões "Voltar à conversa" e "Nova conversa"; sem chamada à API: a conversa antiga é fechada pela tarefa de abandono | `POST /api/conversas/{id}/encerrar` antes de abrir a nova grava desfecho "encerrada pelo aluno" e muda os indicadores de autoatendimento (AD-060) sem o aluno ter encerrado. Abrir sem perguntar, como o ChatGPT, perde a conversa sem volta, porque aqui não há histórico de conversas |
| 2. atalhos de teclado como contrato com o usuário | Ctrl+Shift+O (⌘+Shift+O no Mac) = nova conversa; `/` fora de campo de texto = foco no compositor; Ctrl+/ (⌘+/) = lista de atalhos; Enter = enviar; Shift+Enter = nova linha; Esc = fechar janela ou visualizador. Tabela única `Atalhos` em `web/src/atalhos.ts`, lida pela lista de Ctrl+/ | Shift+Esc para focar o compositor, como o ChatGPT: o Chrome no Windows usa Shift+Esc para o gerenciador de tarefas, e a página não recebe a tecla. Biblioteca de atalhos (`react-hotkeys-hook`): dependência nova para três teclas. Atalhos soltos por tela, como `useAtalhoDeSalvar`: a lista de Ctrl+/ não teria de onde ler |
| 3. visualizador de imagens | `Dialog` do shadcn em tela cheia abaixo de 768 px, imagem `object-contain`, botões "Imagem anterior", "Próxima imagem", "Baixar" e "Fechar" de 44 px, setas ← → do teclado, contador "{n} de {total}" | biblioteca de lightbox (`yet-another-react-lightbox`): dependência nova para um diálogo; o AGENTS pede justificativa para lib nova. Abrir em outra aba (hoje): é a queixa |
| 4. compositor substitui o do AD-045 | caixa `rounded-3xl` com borda, "+" (`Plus`, rótulo "Anexar arquivo") à esquerda, campo que cresce até `min(30dvh, 4lh)`, botão `rounded-full` `size-11` com `ArrowUp` e rótulo "Enviar" à direita, os dois na base da caixa com 8 px de folga; "Falar com atendente" e "Encerrar conversa" ficam na linha de cima (AD-045 mantido nessa parte) | manter "Enviar" escrito: o pedido é ficar igual ao ChatGPT, e o rótulo acessível "Enviar" fica. Esconder "Falar com atendente" num menu do "+": o AD-010 manda o atendente estar ao alcance a qualquer momento |

- Nada mais é difícil de desfazer. Cores, raios, tamanhos das miniaturas e textos mudam por refatoração.

## Criteria

### S1: Nova conversa sem sair da tela (P1)

**Acceptance Criteria**

1. WHILE a tela do assistente tem ao menos uma mensagem the system SHALL mostrar acima da conversa o botão "Nova conversa" (ícone `SquarePen`), com dica "Nova conversa (Ctrl+Shift+O)" ao passar o mouse ou focar
2. WHILE a tela não tem mensagem the system SHALL não mostrar o botão "Nova conversa"
3. WHEN a conversa termina (aviso "Conversa encerrada." ou cartão de solicitação transferida) THEN the system SHALL mostrar o botão "Nova conversa" logo abaixo do aviso ou do cartão
4. WHEN o aluno aciona "Nova conversa" com a conversa terminada THEN the system SHALL voltar às boas-vindas com o compositor vazio, 0 anexos escolhidos e o foco no campo "Mensagem", sem chamar a API
5. WHEN o aluno aciona "Nova conversa" com uma conversa em andamento (já enviada e sem desfecho) THEN the system SHALL abrir o diálogo "Começar uma nova conversa?" com "Voltar à conversa" e "Nova conversa"
6. WHEN o aluno confirma "Nova conversa" no diálogo THEN the system SHALL voltar às boas-vindas como no AC 4, e o próximo envio SHALL ir para `POST /api/conversas`
7. IF o aluno começa uma nova conversa enquanto um envio está pendente THEN the system SHALL não mostrar a resposta desse envio na conversa nova
8. WHEN o aluno toca "Assistente" no menu lateral ou na barra inferior, estando em `/:slug/assistente` com a conversa terminada THEN the system SHALL começar uma nova conversa como no AC 4
9. WHILE a conversa está em andamento, WHEN o aluno toca "Assistente" no menu THEN the system SHALL manter as mensagens e o texto digitado
10. WHEN o aluno começa uma nova conversa THEN the system SHALL liberar de novo os 3 anexos por conversa

**Independent test:** enviar uma pergunta, encerrar, tocar "Nova conversa" e ver as boas-vindas; enviar de novo e conferir `POST /api/conversas`.

### S2: Compositor como o do ChatGPT (P1)

**Acceptance Criteria**

11. The system SHALL desenhar o compositor como uma caixa só, com borda e raio `rounded-3xl`, contendo o botão "Anexar arquivo" (ícone `Plus`) à esquerda, o campo "Mensagem" no meio e o botão "Enviar" (ícone `ArrowUp`, sem texto visível, redondo, 44×44 px) à direita
12. WHEN o campo cresce para várias linhas THEN the system SHALL manter "Anexar arquivo" e "Enviar" alinhados à base do campo, com 8 px ± 1 de folga até a borda da caixa
13. WHILE o campo está vazio ou um envio está pendente the system SHALL mostrar "Enviar" desabilitado com `aria-disabled` e contraste reduzido
14. WHILE um envio está pendente the system SHALL trocar a seta de "Enviar" por um `Spinner`
15. The system SHALL manter "Falar com atendente" e "Encerrar conversa" na linha acima da caixa, alinhados à borda esquerda dela
16. The system SHALL mostrar o placeholder "Pergunte sobre a sua instituição"

**Independent test:** abrir `/univag/assistente` a 1280 px e comparar a caixa com o ChatGPT: "+" à esquerda, seta redonda à direita, cantos arredondados.

### S3: Anexos em cartões (P1)

**Acceptance Criteria**

17. WHEN o aluno escolhe uma foto JPG ou PNG THEN the system SHALL mostrar dentro da caixa, acima do campo, um cartão de 64×64 px com a miniatura da própria foto (`object-cover`, raio `rounded-xl`)
18. WHEN o aluno escolhe um PDF THEN the system SHALL mostrar um cartão de 64 px de altura e até 240 px de largura com o ícone `FileText` num quadrado de 40 px, o nome do arquivo truncado em uma linha e o tipo "PDF" abaixo
19. The system SHALL dar a cada cartão o botão "Remover {nome}" no canto superior direito, com 24 px visíveis e alvo de toque de pelo menos 44×44 px
20. WHILE há mais cartões do que cabem na largura the system SHALL mostrá-los numa linha só com rolagem horizontal, sem quebrar em várias linhas
21. WHEN o cartão é removido, o envio termina ou a tela desmonta THEN the system SHALL liberar a URL da miniatura (`URL.revokeObjectURL`)
22. IF a miniatura da foto escolhida não carrega THEN the system SHALL mostrar o cartão com o ícone `Image`, o nome e o tipo "Imagem"

**Independent test:** escolher uma foto e um PDF; ver a miniatura e o cartão do PDF; remover um pelo "x".

### S4: Fotos na conversa com visualizador (P1)

**Acceptance Criteria**

23. WHEN uma mensagem do assistente ou do chamado traz anexo `image/jpeg` ou `image/png` THEN the system SHALL mostrar uma miniatura de até 160×160 px (`object-cover`, `loading="lazy"`, `alt` = nome do arquivo) dentro de um botão "Ver imagem {nome}"
24. The system SHALL continuar mostrando anexo PDF como o link de hoje (clipe, nome e tamanho)
25. WHEN o usuário ativa a miniatura THEN the system SHALL abrir o visualizador em diálogo com a imagem inteira (`object-contain`), o nome, o contador "{n} de {total}" e os botões "Baixar" e "Fechar"
26. WHILE o visualizador mostra uma conversa com mais de uma imagem the system SHALL mostrar "Imagem anterior" e "Próxima imagem" e responder às setas ← e → do teclado, sem passar da primeira nem da última
27. WHEN o usuário aperta Esc ou "Fechar" THEN the system SHALL fechar o visualizador e devolver o foco à miniatura que o abriu
28. The system SHALL fazer "Baixar" apontar para a mesma rota do anexo com o atributo `download`
29. IF a miniatura não carrega (rede, `403` ou `404`) THEN the system SHALL mostrar no lugar o link de hoje (clipe, nome e tamanho)
30. The system SHALL usar o visualizador no assistente do aluno, na transcrição "Conversa com o assistente" e nas mensagens do detalhe do chamado

**Independent test:** enviar duas fotos, tocar a primeira miniatura, passar para a segunda com →, fechar com Esc.

### S5: Atalhos de teclado (P2)

**Acceptance Criteria**

31. WHEN um usuário com `assistente.usar` aperta Ctrl+Shift+O (⌘+Shift+O no Mac) em qualquer tela autenticada THEN the system SHALL impedir a ação padrão do navegador e abrir `/:slug/assistente` com uma nova conversa, seguindo os AC 4 e 5
32. WHEN o aluno aperta `/` na tela do assistente com o foco fora de campo de texto, `select` ou `contenteditable` THEN the system SHALL focar o campo "Mensagem" sem escrever a barra
33. IF o foco está num campo de texto THEN the system SHALL tratar `/` como texto comum
34. WHEN o usuário aperta Ctrl+/ (⌘+/ no Mac) em qualquer tela autenticada THEN the system SHALL abrir o diálogo "Atalhos de teclado" com a tabela `Atalhos`. Ela traz Enter, Shift+Enter, Ctrl+Shift+O, `/` e Esc só para quem tem `assistente.usar`; Ctrl+B para todos; e Ctrl+S ("Salvar o fluxo, no editor de fluxos") só para quem tem `cadastros.gerenciar`
35. The system SHALL mostrar ⌘ no lugar de Ctrl na lista quando `navigator.platform` ou `userAgentData.platform` indica macOS
36. The system SHALL manter Ctrl+B (menu lateral) e Ctrl+S (editor de fluxos) funcionando como hoje

**Independent test:** na tela do assistente, apertar Ctrl+/, ler a lista; fechar com Esc; apertar `/` e digitar.

### S6: Celular (P1)

**Acceptance Criteria**

37. WHEN o assistente abre em 360×780 THEN the system SHALL mostrar o compositor inteiro, "Nova conversa" (com mensagens) e nenhuma rolagem horizontal
38. WHEN o campo "Mensagem" recebe foco com a área visível reduzida a 360×420 (teclado aberto) e 3 cartões de anexo THEN the system SHALL manter o campo, "Enviar" e a linha de cartões inteiros dentro da área visível
39. WHEN o assistente abre em 844×390 THEN the system SHALL mostrar o compositor sem cobrir a barra inferior e sem rolagem horizontal
40. WHEN o visualizador abre abaixo de 768 px THEN the system SHALL ocupar a tela inteira e caber a imagem inteira sem rolagem
41. The system SHALL dar a "Nova conversa", "Anexar arquivo", "Enviar", "Remover {nome}", a cada miniatura e a cada botão do visualizador um alvo de toque de pelo menos 44 px

**Independent test:** Playwright em 360×780, 360×420 e 844×390 com a API simulada.

## Out of scope

| Excluded | Why |
| --- | --- |
| histórico de conversas e retomar conversa antiga | não há rota por conversa nem lista; o ChatGPT tem, mas é capacidade nova, não pedido |
| ditado por voz e modo de voz do ChatGPT | ninguém pediu; a privacidade do áudio teria de ser avaliada (AD-031) |
| arrastar e soltar arquivo na caixa e colar imagem com Ctrl+V | ninguém pediu; entra numa feature própria se o dono quiser |
| copiar a última resposta (Ctrl+Shift+C do ChatGPT) | ninguém pediu |
| miniatura de PDF (primeira página) | precisa renderizar PDF no navegador (`pdf.js`), uma dependência pesada |
| mudar limites de anexo (3 por conversa, 10 MB) | AD-031 |

## Assumptions

| Assumption | Chosen default | Rationale | Confirmed? |
| --- | --- | --- | --- |
| conversa antiga ao começar outra | fica aberta no servidor até a tarefa de abandono fechar | não altera desfecho nem indicadores; o aluno já perde a conversa hoje ao sair da tela | n |
| Ctrl+Shift+O no navegador | `preventDefault` no `keydown` basta no Chrome e no Edge (o ChatGPT usa a mesma tecla); no Firefox, onde a tecla abre a biblioteca de favoritos, pode não ser interceptada | o botão e o menu continuam como caminho; o atalho é extra | n |
| foco no compositor | `/` em vez de Shift+Esc | o Chrome no Windows reserva Shift+Esc | n |
| placeholder | "Pergunte sobre a sua instituição" | lembra o escopo do assistente (a feature `escopo-do-assistente` trata da recusa) | n |
| lista de atalhos sem botão visível | só por Ctrl+/ e pela dica do "Nova conversa" | no celular não há teclado físico; o tutorial (`tutorial-guiado`) pode apontar a lista | n |

**Open questions:** none - all resolved or logged above.

## Observable

| Surface | Decision | Landing |
| --- | --- | --- |
| screen `Assistente` | empty state | AC 2 (sem mensagens, sem "Nova conversa"), AC 4 (boas-vindas) |
| screen `Assistente` | loading state | AC 14 (envio pendente), AC 7 |
| screen `Assistente` | error state | existing - `FalhaDoEnvio` com "Reenviar"; AC 22, AC 29 para imagens |
| screen `Assistente` | unauthorised state | existing - rota exige `assistente.usar` (AD-076) |
| screen `Assistente` | density and ordering | AC 20 (cartões numa linha), AC 15 |
| screen `Assistente` | destructive action confirms | AC 5, AC 6 (nova conversa com uma em andamento) |
| screen `Assistente` celular 360×780 | layout | AC 37 |
| screen `Assistente` celular deitado 844×390 | layout | AC 39 |
| screen `Assistente` teclado aberto | layout | AC 38 |
| screen `Assistente` toque | alvos | AC 41, AC 19 |
| diálogo visualizador | empty, loading, error | AC 29 (miniatura falha); n/a para vazio - só abre a partir de uma imagem |
| diálogo visualizador | unauthorised | existing - a rota do anexo responde `403` a quem não pode ver; AC 29 |
| diálogo visualizador | celular, deitado, teclado aberto, toque | AC 40, AC 41; teclado aberto n/a - o visualizador não tem campo |
| diálogo "Atalhos de teclado" | estados | n/a - lista estática, sem carga nem erro |
| diálogo "Atalhos de teclado" | celular, deitado, teclado aberto, toque | n/a - só abre por teclado físico (Ctrl+/) |
| screen detalhe do chamado | imagens | AC 30, AC 23 a AC 29 |
| screen detalhe do chamado | celular, deitado, teclado aberto, toque | AC 40, AC 41; o resto do detalhe não muda |
| API | error shape, versioning, rate limits | n/a - nenhuma rota nova |

### As nove dimensões (resumo; o registro com checks vai em `checks.md` `## Swept`)

| Dimension | Landing |
| --- | --- |
| Validation and bounds | AC 17, AC 18 (tipos), AC 10 (3 anexos por conversa) |
| Failure and partial failure | AC 22, AC 29 |
| Idempotency, retry, duplicates | n/a - nenhuma escrita nova; "Nova conversa" não chama a API |
| Authorization and rate limits | AC 31 (só `assistente.usar`), AC 34; rotas de anexo já autorizam |
| Concurrency and ordering | AC 7 (resposta de envio pendente não entra na conversa nova) |
| Data lifecycle | AC 21 (URL de miniatura liberada); conversa antiga fechada pela tarefa de abandono (Assumptions) |
| External-dependency failure | AC 29 (MinIO ou rede falha ao servir a imagem) |
| State transitions | AC 4, AC 5, AC 6, AC 8, AC 9 |
| Observability | n/a - mudança só de tela, sem evento novo |

## Sources

- Pedido do dono, 25/11/2026 (itens 6, 9, 10, 15 e 16 da lista de correções)
- Atalhos do ChatGPT: Ctrl+Shift+O nova conversa, Shift+Esc foco no campo, Ctrl+/ lista - [Tom's Guide](https://www.tomsguide.com/ai/these-4-chatgpt-keyboard-shortcuts-will-change-how-you-write), [Coursera](https://www.coursera.org/articles/chatgpt-keyboard-shortcuts); conflito de Shift+Esc com o gerenciador de tarefas do Chrome - [OpenAI Community](https://community.openai.com/t/the-experience-of-using-shortcuts-in-chatgpt-can-be-better/251279)
- Compositor do ChatGPT com "+" para anexar - [BGR](https://bgr.com/tech/chatgpt-got-a-makeover-but-all-of-your-ai-tools-are-still-there), [teardown do compositor](https://aiuxplayground.com/teardowns/chatgpt/composer)
