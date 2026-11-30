using Esclari.Api.Assistente.Busca;
using Esclari.Api.Assistente.Respostas;

namespace Esclari.Api.Tests;

public class CorpoDoProvedorTests
{
    [Fact]
    public void Corpo_com_google_usa_2000_minimal_e_json_object()
    {
        var corpo = MontarPrompt.Corpo(ProvedorDeIa.Google("k"), []);

        Assert.Equal((2000, "minimal", "json_object"), (corpo.MaximoDeTokens, corpo.EsforcoDeRaciocinio, corpo.FormatoDaResposta.Tipo));
    }

    [Fact]
    public void Corpo_com_openai_usa_800_e_none()
    {
        var corpo = MontarPrompt.Corpo(new ConfigDeIa("openai", "https://api.openai.com/v1/", "k", "gpt-6-luna", "text-embedding-3-small"), []);

        Assert.Equal((800, "none", "json_object"), (corpo.MaximoDeTokens, corpo.EsforcoDeRaciocinio, corpo.FormatoDaResposta.Tipo));
    }

    [Fact]
    public void Google_junta_o_prompt_numa_unica_mensagem_system()
    {
        var corpo = MontarPrompt.Corpo(ProvedorDeIa.Google("k"), [.. MontarPrompt.Sistemas(ProvedorDeIa.Google("k"), [], []), new MensagemDoProvedor("user", System.Text.Json.Nodes.JsonValue.Create("oi"))]);

        Assert.Equal(["system", "user"], corpo.Mensagens.Select(m => m.Papel));
        var sistema = corpo.Mensagens[0].Conteudo.GetValue<string>();
        Assert.Contains("Você é o assistente de atendimento", sistema);
        Assert.Contains("Fontes (JSON):", sistema);
        Assert.Contains("Categorias (JSON):", sistema);
        Assert.True(sistema.IndexOf("Fontes (JSON):", StringComparison.Ordinal) < sistema.IndexOf("Categorias (JSON):", StringComparison.Ordinal));
    }

    [Fact]
    public void Openai_mantem_tres_mensagens_system()
    {
        var config = new ConfigDeIa("openai", "https://api.openai.com/v1/", "k", "gpt-6-luna", "text-embedding-3-small");

        var mensagens = MontarPrompt.Sistemas(config, [], []);

        Assert.Equal(["system", "system", "system"], mensagens.Select(m => m.Papel));
    }

    [Fact]
    public void Google_e_as_tres_da_openai_unidas_por_linha_em_branco()
    {
        var fontes = new[] { new Esclari.Api.Conhecimento.Fonte(7, "Boleto", "Pague até o dia 10.", ["https://exemplo.edu.br/boleto"], 0.1, null) };
        var categorias = new[] { new CategoriaDoPrompt(3, "Financeiro") };
        var openai = new ConfigDeIa("openai", "https://api.openai.com/v1/", "k", "gpt-6-luna", "text-embedding-3-small");

        var google = MontarPrompt.Sistemas(ProvedorDeIa.Google("k"), fontes, categorias);
        var tres = MontarPrompt.Sistemas(openai, fontes, categorias);

        Assert.Single(google);
        Assert.Equal(string.Join("\n\n", tres.Select(m => m.Conteudo.GetValue<string>())), google[0].Conteudo.GetValue<string>());
    }
}
