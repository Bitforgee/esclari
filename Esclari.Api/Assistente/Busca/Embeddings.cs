using System.Text.Json;
using System.Text.Json.Serialization;

namespace Esclari.Api.Assistente.Busca;

public class Embeddings(IHttpClientFactory http, TimeProvider relogio)
{
    public const int Dimensoes = 1536;
    public const int Lote = 100;
    public static readonly TimeSpan TempoLimite = TimeSpan.FromSeconds(20);

    record Item(int Index, float[] Embedding);
    record Resposta(List<Item> Data);

    record Pedido(string Model, IReadOnlyList<string> Input, [property: JsonPropertyName("encoding_format")] string EncodingFormat);

    public async Task<List<float[]>> Gerar(ConfigDeIa config, IReadOnlyList<string> textos)
    {
        using var limite = new CancellationTokenSource(TempoLimite, relogio);
        using var req = new HttpRequestMessage(HttpMethod.Post, new Uri(new Uri(config.BaseUrl), "embeddings"))
        {
            Content = JsonContent.Create(new Pedido(config.ModeloEmbeddings, textos, "float")),
        };
        if (config.Chave is { Length: > 0 } chave) req.Headers.Authorization = new("Bearer", chave);
        using var resp = await http.CreateClient("llm").SendAsync(req, limite.Token);
        resp.EnsureSuccessStatusCode();
        var corpo = await resp.Content.ReadFromJsonAsync<Resposta>(JsonSerializerOptions.Web, limite.Token)
            ?? throw new JsonException("resposta de embeddings vazia");
        if (corpo.Data.Count != textos.Count || corpo.Data.Any(d => !TamanhoAceito(d.Embedding.Length, config)))
            throw new JsonException("resposta de embeddings fora do formato");
        return corpo.Data.OrderBy(d => d.Index).Select(d => Ajustar(d.Embedding, config)).ToList();
    }

    static bool TamanhoAceito(int tamanho, ConfigDeIa config) => config.EhGoogle ? tamanho >= Dimensoes : tamanho == Dimensoes;

    static float[] Ajustar(float[] vetor, ConfigDeIa config)
    {
        if (!config.EhGoogle) return vetor;
        var corte = vetor[..Dimensoes];
        var norma = MathF.Sqrt(corte.Sum(x => x * x));
        return norma == 0 ? corte : [.. corte.Select(x => x / norma)];
    }
}

