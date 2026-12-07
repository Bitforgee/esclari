# Verificação: editor-de-fluxos-minimalista

Verificador independente (AGENTS.md, passo 4 do fluxo OpenSpec). Não escrevi o código. Tudo abaixo foi rodado por mim em 07/12/2026, na `main`, em `b141583`.

- Faixa verificada: `b043ab1..HEAD` (`354c5ce`, `e1add69`, `0e16d2b`, `3273cf7`, `05cbef0`, `1e90ee7`, `b141583`).
- `proposal.md`, `design.md`, `tasks.md` e o delta de spec não mudaram de texto desde a aprovação (`354c5ce`). Em `tasks.md` só as caixas foram marcadas.
- Sem dependência nova (`web/package.json` e `package-lock.json` intactos), sem migration e sem mudança de schema. Nenhum comentário novo no código.
- Docker: subi a api só com o override do modelo falso (`docker compose -f docker-compose.yml -f <override> up -d --build api`). `docker compose exec -T api sh -c 'echo $Llm__BaseUrl'` -> `http://host.docker.internal:8090`. `configuracao_ia` está vazia, então nenhuma instituição usa o Google. Ao final rodei `docker compose stop api`; ficaram `postgres`, `mailpit` e `minio` rodando.

## Resumo

| Dimensão | Situação |
|---|---|
| Completeness | 19/19 caixas marcadas; 18 PASS e 1 FAIL (6.3); 4 requisitos do delta implementados |
| Correctness | 23 cenários, todos com teste que os exercita; 1 defeito de layout no celular deitado, 3 defeitos de estado ou foco que os testes não pegam, 1 alvo de toque de 43 px e 1 lacuna de teste |
| Coherence | Design D1 a D6 e Landing seguidos; 4 linhas de "Dimensões" sem requisito nem "n/a" |

**Veredito: FAIL.** A tarefa 6.3 falha (C-1). Não arquivar antes da correção, ou de um AD do dono do projeto aceitando o risco.

## Linha de base

| Comando | Saída |
|---|---|
| `dotnet build Esclari.slnx -nologo --no-incremental` | `0 Erro(s)`, exit 0 (20 avisos, todos de analisadores nos testes); CA1502 não disparou |
| `dotnet test Esclari.Api.Tests --no-build -v q --nologo` | `Aprovado!  – Com falha: 0, Aprovado: 1738, Ignorado: 0, Total: 1738, Duração: 4 m 10 s`, exit 0 |
| `npm --prefix web exec tsc -- --noEmit` (literal) | imprime a ajuda do `tsc 6.0.3` e sai 1 (Git Bash) / -1 (PowerShell): o `npm exec` não muda para `web/` |
| `cd web && npx tsc --noEmit` (usado no lugar, igual ao `.claude/cctk.json`) | sem saída, exit 0 |
| `npm --prefix web test` | `Test Files 156 passed (156)`, `Tests 1419 passed (1419)`, exit 0, nenhum pulado |
| `npm --prefix web run build` | exit 0 (`precache 25 entries`); `git status` limpo depois |

## Resultado por tarefa

