# Categoria descrita, confirmada pelo aluno e medida

> **Status: aprovado** pelo usuário em 05/12/2026 (`proposal.md`, `design.md`, `specs/` e `tasks.md` como estão no commit `d4bfa0a`). Pode seguir para `/openspec-apply-change`; a partir daqui as tarefas não mudam sem nova aprovação.

## Why

A categoria do chamado decide o fluxo, e o fluxo decide o setor (`fluxos-de-atendimento`). Hoje a IA escolhe a categoria vendo só `{id, nome}` de cada uma (`MontarPrompt`, regra 7). Nomes parecidos, como "Rematrícula" e "Ajuste de matrícula", viram chute.

- Quando a IA fica em dúvida, não há como perceber: a sugestão não traz alternativa e o aluno nunca vê a categoria.
- O erro existe no banco: `chamado.categoria_id` diverge de `categoria_original_id` quando a equipe reclassifica. Mas nenhum indicador mostra isso. Sem a medida, não dá para saber se uma mudança no prompt melhorou ou piorou o roteamento.

O que os helpdesks com IA fazem: Zendesk Intelligent Triage e Intercom Fin classificam pelo nome mais uma descrição e exemplos da intenção, e pedem confirmação ao usuário quando a intenção é ambígua.

## What Changes

- **Categoria ganha descrição e exemplos.** O gestor escreve, em `/:slug/cadastros` aba Categorias:
  - uma descrição opcional de até 300 caracteres;
  - até 5 frases de exemplo de até 120 caracteres cada ("quero trancar o curso").

  A lista de categorias marca as ativas sem descrição com "Sem descrição".
- **O prompt leva descrição e exemplos.** Cada categoria ativa vai ao modelo como `{id, nome, descricao, exemplos}`; campo vazio não é enviado. A regra 7 passa a pedir também `alternativas`: até 2 ids de outras categorias possíveis, a mais provável primeiro, e `[]` quando não há dúvida.
- **O aluno confirma o assunto quando a IA está em dúvida.**
  - A dúvida existe quando a última sugestão da IA tem ao menos uma alternativa válida: ativa, diferente da sugerida e que não seja "Não classificado". Sem alternativa válida, nada muda.
  - Com dúvida, o diálogo "Falar com um atendente?" pergunta "Sobre o que é seu pedido?". As opções são de 2 a 3 categorias (a sugerida e depois as alternativas) mais "Outro assunto".
  - O aluno precisa escolher antes de confirmar. A escolha grava a origem nova `ALUNO`. "Outro assunto" usa a categoria "Não classificado".
  - O aviso de liderança do diálogo é recalculado com a categoria escolhida.
- **Indicador "Categoria certa na abertura".** É a porcentagem dos chamados criados no período cuja categoria atual é igual à original (não foram reclassificados). Vem com:
  - quebra por origem (IA, Aluno, Artigo, Padrão);
  - as 5 categorias originais mais corrigidas.

  Respeita o filtro de setor como os demais indicadores. O "Roteamento correto" de hoje (resolvidos sem encaminhamento) não muda.
- **Contratos (aditivos, nada sai):**
  - `GET/POST/PUT /api/admin/categorias` ganham `descricao` e `exemplos`.
  - `GET /api/conversas/{id}/destino` aceita `categoriaId` e devolve `opcoes`.
  - `POST /api/conversas/{id}/transferir` aceita `categoriaId`.
  - `GET /api/indicadores` e a ferramenta MCP `ver_indicadores` ganham `classificacaoNaAbertura`.

## Capabilities

### New Capabilities

- `classificacao-do-pedido`: como a categoria de um pedido do aluno é escolhida (descrição e exemplos dados pela instituição, sugestão e alternativas da IA, confirmação do aluno, ordem das origens) e como a instituição mede o acerto dessa escolha.

### Modified Capabilities

Nenhuma. `fluxos-de-atendimento` começa da categoria já escolhida e não muda. `provedor-de-ia` fixa só a forma das mensagens `system` (três na OpenAI, uma no Google); a forma se mantém, só o conteúdo de Regras e Categorias muda.

## Impact

