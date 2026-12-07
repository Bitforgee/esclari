# Tasks

Base: `b043ab1`. Cada tarefa fecha com a prova indicada. Exit code 0 = PASS. Testes escritos a partir da tarefa e da spec, nunca lendo a implementação.

## 1. Domínio: atributo que falha

- [x] 1.1 `RoteamentoDeFluxo.AtributoQueFalha` devolve o primeiro atributo que não casa, na ordem curso, semestre, turno e modalidade. Devolve `null` quando o caminho casa. `Casa` passa a ser `AtributoQueFalha(...) is null`. Testes unitários em `FluxoRoteamentoTests` cobrem:
  - curso de outro valor → `"CURSO"`;
  - curso e turno falhando → `"CURSO"`;
  - aluno sem turno com condição de turno → `"TURNO"`;
  - modalidade fora → `"MODALIDADE"`;
  - todas casam → `null`.

  Prova: `dotnet test Esclari.Api.Tests --no-build -v q --nologo --filter FluxoRoteamentoTests` sai 0. Os testes de roteamento que já existem continuam passando.

## 2. API: `/simular` com `EDICAO` e resultado por caminho

- [ ] 2.1 O mapeamento do corpo de `PUT /rascunho` para os dados do caminho vira um método compartilhado, usado por `SalvarRascunho` e por `SimularFluxo` (segundo uso). Prova: `dotnet test Esclari.Api.Tests --no-build -v q --nologo --filter "FluxoAdminTests|FluxoValidacaoDominioTests"` sai 0, sem mudar nenhuma asserção.
- [ ] 2.2 `POST /simular` com `versao` `EDICAO` e dois caminhos válidos responde 200 com `caminho.ordem` correto. Depois disso, `GET /api/admin/fluxos` devolve o mesmo rascunho e o mesmo número de versões de antes. Prova: teste de integração novo em `FluxoSimulacaoTests` (`Simular_edicao_nao_grava_nada`) passa.
- [ ] 2.3 `EDICAO` com 11 caminhos → 400, "Um fluxo tem até 10 caminhos.", campo `caminhos`. `versao` `PUBLICADA` → 400, "A versão deve ser RASCUNHO, VIGENTE ou EDICAO.", campo `versao`. `RASCUNHO` com `caminhos` no corpo ignora os caminhos e simula o rascunho salvo. Prova: três testes novos em `FluxoSimulacaoTests` passam.
- [ ] 2.4 A resposta traz `caminhos`, com um item por caminho até o que vale, inclusive. Valores esperados:
  - aluno de Enfermagem, presencial, em fluxo "curso Direito" / "modalidade EAD" / caminho que casa → `[{1,false,"CURSO"},{2,false,"MODALIDADE"},{3,true,null}]`;
  - quando vale o padrão, o último item tem `casa` verdadeiro e `caminho.padrao` é verdadeiro;
  - `etapas`, `inicial` e `caminho` continuam iguais nos testes de simulação que já existem.

  Prova: `dotnet test Esclari.Api.Tests --no-build -v q --nologo --filter FluxoSimulacaoTests` sai 0.
- [ ] 2.5 Build e suíte da API inteiros: `dotnet build Esclari.slnx -v q -nologo` sai 0 (CA1502 incluído) e `dotnet test Esclari.Api.Tests --no-build -v q --nologo` sai 0, com o mesmo total de antes mais os testes novos e nenhum pulado.

## 3. Web: lista de linhas

- [ ] 3.1 `caminhos.ts` ganha `cadeiaDoCaminho(caminho, setores)`, que devolve, por exemplo, "Coordenação do curso · 48 h → Financeiro". A etapa sem prazo não tem " · N h", e o setor sem escolha aparece como "Escolha o setor". Prova: testes em `caminhos.test.ts` passam (`npm --prefix web test -- caminhos`).
- [ ] 3.2 O editor mostra:
  - a frase "Cada chamado entra no primeiro caminho que combinar com a matrícula do aluno, de cima para baixo.";
  - um `list` com um `listitem` por caminho e, em cada um, um botão de nome "Caminho N: <frase>" com a cadeia;
  - o último item "Para os demais alunos", com o texto "Padrão";
  - os avisos "Este caminho nunca será usado: …" e "Matrículas sem turno não entram neste caminho" na linha.

  Não existe mais `fieldset` "Caminho N" na página. Prova: testes reescritos em `paginaDoFluxo.test.tsx` e `guidelinesFluxo.test.tsx` passam, e cada cenário de "Editor do fluxo em lista" da spec tem um teste nomeado por ele.
- [ ] 3.3 O menu "Ações do caminho N" tem "Mover para cima", "Mover para baixo" e "Remover caminho". "Mover para cima" no 2 anuncia "Caminho movido para a posição 1" em `aria-live`. O caminho padrão não tem menu. "Adicionar caminho" insere antes de "Para os demais alunos" e fica desligado com 10 caminhos, com "O fluxo já tem 10 caminhos, o máximo permitido.". Prova: testes em `paginaDoFluxo.test.tsx` passam.

