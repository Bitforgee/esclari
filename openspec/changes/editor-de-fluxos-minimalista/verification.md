# Verificação: editor-de-fluxos-minimalista (terceira passada)

Verificador independente (AGENTS.md, passo 4 do fluxo OpenSpec). Não escrevi o código. Tudo abaixo foi rodado por mim em 07/12/2026, na `main`, em `38cd11b`. Este relatório substitui o da segunda passada (feita em `15797fe`).

- Faixa verificada: `b043ab1..HEAD` (16 commits).
- Plano depois da aprovação (`354c5ce`): em `tasks.md` só as caixas mudaram. O delta ganhou os cenários "Atalho com o painel aberto" e "Fechar o diálogo durante o envio". O `design.md` ganhou D7 e D8. `proposal.md` não mudou.
- Docker: subi a api só com o override do modelo falso; `docker compose exec -T api sh -c 'echo $Llm__BaseUrl'` mostrou `http://host.docker.internal:8090` antes dos e2e. Ao final, `docker compose stop api docling`; `docker compose ps` mostra só `mailpit`, `minio` e `postgres`.
- Não mudei código. As falhas injetadas e as specs temporárias foram desfeitas.

## Resumo

| Dimensão | Situação |
|---|---|
| Completeness | 19/19 caixas marcadas, **19 PASS**; os 4 requisitos do delta têm implementação |
| Correctness | 25 cenários com teste; nenhum cenário violado no estresse de tela nem com respostas lentas; 1 corrida ao salvar, de causa anterior à change (W-B) |
| Coherence | D1, D3 a D8 e Landing seguidos; D2 diverge num detalhe (N-4); 3 linhas de "Dimensões" sem requisito nem "n/a" (W-4) |

**Veredito: PASS.** Nenhum CRITICAL. 2 WARNING e algumas SUGGESTION abertos, nenhum reprova tarefa ou requisito.

## Linha de base

| Comando | Saída |
|---|---|
| `dotnet build Esclari.slnx -v q -nologo --no-incremental` | `20 Aviso(s)`, `0 Erro(s)`, exit 0; CA1502 não disparou |
| `dotnet test Esclari.Api.Tests --no-build -v q --nologo` | `Aprovado!  – Com falha: 0, Aprovado: 1739, Ignorado: 0, Total: 1739, Duração: 4 m 10 s`, exit 0 |
| `npm --prefix web exec tsc -- --noEmit` (literal) | imprime a ajuda do `tsc 6.0.3` e sai **1**: o `npm exec` não muda para `web/` |
| `cd web && npx tsc --noEmit` (usado no lugar) | sem saída, exit 0 |
| `npm --prefix web test` | 156 arquivos, 1432 testes aprovados, exit 0, nenhum pulado |
| `npm --prefix web run build` | exit 0 (`precache 25 entries`) |

## Resultado por tarefa

