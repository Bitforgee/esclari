# Verificação: editor-de-fluxos-minimalista (sexta passada)

Verificador independente (AGENTS.md, passo 4). Não escrevi o código. Tudo nesta seção foi rodado por mim em 07/12/2026, na `main`, em `5981077`. A quinta passada (em `ed89170`) e as anteriores ficam abaixo, sem alteração, como histórico.

- Faixa verificada: `b043ab1..5981077`. Falhas e exploração concentradas nas correções de `8e52a50..5981077` (W-D e W-E).
- API: `git diff --stat c6f5a02 HEAD -- Esclari.Api Esclari.Api.Tests` sai vazio.
- Docker: subi a `api` só com o override do modelo falso; `docker compose exec -T api sh -c 'echo $Llm__BaseUrl'` mostrou `http://host.docker.internal:8090` antes dos e2e (nas duas vezes). Ao final, `docker compose stop api docling`.
- Sem mudança de código nem commit. Falhas restauradas e specs temporárias apagadas; `git status --short` saiu vazio antes de gravar este relatório.

## Veredito

**PASS.** 19 tarefas PASS (6.1, 6.2 e 6.3 com os desvios registrados). 0 CRITICAL, 0 WARNING, 6 SUGGESTION (S-5 e S-12 a S-16). **W-D resolvido. W-E resolvido.**

## W-D e W-E

**W-D: resolvido** (`web/src/administracao/fluxos/EdicaoDoFluxo.tsx:133-149`). Depois de "Continuar editando", a tela não diz mais "Rascunho salvo" nem liga "Publicar". Teste: `paginaDoFluxo.test.tsx:344-397`, que fica vermelho com I1 a I4.

| Depois de "Continuar editando" | Publicar | Descartar |
|---|---|---|
| Painel alterado e depois descartado | "Publicado v2", "Publicar" desligado, "Testar" envia `VIGENTE`, "Voltar" sai direto | "Alterações não salvas", "Publicar" desligado, "Testar" envia `EDICAO`, "Voltar" pergunta |
| Painel concluído | "Alterações não salvas", `EDICAO`, "Voltar" pergunta | igual |
| "Salvar rascunho" e "Publicar" de novo | funciona | funciona |
| Fluxo sem versão publicada | "Publicado v1", `VIGENTE` | "Alterações não salvas", `EDICAO` |

- "Descartar rascunho" do menu fica desligado depois da releitura dos fluxos.
- Sem edição, os dois saem direto. Com erro (409), não perguntam, o estado continua "Rascunho salvo", `RASCUNHO`, "Publicar" ligado.
- Com a confirmação "Descartar as alterações deste caminho?" já aberta quando a resposta chega, a pergunta abre por cima e tudo continua utilizável.
- Como conferi: sonda temporária no Vitest (14 cenários), Chromium em 1440x900, 360x780 e 844x390 com respostas simuladas (12 cenários) e Chromium contra a **API real** (2 cenários: `POST /publicar 201 | POST /simular VIGENTE 200 | PUT /rascunho 200 | POST /publicar 201` e `DELETE /rascunho 204 | POST /simular EDICAO 200 | PUT /rascunho 200 | POST /publicar 201`).

**W-E: resolvido** (`ListaDeCaminhos.tsx:25`). Teste: `web/e2e/editor-fluxo.spec.ts:232`, que fica vermelho com E1 e E3.

| Tela | Depois de cada uma das 9 adições |
|---|---|
| 1440x900, mouse | botão visível; só rola a partir da 7ª, quando ele sairia da janela |
| 700x600, mouse e teclado | botão em 422-466, rodapé em 482 |
| 360x780, toque | botão em 602-646, rodapé em 662 |
| 844x390, toque, rodapé fixo | botão em 226-270, rodapé em 280; o caminho novo aparece acima |

Nenhum outro elemento rolou além do documento. Mover, concluir e remover não mexem na rolagem (em 844x390: `scroll antes=134 depois=134`) nem no foco esperado.

## Achados abertos

CRITICAL: nenhum. WARNING: nenhum.

- **S-13 (novo; da change).** Logo depois de adicionar o 10º caminho, os últimos 4 px de "O fluxo já tem 10 caminhos, o máximo permitido." (`ListaDeCaminhos.tsx:69`) ficam atrás do rodapé (700x600: texto 470-486, rodapé 482; 360x780: 650-666 e 662; 844x390: 268-284 e 280) ou fora da janela (1440x900: 888-904 em 900). A rolagem de `:25` mira só o botão. Rolando até o fim, o texto fica inteiro à vista (700x600: 447-463; 360x780: 627-643; 844x390: 254-270; 1440x900: 860-876). O rodapé fixo veio com a change; a correção do W-E reduziu o problema, não o criou.
- **S-14 (anterior à change).** Com teclado, ao adicionar o 10º caminho o botão se desliga e o foco vai para o `body` (`ListaDeCaminhos.tsx:65`). Em `b043ab1` o botão já usava `disabled={cheio}`. Shift+Tab volta à linha "Caminho 10".
- **S-12 (da change; deixado de fora de propósito).** "Remover condição" (`EditorDeCondicoes.tsx:34`) e "Remover etapa" (`ListaDeEtapas.tsx:83`) deixam o foco no diálogo. Não conferi de novo; esses arquivos não mudaram desde a quinta passada.
- **S-5 (da change; deixado de fora de propósito).** `web/src/administracao/comum.tsx:17` e `Esclari.Api/Dados/Fluxos/Fluxo.cs:44` dizem "liderança do semestre"; o editor diz "Liderança da turma" (`caminhos.ts:14`). Os dois primeiros textos já existiam; a diferença nasceu com a change.
- **S-15 (novo; criado por estas correções).** A correção do W-E só tem cobertura e2e (o jsdom não tem `scrollIntoView`, e `npm test` continua verde sem a linha), e nenhum teste falha se a rolagem passar a acontecer em qualquer mudança da lista (E2). O código atual está certo: rola só ao adicionar (`ListaDeCaminhos.tsx:25`).
- **S-16 (novo; criado por estas correções).** `design.md:84` diz que, depois de publicar, "Testar" usa a versão vigente. Isso vale sem alteração na tela; com caminho concluído, vai `EDICAO`, como pede `spec.md:59` e como o teste exige. Recomendação: acrescentar "sem alteração na tela" à frase do D10.

