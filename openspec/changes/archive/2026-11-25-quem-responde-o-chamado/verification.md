# Quem responde o chamado verification

**Verdict**: FAIL
**Profile**: ui
**Diff range**: 41cd51e..a22fe17 (provas rodadas no HEAD 1ef9ad5; o fix `d2660df` de outra feature foi ignorado)
**Round**: 1 - full
**Verifier**: independent sub-agent (author != verifier)

Perfil declarado `ui` porque o `plan.md` diz "Profile `ui`" e o `## Observable` tem as linhas de celular 360×780, 844×390, teclado aberto e toque. O `checks.md` não tem linha `Profile:`.

## Achado de formato

O `checks.md` não segue o formato da skill: não tem `Profile:`, `## Coverage` nem `## Swept`, e os checks estão numa tabela sem a coluna de prova por check (só há uma prova global no cabeçalho). Os checks aprovados foram verificados como estão. A Coverage abaixo foi recalculada a partir do Surface e do Landing do plano.

## Binding sources

| Source | Opened | Contradiction | Uncovered |
| --- | --- | --- | --- |
| Lista de correções do dono, 25/11 (citada no plano) | yes - frases citadas em `plan.md` Problem/Sources | none | - |
| AD-076 (catálogo fechado, Gestor calculado em código) | yes - `.specs/STATE.md:83` | none: AD-080 (`STATE.md:87`) registra o 13º código. O texto do AD-076 ainda diz "12 códigos" e "the 11 other codes", sem nota de que o AD-080 mudou isso | - |
| AD-080 (decisão desta feature) | yes - `.specs/STATE.md:87` | none | - |
| Design de tela | sem fonte de design: o plano não marca mock nem referência visual | - | - |

Elementos da tela que o plano decide (AC 12, 13, 21) e onde cada um está provado:
- aviso "Assuma o chamado para responder.": C11, `quemResponde.test.tsx:23`
- rótulo "Nota interna": C11, `quemResponde.test.tsx:24`
- sem "Aguardando aluno", sem anexos e sem seletor de nota: `quemResponde.test.tsx:25-27`
- botão "Assumir" no aviso: **sem prova** (o mutante sobreviveu, veja Faults)
- arranjo "aviso acima do formulário" (AC 13, linha `density and ordering` do Observable): **sem prova**
- AC 21 "sem Assumir no próprio chamado": provado na API, C15 `QuemRespondeTests.cs:194`; sem teste de tela

## Checks

