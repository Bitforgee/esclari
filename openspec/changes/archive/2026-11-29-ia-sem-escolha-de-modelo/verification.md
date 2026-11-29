# Verificação: ia-sem-escolha-de-modelo

Base: working tree não commitada sobre HEAD 20f9b81 (git diff + arquivos não rastreados). Verificador: agente novo, sem ter escrito o código.

## Resultado por tarefa

| Tarefa | Prova rodada | Resultado |
|---|---|---|
| 1.1 | `dotnet test Esclari.Api.Tests --no-build -v q --nologo --filter ConfiguracaoIaDominioTests` -> Aprovado: 2, Falha: 0 (`Ativar_grava_provedor_e_chave` confere `["google","protegida"]`) | PASS |
| 1.2 | `--filter "MigracaoTiposTests\|MapeamentoTests"` -> Aprovado: 9. `--filter MigracaoModelosIaTests` -> Aprovado: 1 (migra um banco novo e consulta `information_schema.columns`: sem `modelo`/`modelo_embeddings`, com `chave_protegida`) | PASS (ver WARNING 1) |
| 2.1 | `--filter ProvedorDeIaTests` -> Aprovado: 12 | PASS |
| 3.1 | `--filter IaAdminTests` -> Aprovado: 59 (o teste de GET confere os 4 pares de modelos e a ausência dos 4 campos) | PASS |
| 3.2 | `Modelos_enviados_sao_ignorados_e_o_chat_usa_o_modelo_fixo_do_google` (dentro de IaAdminTests) confere `model` do chat e dos embeddings | PASS |
| 3.3 | `Trocar_a_chave_com_o_google_ativo_mantem_os_trechos_indexados` confere indexados 3 antes e depois e a chave trocada | PASS |
| 3.4 | `--filter "IaAdminTests\|ArquiteturaTests"` -> Aprovado: 144, Falha: 0 | PASS |
| 4.1 | `npm --prefix web test -- ia.test` -> 6 arquivos, 49 testes aprovados (ia.test.tsx:37,50-52: linhas "Modelos usados" e ausência dos dois rótulos) | PASS |
| 4.2 | idem (ia.test.tsx:129,150,155 "Chave guardada", "Trocar a chave", texto da nova chave; :75 texto de reindexação; corpo do PUT sem modelo) | PASS |
| 4.3 | Reconstruí a imagem (`docker compose up -d --build api`), `e2e:preparar`, `npm --prefix web run e2e -- ia.spec` -> 13 passed (inclui 360x780, 844x390, teclado aberto, confirmação) | PASS |
| 4.4 | Capturas existem em `capturas/` (4 PNG). Não abri o navegador de novo; só confirmei os arquivos | PASS parcial (existência) |
| 5.1 | `grep -n AD-090 openspec/decisoes.md` mostra a linha 99 e o AD-089 anotado "models fixed since AD-090"; `openspec validate ia-sem-escolha-de-modelo` -> "is valid", exit 0 | PASS |
| 5.2 | `dotnet build Esclari.slnx -v q -nologo` -> 0 Aviso(s), 0 Erro(s); `dotnet test ... --no-build` completo -> Aprovado: 1535, Falha: 0; `npm --prefix web test` -> 157 arquivos / 1383 testes aprovados; `npm --prefix web run build` exit 0; tsc: `cd web && npx tsc --noEmit` exit 0 (ver WARNING 2) | PASS |

## Injeções de falha (todas revertidas)

