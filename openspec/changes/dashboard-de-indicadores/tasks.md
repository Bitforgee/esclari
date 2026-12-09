# Tasks

Base: `39b9d70`. Cada tarefa fecha com a prova indicada: exit code 0 = PASS. Testes escritos a partir da tarefa e da spec, nunca lendo a implementação. Os e2e usam a API simulada; não rode `*-real.spec.ts` sem apontar a IA para o modelo falso.

Antes de tudo: `docker compose up -d postgres mailpit minio`. Para os e2e: `docker compose up -d --build` e `npm --prefix web run e2e:preparar`.

## 1. Preparação

- [x] 1.1 O AD-101 (ou o próximo número livre depois de `git pull`) está em `openspec/decisoes.md`, com a regra da tela de entrada, as quatro abas, os cartões, os campos novos da API e o que muda nos AD-037 e AD-060. Prova: `grep -c "dashboard-de-indicadores" openspec/decisoes.md` devolve 1 ou mais.
- [x] 1.2 `base.md`, nesta pasta, lista os testes e2e simulados que já falham na base, com o comando e a contagem. Entra a suíte inteira, porque a tela de entrada muda para todos os gestores. Prova: `cd web && npx playwright test $(ls e2e/*.spec.ts | grep -v -- -real)` rodado em `39b9d70`, com a saída final colada no arquivo.

## 2. API: detalhe

- [x] 2.1 `porIdade` conta só `ABERTO` e `EM_ATENDIMENTO`. Com idades de 47 h 59 min, 48 h, 95 h 59 min, 96 h, 191 h 59 min e 192 h, devolve `1, 2, 2, 1`. Com um só chamado de 7 dias e 20 h, `maisAntigoDias` é 7 e `de4a7Dias` é 1. `AGUARDANDO_ALUNO`, `RESOLVIDO` e `FECHADO` não contam, e o período não muda o resultado. Prova: testes novos em `CalculoDetalheTests`; `dotnet test Esclari.Api.Tests --no-build -v q --nologo --filter CalculoDetalheTests` sai 0.
- [x] 2.2 `porDiaEHora` usa o fuso da instituição: 2026-11-11T03:30Z em America/Cuiaba vira `diaDaSemana` 2 e `hora` 23. Um domingo vira 7. Chamado fora do período não entra. A lista sai em ordem de dia e hora, sem itens com zero, e é vazia sem chamados. Prova: testes novos em `CalculoDetalheTests`, mesmo comando da 2.1.
- [x] 2.3 A rota `GET /api/indicadores/detalhe` devolve os dois campos no formato do `design.md`. Com 2 chamados esperando no Financeiro e 1 na Triagem, `setorId` do Financeiro soma 2 em `porIdade`, e um atendente só da Triagem vê 1. Chamado `DUPLICADO` fica fora dos dois campos. Prova: testes novos em `IndicadoresDetalheTests`; `dotnet test Esclari.Api.Tests --no-build -v q --nologo --filter IndicadoresDetalheTests` sai 0, com os testes antigos sem alteração.
- [x] 2.4 Em `Retratos/sucessos.txt`, a linha de `/api/indicadores/detalhe` muda só pelos dois campos novos e a de `/api/indicadores` não muda. Prova: `dotnet test Esclari.Api.Tests --no-build -v q --nologo --filter "RetratoTests|McpFerramentasTests"` sai 0 e `git diff 39b9d70 -- Esclari.Api.Tests/Retratos/sucessos.txt` mostra só acréscimos de campo.

## 3. Tela de entrada

- [x] 3.1 `GET /api/auth/me`, `POST /api/auth/login` e a entrada com código de 2 etapas devolvem `soLideranca`: verdadeiro para quem tem `chamados.ver_todos` e `indicadores.ver`, não tem `conhecimento.gerenciar` e só está em setor de curso; falso para gestor, atendente de setor comum e aluno. Prova: testes de integração novos para as três rotas; `dotnet test Esclari.Api.Tests --no-build -v q --nologo --filter "LoginTests|LiderSemVazamentoTests|RetratoTests"` sai 0.
- [x] 3.2 `telaInicial` devolve:
  - as 11 funções do Gestor, com `fila.atender` → `indicadores`;
  - `chamados.ver_todos`, `indicadores.ver`, `usuarios.gerenciar` → `indicadores`;
  - as mesmas, com `soLideranca` verdadeiro → `chamados`;
  - `fila.atender`, `indicadores.ver`, `mcp.usar` → `fila`;
  - `assistente.usar`, `chamados.ver_todos`, `indicadores.ver` → `assistente`;
  - `chamados.ver_todos`, `usuarios.gerenciar` → `chamados`;
  - as 11 funções com troca de senha obrigatória → `trocar-senha`.

  Prova: `npm --prefix web test -- menuPorFuncao ux.test acesso` sai 0, com um caso de login por linha acima, e `ux.test.tsx` espera `indicadores` como tela inicial do `ADMINISTRADOR`.

