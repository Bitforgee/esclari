# Design

## Context

Motivo em `proposal.md` (Why). Estado observado em `bbca843..9d531f1`:

- `MontarPrompt.Sistemas(config, fontes, categorias)` monta três textos (Regras, `Fontes (JSON):\n…`, `Categorias (JSON):\n…`). Com o Google une os três com `string.Join("\n\n", textos)` numa mensagem `system`; com a OpenAI devolve três mensagens. `CorpoDoProvedorTests.Google_junta_o_prompt_numa_unica_mensagem_system` usa listas vazias e confere só `Contains` e a ordem Fontes antes de Categorias.
- `ComandoProvarGoogle.Executar(servicos, chave, saida, erro)` faz `ProvedorDeIa.Google(chave.Trim())`. O chat falha se `ComCache + SemCache <= 300` (`PromptMinimo`). Os embeddings falham se `vetor.Length != 1536` ou se a norma sai de `(0.999, 1.001)`. `Motivo(e)` devolve `tempo esgotado` para `TaskCanceledException`.
- `Embeddings.Gerar` com o Google aceita vetores com 1536 posições ou mais (`TamanhoAceito`), corta em 1536 e normaliza, a não ser que a norma seja 0 (`Ajustar`). Abaixo de 1536 lança `JsonException("resposta de embeddings fora do formato")`. Por isso o teste `Embeddings_curtos_marcam_falha` (1000 zeros) cai no `catch` e nunca chega às checagens do próprio comando. Nenhum teste usa 1535 ou exatamente 1536 com o Google.
- `ChamarProvedor.Chamar` captura `OperationCanceledException` e devolve a falha `provedor_tempo_esgotado`.
- `Program.Despachar(args, servicos, saida, erro)` lê `Environment.GetEnvironmentVariable("GEMINI_CHAVE")` no braço `["ia", "provar-google"]`. `Program.Montar` (privado, sobe a API inteira e aplica migrations) faz `ClearProviders` quando `args is ["instituicao" or "plataforma" or "ia", ..]`.
- O `LlmFalso` (`Esclari.Api.Tests/Infra/EsclariFactory.cs`) tem `Responder` (chat, `Func<CancellationToken, Task<HttpResponseMessage>>`) e `ResponderEmbeddings` (`Func<string, CancellationToken, Task<HttpResponseMessage>>`). Os dois podem devolver `Task.FromException(new TaskCanceledException())`.

## Goals / Non-Goals

**Goals:**
- Cada falha que sobreviveu na rodada 3 (tabela do `proposal.md`) passa a quebrar ao menos um teste.
- Nenhum teste lê o ambiente do processo nem chama o Google real.

**Non-Goals:**
- Mudar o que o comando imprime ou o corpo do chat.
- Tirar a checagem `vetor.Length == Dimensoes` do comando. Ela é redundante (ver Decisão 3), mas removê-la é mudança de código que ninguém pediu.
- Automatizar a W2. A chave não entra no repositório nem no CI (AD-091).

## Decisions

1. **S1 por igualdade com a OpenAI, não com o texto das Regras.** O teste monta `Sistemas` com uma fonte e uma categoria, uma vez com o Google e outra com a OpenAI, e afirma: o conteúdo da `system` do Google é igual a `string.Join("\n\n", <os três conteúdos da OpenAI>)`. Uma asserção pega o separador e a ordem (Regras primeiro) sem expor a constante privada `Regras`. A ordem da OpenAI já é fixada por `LlmRequisicaoTests.Parametros_e_ordem_do_prompt`. Rejeitado: copiar as Regras para o teste. Seria um segundo lugar para manter o texto, e qualquer ajuste de redação quebraria o teste sem ser regressão.
2. **S4, nome da variável: injetar o leitor de ambiente em `Despachar`.** A assinatura vira `Despachar(string[] args, Func<IServiceProvider> servicos, Func<string, string?> ambiente, TextWriter saida, TextWriter erro)`. O `Main` passa `Environment.GetEnvironmentVariable`. O teste passa um leitor que devolve `chave-do-ambiente` só para `"GEMINI_CHAVE"` e guarda os nomes pedidos. Isso **reverte** a regra do design arquivado de `prova-real-do-google` (Decisão 2 e a prova da tarefa 2.6: "nenhum teste chama `Despachar` com `["ia", "provar-google"]` sozinho"). Aquela regra existia porque o caminho lia o ambiente do processo: com `GEMINI_CHAVE` definida, a chave real de quem roda a suíte entraria no teste. Com o leitor injetado, o teste nunca lê o ambiente e o cliente `llm` é o `LlmFalso`, então nenhuma chamada sai da máquina. Rejeitado: `Environment.SetEnvironmentVariable` no teste. A variável é global no processo, e o xUnit roda classes em paralelo. Rejeitado: ler por `IConfiguration`. Abriria outra porta de configuração de IA além de `ProvedorDeIa` (AD-089).
3. **S2, as checagens de 1536 posições ficam em `Embeddings.Gerar`.** Com o Google, `Gerar` só devolve vetores de exatamente 1536 posições (lança abaixo disso, corta acima). Então a falha "afrouxar a checagem de 1536 posições" que importa é em `TamanhoAceito`: os testes usam 1535 (falha) e exatamente 1536 (ok) pelo comando. A troca `vetor.Length == Dimensoes` → `> 0` dentro do comando é **mutante equivalente**: nenhuma entrada chega ali com outro tamanho. Também é equivalente apertar a faixa da norma para valores ainda em volta de 1, porque `Ajustar` sempre normaliza um vetor não nulo. O Verify não deve contar esses dois como sobreviventes. A faixa da norma só é alcançável com o vetor zerado (`Ajustar` devolve o corte sem dividir), e é isso que o teste usa.
4. **S4, `ClearProviders`: extrair a condição.** `public static bool SemLogNoTerminal(string[] args) => args is ["instituicao" or "plataforma" or "ia", ..];` e `Montar` passa a usá-la. Testar `Montar` direto subiria a API inteira e aplicaria as migrations para conferir uma condição. Rejeitado: aceitar o risco, como antes. O teste custa poucas linhas e mata a falha "tirar `ia`".
5. **W2 continua risco aceito, em AD novo.** AD-093 substitui o AD-092 (convenção do arquivo: o antigo fica com status `superseded by AD-093`, sem reescrever o texto). O AD-093 lista só a W2 e diz quem escreveu e quem aprovou.