## Linha de base

| Comando | Saída |
|---|---|
| `dotnet build Esclari.slnx -v q -nologo` | `0 Aviso(s)`, `0 Erro(s)`, exit 0 (incremental) |
| o mesmo com `--no-incremental` | `20 Aviso(s)`, `0 Erro(s)`, exit 0; CA1502 não disparou |
| `dotnet test Esclari.Api.Tests --no-build -v q --nologo` | `Aprovado!  – Com falha: 0, Aprovado: 1739, Ignorado: 0, Total: 1739, Duração: 4 m 22 s`, exit 0 |
| `npm --prefix web exec tsc -- --noEmit` (literal de `tasks.md`) | imprime a ajuda do `tsc 6.0.3` e sai **1** |
| `cd web && npx tsc --noEmit` (usado no lugar; é o de `AGENTS.md`) | sem saída, exit 0 |
| `npm --prefix web test` | `Test Files 156 passed (156)`, `Tests 1441 passed (1441)`, exit 0, nenhum pulado |
| `npm --prefix web run build` | `precache 25 entries`, `files generated`, exit 0 |
| `openspec validate editor-de-fluxos-minimalista` | `Change 'editor-de-fluxos-minimalista' is valid`, exit 0 |

## Resultado por tarefa

| Tarefa | Resultado | Prova rodada e saída |
|---|---|---|
| 1.1 `AtributoQueFalha` | PASS | `--filter FluxoRoteamentoTests`: 15/15, exit 0 |
| 2.1 Mapeamento compartilhado | PASS | `--filter "FluxoAdminTests\|FluxoValidacaoDominioTests"`: 70/70, exit 0 |
| 2.2 `EDICAO` não grava | PASS | `--filter FluxoSimulacaoTests`: 13/13, exit 0 |
| 2.3 Recusas e `RASCUNHO` ignora o corpo | PASS | mesmo comando: 13/13 |
| 2.4 `caminhos` na resposta | PASS | mesmo comando: 13/13 |
| 2.5 Build e suíte | PASS | build exit 0; 1739/1739, 0 ignorados |
| 3.1 `cadeiaDoCaminho` | PASS | `npm --prefix web test -- caminhos`: 30 aprovados, exit 0 |
| 3.2 Lista de linhas | PASS | `-- paginaDoFluxo`: 57; `-- guidelinesFluxo`: 5 |
| 3.3 Menu e adicionar | PASS | `-- paginaDoFluxo`: 57 |
| 4.1 Painel | PASS | `-- paginaDoFluxo`: 57 |
| 4.2 `EscolhaMultipla` | PASS | `-- escolhaMultipla`: 12 |
| 4.3 Etapas e prazo | PASS | `-- paginaDoFluxo`: 57 |
| 4.4 Salvar, publicar, sair | PASS | `-- barraDoEditor`: 10; `-- paginaDoFluxo`: 57; nenhuma asserção enfraquecida em `8e52a50..HEAD` |
| 5.1 Diálogo Testar | PASS | `-- guidelinesSimulador`: 32, com os três casos de `versao` |
| 5.2 Resultado na lista | PASS | mesmo arquivo: 32 |
| 6.1 Web inteiro | PASS, com desvio | `tsc` pelo comando equivalente; 1441/1441; build exit 0; `wc -l`: maior componente `EdicaoDoFluxo.tsx` com 191 linhas |
| 6.2 E2E | PASS, com desvio | no lugar de `docker compose up -d --build`, o `up -d --build api` com o override do modelo falso. `e2e:preparar`: `ja existe demo`, `ja existe e2e`, exit 0. `npm --prefix web run e2e -- editor-fluxo`: `28 passed`, exit 0. Extra: `fluxos.spec` e `fluxos-real`: `9 passed` |
| 6.3 Navegador | PASS, com desvio | MCP `playwright` indisponível; usei o Playwright do projeto (e2e e sondas temporárias). Sem capturas novas; valem as de [capturas/](capturas/) |
| 6.4 Validação | PASS | `openspec validate`: válida, exit 0 |

## Falhas injetadas

Cada uma: troca de um trecho, testes, `git checkout` do arquivo, `git status --short` vazio.

| Id | Injeção | Resultado |
|---|---|---|
| I1 | `publicar` sem `setSalvo(false)` | vermelho: "enquanto publica, quem altera o painel…" ("Rascunho salvo" na tela) |
| I2 | `descartar` sem `setAlterado(true)` | vermelho: "enquanto descarta, quem altera o painel…" (`expected 'VIGENTE' to be 'EDICAO'`) |
| I3 | `descartar` sem `setSalvo(false)` | vermelho: o mesmo caso |
| I4 | `publicar` marcando também `setAlterado(true)` | vermelho: "enquanto publica, quem altera o painel…" (`expected 'EDICAO' to be 'VIGENTE'`) |
| E1 | sem o `scrollIntoView` | vermelho no e2e (`adição 2: botão acima do rodapé`, `<= 482.5`, recebido 525); `paginaDoFluxo` verde, 57/57 |
| E3 | rola a lista em vez do botão | vermelho no e2e (recebido 518) |
| E2 | rola em qualquer mudança da lista, não só ao adicionar | **nada fica vermelho** (28 e2e e 57 testes verdes); ver S-15 |

E1 a E3 rodaram no servidor do Vite, com rodada de controle verde antes (`14 passed`) e depois de restaurar. Domínio e API não mudaram desde a quinta passada, que injetou falha nas duas áreas (D1 e A1); não repeti.

## Spec, plano e "Dimensões"

- Os cenários do delta continuam com teste, e as suítes passaram. Não houve mudança em `proposal.md`, `tasks.md` nem no delta desde `8e52a50`, então vale a conferência de "Dimensões" e dos casos de borda da quinta passada.
- `design.md` ganhou uma frase em D10. O comportamento descrito confere com o código (com a ressalva do S-16) e tem teste; o delta não tem cenário próprio para o que vem depois de "Continuar editando", que decorre de `spec.md:59`.

## O que não foi verificado