## 4. Web: painel do caminho

- [ ] 4.1 Tocar na linha 2 abre um `dialog` de nome "Caminho 2", com os grupos "Quem entra" e "Etapas" e os botões "Concluir" e "Remover caminho". Abaixo de 768 px, o painel ocupa a tela inteira. "Concluir" aplica as alterações e deixa o estado "Alterações não salvas". Fechar com alterações pergunta "Descartar as alterações deste caminho?": confirmar mantém a linha como estava, cancelar volta ao painel. Prova: testes novos em `paginaDoFluxo.test.tsx` passam.
- [ ] 4.2 `EscolhaMultipla`:
  - o gatilho mostra os valores separados por vírgula e a contagem;
  - a busca acha "Farmácia" com "farm" e com "FARMACIA";
  - setas, Enter e espaço marcam, e Esc fecha devolvendo o foco ao gatilho;
  - a lista tem `role="listbox"` com `aria-multiselectable`;
  - a busca só aparece com mais de 8 opções.

  Prova: teste de componente novo na fatia passa.
- [ ] 4.3 Etapas no painel: a sequência numerada, o menu "Ações da etapa N" (mover e remover) e o prazo em lista ("Sem prazo", "24 h", "48 h", "72 h", "Personalizado…"). Comportamento esperado:
  - "Personalizado…" com 36 salva `prazoHoras` 36 e, ao reabrir, mostra "Personalizado (36 h)";
  - 721 mostra "O prazo vai de 1 a 720 horas." e desliga "Concluir";
  - a última etapa mostra "Fim do caminho" e não mostra o prazo;
  - cada etapa mostra o texto de quando é pulada.

  Prova: testes em `paginaDoFluxo.test.tsx` passam.
- [ ] 4.4 Salvar e publicar continuam como hoje: "Salvar rascunho", Ctrl/⌘+S, "Publicar", "Descartar rascunho" e "Sair sem salvar?". Prova: `barraDoEditor.test.tsx` e os testes de salvar e sair de `paginaDoFluxo.test.tsx` passam sem asserção enfraquecida.

## 5. Web: Testar

- [ ] 5.1 "Testar" abre um `dialog` com curso e semestre obrigatórios ("Escolha o curso e o semestre." se faltar) e turno e modalidade opcionais. A versão enviada segue a regra:
  - com alterações não salvas → `versao: "EDICAO"` com os caminhos da tela;
  - sem alterações e com rascunho → `RASCUNHO`;
  - sem rascunho → `VIGENTE`.

  O teste não muda o estado "Alterações não salvas". Prova: teste em `guidelinesSimulador.test.tsx` confere o corpo enviado nos três casos.
- [ ] 5.2 O resultado aparece na lista:
  - a linha que vale mostra "Este aluno entra aqui";
  - as linhas de cima mostram "Não combina: o curso é Enfermagem", "Não combina: a modalidade é Presencial" ou "Não combina: a matrícula não tem turno", conforme `falhou`;
  - a etapa pulada aparece riscada, com "Pulada: <motivo>";
  - a faixa "Testando: Enfermagem, 2º semestre, sem turno, presencial" tem "Alterar" e "Sair do teste".

  "Sair do teste" ou concluir uma edição limpa a faixa e os destaques. Um erro da API aparece no diálogo e não muda a lista. Prova: testes em `guidelinesSimulador.test.tsx` passam, um por cenário de "Rascunho, publicação e simulação".

## 6. Integração e conferência

- [ ] 6.1 Web inteiro:
  - `npm --prefix web exec tsc -- --noEmit` sai 0;
  - `npm --prefix web test` sai 0, com nenhum teste pulado;
  - `npm --prefix web run build` sai 0;
  - nenhum componente de `web/src/administracao/fluxos/` passa de 200 linhas (AD-086). Prova: `wc -l` na pasta.
- [ ] 6.2 E2E: `editor-fluxo.spec.ts` e `editor-fluxo-celular.spec.ts`, atualizados para linha, painel e Testar, passam contra :8080 (`docker compose up -d --build`, `npm --prefix web run e2e:preparar`, `npm --prefix web run e2e -- editor-fluxo`).
- [ ] 6.3 Conferência no navegador (MCP `playwright`) em 1440×900, 360×780 e 844×390:
  - sem rolagem horizontal;
  - "Concluir" visível no painel em tela inteira;
  - campo com foco visível com o teclado aberto;
  - alvos de toque com no mínimo 44×44 px.

  Prova: capturas anexadas a `verification.md`.
- [ ] 6.4 `openspec validate editor-de-fluxos-minimalista` sai 0.

## Workflow follow-up

- Verify por agente novo (`spec-reviewer`) sobre `b043ab1..HEAD`, com falha injetada à mão por área (domínio, API e web) e resultado em `verification.md`.
- Archive só depois de todos os PASS.
