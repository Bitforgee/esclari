# Checks: chat-como-chatgpt

Profile: ui
Plan: `.specs/features/chat-como-chatgpt/plan.md`

## Intent

Base `552bc05`. Plano aprovado pelo dono em 25/11 (AD-083). Nenhuma rota da API muda.

## Checks

**C1** - "Nova conversa" só aparece com mensagens (AC 1, 2)
Proof: `npm --prefix web test -- novaConversa` exit 0 (`o botão só aparece com mensagens`)

**C2** - Conversa encerrada mostra o botão abaixo do aviso e recomeça sem diálogo e sem chamada de gravação (AC 3, 4)
Proof: `npm --prefix web test -- novaConversa -t "conversa encerrada mostra o botão"`

**C3** - Em andamento abre "Começar uma nova conversa?"; "Voltar à conversa" mantém; "Nova conversa" volta às boas-vindas, foca o campo, e o próximo envio faz `POST /api/conversas` (AC 5, 6, 10)
Proof: `npm --prefix web test -- novaConversa`

**C4** - Resposta de um envio pendente não aparece na conversa nova (AC 7)
Proof: `npm --prefix web test -- novaConversa -t "resposta de um envio pendente"`

**C5** - "Assistente" no menu recomeça conversa terminada e mantém a em andamento (AC 8, 9)
Proof: `npm --prefix web test -- novaConversa`

**C6** - Caixa `rounded-3xl`, "+" à esquerda, seta redonda "Enviar" com `Spinner` pendente, placeholder novo (AC 11, 13, 14, 16)
Proof: `npm --prefix web test -- src/assistente/icones src/assistente/compositor src/assistente/textos`

**C7** - "Falar com atendente" e "Encerrar conversa" continuam acima da caixa (AC 15)
Proof: `npm --prefix web test -- src/assistente/assistente.test -t "limite oferece só dois botões"`

**C8** - Cartão de foto com miniatura, cartão de PDF com ícone, nome e tipo, "Remover {nome}", URL liberada ao remover (AC 17, 18, 19, 21, 22)
Proof: `npm --prefix web test -- src/assistente/anexos` e `npm --prefix web test -- novaConversa -t "cartão de foto"`

**C9** - Miniatura de JPG/PNG abre o visualizador com "n de total", setas, Baixar com `download`, Esc devolve o foco; PDF segue link; miniatura quebrada vira link; vale no chat e no detalhe do chamado (AC 23, 24, 25, 26, 27, 28, 29, 30)
Proof: `npm --prefix web test -- novaConversa -t "fotos na conversa"`, `npm --prefix web test -- anexos.test` e `npm --prefix web test -- src/chamados/chamado.test`

**C10** - Ctrl+Shift+O leva ao assistente e abre o diálogo se há conversa em andamento; `/` foca fora de campo e é texto dentro (AC 31, 33)
Proof: `npm --prefix web test -- novaConversa`

**C11** - Ctrl+/ lista os atalhos conforme as permissões; ⌘ no Mac; Ctrl+B e Ctrl+S não mudam (AC 34, 35, 36)
Proof: `npm --prefix web test -- novaConversa -t "atalhos de teclado"`; `EdicaoDoFluxo` e `ui/sidebar.tsx` intactos

**C12** - Tabela única `Atalhos` em `web/src/atalhos.tsx` (Landing 2)
Proof: `npm --prefix web test -- novaConversa -t "atalhos de teclado"`; `npm --prefix web test -- src/test/estrutura`

**C13** - Celular 360×780, 360×420, 844×390, visualizador em tela cheia e alvos de 44 px (AC 37–41)
Proof: e2e Playwright (não rodado: sem a API de pé neste ciclo)

## Coverage

