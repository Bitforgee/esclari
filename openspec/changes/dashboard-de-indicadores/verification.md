# Verificação de `dashboard-de-indicadores`

Verificador: agente novo (sem o contexto de quem construiu). Base `39b9d70`. Intervalo `39b9d70..HEAD`.
Rodada 1: HEAD `85b1fb5` (o pedido citava `589e6bf`; o commit a mais só mexe em `web/e2e/simulada.ts` e acrescenta `e2e-final.md`).
Rodada 2 (reverificação, o que este arquivo mostra primeiro): HEAD `108c989` ("docs(openspec): record the final e2e round of the dashboard change"), logo depois de `f4ae30f`. `git diff 85b1fb5..HEAD --stat -- Esclari.Api Esclari.Api.Tests` sai vazio: nenhum C# mudou, então não rodei o `dotnet test` de novo.
Ambiente: Postgres, MinIO e Mailpit do compose; container em http://localhost:8080; Playwright com `--workers=1 --output=<pasta fora do repositório>` para não pisar em `web/test-results`.

## Veredito (rodada 2, HEAD `108c989`)

> **Atualização depois da rodada 2:** a 6.4 foi conferida pelo construtor com Claude in Chrome (AD-102), com a decisão do dono de usar o Chrome no lugar do MCP `playwright`. Resultado e capturas no fim deste arquivo, em "Tarefa 6.4". Esta conferência não é independente: se o dono quiser que o `spec-reviewer` a repita, as capturas e o roteiro estão lá.

**Aprovado nas 23 tarefas verificáveis aqui; a 6.4 continua pendente.** A 5.1, que era FAIL na rodada 1, passou: o defeito D1 está corrigido e a prova agora tem a geometria real. Por regra do projeto, só se arquiva com todas as tarefas em PASS; a 6.4 exige o MCP `playwright`, que não existe nesta sessão. Quem tiver o MCP roda a conferência da 6.4; sem isso, só um AD de risco aceito do dono permite arquivar.

| Pendência | Bloqueia? |
|---|---|
| **6.4 não verificável aqui.** Na rodada 2 repeti no navegador real, com `IndicadoresDePiorCaso`, a parte "mouse sobre linhas e mapa de calor" (ver 6.4). Faltam: login de gestor real, temas Claro/Escuro/Preto, 360×780 no Claro, filtro por setor, console sem erro, capturas. | **Sim**, para arquivar. |
| D3, parte "gestor com senha temporária → Indicadores depois da troca": segue sem teste que falhe se o destino estiver errado (conferi trocando `telaInicial(atualizado)` por `/assistente` em `Acesso.tsx:402`: os 220 testes de `acesso` passam). | Não. Lacuna de prova. |
| D5 e D6 (proposta e design não editados): lacunas de documentação. | Não. |
| `identidade.spec.ts:741` mais frouxo (D7). | Não: aceitável, ver D7. |

Resumo da rodada 1 (HEAD `85b1fb5`): 22 PASS, 1 FAIL (5.1, por D1) e 1 não verificável (6.4); D2 a D7 abertos. O texto da rodada 1 segue abaixo, com a "Situação na rodada 2" em cada achado.

## Tarefas

