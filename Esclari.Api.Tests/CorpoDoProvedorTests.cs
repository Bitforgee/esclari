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

    const string Regra7 = """
        7. Em "categoriaId", sugira a categoria do assunto entre as categorias abaixo, usando o nome, a descrição e os exemplos de cada uma. Em "alternativas", ponha até 2 ids de outras categorias que também podem ser o assunto, da mais provável para a menos provável; se não houver dúvida, devolva []. Em "resumo", resuma o caso em uma frase para o atendente, sem dados pessoais.
        """;

    const string ExemploDeJson = """
        Devolva apenas um objeto JSON: {"tipo":"resposta"|"pergunta"|"sem_base"|"transferir"|"fora_do_escopo","texto":"...","fonteIds":[12],"trechos":[{"fonteId":12,"texto":"..."}],"categoriaId":3,"alternativas":[],"resumo":"..."}
        """;

    [Fact]
    public void Regras_pedem_alternativas_com_o_literal()
    {
        var linhas = MontarPrompt.Sistemas(new ConfigDeIa("openai", "https://api.openai.com/v1/", "k", "gpt-6-luna", "text-embedding-3-small"), [], [])[0]
            .Conteudo.GetValue<string>().ReplaceLineEndings("\n").Split('\n');

        Assert.Equal(Regra7, Assert.Single(linhas, l => l.StartsWith("7. ")));
        Assert.Equal(ExemploDeJson, linhas[^1]);
    }

    [Fact]
    public void Categorias_levam_descricao_e_exemplos_so_quando_ha()
    {
        var categorias = new[]
        {
            new CategoriaDoPrompt(7, "Trancamento", "Pedidos para trancar ou destrancar o curso", ["quero trancar o curso"]),
            new CategoriaDoPrompt(8, "Financeiro"),
        };

        var texto = MontarPrompt.Sistemas(new ConfigDeIa("openai", "https://api.openai.com/v1/", "k", "gpt-6-luna", "text-embedding-3-small"), [], categorias)[2]
            .Conteudo.GetValue<string>();

        Assert.Equal(
            """
            Categorias (JSON):
            [{"id":7,"nome":"Trancamento","descricao":"Pedidos para trancar ou destrancar o curso","exemplos":["quero trancar o curso"]},{"id":8,"nome":"Financeiro"}]
            """.ReplaceLineEndings("\n"),
            texto);
    }
}
