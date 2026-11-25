# Checks: fluxos-e-listas-n8n

Base `64cf1b4`. Plano aprovado pelo dono em 25/11 (AD-086).

| # | AC | Afirmação observável | Prova |
|---|---|---|---|
| C1 | 1 | `GET /api/admin/fluxos` traz `publicadaEm` na vigente e `null` no rascunho | `dotnet test Esclari.Api.Tests --filter "FullyQualifiedName~FluxoAdminTests"` exit 0 (`Lista_traz_publicadaEm_na_vigente_e_null_no_rascunho`) |
| C2 | 2, 12 | Seletores "Situação" e "Ordenar" só na aba Fluxos, com as opções do plano | `npm --prefix web test -- filtrosDosFluxos` exit 0 |
| C3 | 3, 4, 5 | Cada situação filtra e grava `situacao=` na URL | idem |
| C4 | 6, 7 | "Publicados por último primeiro" e "Categoria (A-Z)" com o desempate por abrangência | idem e `npm --prefix web test -- ordemDosFluxos` |
| C5 | 8 | "Publicado em dd/mm/aaaa" na linha dos fluxos com vigente | `filtrosDosFluxos` |
| C6 | 9, 11 | Busca, situação e ordem voltam com o "Voltar" do editor; valor inválido na URL é ignorado | idem |
| C7 | 10 | Sem resultado: "Nenhum fluxo nesta situação" e "Limpar filtros" apaga busca e situação | idem |
| C8 | 13–23 | `N`, `Delete`/`Backspace`, `1`, `0`, `+`/`=`, `-`, `?`, Ctrl/Cmd+roda; ignorados em campo, com Ctrl/Cmd/Alt, com diálogo aberto; lista "Atalhos do canvas"; `aria-keyshortcuts` | `npm --prefix web test -- acoesDoCanvas atalhosDoCanvas` |
| C9 | 24 | Nenhum arquivo não-teste de `cadastros/` e `fluxos/` passa de 200 linhas | `wc -l` (maior: `Canvas.tsx`, 198) |
| C10 | 25 | `desenho.ts` e `acoesDoCanvas.ts` sem `@xyflow/react` em tempo de execução, com testes que não montam o React Flow | `desenho.test.ts`, `acoesDoCanvas.test.ts` |
| C11 | 26, 27 | Formulários de cada aba e barra do editor, `PublicarBotao` e `SairSemSalvar` com teste próprio | `formularios.test.tsx`, `barraDoEditor.test.tsx` |
| C12 | 28 | `canvas.test.tsx`, `paginaDoFluxo.test.tsx`, `guidelinesFluxo.test.tsx` e `guidelinesSimulador.test.tsx` sem mudar asserção | `npm --prefix web test` exit 0 |
| C13 | 29–32 | Celular 360×780, 844×390 e alvos de 44 px (seletores com `h-11`, botão Atalhos com `min-h-11`) | e2e Playwright (não rodado: sem a API de pé neste ciclo) |

Desvios:

- **AC 28:** `cadastros.test.tsx` e `fluxos.test.tsx` tiveram asserções mudadas, não só `import`. A ordem padrão passa a ser "Categoria (A-Z)" (AC 7), e as listas de teste estavam na ordem do servidor: em `fluxos.test.tsx` `Boletos` passa a vir antes de `Notas`; em `cadastros.test.tsx` o rascunho novo deixa de ser o último (`toContainEqual`). A ordem padrão do AC 7 e a regra do AC 28 não cabem juntas nesses dados.
- **`estrutura.test.ts`:** o mapa de arquivos de `cadastros/` e `fluxos/` e o total de 55 para 75 mudaram com as peças novas, e um teste `.test.tsx` sem `abrir(...)` vale se importa uma peça da própria pasta (os testes isolados do AC 26 e 27 não montam rota).
- **`guidelinesFormatos.test.tsx`:** o texto com aspas curvas morou em `Cadastros.tsx` e agora mora em `PainelDaAba.tsx`; só o caminho do arquivo lido mudou.
- **Zoom máximo:** o canvas ganhou `maxZoom={1}` e `minZoom={0.2}` (AC 18 fala em máximo de 100%); antes usava os limites padrão do React Flow.
