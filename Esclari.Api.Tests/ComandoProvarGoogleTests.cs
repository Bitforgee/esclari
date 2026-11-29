using System.Net;
using System.Text;
using System.Text.Json;
using Esclari.Api.Assistente.Busca;
using Esclari.Api.Tests.Infra;

namespace Esclari.Api.Tests;

public class ComandoProvarGoogleTests(EsclariFactory f) : IClassFixture<EsclariFactory>
{
    const string Chave = "chave-falsa-teste";

    static readonly string[] QuatroOk =
    [
        "ok chat gemini-3.1-flash-lite: tipo sem_base",
        "ok chat-imagem gemini-3.1-flash-lite: tipo sem_base",
        "ok embeddings gemini-embedding-001: 1536 posições, norma 1.000",
        "ok chave-invalida: recusada com 401",
    ];

    static HttpResponseMessage Status(HttpStatusCode codigo) => new(codigo) { Content = new StringContent("{}", Encoding.UTF8, "application/json") };

    static HttpResponseMessage Curto() => new(HttpStatusCode.OK)
    {
        Content = new StringContent(JsonSerializer.Serialize(new { data = new[] { new { index = 0, embedding = new float[1000] } } }), Encoding.UTF8, "application/json"),
    };

    void Preparar(Func<HttpResponseMessage>? paraBusca = null, Func<HttpResponseMessage>? paraChaveInvalida = null)
    {
        var llm = f.Llm;
        llm.Corpos.Clear();
        llm.Pedidos.Clear();
        llm.CorposEmbeddings.Clear();
        llm.UrisEmbeddings.Clear();
        llm.AutorizacoesEmbeddings.Clear();
        llm.Devolver(new { tipo = "sem_base", texto = "" });
        llm.ResponderEmbeddings = (corpo, _) =>
        {
            var entrada = JsonDocument.Parse(corpo).RootElement.GetProperty("input")[0].GetString()!;
            return Task.FromResult(entrada == "teste de busca"
                ? paraBusca?.Invoke() ?? LlmFalso.RespostaEmbeddings([entrada], google: true)
                : paraChaveInvalida?.Invoke() ?? Status(HttpStatusCode.Unauthorized));
        };
    }

    async Task<(int codigo, string saida, string erro)> Rodar(string? chave = Chave)
    {
        var (saida, erro) = (new StringWriter(), new StringWriter());
        var codigo = await ComandoProvarGoogle.Executar(f.Services, chave, saida, erro);
        return (codigo, saida.ToString(), erro.ToString());
    }

    static string[] Linhas(string texto) => texto.Split('\n', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);

    [Fact]
    public async Task Tudo_aceito_sai_0_com_4_linhas_ok()
    {
        Preparar();

        var (codigo, saida, erro) = await Rodar();

        Assert.Equal((0, ""), (codigo, erro));
        Assert.Equal(QuatroOk, Linhas(saida));
        Assert.Equal(["Bearer chave-falsa-teste", "Bearer chave-invalida-esclari"], f.Llm.AutorizacoesEmbeddings);
    }

    [Fact]
    public async Task Chat_vai_ao_google_com_o_corpo_do_produto()
    {
        Preparar();

        await Rodar();

        Assert.Equal(2, f.Llm.Pedidos.Count);
        Assert.All(f.Llm.Pedidos, p => Assert.Equal(("generativelanguage.googleapis.com", "Bearer chave-falsa-teste"), (p.RequestUri!.Host, p.Headers.Authorization!.ToString())));
        foreach (var texto in f.Llm.Corpos)
        {
            var corpo = JsonDocument.Parse(texto).RootElement;
            Assert.Equal(("gemini-3.1-flash-lite", 2000, "minimal", "json_object"),
                (corpo.GetProperty("model").GetString(), corpo.GetProperty("max_tokens").GetInt32(), corpo.GetProperty("reasoning_effort").GetString(), corpo.GetProperty("response_format").GetProperty("type").GetString()));
            Assert.False(corpo.TryGetProperty("max_completion_tokens", out _));
        }
        var partes = JsonDocument.Parse(f.Llm.Corpos[1]).RootElement.GetProperty("messages").EnumerateArray().Last().GetProperty("content").EnumerateArray().ToList();
        Assert.Equal("image_url", partes[1].GetProperty("type").GetString());
        Assert.StartsWith("data:image/png;base64,", partes[1].GetProperty("image_url").GetProperty("url").GetString());
    }