- Teclado virtual em aparelho, área segura de iPhone, leitor de tela, Safari no iOS e outros navegadores que não o Chromium.
- MCP `playwright`.
- A suíte e2e inteira e os e2e que já falhavam fora da change.
- Releitura dos fluxos falhando logo depois de publicar ou descartar (a tela ficaria com os dados antigos).
- Dois gestores ao mesmo tempo (limitação aceita no AD-100).

Os e2e e a sonda contra a API real deixaram dados fictícios na instituição `e2e` do banco local.

---

# Verificação: editor-de-fluxos-minimalista (quinta passada)

Verificador independente (AGENTS.md, passo 4 do fluxo OpenSpec). Não escrevi o código. Tudo nesta seção foi rodado por mim em 07/12/2026, na `main`, em `ed89170`. A quarta passada (em `c6f5a02`) e as anteriores ficam abaixo, sem alteração, como histórico.

- Faixa verificada: `b043ab1..ed89170`. Falhas e exploração concentradas em `c6f5a02..ed89170`.
- API: `git diff --stat c6f5a02 HEAD -- Esclari.Api Esclari.Api.Tests` sai vazio.
- Docker: subi a api só com o override do modelo falso; `docker compose exec -T api sh -c 'echo $Llm__BaseUrl'` mostrou `http://host.docker.internal:8090` antes dos e2e.
- Não deixei mudança de código. Falhas injetadas restauradas e specs temporárias apagadas; `git status --short` saiu vazio antes de gravar este relatório.

## Resumo

| Dimensão | Situação |
|---|---|
| Completeness | 19/19 caixas marcadas, **19 PASS**; os 4 requisitos do delta têm implementação |
| Correctness | cada correção tem teste que falha sem ela; **a correção do S-10 criou um estado errado no editor (W-D)**; com teclado, "Adicionar caminho" fica atrás do rodapé (W-E) |
| Coherence | D1 a D8, D10 e AD-100 conferem com o código; D9 não cobre um caso (W-E); W-4 resolvido |

**Veredito: PASS.** Nenhum CRITICAL. 2 WARNING (W-D e W-E) e 2 SUGGESTION (S-5 e S-12). Nenhum reprova a prova de uma tarefa. W-D é um defeito criado nesta rodada de correções: recomendo corrigir antes do archive.

## Achados abertos

### CRITICAL

Nenhum.

### WARNING

- **W-D (novo). Depois de "Continuar editando", a tela pode dizer "Rascunho salvo" sem haver rascunho.** `web/src/administracao/fluxos/EdicaoDoFluxo.tsx:133-138`. Publicar e descartar agora podem deixar o editor aberto depois do sucesso, mas nenhum dos dois atualiza `salvo` (`:85`), que só muda em `editar` (`:108-113`) e em `marcarSalvo` (`:126-130`).
  - Requisito: `specs/fluxos-de-atendimento/spec.md:59` ("Sem alterações, testa o rascunho, ou a versão vigente se não houver rascunho") e tarefa 5.1 (`tasks.md:66`, "sem rascunho → `VIGENTE`").
  - Passos: com resposta lenta, "Publicar" (ou "Descartar rascunho"), abrir um caminho e alterar no painel; a resposta chega e pergunta "Sair sem salvar?"; "Continuar editando"; fechar o painel e confirmar "Descartar".
  - Resultado: selo "Rascunho salvo", "Publicar" ligado, "Descartar rascunho" desligado, e "Testar" envia `versao: "RASCUNHO"`. "Publicar" devolve "Não há rascunho para publicar.". No descarte, a lista ainda mostra o conteúdo do rascunho apagado como se estivesse salvo.
  - Reproduzido com Publicar e com Descartar no Vitest (conferi os três: selo, botões e `versao`) e no Chromium em 1440x900, 360x780 e 844x390 (selo, "Publicar" ligado e o erro no segundo clique), com a API simulada. As recusas reais do servidor vêm da leitura: `Fluxo.cs:137` e `PublicarFluxo.cs:20` (409), `SimularFluxo.cs:75` (400, "O fluxo não tem essa versão.").
  - Teste: o `it.each` novo (`paginaDoFluxo.test.tsx:344-371`) para logo depois do "Continuar editando" e não vê esse caso.
  - Antes desta faixa o caso não existia, porque os dois sempre saíam do editor.
  - Recomendação: quando a saída for ficar retida, marcar `salvo` como falso; no descarte, tratar também o conteúdo da tela como não salvo (ou recarregar a versão publicada). Estender o teste até fechar o painel e conferir selo, "Publicar" e `versao`.
  - Caso próximo que funciona: se o gestor **concluiu** um caminho durante o envio, a tela fica "Alterações não salvas", "Publicar" desligado e "Testar" envia `EDICAO`.

- **W-E (visto agora; os arquivos envolvidos não mudaram nesta rodada). Com teclado abaixo de 768 px, o foco em "Adicionar caminho" para atrás do rodapé fixo.** `web/src/administracao/fluxos/ListaDeCaminhos.tsx:62` e `BarraDoEditor.tsx:41-52`.
  - Requisito: `design.md` D9 ("para o foco do teclado não parar atrás do rodapé").
  - Medido no container, chegando ao botão por Tab e apertando Enter. Em 700x600 o botão ia de 422-466 px (rodapé em 482) para 503-547 px, ainda focado e coberto. Em 360x780, de 599-643 (rodapé em 662) para 732-776. A cada Enter ele desce mais.
  - Causa: o caminho novo entra acima do botão e a tela não acompanha; `scroll-padding-bottom` só age quando o foco muda. Depois de algumas adições o botão sai da própria janela, então o rodapé não é a única causa. A linha nova fica no lugar onde o botão estava.
  - Recomendação: depois de adicionar, rolar o botão para a área visível (ou levar o foco à linha nova), com um e2e em 700x600; ou restringir o D9 à navegação por Tab.

### SUGGESTION

- **S-12 (mesma classe do S-3, fora das correções).** Dentro do painel, "Remover condição" (`EditorDeCondicoes.tsx:34`) e "Remover etapa" (`ListaDeEtapas.tsx:83`) deixam o foco no próprio diálogo, não num controle vizinho. Visto no Vitest.
- **S-5 (de propósito, fora do escopo).** `web/src/administracao/comum.tsx:17` diz "Liderança do semestre" e `Esclari.Api/Dados/Fluxos/Fluxo.cs:44` diz "A liderança do semestre…"; o editor diz "Liderança da turma".

