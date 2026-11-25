# Cliques repetidos

Profile `standard` (a tela só ganha o estado de botão ocupado que o `BotaoAcao` já desenha). Base: `d2aa01e`.

## Problem

Clicar duas ou mais vezes num botão de ação, ou num botão de confirmação de diálogo, manda o mesmo pedido mais de uma vez. O dono do projeto relata, na lista de 25/11: "múltiplos cliques sobrecarregam o sistema travando o uso do sistema". A leitura do código acha os pontos por onde o pedido sai repetido:

- `Confirmar` (`web/src/Confirmar.tsx:20`), usado em 11 telas, deixa o botão de confirmar ativo até o diálogo fechar. Em `ChamadoDetalhe.tsx:242` e `Assistente.tsx:476`, quem confirma fecha o diálogo e chama `mutate`, então um duplo clique antes de o diálogo sumir chama `mutate` duas vezes.
- "Confirmar transferência" (`Assistente.tsx:144`) e "Reenviar" (`Assistente.tsx:416`) são `Button` sem estado de pendente.
- `useMutation` só passa `isPending` a `true` depois de notificar o componente. Dois cliques no mesmo quadro podem chamar `mutate` duas vezes antes de o botão ficar desabilitado. O `BotaoAcao` desabilita, mas só depois de renderizar.
- No servidor, `POST /api/atendimento-direto` abre uma conversa nova a cada pedido (`AtendimentoDireto.cs:27`), e dois pedidos iguais abrem dois chamados para o mesmo aluno.
- O segundo `POST /api/conversas/{id}/transferir` responde `409` "Esta conversa já foi encerrada.", embora o chamado tenha sido aberto pelo primeiro. Se os dois chegam juntos, o índice único `ix_chamado_conversa_id` recusa o segundo, e o aluno vê "O registro foi alterado por outra pessoa".
- Nenhuma ação de chamado (`POST /api/chamados/{numero}/*`) nem a transferência tem limite de taxa. Cada pedido repetido grava, avisa o hub (`ChamadoMudou` e `FilaMudou`) e faz todas as telas abertas da fila recarregarem a busca (`tempo-real.ts:73`, `:74`). Duas respostas iguais chegam ao aluno por e-mail e push.

Quem paga é o aluno, que recebe resposta ou chamado em dobro, e a equipe, cuja fila recarrega a cada pedido repetido. Não há medição de carga nem reprodução do "travando". A causa provável fica em Assumptions.

Depois desta feature, um botão de ação manda um pedido só por clique, por mais rápido que o usuário clique. O botão mostra "…ando" enquanto espera. O servidor devolve o mesmo chamado quando a transferência ou o atendimento direto se repetem, e recusa com `429` quem passa de 30 ações por minuto.

## Flow

Reusa o `BotaoAcao` (`web/src/acao.tsx`, que já põe `disabled`, `aria-busy` e o gerúndio), o `Confirmar` compartilhado, o `AddRateLimiter` de `Seguranca.cs` com a partição por `sub` da política `mensagens`, e o índice único `ix_chamado_conversa_id`, que já existe.

1. clique -> `BotaoAcao` (exists) ou `Confirmar` (exists): um pedido em andamento bloqueia o próximo na mesma hora, sem esperar a renderização (door 3)
2. `Confirmar` (exists): o botão de confirmar vira `BotaoAcao` e aceita um clique só por abertura do diálogo
3. `Assistente.tsx` (exists): "Confirmar transferência" e "Reenviar" passam a `BotaoAcao` com o pendente da mutação deles
4. `POST /api/chamados/{numero}/*` e `POST /api/conversas/{id}/transferir` -> política de limite `acoes` (door 1), por usuário
5. `TransferirConversa` (exists) - conversa já `TRANSFERIDA` com chamado devolve `200` com o chamado existente (door 2); a violação de `ix_chamado_conversa_id` num pedido simultâneo relê e devolve o mesmo `200`
6. `AtendimentoDireto` (exists) - o mesmo aluno com a mesma `descricao` aparada e um chamado de atendimento direto criado há menos de 120 s recebe `200` com esse chamado, sem abrir outro (door 2)
7. out: a recusa por limite chega à web, e o aviso de erro (exists, Sonner) mostra o texto do AC 17

