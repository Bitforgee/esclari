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

# Verify independente (subagente spec-reviewer, `113fde3..HEAD`, HEAD cf71943, 30/11/2026)

Veredito: **PASS com ressalvas**, 0 CRITICAL, 4 WARNING, 4 SUGGESTION. Árvore limpa após as injeções.

| Prova | Saída |
| --- | --- |
| `dotnet build Esclari.slnx -v q -nologo` | 0 Erro(s), 0 Aviso(s) |
| `dotnet test Esclari.Api.Tests --no-build -v q --nologo` | Aprovado: 1659, Falha: 0 |
| `npm --prefix web test` | 154 arquivos, 1351 testes aprovados |
| `npx tsc -b --noEmit` (em `web`) | exit 0 |
| `npm --prefix web run e2e -- fluxos editor-fluxo` | 19 aprovados, 1 falha de ambiente (`fluxos-real`, modelo falso :8090 não apontado) |

Tarefas: todas PASS, exceto 8.2 (parcial: `fluxos-real` NÃO VERIFICADO, o caminho "noturno cai no caminho 1" está provado só por `FluxoRoteamentoTests`), 8.3 (spec Playwright, não o MCP `playwright`) e 8.4 (não rodou `npm run build`, que regrava `wwwroot`). Tarefa 2.5: falha do passo 1 do Landing não injetada (proibido editar `Dados/Migracoes`).

Falhas injetadas e revertidas (todas derrubaram o teste esperado): limite 10→11 (API e web), AND→OR, turno nulo casa, `SubirPorPrazo` por versão, `Seguinte` sem caminho, curso de outra instituição, CSV sem `ToUpperInvariant`, padrão movível, prazo da última etapa enviado. **Sobreviveu:** `CargaInicial` gravando caminho padrão com condição (W1).

Achados:
- W1: `Instituicoes/Carga/CargaInicial.cs:25-27` sem teste que leia `db.Fluxos` (tarefa 4.5).
- W2: migration aborta se uma categoria tiver mais de 9 fluxos por curso/semestre (`ck_caminho_fluxo_ordem`); sem AD de risco aceito.
- W3: migration descarta o rascunho do fluxo mantido; coberto pelo AD-097, mas o teste não isola esse caso.
- W4: chamados do fluxo mantido (sem "todos os cursos") não são reapontados; sem teste.
- S1: falta caso em que o caminho 2 casa com turno nulo. S2: publicar rascunho recém-criado não é bloqueado. S3: 8.3 sem MCP `playwright`. S4: `PainelDoNo.tsx` e `DialogosDoCanvas.tsx` removidos fora da lista de Impact.

Desvios do Apply: D1 (asserção do CSV) e D2 (testes de canvas) aceitáveis; D3 coberto pelo AD-097; D4 é risco (W2); D5 aceitável pela spec.

# Verify independente, 2ª rodada (subagente spec-reviewer, `113fde3..5febc88`, 30/11/2026)

Veredito: **PASS com 1 WARNING** (corrigido depois, ver abaixo). 0 CRITICAL. Árvore limpa após as injeções.

| Prova | Saída |
| --- | --- |
| `dotnet build Esclari.slnx -v q -nologo` | 0 Erro(s) |
| `dotnet test Esclari.Api.Tests --no-build -v q --nologo` | Aprovado: 1665, Falha: 0 |
| `npm --prefix web test` / `npx tsc -b --noEmit` / `npm --prefix web run build` | 1351 aprovados / exit 0 / exit 0 |
| `e2e -- fluxos editor-fluxo editor-fluxo-celular` | 19 + 3 aprovados |
| `e2e -- fluxos-real` com modelo falso :8090 (override de compose fora do repo) | 3 aprovados, incluindo "aluno noturno cai no caminho 1" |

Todas as tarefas 0.1 a 9.6 com PASS. 8.3: PASS equivalente (spec Playwright `editor-fluxo-celular`, o MCP `playwright` não existe nesta máquina).
Falhas injetadas e revertidas: `> 9`→`> 99` no bloco `DO`, DELETE do rascunho do fluxo mantido, checagem de setor em `Fluxo.Publicar`, roteamento só no primeiro caminho, setor nulo em `CargaInicial`, `Padrao` fixo no `SalvarRascunho`, `MaximoDeCaminhos` 11. Sobreviveu: JOIN `_fusao` reinserido nos UPDATE de chamado.

Achados e correções (commit seguinte ao 5febc88):
- W1: teste do chamado de curso mantido não distinguia o JOIN antigo. Corrigido: chamado `ESC-000009` no fluxo 12 (instituição com uma só categoria juntada), asserção `2:1:1`; o mutante agora falha.
- S1: o teste do limite de 9 não provava "sem alterar dados". Corrigido: após a falha confere que `caminho_fluxo` e `matricula.turno` não existem (rollback).
- S2: `CargaInicial` ignorava a recusa de `Fluxo.Publicar`. Corrigido: lança `InvalidOperationException` com o motivo.