## Linha de base

| Comando | Saída |
|---|---|
| `dotnet build Esclari.slnx -v q -nologo --no-incremental` | `20 Aviso(s)`, `0 Erro(s)`, exit 0; CA1502 não disparou |
| `dotnet test Esclari.Api.Tests --no-build -v q --nologo` | `Aprovado!  – Com falha: 0, Aprovado: 1739, Ignorado: 0, Total: 1739, Duração: 4 m 17 s`, exit 0 |
| `npm --prefix web exec tsc -- --noEmit` (literal de `tasks.md`) | imprime a ajuda do `tsc 6.0.3` e sai **1** |
| `cd web && npx tsc --noEmit` (usado no lugar; é o de `AGENTS.md` agora) | sem saída, exit 0 |
| `npm --prefix web test` | `Test Files 156 passed (156)`, `Tests 1441 passed (1441)`, exit 0, nenhum pulado |
| `npm --prefix web run build` | `precache 25 entries`, `files generated`, exit 0 |
| `openspec validate editor-de-fluxos-minimalista` | `Change 'editor-de-fluxos-minimalista' is valid`, exit 0 |

## Resultado por tarefa

| Tarefa | Resultado | Prova rodada e saída |
|---|---|---|
| 1.1 `AtributoQueFalha` | PASS | `--filter FluxoRoteamentoTests`: 15/15, exit 0 |
| 2.1 Mapeamento compartilhado | PASS | `--filter "FluxoAdminTests\|FluxoValidacaoDominioTests"`: 70/70, exit 0 |
| 2.2 `EDICAO` não grava | PASS | `--filter FluxoSimulacaoTests`: 13/13, exit 0 |
| 2.3 Recusas e `RASCUNHO` ignora o corpo | PASS | mesmo comando: 13/13 |
| 2.4 `caminhos` na resposta | PASS | mesmo comando: 13/13 |
| 2.5 Build e suíte | PASS | build exit 0; 1739/1739, 0 ignorados |
| 3.1 `cadeiaDoCaminho` | PASS | `npm --prefix web test -- caminhos`: 30 aprovados, exit 0 |
| 3.2 Lista de linhas | PASS | `-- paginaDoFluxo`: 57 aprovados; `-- guidelinesFluxo`: 5 aprovados |
| 3.3 Menu e adicionar | PASS | `-- paginaDoFluxo`: 57 aprovados |
| 4.1 Painel | PASS | `-- paginaDoFluxo`: 57 aprovados |
| 4.2 `EscolhaMultipla` | PASS | `-- escolhaMultipla`: 12 aprovados |
| 4.3 Etapas e prazo | PASS | `-- paginaDoFluxo`: 57 aprovados |
| 4.4 Salvar, publicar, sair | PASS (ver W-D) | `-- barraDoEditor`: 10 aprovados; `-- paginaDoFluxo`: 57; nenhuma asserção removida em `c6f5a02..HEAD` |
| 5.1 Diálogo Testar | PASS (ver W-D) | `-- guidelinesSimulador`: 32 aprovados, com os três casos de `versao` |
| 5.2 Resultado na lista | PASS | mesmo arquivo: 32 aprovados |
| 6.1 Web inteiro | PASS, com desvio | `tsc` pelo comando equivalente; 1441/1441; build exit 0; `wc -l`: maior arquivo de produção `caminhos.ts` 183, maior componente `EdicaoDoFluxo.tsx` 180 |
| 6.2 E2E | PASS, com desvio | no lugar de `docker compose up -d --build`, `docker compose -f docker-compose.yml -f <override do modelo falso> up -d --build api`. `e2e:preparar`: `ja existe demo`, `ja existe e2e`, exit 0. `npm --prefix web run e2e -- editor-fluxo`: `27 passed`, exit 0. Extra: `fluxos.spec`, `fluxos-real` e `guidelines.spec`: `17 passed` |
| 6.3 Navegador | PASS, com desvio | MCP `playwright` indisponível; usei o Playwright do projeto (e2e acima e sonda temporária). Não fiz capturas novas para a change; valem as de [capturas/](capturas/), listadas na quarta passada |
| 6.4 Validação | PASS | `openspec validate`: válida, exit 0 |

## Falhas injetadas

Cada uma: troca de um trecho, testes, `git checkout` do arquivo, `git status --short` vazio.

| Id | Injeção | Ficou vermelho |
|---|---|---|
| I1 | `publicar` volta a usar `sairDeVez` | os 2 casos "enquanto publica…" |
| I2 | `descartar` sempre `sairDeVez` | os 2 casos "enquanto descarta…" |
| I3 | `descartar` ignora o painel alterado | "enquanto descarta, quem altera o painel…" |
| I4 | `descartar` ignora a mudança nos caminhos | "enquanto descarta, quem conclui um caminho…" |
| I5 | `descartar` nunca ignora o bloqueio | "descartar depois de editar sai sem perguntar" |
| I6 | "Sair do teste" não foca "Testar" | "Sair do teste devolve o foco ao botão Testar" |
| I7 | remover caminho não move o foco | os 2 testes de foco (menu e painel) |
| I8 | foco sempre na linha 1 | o teste de foco pelo painel |
| I9 | foco na linha seguinte à que ocupa o lugar | os 2 testes de foco |
| I10 | `comparavel` sem `.sort()` | "desmarcar e marcar de novo o mesmo valor não conta como alteração" |
| I11 | `comparavel` ignora os valores | "Concluir aplica, fechar pergunta" e "Concluir aplica as alterações…" |
| I12 | teste com erro grava o rascunho | "um erro da API aparece no diálogo e não muda a lista" |
| E2 | rodapé não remove `--base-ocupada` ao sair | e2e "sair do editor desfaz o espaço reservado para o rodapé" |
| E3 | rodapé não remove `scroll-padding-bottom` ao sair | o mesmo e2e |
| E4 | I6 no navegador | e2e "testar sem salvar mostra o resultado na lista" |
| E5 | I7 no navegador | e2e "remover um caminho, pelo menu ou pelo painel…" |
| D1 | domínio: aluno sem o atributo passa a casar | 4 de 29, entre eles `Aluno_sem_turno_falha_no_turno` |
| A1 | API: `/simular` registrada fora do grupo com a função | `AdminTests.Sem_papel_admin_403` |

