# Cliques repetidos verification

**Verdict**: FAIL
**Profile**: ui
**Diff range**: a22fe17..1fc30ef (provas rodadas no HEAD 1ef9ad5)
**Round**: 1 - full
**Verifier**: independent sub-agent (author != verifier)

Perfil: o `checks.md` não tem linha `Profile:` e o `plan.md` diz `standard`, mas o plano tem tela (o `## Observable` traz as linhas de celular 360×780, 844×390, teclado e toque), então o relatório declara `ui`, como o orquestrador pediu.

Achado de formato: o `checks.md` não segue o formato da skill. Falta a linha `Profile:`, falta `## Coverage`, falta `## Swept`, e os checks estão numa tabela. Os checks aprovados não foram editados. Foram verificados como estão, e a Coverage foi recalculada abaixo a partir do plano.

## Binding sources

| Source | Opened | Contradiction | Uncovered |
| --- | --- | --- | --- |
| nenhuma fonte marcada como binding no plano (sem design). `## Sources` cita a lista do dono de 25/11 (citada no próprio plano) e AD-066/AD-077 (`.specs/STATE.md:72`, `:84`, políticas no mesmo `AddRateLimiter`). AD-082 (`STATE.md:89`) registra a aprovação | yes - STATE.md | none | - |

Não há tela nova nem mudança de arranjo. A mudança visível é o estado ocupado do `BotaoAcao`, que já existe.

## Checks

