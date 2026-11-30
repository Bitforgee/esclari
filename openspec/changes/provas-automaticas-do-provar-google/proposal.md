# Proposal

## Why

A change `prova-real-do-google` fechou com o AD-092 aceitando sete pontos sem teste automatizado (Verify rodada 3: S1 a S4 e W2). Se alguém mexer num desses pontos, nenhum teste falha. O erro só aparece quando alguém roda `ia provar-google` com a chave do Google. Seis dos sete pontos dá para provar com o `LlmFalso`, sem chamar o Google. Só a W2 (o Google real aceitar o corpo) depende da chave. O AD-092 também atribui o aceite a uma "decisão do usuário" sem dizer que o texto foi escrito pelo agente e aprovado pelo dono.

O que a rodada 3 deixou vivo (falhas injetadas que nenhum teste pegou):

| Ponto | Falha injetada que sobreviveu |
|---|---|
| S1 | separador `\n\n` da mensagem `system` do Google trocado por `""`; a posição das Regras só é conferida por `Contains` |
| S2 | `vetor.Length == Dimensoes` trocado por `> 0`; faixa da norma removida; `chave.Trim()` removido; `<=` trocado por `<` em `PromptMinimo` (a fronteira de 300) |
| S3 | `TaskCanceledException` no chat, nos embeddings e na chave inválida (linha `tempo esgotado`) sem teste |
| S4 | `GEMINI_CHAVE` trocado por `GEMINI_KEY` em `Program.Despachar`; `ia` removido do `ClearProviders` de `Program.Montar` |
| W2 | a prova de que o Google real aceita o corpo é uma execução manual do dono (2026-11-29) que nenhum verificador repetiu |

A W1 da rodada 3 (recusa da chave inválida com 400 e 403) já fechou em `eec6277` (`Chave_invalida_recusada_com_400_401_ou_403_passa`) e fica fora desta change.

## What Changes

- Testes novos que matam cada falha de S1 a S4 da tabela. O comportamento do comando e do chat não muda.
- `Program.Despachar` passa a receber quem lê o ambiente (`Func<string, string?>`). O `Main` passa `Environment.GetEnvironmentVariable`, e o teste passa um leitor falso. Assim o teste prova o nome `GEMINI_CHAVE` sem ler o ambiente do processo e sem a chave real de quem roda a suíte.
- A condição `args is ["instituicao" or "plataforma" or "ia", ..]` de `Program.Montar` vira um método público testável (`Program.SemLogNoTerminal(args)`), usado por `Montar`.
- AD-093 substitui o AD-092: o único risco aceito que sobra é a W2. O texto passa a dizer que foi escrito pelo agente e aprovado pelo dono. O AD-092 fica `superseded by AD-093`.
- O dono roda de novo a prova real depois do último commit, porque `Despachar` muda no caminho real do comando.

## Capabilities

### New Capabilities

Nenhuma.

### Modified Capabilities

- `provedor-de-ia`: o requisito "Prova real do Google" ganha cenários para tempo esgotado, vetor sem norma, chave com espaços, a fronteira de 300 e a leitura da chave da variável `GEMINI_CHAVE`. O requisito "Instruções do sistema no Google" passa a fixar a ordem (Regras, Fontes, Categorias) e o separador (linha em branco).

## Impact

- `Esclari.Api/Program.cs`: assinatura de `Despachar` (parâmetro novo `ambiente`) e o método `SemLogNoTerminal`. Nenhum outro arquivo de produto muda.
- Testes: `CorpoDoProvedorTests`, `ComandoProvarGoogleTests` e `ProgramDespachoTests` (o helper passa a mandar o leitor de ambiente).
- `openspec/decisoes.md`: AD-093 novo e status do AD-092.
- Sem migration, sem rota, sem tela, sem mudança em `web/`.

## Dimensões

- Validação e limites: chave com espaços ao redor (`Trim`), `prompt_tokens` 300 e 301, vetor do Google com 1535 e 1536 posições, vetor zerado (norma 0). Requisito "Prova real do Google".
- Falha parcial: tempo esgotado em um item marca `falha` nesse item, os outros rodam e o código de saída é 1. Requisito "Prova real do Google", cenário "Tempo esgotado".
- Duplicatas: n/a, o comando não grava nada.
- Autorização: n/a, comando de terminal sem usuário. A chave continua fora da saída (cenário "Chave fora da saída", sem mudança).
- Concorrência: o leitor de ambiente injetado evita mexer na variável do processo, que o xUnit compartilha entre classes em paralelo.
- Ciclo de vida dos dados: n/a, nada é persistido.
- Dependência externa: o Google real só na prova manual do dono (W2, AD-093). Os testes usam o `LlmFalso`.
- Transições de estado: n/a.
- Observabilidade: `ClearProviders` para o verbo `ia` (logs de rede fora do terminal), provado por `SemLogNoTerminal`.
