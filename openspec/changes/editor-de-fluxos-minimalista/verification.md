# Verificação: editor-de-fluxos-minimalista (segunda passada)

Verificador independente (AGENTS.md, passo 4 do fluxo OpenSpec). Não escrevi o código. Tudo abaixo foi rodado por mim em 07/12/2026, na `main`, em `15797fe`. Este relatório substitui o da primeira passada (feita em `b141583`).

- Faixa verificada: `b043ab1..HEAD`.
- Plano depois da aprovação (`354c5ce`): em `tasks.md` só as caixas mudaram. O delta ganhou o cenário "Atalho com o painel aberto" e o `design.md` ganhou a D7 (aceite do usuário). `proposal.md` não mudou.
- Docker: subi a api só com o override do modelo falso; `docker compose exec -T api sh -c 'echo $Llm__BaseUrl'` mostrou `http://host.docker.internal:8090` antes dos e2e. Ao final, `docker compose stop api docling`; ficaram `postgres`, `mailpit` e `minio`.
- Não mudei código. As falhas injetadas e as specs temporárias foram desfeitas.

## Resumo

| Dimensão | Situação |
|---|---|
| Completeness | 19/19 caixas marcadas; **17 PASS e 2 FAIL** (4.2 e 6.3); os 4 requisitos do delta têm implementação |
| Correctness | 24 cenários com teste; 1 defeito de layout no painel (N-1) e 1 de estado do teste (N-2) que nenhum teste pega |
| Coherence | D1, D3 a D7 e Landing seguidos; D2 diverge num detalhe (N-4); 4 linhas de "Dimensões" sem requisito nem "n/a" |

**Veredito: FAIL.** O painel do caminho rola na horizontal quando há vários cursos marcados, ou um curso de nome longo (N-1). Não arquivar antes da correção, ou de um AD do dono do projeto aceitando o risco.

## Linha de base

| Comando | Saída |
|---|---|
| `dotnet build Esclari.slnx -v q -nologo --no-incremental` | `0 Erro(s)`, exit 0 (20 avisos de analisadores); CA1502 não disparou |
| `dotnet test Esclari.Api.Tests --no-build -v q --nologo` | `Aprovado!  – Com falha: 0, Aprovado: 1739, Ignorado: 0, Total: 1739, Duração: 4 m 23 s`, exit 0 |
| `npm --prefix web exec tsc -- --noEmit` (literal) | imprime a ajuda do `tsc 6.0.3` e sai **1**: o `npm exec` não muda para `web/` |
| `cd web && npx tsc --noEmit` (usado no lugar, igual ao `.claude/cctk.json`) | sem saída, exit 0 |
| `npm --prefix web test` | `Test Files 156 passed (156)`, `Tests 1424 passed (1424)`, exit 0, nenhum pulado |
| `npm --prefix web run build` | exit 0 (`precache 25 entries`); `git status` limpo depois |

## Resultado por tarefa

