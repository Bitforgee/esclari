# fluxos-e-listas-n8n verification

**Verdict**: FAIL
**Profile**: ui
**Diff range**: 64cf1b4..d6beca0 (provas rodadas no HEAD 1ef9ad5; nenhum arquivo da feature mudou em d6beca0..1ef9ad5)
**Round**: 1 - full
**Verifier**: sub-agente independente (autor != verificador)

## Binding sources

| Source | Opened | Contradiction | Uncovered |
| --- | --- | --- | --- |
| `plan.md` (AC 1-32, Landing doors 1-3, Observable) | yes - `.specs/features/fluxos-e-listas-n8n/plan.md` | none | AC 3 `replace`, AC 9 busca e trilha "Fluxos", AC 13 foco no primeiro destino, AC 16-19 efeito real do zoom, AC 20 select/textarea/contenteditable, AC 21 menu aberto, AC 29-32 (sem e2e) |
| `AGENTS.md` (nunca enfraquecer asserção; regra das fatias testada em `estrutura.test.ts`) | yes - `AGENTS.md` | `cadastros.test.tsx:264` trocou `linhas('Fluxos').at(-1).toEqual([...])` por `toContainEqual([...])`: a posição deixou de ser verificada (com a ordem por categoria a posição é determinística e podia ser afirmada). `estrutura.test.ts:36-37` afrouxou a regra "todo teste abre uma rota da própria fatia": basta ter um `from './x'`; nenhum AD registra a mudança da regra (AD-086 não fala disso) | - |
| `checks.md` (checks aprovados, não editados) | yes | formato fora da skill: sem `Profile:`, sem `## Coverage`, sem `## Swept`, checks em tabela | - |
| n8n keyboard shortcuts / guideflow (fontes externas do plano) | no - usado o resumo literal do plano (door 3) | - | - |
| AD-041, AD-042, AD-046 | no - só os trechos citados no plano (máx. 5 etapas, zoom máx. 100%, editor na casca) | none | - |

## Checks

