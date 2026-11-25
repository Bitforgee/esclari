# Checks: chat-como-chatgpt

Base `552bc05`. Plano aprovado pelo dono em 25/11 (AD-083). Nenhuma rota da API muda.

| # | AC | Afirmação observável | Prova |
|---|---|---|---|
| C1 | 1, 2 | "Nova conversa" só aparece com mensagens | `npm --prefix web test -- novaConversa` exit 0 (`o botão só aparece com mensagens`) |
| C2 | 3, 4 | Conversa encerrada mostra o botão abaixo do aviso e recomeça sem diálogo e sem chamada de gravação | idem (`conversa encerrada mostra o botão…`) |
| C3 | 5, 6, 10 | Em andamento abre "Começar uma nova conversa?"; "Voltar à conversa" mantém; "Nova conversa" volta às boas-vindas, foca o campo, e o próximo envio faz `POST /api/conversas` | idem |
| C4 | 7 | Resposta de um envio pendente não aparece na conversa nova | idem (`resposta de um envio pendente…`) |
| C5 | 8, 9 | "Assistente" no menu recomeça conversa terminada e mantém a em andamento | idem |
| C6 | 11, 13, 14, 16 | Caixa `rounded-3xl`, "+" à esquerda, seta redonda "Enviar" com `Spinner` pendente, placeholder novo | `assistente/icones.test.tsx`, `assistente/compositor.test.tsx`, `assistente/textos.test.tsx` |
| C7 | 15 | "Falar com atendente" e "Encerrar conversa" continuam acima da caixa | `assistente.test.tsx` (`limite oferece só dois botões`) |
| C8 | 17, 18, 19, 21, 22 | Cartão de foto com miniatura, cartão de PDF com ícone, nome e tipo, "Remover {nome}", URL liberada ao remover | `assistente/anexos.test.tsx`, `novaConversa.test.tsx` (`cartão de foto…`) |
| C9 | 23, 24, 25, 26, 27, 28, 29, 30 | Miniatura de JPG/PNG abre o visualizador com "n de total", setas, Baixar com `download`, Esc devolve o foco; PDF segue link; miniatura quebrada vira link; vale no chat e no detalhe do chamado | `novaConversa.test.tsx` (`fotos na conversa`), `anexos.test.tsx`, `chamados/chamado.test.tsx` |
| C10 | 31, 33 | Ctrl+Shift+O leva ao assistente e abre o diálogo se há conversa em andamento; `/` foca fora de campo e é texto dentro | `novaConversa.test.tsx` |
| C11 | 34, 35, 36 | Ctrl+/ lista os atalhos conforme as permissões; ⌘ no Mac; Ctrl+B e Ctrl+S não mudam | `novaConversa.test.tsx` (`atalhos de teclado`); `EdicaoDoFluxo` e `ui/sidebar.tsx` intactos |
| C12 | Landing 2 | Tabela única `Atalhos` em `web/src/atalhos.tsx` | idem; `test/estrutura.test.ts` |
| C13 | 37–41 | Celular 360×780, 360×420, 844×390, visualizador em tela cheia e alvos de 44 px | e2e Playwright (não rodado: sem a API de pé neste ciclo) |

Desvios e pendências:

- **Placeholder:** o plano diz "Pergunte sobre a sua instituição"; o teste de guideline `C15` exige reticências nos placeholders de exemplo. Ficou "Pergunte sobre a sua instituição…". Se o dono preferir sem reticências, o `C15` do assistente precisa mudar.
- **E2E antigos:** `e2e/chat.spec.ts` ("bordas alinhadas", "selos dentro da caixa") e os specs listados em Impact (`ux`, `arranjo`, `ajustes`, `casca`, `identidade`, `guidelines`) afirmam o compositor antigo e não foram atualizados nem rodados.
- **Galeria:** o visualizador percorre as imagens da mesma lista (conversa do assistente, transcrição ou linha do tempo do chamado), não as das duas juntas.
