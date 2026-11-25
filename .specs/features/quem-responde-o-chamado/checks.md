# Checks: quem-responde-o-chamado

Base `41cd51e`. Plano aprovado pelo dono em 25/11 (AD-080). Prova de API: `dotnet test Esclari.Api.Tests --filter "FullyQualifiedName~QuemRespondeTests"` exit 0; prova web: `npm --prefix web test -- quemResponde` exit 0.

| # | AC | Afirmação observável |
|---|---|---|
| C1 | 1 | Atendente B (setor do chamado, sem função) em chamado de A: `POST /mensagens` `PUBLICA` responde `403` com `detail` "Assuma o chamado para responder." e nenhuma mensagem é gravada |
| C2 | 2 | B: `POST /resolver` e `POST /duplicado` respondem `403` "Assuma o chamado para resolver." e o estado não muda |
| C3 | 3 | B com corpo inválido (texto vazio) recebe `403`, não `400` |
| C4 | 4 | Usuário de tipo com `chamados.intervir` responde, resolve e marca duplicado e `ResponsavelId` continua A |
| C5 | 5 | Chamado sem responsável: atendente responde `201` e vira o responsável |
| C6 | 6 | B envia `NOTA` e recebe `201` |
| C7 | 7 | B chama `POST /assumir` e vira o responsável, com o evento de atribuição |
| C8 | 8 | `GET /api/chamados/{n}` para B não tem `responder`, `resolver`, `duplicado` em `acoes`; para A e para quem tem a função tem |
| C9 | 9, 10 | `GET /api/admin/tipos` lista `chamados.intervir` "Intervir em chamados de outros" (13 códigos); `GESTOR` o tem; `ATENDENTE` e "Líder de semestre" não |
| C10 | 11 | Gestor marca a função num tipo, grava, e o usuário desse tipo passa a responder (C4) |
| C11 | 12–15 | `ChamadoDetalhe` com `acoes` `["nota","assumir"]` mostra "Nota interna", o aviso "Assuma o chamado para responder." e "Assumir"; ao assumir recarrega; `403` mostra o `detail` |
| C12 | 16, 17 | `GET /api/chamados?escopo=fila` e `/busca?escopo=fila` não trazem o chamado cujo solicitante é o usuário |
| C13 | 18 | `listar_chamados` (MCP, escopo fila) não traz o próprio chamado |
| C14 | 19 | `AvisarAtrasos` não envia o aviso ao solicitante do chamado |
| C15 | 20, 21 | Solicitante que é atendente do setor: `POST /assumir`, `/resolver`, `NOTA` dão `403` e `acoes` não tem `assumir` |
| C16 | 22, 23 | e2e 360×780 e 844×390: aviso e "Assumir" visíveis sem rolagem horizontal; botão com ≥ 44 px |
