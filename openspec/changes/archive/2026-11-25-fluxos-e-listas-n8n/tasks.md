# Checks: fluxos-e-listas-n8n

Profile: ui
Plan: `.specs/features/fluxos-e-listas-n8n/plan.md`

## Intent

Base `64cf1b4`. Plano aprovado pelo dono em 25/11 (AD-086).

## Checks

**C1** - `GET /api/admin/fluxos` traz `publicadaEm` na vigente e `null` no rascunho (AC 1)
Proof: `dotnet test Esclari.Api.Tests --filter "FullyQualifiedName~FluxoAdminTests"` exit 0 (`Lista_traz_publicadaEm_na_vigente_e_null_no_rascunho`)

**C2** - Seletores "Situação" e "Ordenar" só na aba Fluxos, com as opções do plano (AC 2, 12)
Proof: `npm --prefix web test -- filtrosDosFluxos` exit 0

**C3** - Cada situação filtra e grava `situacao=` na URL (AC 3, 4, 5)
Proof: `npm --prefix web test -- filtrosDosFluxos` exit 0

**C4** - "Publicados por último primeiro" e "Categoria (A-Z)" com o desempate por abrangência (AC 6, 7)
Proof: `npm --prefix web test -- filtrosDosFluxos` exit 0 e `npm --prefix web test -- ordemDosFluxos`

**C5** - "Publicado em dd/mm/aaaa" na linha dos fluxos com vigente (AC 8)
Proof: `npm --prefix web test -- filtrosDosFluxos`

**C6** - Busca, situação e ordem voltam com o "Voltar" do editor; valor inválido na URL é ignorado (AC 9, 11)
Proof: `npm --prefix web test -- filtrosDosFluxos`

**C7** - Sem resultado: "Nenhum fluxo nesta situação" e "Limpar filtros" apaga busca e situação (AC 10)
Proof: `npm --prefix web test -- filtrosDosFluxos`

**C8** - `N`, `Delete`/`Backspace`, `1`, `0`, `+`/`=`, `-`, `?`, Ctrl/Cmd+roda; ignorados em campo, com Ctrl/Cmd/Alt, com diálogo aberto; lista "Atalhos do canvas"; `aria-keyshortcuts` (AC 13–23)
Proof: `npm --prefix web test -- acoesDoCanvas atalhosDoCanvas`

**C9** - Nenhum arquivo não-teste de `cadastros/` e `fluxos/` passa de 200 linhas (AC 24)
Proof: `wc -l` (maior: `Canvas.tsx`, 198)

**C10** - `desenho.ts` e `acoesDoCanvas.ts` sem `@xyflow/react` em tempo de execução, com testes que não montam o React Flow (AC 25)
Proof: `npm --prefix web test -- desenho.test.ts acoesDoCanvas.test.ts`

**C11** - Formulários de cada aba e barra do editor, `PublicarBotao` e `SairSemSalvar` com teste próprio (AC 26, 27)
Proof: `npm --prefix web test -- formularios.test.tsx barraDoEditor.test.tsx`

**C12** - `canvas.test.tsx`, `paginaDoFluxo.test.tsx`, `guidelinesFluxo.test.tsx` e `guidelinesSimulador.test.tsx` sem mudar asserção (AC 28)
Proof: `npm --prefix web test` exit 0

**C13** - Celular 360×780, 844×390 e alvos de 44 px (seletores com `h-11`, botão Atalhos com `min-h-11`) (AC 29–32)
Proof: e2e Playwright (não rodado: sem a API de pé neste ciclo)

## Coverage

| Set (size) | Member -> proof | Unproven |
| --- | --- | --- |
| `GET /api/admin/fluxos` statuses (3) | 200 C1 | 401, 403 (existing no grupo admin, sem check nesta feature) |
| Landing doors (3) | 1 `publicadaEm` C1 · 2 `situacao`/`ordem` na URL C3 · 2 C4 · 2 C6 · 3 atalhos do n8n C8 | - |
| situação do filtro (4) | Todas C3 · `publicado` C3 · `rascunho` C3 · `sem-versao` C3 | - |
| ordenação (2) | `categoria` C4 · `recentes` C4 | - |
| desempate por abrangência (3) | todos os cursos C4 · curso C4 · semestre C4 | - |
| parâmetros que voltam do editor (3) x saídas (2) | `situacao` via "Voltar" C6 · `ordem` via "Voltar" C6 | busca (`q`) na volta; trilha "Fluxos" |
| valor inválido na URL (2) | `situacao` C6 · `ordem` C6 | - |
| "Limpar filtros" apaga (2) | `busca` C7 · `situacao` C7 | - |
| teclas do canvas (10) | `N` C8 · `Delete` C8 · `?` C8 | efeito de `Backspace`, `1`, `0`, `+`, `=`, `-`; Ctrl/Cmd+roda |
| condições que ignoram atalho (9) | `input` C8 · `Ctrl` C8 · `Cmd` C8 · `Alt` C8 · diálogo aberto C8 | `select`, `textarea`, `[contenteditable]`, menu aberto |
| `aria-keyshortcuts` (2) | "Adicionar etapa" `N` C8 · "Enquadrar o fluxo" `1` C8 | - |
| viewports e toque (4) | 360×780 C13 · 844×390 C13 · 44 px C13 | <768 px sem atalhos (AC 32 fora da afirmação de C13); C13 sem e2e escrito (prova "não rodado") |

- Relations: nenhuma entidade - o plano declara "None - no stored-data shape change".

## Swept

- validation: C6, C9
- failure modes: existing - `FalhaDoCanvas` e `ErroDe`; os atalhos só chamam ações que já tratam erro
- idempotency: C8
- authorization: existing - `cadastros.gerenciar` (AD-076)
- concurrency: n/a - filtro e ordem são locais sobre a lista já lida; nenhum pedido novo
- data lifecycle: n/a - nada gravado; `publicadaEm` já existe
- dependency failure: existing - `FalhaDoCanvas` se o pedaço do React Flow não carregar
- state transitions: C3 (situação derivada de vigente/rascunho, sem estado novo)
- observability: n/a - tela de leitura e atalhos locais, sem evento de servidor novo

## Desvios

- **AC 28:** `cadastros.test.tsx` e `fluxos.test.tsx` tiveram asserções mudadas, não só `import`. A ordem padrão passa a ser "Categoria (A-Z)" (AC 7), e as listas de teste estavam na ordem do servidor: em `fluxos.test.tsx` `Boletos` passa a vir antes de `Notas`; em `cadastros.test.tsx` o rascunho novo deixa de ser o último (`toContainEqual`). A ordem padrão do AC 7 e a regra do AC 28 não cabem juntas nesses dados.
- **`estrutura.test.ts`:** o mapa de arquivos de `cadastros/` e `fluxos/` e o total de 55 para 75 mudaram com as peças novas, e um teste `.test.tsx` sem `abrir(...)` vale se importa uma peça da própria pasta (os testes isolados do AC 26 e 27 não montam rota).
- **`guidelinesFormatos.test.tsx`:** o texto com aspas curvas morou em `Cadastros.tsx` e agora mora em `PainelDaAba.tsx`; só o caminho do arquivo lido mudou.
- **Zoom máximo:** o canvas ganhou `maxZoom={1}` e `minZoom={0.2}` (AC 18 fala em máximo de 100%); antes usava os limites padrão do React Flow.