E2 a E5 rodaram no servidor do Vite, com rodada de controle verde antes (`23 passed`). Depois de D1 e A1, recompilei e os testes voltaram a passar (29/29 e 1/1). Um `.AllowAnonymous()` em `/simular` não deixa nada vermelho porque não abre a rota: a permissão é um filtro do grupo (`GrupoAdministrador.cs:9-14`).

## Exploração de `c6f5a02..HEAD`

Testes temporários (apagados), respostas retidas, dados fictícios.

| Cenário | Resultado |
|---|---|
| Publicar e descartar lentos, sem edição (também com o painel aberto sem mexer ou o diálogo "Testar" aberto) | saem direto, sem perguntar |
| Rápidos, sem edição | saem direto (testes existentes) |
| Publicar ou descartar com erro (sem edição, caminho concluído ou painel alterado) | fica no editor, não pergunta, edição preservada |
| Resposta com o painel alterado | "Sair sem salvar?" abre por cima do painel e os dois botões funcionam nas três telas; saindo, nada fica travado |
| "Continuar editando" e depois descartar o painel | **W-D** |
| Remover pelo menu e pelo painel, 1440x900, 360x780, 844x390 (inclusive o último caminho com condição) | foco na linha que ocupa o lugar, visível e acima do rodapé |
| Mover, adicionar, salvar, concluir | o foco não vai para outra linha; ao adicionar abaixo de 768 px ele fica atrás do rodapé (**W-E**) |
| "Sair do teste" nas três telas | foco em "Testar", visível |
| Reordenar valores e "Concluir" ou "Fechar" | não pergunta nem marca alteração; a linha mantém a ordem anterior; trocar um valor de verdade continua perguntando |
| Prazo "Personalizado…" e de volta a "Sem prazo" | não conta como alteração |

Remover condição ou etapa dentro do painel deixa o foco no diálogo (S-12).

## Plano depois da aprovação (`354c5ce`)

- `tasks.md`: só as caixas mudaram.
- Delta de spec: só entraram cenários (quatro ao todo, dois nesta rodada); nenhuma linha aprovada saiu ou mudou. "Editar enquanto publica ou descarta" acrescenta comportamento a algo que o requisito descreve como "como hoje"; `design.md` D10 registra que foi pedido do usuário.
- `proposal.md`: textos alinhados à spec e às tarefas já aprovadas e três linhas de "Dimensões" completadas. Nada afrouxado.
- `design.md` D10: confere com o código no que diz; não diz o que acontece depois de "Continuar editando" (W-D).
- AD-100: confere com `Simulador.tsx:15-19` (versão testada) e `ValidacaoDeFluxo.cs:16` (`EDICAO` só aceita setor ativo).
- "Dimensões": todas as linhas apontam requisito, cenário, AD ou têm "n/a" com motivo. Os casos de borda citados têm teste (prazo 1 a 720, busca sem acento e com espaços, teste que falha, caminho repetido, sair e editar encerram o teste).

## Achados anteriores

| Achado | Situação | Evidência |
|---|---|---|
| W-4 "Dimensões" sem requisito nem "n/a" | **Resolvido** | `proposal.md:46`, `:48`, `:49`; A1 confirma a justificativa de Autorização (a passada anterior dizia que nenhum teste chamava `/simular` sem a função: `Sem_papel_admin_403` chama) |
| W-C limpeza do rodapé sem teste | **Resolvido** | `editor-fluxo-celular.spec.ts:161`; E2 e E3 |
| S-3 foco no `body` | **Resolvido** | I6 a I9, E4, E5; navegador |
| S-4 ordem dos valores conta como alteração | **Resolvido** | I10; exploração |
| S-5 "turma" x "semestre" | **Aberto** (de propósito) | `comum.tsx:17`, `Fluxo.cs:44` |
| S-6 textos do `proposal.md` | **Resolvido** | `proposal.md:13`, `:15`, `:16` |
| S-7 `tsc` literal | **Resolvido** em `AGENTS.md` | o comando novo sai 0; `tasks.md` 6.1 guarda o antigo (tarefa aprovada não muda) |
| S-10 edição some ao publicar ou descartar | **Resolvido**, com efeito colateral (W-D) | I1 a I5 |
| S-11 "textos Cadastros" perto de 5 s | **Resolvido** | limite de 15 s em `textos.test.tsx`; leva 3,7 s sozinho |

## Depende do dono do projeto

- W-D e W-E: corrigir antes do archive, ou aceitar o risco com um AD (AGENTS.md, passo 4).
- S-5: o texto "Liderança do semestre" fora do editor está fora do escopo da change.
- Os e2e que já falhavam fora da change (tabela da quarta passada) pedem ajuste próprio; não os rodei de novo.

## O que não foi verificado

- Teclado virtual em aparelho, área segura de iPhone, leitor de tela, Safari no iOS e outros navegadores que não o Chromium.
- MCP `playwright`.
- A suíte e2e inteira e os e2e que já falhavam fora da change.
- W-D contra a API real (a sonda de navegador usou respostas simuladas).
- Dois gestores ao mesmo tempo (limitação aceita no AD-100).

Os e2e reais deixaram dados fictícios nas instituições `demo` e `e2e` do banco local.

## Veredito

**PASS.** 19 tarefas PASS (6.1, 6.2 e 6.3 com os desvios registrados). 0 CRITICAL, 2 WARNING (W-D e W-E) e 2 SUGGESTION (S-5 e S-12).

---

# Verificação: editor-de-fluxos-minimalista (quarta passada)

Verificador independente (AGENTS.md, passo 4 do fluxo OpenSpec). Não escrevi o código. Tudo nesta seção foi rodado por mim em 07/12/2026, na `main`, em `c6f5a02`. A terceira passada (em `38cd11b`) fica abaixo, sem alteração, como histórico.

