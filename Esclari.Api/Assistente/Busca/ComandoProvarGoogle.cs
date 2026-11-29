using System.Globalization;
using System.Text.Json;
using System.Text.Json.Nodes;
using Esclari.Api.Assistente.Respostas;

namespace Esclari.Api.Assistente.Busca;

public sealed class ComandoProvarGoogle(Embeddings embeddings, IHttpClientFactory http, TimeProvider relogio, ILogger<ComandoProvarGoogle> log)
{
    public const string Uso = "uso: ia provar-google (lê a chave de GEMINI_CHAVE)";
    const string SemChave = "GEMINI_CHAVE: defina a variável com uma chave de teste do Google";
    const int PromptMinimo = 300;
    const string ChaveInvalida = "chave-invalida-esclari";
    const string PngDe1Pixel = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";
    static readonly CultureInfo Cultura = CultureInfo.InvariantCulture;

    public static async Task<int> Executar(IServiceProvider servicos, string? chave, TextWriter saida, TextWriter erro)
    {
        if (string.IsNullOrWhiteSpace(chave))
        {
            erro.WriteLine(SemChave);
            return 1;
        }
        using var escopo = servicos.CreateScope();
        var comando = ActivatorUtilities.CreateInstance<ComandoProvarGoogle>(escopo.ServiceProvider);
        var config = ProvedorDeIa.Google(chave.Trim());
        var resultados = new[]
        {
            await comando.Chat(config, "chat", JsonValue.Create("Qual o horário da biblioteca?"), true),
            await comando.Chat(config, "chat-imagem", PartesComImagem(), false),
            await comando.Embeddings(config),
            await comando.ChaveRecusada(),
        };
        foreach (var (_, linha) in resultados) saida.WriteLine(linha);
        return resultados.All(r => r.Ok) ? 0 : 1;
    }

    static JsonNode PartesComImagem() => new JsonArray
    {
        JsonSerializer.SerializeToNode(new ParteTexto("text", "O que há nesta imagem?"), MontarPrompt.Json),
        JsonSerializer.SerializeToNode(new ParteImagem("image_url", new UrlDaImagem(PngDe1Pixel)), MontarPrompt.Json),
    };

    async Task<(bool Ok, string Linha)> Chat(ConfigDeIa config, string item, JsonNode usuario, bool conferirPrompt)
    {
        var corpo = MontarPrompt.Corpo(config, [.. MontarPrompt.Sistemas(config, [], []), new MensagemDoProvedor("user", usuario)]);
        var (saida, falha, uso) = await ChamarProvedor.Chamar(http, relogio, log, config, corpo);
        if (falha is null && conferirPrompt && uso.ComCache + uso.SemCache <= PromptMinimo)
            return (false, $"falha {item} {config.Modelo}: prompt não chegou ao modelo (prompt_tokens {uso.ComCache + uso.SemCache})");
        return falha is null
            ? (true, $"ok {item} {config.Modelo}: tipo {saida!.Tipo}")
            : (false, $"falha {item} {config.Modelo}: {falha}");
    }

    async Task<(bool Ok, string Linha)> Embeddings(ConfigDeIa config)
    {
        try
        {
            var vetor = (await embeddings.Gerar(config, ["teste de busca"]))[0];
            var norma = MathF.Sqrt(vetor.Sum(x => x * x));
            return vetor.Length == Busca.Embeddings.Dimensoes && norma is > 0.999f and < 1.001f
                ? (true, $"ok embeddings {config.ModeloEmbeddings}: {vetor.Length} posições, norma {norma.ToString("0.000", Cultura)}")
                : (false, $"falha embeddings {config.ModeloEmbeddings}: {vetor.Length} posições, norma {norma.ToString("0.000", Cultura)}");
        }
        catch (Exception e) when (e is HttpRequestException or TaskCanceledException or InvalidOperationException or JsonException)
        {
            return (false, $"falha embeddings {config.ModeloEmbeddings}: {Motivo(e)}");
        }
    }

    async Task<(bool Ok, string Linha)> ChaveRecusada()
    {
        try
        {
            await embeddings.Gerar(ProvedorDeIa.Google(ChaveInvalida), ["teste"]);
            return (false, "falha chave-invalida: aceita (esperado 400, 401 ou 403)");
        }
        catch (HttpRequestException e) when (e.StatusCode is System.Net.HttpStatusCode.BadRequest or System.Net.HttpStatusCode.Unauthorized or System.Net.HttpStatusCode.Forbidden)
        {
            return (true, $"ok chave-invalida: recusada com {(int)e.StatusCode}");
        }
        catch (Exception e) when (e is HttpRequestException or TaskCanceledException or InvalidOperationException or JsonException)
        {
            return (false, $"falha chave-invalida: {Motivo(e)}");
        }
    }

    static string Motivo(Exception e) => e is TaskCanceledException ? "tempo esgotado" : e.Message;
}