| Tarefa | Resultado | Prova rodada e saída |
|---|---|---|
| 1.1 `AtributoQueFalha` | PASS | `--filter FluxoRoteamentoTests` -> `Aprovado: 15, Total: 15`, exit 0. Os 5 casos pedidos têm teste, mais o de semestre antes de turno e modalidade. `Casa` é `AtributoQueFalha(...) is null`. |
| 2.1 Mapeamento compartilhado | PASS | `--filter "FluxoAdminTests\|FluxoValidacaoDominioTests"` -> `Aprovado: 70`, exit 0. Os dois arquivos de teste não mudaram na faixa. `ValidacaoDeFluxo.Dados` e `.Caminhos` são usados por `SalvarRascunho` e `SimularFluxo`. |
| 2.2 `EDICAO` não grava | PASS | `--filter "FullyQualifiedName~Simular_edicao_nao_grava_nada"` -> `Aprovado: 1`. O corpo da edição leva a resultado diferente do rascunho salvo, e o teste compara o JSON do fluxo e as contagens antes e depois. |
| 2.3 Recusas e `RASCUNHO` ignora o corpo | PASS | filtro com `Edicao_com_onze_caminhos_e_recusada`, `Versao_desconhecida_e_recusada` e `Rascunho_ignora_os_caminhos_do_corpo` -> `Aprovado: 3`. Mensagens e campos literais. |
| 2.4 `caminhos` na resposta | PASS | `--filter FluxoSimulacaoTests` -> `Aprovado: 12`, exit 0. |
| 2.5 Build e suíte | PASS | build exit 0; 1738/1738, 0 ignorados. O diff dos testes só acrescenta 13 `[Fact]`; nenhum teste removido nem `Skip`. A única outra mudança é o inventário de `ArquiteturaTests` (50 -> 51, `ValidacaoDeFluxo`). |
| 3.1 `cadeiaDoCaminho` | PASS | `npm --prefix web test -- caminhos` -> `Test Files 1 passed`, `Tests 30 passed`. |
| 3.2 Lista de linhas | PASS | os 6 arquivos de teste da fatia -> `Test Files 6 passed`, `Tests 124 passed`. Os 11 cenários de "Editor do fluxo em lista" têm teste com o nome do cenário. Não há `group` "Caminho N" na página. |
| 3.3 Menu e adicionar | PASS | testes `Mover caminho`, `mover para baixo e remover pelo menu...`, `adicionar caminho entra antes do padrão`, `com 10 caminhos...` verdes. |
| 4.1 Painel | PASS | testes do `describe('painel do caminho')` verdes. No navegador: 767 px -> painel 767x900 em 0,0; 768 px -> 440 px à direita. |
| 4.2 `EscolhaMultipla` | PASS | `escolhaMultipla.test.tsx` verde (9 casos). No navegador, Esc na busca fecha só o popover, devolve o foco ao gatilho e mantém o painel. |
| 4.3 Etapas e prazo | PASS | `Prazo personalizado`, `Prazo fora do limite`, `cada etapa diz quando é pulada...`, `o menu da etapa move e remove` verdes. |
| 4.4 Salvar, publicar, sair | PASS, com W-1 | `barraDoEditor.test.tsx` e os testes de salvar e sair verdes; no diff, as asserções antigas foram trocadas por equivalentes (linha, painel, menu), sem enfraquecer. Ver W-1: Ctrl+S com o painel aberto. |
| 5.1 Diálogo Testar | PASS | `guidelinesSimulador.test.tsx` confere o corpo em `EDICAO`, `RASCUNHO` e `VIGENTE`; dica "Escolha o curso e o semestre." sem chamada à API. |
| 5.2 Resultado na lista | PASS, com W-2 | um teste por cenário dos 6 de "Rascunho, publicação e simulação"; erro da API fica no diálogo. Ver W-2: resposta atrasada. |
| 6.1 Web inteiro | PASS, com desvio | `tsc` pelo comando equivalente (o literal não funciona, ver S-7); 1419/1419; build exit 0; `wc -l`: maior arquivo de produção `caminhos.ts` 183, maior componente `EdicaoDoFluxo.tsx` 165. |
| 6.2 E2E | PASS, com desvio | no lugar de `docker compose up -d --build`, o comando com o override. `npm --prefix web run e2e:preparar` -> `ja existe demo`, `ja existe e2e`, exit 0. `npm --prefix web run e2e -- editor-fluxo` -> `16 passed (6.5s)`, exit 0. Extra, porque também mudaram na faixa: `e2e -- fluxos guidelines` -> `17 passed (1.2m)`, exit 0. |
| 6.3 Navegador | **FAIL** | ver a seção abaixo (C-1). |
| 6.4 Validação | PASS | `openspec validate editor-de-fluxos-minimalista` -> `Change 'editor-de-fluxos-minimalista' is valid`, exit 0. |