| Tarefa | Resultado | Prova rodada e saída |
|---|---|---|
| 1.1 `AtributoQueFalha` | PASS | `--filter FluxoRoteamentoTests`: 15/15, exit 0; `Casa` é `AtributoQueFalha(...) is null` |
| 2.1 Mapeamento compartilhado | PASS | `--filter "FluxoAdminTests\|FluxoValidacaoDominioTests"`: 70/70, exit 0; os dois arquivos não mudaram |
| 2.2 `EDICAO` não grava | PASS | `--filter FluxoSimulacaoTests`: 13/13, exit 0, com `Simular_edicao_nao_grava_nada` |
| 2.3 Recusas e `RASCUNHO` ignora o corpo | PASS | mesmo comando; mensagens e campos literais nos testes |
| 2.4 `caminhos` na resposta | PASS | mesmo comando: 13/13 |
| 2.5 Build e suíte | PASS | build exit 0; 1739/1739, 0 ignorados; 14 `[Fact]` novos, nenhum removido |
| 3.1 `cadeiaDoCaminho` | PASS | `npm --prefix web test -- caminhos`: 30 aprovados, exit 0 |
| 3.2 Lista de linhas | PASS | `paginaDoFluxo` 49 e `guidelinesFluxo` 5 aprovados; os 11 cenários têm teste com o nome do cenário; sem `fieldset` "Caminho N" (`paginaDoFluxo.test.tsx:396`) |
| 3.3 Menu e adicionar | PASS | `paginaDoFluxo`: 49 aprovados (anúncio em `:422`, limite de 10 em `:456`) |
| 4.1 Painel | PASS | `paginaDoFluxo` aprovado; no navegador, 440 px à direita em 1440x900 e tela inteira no toque |
| 4.2 `EscolhaMultipla` | PASS | `npm --prefix web test -- escolhaMultipla`: 12 aprovados; com 12 cursos de nome longo a contagem continua visível (era N-1) |
| 4.3 Etapas e prazo | PASS | `paginaDoFluxo` aprovado (`:636-645` textos de pulo, `:695` "Personalizado") |
| 4.4 Salvar, publicar, sair | PASS | `barraDoEditor`: 10 aprovados; testes de salvar e sair verdes, sem asserção enfraquecida (ver W-B, anterior à change) |
| 5.1 Diálogo Testar | PASS | `guidelinesSimulador`: 31 aprovados, com o corpo em `EDICAO`, `RASCUNHO` e `VIGENTE` |
| 5.2 Resultado na lista | PASS | mesmo arquivo; 7 cenários nomeados nele. O 8º, "Atalho com o painel aberto", está em `paginaDoFluxo.test.tsx` |
| 6.1 Web inteiro | PASS, com desvio | `tsc` pelo comando equivalente (o literal sai 1, S-7); 1432/1432; build exit 0; `wc -l`: maior arquivo de produção `caminhos.ts` 183, maior componente `EdicaoDoFluxo.tsx` 165 |
| 6.2 E2E | PASS, com desvio | no lugar de `docker compose up -d --build`, o comando com o override. `e2e:preparar`: `ja existe demo`, `ja existe e2e`, exit 0. `npm --prefix web run e2e -- editor-fluxo`: 22 passed, exit 0. Extra: `fluxos.spec` e `guidelines.spec` 14 passed; `fluxos-real` 3 passed, com modelo falso |
| 6.3 Navegador | PASS, com desvio | MCP `playwright` indisponível; usei o Playwright do projeto. Ver a seção abaixo |
| 6.4 Validação | PASS | `openspec validate editor-de-fluxos-minimalista`: `Change 'editor-de-fluxos-minimalista' is valid`, exit 0 |

## Tarefa 6.3 e estresse de tela

Specs temporárias (apagadas), cadastros simulados com dados fictícios, contra o container em :8080: 10 caminhos, 5 etapas, 12 cursos de nome muito longo, 5 setores de nome longo, 4 etapas puladas, avisos e erros. Telas de toque com `hasTouch` e `isMobile`. "Teclado aberto" foi aproximado reduzindo a altura (360x390, 844x195, 667x188).

| Item | 1440x900 | 360x780 | 844x390 | 667x375 |
|---|---|---|---|---|
| Sem rolagem horizontal (lista, painel, popovers, menus, diálogos, resultado) | sim | sim | sim | sim |
| "Concluir" e "Remover caminho" visíveis no painel | sim | sim | sim | sim |
| Alvos >= 44x44, links incluídos | não se aplica (ponteiro fino) | nenhum menor | nenhum menor | nenhum menor |
| Links "Cadastros" e "Fluxos" | 66x44 e 44x44 nos de toque | idem | idem | idem |
| Popovers de condição | cabem, rolam até o fim | cabem, rolam | cabem, rolam | cabem, rolam |
| Diálogo "Testar um aluno" | cabe | cabe | rola até o botão | rola até o botão |
| "Descartar as alterações", "Sair sem salvar?", "Descartar rascunho?" | cabem | cabem | cabem | cabem |
| Menus de caminho, de etapa e "Mais" | cabem | cabem | cabem | cabem |
| Busca de curso e prazo com o "teclado" | não se aplica | visíveis | visíveis | visíveis |

A rolagem por toque foi conferida com eventos de toque crus no popover, no painel e no diálogo.

Respostas lentas do teste (retidas pela spec): fechar e deixar chegar não muda nada; o diálogo reaberto continua aberto; fora de ordem vale o último pedido; resposta depois de "Sair do teste" é ignorada; erro antigo não aparece; erro atual aparece no diálogo e some ao reabrir; duplo clique manda 2 pedidos e só o último vale.

`EDICAO` da tela até a API real do container: `versao` enviada `EDICAO`, destaque na linha 1, "Alterações não salvas" mantido, fluxo igual no servidor, e a recusa "Só o último caminho fica sem condição." no diálogo, sem gravar.

### Capturas da change

Foram feitas por quem construiu; as que abri correspondem à tela atual.