- Faixa verificada: `b043ab1..c6f5a02` (19 commits). Exploração e falhas concentradas em `38cd11b..c6f5a02`: salvar com edição no meio, espaço do rodapé fixo (`BarraDoEditor.tsx`, `App.tsx`) e `design.md` (D2 e D9).
- Plano: `tasks.md` é igual ao aprovado em `354c5ce`, fora as caixas; `proposal.md` não mudou; `specs/` não mudou desde `38cd11b`.
- API: `git diff --stat 84dd590 HEAD -- Esclari.Api Esclari.Api.Tests` sai vazio.
- Docker: subi a api só com o override do modelo falso; `docker compose exec -T api sh -c 'echo $Llm__BaseUrl'` mostrou `http://host.docker.internal:8090` antes de cada e2e real. `configuracao_ia` não tem nenhuma linha (nenhuma instituição com provedor próprio).
- Não mudei código. Falhas injetadas e specs temporárias desfeitas.

## Resumo

| Dimensão | Situação |
|---|---|
| Completeness | 19/19 caixas marcadas, **19 PASS**; os 4 requisitos do delta têm implementação |
| Correctness | as duas correções funcionam e têm teste que falha sem elas; nenhum defeito novo encontrado; a limpeza ao sair do editor não tem teste (W-C) |
| Coherence | D1 a D9 seguidos; D2 agora confere com o código; 3 linhas de "Dimensões" sem requisito nem "n/a" (W-4) |

**Veredito: PASS.** Nenhum CRITICAL. 2 WARNING (W-4 e W-C) e algumas SUGGESTION abertos, nenhum reprova tarefa ou requisito.

Requisitos, cenários, "Dimensões" e "Celular": `specs/` e `proposal.md` não mudaram, então vale o mapeamento da terceira passada (abaixo). Os testes citados lá continuam verdes; os números de linha de `paginaDoFluxo.test.tsx` depois da linha 308 andaram 36.

## Linha de base

| Comando | Saída |
|---|---|
| `dotnet build Esclari.slnx -v q -nologo --no-incremental` | `20 Aviso(s)`, `0 Erro(s)`, exit 0 |
| `dotnet test Esclari.Api.Tests --no-build -v q --nologo` | `Aprovado!  – Com falha: 0, Aprovado: 1739, Ignorado: 0, Total: 1739, Duração: 4 m 27 s`, exit 0 |
| `npm --prefix web exec tsc -- --noEmit` (literal) | imprime a ajuda do `tsc 6.0.3` e sai **1**: o `npm exec` não muda para `web/` |
| `cd web && npx tsc --noEmit` (usado no lugar) | sem saída, exit 0 |
| `npm --prefix web test` | `Test Files 156 passed (156)`, `Tests 1433 passed (1433)`, exit 0, nenhum pulado (ver S-11) |
| `npm --prefix web run build` | `precache 25 entries`, `files generated`, exit 0 |
| `openspec validate editor-de-fluxos-minimalista` | `Change 'editor-de-fluxos-minimalista' is valid`, exit 0 |

## Resultado por tarefa

| Tarefa | Resultado | Prova rodada e saída |
|---|---|---|
| 1.1 `AtributoQueFalha` | PASS | `--filter FluxoRoteamentoTests`: 15/15, exit 0 |
| 2.1 Mapeamento compartilhado | PASS | `--filter "FluxoAdminTests\|FluxoValidacaoDominioTests"`: 70/70, exit 0 |
| 2.2 `EDICAO` não grava | PASS | `--filter FluxoSimulacaoTests`: 13/13, exit 0 |
| 2.3 Recusas e `RASCUNHO` ignora o corpo | PASS | mesmo comando: 13/13 |
| 2.4 `caminhos` na resposta | PASS | mesmo comando: 13/13 |
| 2.5 Build e suíte | PASS | build exit 0; 1739/1739, 0 ignorados |
| 3.1 `cadeiaDoCaminho` | PASS | `npm --prefix web test -- caminhos`: 30 aprovados, exit 0 |
| 3.2 Lista de linhas | PASS | `-- paginaDoFluxo`: 50 aprovados; `-- guidelinesFluxo`: 5 aprovados |
| 3.3 Menu e adicionar | PASS | `-- paginaDoFluxo`: 50 aprovados |
| 4.1 Painel | PASS | `-- paginaDoFluxo`: 50 aprovados; e2e do painel (440 px à direita e tela inteira) |
| 4.2 `EscolhaMultipla` | PASS | `-- escolhaMultipla`: 12 aprovados |
| 4.3 Etapas e prazo | PASS | `-- paginaDoFluxo`: 50 aprovados |
| 4.4 Salvar, publicar, sair | PASS | `-- barraDoEditor`: 10 aprovados; testes de salvar e sair verdes; nenhum `expect` removido em `38cd11b..HEAD` |
| 5.1 Diálogo Testar | PASS | `-- guidelinesSimulador`: 31 aprovados |
| 5.2 Resultado na lista | PASS | mesmo arquivo: 31 aprovados |
| 6.1 Web inteiro | PASS, com desvio | `tsc` pelo comando equivalente (o literal sai 1, S-7); 1433/1433; build exit 0; `wc -l`: maior arquivo de produção `caminhos.ts` 183, maior componente `EdicaoDoFluxo.tsx` 174 |
| 6.2 E2E | PASS, com desvio | no lugar de `docker compose up -d --build`, `docker compose -f docker-compose.yml -f <override do modelo falso> up -d --build api`. `e2e:preparar`: `ja existe demo`, `ja existe e2e`, exit 0. `npm --prefix web run e2e -- editor-fluxo`: `25 passed`, exit 0. Extra: `fluxos.spec` e `guidelines.spec` 14 passed; `fluxos-real` 3 passed |
| 6.3 Navegador | PASS, com desvio | MCP `playwright` indisponível; usei o Playwright do projeto (os 25 e2e acima e specs temporárias). Capturas existentes abaixo; não fiz capturas novas |
| 6.4 Validação | PASS | `openspec validate`: válida, exit 0 |

Capturas da change (feitas por quem construiu, ligadas desde as passadas anteriores):