| # | Resultado | Prova rodada e saída |
|---|---|---|
| 1.1 | PASS | `grep -c "dashboard-de-indicadores" openspec/decisoes.md` → `1`, exit 0. O AD-101 traz a regra de entrada, as quatro abas, os cartões, os campos novos da API e o que muda nos AD-037 e AD-060. |
| 1.2 | PASS (documental) | `base.md` traz o comando, `14 failed / 355 passed` (1ª rodada, suíte inteira) e `13 failed / 1 passed` (2ª rodada, só os que falharam), com a lista dos 13 estáveis e 1 instável. Não rodei de novo na base. |
| 2.1 | PASS | `dotnet test Esclari.Api.Tests --no-build -v q --nologo --filter CalculoDetalheTests` → `Aprovado! Com falha: 0, Aprovado: 23, Total: 23`, exit 0. |
| 2.2 | PASS | Mesmo comando da 2.1. |
| 2.3 | PASS (com ressalva) | `--filter IndicadoresDetalheTests` → `Aprovado: 13, Total: 13`, exit 0. Ressalva: o teste antigo `IndicadoresDetalheTests.cs:152` (lista as chaves do JSON) foi editado e ganhou `porIdade` e `porDiaEHora` no fim. Quebra a letra de "testes antigos sem alteração", sem enfraquecer nada (ver "Desvios conhecidos"). |
| 2.4 | PASS | `--filter "RetratoTests\|McpFerramentasTests"` → `Aprovado: 22, Total: 22`, exit 0. `git diff 39b9d70 -- Esclari.Api.Tests/Retratos/sucessos.txt`: 3 linhas mudam, todas só com acréscimo de campo (`soLideranca` em login e `me`; `porIdade` e `porDiaEHora` no detalhe). A linha de `/api/indicadores` não muda. |
| 3.1 | PASS | `--filter "LoginTests\|LiderSemVazamentoTests\|RetratoTests"` → `Aprovado: 22, Total: 22`, exit 0. Os dois testes novos de `LoginTests` cobrem login, `me` e a entrada com código de 2 etapas (a falha a2 os deixou vermelhos). |
| 3.2 | PASS | `npm --prefix web test -- menuPorFuncao ux.test acesso` → `Test Files 20 passed (20), Tests 281 passed (281)`, exit 0. Há um caso de login por linha da tarefa (`menuPorFuncao.test.tsx:76-92`) e `ux.test.tsx:83` espera `indicadores` para `ADMINISTRADOR`. |
| 4.1 | PASS | `npm --prefix web test -- indicadores/abas` → `2 files, 14 tests passed`, exit 0. |
| 4.2 | PASS | `npm --prefix web test -- indicadores/filtros guidelinesUrl` → `2 files, 44 tests passed`, exit 0. |
| 4.3 | PASS | `npm --prefix web test -- indicadores/resumo indicadores/variacao indicadores/prazos` → `3 files, 29 tests passed`, exit 0 (rodada 2; eram 28, entrou o teste de nota de reserva do D4). |
| 4.4 | PASS | `npm --prefix web test -- indicadores/estados` → `1 file, 8 tests passed`, exit 0. |
| 5.1 | PASS (rodada 2; FAIL na rodada 1) | `npm --prefix web test -- indicadores/series` → `1 file, 20 tests passed`, exit 0. No navegador real (1440×900, `IndicadoresDePiorCaso`, container no HEAD): mouse no centro de cada um dos 15 pontos, nas duas séries ("Chamados abertos e resolvidos por dia" e "Conversas por dia"): `0:ok ... 14:ok`, 0 erros em cada. Toque (`page.touchscreen.tap`, `hasTouch`) no gráfico de linhas: `0:ok ... 14:ok`. Falha reinjetada (caixa do grupo no lugar de `[data-area]`): `series.test.tsx` e o novo e2e ficam vermelhos (ver "Falhas injetadas, rodada 2"). |
| 5.2 | PASS | `npm --prefix web test -- indicadores/prazos` → `7 passed`, exit 0. |
| 5.3 | PASS | `npm --prefix web test -- indicadores/idade` → `5 passed`, exit 0. |
| 5.4 | PASS | `npm --prefix web test -- indicadores/mapaDeCalor` → `10 passed`, exit 0. |
| 5.5 | PASS | `npm --prefix web test -- indicadores/indicadores indicadores/ranking` → `2 files, 20 passed`, exit 0. |
| 5.6 | PASS | `npm --prefix web test -- indicadores` → rodada 1: `23 files, 166 tests`; rodada 2: suíte web inteira `161 files, 1545 tests` (ver 7.1). O caso de borda D2 agora está coberto por `estados.test.tsx`. |
| 5.7 | PASS | `npm --prefix web test -- indicadores/contraste interface` → `2 files, 36 passed`, exit 0. `git diff --exit-code 39b9d70 -- web/package.json` → exit 0. Nenhum arquivo de `indicadores/` casa pizza, rosca ou medidor (teste `contraste.test.ts`). |
| 6.1 | PASS | `cd web && npx playwright test dashboard --workers=1 --reporter=line --output=<rascunho>` → `16 passed (7.2s)`, exit 0 (rodada 2; eram 15, entrou "o mouse no centro de cada ponto das duas séries lê o próprio dia"). A simulação (`IndicadoresDePiorCaso`, `simulada.ts:172`) tem 5 categorias, mediana e p90 não nulos nas duas linhas de prazo, `emAtrasoAgora: 3` e `semDesfecho: 78`: é o pior caso que a tarefa exige. Também passam os testes de 1440×900, 1280×800 e "sem coluna vazia" (1440, 1280, 1100). |
| 6.2 | PASS | Mesmo comando: os 9 testes de celular (4 abas × 360×780 e 844×390, mais o da lista "Seção") estão entre os 16 que passaram. |
| 6.3 | PASS (por `e2e-final.md` mais amostra) | **Origem da evidência:** `e2e-final.md`, escrito por quem construiu a mudança, rodada final no commit `f4ae30f` com 4 workers (a base usou 1): `381 passed`, `6 failed`. Não rodei a suíte inteira, como combinado. Conferi o texto contra `base.md`: as 6 são `anexos:64`, `anexos:128`, `identidade:965`, `ux:975`, `ux:1067` e `ux:1202`; abri cada linha e os títulos batem com as estáveis da base ("aluno novo envia um PDF anexo...", "aluno anexa foto...", "Planilha mostra as 7 colunas numa linha", "diálogos de formulário em tela inteira abaixo de 768", "Baixar modelo baixa o CSV...", "no máximo 4 tamanhos de texto por tela"). Nenhum teste que passava na base falha. Amostra minha: `plataforma` → `17 passed`; `arranjo`, `prazos`, `validade` e `celular` filtrados por Indicadores/prazos/painel/Conhecimento → `40 passed`; `guidelines` C72 em Indicadores → `2 passed`; `identidade` "Indicador principal em serifa" → `1 passed`. Sem `.skip`, `.only`, `.fixme` nem `Skip =` acrescentados em `85b1fb5..HEAD`. |
| 6.4 | NÃO VERIFICÁVEL AQUI | Exige o MCP `playwright`, que não existe nesta sessão. Conferência parcial com Playwright de teste (scripts no rascunho da sessão, fora do repositório), 1440×900, `IndicadoresDePiorCaso`: mouse sobre as 84 células do mapa de calor lê a própria célula ("segunda, 8h às 10h: N chamados" etc.) em todas, 0 erros, e a leitura fica vazia depois que o mouse sai; mouse e toque nas duas séries, ver 5.1. Faltam os itens da tarefa: login de gestor real, temas Claro/Escuro/Preto, 360×780 no Claro, filtro por setor, console sem erro, capturas. |
| 7.1 | PASS | Rodada 1 (HEAD `85b1fb5`): `dotnet build` → `0 Aviso(s), 0 Erro(s)`; `dotnet test Esclari.Api.Tests --no-build -v q --nologo` → `Aprovado: 1756, Com falha: 0, Ignorado: 0`, exit 0 (4 m 32 s). Rodada 2 (HEAD `108c989`), parte web: `cd web && npx tsc --noEmit` → exit 0; `npm --prefix web test` → `Test Files 161 passed (161), Tests 1545 passed (1545)`, exit 0 (1540 + 5 testes novos); `npm --prefix web run build` → `built`, `precache 25 entries`, exit 0 (grava só em `Esclari.Api/wwwroot`, ignorado: `.gitignore:5`); `dotnet build Esclari.slnx -v q -nologo` → `0 Erro(s)`, exit 0. Nenhum C# mudou desde `85b1fb5` (`git diff 85b1fb5..HEAD --stat -- Esclari.Api Esclari.Api.Tests` vazio), então os 1756 valem. `git diff --exit-code 39b9d70 -- web/package.json` → exit 0. Nenhum teste pulado novo. |

