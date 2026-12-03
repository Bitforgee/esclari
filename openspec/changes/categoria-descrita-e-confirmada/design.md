# Design

## Context

Ver proposal.md (Why). Estado atual relevante:

- `Transferencia.EscolherCategoria` (`Chamados/Acoes/Transferencia.cs`) percorre as mensagens do assistente da mais nova para a mais antiga e usa a primeira `CategoriaIdSugerida` que ainda é categoria ativa (`IA`). Se não há, usa a categoria do último artigo citado (`ARTIGO`) e, por fim, "Não classificado" (`PADRAO`). `AbrirChamado` grava `categoria_id`, `categoria_original_id` e `origem_categoria`. `ReclassificarChamado` muda só `categoria_id`.
- `VerDestino` (`GET /conversas/{id}/destino`) calcula a rota só para dizer `lideranca`. A tela chama esse endpoint quando abre o diálogo.
- `MontarPrompt.Sistemas` monta Regras, Fontes e Categorias. São 3 mensagens `system` na OpenAI e 1 no Google, unidas por `\n\n` (AD-093, spec `provedor-de-ia`).
- `Assistente/Conversas` já tem 12 arquivos, e `Chamados/Acoes` também (máximo do AD-056). Nada novo entra nessas pastas: o cálculo das opções fica em `Transferencia.cs`.

## Goals / Non-Goals

**Goals:** dar à IA o contexto da categoria; deixar a dúvida dela observável e resolvida pelo aluno; medir o acerto por origem.

**Non-Goals:** nota de confiança numérica; reclassificação automática; mudar o roteamento de caminhos; aprendizado a partir das reclassificações.

## Decisions

1. **A dúvida vem das alternativas, não de uma nota.** A IA devolve `alternativas` (até 2 ids). Há dúvida quando sobra ao menos uma alternativa válida.
   - A regra é determinística no servidor: dá para testar com um LLM falso.
   - Rejeitado: `"confianca": 0.0–1.0` com um limiar. A autoavaliação numérica de LLM é mal calibrada, o limiar vira ajuste fino por modelo, e o teste dependeria do número escolhido.
   - Rejeitado também: `"confianca": "alta"|"baixa"`. É um campo a mais que diz a mesma coisa que "tem alternativa".
2. **As opções são calculadas de novo no servidor, nos dois endpoints.** `Transferencia.Opcoes(db, conversa)` devolve a lista. `VerDestino` a mostra, e `TransferirConversa` a recalcula e confere a escolha.
   - O cliente nunca define o universo de escolha. Assim o aluno não escolhe o próprio setor (autorização).
   - Desativar uma categoria no meio do caminho cai em 400, nunca em 500.
3. **A origem `ALUNO` é gravada sempre que há escolha,** inclusive quando o aluno marca a sugestão da IA. Assim o indicador separa "IA sem conferência" de "conferida pelo aluno".
4. **"Outro assunto" é "Não classificado".** A opção leva o id real da categoria padrão com `padrao: true`, e a tela troca o rótulo. Não há id mágico (0 ou nulo) no contrato.
5. **O indicador compara o estado final, não conta eventos.** Mantido = `categoria_id == categoria_original_id` na leitura.
   - Rejeitado: contar eventos `RECLASSIFICACAO`. Uma ida e volta não é erro de quem classificou, e a contagem exigiria ler os eventos de todos os chamados do período.
   - Fica separado do "Roteamento correto", que mede encaminhamento entre setores.
6. **Prompt.** `CategoriaDoPrompt` ganha `descricao` e `exemplos`, com `JsonIgnore(WhenWritingNull)`. A lista vazia é enviada como `null`.
   - Os limites (300 + 5×120) seguram o custo: no pior caso, cerca de 230 tokens a mais por categoria em cada pergunta.

## Landing

### Schema (migration `CategoriaDescritaEAlternativas`, só aditiva)

```sql
ALTER TABLE categoria ADD descricao text NULL;
ALTER TABLE categoria ADD exemplos text[] NOT NULL DEFAULT '{}';
ALTER TABLE mensagem_conversa ADD categorias_alternativas bigint[] NULL;
```

- `chamado.origem_categoria` já é `text` sem limite (snapshot) e não muda; o valor novo é `'ALUNO'`.
- Rejeitado: a tabela `exemplo_categoria`. Exigiria `instituicao_id`, query filter (AD-008), include e ordem, para no máximo 5 textos curtos lidos sempre juntos.
- Rejeitado: guardar os exemplos num `text` só, separados por linha. Validar e comparar duplicatas fica frágil, e a API teria de devolver texto cru.

