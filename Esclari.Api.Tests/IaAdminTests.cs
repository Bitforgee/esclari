using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Esclari.Api.Conhecimento;
using Esclari.Api.Dados;
using Esclari.Api.Dados.Ia;
using Esclari.Api.Tests.Infra;

namespace Esclari.Api.Tests;

public class IaAdminTests(EsclariFactory f) : IClassFixture<EsclariFactory>
{
    const string Rota = "/api/admin/ia";
    const string Chave = "AIza-chave-secreta-da-univag-0001";

    async Task<(Instituicao, HttpClient)> Admin(Instituicao? i = null, string papel = Papeis.Administrador)
    {
        i ??= await f.Instituicao();
        var u = await f.Usuario(i, [papel]);
        return (i, await f.Entrar(i, u));
    }

    Task<List<TrechoFonte>> Trechos(Instituicao i) => f.Db(i.Id, db => db.TrechosFonte.AsNoTracking().OrderBy(t => t.Id).ToListAsync());

    Task<ConfiguracaoIa?> Linha(Instituicao i) => f.Db(i.Id, db => db.ConfiguracoesIa.AsNoTracking().SingleOrDefaultAsync());

    async Task ComTrechos(Instituicao i, int quantidade)
    {
        for (var n = 1; n <= quantidade; n++) await f.Artigo(i, $"Artigo {n} do provedor", $"Texto do artigo número {n} sobre o provedor de IA.");
    }

    static Task<HttpResponseMessage> Salvar(HttpClient c, object corpo) => c.PutAsJsonAsync(Rota, corpo);

    [Fact]
    public async Task Get_sem_configuracao_devolve_o_padrao_sem_chave()
    {
        var (i, c) = await Admin();
        await ComTrechos(i, 3);

        var r = await c.GetAsync(Rota);

        Assert.Equal(HttpStatusCode.OK, r.StatusCode);
        var j = await r.Json();
        Assert.Equal("openai", j.GetProperty("provedor").GetString());
        Assert.False(j.GetProperty("chaveConfigurada").GetBoolean());
        var modelos = j.GetProperty("modelos");
        Assert.Equal(["gpt-6-luna", "text-embedding-3-small"], [modelos.GetProperty("openai").GetProperty("chat").GetString(), modelos.GetProperty("openai").GetProperty("embeddings").GetString()]);
        Assert.Equal(["gemini-3.1-flash-lite", "gemini-embedding-001"], [modelos.GetProperty("google").GetProperty("chat").GetString(), modelos.GetProperty("google").GetProperty("embeddings").GetString()]);
        Assert.All(new[] { "modelo", "modeloEmbeddings", "modelosPermitidos", "padraoDaPlataforma" }, campo => Assert.False(j.TryGetProperty(campo, out _), campo));
        Assert.Equal((3, 3), (j.GetProperty("trechos").GetInt32(), j.GetProperty("indexados").GetInt32()));
    }

    [Fact]
    public async Task Get_mostra_progresso_3_de_2()
    {
        var (i, c) = await Admin();
        await ComTrechos(i, 3);
        await f.Db(i.Id, db => db.TrechosFonte.OrderBy(t => t.Id).Take(1).ExecuteUpdateAsync(s => s.SetProperty(t => t.Embedding, (Pgvector.Vector?)null)));

        var j = await (await c.GetAsync(Rota)).Json();

        Assert.Equal((3, 2), (j.GetProperty("trechos").GetInt32(), j.GetProperty("indexados").GetInt32()));
    }