| Check | Claim | Proof run | Evidence | Result |
| --- | --- | --- | --- | --- |
| C1 | não responsável: PUBLICA dá 403 "Assuma o chamado para responder.", nada gravado | `dotnet test --no-build --filter ...QuemRespondeTests...` exit 0; `Nao_responsavel_nao_responde_403` Passed | `Esclari.Api.Tests/QuemRespondeTests.cs:38` `Assert.Equal(HttpStatusCode.Forbidden, r.StatusCode)`; `:39` `Assert.Equal(ParaResponder, await Detalhe(r))` (`:14` literal); `:40` contagem de mensagens igual a `antes` | PASS |
| C2 | resolver e duplicado: 403 "Assuma o chamado para resolver.", estado não muda | mesmo lote; `Nao_responsavel_nao_resolve_nem_marca_duplicado` Passed | `QuemRespondeTests.cs:53` os dois status Forbidden; `:54` os dois `detail` iguais a `ParaResolver` (`:15`); `:55` estado `EmAtendimento` | PASS |
| C3 | corpo inválido de não responsável dá 403, não 400 | mesmo lote; `Corpo_invalido_de_nao_responsavel_e_403_nao_400` Passed | `QuemRespondeTests.cs:66` `Assert.Equal(HttpStatusCode.Forbidden, r.StatusCode)` | PASS |
| C4 | com `chamados.intervir` responde, resolve e marca duplicado, e o responsável continua A | mesmo lote; `Com_funcao_responde_resolve_e_mantem_o_responsavel` e `Com_funcao_marca_duplicado` Passed | `QuemRespondeTests.cs:77` `[Created, OK]`; `:78` e `:90` `ResponsavelId == A`; `:89` duplicado OK | PASS |
| C5 | sem responsável: 201 e o atendente vira o responsável | mesmo lote; `Sem_responsavel_atendente_responde_e_assume` Passed | `QuemRespondeTests.cs:101` Created; `:102` `ResponsavelId == B` | PASS |
| C6 | não responsável envia NOTA: 201 | mesmo lote; `Nao_responsavel_escreve_nota_e_assume` Passed | `QuemRespondeTests.cs:114` `nota.StatusCode` Created | PASS |
| C7 | B assume, vira o responsável, **com o evento de atribuição** | mesmo lote; `Nao_responsavel_escreve_nota_e_assume` Passed | `QuemRespondeTests.cs:114-115` afirmam 200 e `ResponsavelId == B`. O evento `ATRIBUICAO` não é afirmado. `rg -n "ATRIBUICAO" Esclari.Api.Tests/QuemRespondeTests.cs` não acha nada | FAIL - precision gap: o evento que o check cita não tem asserção |
| C8 | `acoes` sem responder/resolver/duplicado para B; com eles para A e para quem tem a função | mesmo lote; `Acoes_do_detalhe_seguem_a_regra` Passed | `QuemRespondeTests.cs:128` DoesNotContain para B; `:131` Contains para A; `:132` Contains para o coordenador | PASS |
| C9 | catálogo lista `chamados.intervir` com o rótulo "Intervir em chamados de outros" (13); GESTOR tem; ATENDENTE e Líder não | `TiposDeUsuarioTests`, `FuncoesDoTipoTests`, `MigracaoTiposTests` no mesmo lote, todos Passed | 13: `TiposDeUsuarioTests.cs:43`; código: `FuncoesDoTipoTests.cs:20` com a lista em `:12`; GESTOR: `FuncoesDoTipoTests.cs:36` (`dez` em `:35` inclui o código); ATENDENTE: `TiposDeUsuarioTests.cs:40`; Líder: `MigracaoTiposTests.cs:149`. O **rótulo** não tem asserção: `:46` só afirma `rotulo` não vazio, e `rg "Intervir em chamados de outros"` nos testes (API e web) não acha nada | FAIL - precision gap: o rótulo literal do check e do Landing door 1 não tem prova |
| C10 | gestor marca a função num tipo, grava, e o usuário passa a responder | mesmo lote; `Tipo_personalizado_ganha_a_funcao_ao_gravar` Passed | `QuemRespondeTests.cs:144` 403 antes; `:153` Created depois. Nota de nível: a gravação é por `t.Redefinir` direto no banco (`:149`), não pela rota do gestor. O efeito novo ("na próxima requisição") está provado por HTTP, e a rota aceita o código porque `Funcoes.Valida` vale para os 13 (`FuncoesDoTipoTests.cs:23`) | PASS |
| C11 | `acoes ["nota","assumir"]` mostra "Nota interna", o aviso e "Assumir"; assumir recarrega; 403 mostra o `detail` | `npm --prefix web test -- src/chamados/quemResponde.test.tsx src/chamados/resposta.test.tsx` exit 0, 21/21, os 5 testes de `quemResponde` aparecem um a um | aviso `quemResponde.test.tsx:23`; "Nota interna" `:24`; recarga `:46-47`; 403 `:62` `toHaveTextContent('Assuma o chamado para responder.')`. O botão "Assumir" **do aviso** não tem asserção: `:43` clica no primeiro "Assumir" da tela, que pode ser o do painel de ações. Tirar o botão do aviso deixa os 5 testes verdes | FAIL - mutante sobreviveu |
| C12 | `?escopo=fila` e `/busca?escopo=fila` sem o próprio chamado | mesmo lote; `Proprio_chamado_nao_aparece_na_fila_nem_na_busca` Passed | `QuemRespondeTests.cs:178-179` DoesNotContain na fila e na busca; `:180-181` controle positivo | PASS |
| C13 | `listar_chamados` (MCP, fila) sem o próprio chamado | nenhum teste. A filtragem `QuemRespondeTests` não tem caso MCP. `McpFerramentasTests.Listar_chamados_igual_a_rota_e_corta_em_50` (Passed) só testa o escopo `meus` para o usuário duplo (`McpFerramentasTests.cs:89-90`) | Auditoria: `Esclari.Api/Mcp/FerramentasMcp.cs:37` envia `ListarChamados`, que filtra em `ListarChamados.cs:40`, logo a herança existe. Mas nenhuma asserção cobre a ferramenta | FAIL - sem asserção (evidence or zero) |
| C14 | `AvisarAtrasos` não avisa o solicitante | mesmo lote; `Atraso_sem_responsavel_nao_avisa_o_solicitante` Passed | `QuemRespondeTests.cs:209` `DoesNotContain(emails, e => e.Destinatario == email)`; `:210` controle (A recebe) | PASS |
| C15 | solicitante que atende: assumir, resolver e NOTA dão 403; `acoes` sem `assumir` | mesmo lote; `Solicitante_atendente_e_aluno_no_proprio_chamado` Passed | `QuemRespondeTests.cs:193` os três Forbidden; `:194` DoesNotContain "assumir" | PASS |
| C16 | e2e 360×780 e 844×390: aviso e Assumir visíveis sem rolagem horizontal; botão ≥ 44 px | não rodado (e2e fica com o orquestrador) | PENDENTE E2E: nenhum teste e2e existe. `rg -l "Assuma o chamado\|quem-responde\|intervir" web/e2e` não acha nada | FAIL - nenhum teste e2e existe |