## Impact

| Front | What changes |
| --- | --- |
| domain | novo termo: `pedido repetido`. É o mesmo pedido do mesmo usuário enquanto o primeiro não respondeu, ou, no atendimento direto, a mesma descrição em até 120 s |
| `POST /api/conversas/{id}/transferir` | conversa já transferida: era `409`, passa a `200` com o chamado existente. Conversa encerrada sem chamado continua `409`. Quem ramifica: `Assistente.tsx` (`transferir`), testes `AssistenteTests` e `TransferenciaTests`, se houver, que afirmam o `409` |
| `POST /api/atendimento-direto` | repetido em 120 s: era `201` com outro chamado, passa a `200` com o mesmo. Um pedido novo continua `201` |
| rotas de ação do chamado | ganham `429` acima de 30 por minuto por usuário (`Limites:AcoesPorMinuto`) |
| `Confirmar` | as 11 telas que usam o componente passam a ter o confirmar de clique único. Nenhum chamador muda de assinatura, e `pendente` é opcional |
| stored data | nada a migrar |
| docs | AD novo no `STATE.md` (política `acoes`, transferência idempotente) |

## Relations

None - nenhuma entidade nova; a deduplicação lê `chamado` e `conversa` que já existem.

## Surface

| Route | In | Out | Status |
| --- | --- | --- | --- |
| `POST /api/conversas/{id}/transferir` | sem mudança | sem mudança (`numero`, `estado`, `setor`, `prazoPrimeiraRespostaHoras`) | `201`, `200` (novo: já transferida), `400`, `404`, `409`, `429` (novo) |
| `POST /api/atendimento-direto` | sem mudança | sem mudança (`numero`, `estado`, `setor`) | `201`, `200` (novo: repetido), `400`, `403`, `429` |
| `POST /api/chamados/{numero}/mensagens`, `/assumir`, `/resolver`, `/confirmar`, `/rejeitar`, `/cancelar`, `/encaminhar`, `/reclassificar`, `/duplicado`, `/subir` | sem mudança | sem mudança | os de hoje e `429` (novo) |

## Landing

| One-way door | Literal shape | Alternative rejected |
| --- | --- | --- |
| 1. política de limite das ações | `o.AddPolicy("acoes", ...)` com `GetFixedWindowLimiter` particionado por `sub`, `PermitLimit = Limite(c, "Limites:AcoesPorMinuto", 30)`, janela de 60 s, aplicada com `.RequireRateLimiting("acoes")` nas rotas da Surface menos `atendimento-direto`, que fica em `mensagens` | Reusar `mensagens` (10 por minuto): um atendente que assume, responde e resolve vários chamados em sequência passa de 10. Limite por IP: o Wi-Fi do campus põe a equipe toda atrás de um IP |
| 2. repetição devolve o mesmo chamado | `200` com o mesmo corpo do `201` quando a conversa já tem chamado; no atendimento direto, a chave é aluno + `descricao.Trim()` + `ConversaId` de atendimento direto criado há menos de 120 s pelo relógio `TimeProvider` | Cabeçalho `Idempotency-Key` gravado: precisa de tabela nova e de o PWA guardar a chave entre recargas. `409` como hoje: o aluno vê erro numa transferência que deu certo |
| 3. trava síncrona no cliente | o primeiro clique marca uma `useRef` antes de `mutate`, e o clique seguinte é ignorado até a mutação terminar (sucesso ou erro). Fica no `useGravacao`/`executar` do detalhe e no `Assistente`, padrão para as próximas telas | Depender só de `disabled={isPending}`: o estado chega depois da renderização. `debounce`: atrasa todo clique legítimo e não impede dois pedidos após o intervalo |

- Nada mais é difícil de desfazer. O valor 30, os 120 s e os textos mudam por configuração ou refatoração.

## Criteria

### S1: Um clique, um pedido (P1)

**Acceptance Criteria**

