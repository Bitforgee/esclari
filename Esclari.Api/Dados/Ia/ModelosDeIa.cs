namespace Esclari.Api.Dados.Ia;

public static class ModelosDeIa
{
    public const string PadraoChatOpenAi = "gpt-6-luna";
    public const string PadraoEmbeddingsOpenAi = "text-embedding-3-small";
    public const string PadraoChatGoogle = "gemini-3.1-flash-lite";
    public const string PadraoEmbeddingsGoogle = "gemini-embedding-001";

    public static readonly IReadOnlyList<string> ChatGoogle = [PadraoChatGoogle, "gemini-3.5-flash-lite", "gemini-3.6-flash"];
    public static readonly IReadOnlyList<string> EmbeddingsGoogle = [PadraoEmbeddingsGoogle];

    public static bool ProvedorConhecido(string? provedor) => provedor is ConfiguracaoIa.OpenAi or ConfiguracaoIa.Google;
}
