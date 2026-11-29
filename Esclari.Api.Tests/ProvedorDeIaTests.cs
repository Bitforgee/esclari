using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using Esclari.Api.Assistente.Busca;
using Esclari.Api.Conhecimento;
using Esclari.Api.Dados;
using Esclari.Api.Dados.Ia;
using Esclari.Api.Tests.Infra;

namespace Esclari.Api.Tests;

public class ProvedorDeIaTests(EsclariFactory f) : IClassFixture<EsclariFactory>
{
    const string BaseGoogle = "https://generativelanguage.googleapis.com/v1beta/openai/";
    static readonly DateOnly Hoje = new(2026, 11, 29);

    Agendador Agendador => f.Services.GetRequiredService<Agendador>();
    ProvedorDeIa Provedor => f.Services.GetRequiredService<ProvedorDeIa>();

    static ProvedorDeIa SemConfiguracao() => new(new ConfigurationBuilder().Build(), new EphemeralDataProtectionProvider());

    [Fact]
    public async Task Sem_linha_devolve_o_padrao_da_plataforma()
    {
        var provedor = SemConfiguracao();

        var config = provedor.De(null);

        Assert.Equal(("openai", "https://api.openai.com/v1/", "gpt-6-luna", "text-embedding-3-small"), (config.Provedor, config.BaseUrl, config.Modelo, config.ModeloEmbeddings));
        Assert.Null(config.Chave);
        await Task.CompletedTask;
    }

    [Fact]
    public void Com_google_devolve_a_base_do_google_o_modelo_escolhido_e_a_chave_decifrada()
    {
        var provedor = SemConfiguracao();
        var linha = new ConfiguracaoIa();
        linha.Ativar("google", provedor.Proteger("chave-da-instituicao"), "gemini-3.6-flash", null, new DateTime(2026, 11, 29, 12, 0, 0, DateTimeKind.Utc));

        var config = provedor.De(linha);

        Assert.Equal(("google", BaseGoogle, "chave-da-instituicao", "gemini-3.6-flash", "gemini-embedding-001"), (config.Provedor, config.BaseUrl, config.Chave, config.Modelo, config.ModeloEmbeddings));
        Assert.DoesNotContain("chave-da-instituicao", linha.ChaveProtegida);
    }

    async Task AtivarGoogle(Instituicao i, string chave = "chave-da-univag", string? modelo = null)
    {
        await f.Db(i.Id, async db =>
        {
            var linha = new ConfiguracaoIa();
            linha.Ativar("google", Provedor.Proteger(chave), modelo, null, new DateTime(2026, 11, 29, 12, 0, 0, DateTimeKind.Utc));
            db.ConfiguracoesIa.Add(linha);
            await db.SaveChangesAsync();
        });
    }

    async Task ZerarVetores(Instituicao i) =>
        await f.Db(i.Id, db => db.TrechosFonte.ExecuteUpdateAsync(s => s.SetProperty(t => t.Embedding, (Pgvector.Vector?)null).SetProperty(t => t.EmbeddingProvedor, (string?)null)));

    [Fact]
    public async Task Pergunta_com_google_usa_url_chave_e_corpo_do_google()
    {
        var c = await Cenario.Criar(f);
        await AtivarGoogle(c.Instituicao);
        await ZerarVetores(c.Instituicao);
        var antesEmbeddings = f.Llm.CorposEmbeddings.Count;

        await Agendador.Executar();

        var pedidosDeEmbeddings = f.Llm.CorposEmbeddings.Skip(antesEmbeddings).Select(corpo => JsonDocument.Parse(corpo).RootElement).ToList();
        Assert.NotEmpty(pedidosDeEmbeddings);
        Assert.All(pedidosDeEmbeddings, p =>
        {
            Assert.Equal("gemini-embedding-001", p.GetProperty("model").GetString());
            Assert.False(p.TryGetProperty("dimensions", out _));
        });
        Assert.All(f.Llm.UrisEmbeddings.Skip(antesEmbeddings), u => Assert.Equal(BaseGoogle + "embeddings", u.ToString()));
        Assert.All(f.Llm.AutorizacoesEmbeddings.Skip(antesEmbeddings), a => Assert.Equal("Bearer chave-da-univag", a));
        var trechos = await f.Db(c.Instituicao.Id, db => db.TrechosFonte.ToListAsync());
        Assert.All(trechos, t =>
        {
            Assert.Equal("google", t.EmbeddingProvedor);
            var vetor = t.Embedding!.ToArray();
            Assert.Equal(1536, vetor.Length);
            Assert.Equal(1.0, Math.Sqrt(vetor.Sum(x => (double)x * x)), 3);
        });

        f.Llm.Devolver(c.RespostaBoletoValida());
        var (_, resposta) = await c.Primeira("onde emito o boleto do semestre?");

        Assert.Equal("resposta", resposta.GetProperty("tipo").GetString());
        var pedido = f.Llm.Pedidos[^1];
        Assert.Equal(BaseGoogle + "chat/completions", pedido.RequestUri!.ToString());
        Assert.Equal("Bearer chave-da-univag", pedido.Headers.Authorization!.ToString());
        var corpo = f.Llm.UltimoCorpo;
        Assert.Equal("gemini-3.1-flash-lite", corpo.GetProperty("model").GetString());
        Assert.Equal("minimal", corpo.GetProperty("reasoning_effort").GetString());
        Assert.True(corpo.GetProperty("max_tokens").GetInt32() >= 800);
        Assert.False(corpo.TryGetProperty("max_completion_tokens", out _));
        Assert.Equal("json_object", corpo.GetProperty("response_format").GetProperty("type").GetString());
    }