| Check | Claim | Proof run | Evidence | Result |
| --- | --- | --- | --- | --- |
| C1 | `publicadaEm` na vigente e `null` no rascunho | `dotnet test Esclari.Api.Tests --no-build --filter "FullyQualifiedName~FluxoAdminTests"` exit 0, 22/22 | `Esclari.Api.Tests/FluxoAdminTests.cs:282` - `Assert.Equal(publicadoEm, ...GetProperty("publicadaEm").GetDateTime()...)`; `:283` - `Assert.Equal(JsonValueKind.Null, ...)` | PASS |
| C2 | "Situação" e "Ordenar" só na aba Fluxos, com as opções do plano | `npm --prefix web test -- filtrosDosFluxos ...` exit 0 | `web/src/administracao/cadastros/filtrosDosFluxos.test.tsx:48` - opções `['Todas','Publicados','Com rascunho','Sem versão']`; `:51` - aba Setores sem "Situação" | PASS |
| C3 | cada situação filtra e grava `situacao=` | idem | `filtrosDosFluxos.test.tsx:65` `['Notas']`, `:66` `situacao=publicado`, `:68` `['Boletos','Matrícula']`, `:70` `['Matrícula']`; `ordemDosFluxos.test.ts:17-29` (it.each + filtro). Nota: `replace` (AC 3) e a URL de `rascunho`/`sem-versao` não têm asserção própria (mesmo `gravar`) | PASS |
| C4 | "Publicados por último primeiro" e "Categoria (A-Z)" com desempate por abrangência | idem + `ordemDosFluxos` exit 0 | `web/src/administracao/cadastros/ordemDosFluxos.test.ts:51` - `[5, 1, 3, 4, 2]`; `:71` - `[3, 5, 1, 2, 4]`; `filtrosDosFluxos.test.tsx:82` - `['Boletos','Notas','Matrícula','Matrícula']` | PASS |
| C5 | "Publicado em dd/mm/aaaa" na linha com vigente | idem | `filtrosDosFluxos.test.tsx:92` - `toHaveTextContent('Publicado em 20/11/2026')`; `:93` sem vigente não mostra | PASS |
| C6 | busca, situação e ordem voltam com "Voltar"; valor inválido ignorado | idem | inválido: `filtrosDosFluxos.test.tsx:105-106` (`''`, `'categoria'`). Volta: `:127-128` só `situacao` e `ordem`; a busca (`q=`) não entra no teste de ida e volta (`:120`) e a trilha "Fluxos" não é exercitada com filtros | FAIL |
| C7 | "Nenhum fluxo nesta situação" e "Limpar filtros" apaga busca e situação | idem | `filtrosDosFluxos.test.tsx:112` - frase; `:116` - `not.toMatch(/situacao\|q=/)` | PASS |
| C8 | atalhos `N`, `Delete`/`Backspace`, `1`, `0`, `+`/`=`, `-`, `?`, Ctrl/Cmd+roda; ignorados em campo, com modificador, com diálogo; lista; `aria-keyshortcuts` | `npm --prefix web test -- acoesDoCanvas atalhosDoCanvas` exit 0 | provados: `acoesDoCanvas.test.ts:19` (mapa das 10 teclas), `:29-34`; `atalhosDoCanvas.test.tsx:52`, `:64-65`, `:73`, `:81`, `:93`, `:106`, `:112`, `:119`. Não provados: `1` enquadra e `0` vai a 100% (falha injetada sobreviveu, `atalhosDoCanvas.test.tsx:108` só vê `preventDefault`); `+`/`=`/`-` sem teste de efeito; Ctrl/Cmd+roda (`Canvas.tsx:157` `zoomActivationKeyCode`) sem teste; foco no primeiro destino (AC 13) sem asserção; remoção direta sem setor/prazo pelo `Delete` sem teste; menu aberto (AC 21) sem teste; `select`/`textarea`/`contenteditable` sem teste | FAIL |
| C9 | nenhum arquivo não-teste de `cadastros/` e `fluxos/` passa de 200 linhas | `wc -l` nas duas pastas | maior: `web/src/administracao/fluxos/Canvas.tsx:198` (198 linhas); depois `cadastros/Usuarios.tsx` 186 | PASS |
| C10 | `desenho.ts` e `acoesDoCanvas.ts` sem `@xyflow/react` em runtime, testes sem React Flow | `rg -n "^import"` + testes exit 0 | `web/src/administracao/fluxos/desenho.ts:1` - `import type {...} from '@xyflow/react'` (só tipo; `grafo.ts:1` e `comum.tsx` sem xyflow); `acoesDoCanvas.ts` sem import; `desenho.test.ts:12` e `acoesDoCanvas.test.ts:19` sem `render`/`abrir` (0 ocorrências) | PASS |
| C11 | formulários de cada aba e barra do editor, `PublicarBotao`, `SairSemSalvar` com teste próprio | `formularios`, `barraDoEditor` exit 0 | `web/src/administracao/cadastros/formularios.test.tsx:36` (setor), `:56`, `:65`, `:71`, `:84` montando `CamposDaAba` sozinho; `web/src/administracao/fluxos/barraDoEditor.test.tsx:36`, `:55` (Alternador e Mais), `:75` (publicar), `:93` (SairSemSalvar) | PASS |
| C12 | `canvas.test.tsx`, `paginaDoFluxo.test.tsx`, `guidelinesFluxo.test.tsx`, `guidelinesSimulador.test.tsx` sem asserção mudada | `git diff --stat 64cf1b4..d6beca0 -- <4 arquivos>` vazio + lote web exit 0 (16 arquivos, 183 testes) | `web/src/administracao/fluxos/paginaDoFluxo.test.tsx:76` intacto (diff vazio nos quatro) | PASS |
| C13 | 360×780, 844×390, alvos de 44 px | PENDENTE E2E: nenhum teste e2e existe (`rg` de "Situação", "Atalhos do canvas", `situacao=` em `web/e2e/` sem resultado; `fluxos.spec.ts` e `editor-fluxo.spec.ts` não cobrem) | estático só: `FiltrosDosFluxos.tsx:53` `h-11`, `Canvas.tsx:168` `min-h-11` | FAIL |

## Coverage

