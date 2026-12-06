## 1. Provedor rejeitado não deixa sugestão nem dúvida

- [x] 1.1 Quando o provedor devolve `tipo` "outro" com `categoriaId` e `alternativas` de categorias ativas, a mensagem do assistente é gravada com `CategoriaIdSugerida` e `CategoriasAlternativas` nulos, o aluno recebe `sem_base`, e `GET /api/conversas/{id}/destino` devolve `opcoes` `[]`. Com erro HTTP 500, o resultado é o mesmo. Prova: em `Esclari.Api.Tests/AlternativasDaIaTests.cs`, o teste `Provedor_rejeitado_nao_guarda_sugestao_nem_alternativas` cobre os dois casos; `dotnet test Esclari.Api.Tests --no-build --filter "FullyQualifiedName~AlternativasDaIaTests"` sai com 0 e o teste falha antes do ajuste em `Assistente.cs`.
- [x] 1.2 Quando o modelo devolve `tipo` "sem_base" com `categoriaId` 7 e `alternativas` [8], a mensagem guarda 7 e [8] e o destino devolve as 3 opções (7, 8 e "Não classificado"). Prova: em `AlternativasDaIaTests`, o teste `Sem_base_do_modelo_guarda_sugestao_e_alternativas`; mesmo comando da 1.1, exit 0.
- [x] 1.3 Acrescentada depois da verificação (achado W-1, aprovada pelo usuário): quando o modelo devolve `tipo` "resposta" com `fonteIds` [999999] (fonte inválida) ou `tipo` "fora_do_escopo", com `categoriaId` e `alternativas` de categorias ativas, o aluno recebe `sem_base` ou `fora_do_escopo`, a mensagem guarda a categoria sugerida e as alternativas, e o destino devolve 3 opções. Prova: em `AlternativasDaIaTests`, o teste `Resposta_recusada_na_conferencia_guarda_sugestao_e_alternativas` (2 casos); `dotnet test Esclari.Api.Tests --no-build --filter "FullyQualifiedName~AlternativasDaIaTests"` sai com 0, e trocar `motivoDoProvedor` por `motivo` na chamada de `Sugestao` em `Assistente.cs` faz os 2 casos falharem.

## 2. Spec que ainda não tinha teste

- [x] 2.1 Salvar "Trancamento" com `ativa` falso, a descrição "Pedidos para trancar ou destrancar o curso" e o exemplo "quero trancar o curso" devolve a mesma descrição e o mesmo exemplo na lista, e a categoria some do JSON de categorias do prompt. Prova: em `CategoriasDescritasTests`, o teste `Desativar_mantem_descricao_e_exemplos`; `dotnet test Esclari.Api.Tests --no-build --filter "FullyQualifiedName~CategoriasDescritasTests"` sai com 0.
- [x] 2.2 O segundo POST de transferência devolve 200 com o mesmo número, sem `categoriaId` e com o `categoriaId` de "Outro assunto", e o chamado continua em "Financeiro" com origem `ALUNO`. Prova: em `AssuntoConfirmadoTests`, o teste `Segundo_post_com_outra_escolha_devolve_o_mesmo_chamado`; `dotnet test Esclari.Api.Tests --no-build --filter "FullyQualifiedName~AssuntoConfirmadoTests"` sai com 0.

## 3. Fechamento

- [x] 3.1 A suíte completa e os checks do projeto passam sem teste enfraquecido, apagado ou pulado. Prova: `dotnet build Esclari.slnx -v q -nologo` e `dotnet test Esclari.Api.Tests --no-build -v q --nologo` saem com 0, e `git diff <base>..HEAD -- Esclari.Api.Tests` não remove nenhuma asserção.

## Workflow follow-up

- Verify independente (`spec-reviewer`) com uma falha injetada por área: condição do provedor rejeitado e a regra de transferência repetida.
- Archive depois do PASS, com sync de `classificacao-do-pedido` em `openspec/specs/`.