## Tarefa 6.3

O MCP `playwright` não existe nesta sessão; usei o Playwright do projeto com specs temporárias (apagadas depois), API de cadastros simulada e dados fictícios, contra o container em :8080.

| Item | 1440x900 | 360x780 | 844x390 |
|---|---|---|---|
| Sem rolagem horizontal | sim (1440/1440) | sim (360/360), lista, painel e teste | sim (844/844) |
| "Concluir" visível no painel | painel 440x900 | tela inteira, Concluir em y 720-764 | tela inteira, Concluir em y 330-374 |
| Campo com foco, "teclado aberto" (viewport reduzido) | não se aplica | 360x400: busca y 202-246, prazo y 168-212 | 844x200: busca y 17-61, prazo y 68-112 |
| Alvos >= 44x44 | não se aplica | menus, opções, painel e confirmação sem alvo pequeno; link "Fluxos" 43x44 (W-5) | **diálogo "Testar um aluno" cortado (C-1)**; link "Fluxos" 43x44 (W-5) |
| Seis caminhos sem rolar | sim, a sexta linha termina em y 672 | não se aplica | não se aplica |

"Teclado aberto" é uma aproximação por redução da altura; não verifiquei com teclado virtual de verdade em aparelho.

Medida do diálogo de teste (`overflow-y: visible`, `max-height: none`, altura 458 px):

```
DIALOGO 360x780: caixa y=161 h=458 fim=619 | Fechar y=170 fim=214 | Testar y=550 fim=594
DIALOGO 844x390: caixa y=-34 h=458 fim=424 | Fechar y=-25 fim=19  | Testar y=355 fim=399
DIALOGO 667x375: caixa y=-41 h=458 fim=417 | Fechar y=-32 fim=12  | Testar y=348 fim=392
```

Capturas de quem construiu, conferidas (mostram o que dizem, mas não há captura do diálogo de teste em 844x390):

![Lista 1440x900](capturas/lista-1440x900.png)
![Painel 360x780](capturas/painel-360x780.png)
![Painel 844x390](capturas/painel-844x390.png)
![Diálogo de teste 360x780](capturas/dialogo-360x780.png)
![Teste na lista 360x780](capturas/teste-360x780.png)

As minhas ficaram em pasta temporária, fora do repositório: `C:/Users/ALFRED~1/AppData/Local/Temp/claude/s/678660832694/scratchpad/v/capturas/` (o corte está em `dialogo-teste-844x390.png`).

## Falhas injetadas

Cada injeção: troca de um trecho, execução dos testes, `git checkout -- <arquivo>` e `git status --short` vazio. Ao final reconstruí a solução (`0 Erro(s)`).