- Lista: [1440x900](capturas/lista-1440x900.png), [360x780](capturas/lista-360x780.png), [844x390](capturas/lista-844x390.png)
- Painel: [1440x900](capturas/painel-1440x900.png), [360x780](capturas/painel-360x780.png), [844x390](capturas/painel-844x390.png)
- Painel com nomes longos: [1440x900](capturas/painel-cheio-1440x900.png), [360x780](capturas/painel-cheio-360x780.png)
- Diálogo: [360x780](capturas/dialogo-360x780.png), [844x390](capturas/dialogo-844x390.png)
- Teste: [1440x900](capturas/teste-1440x900.png), [360x780](capturas/teste-360x780.png), [com nomes longos, 360x780](capturas/teste-cheio-360x780.png)
- Busca com teclado: [360x780](capturas/busca-teclado-360x780.png), [844x390](capturas/busca-teclado-844x390.png)
- [medidas.md](capturas/medidas.md)

## Falhas injetadas

Cada uma: troca de um trecho, testes, `git checkout` do arquivo; `git status --short` vazio depois. Após as injeções .NET reconstruí (`0 Erro(s)`) e rodei `FluxoRoteamentoTests|FluxoSimulacaoTests`: 28/28, exit 0.

| Id | Área | Injeção | Ficou vermelho |
|---|---|---|---|
| D1 | domínio | ordem dos atributos vem das condições marcadas | `Curso_e_turno_falhando_informa_o_curso`, `Semestre_falha_antes_de_turno_e_modalidade` |
| D2 | domínio | matrícula sem o dado passa a casar | 3 testes, incluindo `Aluno_sem_turno_falha_no_turno` |
| A1 | API | `caminhos` para antes do que vale | `Quando_vale_o_padrao_o_ultimo_item_casa`, `Resposta_traz_o_resultado_de_cada_caminho_ate_o_que_vale` |
| A2 | API | `EDICAO` grava o rascunho | `Simular_edicao_nao_grava_nada` |
| A3 | API | `EDICAO` sem validação | `Edicao_com_onze_caminhos_e_recusada`, `Edicao_passa_pela_mesma_validacao_do_rascunho` |
| A4 | API | `RASCUNHO` e `VIGENTE` usam os caminhos do corpo | `Rascunho_ignora_os_caminhos_do_corpo`, `Vigente_ignora_os_caminhos_do_corpo` |
| W1 | web | resposta antiga fecha o diálogo | "a resposta antiga não fecha o diálogo reaberto" |
| W2 | web | sem descarte de resposta antiga | 5 testes, incluindo "Fechar o diálogo durante o envio" |
| W3 | web | atalho salva com o painel aberto | "Atalho com o painel aberto" |
| W4 | web | com alterações testa `RASCUNHO` | "Testar sem salvar" e outro |
| W5 | web | busca sem normalizar acento | busca com "FARMACIA" |
| W6 | web | editar não encerra o teste | 4 testes, incluindo mover, remover e adicionar |
| W7 | web | prazo aceita 721 | "Prazo fora do limite" e 1 caso unitário |
| W8 | web | painel alterado fecha sem perguntar | "Concluir aplica, fechar pergunta" |
| W9 | web | etapa pulada sem risco | "Etapa pulada no teste" |
| W10 | web | busca aparece com 8 opções | "a busca só aparece com mais de 8 opções" |
| W11 | web | sem `aria-multiselectable` | teste do `listbox` |
| W12 | web | caminho padrão ganha "Remover caminho" | "o caminho padrão não tem condição nem Remover caminho" |
| W13 | web (e2e) | `fieldset` sem `min-w-0` | 4 testes de `editor-fluxo-cheio.spec.ts` ("painel") |
| W14 | web | prazo salvo fora da lista não vira "Personalizado" | "um prazo salvo fora da lista abre como Personalizado" |
| W15 | web (e2e) | linha sem `min-h-16` | `editor-fluxo-celular.spec.ts:96` e `editor-fluxo.spec.ts:152` (o vitest segue verde) |

## Requisitos, cenários, Dimensões e Celular

| Requisito do delta | Implementação | Cobertura |
|---|---|---|
| Editor do fluxo em lista | `ListaDeCaminhos`, `LinhaDoCaminho`, `PainelDoCaminho`, `EditorDeCondicoes`, `EscolhaMultipla`, `ListaDeEtapas`, `PrazoDaEtapa` | 11/11 com teste nomeado; "Celular" também por e2e |
| Rascunho, publicação e simulação | `Simulador.tsx`, `resultadoDoTeste.ts`, `ResultadoNaLinha.tsx`, `EdicaoDoFluxo.tsx` | 8/8 com teste nomeado; o 409 de publicar em `FluxoAdminTests` |
| Teste sobre a edição pela API | `SimularFluxo.cs`, `ValidacaoDeFluxo.cs` | 3/3 por integração |
| Resultado de cada caminho no teste | `AtributoQueFalha`, `SimularFluxo.Avaliados` | 3/3 |

