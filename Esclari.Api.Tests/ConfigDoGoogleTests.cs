using Esclari.Api.Assistente.Busca;

namespace Esclari.Api.Tests;

public class ConfigDoGoogleTests
{
    [Fact]
    public void Google_monta_a_config_com_a_url_e_os_modelos_fixos()
    {
        var config = ProvedorDeIa.Google("chave-qualquer");

        Assert.Equal(("google", "https://generativelanguage.googleapis.com/v1beta/openai/", "chave-qualquer", "gemini-3.1-flash-lite", "gemini-embedding-001"),
            (config.Provedor, config.BaseUrl, config.Chave, config.Modelo, config.ModeloEmbeddings));
    }
}