## Falhas injetadas (uma por vez, revertidas na hora)

Depois de cada falha em C#, voltei o arquivo com `git checkout --`, rodei `dotnet build` de novo e repeti o filtro até ficar verde, para a DLL em `bin/` não ficar com o mutante.

| Área | Arquivo:linha | O que mudei | Teste que ficou vermelho | Reversão |
|---|---|---|---|---|
| (a) entrada, web | `web/src/sessao.ts:26` | tirei `&& !u.soLideranca` | `menuPorFuncao.test.tsx` › "entrada de as mesmas, só liderança" (1 falha em 35) | `git checkout`; linha 26 voltou |
| (a) entrada, API | `Esclari.Api/Acesso/Login.cs:31` | `await db.SoLideranca(u)` → `false` | `LoginTests.So_lideranca_no_login_e_no_me_segue_as_funcoes_e_os_setores` e `So_lideranca_tambem_vem_na_entrada_com_codigo_de_2_etapas` (2 em 22) | `git checkout`, rebuild, 22/22 verde |
| (b) faixas | `Esclari.Api/Indicadores/DistribuicaoDosChamados.cs:13` | `d <= 1` → `d <= 2` | `CalculoDetalheTests.Por_idade_separa_as_faixas_em_dias_completos` (1 em 36) | `git checkout`, rebuild, 36/36 verde |
| (b) estados | `DistribuicaoDosChamados.cs:12` | incluí `AguardandoAluno` | `CalculoDetalheTests.Por_idade_conta_so_aberto_e_em_atendimento` e `IndicadoresDetalheTests.Por_idade_ignora_o_periodo_e_quem_nao_espera_a_equipe` (2 em 36) | `git checkout`, rebuild, 36/36 verde |
| (c) fuso | `DistribuicaoDosChamados.cs:17` | `TimeZoneInfo.ConvertTimeFromUtc(c.CriadoEm, fuso)` → `c.CriadoEm` | 6 em 36: `Por_dia_e_hora_usa_o_fuso_da_instituicao`, `..._conta_domingo_como_7`, `..._deixa_de_fora_quem_abriu_fora_do_periodo`, `..._sai_em_ordem_de_dia_e_hora_sem_zeros`, `IndicadoresDetalheTests.Por_dia_e_hora_usa_o_fuso_e_so_traz_horas_com_chamados` e `Duplicado_fica_fora_de_por_idade_e_por_dia_e_hora` | `git checkout`, rebuild, 49/49 verde (Calculo, Detalhe, Login, Retrato). Uma 1ª tentativa de sed gerou código que não compilava; os testes rodaram na DLL antiga e passaram, e descartei essa rodada. |
| (d) filtro por setor | `web/src/indicadores/Indicadores.tsx:99` | tirei `&setorId=${c.setor}` de `consultaDe` | `filtros.test.tsx`: 3 em 8 (as quatro leituras com `setorId`, setor da URL, setor inexistente) | `git checkout`; linha 99 voltou |
| (e) escala do bullet | `web/src/indicadores/Prazos.tsx:13` | `* 1.1` → `* 1.2` | `prazos.test.tsx`: 2 em 7 (mediana 10,32 em vez de 11,3; marca da meta 83,3 em vez de 90,9) | `git checkout`; linha 13 voltou |
| extra: níveis do mapa | `web/src/indicadores/MapaDeCalor.tsx:12` | `Math.ceil` → `Math.round` | `mapaDeCalor.test.tsx` › "os valores 0, 1, 3, 4, 9, 10 e 12 caem nos níveis…" (1 em 10) | `git checkout` |
| extra: abas por função | `web/src/indicadores/Indicadores.tsx:81` | tirei `conhecimento` de `FuncaoDaAba` | `abas.test.tsx`: "o atendente vê só Visão geral e Equipe" e "?aba=conhecimento para ATENDENTE" (2 em 14) | `git checkout` |

