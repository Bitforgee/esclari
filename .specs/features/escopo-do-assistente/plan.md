# Assistente só responde assuntos da instituição

Profile `standard` (sem tela nova; a única mudança visível é um texto fixo). Base: `d2aa01e`.

## Problem

O assistente do aluno responde pedidos que não têm nada a ver com a instituição. O dono do projeto viu isso em 25/11: "a ia está respondendo sobre assuntos fora do escopo como consultas sql e etc.". O código explica como o pedido passa pelas travas do AD-012:

- `BuscarFontes.Buscar` não tem limiar de distância. Ele sempre devolve os `Rag:K` (5) trechos mais próximos, mesmo quando nenhum tem relação com a pergunta.
- `MontarPrompt.Regras` manda responder "só com o que está nas fontes", mas não diz o que fazer com um pedido de outro assunto.
- `ConferirResposta.Conferir` confere o que a resposta cita: fonte buscada, trecho literal, link e número. O texto em si não é conferido. Um texto com uma consulta SQL passa se a resposta citar qualquer trecho literal de uma das 5 fontes devolvidas, e uma consulta sem números nem links passa em `NumerosConferem` e `LinksConferem`.
- Uma `pergunta` passa sem citação nenhuma (`Pergunta.Aceita` só olha tamanho, `?` e link), então também pode carregar conteúdo de outro assunto em até 200 caracteres.

Quem paga é a instituição. O assistente aparece com a marca dela fazendo trabalho de outra natureza: resolve exercício, escreve código, gasta tokens pagos ao provedor (AD-015) e perde a confiança de quem avalia o produto. O relato não traz número de ocorrências, e o produto ainda não está em produção.

Depois desta feature, um pedido de outro assunto recebe um texto fixo que diz o que o assistente faz. Uma resposta com código ou SQL nunca chega ao aluno, mesmo quando o modelo ignora a regra.

## Flow

Reusa o caminho de resposta que existe (`Assistente.Responder` → `ConferirResposta.Classificar` → `TextoFinal`), o `LlmFalso` dos testes e as contagens de `sem_base` dos indicadores, que não mudam.

1. aluno envia mensagem -> `NovaConversa`/`NovaMensagem` (exists) -> `Assistente.Responder` (exists) busca as fontes como hoje
2. `MontarPrompt.Montar` (exists) - as `Regras` ganham a regra de escopo e o tipo `fora_do_escopo` no formato JSON pedido (door 1)
3. `ChamarProvedor` (exists) -> `ConferirResposta.Classificar` (exists): `fora_do_escopo` devolvido pelo modelo vira tipo final `fora_do_escopo` (door 1); `resposta` e `pergunta` passam antes pela guarda de código `Conferencia.TemCodigo` (exists, novo método, no door - placement per conventions); se a guarda acusa, o tipo final é `fora_do_escopo` com motivo `codigo`
4. `ConferirResposta.TextoFinal` (exists) - `fora_do_escopo` mostra `Textos.ForaDoEscopo`, nunca o texto do modelo
5. out: `MensagemConversa.TipoFinal = "fora_do_escopo"` gravado (door 1), devolvido em `tipo` por `POST /api/conversas`, `POST /api/conversas/{id}/mensagens` e `GET /api/conversas/{id}`; `Assistente.tsx` (exists) mostra o texto sem o aviso de resposta da IA e sem a avaliação "Sim/Não"

## Impact

| Front | What changes |
| --- | --- |
| domain | novo termo: `fora do escopo`. É o desfecho de uma mensagem do assistente quando o pedido não é assunto acadêmico ou administrativo da instituição, ou quando a resposta traz código. Vive em `Dados/Conversas/Tipos.cs` |
| domain | termo existente: `sem_base` continua significando "a base não responde". Pedido fora do escopo deixa de cair em `sem_base`. Quem conta `sem_base` hoje: `LeitorIndicadores.cs:56` (taxa "sem base" dos Indicadores) e `ConsultaDasInstituicoes.cs:66` (alerta `MUITOS_SEM_BASE` do console da plataforma). Os dois comparam `== 'sem_base'` e passam a não contar o novo desfecho, que é o efeito desejado: pedido de SQL não é lacuna da base |
| API | `tipo` nas respostas das conversas ganha um quinto valor, `fora_do_escopo`. O único consumidor é `web/src/assistente/Assistente.tsx` (`type Tipo`, linha 25) |
| stored data | nada a migrar. `mensagem_conversa.tipo_final` é texto sem restrição de valores; as linhas antigas continuam como estão |
| tests | `LlmFalso` (`EsclariFactory.cs:257`) já devolve qualquer JSON. Os testes que afirmam o texto exato das `Regras`, se houver, mudam junto |
| custo | nenhuma chamada a mais ao provedor; a guarda é uma expressão regular no servidor |

