# Spec Delta

## ADDED Requirements

### Requirement: Resposta rejeitada do provedor
Quando a chamada ao provedor de IA falha (erro HTTP, tempo esgotado, conteúdo vazio, JSON inválido, provedor indisponível) ou devolve um `tipo` que o sistema não conhece, o sistema SHALL responder `sem_base` ao aluno e gravar a mensagem do assistente sem categoria sugerida e sem alternativas. Uma mensagem sem sugestão e sem alternativas não cria dúvida; as opções de assunto seguem calculadas como em "Opções de assunto", pela sugestão ativa mais recente da conversa. Um `sem_base` dito pelo próprio modelo é uma saída válida e continua gravando a sugestão e as alternativas que ele devolveu. O mesmo vale para uma resposta que o provedor devolveu com `tipo` conhecido e que o sistema recusa na conferência (fonte inválida, fora do escopo, texto longo, pergunta inválida): a sugestão e as alternativas ficam gravadas.

#### Scenario: Tipo desconhecido com categoria e alternativas
- **WHEN** o provedor devolve `tipo` "outro" com `categoriaId` 7 e `alternativas` [8], sendo 7 e 8 categorias ativas
- **THEN** o aluno recebe a resposta `sem_base`, a mensagem não guarda categoria sugerida nem alternativas, e `GET /api/conversas/{id}/destino` devolve `opcoes` `[]`

#### Scenario: Erro do provedor
- **WHEN** o provedor responde com erro HTTP 500
- **THEN** o aluno recebe a resposta `sem_base` e a mensagem não guarda categoria sugerida nem alternativas

#### Scenario: Sem base dito pelo modelo
- **WHEN** o modelo devolve `tipo` "sem_base" com `categoriaId` 7 e `alternativas` [8], sendo 7 e 8 categorias ativas
- **THEN** a mensagem guarda a categoria 7 e as alternativas [8], e o destino devolve as opções de assunto

#### Scenario: Resposta recusada na conferência
- **WHEN** o modelo devolve `tipo` "resposta" com um `fonteIds` que não está entre as fontes buscadas, `categoriaId` 7 e `alternativas` [8], sendo 7 e 8 categorias ativas
- **THEN** o aluno recebe a resposta `sem_base`, a mensagem guarda a categoria 7 e as alternativas [8], e o destino devolve as opções de assunto

### Requirement: Categoria desativada conserva a descrição e os exemplos
Desativar uma categoria pelo cadastro, que reenvia a descrição e os exemplos, SHALL mantê-los gravados; um PUT que não traz os dois campos os limpa. A categoria desativada sai do prompt e das opções de assunto, e volta a elas, com a descrição e os exemplos de antes, quando for reativada.

#### Scenario: Desativar e listar
- **WHEN** o gestor salva "Trancamento" com `ativa` falso, a descrição "Pedidos para trancar ou destrancar o curso" e o exemplo "quero trancar o curso"
- **THEN** a lista de categorias traz "Trancamento" com a mesma descrição e o mesmo exemplo

### Requirement: Transferência repetida
Um segundo pedido de transferência de uma conversa já transferida SHALL devolver o chamado que já existe, sem criar outro e sem reler o `categoriaId` do pedido. O chamado mantém a categoria e a origem com que nasceu.

#### Scenario: Segundo POST sem escolha
- **WHEN** o aluno confirma a transferência escolhendo "Financeiro" e o POST é repetido sem `categoriaId`
- **THEN** o segundo POST devolve 200 com o mesmo número de chamado

#### Scenario: Segundo POST com outra escolha
- **WHEN** o aluno confirma a transferência escolhendo "Financeiro" e o POST é repetido com o `categoriaId` de "Outro assunto"
- **THEN** o segundo POST devolve 200 com o mesmo número, e o chamado continua em "Financeiro" com origem `ALUNO`
