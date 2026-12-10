using System.Net;
using System.Net.Http.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Esclari.Api.Dados;
using Esclari.Api.Tests.Infra;

namespace Esclari.Api.Tests;

public class DemonstracaoTests(EsclariFactory f) : IClassFixture<EsclariFactory>
{
    const string Slug = "apresentacao";

    static readonly SemaphoreSlim Trava = new(1, 1);

    async Task<Instituicao> Apresentacao()
    {
        await Trava.WaitAsync();
        try
        {
            if (await f.Db(null, db => db.Instituicoes.FirstOrDefaultAsync(x => x.Slug == Slug)) is { } existente) return existente;
            var i = await f.Instituicao(slug: Slug);
            await f.Usuario(i, [Papeis.Aluno], senha: null, email: "aluno@avaliador.invalid");
            await f.Usuario(i, [Papeis.Aluno, Papeis.Atendente], senha: null, email: "lider@avaliador.invalid");
            await f.Usuario(i, [Papeis.Administrador], senha: null, email: "gestor@avaliador.invalid");
            return i;
        }
        finally { Trava.Release(); }
    }

    static Task<HttpResponseMessage> Entrar(HttpClient c, string? instituicao, string? perfil) =>
        c.PostAsJsonAsync("/api/auth/demonstracao", new { instituicao, perfil });

    [Theory]
    [InlineData("aluno", "assistente.usar", "usuarios.gerenciar")]
    [InlineData("lider", "assistente.usar", "usuarios.gerenciar")]
    [InlineData("gestor", "usuarios.gerenciar", "assistente.usar")]
    public async Task Perfil_entra_sem_senha_com_as_proprias_funcoes(string perfil, string tem, string naoTem)
    {
        var i = await Apresentacao();
        var esperado = await f.Db(i.Id, db => db.Usuarios.Where(x => x.Email == perfil + "@avaliador.invalid").Select(x => x.Id).SingleAsync());
        var c = f.Cliente();

        var r = await Entrar(c, Slug, perfil);

        Assert.Equal(HttpStatusCode.OK, r.StatusCode);
        Assert.Contains(r.Headers.GetValues("Set-Cookie"), x => x.StartsWith("esclari.auth="));
        var corpo = await r.Json();
        var permissoes = corpo.GetProperty("permissoes").EnumerateArray().Select(x => x.GetString()).ToList();
        Assert.Contains(tem, permissoes);
        Assert.DoesNotContain(naoTem, permissoes);
        Assert.False(corpo.GetProperty("deveTrocarSenha").GetBoolean());
        Assert.Equal(esperado, corpo.GetProperty("id").GetInt64());
        Assert.Equal(Slug, corpo.GetProperty("instituicao").GetProperty("slug").GetString());
        var eu = await c.GetAsync("/api/auth/me");
        Assert.Equal(HttpStatusCode.OK, eu.StatusCode);
        Assert.Equal(esperado, (await eu.Json()).GetProperty("id").GetInt64());
    }

    [Fact]
    public async Task Instituicao_fora_da_lista_404_sem_cookie()
    {
        var i = await f.Instituicao();
        await f.Usuario(i, [Papeis.Administrador], email: "gestor@avaliador.invalid");
        foreach (var slug in new[] { i.Slug, "nao-existe", null })
        {
            var r = await Entrar(f.Cliente(), slug, "gestor");
            Assert.Equal(HttpStatusCode.NotFound, r.StatusCode);
            Assert.False(r.Headers.Contains("Set-Cookie"));
        }
    }

    [Theory]
    [InlineData("outro")]
    [InlineData("")]
    [InlineData(null)]
    public async Task Perfil_desconhecido_400(string? perfil)
    {
        await Apresentacao();
        var r = await Entrar(f.Cliente(), Slug, perfil);
        Assert.Equal(HttpStatusCode.BadRequest, r.StatusCode);
        Assert.False(r.Headers.Contains("Set-Cookie"));
    }

    [Fact]
    public async Task Usuario_inativo_ou_ausente_404()
    {
        await using var propria = new EsclariFactory();
        await propria.InitializeAsync();
        var i = await propria.Instituicao(slug: Slug);
        var u = await propria.Usuario(i, [Papeis.Aluno], senha: null, email: "aluno@avaliador.invalid");
        await propria.Db(i.Id, db => db.Usuarios.Where(x => x.Id == u.Id).ExecuteUpdateAsync(s => s.SetProperty(x => x.Ativo, false)));

        foreach (var perfil in new[] { "aluno", "gestor" })
        {
            var r = await Entrar(propria.Cliente(), Slug, perfil);
            Assert.Equal(HttpStatusCode.NotFound, r.StatusCode);
            Assert.False(r.Headers.Contains("Set-Cookie"));
        }
    }

    [Fact]
    public async Task Nao_alcanca_usuario_de_outra_instituicao_nem_instituicao_inativa()
    {
        await using var propria = new EsclariFactory();
        await propria.InitializeAsync();
        var i = await propria.Instituicao(slug: Slug);
        var outra = await propria.Instituicao();
        await propria.Usuario(outra, [Papeis.Administrador], senha: null, email: "gestor@avaliador.invalid");
        var deOutra = await Entrar(propria.Cliente(), Slug, "gestor");
        Assert.Equal(HttpStatusCode.NotFound, deOutra.StatusCode);
        Assert.False(deOutra.Headers.Contains("Set-Cookie"));

        await propria.Usuario(i, [Papeis.Aluno], senha: null, email: "aluno@avaliador.invalid");
        Assert.Equal(HttpStatusCode.OK, (await Entrar(propria.Cliente(), Slug, "aluno")).StatusCode);
        await propria.Db(null, db => db.Instituicoes.Where(x => x.Id == i.Id).ExecuteUpdateAsync(s => s.SetProperty(x => x.Ativa, false)));
        var inativa = await Entrar(propria.Cliente(), Slug, "aluno");
        Assert.Equal(HttpStatusCode.NotFound, inativa.StatusCode);
        Assert.False(inativa.Headers.Contains("Set-Cookie"));
    }

    [Fact]
    public async Task Instituicao_publica_diz_se_e_demonstracao()
    {
        await Apresentacao();
        var outra = await f.Instituicao();
        Assert.True((await (await f.Cliente().GetAsync($"/api/instituicoes/{Slug}")).Json()).GetProperty("demonstracao").GetBoolean());
        Assert.False((await (await f.Cliente().GetAsync($"/api/instituicoes/{outra.Slug}")).Json()).GetProperty("demonstracao").GetBoolean());
    }

    [Fact]
    public async Task Email_da_demonstracao_nao_sai_e_o_das_outras_sai()
    {
        var demonstracao = await Apresentacao();
        var outra = await f.Instituicao();
        var (retido, enviado) = ($"a-{Guid.NewGuid():N}@teste.esclari", $"b-{Guid.NewGuid():N}@teste.esclari");
        var smtp = f.Services.GetRequiredService<EnviadorSmtp>();

        await f.Db(demonstracao.Id, db => smtp.Enviar(db, demonstracao, retido, "Assunto", "Corpo"));
        await f.Db(outra.Id, db => smtp.Enviar(db, outra, enviado, "Assunto", "Corpo"));

        Assert.NotNull(await PrimeiroAcessoTests.EmailNoMailpit(enviado));
        Assert.Null(await PrimeiroAcessoTests.EmailNoMailpit(retido));
    }
}
