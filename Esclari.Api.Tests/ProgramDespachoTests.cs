using Esclari.Api.Tests.Infra;

namespace Esclari.Api.Tests;

public class ProgramDespachoTests(EsclariFactory f) : IClassFixture<EsclariFactory>
{
    const string UsoInstituicao = "uso: instituicao criar --slug --nome --fuso --admin-cpf --admin-nome --admin-email | instituicao carga --slug --arquivo | instituicao avaliar-busca --slug --arquivo";

    async Task<(int? codigo, string saida, string erro, int servicosPedidos)> Despachar(params string[] args)
    {
        var (saida, erro, pedidos) = (new StringWriter(), new StringWriter(), 0);
        var tarefa = Program.Despachar(args, () => { pedidos++; return f.Services; }, _ => null, saida, erro);
        return (tarefa is null ? null : await tarefa, saida.ToString(), erro.ToString(), pedidos);
    }

    [Fact]
    public async Task Push_chaves_imprime_o_par_sem_pedir_servicos()
    {
        var (codigo, saida, erro, pedidos) = await Despachar("push", "chaves");

        Assert.Equal((0, "", 0), (codigo, erro, pedidos));
        Assert.StartsWith("PUSH_CHAVE_PUBLICA=", saida);
        Assert.Contains("PUSH_CHAVE_PRIVADA=", saida);
    }

    [Fact]
    public async Task Push_com_argumento_desconhecido_sai_1_com_o_uso_do_push()
    {
        var (codigo, saida, erro, pedidos) = await Despachar("push", "outra");

        Assert.Equal((1, "", "uso: push chaves", 0), (codigo, saida, erro.Trim(), pedidos));
    }

    [Theory]
    [InlineData("instituicao")]
    [InlineData("instituicao", "desconhecido")]
    [InlineData("instituicao", "desconhecido", "--slug", "x")]
    public async Task Instituicao_desconhecida_sai_1_com_o_uso_da_base(params string[] args)
    {
        var (codigo, saida, erro, pedidos) = await Despachar(args);

        Assert.Equal((1, "", UsoInstituicao, 1), (codigo, saida, erro.Trim(), pedidos));
    }

    [Fact]
    public async Task Instituicao_avaliar_busca_chega_ao_comando_de_avaliacao()
    {
        var (codigo, saida, erro, pedidos) = await Despachar("instituicao", "avaliar-busca", "--slug", "nao-existe-" + Guid.NewGuid().ToString("N"), "--arquivo", "x.json");

        Assert.Equal((1, "", 1), (codigo, saida, pedidos));
        Assert.StartsWith("--slug: instituição \"nao-existe-", erro);
        Assert.DoesNotContain("uso:", erro);
    }

    [Fact]
    public async Task Instituicao_criar_entrega_o_resto_dos_argumentos_e_cria()
    {
        var slug = "despacho-" + Guid.NewGuid().ToString("N")[..8];
        var (codigo, saida, erro, pedidos) = await Despachar("instituicao", "criar", "--slug", slug, "--nome", "Faculdade Teste", "--fuso", "America/Cuiaba",
            "--admin-cpf", Semente.NovoCpf(), "--admin-nome", "Coordenadora", "--admin-email", "admin@teste.edu.br");

        Assert.Equal((0, "", 1), (codigo, erro, pedidos));
        Assert.StartsWith($"Instituição {slug} criada.", saida);
        Assert.DoesNotContain("uso:", saida);
    }

    [Theory]
    [InlineData("carga", "--arquivo", "x.json")]
    public async Task Instituicao_carga_entrega_o_resto_dos_argumentos(params string[] verboEOpcoes)
    {
        var slug = "nao-existe-" + Guid.NewGuid().ToString("N");
        var (codigo, saida, erro, pedidos) = await Despachar(["instituicao", verboEOpcoes[0], "--slug", slug, .. verboEOpcoes[1..]]);

        Assert.Equal((1, "", 1), (codigo, saida, pedidos));
        Assert.StartsWith($"--slug: instituição \"{slug}\"", erro);
        Assert.DoesNotContain("uso:", erro);
    }

    [Theory]
    [InlineData("ia")]
    [InlineData("ia", "outro")]
    [InlineData("ia", "provar-google", "extra")]
    public async Task Ia_desconhecido_sai_1_com_o_uso_da_ia(params string[] args)
    {
        var (codigo, saida, erro, pedidos) = await Despachar(args);

        Assert.Equal((1, "", "uso: ia provar-google (lê a chave de GEMINI_CHAVE)", 0), (codigo, saida, erro.Trim(), pedidos));
    }

    [Theory]
    [InlineData]
    [InlineData("--urls", "http://localhost:0")]
    [InlineData("pushx", "chaves")]
    [InlineData("Instituicao", "criar")]
    public async Task Sem_comando_nao_despacha_e_nao_pede_servicos(params string[] args)
    {
        var (codigo, saida, erro, pedidos) = await Despachar(args);

        Assert.Equal((null, "", "", 0), (codigo, saida, erro, pedidos));
    }

    [Fact]
    public async Task Ia_provar_google_le_a_chave_de_GEMINI_CHAVE()
    {
        f.Llm.Corpos.Clear();
        f.Llm.Pedidos.Clear();
        f.Llm.CorposEmbeddings.Clear();
        f.Llm.UrisEmbeddings.Clear();
        f.Llm.AutorizacoesEmbeddings.Clear();
        f.Llm.Devolver(new { tipo = "sem_base", texto = "" });
        f.Llm.ResponderEmbeddings = (corpo, _) =>
        {
            var entrada = System.Text.Json.JsonDocument.Parse(corpo).RootElement.GetProperty("input")[0].GetString()!;
            return Task.FromResult(entrada == "teste de busca"
                ? LlmFalso.RespostaEmbeddings([entrada], google: true)
                : new System.Net.Http.HttpResponseMessage(System.Net.HttpStatusCode.Unauthorized) { Content = new StringContent("{}") });
        };
        var (saida, erro, nomes) = (new StringWriter(), new StringWriter(), new List<string>());

        var codigo = await Program.Despachar(["ia", "provar-google"], () => f.Services, nome => { nomes.Add(nome); return nome == "GEMINI_CHAVE" ? "chave-do-ambiente" : null; }, saida, erro)!;

        Assert.Equal(0, codigo);
        Assert.Equal(["GEMINI_CHAVE"], nomes);
        Assert.Equal(
        [
            "ok chat gemini-3.1-flash-lite: tipo sem_base",
            "ok chat-imagem gemini-3.1-flash-lite: tipo sem_base",
            "ok embeddings gemini-embedding-001: 1536 posições, norma 1.000",
            "ok chave-invalida: recusada com 401",
        ], saida.ToString().Split('\n', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries));
        Assert.Equal("Bearer chave-do-ambiente", f.Llm.AutorizacoesEmbeddings[0]);
        Assert.DoesNotContain("chave-do-ambiente", saida.ToString() + erro.ToString());
    }

    [Theory]
    [InlineData(true, "ia", "provar-google")]
    [InlineData(true, "ia")]
    [InlineData(true, "instituicao", "criar")]
    [InlineData(true, "plataforma")]
    [InlineData(false)]
    [InlineData(false, "push", "chaves")]
    [InlineData(false, "--urls", "http://localhost:0")]
    [InlineData(false, "Ia")]
    public void Sem_log_no_terminal_so_para_comandos_com_servicos(bool esperado, params string[] args)
    {
        Assert.Equal(esperado, Program.SemLogNoTerminal(args));
    }
}