Depois das nove: `git diff --stat -- Esclari.Api Esclari.Api.Tests web` vazio; `git status --short` só mostra `tasks.md` (marcas `[x]` da 6.1 a 6.3 feitas por quem me chamou, sem commit) e 16 PNG de `openspec/changes/archive/2026-11-17-interface-marca-esclari/capturas/` (ver "Observações do ambiente"). Nenhuma falha injetada ficou no disco.

### Falhas injetadas, rodada 2 (HEAD `108c989`)

| Área | Arquivo:linha | O que mudei | Teste que ficou vermelho | Reversão |
|---|---|---|---|---|
| D1, leitura do mouse | `web/src/indicadores/Figura.tsx:37` | voltei a caixa do grupo no lugar de `querySelector('[data-area]')` | `series.test.tsx` › "o mouse no centro de cada ponto lê o próprio ponto, mesmo com a coluna do eixo dentro do grupo" (1 em 20) e, contra o Vite em `:5173` com a falha no disco, `dashboard.spec.ts:98` › "o mouse no centro de cada ponto das duas séries lê o próprio dia" (esperava `/^01\/11:/`, recebeu `"02/11: 9 abertos, 10 resolvidos"`) | `git checkout`; `grep` confirma `data-area` de volta |
| D2, aviso de setor | `web/src/indicadores/Indicadores.tsx:137` | apaguei `if (aba === 'assistente' && c.setor !== null) return <AbaAssistente c={c} />` | `estados.test.tsx` › "na aba Assistente, com setor escolhido e sem atendimentos, vale o aviso do setor" (1 em 23) | `git checkout` |
| D3, entrada do gestor | `web/src/sessao.ts:26` | tirei `&& !u.soLideranca` | `doisFatores.test.tsx` › "depois do código, o gestor que só lidera setores abre true" (1 em 13) | `git checkout` |
| D3, entrada do gestor | `web/src/sessao.ts:27` | `if (false && ehGestor)` | `doisFatores.test.tsx` › "depois do código, o gestor abre false" (1 em 13) | `git checkout` |
| D3, depois da troca de senha | `web/src/acesso/Acesso.tsx:402` | destino fixo `/assistente` | **nenhum** (220 testes de `acesso` passam): lacuna de prova, ver D3 | `git checkout` |
| D4, nota de reserva | `web/src/indicadores/NumerosChave.tsx:47` | tirei `?? 'Conversas com o assistente no período.'` | `resumo.test.tsx` › "conversas e chamados resolvidos têm nota mesmo quando o período anterior não tem dados" e `textos.test.tsx` › "textos Indicadores" (2) | `git checkout` |

Depois das seis, `git diff --stat -- Esclari.Api Esclari.Api.Tests web` está vazio e `git status --short -- web` não mostra nada. Nenhuma falha ficou no disco. Os nomes dos casos de `doisFatores.test.tsx` saem "abre false" e "abre true" (o `%s` pega o booleano, e não a tela): é só o título, mas engana quem lê a falha.

## Divergências entre spec e código

### D1 (bloqueia a 5.1): o mouse lê o ponto errado nos primeiros pontos dos gráficos com eixo

**Situação na rodada 2: CORRIGIDO.** `Figura.tsx:37` agora lê `[data-area]` (o svg do gráfico, `Series.tsx:44` e `:81`), com a caixa do grupo como reserva para os gráficos sem eixo (fila por idade). Medição repetida no navegador real: pontos 0 a 14 `ok` nas duas séries, no mouse e no toque. A prova nova existe nos dois níveis (vitest com `[data-area]` simulado em `series.test.tsx:30-35` e e2e com a geometria real) e fica vermelha sem a correção.