- Lista: [1440x900](capturas/lista-1440x900.png), [360x780](capturas/lista-360x780.png), [844x390](capturas/lista-844x390.png)
- Painel: [1440x900](capturas/painel-1440x900.png), [360x780](capturas/painel-360x780.png), [844x390](capturas/painel-844x390.png)
- Painel com nomes longos: [1440x900](capturas/painel-cheio-1440x900.png), [360x780](capturas/painel-cheio-360x780.png)
- Diálogo: [360x780](capturas/dialogo-360x780.png), [844x390](capturas/dialogo-844x390.png)
- Teste: [1440x900](capturas/teste-1440x900.png), [360x780](capturas/teste-360x780.png), [com nomes longos, 360x780](capturas/teste-cheio-360x780.png)
- Busca com teclado: [360x780](capturas/busca-teclado-360x780.png), [844x390](capturas/busca-teclado-844x390.png)
- [medidas.md](capturas/medidas.md)

## Falhas injetadas nesta passada

Cada uma: troca de um trecho, testes, `git checkout` do arquivo. `git status --short` vazio depois. As de rodapé rodaram contra o servidor do Vite (mesmo código-fonte), com uma rodada de controle verde antes.

| Id | Injeção | Ficou vermelho |
|---|---|---|
| S1 | `marcarSalvo` sem a guarda | "uma edição feita enquanto salva continua não salva" |
| S2 | `setSalvo(true)` antes da guarda | o mesmo teste |
| S3 | `setAlterado(false)` antes da guarda | o mesmo teste |
| S4 | a guarda nunca marca como salvo | "salvar fica no editor", "sair sem alterações" |
| F1 | sem `--base-ocupada` | os 2 testes do aviso (360x780 e 667x375) e o do foco |
| F2 | sem `scroll-padding-bottom` | o teste do foco |
| F3 | `App.tsx` sem `mobileOffset` | aviso em 360x780 |
| F4 | `App.tsx` sem `offset` | aviso em 667x375 |
| F5 | reserva sem a altura da barra de abas | os 3 testes |
| F6 | **sem a limpeza ao sair** (`BarraDoEditor.tsx:47-50`) | **nada**: `editor-fluxo` 25 passed; vitest de `administracao` e `guidelines` 583 passed (W-C). Só a minha sonda temporária pegou |
| D3 e A5 | `FirstOrDefault` vira `LastOrDefault`; `EDICAO` sem validação (juntas) | 5 de 28: `Curso_e_turno_falhando_informa_o_curso`, `Semestre_falha_antes_de_turno_e_modalidade`, `Quando_vale_o_padrao_o_ultimo_item_casa`, `Edicao_com_onze_caminhos_e_recusada`, `Edicao_passa_pela_mesma_validacao_do_rascunho`. Restaurado: 28/28 |

No servidor do Vite houve dois estouros de 30 s que não se repetiram: um teste do celular na primeira rodada de F6 (repetida a mesma injeção, `editor-fluxo` deu 25 passed) e o C72 de `guidelines.spec` numa rodada sem falha injetada (no container, 14 passed).

## Exploração de `38cd11b..HEAD`

Specs temporárias (apagadas), respostas retidas, dados fictícios, no servidor do Vite e depois no container em :8080 (15 passed).

| Cenário com rede lenta | Resultado |
|---|---|
| Editar durante o salvar | continua "Alterações não salvas", "Publicar" desligado; o Ctrl+S seguinte envia o conteúdo novo e só então liga "Publicar" |
| Ctrl+S com o botão já em "Salvando…" | não envia outro pedido |
| Ctrl+S no mesmo instante do clique, antes de o botão virar "Salvando…" | vai um segundo `PUT` com o mesmo conteúdo; inofensivo e anterior à change (o atalho lê o `isPending` do último desenho) |
| "Descartar rascunho" com `PUT` em andamento | desligado no menu |
| Erro no salvar com edição no meio | erro na tela, continua não salvo |
| "Voltar" durante o salvar | pergunta "Sair sem salvar?"; saindo, o aviso chega na outra tela na posição padrão, sem erro de página |
| Resposta chega com o painel aberto e alterado | aviso acima de "Concluir"; ao concluir, "Alterações não salvas" |
| Editar durante "Publicar" ou "Descartar rascunho" | a tela sai sem perguntar e a edição some (anterior à change, S-10) |

| Rodapé | `--base-ocupada` | Aviso no editor | Ao sair |
|---|---|---|---|
| 320x568, 360x780 | 118 px = barra 57 + rodapé 61 | 134 px do fundo, acima do rodapé | variável e `scroll-padding` removidos; aviso a 16 px |
| 667x375, 844x390 | 110 px | 134 px do fundo, acima do rodapé | removidos; aviso a 24 px |
| 700x600 | 118 px | 142 px do fundo | removidos; aviso a 24 px |
| 1440x900 | não existe | 24 px (padrão) | nada muda |

- Redimensionar no editor de 360 para 1440 e de volta desliga e religa a reserva.
- "Solicitações" aberta direto e depois de passar pelo editor: mesmo `scroll-padding-bottom` (73, 65 ou 16 px) e nenhuma sobra no `style` da raiz.
- `sonner` 2.0.8: lado omitido em `offset`/`mobileOffset` recebe o padrão (24 ou 16 px), então os outros lados e as outras telas não mudam. Nelas o aviso continua sobre a barra de abas, como antes.
- Tab e Shift+Tab em 700x600 e 360x780 com 10 caminhos: nenhum dos 24 alvos do editor atrás do rodapé.

## Falhas da suíte e2e inteira de quem construiu

Nenhuma tem relação com a change. `web/src/indicadores`, `web/src/acesso`, `Esclari.Api/Acesso`, `simulada.ts`, `arranjo.spec.ts`, `ux.spec.ts`, `anexos.spec.ts`, `casca-real.spec.ts` e `classificacao-real.spec.ts` não mudaram na faixa. Para o commit base, construí o `web/` de `b043ab1` fora do repositório (`git archive`) e servi na 5174 (a API não entrou nessa comparação: só specs com API simulada).