| Tarefa | Resultado | Prova rodada e saída |
|---|---|---|
| 1.1 `AtributoQueFalha` | PASS | `--filter "FluxoRoteamentoTests"`: `Aprovado: 15, Total: 15`, exit 0. Os 5 casos pedidos têm teste. `Casa` é `AtributoQueFalha(...) is null`. |
| 2.1 Mapeamento compartilhado | PASS | `--filter "FluxoAdminTests\|FluxoValidacaoDominioTests"`: `Aprovado: 70`, exit 0. Os dois arquivos não mudaram na faixa. |
| 2.2 `EDICAO` não grava | PASS | `--filter "FluxoSimulacaoTests"`: `Aprovado: 13`, exit 0, com `Simular_edicao_nao_grava_nada`. |
| 2.3 Recusas e `RASCUNHO` ignora o corpo | PASS | mesmo comando; os três testes pedidos existem com as mensagens e os campos literais. |
| 2.4 `caminhos` na resposta | PASS | mesmo comando: `Aprovado: 13`, exit 0. |
| 2.5 Build e suíte | PASS | build exit 0; 1739/1739, 0 ignorados. A faixa acrescenta 14 `[Fact]` e não remove nenhum. |
| 3.1 `cadeiaDoCaminho` | PASS | `npm --prefix web test -- caminhos`: `Test Files 1 passed`, `Tests 30 passed`, exit 0. |
| 3.2 Lista de linhas | PASS | `paginaDoFluxo.test.tsx` e `guidelinesFluxo.test.tsx` verdes na suíte; os 11 cenários do requisito têm teste com o nome do cenário. |
| 3.3 Menu e adicionar | PASS | testes de mover, remover, adicionar e limite de 10 verdes. |
| 4.1 Painel | PASS | testes do painel verdes; no navegador, painel em tela inteira em 360x780, 844x390 e 667x375, e 440 px à direita em 1440x900. |
| 4.2 `EscolhaMultipla` | **FAIL** | a prova passa (`escolhaMultipla.test.tsx` verde), mas a afirmação "o gatilho mostra os valores separados por vírgula e a contagem" é falsa no navegador: com muitos valores a contagem sai da tela (N-1). Busca, teclado, Esc e `listbox` conferem. |
| 4.3 Etapas e prazo | PASS | testes de prazo e de etapas verdes; no navegador, 36 vindo do servidor abre como "Personalizado (36 h)". |
| 4.4 Salvar, publicar, sair | PASS | `barraDoEditor.test.tsx` e os testes de salvar e sair verdes, sem asserção enfraquecida. |
| 5.1 Diálogo Testar | PASS | `guidelinesSimulador.test.tsx` confere o corpo em `EDICAO`, `RASCUNHO` e `VIGENTE`. |
| 5.2 Resultado na lista | PASS, com N-2 | um teste por cenário de "Rascunho, publicação e simulação"; erro da API fica no diálogo. N-2: resposta atrasada reativa o teste depois de "Sair do teste". |
| 6.1 Web inteiro | PASS, com desvio | `tsc` pelo comando equivalente (o literal sai 1, S-7); 1424/1424; build exit 0; `wc -l`: maior arquivo de produção `caminhos.ts` 183, maior componente `EdicaoDoFluxo.tsx` 165. |
| 6.2 E2E | PASS, com desvio | no lugar de `docker compose up -d --build`, o comando com o override. `e2e:preparar`: `ja existe demo`, `ja existe e2e`, exit 0. `npm --prefix web run e2e -- editor-fluxo`: `18 passed (7.1s)`, exit 0. Extra, porque também mudaram na faixa: `fluxos.spec`, `fluxos-real` e `guidelines.spec`: `17 passed (1.2m)`, exit 0. |
| 6.3 Navegador | **FAIL** | há rolagem horizontal no painel (N-1). Ver a seção abaixo. |
| 6.4 Validação | PASS | `openspec validate editor-de-fluxos-minimalista`: `Change 'editor-de-fluxos-minimalista' is valid`, exit 0. |

## Tarefa 6.3

O MCP `playwright` não existe nesta sessão; usei o Playwright do projeto com specs temporárias (apagadas), cadastros simulados com dados fictícios, contra o container em :8080. "Teclado aberto" foi aproximado reduzindo a altura do viewport; não é teclado virtual de verdade.

| Item | 1440x900 | 360x780 | 844x390 | 667x375 |
|---|---|---|---|---|
| Página sem rolagem horizontal (lista e resultado) | sim | sim | sim | sim |
| **Painel sem rolagem horizontal** | **não (N-1)** | **não (N-1)** | **não (N-1)** | **não (N-1)** |
| "Concluir" visível no painel | sim | sim (87x44) | sim (y 330) | sim (y 315) |
| Alvos >= 44x44, links incluídos | não se aplica (ponteiro fino) | nenhum menor | nenhum menor | nenhum menor |
| Links da trilha | 66x44 e 44x44 | 66x44 e 44x44 | 66x44 e 44x44 | 66x44 e 44x44 |
| Diálogo "Testar um aluno", com erro | cabe | cabe | 512x358, rola | 512x343, rola |
| "Descartar as alterações", "Descartar rascunho?", "Sair sem salvar?" | cabem | cabem | cabem | cabem |
| Menus de caminho e de etapa | cabem | cabem | cabem | cabem |
| Busca de curso e prazo com o "teclado" | não se aplica | 360x400: visíveis na altura | 844x190: visíveis | 667x180: visíveis |

Ctrl+S com o painel aberto, também com o foco na busca e na pergunta de descarte: evento cancelado (`defaultPrevented`) e nenhum `PUT`. Seis caminhos em 1440x900 terminam em y 758: lê sem rolar.

Rolagem do conteúdo do painel (`scrollWidth/clientWidth`), um caminho só com condição de curso:

| Cursos marcados | 1440x900 | 360x780 |
|---|---|---|
| 1 e 3 de nome curto | 439/439 | 360/360 |
| 4 de nome curto ("Direito, Enfermagem, Farmácia, Fisioterapia") | 439/439 | **432/360** |
| 6 de nome curto | **650/439** | **658/360** |
| 1 de nome longo ("Superior de Tecnologia em Gestão de Recursos Humanos") | **509/439** | **517/360** |
| 6 de nome curto, com `fieldset{min-width:0}` injetado na página | 439/439 | 360/360 |

Com 5 cursos marcados, dois deles de nome longo, o gatilho mede 1081 px num painel de 440 ou 360 px, e a lista de opções abre com a mesma largura: no celular, para fora da tela; em 1440x900, muito além do painel. Em 844x390 e 667x375 medi o estouro com esse mesmo caminho.

Capturas de quem construiu, conferidas. Mostram o que dizem, mas nenhuma tem mais de 3 cursos curtos marcados, logo abaixo do ponto em que o defeito aparece:

- [lista 1440x900](capturas/lista-1440x900.png), [lista 360x780](capturas/lista-360x780.png), [lista 844x390](capturas/lista-844x390.png)
- [painel 1440x900](capturas/painel-1440x900.png), [painel 360x780](capturas/painel-360x780.png), [painel 844x390](capturas/painel-844x390.png)
- [diálogo 360x780](capturas/dialogo-360x780.png), [diálogo 844x390](capturas/dialogo-844x390.png)
- [teste 1440x900](capturas/teste-1440x900.png), [teste 360x780](capturas/teste-360x780.png)
- [busca com teclado 360x780](capturas/busca-teclado-360x780.png), [busca com teclado 844x390](capturas/busca-teclado-844x390.png)
- [medidas.md](capturas/medidas.md)

Minhas capturas ficaram em pasta temporária, fora do repositório (podem sumir): `C:/Users/ALFRED~1/AppData/Local/Temp/claude/s/678660832694/scratchpad/v2/capturas/`. O defeito está em `estouro-360x780-6-cursos.png`, `1440x900-painel.png`, `1440x900-popover.png` e `360x780-popover.png`.

## Falhas injetadas

Cada uma: troca de um trecho, testes, `git checkout` do arquivo; `git status --short` vazio ao fim de cada lote. Depois das injeções .NET, reconstruí (`0 Erro(s)`) e rodei `FluxoRoteamentoTests|FluxoSimulacaoTests`: `Aprovado: 28`, exit 0.

| Id | Área | Injeção | Ficou vermelho |
|---|---|---|---|
| D1 | domínio | atributos avaliados na ordem inversa (`RoteamentoDeFluxo.cs`) | `Curso_e_turno_falhando_informa_o_curso`, `Semestre_falha_antes_de_turno_e_modalidade` |
| A1 | API | `EDICAO` grava o rascunho | `Simular_edicao_nao_grava_nada` |
| A2 | API | `RASCUNHO` e `VIGENTE` usam os caminhos do corpo | `Rascunho_ignora_os_caminhos_do_corpo`, `Vigente_ignora_os_caminhos_do_corpo` |
| W1 | web | atalho salva com o painel aberto | `Atalho com o painel aberto` |
| W2 | web | resposta atrasada não é descartada | `a resposta que chega depois de uma edição é descartada` |
| W3 | web | foco não volta ao fechar o diálogo de teste | `fechar o diálogo devolve o foco a quem abriu` |
| W4 | web | só o "Concluir" encerra o teste (mover, remover e adicionar caminho não) | só `textos Cadastros`, por acaso (N-3) |
| P1 | web | bloqueio de saída ignora o painel alterado | `Voltar do navegador com só o painel alterado...` |
| P2 | web | busca remove espaços internos | `a busca ignora só os espaços das pontas` |
| P3 | web | prazo salvo fora da lista não abre como "Personalizado" | só 3 casos da função pura `prazoInvalido` (S-2) |
| P5 | web | etapa pulada sem risco | `Etapa pulada no teste` |
| P6 | web | "Concluir" sem mudança marca alteração | 2 testes |

## Requisitos e cenários do delta