- **Requisito:** "Leitura de cada valor", cenário "Mouse no gráfico de linhas" (o ponteiro sobre o dia 02/11 mostra "02/11: 2 abertos, 1 resolvido"); tarefa 5.1.
- **Código:** `web/src/indicadores/Figura.tsx:36-39` (`lerPonteiro` divide `clientX - caixa.left` pela largura da caixa do grupo) e `web/src/indicadores/Series.tsx:13-24` (`Eixo` põe uma coluna `auto` de rótulos do eixo Y dentro desse mesmo grupo). A caixa do grupo é maior que a área de desenho.
- **Evidência (navegador real, 1440×900, pior caso, `Chamados abertos e resolvidos por dia`, 15 pontos):** grupo `x=293, largura=401,7`; svg `x=317,8, largura=376,9`. Movi o mouse para o centro de cada ponto: os pontos 0 a 6 leem o dia seguinte (`01/11` lê `02/11`, até `07/11` lê `08/11`); os pontos 7 a 14 leem certo. O script ficou fora do repositório.
- **Por que os testes não pegam:** `series.test.tsx:30-32,165-176` chama `caixa(grupo)` e fixa `left: 100, width: 300` na própria caixa do grupo, sem a coluna de rótulos. O mesmo `Eixo` serve a `ConversasPorPeriodo` (`Series.tsx:30-52`, `<Eixo>` na linha 43; o das linhas na 80), então a coluna do Assistente tem o mesmo desvio. O mapa de calor (um manipulador por célula) e a fila por idade (4 colunas sem eixo) não são afetados.
- **Como repetir:** Playwright com `serviceWorkers: 'block'`, `localStorage['esclari-barra']='aberta'`, janela 1440×900, `simularApi(page, ['ADMINISTRADOR'])` e `simularIndicadores(page, IndicadoresDePiorCaso)` (de `web/e2e/simulada.ts`), abrir `/univag/indicadores?aba=visao-geral`, esperar `[data-esqueleto]` sumir. Para `i` de 0 a 14: `page.mouse.move(svg.x + ((i + 0.5) / 15) * svg.width, svg.y + svg.height / 2)` e ler `p[aria-live=polite]` do cartão. Saída observada: `0:ERRADO(02/11) 1:ERRADO(03/11) 2:ERRADO(04/11) 3:ERRADO(05/11) 4:ERRADO(06/11) 5:ERRADO(07/11) 6:ERRADO(08/11) 7:ok 8:ok 9:ok 10:ok 11:ok 12:ok 13:ok 14:ok`.
- **O toque tem o mesmo desvio:** `onPointerDown` usa o mesmo `lerPonteiro` sobre a mesma caixa; a spec exige leitura "ao tocar", e os testes de toque de `series.test.tsx` (linhas 195-210) têm o mesmo ponto cego. A correção precisa cobrir mouse e toque.
- **Observação:** o mapeamento por posição já existia no toque (`Figura.tsx` em `39b9d70`, linhas 50-53); o pedido de leitura "ao passar o mouse" torna o erro visível a todo momento.

### D2: aba Assistente com setor escolhido e sem atendimentos mostra a frase errada

**Situação na rodada 2: CORRIGIDO, e a leitura é a correta.** `Indicadores.tsx:137` trata a aba Assistente com setor antes de "Sem atendimentos". "Período sem atendimentos" diz que não há conversas nem chamados; com setor a API nem mede conversas, então a frase seria uma afirmação falsa, e o cenário "Com filtro de setor" é o mais específico e o que orienta o usuário ("Escolha Todos os setores"). Não vejo razão para resolver ao contrário. Na aba Equipe com setor e sem atendimentos, a frase continua valendo, com razão: chamados são medidos por setor.


- **Requisito:** "Aba Assistente", cenário "Com filtro de setor" (mostra o aviso "As conversas com o assistente não têm setor…" e nenhum cartão); tarefa 5.6.
- **Código:** `web/src/indicadores/Indicadores.tsx:137` (`if (c.dados.semDados) return <SemAtendimentos />`) roda antes da checagem de setor em `Paineis.tsx:82`. Com setor, a API devolve `semDados: true` sempre que o setor não tem chamado no período (conversas ficam nulas).
- **Evidência:** teste temporário (apagado) com `?aba=assistente&setor=2` e `semDados: true`: o painel mostra "Sem atendimentos neste período." e não o aviso. O mesmo vale para a aba Equipe com setor, mas lá a frase é aceitável.
- **Cobertura:** `abasDeDetalhe.test.tsx` só testa o aviso com `semDados: false`.
- **Bloqueia?** Não sozinho. É um conflito entre dois requisitos: "Período sem atendimentos" (frase quando não há conversas nem chamados) e "Aba Assistente / Com filtro de setor" (aviso). Leio o segundo como o mais específico, porque com setor a API nem sabe se houve conversas; mas a decisão é do dono.

### D3: dois cenários de `tela-de-entrada` sem teste na web

**Situação na rodada 2: PARCIAL, não bloqueia.** Cobertos agora: gestor com 2 etapas abre Indicadores e só liderança abre Chamados (`doisFatores.test.tsx:47-61`; as duas falhas em `sessao.ts` os deixam vermelhos). Segue sem teste: "Gestor com senha temporária... depois da troca, Indicadores" (`Acesso.tsx:402`); a tarefa 3.2 só pede o primeiro passo.


