using Esclari.Api.Dados.Ia;

namespace Esclari.Api.Tests;

public class ConfiguracaoIaDominioTests
{
    static readonly DateTime Agora = new(2026, 11, 29, 12, 0, 0, DateTimeKind.Utc);

    [Fact]
    public void Ativar_grava_provedor_chave_e_modelos()
    {
        var c = new ConfiguracaoIa();

        c.Ativar("google", "protegida", "gemini-3.6-flash", "gemini-embedding-001", Agora);

        Assert.Equal(["google", "protegida", "gemini-3.6-flash", "gemini-embedding-001"], [c.Provedor, c.ChaveProtegida, c.Modelo, c.ModeloEmbeddings]);
        Assert.Equal(Agora, c.AtualizadaEm);
    }

    [Fact]
    public void VoltarAoPadrao_apaga_a_chave_e_os_modelos_e_volta_para_openai()
    {
        var c = new ConfiguracaoIa();
        c.Ativar("google", "protegida", "gemini-3.6-flash", "gemini-embedding-001", Agora);

        c.VoltarAoPadrao(Agora.AddHours(1));

        Assert.Null(c.ChaveProtegida);
        Assert.Null(c.Modelo);
        Assert.Null(c.ModeloEmbeddings);
        Assert.Equal("openai", c.Provedor);
        Assert.Equal(Agora.AddHours(1), c.AtualizadaEm);
    }
}