| Check | Claim | Proof run | Evidence | Result |
| --- | --- | --- | --- | --- |
| C1 | `Confirmar` chama `confirmar` uma vez no `dblClick`; pendente mostra `disabled` e `aria-busy` | `npm --prefix web test -- src/chamados/cliquesRepetidos.test.tsx src/assistente/transferencia.test.tsx` exit 0, 8 passed | `web/src/chamados/cliquesRepetidos.test.tsx:18` - `expect(confirmar).toHaveBeenCalledTimes(1)`; `:25-26` - `toBeDisabled()`, `toHaveAttribute('aria-busy', 'true')` (rótulo `/Apagando/` em `:24`) | PASS |
| C2 | Duplo clique no confirmar de "Assumir" manda 1 `POST /assumir` | mesma execução, teste "duplo clique em Assumir manda um POST só" ✓ | `web/src/chamados/cliquesRepetidos.test.tsx:44` - `expect(chamadas.filter((c) => c.metodo === 'POST')).toHaveLength(1)` | PASS |
| C3 | Duplo clique em "Falar com atendente" (transferência) manda 1 `POST` | mesma execução, "duplo clique em Falar com atendente transfere uma vez só" ✓ | `web/src/assistente/transferencia.test.tsx:39` - `expect(chamadas.filter((c) => c.url === '/api/atendimento-direto')).toHaveLength(1)` | PASS |
| C4 | `429` mostra "Muitas ações seguidas. Aguarde um minuto e tente de novo." e libera o botão | mesma execução, "o 429 mostra o aviso e libera o botão" ✓ | `web/src/chamados/cliquesRepetidos.test.tsx:57` - `toHaveTextContent('Muitas ações seguidas. Aguarde um minuto e tente de novo.')`; `:58` - `toBeEnabled()` | PASS |
| C5 | Segundo `POST /transferir` devolve `200` com o mesmo `numero`, `estado`, `setor`, `prazoPrimeiraRespostaHoras` | `dotnet test Esclari.Api.Tests --no-build --filter "FullyQualifiedName~CliquesRepetidosTests\|FullyQualifiedName~AcoesComLimiteTests\|FullyQualifiedName~TransferenciaTests.Transferencia_dupla_um_chamado_201_e_200\|FullyQualifiedName~RetratoTests.Tabela_de_rotas_sem_regras_e_com_as_rotas_do_plano"` exit 0, 7 passed | `Esclari.Api.Tests/CliquesRepetidosTests.cs:23` - `Assert.Equal([Created, OK], [primeira.StatusCode, segunda.StatusCode])`; `:26` - igualdade dos 4 campos; `:27` - 1 chamado da conversa | PASS |
| C6 | Dois `POST /transferir` em paralelo: `200` e `201`, um chamado | mesma execução, `Transferencia_dupla_um_chamado_201_e_200` Aprovado | `Esclari.Api.Tests/TransferenciaTests.cs:160` - `Assert.Equal([OK, Created], respostas.Select(r => r.StatusCode).Order())`; `:161` - `CountAsync(c => c.ConversaId == id)` = 1 | PASS |
| C7 | Conversa encerrada sem chamado: `409` "Esta conversa já foi encerrada." | mesma execução, `Conversa_encerrada_sem_chamado_segue_409` Aprovado | `Esclari.Api.Tests/CliquesRepetidosTests.cs:39` - `Assert.Equal(HttpStatusCode.Conflict, r.StatusCode)`; `:40` - `detail` == "Esta conversa já foi encerrada." | PASS |
| C8 | Mesmo aluno e descrição aparada em ≤ 120 s: `200` e mesmo chamado; outra descrição ou depois de 120 s: `201` | mesma execução, `Atendimento_direto_repetido_em_120_s_devolve_o_mesmo_200` e `Atendimento_direto_com_outra_descricao_ou_depois_de_120_s_abre_outro` Aprovados | `CliquesRepetidosTests.cs:52-55` - `[Created, OK]`, mesmo `numero`, 1 chamado e 1 conversa (com 119 s e espaços nas pontas, `:49-50`); `:68-69` - os três `Created` e 3 chamados (121 s, `:65`) | PASS |
| C9 | `Limites:AcoesPorMinuto=2`: 3ª ação do mesmo usuário `429`, outro usuário não | mesma execução, `AcoesComLimiteTests.Acima_do_limite_429_por_usuario` Aprovado | `CliquesRepetidosTests.cs:98` - `[OK, OK, TooManyRequests, TooManyRequests]`; `:99` - `Assert.NotEqual(TooManyRequests, deOutro.StatusCode)`; `:100` - ProblemDetails `status` 429 | PASS |
| C10 | rotas de ação e `transferir` com `limite=acoes` | mesma execução, `RetratoTests.Tabela_de_rotas_sem_regras_e_com_as_rotas_do_plano` Aprovado | `Esclari.Api.Tests/RetratoTests.cs:51` - `Assert.Equal(File.ReadAllLines(Retrato("rotas.txt"))..., viva...)`; `Retratos/rotas.txt:24` transferir `limite=acoes`, `:33-42` as 10 ações `limite=acoes`, `:26` atendimento-direto `limite=mensagens` | PASS |
| C11 | 360×780 com dois toques manda um pedido | não rodado (o orquestrador roda o e2e). `rg -n -i "360\|toque\|tap\|dblclick\|Confirmar transfer" web/e2e` não acha teste de toque duplo na transferência | PENDENTE E2E: nenhum teste e2e existe | FAIL |
| C12 | Lista dos botões de gravação fora de `ui/` sem `BotaoAcao` | auditoria com `rg` (veja abaixo). O `checks.md` não traz a lista que o AC 8 exige | `web/src/plataforma/Instituicoes.tsx:170` - `<Button variant="destructive" ... onClick={() => enviar(motivo.trim())}>` (desativar instituição, sem `BotaoAcao`); `web/src/assistente/Assistente.tsx:317` - `<Button type="submit" ... disabled={vazio}>` (Enviar do assistente, sem `BotaoAcao` e sem `disabled` enquanto pendente) | FAIL |

Auditoria do C12: `rg -n "<Button[^>]*type=\"submit\"" --glob '!ui/**'` e `rg -n "<Button[^>]*onClick=\{[^}]*(mutate|mutar|executar|salvar|enviar|api\()" --glob '!ui/**'` em `web/src`. Os dois acertos acima violam o AC 8. A busca de uma linha não vê `<Button>` quebrado em várias linhas, então a lista pode estar incompleta.

## Coverage