- "Gestor com verificação em 2 etapas": `Acesso.tsx:252` manda a resposta de `/api/auth/codigo` para `telaInicial`. `doisFatores.test.tsx:36,48` só simula aluno (`assistente.usar`). A API tem teste de `soLideranca` na entrada com código (`LoginTests`), mas nada confere que o gestor cai em Indicadores.
- "Gestor com senha temporária... depois da troca, Indicadores": `Acesso.tsx:402`. `acesso.test.tsx:365-380` usa o usuário padrão (aluno) e termina em Assistente. A tarefa 3.2 só pede o primeiro passo (`trocar-senha`), e esse está coberto.
- Sem defeito de código encontrado, porque a função usada é a mesma `telaInicial`. É lacuna de prova. **Não bloqueia.**

### D4: "cada um com um número e uma nota curta"

**Situação na rodada 2: CORRIGIDO.** `NumerosChave.tsx:47,52` dá a nota "Conversas com o assistente no período." e "Chamados resolvidos no período." quando falta o período anterior; `resumo.test.tsx` e `textos.test.tsx` cobrem.


`NumerosChave.tsx:13,47,52`: "Conversas" e "Chamados resolvidos" só ganham nota quando há período anterior com dados (`diferenca()` devolve `undefined` senão). Fica sem nota, por exemplo, no primeiro mês de uso. A spec diz "uma nota curta" para cada cartão. Sem teste. Impacto baixo. **Não bloqueia.**

### D5: rastreabilidade das Dimensões

**Situação na rodada 2:** proposta não editada, por ser artefato aprovado. Não bloqueia: a exclusão de `DUPLICADO` tem teste (`IndicadoresDetalheTests.Duplicado_fica_fora_de_por_idade_e_por_dia_e_hora`) e está na tarefa 2.3.


`proposal.md`, linha "Duplicatas", não aponta requisito nem cenário em `specs/` (a exclusão de `DUPLICADO` só está na tarefa 2.3 e em `IndicadoresDetalheTests.Duplicado_fica_fora_de_por_idade_e_por_dia_e_hora`). Falta um cenário no delta de spec ou um "n/a" com motivo. **Não bloqueia.**

### D6: "as 11 funções do Gestor"

**Situação na rodada 2:** nada editado. Não bloqueia: `telaInicial` só olha `chamados.ver_todos`, `indicadores.ver` e `assistente.usar`, e o lado da API usa o tipo real.


O Gestor real tem 12 funções: `Funcoes.Todas` (13, `Funcoes.cs:19-24`) menos `assistente.usar`; a lista de 11 omite `chamados.intervir`. `menuPorFuncao.test.tsx:76` usa as 11. Não muda o resultado de `telaInicial`. O lado da API usa o tipo real (`Papeis.Administrador`) e cobre `soLideranca: false`. **Não bloqueia.**

### D7: dois limites de e2e ficaram mais frouxos (pedem aceite do dono)

**Situação na rodada 2:** C72 voltou a 16 px (`Variacao.tsx:45`, `gap-x-4`; `guidelines.spec.ts:176-189` com `16 - 0.5` e `toBe(16)`); a 360×780 e 390×844 passa (`2 passed`) e o `dashboard` continua em `16 passed`, ou seja, o ajuste não derrubou o encaixe de 1440×900. Resta `identidade.spec.ts:741` ("ao lado ou abaixo" também a 1440 px), que **aceito**: nem a spec (o cartão "mostra 71,2 % e ▲ 4,2 pts · melhor", sem posição) nem a tarefa 4.3 ("os cinco cartões na ordem da spec") exigem a variação ao lado do número; o AD-034 só fixa a serifa de 40 px do número, e `grep` por "ao lado" não acha essa exigência em nenhum artefato da change (só no título do teste antigo). Medido no navegador real, a variação fica **abaixo** do número a 1440, 1280 e 390 px (o primeiro cartão tem `1.5fr` de 5 colunas e o número ocupa 125 px). O teste ainda impede sobreposição, e o `identidade.spec.ts` novo exige a variação dentro do cartão. Sugestão (não exigida): trocar o título "com a variação ao lado" por "com a variação ao lado ou abaixo", porque hoje o título afirma o que o código não faz.


AGENTS.md: "Nunca enfraqueça uma asserção". As duas mudanças seguem o layout novo, mas o `design.md` ("Densidade medida") não as lista.

- `web/e2e/identidade.spec.ts:741`: a 1440 px a variação do indicador principal tinha de ficar ao lado do número; agora vale "ao lado ou abaixo" em qualquer largura (o primeiro cartão ficou estreito: `1.5fr` de 5 colunas).
- `web/e2e/guidelines.spec.ts:176-190` (C72): a distância mínima entre valor e variação caiu de 16 para 12 px, e o `column-gap` esperado, de 16 para 12.

## Desvios já conhecidos: aceitáveis?