1. WHEN o usuário dá dois cliques seguidos (`dblClick`) no botão de confirmar de qualquer `Confirmar` THEN the system SHALL chamar o `confirmar` uma vez só
2. WHILE a ação do `Confirmar` está pendente the system SHALL mostrar o botão de confirmar com `disabled`, `aria-busy="true"` e o rótulo no gerúndio do `BotaoAcao`
3. WHEN o usuário dá dois cliques seguidos em "Assumir", "Resolver", "Enviar" ou outra ação do detalhe do chamado THEN the system SHALL mandar um único `POST /api/chamados/{numero}/...`
4. WHEN o aluno dá dois cliques seguidos em "Confirmar transferência" THEN the system SHALL mandar um único `POST` de transferência
5. WHEN o aluno dá dois cliques seguidos em "Reenviar" THEN the system SHALL mandar um único `POST` de mensagem
6. WHILE "Confirmar transferência" ou "Reenviar" está pendente the system SHALL mostrar o botão com `disabled` e `aria-busy="true"`
7. WHEN a ação pendente termina com erro THEN the system SHALL liberar o botão para um novo clique
8. The system SHALL usar `BotaoAcao` com o pendente da mutação em todo botão fora de `web/src/ui/` cujo `onClick` ou `submit` dispara um `POST`, `PUT` ou `DELETE`. A lista dos botões fica em `checks.md`, tirada do código

**Independent test:** Vitest com `userEvent.dblClick` no confirmar do diálogo "Assumir o chamado?" e contagem das chamadas ao `fetch` simulado.

### S2: O servidor não abre chamado em dobro (P1)

**Acceptance Criteria**

9. WHEN `POST /api/conversas/{id}/transferir` chega para uma conversa já transferida THEN the system SHALL responder `200` com `numero`, `estado`, `setor` e `prazoPrimeiraRespostaHoras` do chamado existente, sem criar outro
10. WHEN dois `POST /api/conversas/{id}/transferir` da mesma conversa chegam ao mesmo tempo THEN the system SHALL deixar um único chamado para a conversa e responder `201` a um e `200` ao outro, com o mesmo `numero`
11. IF a conversa foi encerrada sem chamado THEN the system SHALL responder `409` "Esta conversa já foi encerrada.", como hoje
12. WHEN o mesmo aluno manda `POST /api/atendimento-direto` com a mesma `descricao` (depois de aparar) em menos de 120 s de um atendimento direto anterior THEN the system SHALL responder `200` com o chamado anterior e não criar conversa nem chamado
13. WHEN o mesmo aluno manda outra `descricao`, ou a mesma depois de 120 s THEN the system SHALL abrir um chamado novo com `201`

**Independent test:** dois `POST /transferir` em paralelo no xUnit com `Task.WhenAll`; a tabela `chamado` fica com uma linha da conversa.

### S3: Limite de ações por usuário (P1)

**Acceptance Criteria**

14. IF o mesmo usuário faz mais de 30 pedidos às rotas de ação da Surface em 60 s THEN the system SHALL responder `429` em ProblemDetails, sem executar a ação
15. The system SHALL contar o limite do AC 14 por usuário (`sub`), de modo que outro usuário no mesmo IP não é afetado
16. The system SHALL ler o limite de `Limites:AcoesPorMinuto`, com padrão 30
17. WHEN uma ação recebe `429` THEN the system SHALL mostrar o aviso de erro "Muitas ações seguidas. Aguarde um minuto e tente de novo." e liberar o botão

**Independent test:** `Limites:AcoesPorMinuto=2` no teste, três `POST /assumir` do mesmo usuário: o terceiro é `429`; o de outro usuário é `200`.

### S4: Celular (P2)

**Acceptance Criteria**

18. WHEN o aluno toca duas vezes seguidas em "Confirmar transferência" em 360×780 THEN the system SHALL mandar um único pedido (mesma prova do AC 4 com `pointer: coarse`)

**Independent test:** Playwright em 360×780 com dois toques no botão e a rota simulada contando os pedidos.

## Out of scope