### Contrato da API

```
GET  /api/admin/categorias          → [{ id, nome, ativa, padrao, descricao: string|null, exemplos: string[] }]
POST /api/admin/categorias          ← { nome, ativa?, descricao?: string|null, exemplos?: string[] }   201 | 400 (nome|descricao|exemplos) | 409
PUT  /api/admin/categorias/{id}     ← mesmo corpo; `descricao`/`exemplos` ausentes = vazios           200 | 400 | 404 | 409

GET  /api/conversas/{id}/destino?matriculaId=&categoriaId=
     → { lideranca: bool, opcoes: [{ id: number, nome: string, padrao: bool }] }
       200; `categoriaId` fora das opções → 400 (categoriaId); sem `categoriaId`: rota da categoria que seria usada sem confirmação

POST /api/conversas/{id}/transferir ← { matriculaId?: number, categoriaId?: number }
     → 200/201 como hoje | 400 (categoriaId) "Escolha o assunto do seu pedido."

GET  /api/indicadores (e MCP `ver_indicadores`) → resposta atual +
     classificacaoNaAbertura: {
       mantida: number|null,
       porOrigem: [{ origem: "IA"|"ALUNO"|"ARTIGO"|"PADRAO", chamados: number, mantida: number|null }],   // sempre 4, nesta ordem
       maisCorrigidas: [{ categoria: string, total: number }]                                           // até 5, total desc, nome asc
     }
```

- `PUT` sem `descricao`/`exemplos` limpa os campos, porque o formulário sempre envia tudo, como faz com `ativa`.
- Rejeitado: `PATCH`. Nenhum cadastro do admin usa `PATCH`.

### Saída do modelo e regra 7 (literal)

Regra 7 nova:

```
7. Em "categoriaId", sugira a categoria do assunto entre as categorias abaixo, usando o nome, a descrição e os exemplos de cada uma. Em "alternativas", ponha até 2 ids de outras categorias que também podem ser o assunto, da mais provável para a menos provável; se não houver dúvida, devolva []. Em "resumo", resuma o caso em uma frase para o atendente, sem dados pessoais.
```

Exemplo de JSON das Regras:

```
{"tipo":"resposta"|"pergunta"|"sem_base"|"transferir"|"fora_do_escopo","texto":"...","fonteIds":[12],"trechos":[{"fonteId":12,"texto":"..."}],"categoriaId":3,"alternativas":[],"resumo":"..."}
```

- `SaidaModelo` ganha `List<long>? Alternativas`.
- A desserialização tolera tipo errado: um `JsonConverter` devolve `null` quando o valor não é um array de números, em vez de derrubar a resposta.

### AD-098 (entra em `openspec/decisoes.md` na aprovação)

> `categoria-descrita-e-confirmada`: `categoria` ganha `descricao text null` (≤300) e `exemplos text[]` (≤5×120, sem repetição ignorando caixa e acento), enviados no prompt.
>
> A IA devolve `alternativas` (≤2). A dúvida é ter alternativa válida, não uma nota de confiança. Com dúvida, o aluno escolhe entre as opções que o servidor recalcula (sugerida, alternativas, "Não classificado" como "Outro assunto"). O chamado grava a origem nova `ALUNO`.
>
> O indicador "Categoria certa na abertura" compara `categoria_id` com `categoria_original_id` e se quebra por origem.
>
> Rejeitados: nota de confiança, tabela de exemplos, contagem de eventos de reclassificação.

## Risks / Trade-offs

- [A IA devolve alternativas demais e o aluno vê a pergunta quase sempre] → O log ganha `alternativas={N}`, e o indicador "porOrigem" mostra a proporção `ALUNO`. Se passar de ~40% das transferências, a regra 7 fica mais restritiva (é só prompt, sem migration).
- [O aluno escolhe ao acaso para chegar rápido ao atendente] → Nenhuma opção vem marcada, e "Outro assunto" é uma saída honesta. O indicador mostra se `ALUNO` erra mais que `IA`.
- [Prompt maior] → Limites de tamanho na validação. A descrição é opcional.
- [Testes de retrato do prompt mudam] → O literal novo está acima. A tarefa troca o retrato pelo texto exato, sem afrouxar a comparação.

## Migration Plan

Só colunas novas, com default. Rollback: `dotnet ef database update <anterior>` remove as três colunas. Chamados com `ALUNO` continuam legíveis (texto livre). Sem dado de produção (decisões de 25/11).