| Set (size) | Recomputed from | Member -> proof | Unproven |
| --- | --- | --- | --- |
| situação do filtro (4) | plan AC 2-5 | Todas, publicado, rascunho, sem-versao -> C3 | - |
| ordenação (2) + desempate por abrangência (3) | plan AC 6-7 | categoria, recentes -> C4; todos/curso/semestre -> `ordemDosFluxos.test.ts:51` | - |
| parâmetros que voltam do editor (3) x saídas (2) | plan AC 9, door 2 | situacao, ordem via "Voltar" -> C6 `:127-128` | busca (`q`) na volta; trilha "Fluxos" |
| teclas do canvas (10) | plan door 3 | mapa -> `acoesDoCanvas.test.ts:19`; efeito: N `:73`, Delete `:93`, ? `:52` | efeito de Backspace, 1, 0, +, =, -; Ctrl/Cmd+roda |
| condições que ignoram atalho (9) | plan AC 20-21 | input `atalhosDoCanvas.test.tsx:106`; Ctrl `:119`, Cmd `:120`, Alt `acoesDoCanvas.test.ts:29`; diálogo `atalhosDoCanvas.test.tsx:112` | select, textarea, contenteditable, menu aberto |
| viewports e toque (4) | plan AC 29-32, Observable | - | 360×780, 844×390, 44 px, <768 px sem atalhos |

## Test policy rows

| Row | Files it classifies | Required proof | Expectation met |
| --- | --- | --- | --- |
| Decide, puro | `ordemDosFluxos.ts`, `acoesDoCanvas.ts`, `desenho.ts` | teste unitário na própria camada | yes |
| Decide, atravessa a fronteira HTTP | `FluxoResposta.cs` | teste de integração na rota | yes |
| Liga a decisão à tela | `Canvas.tsx` (executar), `useAtalhosDoCanvas.ts`, `FiltrosDosFluxos.tsx` | teste montado que observa o efeito | no - gap: efeito de `1`/`0`/`+`/`-`/roda não observado |
| Layout por viewport | `FiltrosDosFluxos.tsx`, `BarraDoEditor.tsx` | e2e em 360×780 e 844×390 | no - gap: nenhum e2e |

## Faults injected

| Mutation | Location | Killed |
| --- | --- | --- |
| desempate por abrangência removido (`pesoDaAbrangencia` sempre 0) | `web/src/administracao/cadastros/ordemDosFluxos.ts:23` | yes - `ordemDosFluxos.test.ts` "por categoria ... abrangência" |
| guarda `contexto.emCampo` removida | `web/src/administracao/fluxos/acoesDoCanvas.ts:35` | yes - `acoesDoCanvas.test.ts` e `atalhosDoCanvas.test.tsx` "digitar num campo" |
| `1` desligado de `enquadrar()` e `0` passa a `zoomTo(0.5)` | `web/src/administracao/fluxos/Canvas.tsx:78-79` | no - survived (54/54 em acoesDoCanvas, atalhosDoCanvas, canvas, desenho) |

## Desvio de asserções (AC 28)

- `fluxos.test.tsx:68-69`: só reordenou as duas linhas, mantendo `toEqual` da lista inteira. Ajuste à ordem que o plano decide (AC 7), não enfraquecimento.
- `cadastros.test.tsx:264`: `.at(-1).toEqual` virou `toContainEqual`. Enfraquecimento: perdeu a posição, que continua determinística. Proibido pelo AGENTS.md sem decisão do dono.
- `estrutura.test.ts:36-37`: regra de arquitetura afrouxada sem AD. `guidelinesFormatos.test.tsx:247`: só o caminho do arquivo mudou, ok. `textos.test.tsx:24`: só acrescentou textos, ok.

## Lessons (para quem tem a skill registrar)

- Atalho que só chama outra função precisa de teste que observe o efeito (viewport, foco), não só o `preventDefault`.

## Gate

`npm --prefix web test -- filtrosDosFluxos ordemDosFluxos acoesDoCanvas atalhosDoCanvas desenho formularios barraDoEditor canvas.test paginaDoFluxo guidelinesFluxo guidelinesSimulador cadastros.test fluxos.test estrutura guidelinesFormatos` - 18 arquivos, 213 passed, 0 failed (exit 0). `dotnet test Esclari.Api.Tests --no-build --filter "FullyQualifiedName~FluxoAdminTests"` - 22 passed, 0 failed.