| Id | Arquivo (em `Esclari.Api/` ou `web/src/administracao/fluxos/`) | Injeção | Ficou vermelho |
|---|---|---|---|
| D1 | `Dados/Fluxos/RoteamentoDeFluxo.cs:34` | atributos avaliados na ordem inversa | `Curso_e_turno_falhando_informa_o_curso`, `Semestre_falha_antes_de_turno_e_modalidade`, `Quando_vale_o_padrao...` (3) |
| D2 | idem | valor vazio do aluno passa a casar | `Aluno_sem_turno_falha_no_turno` e mais 3 (4) |
| A1 | `Administracao/Fluxos/SimularFluxo.cs:53` | `EDICAO` simula o rascunho salvo | `Simular_edicao_nao_grava_nada` |
| A2 | `SimularFluxo.cs:42` | `EDICAO` grava o rascunho antes de simular | `Simular_edicao_nao_grava_nada` |
| A3 | `SimularFluxo.cs:73` | `EDICAO` sem validação | `Edicao_com_onze_caminhos_e_recusada`, `Edicao_passa_pela_mesma_validacao_do_rascunho` |
| A4 | `SimularFluxo.cs:60` | `caminhos` traz também os de baixo do que vale | `Resposta_traz_o_resultado_de_cada_caminho_ate_o_que_vale` |
| A5 | `SimularFluxo.cs:39` | `RASCUNHO` usa os caminhos do corpo | `Rascunho_ignora_os_caminhos_do_corpo` |
| W1 | `Simulador.tsx:16` | com alteração testa `RASCUNHO` | `com alterações não salvas testa a edição...`, `Testar sem salvar` |
| W2 | `EscolhaMultipla.tsx:8` | busca sem remover acento | `a busca acha Farmácia com "FARMACIA"` |
| W3 | `EdicaoDoFluxo.tsx:108` | editar não encerra o teste | `Editar encerra o teste` |
| W4 | `resultadoDoTeste.ts:26` | frase do turno vazio trocada | `Atributo vazio no teste` |
| W5 | `PainelDoCaminho.tsx:49` | fechar alterado não pergunta | `Concluir aplica, fechar pergunta` |
| W6 | `ResultadoNaLinha.tsx:12` | risca a etapa errada | `Etapa pulada no teste` |
| W7 | `PainelDoCaminho.tsx:77` | "Concluir" ligado com prazo inválido | `Prazo fora do limite` |
| W8 | `ListaDeCaminhos.tsx:43` | mover sem anunciar | `Mover caminho` e mais 1 |
| W9 | `Simulador.tsx:33` | `EDICAO` manda `caminhos: []` | os 2 testes de edição |
| W10 | `PainelDoCaminho.tsx:81` | fechar a pergunta descarta | `Concluir aplica, fechar pergunta` |
| W11 | `ResultadoNaLinha.tsx:20` | sem "Não chega aqui" | `Simular aluno noturno`, `Por que não combinou` |

As 18 falhas acima foram pegas. Quatro sondas mostraram pontos fracos:

| Sonda | Injeção | Resultado |
|---|---|---|
| P1 | `EdicaoDoFluxo.tsx:92`: bloqueio de saída ignora o painel alterado | **sobreviveu** (356/356 em `src/administracao`) |
| P2 | `EscolhaMultipla.tsx:25`: busca remove espaços internos | **sobreviveu** (124/124 na fatia) |
| P3 | `caminhos.ts:94`: prazo salvo fora da lista não abre como "Personalizado" | só 3 testes da função pura `prazoInvalido` falharam; nenhum teste de tela |
| P4 | `SimularFluxo.cs:39`: `VIGENTE` usa os caminhos do corpo | **sobreviveu** (`Aprovado: 27, Total: 27` em `FluxoRoteamentoTests` e `FluxoSimulacaoTests`) |

Depois da última injeção .NET, reconstruí (`0 Erro(s)`) e rodei `--filter "FluxoRoteamentoTests|FluxoSimulacaoTests"` sobre o código restaurado: `Aprovado: 27, Com falha: 0`, exit 0.

## Requisitos e cenários do delta

| Requisito | Implementação | Cenários e cobertura |
|---|---|---|
| Editor do fluxo em lista | `ListaDeCaminhos`, `LinhaDoCaminho`, `PainelDoCaminho`, `EditorDeCondicoes`, `EscolhaMultipla`, `ListaDeEtapas`, `PrazoDaEtapa` | 11/11 com teste nomeado; "Abrir o caminho" e "Celular" também por e2e. "Celular" só mede alturas na lista e não mede links (W-5) |
| Rascunho, publicação e simulação | `Simulador.tsx`, `resultadoDoTeste.ts`, `ResultadoNaLinha.tsx`, `EdicaoDoFluxo.tsx` | 6/6 com teste nomeado. "a linha diz em que etapa o chamado abre" é atendido com o nome do setor ("O chamado abre em X.") |
| Teste sobre a edição pela API | `SimularFluxo.cs`, `ValidacaoDeFluxo.cs` | 3/3 por integração. "`VIGENTE` ignora `caminhos`" não tem teste (W-6) |
| Resultado de cada caminho no teste | `RoteamentoDeFluxo.AtributoQueFalha`, `SimularFluxo.Avaliados` | 3/3 ("Duas condições falham" está em `Quando_vale_o_padrao...` e no domínio) |

