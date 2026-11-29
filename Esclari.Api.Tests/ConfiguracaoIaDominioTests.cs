using Esclari.Api.Dados.Ia;

namespace Esclari.Api.Tests;

public class ConfiguracaoIaDominioTests
{
    static readonly DateTime Agora = new(2026, 11, 29, 12, 0, 0, DateTimeKind.Utc);

    [Fact]
    public void Ativar_grava_provedor_e_chave()
    {
        var c = new ConfiguracaoIa();

        c.Ativar("google", "protegida", Agora);

        Assert.Equal(["google", "protegida"], [c.Provedor, c.ChaveProtegida]);
        Assert.Equal(Agora, c.AtualizadaEm);
    }

    [Fact]
    public void VoltarAoPadrao_apaga_a_chave_e_volta_para_openai()
    {
        var c = new ConfiguracaoIa();
        c.Ativar("google", "protegida", Agora);

        c.VoltarAoPadrao(Agora.AddHours(1));

        Assert.Null(c.ChaveProtegida);
        Assert.Equal("openai", c.Provedor);
        Assert.Equal(Agora.AddHours(1), c.AtualizadaEm);
    }
}