| Desvio | Aceitável? | Motivo |
|---|---|---|
| Mapa de calor em 45/65/85/100% | Sim | A spec só pede "cor mais forte = mais chamados" e legenda; a tarefa 5.7 exige 0,04 de luminosidade entre vizinhos, e 25/50/75/100 reprovava no Escuro e no Preto (0,020 e 0,013, segundo o design). `contraste.test.ts` mede a regra de verdade e passa. |
| Gráficos de 96 px acima de 896 px de conteúdo | Sim, com um risco | O mínimo de 160 px vale para o celular (spec "Grade que se adapta", proposta "Celular"); a 6.2 confirma 160 px em 360×780 e 844×390. Risco: nenhum piso de altura em tablet deitado com 896 px ou mais de conteúdo. |
| 1ª coluna 1,25 vez mais larga | Sim | A spec diz "3 colunas", sem exigir largura igual. |
| Nota do "Indicador principal" em uma frase | Sim | A spec pede "nota curta". |
| Tarefa 2.3: teste das chaves do JSON recebeu `porIdade` e `porDiaEHora` | Sim | A asserção antiga lista todas as chaves e não pode passar com campos novos. A edição só acrescenta os dois nomes no fim, sem afrouxar. Convém o dono registrar a exceção em `tasks.md`. |

## Cobertura por requisito (resumo)

Cobertos por teste que falharia se a regra estivesse errada: abas (incluindo permissão e URL), números-chave, seis gráficos, formas e nomes acessíveis, prazo com escala e marca, fila por idade (API e web), mapa de calor (fuso, pico, níveis, setas, tabela), abas Assistente/Equipe/Conhecimento, filtro por setor, URL (`aba`, `setor`, `de`, `ate` em `guidelinesUrl.test.tsx:86-87`), ver como tabela, contraste, grade 1440/1280/celular, carregamento e falha, período sem atendimentos, detalhe da API, entrada por função, `soLideranca` na API.
Na rodada 2, D1 e D2 passaram a ter teste que falha sem a correção. Ainda sem teste: o destino depois da troca de senha de um gestor (D3, parte final).

## Observações do ambiente

- `tasks.md` tem `[x]` não commitado em 6.1, 6.2 e 6.3 (feito por quem me chamou). Concordo com as três pelos resultados acima; a 5.1 já estava `[x]` e agora a marca é verdadeira. 6.4 e 7.1 estão desmarcadas; 7.1 passa nas duas rodadas.
- 18 PNG de `openspec/changes/archive/2026-11-17-interface-marca-esclari/capturas/` aparecem como modificados na rodada 2 (eram 16 na rodada 1; a rodada completa do e2e gravou mais dois). Quem as grava é `web/e2e/interface-marca.spec.ts`, na rodada completa do e2e. Não devem ir para commit: `git checkout -- openspec/changes/archive/2026-11-17-interface-marca-esclari/capturas`.
- **Incidente:** um filtro meu (`npx playwright test identidade arranjo -g ...`) também casou `identidade-real.spec.ts`. O `beforeAll` dele rodou e falhou logo no primeiro acesso do admin (`definir-senha`, linha 53), antes de criar curso, aluno ou chamado e antes de qualquer chamada de IA (o teste só abre Indicadores). Efeito esperado: no máximo um e-mail de primeiro acesso no Mailpit local e uma tentativa de login. Esse 1 falha em 7 do spot-check não conta para a 6.3.
- Arquivos temporários que criei e removi: `web/src/indicadores/zzTmpVerificacao.test.tsx` (apagado; `git status` confirma). O script de mouse e a configuração do Playwright ficaram na pasta de rascunho da sessão, fora do repositório.
- Rodada 2: nenhum arquivo meu novo no repositório além deste. Os scripts de Playwright (mouse, toque, mapa de calor, variação) e a configuração ficaram na pasta de rascunho da sessão; o Playwright rodou com `--output` fora de `web/test-results`. `git status --short` no fim: `tasks.md` M (de quem me chamou), este arquivo `??` e os PNG do arquivo morto.

## Complemento do construtor depois da rodada 2

Commit `f4d627a` (só testes, escrito depois do HEAD `108c989` verificado): cobre o gestor com senha temporária que, depois da troca, abre Indicadores (`acesso.test.tsx`) e corrige os títulos dos casos de `doisFatores.test.tsx`. O teste não distingue a falha `/assistente` fixo do verificador, porque o gestor não tem `assistente.usar` e a guarda de rota o devolve à tela de entrada: o resultado visível é o mesmo.

Prova da 7.1 no HEAD `f4d627a`, rodada pelo construtor:
- `dotnet build Esclari.slnx -v q -nologo` → `0 Aviso(s), 0 Erro(s)`, exit 0
- `dotnet test Esclari.Api.Tests --no-build -v q --nologo` → `Aprovado: 1756, Com falha: 0, Ignorado: 0`, exit 0
- `cd web && npx tsc --noEmit` → exit 0
- `npm --prefix web test` → `161 files, 1546 tests passed`, exit 0
- `npm --prefix web run build` → exit 0

## Tarefa 6.4 (conferência com o Chrome, feita pelo construtor, AD-102)