| Excluded | Why |
| --- | --- |
| deduplicar no servidor duas respostas iguais do atendente ao mesmo chamado | a trava do cliente (AC 3) e o limite (AC 14) cobrem o duplo clique; comparar textos de mensagens mudaria a regra do chamado |
| cabeçalho `Idempotency-Key` genérico | precisa de tabela nova (door 2) |
| agrupar avisos `FilaMudou` do hub | a causa do "travando" não está provada; com pedido único por clique, o número de avisos cai junto |
| teste de carga | não há ambiente de carga; fica como pergunta aberta |

## Assumptions

| Assumption | Chosen default | Rationale | Confirmed? |
| --- | --- | --- | --- |
| causa do "travando" | pedidos repetidos por clique, cada um gravando, avisando o hub e fazendo toda tela de fila aberta reler a busca; no chamado, os pedidos simultâneos batem no `xmin` e respondem `409` | é o único caminho que o código mostra; não houve reprodução. Se depois do build o travamento continuar, abrir feature própria com medição | n |
| `isPending` chega tarde no segundo clique | tratar como verdade e provar pelo AC 3 com `dblClick` | o `notifyManager` do TanStack Query agenda as notificações; a prova é o teste, não a leitura | n |
| limite de 30 por minuto | 30 ações por usuário por minuto | 10 (de `mensagens`) bloqueia o atendente em sequência; 30 é uma ação a cada 2 s | n |
| janela do atendimento direto | 120 s com a mesma descrição | cobre duplo toque e recarga da página; dois pedidos iguais de verdade em 2 minutos são raros e caem no mesmo chamado, que já atende o pedido | n |

**Open questions:**

| # | Kind | Question | Until answered |
| --- | --- | --- | --- |
| 1 | open | o "travando" foi visto em qual tela e com quantas pessoas usando? | a causa fica como hipótese; os critérios atacam os pedidos repetidos, que existem de qualquer forma |

## Observable

| Surface | Decision | Landing |
| --- | --- | --- |
| screen `ChamadoDetalhe`, `Assistente`, telas com `Confirmar` | loading state | AC 2, AC 6 |
| screen `ChamadoDetalhe`, `Assistente`, telas com `Confirmar` | error state | AC 7, AC 17 |
| screen idem | empty state | n/a - nenhum conteúdo novo |
| screen idem | unauthorised state | n/a - sem mudança de permissão |
| screen idem | density and ordering | n/a - nenhum elemento novo |
| screen idem | destructive action confirms | AC 1 (o confirmar existente aceita um clique) |
| screen `Assistente` celular 360×780 | toque duplo | AC 18 |
| screen idem celular deitado 844×390 | layout | n/a - o botão é o mesmo, só muda o estado; nenhuma medida nova |
| screen idem teclado aberto | layout | n/a - nenhum campo novo |
| screen idem toque | alvos | existing - os botões mantêm o tamanho; `BotaoAcao` não muda altura |
| API rotas da Surface | error shape and codes | AC 9 a AC 14 |
| API rotas da Surface | rate limits | AC 14, AC 15, AC 16 |
| API rotas da Surface | versioning | n/a - a API não versiona rotas |

### As nove dimensões (resumo; o registro com checks vai em `checks.md` `## Swept`)

| Dimension | Landing |
| --- | --- |
| Validation and bounds | AC 16 |
| Failure and partial failure | AC 7 |
| Idempotency, retry, duplicates | AC 9, AC 10, AC 12, AC 13 |
| Authorization and rate limits | AC 14, AC 15 |
| Concurrency and ordering | AC 1, AC 3, AC 10 |
| Data lifecycle | n/a - nenhum dado novo |
| External-dependency failure | n/a - nenhuma dependência nova |
| State transitions | AC 11 (encerrada sem chamado continua recusada) |
| Observability | n/a - o `429` já sai pelo limitador; nenhuma métrica nova |

## Sources

- Lista de correções do dono, 25/11/2026: "múltiplos cliques sobrecarregam o sistema travando o uso do sistema"
- AD-066/AD-077 (políticas `exportar` e `instituicoes` no mesmo `AddRateLimiter`)