    [Fact]
    public async Task Sem_permissao_403_e_sem_sessao_401()
    {
        var (i, atendente) = await Admin(null, Papeis.Atendente);

        Assert.Equal(HttpStatusCode.Forbidden, (await atendente.GetAsync(Rota)).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await Salvar(atendente, new { provedor = "google", chave = Chave })).StatusCode);
        Assert.Null(await Linha(i));
        using var anonimo = f.CreateClient();
        Assert.Equal(HttpStatusCode.Unauthorized, (await anonimo.GetAsync(Rota)).StatusCode);
    }

    [Fact]
    public async Task Ativar_o_google_grava_cifrado_reindexa_e_nunca_devolve_a_chave()
    {
        var (i, c) = await Admin();
        await ComTrechos(i, 3);

        var r = await Salvar(c, new { provedor = "google", chave = Chave });

        Assert.Equal(HttpStatusCode.OK, r.StatusCode);
        var texto = await r.Content.ReadAsStringAsync();
        Assert.DoesNotContain(Chave, texto);
        var j = JsonDocument.Parse(texto).RootElement;
        Assert.Equal(("google", true), (j.GetProperty("provedor").GetString(), j.GetProperty("chaveConfigurada").GetBoolean()));
        Assert.Equal((3, 0), (j.GetProperty("trechos").GetInt32(), j.GetProperty("indexados").GetInt32()));
        Assert.DoesNotContain(Chave, await (await c.GetAsync(Rota)).Content.ReadAsStringAsync());

        var linha = (await Linha(i))!;
        Assert.Equal("google", linha.Provedor);
        Assert.DoesNotContain(Chave, linha.ChaveProtegida);
        var bruto = await f.Db(i.Id, db => db.Database.SqlQuery<string>($"SELECT c::text AS \"Value\" FROM configuracao_ia c WHERE c.instituicao_id = {i.Id}").SingleAsync());
        Assert.DoesNotContain(Chave, bruto);
        var trechos = await Trechos(i);
        Assert.All(trechos, t => Assert.Equal((null, null, 0), (t.Embedding, t.EmbeddingProvedor, t.Tentativas)));
        Assert.DoesNotContain(f.Logs.Entradas, l => l.Mensagem.Contains(Chave) || l.Campos.Values.Any(v => v?.ToString()?.Contains(Chave) == true));
    }

    [Fact]
    public async Task Teste_da_chave_chama_o_google_com_a_chave_e_o_modelo_de_embeddings()
    {
        var (_, c) = await Admin();
        var antes = f.Llm.UrisEmbeddings.Count;

        await Salvar(c, new { provedor = "google", chave = Chave });

        Assert.Equal("https://generativelanguage.googleapis.com/v1beta/openai/embeddings", f.Llm.UrisEmbeddings[antes].ToString());
        Assert.Equal($"Bearer {Chave}", f.Llm.AutorizacoesEmbeddings[antes]);
        Assert.Equal("gemini-embedding-001", JsonDocument.Parse(f.Llm.CorposEmbeddings[antes]).RootElement.GetProperty("model").GetString());
    }

    [Theory]
    [InlineData("""{"provedor":"azure","chave":"x"}""", "provedor")]
    [InlineData("""{"provedor":"google"}""", "chave")]
    [InlineData("""{"provedor":"google","chave":""}""", "chave")]
    [InlineData("""{"provedor":"google","chave":"   "}""", "chave")]
    public async Task Entrada_invalida_400_sem_gravar(string corpo, string campo)
    {
        var (i, c) = await Admin();
        var chamadas = f.Llm.UrisEmbeddings.Count;

        var r = await c.PutAsync(Rota, new StringContent(corpo, System.Text.Encoding.UTF8, "application/json"));

        Assert.Equal(HttpStatusCode.BadRequest, r.StatusCode);
        Assert.True((await r.Json()).GetProperty("errors").TryGetProperty(campo, out _));
        Assert.Null(await Linha(i));
        Assert.Equal(chamadas, f.Llm.UrisEmbeddings.Count);
    }

    [Fact]
    public async Task Chave_acima_de_200_caracteres_400()
    {
        var (i, c) = await Admin();

        var r = await Salvar(c, new { provedor = "google", chave = new string('a', 201) });

        Assert.Equal(HttpStatusCode.BadRequest, r.StatusCode);
        Assert.Null(await Linha(i));
    }

    [Theory]
    [InlineData(HttpStatusCode.Unauthorized)]
    [InlineData(HttpStatusCode.Forbidden)]
    [InlineData(HttpStatusCode.BadRequest)]
    public async Task Chave_recusada_pelo_google_422_sem_gravar_nem_reindexar(HttpStatusCode google)
    {
        var (i, c) = await Admin();
        await ComTrechos(i, 2);
        f.Llm.ResponderEmbeddings = (_, _) => Task.FromResult(new HttpResponseMessage(google));
        try
        {
            var r = await Salvar(c, new { provedor = "google", chave = Chave });

            Assert.Equal(HttpStatusCode.UnprocessableEntity, r.StatusCode);
            Assert.Equal("O Google recusou a chave.", (await r.Json()).GetProperty("detail").GetString());
            Assert.DoesNotContain(Chave, await r.Content.ReadAsStringAsync());
            Assert.Null(await Linha(i));
            Assert.All(await Trechos(i), t => Assert.Equal("openai", t.EmbeddingProvedor));
        }
        finally { f.Llm.ResponderEmbeddings = null; }
    }

    [Fact]
    public async Task Google_fora_do_ar_502_e_falha_de_rede_502_sem_gravar()
    {
        var (i, c) = await Admin();
        try
        {
            f.Llm.ResponderEmbeddings = (_, _) => Task.FromResult(new HttpResponseMessage(HttpStatusCode.ServiceUnavailable));
            var indisponivel = await Salvar(c, new { provedor = "google", chave = Chave });
            f.Llm.ResponderEmbeddings = (_, _) => throw new HttpRequestException("sem rede");
            var semRede = await Salvar(c, new { provedor = "google", chave = Chave });

            Assert.Equal([HttpStatusCode.BadGateway, HttpStatusCode.BadGateway], [indisponivel.StatusCode, semRede.StatusCode]);
            Assert.Null(await Linha(i));
        }
        finally { f.Llm.ResponderEmbeddings = null; }
    }

    [Fact]
    public async Task Reindexar_afeta_so_a_instituicao_e_zera_as_tentativas()
    {
        var (i, c) = await Admin();
        var (outra, _) = await Admin();
        await ComTrechos(i, 2);
        await ComTrechos(outra, 2);
        await f.Db(i.Id, db => db.TrechosFonte.ExecuteUpdateAsync(s => s.SetProperty(t => t.Tentativas, 4).SetProperty(t => t.ProximaTentativa, new DateTime(2030, 1, 1, 0, 0, 0, DateTimeKind.Utc))));

        await Salvar(c, new { provedor = "google", chave = Chave });

        var trechosDaInstituicao = await Trechos(i);
        Assert.All(trechosDaInstituicao, t => Assert.Equal((0, f.Relogio.GetUtcNow().UtcDateTime), (t.Tentativas, t.ProximaTentativa)));
        Assert.All(await Trechos(outra), t => Assert.Equal(("openai", true), (t.EmbeddingProvedor, t.Embedding is not null)));
    }

    [Fact]
    public async Task Trocar_so_a_chave_nao_reindexa_e_sem_chave_no_corpo_mantem_a_gravada()
    {
        var (i, c) = await Admin();
        await ComTrechos(i, 2);
        await Salvar(c, new { provedor = "google", chave = Chave });
        await f.Db(i.Id, db => db.TrechosFonte.ExecuteUpdateAsync(s => s.SetProperty(t => t.Embedding, new Pgvector.Vector(LlmFalso.Vetor("x"))).SetProperty(t => t.EmbeddingProvedor, "google")));
        var antes = f.Llm.UrisEmbeddings.Count;
        var protegida = (await Linha(i))!.ChaveProtegida;

        var r = await Salvar(c, new { provedor = "google" });

        Assert.Equal(HttpStatusCode.OK, r.StatusCode);
        Assert.Equal(antes, f.Llm.UrisEmbeddings.Count);
        Assert.Equal(protegida, (await Linha(i))!.ChaveProtegida);
        Assert.All(await Trechos(i), t => Assert.Equal("google", t.EmbeddingProvedor));
    }

    [Fact]
    public async Task Trocar_a_chave_com_o_google_ativo_mantem_os_trechos_indexados()
    {
        var (i, c) = await Admin();
        await ComTrechos(i, 3);
        await Salvar(c, new { provedor = "google", chave = Chave });
        await f.Db(i.Id, db => db.TrechosFonte.ExecuteUpdateAsync(s => s.SetProperty(t => t.Embedding, new Pgvector.Vector(LlmFalso.Vetor("x"))).SetProperty(t => t.EmbeddingProvedor, "google")));
        var antes = (await Linha(i))!.ChaveProtegida;
        Assert.Equal(3, (await (await c.GetAsync(Rota)).Json()).GetProperty("indexados").GetInt32());

        var r = await Salvar(c, new { provedor = "google", chave = Chave + "-nova" });

        Assert.Equal(HttpStatusCode.OK, r.StatusCode);
        Assert.NotEqual(antes, (await Linha(i))!.ChaveProtegida);
        Assert.Equal(3, (await r.Json()).GetProperty("indexados").GetInt32());
        Assert.All(await Trechos(i), t => Assert.Equal(("google", true), (t.EmbeddingProvedor, t.Embedding is not null)));
    }

    [Fact]
    public async Task Modelos_enviados_sao_ignorados_e_o_chat_usa_o_modelo_fixo_do_google()
    {
        var cenario = await Cenario.Criar(f);
        var u = await f.Usuario(cenario.Instituicao, [Papeis.Administrador]);
        var admin = await f.Entrar(cenario.Instituicao, u);

        var r = await Salvar(admin, new { provedor = "google", chave = Chave, modelo = "gemini-3.6-flash", modeloEmbeddings = "text-embedding-3-small" });
        Assert.Equal(HttpStatusCode.OK, r.StatusCode);
        await f.Services.GetRequiredService<Agendador>().Executar();
        f.Llm.Devolver(cenario.RespostaBoletoValida());
        await cenario.Primeira("onde emito o boleto do semestre?");

        Assert.Equal("gemini-3.1-flash-lite", f.Llm.UltimoCorpo.GetProperty("model").GetString());
        Assert.Equal("gemini-embedding-001", JsonDocument.Parse(f.Llm.CorposEmbeddings[^1]).RootElement.GetProperty("model").GetString());
    }

    [Fact]
    public async Task Voltar_ao_openai_apaga_a_chave_e_reindexa()
    {
        var (i, c) = await Admin();
        await ComTrechos(i, 2);
        await Salvar(c, new { provedor = "google", chave = Chave });
        await f.Db(i.Id, db => db.TrechosFonte.ExecuteUpdateAsync(s => s.SetProperty(t => t.Embedding, new Pgvector.Vector(LlmFalso.Vetor("x"))).SetProperty(t => t.EmbeddingProvedor, "google")));

        var r = await Salvar(c, new { provedor = "openai" });

        Assert.Equal(HttpStatusCode.OK, r.StatusCode);
        var j = await r.Json();
        Assert.Equal(("openai", false), (j.GetProperty("provedor").GetString(), j.GetProperty("chaveConfigurada").GetBoolean()));
        var linha = (await Linha(i))!;
        Assert.Null(linha.ChaveProtegida);
        Assert.All(await Trechos(i), t => Assert.Equal((null, null), (t.Embedding, t.EmbeddingProvedor)));
    }

    [Fact]
    public async Task Cada_instituicao_ve_so_a_propria_configuracao()
    {
        var (a, ca) = await Admin();
        var (_, cb) = await Admin();
        await Salvar(ca, new { provedor = "google", chave = Chave });

        var daB = await (await cb.GetAsync(Rota)).Json();

        Assert.Equal(("openai", false), (daB.GetProperty("provedor").GetString(), daB.GetProperty("chaveConfigurada").GetBoolean()));
        Assert.NotNull(await Linha(a));
    }
}