**Resultado: PASS.** Container local reconstruído no HEAD `f4ae30f` (`http://localhost:8080`), instituição `e2e`, gestor de teste de fixture (CPF fictício do `preparar-e2e.mjs`), dados do próprio compose (23 conversas, 35 chamados abertos, dezenas de setores de execuções anteriores do e2e). Chrome real, mouse real (CDP), tema trocado pelo botão "Tema" da barra lateral. O Chrome não deixa fixar a janela, então o app foi aberto dentro de um `iframe` de mesma origem com 1440×900 e 360×780 (as consultas de mídia e de contêiner respondem ao tamanho do quadro, e o `innerWidth` do quadro confirmou os dois).

| Item da tarefa | Resultado | Evidência |
|---|---|---|
| Login de gestor abre Indicadores | PASS | Entrar com o CPF e a senha do gestor de teste cai em `/e2e/indicadores` (cabeçalho "Indicadores"). |
| Quatro abas em 1440×900, Claro | PASS | `capturas/claro-1440-{visao-geral,assistente,equipe,conhecimento}.jpg`. Medido no DOM em cada aba: sem rolagem horizontal, `scrollHeight - clientHeight = 0`, nenhum container rolante, nenhum texto cortado; Visão geral com 11 cartões (5 números-chave e 6 gráficos). |
| Quatro abas em 1440×900, Escuro | PASS | `capturas/escuro-1440-*.jpg`, mesmas medidas. |
| Quatro abas em 1440×900, Preto | PASS | `capturas/preto-1440-*.jpg`, mesmas medidas (classe `dark black`). |
| 360×780 no Claro | PASS | `capturas/claro-360-*.jpg`. Sem rolagem horizontal nas quatro abas; a lista "Seção" no lugar das abas; os gráficos de linhas e de colunas medem 200 e 196 px (≥ 160); nenhum botão, link ou campo de `main` com menos de 44 px de altura. |
| Filtro por setor | PASS | `capturas/setor-visao-geral-1440.jpg`: escolhido o setor "Coordenação 1796527498409", Consultar com o mouse. A URL ganha `setor=56`; as 4 requisições (resumo, detalhe e os dois do período anterior) levam `setorId=56` e nenhuma sai sem; a Visão geral passa a 3 números-chave (sem Conversas nem Indicador principal) e 5 gráficos (sem Desfechos), sem coluna vazia; mostra 1 chamado aberto, 1 em atraso há 2 dias e a coluna "2 a 3 dias" = 1. `capturas/setor-assistente-aviso-1440.jpg`: clicando na aba Assistente com o setor ativo, aparece "As conversas com o assistente não têm setor. Escolha "Todos os setores" para ver esta seção." e a URL mantém o setor. |
| Mouse sobre as linhas | PASS | `capturas/mouse-linhas-07-12.jpg`. Para cada um dos 9 pontos de "Chamados abertos e resolvidos por dia", o mouse no centro do ponto lê o próprio dia, de `01/12` a `09/12` (ex.: `07/12: 16 abertos, 0 resolvidos`). O `clientX` do ponteiro, medido por um `pointermove` instalado no quadro, bateu com o alvo em até 1 px. É a mesma geometria que a 5.1 reprovou na rodada 1 (D1). |
| Mouse sobre o mapa de calor | PASS | `capturas/mouse-mapa-de-calor.jpg`. Cinco células (`segunda, 0h às 2h: 3 chamados`, `segunda, 22h às 24h`, `quinta, 10h às 12h`, `domingo, 0h às 2h`, `domingo, 22h às 24h`): a leitura bate com o dia e o bloco esperados e a leitura some ao tirar o mouse do cartão (`[]`). |
| Sem erro no console | PASS | `read_console_messages` (só erros) depois de cada rodada de carga das quatro abas a 1440 e a 360, do filtro por setor e da troca de aba com o mouse: `No console errors or exceptions found`. A sonda `console.error` dentro do quadro apareceu na leitura, então o método enxerga o console do app. Na primeira leitura do console apareceram 3 exceções de `manifest.webmanifest:0:0` ("A listener indicated an asynchronous response ... message channel closed"), que são da extensão do Chrome e não do app. |

Cuidados do método, para quem repetir: a leitura `aria-live` é atualizada depois do evento (o React agenda a renderização do `pointermove`), então ler o texto no mesmo instante do mouse devolve o ponto anterior; os números acima foram lidos 400 ms depois. As coordenadas dos cliques vêm de uma captura de 1568×756 a 0,8376 do tamanho da página; o quadro das capturas mudou uma vez no meio da conferência (de 1531×784 para 1568×756), e por isso a verificação do mouse foi refeita com o `clientX` real como prova. Estado do navegador do dono depois da conferência: tema de volta para "Sistema", sessão do gestor de teste `e2e` ainda aberta em `localhost:8080`, tutorial da barra marcado como visto.

Achado fora do escopo da tarefa: com as muitas instituições de teste que o e2e real deixa no banco, a lista de setores do filtro tem dezenas de opções; é consequência do ambiente e não do dashboard.