| Onde | O que muda |
| --- | --- |
| Banco | `categoria` ganha `descricao text null` e `exemplos text[] not null default '{}'`. `mensagem_conversa` ganha `categorias_alternativas bigint[] null`. Migration só aditiva (design, Landing) |
| API | `Administracao/Categorias/*` (entrada, validação e resposta), `Assistente/Respostas/MontarPrompt`, `SaidaModelo`, `Assistente`, `Chamados/Acoes/Transferencia` (opções e escolha), `AbrirChamado`, `Assistente/Conversas/VerDestino` e `TransferirConversa`, `Indicadores/*` |
| Domínio | `Categoria` (descrição, exemplos e validação), `MensagemConversa` (alternativas) |
| Web | aba Categorias (`FormulariosDeCadastro`, `LinhasDosCadastros`), diálogo de transferência (`assistente/Assistente.tsx`), `indicadores/Indicadores.tsx` |
| Testes que mudam de literal | `Retratos/provedor.txt`, `CorpoDoProvedorTests`, `MensagemSystemDoGoogleTests`: o texto da regra 7, o exemplo de JSON e o JSON de categorias mudam para o literal do design. A asserção não fica mais fraca |
| AD | AD-098 (schema, origem `ALUNO`, gatilho da dúvida por alternativas e não por nota de confiança) |
| Fora de escopo | atendimento direto (sem conversa: continua `PADRAO`), rascunho de descrição pela IA, condições de caminho novas, `listar_chamados` do MCP (AD-055), CSV de exportação (continua com 16 colunas, AD-066), Moodle |

## Perguntas em aberto (padrão assumido)

1. Quem escreve a descrição? **O gestor, à mão.** O rascunho pela IA fica para depois, se o indicador mostrar que vale a pena.
2. Para onde vai "Outro assunto"? **"Não classificado" (Triagem), com origem `ALUNO`.** O aluno disse que não é nenhuma das opções, e mandar para o palpite da IA contrariaria isso.
3. Quem edita categoria? **Os mesmos perfis de hoje.**
4. Uma opção vem marcada? **Não.** O aluno escolhe de propósito: assim a escolha é um sinal real para o indicador.

## Dimensões

- **Validação e limites:** a descrição é aparada; vazia vira nula; acima de 300 caracteres dá 400 em `descricao`. Cada exemplo é aparado e vazios são descartados. Acima de 5 exemplos, ou exemplo acima de 120, dá 400 em `exemplos`. Alternativas da IA com id inexistente, inativo, igual à sugerida ou de "Não classificado" são descartadas sem erro. Cobertos em spec: "Descrição e exemplos da categoria" e "Alternativas da IA".
- **Acentos, caixa e espaços:** exemplos repetidos ignorando caixa, acentos e espaços nas pontas ("Trancar curso" e " trancar  CURSO") dão 400 "Exemplo repetido". Spec: "Descrição e exemplos da categoria".
- **Falha parcial:** a IA sem `alternativas`, ou com JSON inválido nesse campo, equivale a `[]`, e a resposta ao aluno segue normal. Spec: "Alternativas da IA".
- **Duplicatas:** um segundo POST de transferência devolve o chamado que já existe, como hoje (`Repetido`), sem reler a escolha.
- **Autorização:** o aluno só escolhe entre as opções calculadas pelo servidor para aquela conversa; qualquer outro `categoriaId` dá 400. Só a equipe vê a origem. Spec: "Confirmação do assunto pelo aluno".
- **Concorrência:** se a categoria foi desativada entre abrir o diálogo e confirmar, as opções são recalculadas no POST, e a escolha que saiu dá 400 "Escolha o assunto do seu pedido." para a tela recarregar. Spec: "Opção desativada antes da confirmação".
- **Ciclo de vida dos dados:** desativar a categoria mantém descrição e exemplos; ela só sai do prompt e das opções. `categorias_alternativas` vive com a mensagem.
- **Dependência externa:** a IA. Sem resposta dela (`sem_base` por falha do provedor), não há sugestão nem dúvida, e vale o comportamento de hoje.
- **Transições de estado:** nenhuma nova. A conversa vira "transferida" como hoje. Reclassificar continua só para a equipe.
- **Observabilidade:** o log "Chamada ao provedor de IA" ganha `alternativas={N}`. A origem fica no chamado e aparece no indicador.

## Celular

- **celular 360×780:** as opções de assunto são uma lista de rádios em coluna única, cada linha com alvo de toque ≥ 44 px e texto quebrando em até 2 linhas. O diálogo rola por dentro e os botões ficam visíveis.
- **celular deitado 844×390:** o diálogo tem altura máxima da tela e rola por dentro; "Falar com atendente" fica alcançável sem esconder as opções.
- **teclado aberto:** o diálogo de dúvida não tem campo de texto. No atendimento direto (que tem a descrição), nada muda. Na aba Categorias, a descrição e os exemplos são `textarea`, e o rótulo e o erro ficam visíveis acima do teclado (rolagem do formulário de hoje).
- **toque:** o rádio é selecionável pela linha inteira (o `label` envolve o texto). A tela não depende de hover.