## 4. Web: estrutura do painel

- [ ] 4.1 O gestor vê as quatro abas na ordem da spec, com "Visão geral" escolhida. O atendente vê só "Visão geral" e "Equipe". Trocar de aba muda `aba` na URL e não gera chamada a `/api/indicadores` nem `/detalhe`. `?aba=xyz`, e `?aba=conhecimento` para atendente, abrem "Visão geral". Prova: `abas.test.tsx` novo em `web/src/indicadores/`; `npm --prefix web test -- indicadores/abas` sai 0.
- [ ] 4.2 O campo "Setor" mostra "Todos os setores" e os setores de `/api/chamados/filtros`, com `escopo=todos` para quem vê todos e `escopo=fila` para atendente. Some com um setor só ou se a lista falha. Escolher não consulta; "Consultar" gera as quatro leituras com `setorId=2` e põe `setor=2` na URL, mantendo `aba`. `?setor=abc` é ignorado. Setor inexistente mostra "Setor inexistente.". Prova: `filtros.test.tsx` novo em `web/src/indicadores/`; `npm --prefix web test -- indicadores/filtros guidelinesUrl` sai 0.
- [ ] 4.3 Números-chave: os cinco cartões na ordem da spec, e só três sem dados de conversas. "Em atraso agora" com 3 mostra ícone, "O mais antigo está atrasado há 5 dias" e link para `/univag/chamados?atraso=true`, com `&setor=2` quando filtrado e para `fila` no caso do atendente. Com 0, mostra "Nenhum chamado em atraso", sem link. Prova: `npm --prefix web test -- indicadores/resumo indicadores/variacao indicadores/prazos` sai 0.
- [ ] 4.4 Estados: esqueletos enquanto carrega; com 500 só no detalhe, um único alerta e "Indicador principal" e "Categorias com mais chamados" visíveis; com `semDados`, a frase, "Chamados abertos agora", "Em atraso agora" e a fila por idade, sem "Autoatendimento" nem os demais gráficos. Prova: `npm --prefix web test -- indicadores/estados` sai 0.

## 5. Web: gráficos

- [ ] 5.1 `Quadro` mostra o valor com o mouse, com o toque e com as setas, e limpa a leitura quando o ponteiro sai. Em 02/11, com 2 abertos e 1 resolvido, lê "02/11: 2 abertos, 1 resolvido". "Ver como tabela" troca o gráfico pela tabela e o botão vira "Ver como gráfico". Prova: `npm --prefix web test -- indicadores/series indicadores/desfechos` sai 0.
- [ ] 5.2 Prazos: com meta 24, mediana 3,5, percentil 90 de 28,25 e 0,8234 no prazo, mostra "82,3 % dentro da meta", "mediana 3,5 h", "9 em 10 em até 28,25 h" e "meta 24 h". A escala vai até 31,075 h, com a mediana em 11,3%, a meta em 77,2% e a faixa em 90,9% da largura (±0,1). Percentual nulo mostra "—". Prova: `npm --prefix web test -- indicadores/prazos` sai 0.
- [ ] 5.3 Fila por idade: quatro colunas com os rótulos da spec, o valor escrito em cada uma, "O mais antigo espera há 9 dias" e a nota "Sem contar os que aguardam o aluno.". Tudo zero mostra "Nenhum chamado esperando a equipe.". Prova: `npm --prefix web test -- indicadores/idade` sai 0.
- [ ] 5.4 Mapa de calor: 7 linhas de segunda a domingo e 12 colunas. Horas 8 e 9 de segunda, com 7 e 5 chamados, somam 12 no bloco das 8h e geram "Pico: segunda, 8h às 10h (12 chamados)". Empate fica com o primeiro bloco da semana. Com máximo 12, os valores 0, 1, 3, 4, 9, 10 e 12 caem nos níveis 0, 1, 1, 2, 3, 4 e 4. As quatro setas andam pela grade e param na borda. A tabela lista só blocos com chamados. Lista vazia mostra "Nenhum chamado aberto no período.". Prova: `npm --prefix web test -- indicadores/mapaDeCalor` sai 0.
- [ ] 5.5 A Visão geral tem os seis títulos na ordem da spec, e cinco sem dados de conversas. "Categorias com mais chamados" usa `porChamados`. Cada gráfico tem `role="img"` e um nome que começa pela forma ("Gráfico de linhas.", "Barra empilhada", "Gráfico de barras com meta.", "Gráfico de colunas.", "Mapa de calor."), exceto o ranking, que é `table`. Prova: `npm --prefix web test -- indicadores/indicadores indicadores/ranking` sai 0.
- [ ] 5.6 Abas de detalhe, com os cartões e gráficos que a spec lista em cada uma:
  - Assistente com setor escolhido mostra só o aviso;
  - Equipe mostra "▲ 4,3 pts · melhor" para 0,8234 contra 0,78;
  - Conhecimento mostra a nota de que os filtros não valem e as duas barras.

  Cada medida da tela antiga aparece em alguma aba. Prova: `npm --prefix web test -- indicadores` sai 0, com um teste que percorre as quatro abas e confere a lista completa de medidas.
