# Ajustes da categoria confirmada

> **Status: aprovado** pelo usuário em 06/12/2026, com o padrão assumido da pergunta em aberto (a sugestão também deixa de ser gravada). Pode seguir para `/openspec-apply-change`; a partir daqui as tarefas não mudam sem nova aprovação.

## Why

A verificação independente de `categoria-descrita-e-confirmada` (`verification.md`, achados W-2 e S-2) deixou dois pontos que não bloqueiam o archive, mas deixam o comportamento sem dono:

- **S-2.** A proposta dizia que, sem resposta da IA, "não há sugestão nem dúvida". No código, quando o provedor devolve um `tipo` desconhecido (`provedor_tipo_desconhecido`), a resposta ao aluno vira `sem_base`, mas `CategoriaIdSugerida` e `CategoriasAlternativas` continuam gravadas (`Assistente.cs:56`, `ChamarProvedor.cs:28`). Uma saída que o sistema rejeitou ainda pode gerar a pergunta "Sobre o que é seu pedido?".
- **W-2.** Três regras da proposta anterior existem no código, mas não estão na spec principal nem têm teste que as pregue: desativar a categoria conserva descrição e exemplos, a falha do provedor não deixa alternativa, e o segundo POST de transferência devolve o chamado que já existe sem reler a escolha.

## What Changes

- **Provedor rejeitado não deixa sugestão nem dúvida.** Quando a chamada falha ou devolve `tipo` desconhecido, a mensagem do assistente é gravada sem categoria sugerida e sem alternativas. O aluno continua recebendo o texto de `sem_base`. Vale a mesma regra para erro HTTP, tempo esgotado, conteúdo vazio, JSON inválido e indisponibilidade, que já deixavam os dois campos vazios porque não havia saída.
- **`sem_base` dito pelo próprio modelo não muda.** Se o modelo responde `tipo: "sem_base"` com categoria e alternativas, as duas continuam gravadas: é uma saída válida e a transferência que o aluno faz depois precisa delas.
- **Três requisitos passam a existir na spec e têm teste:** provedor rejeitado, categoria desativada conserva descrição e exemplos, transferência repetida.
- Sem migration, sem tela, sem contrato de API novo.

## Capabilities

### New Capabilities

Nenhuma.

### Modified Capabilities

- `classificacao-do-pedido`: três requisitos novos (provedor rejeitado, desativação conserva a descrição, transferência repetida). Nenhum requisito existente muda de texto.

## Impact

| Onde | O que |
|---|---|
| Código | `Esclari.Api/Assistente/Respostas/Assistente.cs`: uma condição, `motivoDoProvedor is null` decide se `CategoriaIdSugerida` e `CategoriasAlternativas` são gravadas |
| Testes | `AlternativasDaIaTests`, `CategoriasDescritasTests`, `AssuntoConfirmadoTests` (um teste novo em cada) |
| Spec | `openspec/specs/classificacao-do-pedido/spec.md` (sync no archive) |
| Fora de escopo | `sem_base` por conferência da resposta (fonte inválida, pergunta inválida, texto longo): a categoria continua gravada, porque o modelo classificou o pedido normalmente |

## Perguntas em aberto (padrão assumido)

1. Quando o provedor devolve `tipo` desconhecido, a categoria sugerida também deixa de ser gravada? **Sim, junto com as alternativas.** Hoje ela é gravada e o chamado nasce com origem `IA`; com o ajuste ele cai para `ARTIGO` ou `PADRAO`. Uma saída que o sistema rejeitou como inválida não deve classificar o pedido. Alternativa rejeitada: gravar a sugestão e descartar só as alternativas, que deixaria a regra "não há sugestão" falsa para esse caso e manteria o aluno sem opções.

## Dimensões

- **Validação e limites:** n/a - nenhum campo novo de entrada; o tratamento de alternativas fora do formato continua o do requisito "Alternativas da IA".
- **Falha parcial:** coberta por "Resposta rejeitada do provedor", cenário do `tipo` desconhecido com categoria e alternativas preenchidas, e pelo cenário do `sem_base` dito pelo modelo, que segue como hoje.
- **Duplicatas:** coberta por "Transferência repetida": o segundo POST devolve o chamado que já existe, com ou sem `categoriaId`, e não relê a escolha.
- **Autorização:** n/a - nenhuma rota nova, nenhum perfil novo.
- **Concorrência:** n/a - nenhuma regra nova de corrida; a de "Opção desativada antes da confirmação" continua a mesma.
- **Ciclo de vida dos dados:** coberta por "Categoria desativada conserva a descrição e os exemplos". Mensagens antigas com sugestão gravada não são tocadas.
- **Dependência externa:** coberta por "Resposta rejeitada do provedor".
- **Transições de estado:** n/a - a conversa transfere como hoje.
- **Observabilidade:** n/a - o log "Chamada ao provedor de IA" já traz `alternativas={N}`, que passa a ser 0 nesse caso.