    [Fact]
    public async Task Chat_recusado_marca_falha_e_segue()
    {
        Preparar();
        f.Llm.Responder = _ => Task.FromResult(Status(HttpStatusCode.BadRequest));

        var (codigo, saida, _) = await Rodar();

        Assert.Equal(1, codigo);
        var linhas = Linhas(saida);
        Assert.Equal("falha chat gemini-3.1-flash-lite: provedor_http_400", linhas[0]);
        Assert.Equal(QuatroOk[2..], linhas[2..]);
        Assert.Equal(2, f.Llm.CorposEmbeddings.Count);
    }

    [Fact]
    public async Task Chat_sem_o_prompt_marca_falha()
    {
        Preparar();
        f.Llm.Responder = _ => Task.FromResult(new HttpResponseMessage(HttpStatusCode.OK)
        {
            Content = new StringContent("{\"choices\":[{\"message\":{\"content\":\"{\\\"tipo\\\":\\\"sem_base\\\",\\\"texto\\\":\\\"\\\"}\"}}],\"usage\":{\"prompt_tokens\":15,\"completion_tokens\":5}}", Encoding.UTF8, "application/json"),
        });

        var (codigo, saida, _) = await Rodar();

        Assert.Equal(1, codigo);
        var linhas = Linhas(saida);
        Assert.Equal("falha chat gemini-3.1-flash-lite: prompt não chegou ao modelo (prompt_tokens 15)", linhas[0]);
        Assert.Equal(QuatroOk[1..], linhas[1..]);
    }

    [Fact]
    public async Task Embeddings_curtos_marcam_falha()
    {
        Preparar(paraBusca: Curto);

        var (codigo, saida, _) = await Rodar();

        Assert.Equal(1, codigo);
        Assert.StartsWith("falha embeddings", Linhas(saida)[2]);
    }

    [Fact]
    public async Task Chave_invalida_aceita_marca_falha()
    {
        Preparar(paraChaveInvalida: () => LlmFalso.RespostaEmbeddings(["teste"], google: true));

        var (codigo, saida, _) = await Rodar();

        Assert.Equal(1, codigo);
        Assert.Equal("falha chave-invalida: aceita (esperado 400, 401 ou 403)", Linhas(saida)[3]);
    }

    [Theory]
    [InlineData(HttpStatusCode.BadRequest)]
    [InlineData(HttpStatusCode.Unauthorized)]
    [InlineData(HttpStatusCode.Forbidden)]
    public async Task Chave_invalida_recusada_com_400_401_ou_403_passa(HttpStatusCode status)
    {
        Preparar(paraChaveInvalida: () => Status(status));

        var (codigo, saida, erro) = await Rodar();

        Assert.Equal((0, ""), (codigo, erro));
        Assert.Equal($"ok chave-invalida: recusada com {(int)status}", Linhas(saida)[3]);
    }

    [Theory]
    [InlineData(HttpStatusCode.NotFound)]
    [InlineData(HttpStatusCode.InternalServerError)]
    [InlineData(HttpStatusCode.ServiceUnavailable)]
    public async Task Chave_invalida_com_outro_status_marca_falha(HttpStatusCode status)
    {
        Preparar(paraChaveInvalida: () => Status(status));

        var (codigo, saida, _) = await Rodar();

        Assert.Equal(1, codigo);
        Assert.StartsWith("falha chave-invalida", Linhas(saida)[3]);
        Assert.Equal(QuatroOk[..3], Linhas(saida)[..3]);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   ")]
    public async Task Sem_chave_sai_1_sem_chamar_o_google(string? chave)
    {
        Preparar();

        var (codigo, saida, erro) = await Rodar(chave);

        Assert.Equal((1, ""), (codigo, saida));
        Assert.Equal("GEMINI_CHAVE: defina a variável com uma chave de teste do Google", erro.Trim());
        Assert.Empty(f.Llm.Pedidos);
        Assert.Empty(f.Llm.CorposEmbeddings);
    }

    [Fact]
    public async Task Chave_nunca_aparece_na_saida_nem_no_log()
    {
        Preparar();
        var (_, saidaOk, erroOk) = await Rodar();
        Preparar();
        f.Llm.Responder = _ => Task.FromResult(Status(HttpStatusCode.BadRequest));
        var (_, saida400, erro400) = await Rodar();

        Assert.DoesNotContain(Chave, saidaOk + erroOk + saida400 + erro400);
        Assert.DoesNotContain(f.Logs.Entradas, l => l.Mensagem.Contains(Chave) || l.Campos.Values.Any(v => v?.ToString()?.Contains(Chave) == true));
    }
}