Design: D1 a D6 e o contrato literal do Landing conferem. A `VersaoFluxo` de `EDICAO` nasce em memória, sem ligação com o `DbContext`.

Testes existentes contra `b043ab1`: nenhum apagado sem substituto, nenhum `skip`, `only` ou `fixme` novo. As asserções de cartão viraram asserções de linha, painel e menu com o mesmo valor esperado. `cadastros/fluxos.test.tsx` e `textos.test.tsx` mudaram porque abrem o editor; a aba Fluxos e o diálogo "Novo fluxo" não mudaram.

## Achados

### CRITICAL

- **C-1. O diálogo "Testar um aluno" fica cortado no celular deitado.** `web/src/administracao/fluxos/Simulador.tsx:94` usa `DialogContent` sem altura máxima nem rolagem (`web/src/ui/dialog.tsx:64` centraliza sem limitar). Em 844x390 o título some acima da tela, o botão "Fechar" fica com só 19 px visíveis (y -25 a 19) e "Testar" passa 9 px da borda; não há como rolar. Ainda dá para enviar o teste e fechar tocando fora. Viola a tarefa 6.3 (alvos >= 44x44 em 844x390) e `proposal.md:61` ("toque"). Correção sugerida: o padrão que o projeto já usa em `web/src/Editor.tsx:87` (`max-h-[calc(100dvh-2rem)] overflow-y-auto`), com asserção no e2e do celular.

### WARNING

- **W-1. Ctrl/⌘+S com o painel aberto salva sem o que está no painel e diz "Rascunho salvo.".** `web/src/administracao/fluxos/EdicaoDoFluxo.tsx:110` e `:121`. Reproduzido: troquei o destino da etapa no painel do caminho 2 e apertei Ctrl+S; o `PUT` levou o destino antigo (`SETOR`), o aviso e o selo disseram salvo, e o painel continuou mostrando "Coordenação do curso". Requisito "Rascunho, publicação e simulação" ("Ctrl/⌘+S continuam como hoje"; hoje o atalho salva o que se vê). Nada na spec nem no design define o atalho com o painel aberto: precisa de decisão do dono.
- **W-2. Resposta atrasada do teste marca a linha errada depois de uma edição.** `web/src/administracao/fluxos/Simulador.tsx:34-35` aplica o resultado sem conferir se a lista mudou. Reproduzido: enviar o teste, fechar o diálogo com Esc antes da resposta, mover o caminho 3 para cima, resposta chega: a faixa aparece e "Este aluno entra aqui" fica em "Se modalidade é EAD", para um aluno sem modalidade. Viola "a faixa fica até o gestor sair do teste ou editar algo" e `proposal.md:50`. Exige rede lenta e fechar o diálogo durante o envio. Sem teste.
- **W-3. O foco se perde ao fechar o diálogo de teste.** `web/src/administracao/fluxos/Simulador.tsx:93-94` abre o `Dialog` sem gatilho e sem `onCloseAutoFocus`. Reproduzido: com Esc ou depois de enviar, `document.activeElement` é o `body`, e quem usa teclado volta ao início da página. O painel do caminho já trata isso (`onCloseAutoFocus`). Nenhum cenário cobre.
- **W-4. Linhas de "Dimensões" sem requisito nem "n/a".** `proposal.md:46` (Falha parcial: há teste, mas nenhum cenário no delta), `:48` (Autorização: nenhum teste de 403 para `/simular`; só o retrato de rotas diz que exige autorização), `:49` (Concorrência) e `:52` (Transições de estado). `:45` promete "não corta espaços internos", sem cenário nem teste (sonda P2). Recomendação: no archive, acrescentar o cenário de falha do teste e apontar as demais linhas.