- [ ] 5.7 Séries, texto e marca da meta têm contraste contra `--card` e `--background` de pelo menos 3:1 (séries) e 4,5:1 (texto) nos temas Claro, Escuro e Preto. Os cinco níveis do mapa de calor têm luminosidade em ordem, com diferença mínima de 0,04 entre vizinhos. Nenhum arquivo de `web/src/indicadores` contém pizza, rosca ou medidor, e `web/package.json` não ganha dependência. Prova: `npm --prefix web test -- indicadores/contraste interface` sai 0 e `git diff --exit-code 39b9d70 -- web/package.json` sai 0.

## 6. Navegador

- [ ] 6.1 Com a API simulada e a barra lateral aberta:
  - em 1440×900, os cinco números-chave e os seis gráficos ficam inteiros na janela e a página não rola;
  - em 1280×800, os números-chave e a primeira fileira ficam inteiros;
  - sem dados de conversas, a grade não tem coluna vazia em nenhuma fileira.

  A simulação usa o pior caso do protótipo: cinco categorias, as duas linhas de prazo, chamados em atraso e desfechos com conversas sem desfecho. Se não couber, pare e pergunte; não afrouxe o critério.

  Prova: `web/e2e/dashboard.spec.ts` novo; `cd web && npx playwright test dashboard` sai 0.
- [ ] 6.2 Em 360×780 e 844×390, nas quatro abas: sem rolagem horizontal, sem texto cortado, gráficos de linhas e colunas com 160 px ou mais, e botões, links e listas com 44 px ou mais. Em 360×780, a lista "Seção" troca de aba. Prova: mesmo comando da 6.1.
- [ ] 6.3 Os e2e antigos de Indicadores passam a afirmar o comportamento novo, sem teste apagado sem substituto. Nenhum teste que passava em `base.md` falha. Prova: o comando da 1.2, com as falhas comparadas a `base.md`.
- [ ] 6.4 Conferência com o MCP `playwright` contra a API local, com dados fictícios: login de gestor abre Indicadores; as quatro abas em 1440×900 nos temas Claro, Escuro e Preto, e em 360×780 no Claro; filtro por setor; mouse sobre linhas e mapa de calor. Prova: capturas citadas em `verification.md`, sem erro no console.

## 7. Integração

- [ ] 7.1 Tudo junto: `dotnet build Esclari.slnx -v q -nologo`, `dotnet test Esclari.Api.Tests --no-build -v q --nologo`, `cd web && npx tsc --noEmit`, `npm --prefix web test` e `npm --prefix web run build` saem 0, sem teste pulado novo.

## Workflow follow-up

- Verificação independente (`spec-reviewer`) em `39b9d70..HEAD`, com ao menos uma falha injetada por área: regra de entrada, faixas de idade, fuso do mapa de calor, filtro por setor e escala do bullet.
- Arquivar só depois do PASS.
