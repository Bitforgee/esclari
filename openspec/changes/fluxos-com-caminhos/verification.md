# Evidências do Apply (não substitui o Verify independente)

Base: `113fde3` (proposta). Rodado em 30/11/2026.

| Prova | Saída |
| --- | --- |
| `dotnet build Esclari.Slnx -v q -nologo` | 0 Erro(s) (CA1502 ok) |
| `dotnet test Esclari.Api.Tests --no-build -v q --nologo` | Aprovado: 1659, Falha: 0 |
| `npm --prefix web test` | 154 arquivos, 1351 testes aprovados |
| `npx tsc --noEmit` / `npm --prefix web run build` | exit 0 |
| `grep -rn "VersaoFluxoId ==" Esclari.Api --include=*.cs` (sem Migracoes) | só `ConsultasDoDetalhe.cs:52` (`CaminhosFluxo.Count`, não lê etapas) |
| `grep -rn xyflow web/src web/package.json` | sem saída |
| E2E `fluxos`, `editor-fluxo`, `editor-fluxo-celular` (mock) | 18 + 3 aprovados |
| E2E `fluxos-real` (compose real, modelo falso em :8090) | 3 aprovados |
| 8.3 celular (spec Playwright, não o MCP `playwright`): 360x780, 844x390, 360x400 | `scrollWidth <= innerWidth`, botões >= 43,9 px, barra `static`, campo de prazo visível e não coberto; capturas em `web/test-results/editor-fluxo-celular/` |

Falhas injetadas (todas falharam e foram revertidas): limite 10→11, AND→OR, `PassoUm` da migration comentado, filtro por caminho do prazo, padrão movível (web).

Desvios a revisar no Verify:
- `CsvMatriculasTests`: a asserção do cabeçalho inválido mudou para citar os 2 cabeçalhos (exigência da spec); o resto sem mudança.
- Testes web fora da lista 6.1 removidos por serem do canvas: casos "C20 canvas/painel" e "C15 painel" de `guidelinesFluxo`, "C22/C23 canvas" de `guidelinesToque`, "C28 canvas" virou "enquanto o fluxo carrega"; e2e de canvas em `ajustes`/`guidelines`/`editor-fluxo`/`fluxos`.
- AD-097 registra também o descarte do rascunho do fluxo que fica (decisão do dono).
- Migration: mais de 9 caminhos condicionais numa categoria estoura `ck_caminho_fluxo_ordem`.
- Publicar rascunho recém-criado (setor vazio) não é bloqueado pela API.