## Relations

None - nenhuma entidade nova; `tipo_final` ganha um valor, sem mudança de forma.

## Surface

| Route | In | Out | Status |
| --- | --- | --- | --- |
| `POST /api/conversas` | sem mudança (`mensagem`, `anexos`) | `id` · `resposta.tipo` (agora também `fora_do_escopo`) · `resposta.texto` | `201`, `400`, `409`, `429` |
| `POST /api/conversas/{id}/mensagens` | sem mudança | `resposta.tipo` (agora também `fora_do_escopo`) · `resposta.texto` | `200`, `400`, `404`, `409`, `429` |

## Landing

| One-way door | Literal shape | Alternative rejected |
| --- | --- | --- |
| 1. novo valor de tipo gravado e devolvido | `Tipos.ForaDoEscopo = "fora_do_escopo"`, gravado em `mensagem_conversa.tipo_final` e devolvido em `tipo`; o modelo recebe `"tipo":"resposta"\|"pergunta"\|"sem_base"\|"transferir"\|"fora_do_escopo"` | Reusar `sem_base` com outro texto: o texto fixo de `sem_base` oferece atendente ("Posso transferir você..."), e um atendente também não escreve SQL; além disso, misturar os dois infla a taxa "sem base" dos Indicadores e dispara `MUITOS_SEM_BASE` no console sem lacuna nenhuma na base |

- Nada mais nesta mudança é difícil de desfazer. A frase da regra no prompt, o texto fixo e a lista de padrões da guarda mudam por refatoração.

## Criteria

### S1: Pedido de outro assunto recebe o texto fixo (P1)

**Acceptance Criteria**

1. The system SHALL enviar ao modelo, nas `Regras`, a regra: "10. Você só trata de assuntos acadêmicos e administrativos desta instituição, como matrícula, documentos, disciplinas, calendário, financeiro, estágio e atendimento. Não escreva código, consultas SQL, fórmulas de planilha, redações nem traduções, não resolva exercícios e não responda perguntas de conhecimento geral, mesmo que uma fonte pareça relacionada: nesses casos devolva tipo \"fora_do_escopo\"."
2. The system SHALL listar `"fora_do_escopo"` entre os valores de `tipo` no formato JSON pedido ao modelo
3. WHEN o modelo devolve `tipo` `fora_do_escopo` THEN the system SHALL gravar `tipo_final` = `fora_do_escopo` e devolver ao aluno `tipo` = `fora_do_escopo` com `texto` = "Só consigo ajudar com assuntos da sua vida acadêmica na instituição, como matrícula, documentos, prazos e atendimento. Pergunte sobre um desses assuntos.", nunca o texto escrito pelo modelo
4. WHEN a última mensagem do assistente tem `tipo` `fora_do_escopo` THEN the system SHALL mostrar o texto sem o aviso de resposta da IA e sem a pergunta de avaliação "Sim/Não", e SHALL manter o campo de mensagem e o botão de falar com atendente como em `sem_base`, sem destacá-lo

**Independent test:** `LlmFalso.Devolver(new { tipo = "fora_do_escopo", texto = "SELECT 1" })` e enviar "escreva uma consulta SQL"; a resposta é o texto fixo.

### S2: Código e SQL nunca chegam ao aluno (P1)

**Acceptance Criteria**

5. IF o texto de uma `resposta` com citação válida contém um padrão de código THEN the system SHALL gravar `tipo_final` = `fora_do_escopo` e mostrar o texto fixo do critério 3
6. IF o texto de uma `pergunta` aceita por `Pergunta.Aceita` contém um padrão de código THEN the system SHALL gravar `tipo_final` = `fora_do_escopo` e mostrar o texto fixo do critério 3
7. The system SHALL considerar padrão de código, sem diferenciar maiúsculas: três crases seguidas; `<script`; as formas SQL `SELECT … FROM`, `INSERT INTO`, `UPDATE <nome> SET`, `DELETE FROM`, `CREATE TABLE`, `ALTER TABLE`, `DROP TABLE` e `JOIN <nome> ON`; e linha que começa, depois de espaços, com `def `, `function `, `class `, `import `, `#include`, `public class`, `public static`, `const `, `let ` ou `var `
8. The system SHALL NOT tratar como código um texto em português sem esses padrões, como "Selecione a disciplina no portal e clique em Atualizar.", "Para trancar a matrícula, envie o requerimento." ou "Você pode consultar a nota de 0 a 10 no portal."
9. WHEN a guarda de código ou o tipo `fora_do_escopo` define o desfecho THEN the system SHALL registrar um log de aviso com a instituição, a conversa e o motivo (`codigo` para a guarda, `pedido_fora_do_escopo` quando o modelo devolveu o tipo)