| Set (size) | Member -> proof | Unproven |
| --- | --- | --- |
| Landing one-way doors (4) | door 1 nova conversa com uma em andamento C3 · door 2 atalhos C11, C12 · door 3 visualizador C9, C13 · door 4 compositor C6, C7 | door 3: tela cheia abaixo de 768 px e botões de 44 px só no C13, e2e inexistente · door 4: `rounded-3xl`, `Plus`, `size-11` e 8 px de folga sem asserção (C6 FAIL) |
| S1 nova conversa, AC 1-10 (10) | AC 1 C1 · AC 2 C1 · AC 3 C2 · AC 4 C2 · AC 5 C3 · AC 6 C3 · AC 7 C4 · AC 8 C5 · AC 9 C5 · AC 10 C3 | AC 1 (dica "Nova conversa (Ctrl+Shift+O)" sem asserção) · AC 3 (cartão de solicitação transferida sem teste) · AC 10 (3 anexos liberados de novo sem asserção) |
| S2 compositor, AC 11-16 (6) | AC 11 C6 · AC 13 C6 · AC 14 C6 · AC 15 C7 · AC 16 C6 (com reticências, desvio sem AD) | AC 11 (`rounded-3xl`, `Plus`, 44 px sem asserção) · AC 12 (8 px de folga, em nenhum check) · AC 14 (`Spinner` sem asserção, falha F3 sobreviveu) |
| S3 cartões, AC 17-22 (6) | AC 17 C8 · AC 18 C8 · AC 19 C8 · AC 21 C8 · AC 22 C8 | AC 18 (ícone `FileText` e medidas sem asserção) · AC 19 (24 px visíveis e alvo de 44 px sem asserção) · AC 20 (linha única com rolagem, em nenhum check) · AC 21 (liberar no fim do envio e na desmontagem sem teste) · AC 22 (miniatura quebrada vira ícone `Image`, sem teste) |
| S4 visualizador, AC 23-30 (8) | AC 23 C9 · AC 24 C9 · AC 25 C9 · AC 26 C9 · AC 27 C9 · AC 28 C9 · AC 29 C9 · AC 30 C9 | AC 23 (160 px e `loading="lazy"` sem asserção) · AC 30 (mensagens da linha do tempo do chamado sem teste) |
| S5 atalhos, AC 31-36 (6) | AC 31 C10 · AC 32 C10 (na afirmação do C10, fora da coluna AC) · AC 33 C10 · AC 34 C11 · AC 35 C11 · AC 36 C11 | AC 35 (⌘ no Mac sem asserção) |
| S6 celular, AC 37-41 (5) | AC 37 C13 · AC 38 C13 · AC 39 C13 · AC 40 C13 · AC 41 C13 | AC 37, 38, 39, 40, 41 (C13 e2e não existe nem foi rodado) |
| fins de conversa do AC 3 (2) | aviso "Conversa encerrada." C2 · cartão de solicitação transferida C2 | cartão de solicitação transferida sem teste |
| atalhos da tabela `Atalhos` no AC 34 (7) | Enter C11 · Shift+Enter C11 · Ctrl+Shift+O C11 · `/` C11 · Esc C11 · Ctrl+B C11 · Ctrl+S C11 | - |
| tipos de anexo dos AC 17, 18, 23 e 24 (3) | JPG C9 · PNG C8, C9 · PDF C8, C9 | - |
| momentos de liberar a URL no AC 21 (3) | remover o cartão C8 · fim do envio C8 · desmontagem da tela C8 | fim do envio sem teste · desmontagem sem teste |
| lugares do visualizador no AC 30 (3) | assistente do aluno C9 · transcrição "Conversa com o assistente" C9 · mensagens do detalhe do chamado C9 | mensagens do detalhe do chamado sem teste |
| tamanhos de tela do S6 (4) | 360×780 C13 · 360×420 C13 · 844×390 C13 · visualizador abaixo de 768 px C13 | os 4 (C13 e2e não existe nem foi rodado) |
| alvos de toque de 44 px no AC 41 (6) | "Nova conversa" C13 · "Anexar arquivo" C13 · "Enviar" C13 · "Remover {nome}" C13 · miniatura C13 · botões do visualizador C13 | os 6 (C13 e2e não existe nem foi rodado) |

- Surface: None no plano - nenhuma rota nova nem assinatura alterada, nenhum status a cobrir.
- Relations: None no plano - nenhuma entidade nova.
- Door 2: o literal do Landing é `web/src/atalhos.ts`; o código e o C12 usam `web/src/atalhos.tsx` (contradição registrada no `verification.md`, não lacuna de prova).

## Swept

- validation: C8 (AC 17, AC 18), C3 (AC 10)
- failure modes: C8 (AC 22), C9 (AC 29)
- idempotency: n/a - nenhuma escrita nova; "Nova conversa" não chama a API
- authorization: C10 (AC 31), C11 (AC 34); rotas de anexo já autorizam
- concurrency: C4 (AC 7)
- data lifecycle: C8 (AC 21); conversa antiga fechada pela tarefa de abandono (Assumptions)
- dependency failure: C9 (AC 29)
- state transitions: C2 (AC 4), C3 (AC 5, AC 6), C5 (AC 8, AC 9)
- observability: n/a - mudança só de tela, sem evento novo

## Desvios e pendências

- **Placeholder:** o plano diz "Pergunte sobre a sua instituição"; o teste de guideline `C15` exige reticências nos placeholders de exemplo. Ficou "Pergunte sobre a sua instituição…". Se o dono preferir sem reticências, o `C15` do assistente precisa mudar.
- **E2E antigos:** `e2e/chat.spec.ts` ("bordas alinhadas", "selos dentro da caixa") e os specs listados em Impact (`ux`, `arranjo`, `ajustes`, `casca`, `identidade`, `guidelines`) afirmam o compositor antigo e não foram atualizados nem rodados.
- **Galeria:** o visualizador percorre as imagens da mesma lista (conversa do assistente, transcrição ou linha do tempo do chamado), não as das duas juntas.