| Requisito | Implementação | Cobertura |
|---|---|---|
| Editor do fluxo em lista | `ListaDeCaminhos`, `LinhaDoCaminho`, `PainelDoCaminho`, `EditorDeCondicoes`, `EscolhaMultipla`, `ListaDeEtapas`, `PrazoDaEtapa` | 11/11 com teste nomeado. "Celular" passa com a implementação errada para o painel (N-1) |
| Rascunho, publicação e simulação | `Simulador.tsx`, `resultadoDoTeste.ts`, `ResultadoNaLinha.tsx`, `EdicaoDoFluxo.tsx` | 7/7 com teste nomeado. A regra "a faixa fica até o gestor sair do teste" falha com resposta atrasada (N-2) |
| Teste sobre a edição pela API | `SimularFluxo.cs`, `ValidacaoDeFluxo.cs` | 3/3 por integração; `RASCUNHO` e `VIGENTE` ignoram `caminhos`, cada um com teste |
| Resultado de cada caminho no teste | `AtributoQueFalha`, `SimularFluxo.Avaliados` | 3/3 |

Também conferi `EDICAO` da tela até a API real do container: dois testes sem salvar (`versao` `EDICAO`), resultado certo na lista, fluxo igual no servidor, e a recusa "Escolha um setor ativo da instituição." aparecendo no diálogo.

**Casos de borda das "Dimensões".** Com teste: validação de `EDICAO`, prazo (0, 1, 720, 721, 1.5, vazio), busca (acento, caixa, espaços), falha do teste, duplicatas, `EDICAO` sem gravar, sair do teste, editar pelo painel limpa o destaque, escolha da versão testada. Sem teste direto: editar pelos menus limpa o destaque (N-3). Autorização é a mesma da rota de hoje. "Dependência externa" e "Observabilidade" têm "n/a" com motivo.

**Testes existentes contra `b043ab1`.** Nenhum `skip`, `only`, `todo` ou `fixme`. As asserções de cartão viraram asserções de linha, painel e menu com os mesmos valores. `ArquiteturaTests` (50 para 51) e `estrutura.test.ts` (67 para 72) só atualizam o inventário. `textos.test.tsx` ampliou a lista de textos permitidos porque a tela mudou.

## Achados da primeira passada

| Achado | Situação | Evidência |
|---|---|---|
| C-1 diálogo de teste cortado deitado | **Resolvido** | rola e cabe em 844x390 e 667x375; e2e afirma isso |
| W-1 Ctrl+S com o painel aberto | **Resolvido** (D7) | teste, injeção W1 e navegador |
| W-2 resposta atrasada marca linha errada | **Parcial** | resolvido para edição; sobram os casos de N-2 |
| W-3 foco perdido ao fechar o diálogo de teste | **Resolvido** | teste, injeção W3; no navegador o foco volta a "Testar" |
| W-4 "Dimensões" sem requisito nem "n/a" | **Aberto** | `proposal.md:46`, `:48`, `:49`, `:52` iguais. A parte dos espaços internos ganhou teste |
| W-5 link "Fluxos" 43x44 | **Resolvido** | 44x44 nas quatro telas |
| W-6 `VIGENTE` ignora `caminhos` sem teste | **Resolvido** | `Vigente_ignora_os_caminhos_do_corpo`; injeção A2 |
| S-1 bloqueio só com o painel alterado sem teste | **Resolvido** | injeção P1 |
| S-2 prazo salvo fora da lista sem teste de tela | **Aberto** | injeção P3 |
| S-3 foco no `body` | **Aberto** | ver abaixo |
| S-4 ordem dos valores faz o painel se achar alterado | **Aberto, agora reproduzido** | ver abaixo |
| S-5 "Liderança da turma" x "liderança do semestre" | **Aberto** | `comum.tsx:8`, `Fluxo.cs:44` |
| S-6 textos do `proposal.md` divergem da spec | **Aberto** | `proposal.md:13`, `:16` |
| S-7 `tsc` literal não checa nada | **Aberto** (anterior à change) | exit 1 com a ajuda |

## Achados abertos

### CRITICAL

- **N-1. O painel do caminho rola na horizontal com vários cursos ou um curso de nome longo.** `web/src/administracao/fluxos/PainelDoCaminho.tsx:15`: o `fieldset` "Quem entra" fica com o `min-width: min-content` padrão do navegador, e o texto sem quebra do gatilho (`EscolhaMultipla.tsx:82`) alarga o grupo inteiro. Os quatro gatilhos esticam, a contagem e o botão "Remover condição de ..." saem da tela (só se alcançam rolando o painel de lado) e a lista de opções, que copia a largura do gatilho (`EscolhaMultipla.tsx:87`), abre maior que a tela, com a busca cortada. Em 360x780 bastam 4 cursos curtos; em 1440x900, 6 curtos ou 1 longo. Viola a tarefa 6.3 ("sem rolagem horizontal"), a tarefa 4.2 (a contagem some), `proposal.md:58` ("não há rolagem horizontal") e o uso central do requisito "Editor do fluxo em lista" (marcar vários cursos). O e2e "nada passa da largura" (`web/e2e/editor-fluxo-celular.spec.ts:133`) passa porque a fixture só tem o curso "ADS" (`:30`). Correção sugerida: `min-w-0` no `fieldset` (a injeção do estilo na página devolveu 360/360) e um e2e com vários cursos de nome longo marcados, medindo a rolagem do painel e a lista de opções dentro da tela. O grupo "Etapas" (`:65`) não estourou com setor de nome longo.