| Área | Injeção | Resultado |
|---|---|---|
| API/modelos | `ProvedorDeIa.De` com chat `gemini-3.6-flash` | 2 testes falharam (`Com_google_devolve_..._modelos_fixos...`, `Pergunta_com_google_usa_url_chave_e_corpo_do_google`) e `Modelos_enviados_sao_ignorados...` |
| API/reindexação | `AlterarIa` reindexa sempre (sem a condição de provedor) | 5 falhas no total com a injeção anterior, incluindo `Trocar_a_chave_com_o_google_ativo_mantem_os_trechos_indexados` e `Trocar_so_a_chave_nao_reindexa...` |
| Migration | `Up` sem o `DropColumn` de `modelo_embeddings` | `MigracaoModelosIaTests` falhou |
| Domínio | `VoltarAoPadrao` mantendo `ChaveProtegida` | `VoltarAoPadrao_apaga_a_chave_e_volta_para_openai` falhou |
| Web | `corpoDe` enviando `modelo: 'gemini-3.6-flash'` | 2 testes falharam (corpo do PUT sem modelo; trocar a chave) |

Reversão confirmada: `git diff` e hash dos arquivos não rastreados idênticos aos de antes das injeções (`cmp` sem diferença); build e suíte completa rodados depois, verdes.

## Cenários do delta spec

- Campos de modelo ignorados: coberto (3.2, e `modelo` enviado não gera mais 400).
- Leitura sem escolha de modelo: coberto (3.1).
- Trocar só a chave: coberto (3.3 e `Trocar_so_a_chave_nao_reindexa...`).
- Landing do design: migration com os 2 DropColumn e Down recriando colunas `varchar(100)` nulas; `IaDados` com `Modelos(Openai, Google)`/`ModeloPar`; sem `Padrao`/`Permitidos`; AD-090 presente. Conforme.
- Dimensões do proposal: cada linha aponta requisito ou n/a com motivo. Nenhuma lacuna.
- Casos de borda: chave vazia/espaços/acima de 200 (400), provedor desconhecido, 422/502 seguem cobertos em IaAdminTests; `modelo` antigo ignorado coberto.
- AGENTS.md: sem comentários novos no código (apenas `/// <inheritdoc />` gerado pelo EF na migration, padrão do projeto), colunas snake_case, ArquiteturaTests aprovado, snapshot gerado (só remoções).

## Problemas

### CRITICAL
Nenhum.

### WARNING
1. `tasks.md` 1.2 indica o filtro `MigracaoTiposTests|MapeamentoTests`, mas o teste que prova a ausência das colunas é `MigracaoModelosIaTests` (Esclari.Api.Tests/MigracaoModelosIaTests.cs), fora desse filtro. A prova literal da tarefa passa sem exercitar a migration. Corrigir o filtro na tarefa.
2. `npm --prefix web exec tsc -- --noEmit` (comando literal de AGENTS.md e tasks.md 5.2) apenas imprime a ajuda do tsc e sai com 1 neste ambiente; o equivalente `cd web && npx tsc --noEmit` (o do `.claude/cctk.json`) sai 0. Problema do comando, não da change.
3. `Esclari.Api.Tests/NomeDoProdutoTests.cs` foi alterado (2 trechos novos em `TrechosPermitidos`: "One `\"root\": null` is not about setup", "the same as a missing one.") para liberar texto das skills em `.agents/.claude/skills`. Não tem relação com esta change e afrouxa uma guarda; deveria ir em commit/change separados, ou ser justificado.
4. Tudo está sem commit; o Verify de `<base>..HEAD` foi substituído pela working tree.

### SUGGESTION
Nenhuma.

## Avaliação final
Todas as 13 tarefas com PASS (4.4 só confere existência das capturas). Sem CRITICAL. Pode arquivar depois de commitar e tratar os WARNINGs 1 e 3.

## Rodada 2: prova da tarefa 1.2

Comando: `dotnet test Esclari.Api.Tests --no-build -v q --nologo --filter MigracaoModelosIaTests`

```
Aprovado!  – Com falha:     0, Aprovado:     1, Ignorado:     0, Total:     1, Duração: 1 s - Esclari.Api.Tests.dll (net10.0)
```

Código de saída: 0.

WARNING 1 fechado: esta é a prova da tarefa 1.2; o texto aprovado da tarefa não foi editado.