| Set (size) | Recomputed from | Member -> proof | Unproven |
| --- | --- | --- | --- |
| `POST /conversas/{id}/transferir`, status novos/decisivos (201, 200, 409, 429) | plan Surface | 201 C5/C6; 200 C5/C6; 409 C7; 429 C10 (política `acoes`) + C9 (comportamento na mesma política, em `/assumir`). 400/404 já existiam, o diff não os toca | - |
| `POST /atendimento-direto` (201, 200 novo, 400, 403, 429) | plan Surface | 201/200 C8; 400 e 403 pré-existentes (`TransferenciaTests.cs:80`, `:94`); 429 por `mensagens` em `rotas.txt:26` (C10) | - |
| rotas de ação do chamado com 429 (10) | plan Surface | as 10 com `limite=acoes` em C10; 429 de comportamento só em `/assumir` (C9), mesma política | - |
| Landing doors (3) | plan Landing | door 1 C9/C10; door 2 C5/C6/C8; door 3 (trava `useRef` antes de `mutate` em `useUmClique`, `web/src/acao.tsx:24-31`): sem prova; o mutante sobreviveu (veja Faults) | door 3 |
| Critérios de aceite S1 (AC 1-8) | plan Criteria | AC1/2 C1; AC3 C2; AC7 C4 (só o erro 429); AC4 "Confirmar transferência" → `POST /transferir`: nenhum teste (C3 testa "Falar com atendente" → `/atendimento-direto`); AC5 "Reenviar": nenhum teste; AC6 pendente desses dois botões: nenhum check; AC8 C12 FAIL | AC4, AC5, AC6, AC8 |
| Critérios S2 (AC 9-13) | plan Criteria | C5, C6, C7, C8 | - |
| Critérios S3 (AC 14-17) | plan Criteria | AC14 C9 (429 e ProblemDetails; a parte "sem executar a ação" não tem asserção, é lacuna de precisão), AC15 C9, AC16 C9 (só o override para 2; o padrão 30 só aparece no código, `Seguranca.cs`), AC17 C4 | AC14 "sem executar a ação" |
| Critério S4 (AC 18) | plan Criteria | C11, sem teste e2e | AC18 |

Observação: nenhum dos 13 usos de `<Confirmar` passa `pendente` (`rg -n "<Confirmar\b" web/src`). Por isso o estado no gerúndio do AC 2 só aparece no teste unitário e nunca numa tela de verdade. A trava real do diálogo é um `setTimeout` de 600 ms (`web/src/Confirmar.tsx:14-19`), e não "até a mutação terminar", como diz a door 3. Nas telas do detalhe e do assistente, `useUmClique` cobre essa parte.

## Test policy rows

O `checks.md` não tem seção `Test policy`, então vale a convenção do `AGENTS.md`: integração na rota HTTP para a API, o que foi seguido em C5-C10, e Vitest para a web.

## Faults injected

| Mutation | Location | Killed |
| --- | --- | --- |
| `if (usado.current) return` -> `if (false) return` (trava do `Confirmar`) | `web/src/Confirmar.tsx:15` | yes - "Confirmar chama confirmar uma vez no duplo clique": `expected "vi.fn()" to be called 1 times, but got 2 times` |
| `if (ocupado.current) return` -> `if (false) return` (trava `useUmClique`, door 3) | `web/src/acao.tsx:27` | no - 8/8 passaram. A trava de 600 ms do `Confirmar` esconde a regressão no teste de "Assumir", e o teste de transferência também passa |
| partição da política `acoes` por `sub` -> constante `""` | `Esclari.Api/Seguranca.cs:22` | yes - `Acima_do_limite_429_por_usuario`: `Assert.NotEqual() Failure ... Actual: TooManyRequests` (`CliquesRepetidosTests.cs:99`) |

As falhas foram injetadas num worktree de rascunho (`git worktree add ... HEAD`) com junction para `web/node_modules`. A junction foi apagada antes, depois veio o `git worktree remove --force`. O `git status --porcelain` da árvore real tinha `?? docs/pitch/` no começo. No fim apareceram também dois `verification.md` de outras features, escritos por verificadores em paralelo, e nada desta verificação.

## Gate

`dotnet test ... --no-build --filter "<4 padrões>"` - 7 passed, 0 failed. `npm --prefix web test -- src/chamados/cliquesRepetidos.test.tsx src/assistente/transferencia.test.tsx` - 8 passed, 0 failed.

## Lessons (para quem tiver a skill registrar)

- Uma trava em camada externa (`Confirmar`) pode esconder a trava interna (`useUmClique`). Para provar a trava do hook, o duplo clique precisa ir num botão que dispara a mutação sem passar pelo diálogo.
- Um check que troca o botão do critério (AC 4 "Confirmar transferência") por outro botão ("Falar com atendente") deixa o critério sem prova, mesmo com o teste verde.