### WARNING

- **N-2. A resposta atrasada ainda reativa ou troca o teste.** A correção de W-2 (`web/src/administracao/fluxos/Simulador.tsx:38-41`) só compara os caminhos enviados com os da tela. Reproduzido em teste temporário (jsdom), com respostas retidas:
  - "Alterar", enviar, Esc, "Sair do teste", a resposta chega: a faixa "Testando" e o destaque voltam. Viola "a faixa fica no topo até o gestor sair do teste ou editar algo" (requisito "Rascunho, publicação e simulação").
  - Enviar, Esc, abrir "Testar" de novo, a resposta antiga chega: ela fecha o diálogo aberto, mostra o aluno antigo e o foco vai para o `body`.
  - Dois envios com respostas fora de ordem: a antiga (Enfermagem) sobrescreve a nova (Direito).

  Exige rede lenta e fechar o diálogo durante o envio. Sem teste. Correção sugerida: aceitar só a resposta do último pedido e invalidá-lo em "Sair do teste" e ao reabrir (`Simulador.tsx:49-57`).
- **W-4 (aberto). Quatro linhas de "Dimensões" sem requisito nem "n/a".** `proposal.md:46` (Falha parcial: há teste, mas nenhum cenário), `:48` (Autorização), `:49` (Concorrência), `:52` (Transições de estado).

### SUGGESTION

- **S-2.** Nenhum teste de tela abre um prazo salvo fora da lista (D3; `caminhos.ts:94`). O comportamento está certo no navegador.
- **S-3.** O foco vai para o `body` depois de "Sair do teste" (`Simulador.tsx:144`), de "Remover caminho" no painel e no menu da linha (`ListaDeCaminhos.tsx:45`) e de "Continuar editando" na pergunta de descarte (`PainelDoCaminho.tsx:81`; o Tab seguinte volta ao painel).
- **S-4.** `PainelDoCaminho.tsx:45` compara também a ordem dos valores: com dois valores salvos, desmarcar e marcar um deles faz o painel perguntar se descarta, sem mudança real.
- **S-5, S-6, S-7.** Como na tabela acima.
- **N-3.** Nenhum teste afirma que mover, remover ou adicionar caminho encerra o teste ativo (`EdicaoDoFluxo.tsx:108`). Na injeção W4 só `textos.test.tsx` falhou, porque "Não chega aqui" não está na lista de textos permitidos. O comportamento atual está certo.
- **N-4.** D2 (`design.md:42`) diz que semestre usa o componente sem busca; com 12 opções a busca aparece (`EscolhaMultipla.tsx:7` e `:24`). A tarefa 4.2 ("mais de 8 opções") e o código concordam entre si; alinhar o texto do design no archive.

## Pergunta para o dono do projeto

Fechar o diálogo "Testar um aluno" (Esc ou "Fechar") enquanto o teste está sendo enviado deve cancelar o resultado? Hoje ele aparece na lista assim mesmo. A spec não define.

## O que não foi verificado

- Teclado virtual em aparelho; leitor de tela; navegadores que não o Chromium.
- A suíte e2e inteira: rodei `editor-fluxo`, `fluxos`, `fluxos-real` e `guidelines`.
- Teste sobre `RASCUNHO` ou `VIGENTE` quando outro gestor salva ou publica com a tela aberta: pela leitura, o destaque usa a ordem do servidor sobre a lista local; não reproduzi.

Os e2e reais e a minha sonda de `EDICAO` deixaram dados fictícios na instituição `e2e` do banco local.

## Veredito

**FAIL.** 17 tarefas PASS e 2 FAIL (4.2 e 6.3, ambas por N-1). 1 CRITICAL e 2 WARNING abertos. Domínio e API sem defeito encontrado.
