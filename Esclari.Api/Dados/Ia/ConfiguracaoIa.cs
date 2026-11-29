namespace Esclari.Api.Dados.Ia;

public class ConfiguracaoIa : IDaInstituicao
{
    public const string OpenAi = "openai";
    public const string Google = "google";

    public long Id { get; private set; }
    public long InstituicaoId { get; set; }
    public string Provedor { get; private set; } = OpenAi;
    public string? ChaveProtegida { get; private set; }
    public string? Modelo { get; private set; }
    public string? ModeloEmbeddings { get; private set; }
    public DateTime AtualizadaEm { get; private set; }

    public static ConfiguracaoIa Criar(DateTime agora) => new() { AtualizadaEm = agora };

    public void Ativar(string provedor, string? chaveProtegida, string? modelo, string? modeloEmbeddings, DateTime agora) =>
        (Provedor, ChaveProtegida, Modelo, ModeloEmbeddings, AtualizadaEm) = (provedor, chaveProtegida, modelo, modeloEmbeddings, agora);

    public void VoltarAoPadrao(DateTime agora) => Ativar(OpenAi, null, null, null, agora);
}