| `## Dimensões` | Requisito ou cenário |
|---|---|
| Validação e limites | "Edição inválida", "Prazo fora do limite", "Busca de curso sem acento" |
| Falha parcial | **nenhum** (há teste pela tarefa 5.2) |
| Duplicatas | "Caminho que nunca será usado" |
| Autorização | **nenhum** |
| Concorrência | **nenhum** para outro gestor salvando (só "não grava" está em "Edição válida") |
| Ciclo de vida dos dados | "Edição válida", "Editar encerra o teste" |
| Dependência externa | n/a com motivo |
| Transições de estado | requisito "Rascunho, publicação e simulação" (rascunho, versão imutável, 409 e a faixa de teste) |
| Observabilidade | n/a com motivo |
| Pergunta em aberto | requisito "Rascunho, publicação e simulação" e tarefa 5.1 |

| `## Celular` | Conferência |
|---|---|
| 360x780 | medido; `editor-fluxo-celular.spec.ts:74` e `:124`, `editor-fluxo-cheio.spec.ts` |
| 844x390 | medido; mesmos testes |
| Teclado aberto | medido para busca e prazo; automatizado só o prazo (`editor-fluxo-celular.spec.ts:141`) |
| Toque | linhas >= 64 px (`:96`), alvos 44x44; nada depende de hover ou arrasto |

**Testes existentes contra `b043ab1`.** Nenhum `skip`, `only`, `todo` ou `fixme`. Não vi asserção enfraquecida. `ArquiteturaTests` (50 para 51) e `estrutura.test.ts` (67 para 72) só atualizam o inventário. Cada nome que sumiu tem substituto:

| Saiu | Substituto |
|---|---|
| `paginaDoFluxo`: cartões numerados | `paginaDoFluxo.test.tsx:387` e `:401` |
| `paginaDoFluxo`: mover o caminho 2 para cima | `:414` |
| `paginaDoFluxo`: adicionar caminho e limite de 10 | `:441` e `:451` |
| `paginaDoFluxo`: mesmas condições | `:459` |
| `paginaDoFluxo`: matrícula sem turno ou modalidade | `:476` |
| `paginaDoFluxo`: adicionar condição | `:581` |
| `guidelinesSimulador`: C29 região `aria-live` | `guidelinesSimulador.test.tsx:434` |
| `guidelinesSimulador`: os dois C33 | `:92` e `:126` |
| `guidelinesSimulador`: turno e modalidade opcionais | `:142` |
| `barraDoEditor`: botões da barra e caminhos inválidos | `barraDoEditor.test.tsx:34` e `:46` |
| `editor-fluxo-celular`: "barra fora da lista" | `editor-fluxo-celular.spec.ts:74` (barra do topo não fixa em `:82`, rodapé não cobre a lista em `:101`) |
| `fluxos.spec`: mover pelo botão e arranjo da barra | `fluxos.spec.ts:57` e `:84` |

`fluxos.spec.ts` tem um `expect` a menos porque a ausência de dois botões no caminho padrão virou a ausência de um menu.

## Achados da segunda passada

| Achado | Situação | Evidência |
|---|---|---|
| N-1 painel rola na horizontal | **Resolvido** | `min-w-0` no `fieldset`; injeção W13; sem estouro nas 4 telas; não vi problema novo |
| N-2 resposta atrasada reativa o teste | **Resolvido** (D8) | W1, W2 e navegador; não vi problema novo |
| N-3 menus encerram o teste sem prova | **Resolvido** | W6 |
| N-4 D2 diz que semestre não tem busca | **Aberto** | `design.md:42`; semestre tem 12 opções e mostra a busca |
| Pergunta ao dono (fechar durante o envio) | **Respondida** | D8 e o cenário novo |
| W-4 "Dimensões" sem requisito nem "n/a" | **Aberto** em 3 linhas | `proposal.md` não mudou; a 4ª linha apontada antes (`:52`) eu considero coberta pelo requisito |
| W-2 resposta atrasada (parcial) | **Resolvido** | mesma evidência de N-2 |
| C-1, W-1, W-3, W-5 | **Continuam resolvidos** | diálogo rola deitado; W3; `guidelinesSimulador.test.tsx:326`; link 44x44 |
| W-6 `VIGENTE` ignora `caminhos` | **Continua resolvido** | A4 |
| S-1 bloqueio só com o painel alterado | **Continua resolvido** | `paginaDoFluxo.test.tsx:292` (não reinjetei) |
| S-2 prazo salvo fora da lista sem teste | **Resolvido** | `paginaDoFluxo.test.tsx:695`; W14 |
| S-3 foco no `body` | **Aberto** | reproduzido |
| S-4 ordem dos valores conta como alteração | **Aberto** | reproduzido |
| S-5 "turma" x "semestre" | **Aberto** | `comum.tsx:17`, `Fluxo.cs:44` |
| S-6 textos do `proposal.md` | **Aberto** | `proposal.md:13`, `:16` |
| S-7 `tsc` literal | **Aberto** (anterior à change) | exit 1 |