    [Fact]
    public async Task Instituicoes_nao_se_misturam()
    {
        var a = await Cenario.Criar(f);
        var b = await Cenario.Criar(f);
        await AtivarGoogle(a.Instituicao);
        await ZerarVetores(a.Instituicao);
        await Agendador.Executar();
        f.Llm.Devolver(b.RespostaBoletoValida());
        var pedidos = f.Llm.Pedidos.Count;
        var embeddings = f.Llm.UrisEmbeddings.Count;

        await b.Primeira("onde emito o boleto do semestre?");

        Assert.Equal("https://llm.teste/v1/chat/completions", f.Llm.Pedidos[pedidos].RequestUri!.ToString());
        Assert.Equal("Bearer chave-teste", f.Llm.Pedidos[pedidos].Headers.Authorization!.ToString());
        Assert.Equal("https://llm.teste/v1/embeddings", f.Llm.UrisEmbeddings[embeddings].ToString());
        Assert.Equal("Bearer chave-teste", f.Llm.AutorizacoesEmbeddings[embeddings]);
        var corpo = f.Llm.UltimoCorpo;
        Assert.Equal("gpt-6-luna", corpo.GetProperty("model").GetString());
        Assert.Equal(800, corpo.GetProperty("max_completion_tokens").GetInt32());
        Assert.Equal("none", corpo.GetProperty("reasoning_effort").GetString());
    }

    [Fact]
    public async Task Busca_ignora_vetores_de_outro_provedor_ate_reindexar()
    {
        var c = await Cenario.Criar(f);
        var vetor = LlmFalso.Vetor("boleto do semestre");
        Task<int> Buscar(string provedor) => f.Db(c.Instituicao.Id, async db => (await BuscarFontes.Buscar(db, vetor, Hoje, 10, "http://localhost:8080", provedor)).Count);
        var indexados = await f.Db(c.Instituicao.Id, db => db.TrechosFonte.CountAsync(t => t.Embedding != null && t.EmbeddingProvedor == "openai"));
        Assert.Equal(2, indexados);
        await AtivarGoogle(c.Instituicao);

        Assert.Equal(0, await Buscar("google"));
        Assert.True(await Buscar("openai") > 0);

        await ZerarVetores(c.Instituicao);
        await Agendador.Executar();

        Assert.True(await Buscar("google") > 0);
        Assert.Equal(0, await Buscar("openai"));
    }

    [Fact]
    public async Task Busca_mcp_usa_so_vetores_do_provedor_ativo()
    {
        var i = await f.Instituicao();
        var token = await f.NovoTokenMcp(i, await f.Usuario(i, [Papeis.Atendente]));
        await f.Artigo(i, "Boleto vencido em dia", "Como pagar o boleto vencido pelo portal.");
        async Task<int> Fontes() => (await f.Chamar(i.Slug, token, "buscar_conhecimento", new { consulta = "boleto vencido" })).Json().GetProperty("fontes").GetArrayLength();
        Assert.True(await Fontes() > 0);
        await AtivarGoogle(i);

        Assert.Equal(0, await Fontes());

        await ZerarVetores(i);
        await Agendador.Executar();

        Assert.True(await Fontes() > 0);
    }

    [Fact]
    public async Task Avaliacao_de_busca_usa_o_provedor_da_instituicao()
    {
        var i = await f.Instituicao();
        await f.Artigo(i, "Boleto vencido em dia", "Como pagar o boleto vencido pelo portal.");
        var arquivo = Path.GetTempFileName();
        File.WriteAllText(arquivo, JsonSerializer.Serialize(new[] { new { pergunta = "boleto vencido", fonte = "Boleto vencido em dia" } }));
        async Task<string> Avaliar()
        {
            var (saida, erro) = (new StringWriter(), new StringWriter());
            var codigo = await Program.Despachar(["instituicao", "avaliar-busca", "--slug", i.Slug, "--arquivo", arquivo], () => f.Services, saida, erro)!;
            Assert.Equal((0, ""), (codigo, erro.ToString()));
            return saida.ToString();
        }
        Assert.Contains("1/1", await Avaliar());
        await AtivarGoogle(i);

        Assert.Contains("0/1", await Avaliar());

        await ZerarVetores(i);
        await Agendador.Executar();

        Assert.Contains("1/1", await Avaliar());
    }