**11 de 16 checks provados** (C1-C6, C8, C10, C12, C14, C15).

## Coverage

| Set (size) | Recomputed from | Member -> proof | Unproven |
| --- | --- | --- | --- |
| `POST /mensagens` statuses (5) | plan Surface | 201 -> C5/C6 (`:101`, `:114`); 403 -> C1/C3 (`:38`, `:66`) | 400, 404, 409: "sem mudança" no plano e sem linha no `checks.md`. `OrdemDasRecusasTests` (15/15 verde no HEAD) cobre a ordem das recusas, mas não é citado |
| `POST /resolver` statuses (5) | plan Surface | 200 -> C4 (`:77`); 403 -> C2 (`:53`) | 400, 404, 409 sem linha (preexistentes) |
| `POST /duplicado` statuses (5) | plan Surface | 200 -> C4 (`:89`); 403 -> C2 (`:53`) | 400, 404, 409 sem linha (preexistentes) |
| `GET /api/admin/tipos` statuses (2) | plan Surface | 200 -> C9 (`TiposDeUsuarioTests.cs:34`); 403 -> `TiposDeUsuarioTests.cs:74` (preexistente, rodado) | - |
| Door 1 literal shape (5 partes) | plan Landing | código -> `FuncoesDoTipoTests.cs:20`; `ExpoeDadosPessoais` falso -> `TiposDeUsuarioTests.cs:50`; `DeAluno` falso -> `TiposDeUsuarioTests.cs:52` | rótulo "Intervir em chamados de outros"; descrição "Responder, resolver e marcar duplicado..." |
| Door 2 `DoResponsavel` e as duas mensagens (3 ações, 2 textos) | plan Landing | responder -> C1; resolver e duplicado -> C2; os dois textos -> `QuemRespondeTests.cs:39`, `:54` | lado rejeitado: nenhum teste mostra que o não responsável ainda pode `encaminhar`, `subir` e `reclassificar` (só `nota`, C6) |
| Tipos que recebem o código (3) | AC 10 | GESTOR `FuncoesDoTipoTests.cs:36`; ATENDENTE `TiposDeUsuarioTests.cs:40`; Líder `MigracaoTiposTests.cs:149` | - |
| Lugares que excluem o solicitante (4) | plan Flow passo 5 e AC 16-19 | fila e busca -> C12; atraso -> C14 | MCP `listar_chamados` (C13) |
| Observable celular (4 linhas) | plan Observable | 360×780 e 844×390 -> C16 (sem teste); toque -> C16 (sem teste); teclado aberto -> "existing" | 360×780, 844×390, toque ≥ 44 px |