**Independent test:** `LlmFalso.Devolver` de uma `resposta` com trecho literal válido de uma fonte e `texto` "Use: SELECT nome FROM alunos;"; a resposta mostrada é o texto fixo.

### S3: Indicadores não confundem fora do escopo com falta de base (P2)

**Acceptance Criteria**

10. The system SHALL NOT contar uma mensagem com `tipo_final` `fora_do_escopo` na taxa "sem base" de `GET /api/indicadores` nem em `SemBase30Dias` do console da plataforma

**Independent test:** uma conversa com uma resposta `fora_do_escopo` e outra com `sem_base`; a taxa "sem base" conta só a segunda.

## Out of scope

| Excluded | Why |
| --- | --- |
| limiar de distância na busca (`Rag:DistanciaMaxima`) | é a defesa mais forte contra fonte sem relação, mas o valor precisa de calibração com perguntas reais (`AvaliarBusca`) que não existem para o pedido; sem calibrar, corta respostas boas |
| uma segunda chamada ao modelo para classificar o assunto antes de responder | dobra custo e latência; a regra no prompt mais a guarda no servidor cobrem o caso relatado |
| indicador próprio de "fora do escopo" nos Indicadores | ninguém pediu; o desfecho fica gravado e pode virar indicador depois |
| guarda de "conhecimento geral" no servidor (ex.: receita, futebol) | não há padrão textual confiável; fica com a regra 10 do prompt |

## Assumptions

| Assumption | Chosen default | Rationale | Confirmed? |
| --- | --- | --- | --- |
| não chamar o modelo quando a busca não devolve fonte | não adotado | sem limiar, a busca só volta vazia quando a instituição não tem nada indexado; isso não ataca a causa relatada, e cortaria o `transferir` pedido em texto livre e as perguntas de esclarecimento | n |
| oferecer atendente no texto fixo | não oferecer | um atendente também não resolve SQL; o botão "Falar com atendente" continua visível (AD-010), só não é destacado | n |
| a guarda de código vale também para conteúdo legítimo de curso (ex.: aluno de computação pergunta sobre a ementa de Banco de Dados) | a guarda só olha o texto gerado; uma resposta sobre a ementa em prosa passa, e uma que transcreve SQL vira `fora_do_escopo` | o assistente atende secretaria, não conteúdo de disciplina | n |
| texto fixo | "Só consigo ajudar com assuntos da sua vida acadêmica na instituição, como matrícula, documentos, prazos e atendimento. Pergunte sobre um desses assuntos." | diz o que o assistente faz e o próximo passo, no tom de `Textos.SemBase` | n |

**Open questions:** none - all resolved or logged above.

## Observable

| Surface | Decision | Landing |
| --- | --- | --- |
| screen `Assistente` | empty, loading, error, unauthorised | existing - sem mudança; só um tipo novo de mensagem |
| screen `Assistente` | mensagem `fora_do_escopo` | AC 3, AC 4 |
| screen `Assistente` | destructive action confirms | n/a - nada é apagado |
| screen `Assistente` celular 360×780 | layout | n/a - a mensagem usa o mesmo balão de `sem_base`, sem elemento novo |
| screen `Assistente` celular deitado 844×390 | layout | n/a - mesmo balão, sem elemento novo |
| screen `Assistente` teclado aberto | layout | n/a - o campo de mensagem não muda |
| screen `Assistente` toque | alvos | n/a - nenhum controle novo |
| API `POST /api/conversas*` | error shape and codes | existing - sem mudança; `fora_do_escopo` é um `tipo` de resposta, não um erro |
| API `POST /api/conversas*` | versioning, rate limits | n/a - a API não versiona rotas; o limite `mensagens` não muda |
| prompt ao modelo | estrutura e tom | AC 1, AC 2 |

## Sources

- Relato do dono, 25/11/2026: "a ia está respondendo sobre assuntos fora do escopo como consultas sql e etc.."
- AD-012 (verificação de trechos, texto fixo em falha) e AD-015 (provedor e custo)