| Falha | O que vi | Causa |
|---|---|---|
| `arranjo` "arranjo Indicadores" | falha em HEAD **e no base**, com a mesma mensagem | o teste procura o texto exato "Chamados abertos agora"; a tela mostra "Chamados abertos agora: 321" (`Fila.tsx:34`, igual no base) |
| `arranjo` "painel › sem rolagem horizontal" | falha em HEAD (5 min, esperando "Sua instituição") | a preparação "Raiz" (`simulada.ts:221-227`) termina em `/univag`, com a instituição lembrada de novo; sonda igual em HEAD **e no base** |
| `ux` "alvos de 44 px abaixo de 768 em todas as telas" | não repeti os 4 min; usa a mesma preparação "Raiz" | a mesma sonda; o percurso irmão de 1024 px (abaixo) para no mesmo ponto em HEAD e no base. As telas depois de "Raiz" ficam sem medida; o editor de fluxo não está na lista |
| `anexos` (429) | falha também isolado | o limite `auth` é 5 por minuto; o primeiro teste faz 6 chamadas e o `vaga()` não conta os dois `definir-senha` |
| `casca-real` | 1ª rodada isolada falhou em `casca-real.spec.ts:53`; a 2ª, depois da janela, **passou** | pela leitura (o teste não mostra o status): `definir-senha` fica fora do `limitado` e, quando a senha do administrador precisa ser recriada, a 6ª chamada passa do limite |
| `classificacao-real` (apareceu no log, fora da lista pedida) | isolado: 2 passed, 1 failed | a tela mostrou "Aluno 5" e o teste esperava 3, a contagem da API de ontem a amanhã. Pela leitura, a tela usa outro período e o banco local tem dados acumulados |

### Outros e2e que rodei, porque o `Toaster` é global

`npm --prefix web run e2e -- ux.spec rodape-do-chat --grep-invert "em todas as telas|campos de 16 px"`: `53 passed`, `4 failed` (4,6 min). As 4 falham **igual no build de `b043ab1`**, com a mesma mensagem:

| Falha em `ux.spec.ts` | Mensagem |
|---|---|
| `:115` "alvos de 44 px com ponteiro grosso a 1024" | espera "Sua instituição" (`simulada.ts:226`, a preparação "Raiz") |
| `:975` diálogo "Usuários Novo" | "o corpo rola": esperado > 609, veio 609 |
| `:1067` "Baixar modelo" | o CSV agora tem `;turno;modalidade` |
| `:1202` "no máximo 4 tamanhos de texto" | `h1` de Instituições com 28 px |

"campos de 16 px", que falhou no log de quem construiu, usa o mesmo percurso e não foi repetido. Os e2e fora do editor que medem avisos ou `scroll-padding` passam: `ux.spec.ts:490` (aviso), `rodape-do-chat` C3 (aviso acima do rodapé do chat) e o C6 de `guidelines.spec.ts:113` (`scroll-padding` com a barra de abas).

## Achados anteriores

| Achado | Situação | Evidência |
|---|---|---|
| W-B edição durante o salvar marcada como salva | **Resolvido** | `EdicaoDoFluxo.tsx:122-130`; teste em `paginaDoFluxo.test.tsx:308`; S1 a S4 |
| N-4 D2 sobre a busca do semestre | **Resolvido** | `design.md:42` |
| S-8 aviso cobre "Publicar" | **Resolvido** (D9) | tabela do rodapé; F1, F3, F4 |
| S-9 foco atrás do rodapé | **Resolvido** (D9) | `editor-fluxo.spec.ts:167`; F2 |
| W-4 "Dimensões" sem requisito nem "n/a" | **Aberto** | `proposal.md` não mudou |
| S-3, S-4, S-5, S-6 | **Abertos**, não medidos de novo | os arquivos citados não mudaram em `38cd11b..HEAD` |
| S-7 `tsc` literal | **Aberto** (anterior à change) | exit 1 |

## Achados abertos

### CRITICAL

Nenhum.

### WARNING

- **W-4. Três linhas de "Dimensões" sem requisito nem "n/a".** `proposal.md:46` (Falha parcial), `:48` (Autorização), `:49` (Concorrência). Detalhes na terceira passada, abaixo.
- **W-C (novo). Nada testa que sair do editor desfaz a reserva global.** `web/src/administracao/fluxos/BarraDoEditor.tsx:47-50`; D9 diz "Fora dessa tela a variável não existe e nada muda". Sem a limpeza (F6), todos os testes seguem verdes, e todas as telas seguintes herdariam o `scroll-padding` e a posição dos avisos do editor. O código atual está correto. Recomendação: no teste do rodapé, navegar para fora do editor e conferir que o `style` da raiz não tem `--base-ocupada` nem `scroll-padding-bottom`.

### SUGGESTION

- **S-10 (anterior à change). Edição feita enquanto "Publicar" ou "Descartar rascunho" está em andamento some sem perguntar.** `EdicaoDoFluxo.tsx:131-132` (iguais em `b043ab1`). Reproduzido. Exige rede lenta. A correção desta passada cobre só o salvar.
- **S-11. "textos Cadastros" perto do limite de 5 s.** `web/src/administracao/cadastros/textos.test.tsx:173`, teste que a change aumentou. Leva 3,6 s sozinho; estourou o limite uma vez quando rodei a suíte web com a suíte .NET em paralelo (condição que eu criei). Sozinha, a suíte passou.
- **S-3.** Foco no `body` depois de "Sair do teste" e de "Remover caminho".
- **S-4.** O painel compara a ordem dos valores: desmarcar e marcar de novo faz perguntar se descarta.
- **S-5.** "turma" x "semestre" no nome da liderança (`comum.tsx:17`).
- **S-6.** Textos do `proposal.md` (`:13`, `:16`).
- **S-7.** O comando `tsc` literal sai 1.

## Depende do dono do projeto

- Completar as três linhas de "Dimensões" antes do archive, ou aceitar como está.
- Decidir se W-C ganha teste antes do archive.
- Os e2e quebrados fora desta change (tabela acima) pedem ajuste próprio.

## O que não foi verificado

- Teclado virtual em aparelho, área segura de iPhone (`env(safe-area-inset-bottom)`), leitor de tela, Safari no iOS e outros navegadores que não o Chromium.
- MCP `playwright`.
- A suíte e2e inteira: rodei os arquivos citados nesta seção.
- As telas que os percursos de `ux.spec.ts` e `arranjo.spec.ts` não alcançam, porque param em "Raiz" (acima).
- Dois gestores ao mesmo tempo (ver W-4).

Os e2e reais deixaram dados fictícios nas instituições `demo` e `e2e` do banco local.

## Veredito

**PASS.** 19 tarefas PASS (6.1, 6.2 e 6.3 com os desvios registrados). 0 CRITICAL, 2 WARNING (W-4 e W-C) e SUGGESTION abertos.

---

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