## Test policy rows

O `checks.md` não tem seção `Test policy`. A convenção do repositório (AGENTS.md) decide: rota HTTP com teste de integração (atendida em C1-C10, C12, C14, C15) e tela com Vitest + Testing Library (atendida em parte em C11, com o mutante sobrevivente).

## Faults injected

Worktree de rascunho em `scratchpad/wt-quem`, com `node_modules` por junction. Baseline do `git status --porcelain` real: `?? docs/pitch/`. Depois da limpeza a árvore real tem as mesmas entradas, mais dois `verification.md` de outras features que os verificadores em paralelo escreveram (`escopo-do-assistente`, `limpeza-de-arquivos`). Nada vem deste worktree.

| Mutation | Location | Killed |
| --- | --- | --- |
| `Recusa` ignora a função (tira `&& !podeIntervir`) | `Esclari.Api/Chamados/Permissao/PermissoesChamado.cs:39` | yes - `Com_funcao_responde_resolve...`, `Com_funcao_marca_duplicado`, `Acoes_do_detalhe_seguem_a_regra`, `Tipo_personalizado_ganha_a_funcao_ao_gravar` falharam |
| `AvisarAtrasos` volta a avisar o solicitante (tira `.Where(d => d.UsuarioId != c.SolicitanteId)`) | `Esclari.Api/Chamados/Tarefas/AvisarAtrasos.cs:80` | yes - `Atraso_sem_responsavel_nao_avisa_o_solicitante` falhou |
| botão "Assumir" removido do `AvisoDoResponsavel` (o aviso fica só com o texto) | `web/src/chamados/ChamadoDetalhe.tsx:92-94` | no - survived: `quemResponde.test.tsx` 5/5 verde |

## Outros achados

- O `docs` do Impact pede o termo `intervir` no `GLOSSARIO.md`. `rg -i intervir .specs/GLOSSARIO.md` não acha nada.
- O AD-076 (`STATE.md:83`) ainda fala em 12 códigos e em "the 11 other codes" do GESTOR. O AD-080 registra a mudança, mas não diz que substitui esse trecho.

## Gate

`dotnet test Esclari.Api.Tests --no-build --filter "FullyQualifiedName~QuemRespondeTests|FullyQualifiedName~FuncoesDoTipoTests|FullyQualifiedName~TiposDeUsuarioTests|FullyQualifiedName~MigracaoTiposTests|FullyQualifiedName~McpFerramentasTests.Listar_chamados_igual"`: 42 passed, 0 failed (TRX por teste). `OrdemDasRecusasTests`: 15 passed, 0 failed.
`npm --prefix web test -- src/chamados/quemResponde.test.tsx src/chamados/resposta.test.tsx`: 21 passed, 0 failed.

## Ranked gaps

1. Mutante sobrevivente no web: o botão "Assumir" do aviso (AC 13) não tem asserção, nem a ordem "aviso acima do formulário". C11, `web/src/chamados/quemResponde.test.tsx:43`
2. C16 / AC 22-23: nenhum teste e2e para 360×780, 844×390 e o alvo de 44 px
3. C13: nenhuma asserção para `listar_chamados` no escopo fila (a herança existe, `FerramentasMcp.cs:37`)
4. C9 e door 1: o rótulo e a descrição literais da função não têm prova (`TiposDeUsuarioTests.cs:46` só afirma que não estão vazios)
5. C7: o evento `ATRIBUICAO` ao assumir o chamado de outro não é afirmado (`QuemRespondeTests.cs:114-115`)
6. Door 2, lado rejeitado: nenhum teste mostra `encaminhar`, `subir` e `reclassificar` ainda liberados ao não responsável
7. Docs: `intervir` falta no `GLOSSARIO.md`; o texto do AD-076 ficou desatualizado
8. Formato do `checks.md`: sem `Profile:`, `## Coverage`, `## Swept` e sem prova por check