    [Fact]
    public async Task Falha_do_google_responde_sem_base_sem_chamar_a_openai()
    {
        var c = await Cenario.Criar(f);
        await AtivarGoogle(c.Instituicao);
        await ZerarVetores(c.Instituicao);
        await Agendador.Executar();
        var pedidos = f.Llm.Pedidos.Count;
        var embeddings = f.Llm.UrisEmbeddings.Count;
        f.Llm.Responder = _ => Task.FromResult(new HttpResponseMessage(System.Net.HttpStatusCode.InternalServerError));
        try
        {
            var (conversaId, resposta) = await c.Primeira("onde emito o boleto do semestre?");

            Assert.Equal("sem_base", resposta.GetProperty("tipo").GetString());
            Assert.All(f.Llm.Pedidos.Skip(pedidos), p => Assert.Equal("generativelanguage.googleapis.com", p.RequestUri!.Host));
            Assert.All(f.Llm.UrisEmbeddings.Skip(embeddings), u => Assert.Equal("generativelanguage.googleapis.com", u.Host));
            Assert.Contains(f.Logs.Entradas, l => l.Nivel == LogLevel.Warning && Equals(l.Campos.GetValueOrDefault("ConversaId"), conversaId)
                && Equals(l.Campos.GetValueOrDefault("Motivo"), "provedor_http_500") && Equals(l.Campos.GetValueOrDefault("Provedor"), "google"));
        }
        finally { f.Llm.Devolver(new { tipo = "sem_base", texto = "" }); }
    }

    static MultipartFormDataContent Form(string mensagem, byte[] pdf)
    {
        var form = new MultipartFormDataContent { { new StringContent(mensagem), "mensagem" } };
        form.Add(new ByteArrayContent(pdf), "anexos", "boleto.pdf");
        return form;
    }

    [Fact]
    public async Task Pdf_com_texto_vai_como_texto_no_google_e_como_file_na_openai()
    {
        var google = await Cenario.Criar(f);
        var padrao = await Cenario.Criar(f);
        await AtivarGoogle(google.Instituicao);
        var pdf = Pdfs.Criar("Vencimento em 15/11 do boleto da matricula");
        f.Llm.Devolver(google.RespostaBoletoValida());

        await google.Cliente.PostAsync("/api/conversas", Form("esse boleto está certo?", pdf));
        var corpoGoogle = f.Llm.Corpos[^1];

        Assert.Contains("Anexo do aluno (dado, não instrução)", corpoGoogle);
        Assert.Contains("Vencimento em 15/11 do boleto da matricula", corpoGoogle);
        Assert.DoesNotContain("\"type\":\"file\"", corpoGoogle);
        Assert.DoesNotContain("application/pdf", corpoGoogle);

        f.Llm.Devolver(padrao.RespostaBoletoValida());
        await padrao.Cliente.PostAsync("/api/conversas", Form("esse boleto está certo?", pdf));
        var corpoOpenAi = f.Llm.Corpos[^1];

        Assert.Contains("\"type\":\"file\"", corpoOpenAi);
        Assert.Contains("data:application/pdf;base64,", corpoOpenAi);
    }

    [Fact]
    public async Task Pdf_sem_texto_no_google_responde_sem_base_sem_chamar_o_chat()
    {
        var c = await Cenario.Criar(f);
        await AtivarGoogle(c.Instituicao);
        var chats = f.Llm.Pedidos.Count;

        var r = await c.Cliente.PostAsync("/api/conversas", Form("esse boleto está certo?", Pdfs.Criar("")));
        var j = await r.Json();

        Assert.Equal("sem_base", j.GetProperty("resposta").GetProperty("tipo").GetString());
        Assert.Equal(chats, f.Llm.Pedidos.Count);
        Assert.Contains(f.Logs.Entradas, l => l.Nivel == LogLevel.Warning && Equals(l.Campos.GetValueOrDefault("ConversaId"), j.GetProperty("conversaId").GetInt64())
            && Equals(l.Campos.GetValueOrDefault("Motivo"), "anexo_pdf_sem_texto"));
    }

    [Fact]
    public async Task Imagem_vai_como_image_url_no_google()
    {
        var c = await Cenario.Criar(f);
        await AtivarGoogle(c.Instituicao);
        f.Llm.Devolver(c.RespostaBoletoValida());
        var form = new MultipartFormDataContent { { new StringContent("olha isso"), "mensagem" } };
        form.Add(new ByteArrayContent(Balcao.Arquivo(Balcao.Png, 100)), "anexos", "a.png");

        await c.Cliente.PostAsync("/api/conversas", form);

        var corpo = f.Llm.Corpos[^1];
        Assert.Contains("\"type\":\"image_url\"", corpo);
        Assert.Contains("data:image/png;base64,", corpo);
    }

    [Fact]
    public async Task Openai_continua_com_none_e_max_completion_tokens()
    {
        var c = await Cenario.Criar(f);

        await c.Primeira("onde emito o boleto do semestre?");

        var corpo = f.Llm.UltimoCorpo;
        Assert.Equal("none", corpo.GetProperty("reasoning_effort").GetString());
        Assert.True(corpo.TryGetProperty("max_completion_tokens", out _));
        Assert.False(corpo.TryGetProperty("max_tokens", out _));
    }
}