## Flow

1. `dotnet run --project Esclari.Api -- ia provar-google` → `Main` chama `Despachar(args, () => Montar(args).Services, Environment.GetEnvironmentVariable, Terminal.Saida, Terminal.Erro)`.
2. O braço `["ia", "provar-google"]` chama `ComandoProvarGoogle.Executar(servicos(), ambiente("GEMINI_CHAVE"), saida, erro)`.
3. `Montar(args)` chama `SemLogNoTerminal(args)` e, se verdadeiro, `builder.Logging.ClearProviders()`.
4. O resto do comando não muda.

## Impact

- `Esclari.Api/Program.cs`: parâmetro `ambiente` em `Despachar`, método `SemLogNoTerminal`, chamada nova em `Main` e `Montar`.
- `Esclari.Api.Tests/ProgramDespachoTests.cs`: o helper `Despachar` passa um leitor de ambiente (por padrão, devolve `null` para tudo).
- `Esclari.Api.Tests/CorpoDoProvedorTests.cs` e `Esclari.Api.Tests/ComandoProvarGoogleTests.cs`: testes novos.
- `openspec/decisoes.md`: AD-093 e status do AD-092.
- Complexidade ciclomática de `Despachar` não muda (mesmos braços); CA1502 sem aviso novo.

## Relations

- AD-089 (IA por instituição; só `ProvedorDeIa` lê `Llm:*`): mantido, a chave do comando continua fora de `IConfiguration`.
- AD-091 (prova real só pelo comando manual): mantido.
- AD-092: substituído pelo AD-093.
- Design arquivado `2026-11-29-prova-real-do-google`, Decisão 2 e tarefa 2.6: a regra "nenhum teste passa por `Despachar` com `provar-google` sozinho" é revertida pela Decisão 2 acima. O arquivo arquivado não é editado.

## Surface

- **Comando** `ia provar-google`: mesma entrada (`GEMINI_CHAVE`), mesma saída, mesmos códigos.
- **API pública de teste** (`Program`, classe pública):
  - `Despachar(string[] args, Func<IServiceProvider> servicos, Func<string, string?> ambiente, TextWriter saida, TextWriter erro) → Task<int>?`
  - `SemLogNoTerminal(string[] args) → bool`
- Sem rota HTTP, sem status novo.

## Landing

**Assinatura de `Despachar`** (contrato usado pelos testes e pelo `Main`):

```csharp
public static Task<int>? Despachar(string[] args, Func<IServiceProvider> servicos, Func<string, string?> ambiente, TextWriter saida, TextWriter erro)
```

Rejeitado: um parâmetro opcional `ambiente = null` com fallback para `Environment.GetEnvironmentVariable`. Um teste que esquecesse o argumento voltaria a ler o ambiente do processo, exatamente o risco da Decisão 2.

**AD-093** (em inglês, como os demais), linha nova na tabela de `openspec/decisoes.md`:

`| AD-093 | The only accepted risk left from \`prova-real-do-google\` is that Google's real endpoint accepting the request body (task 3.1) is proven only by the owner's manual run of \`ia provar-google\`; no independent verifier can re-run it because the key never enters the repo or CI (AD-091). The \`\n\n\` separator and prompt order, the embedding checks, the key \`Trim\`, the 300-token boundary, timeouts, the \`GEMINI_CHAVE\` name and \`ClearProviders\` for \`ia\` are now covered by automated tests (\`provas-automaticas-do-provar-google\`). Reopen if the command runs in CI or the Google prompt format changes | Text written by the agent and approved by the owner on 2026-11-29; supersedes AD-092, which said "user decision" without naming the author | active | 2026-11-29 |`

O AD-092 muda só a coluna Status: `superseded by AD-093`.

Rejeitado: reescrever o AD-092 no lugar. O arquivo guarda o histórico das decisões, e as demais substituições seguem esse padrão (AD-006, AD-007, AD-011).

## Risks / Trade-offs

- [O `Despachar` muda no caminho real do comando, e só a prova manual mostra que o Google real continua aceitando] → tarefa do dono: rodar a prova real depois do último commit e colar a saída em `verification.md` (4 linhas `ok`, exit 0).
- [Os mutantes equivalentes da Decisão 3 aparecem como sobreviventes no Verify] → a Decisão 3 e a tarefa 2.3 explicam por que são equivalentes. O Verify registra e não reprova por eles.
- [O teste de `Despachar` com `["ia", "provar-google"]` dispara o comando completo] → usa `f.Services` (cliente `llm` = `LlmFalso`) e o leitor falso. A chave `chave-do-ambiente` é falsa e o teste confere que ela não aparece na saída.