- **W-5. Um alvo de toque abaixo de 44x44: o link "Fluxos" da trilha mede 43x44** em 360x780 e 844x390 (`web/src/administracao/fluxos/EdicaoDoFluxo.tsx:48-50`). O código é anterior à change, mas o cenário "Celular" do delta diz "todo alvo de toque tem no mínimo 44×44 px" (requisito "Editor do fluxo em lista"). `capturas/medidas.md` afirma "abaixo de 44: nenhum" nessas telas; o link não foi medido.
- **W-6. "`VIGENTE` ignora `caminhos`" não tem teste.** `Esclari.Api/Administracao/Fluxos/SimularFluxo.cs:39`. A sonda P4 fez `VIGENTE` simular os caminhos do corpo e os testes continuaram verdes (27/27). A5 só cobre o ramo `RASCUNHO`. Requisito "Teste sobre a edição pela API" ("`RASCUNHO` e `VIGENTE` continuam como hoje e ignoram `caminhos`"). O código atual está certo.

### SUGGESTION

- **S-1.** O bloqueio de saída com só o painel alterado funciona (conferi o Voltar do navegador: "Sair sem salvar?" e, em "Continuar editando", o painel intacto), mas não tem teste (`EdicaoDoFluxo.tsx:92`, sonda P1).
- **S-2.** Nenhum teste de tela abre um prazo já salvo fora da lista, por exemplo 36 vindo do servidor, e confere "Personalizado (36 h)" (`caminhos.ts:94`, sonda P3). O comportamento está certo no código.
- **S-3.** O foco também vai para o `body` depois de "Remover caminho" (a linha de origem não existe mais) e depois de "Continuar editando" na pergunta de descarte (o Tab seguinte volta ao painel).
- **S-4.** Desmarcar e marcar de novo um valor muda a ordem de `valores`, e o painel passa a se considerar alterado (`PainelDoCaminho.tsx:45`): pergunta de descarte e "Alterações não salvas" sem mudança real. Lido no código, não reproduzido.
- **S-5.** O editor diz "Liderança da turma"; a aba Fluxos (`web/src/administracao/comum.tsx:17`) e a mensagem do servidor (`Esclari.Api/Dados/Fluxos/Fluxo.cs:44`) dizem "liderança do semestre".
- **S-6.** `proposal.md` diverge da spec em textos ("Demais alunos", frase sem "Se", "Última etapa: o setor responde, sem prazo", "nomes acessíveis de hoje"). A implementação segue a spec e o design; alinhar no archive.
- **S-7.** `npm --prefix web exec tsc -- --noEmit` (AGENTS.md e tarefa 6.1) não checa nada neste ambiente. Problema anterior à change.

## O que não foi verificado

- `EDICAO` da tela até o servidor real, ponta a ponta: os e2e interceptam `/simular` com `page.route`, e `fluxos-real` só testa depois de salvar (`RASCUNHO`). O contrato está coberto pelo teste do corpo no web somado ao teste de integração da API.
- Teclado virtual real em aparelho; leitor de tela; navegadores que não o Chromium.
- A suíte e2e inteira: rodei `editor-fluxo`, `fluxos` e `guidelines`.
- Teste sobre `RASCUNHO` ou `VIGENTE` quando outro gestor salva ou publica com a tela aberta: pela leitura, o destaque usa a ordem do servidor sobre a lista local; não reproduzi.

## Veredito

**FAIL.** 18 tarefas PASS e 1 FAIL (6.3, achado C-1). API e domínio sem defeito de comportamento (só a lacuna de teste W-6). As 18 falhas injetadas foram pegas. W-1 a W-6 não reprovam tarefa por si (W-5 entra junto na 6.3), mas W-1 e W-2 mostram ao gestor um estado que não é o real e vale corrigi-los junto com C-1.