## Achados abertos

### CRITICAL

Nenhum.

### WARNING

- **W-4. Três linhas de "Dimensões" sem requisito nem "n/a".** `proposal.md:46` (Falha parcial), `:48` (Autorização), `:49` (Concorrência).
  - Autorização: a rota fica no grupo `Funcoes.CadastrosGerenciar` (`AdministracaoExtensoes.cs:31` e `:49`), mas nenhum teste chama `/simular` sem essa função. A ausência é anterior à change e a rota não mudou.
  - Concorrência (inferido pela leitura, não reproduzido): sem alteração local, o teste usa a versão gravada no servidor e a tela aplica o resultado por `ordem` sobre a lista carregada na abertura. Se outro gestor salvou ou publicou nesse intervalo, o destaque pode cair na linha errada.
- **W-B. Edição feita enquanto "Salvar rascunho" está em andamento é marcada como salva** (causa anterior à change). `web/src/administracao/fluxos/EdicaoDoFluxo.tsx:121`: o `depois` faz `setAlterado(false)` sem olhar o que mudou durante o `PUT`; o mesmo código está em `b043ab1`. Reproduzido no navegador: a tela diz "Rascunho salvo", sair não pergunta e "Testar" envia `RASCUNHO` sem a edição, contra "com alterações não salvas, ele testa o que está na tela". Pela leitura, "Publicar" também fica habilitado e publicaria o rascunho sem essa edição. Exige rede lenta. Sugestão: change própria, marcando como salvo só o conteúdo que foi enviado.

### SUGGESTION

- **N-4.** Alinhar `design.md:42` com a tarefa 4.2 e o código no archive.
- **S-3.** Foco no `body` depois de "Sair do teste" (`Simulador.tsx:150`) e de "Remover caminho" no menu da linha (`ListaDeCaminhos.tsx:45`) ou no painel. Não medi de novo o caso de "Continuar editando".
- **S-4.** `PainelDoCaminho.tsx:45` compara a ordem dos valores: desmarcar e marcar de novo faz perguntar se descarta.
- **S-5, S-6, S-7.** Como na tabela acima.
- **S-8 (novo).** O aviso "Rascunho salvo." cobre por alguns segundos a parte de baixo de "Publicar" no rodapé novo em 667x375, e a borda em 360x780 (`BarraDoEditor.tsx:39`). O centro do botão continua clicável.
- **S-9 (novo).** Com teclado físico em janela menor que 768 px (700x600), o foco por Tab nas linhas pode ficar parcialmente atrás do rodapé fixo (`BarraDoEditor.tsx:39`).

## Depende do dono do projeto

- Completar as três linhas de "Dimensões" (requisito ou "n/a" com motivo) antes do archive, ou aceitar como está.
- Abrir change para a corrida de W-B.
- Decidir se o teste sobre versão alterada por outro gestor merece tratamento.

## O que não foi verificado

- Teclado virtual em aparelho; leitor de tela; Safari no iOS e outros navegadores que não o Chromium.
- MCP `playwright`.
- A suíte e2e inteira: rodei `editor-fluxo`, `fluxos`, `fluxos-real` e `guidelines`.
- O cenário de dois gestores ao mesmo tempo (ver W-4).

Os e2e reais e a sonda de `EDICAO` deixaram dados fictícios na instituição `e2e` do banco local.

## Veredito

**PASS.** 19 tarefas PASS (6.1, 6.2 e 6.3 com os desvios registrados). 0 CRITICAL, 2 WARNING (W-4 e W-B) e SUGGESTION abertos.
