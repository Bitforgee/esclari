using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.RegularExpressions;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Esclari.Api.Dados;
using Esclari.Api.Tests.Infra;

namespace Esclari.Api.Tests;

public class SessaoTests(EsclariFactory f) : IClassFixture<EsclariFactory>
{
    static readonly string[] Publicas = ["/api/instituicoes", "/api/instituicoes/{slug}", "/api/auth/login", "/api/auth/demonstracao", "/api/auth/primeiro-acesso", "/api/auth/definir-senha", "/api/auth/codigo", "/api/auth/logout", "/api/instituicoes/{slug}/imagens/{tipo}", "/api/instituicoes/{slug}/manifest.webmanifest", "/api/moodle/{slug}/login", "/api/moodle/{slug}/lancamento", "/api/moodle/{slug}/jwks", "/api/plataforma/auth/entrar", "/api/plataforma/auth/codigo", "/api/plataforma/auth/definir-senha", "/api/plataforma/auth/sair"];
    static readonly string[] LivresDaTroca = ["/api/auth/login", "/api/auth/logout", "/api/auth/me", "/api/auth/senha"];

    List<(string metodo, string padrao)> Rotas() =>
        f.Services.GetRequiredService<EndpointDataSource>().Endpoints.OfType<RouteEndpoint>()
            .Where(e => e.RoutePattern.RawText!.StartsWith("/api/") && !e.RoutePattern.RawText.Contains("{**"))
            .SelectMany(e => (e.Metadata.GetMetadata<Microsoft.AspNetCore.Routing.HttpMethodMetadata>()?.HttpMethods ?? ["GET"]).Select(m => (m, e.RoutePattern.RawText!)))
            .ToList();

    static HttpRequestMessage Pedido(string metodo, string padrao) =>
        new(new HttpMethod(metodo), Regex.Replace(Regex.Replace(padrao, @"\{numero[^}]*\}", "ESC-000001"), @"\{[^}]+\}", "1"))
        {
            Content = metodo is "GET" ? null : JsonContent.Create(new { }),
        };

    [Fact]
    public async Task Sem_cookie_401_em_toda_rota_privada()
    {
        var privadas = Rotas().Where(r => !Publicas.Contains(r.padrao)).ToList();
        Assert.Equal(114, privadas.Count);

        foreach (var (metodo, padrao) in privadas)
        {
            var r = await f.Cliente().SendAsync(Pedido(metodo, padrao));
            Assert.True(r.StatusCode == HttpStatusCode.Unauthorized, $"{metodo} {padrao}: {(int)r.StatusCode}");
        }
    }

    [Fact]
    public async Task Logout_204_expira_cookie()
    {
        var aluno = await f.AlunoLogado();
        foreach (var c in new[] { aluno.Cliente, f.Cliente() })
        {
            var r = await c.PostAsync("/api/auth/logout", null);
            Assert.Equal(HttpStatusCode.NoContent, r.StatusCode);
            var cookie = Assert.Single(r.Headers.GetValues("Set-Cookie"), x => x.StartsWith("esclari.auth="));
            var expira = DateTimeOffset.Parse(Regex.Match(cookie, "expires=([^;]+)", RegexOptions.IgnoreCase).Groups[1].Value);
            Assert.True(expira < DateTimeOffset.UtcNow);
        }
        Assert.Equal(HttpStatusCode.Unauthorized, (await aluno.Cliente.GetAsync("/api/auth/me")).StatusCode);
    }

    [Fact]
    public async Task Me_200_com_matriculas()
    {
        var i = await f.Instituicao(nome: "Univag");
        var u = await f.Usuario(i, [Papeis.Aluno], cpf: "12345678909", matricula: "2000567890");
        await f.Db(i.Id, async db =>
        {
            await db.AdicionarMatricula(u.Id, (await db.Cursos.FirstAsync()).Id, "2000567891", 1, "INATIVA");
        });
        var c = await f.Entrar(i, u);

        var r = await c.GetAsync("/api/auth/me");

        Assert.Equal(HttpStatusCode.OK, r.StatusCode);
        var j = await r.Json();
        Assert.Equal("***.456.789-**", j.GetProperty("cpfMascarado").GetString());
        Assert.Equal("Aluno", j.GetProperty("tipo").GetProperty("nome").GetString());
        Assert.Equal(["assistente.usar"], j.GetProperty("permissoes").EnumerateArray().Select(p => p.GetString()));
        Assert.False(j.TryGetProperty("papeis", out _));
        Assert.False(j.GetProperty("deveTrocarSenha").GetBoolean());
        Assert.Equal("Univag", j.GetProperty("instituicao").GetProperty("nome").GetString());
        Assert.Equal(i.Slug, j.GetProperty("instituicao").GetProperty("slug").GetString());
        var matriculas = j.GetProperty("matriculas").EnumerateArray().ToList();
        Assert.Equal(["2000567890", "2000567891"], matriculas.Select(m => m.GetProperty("numero").GetString()));
        Assert.Equal("Análise e Desenvolvimento de Sistemas", matriculas[0].GetProperty("curso").GetString());
        Assert.Equal(["ATIVA", "INATIVA"], matriculas.Select(m => m.GetProperty("situacao").GetString()));
    }

    [Fact]
    public async Task Me_devolve_tipo_e_permissoes_sem_papeis()
    {
        var i = await f.Instituicao();
        var triagem = await f.Db(i.Id, db => db.Setores.SingleAsync());
        var gestor = await f.Usuario(i, [Papeis.Administrador]);
        var aluno = await f.Usuario(i, [Papeis.Aluno]);
        var lider = await f.Usuario(i, [Papeis.Aluno, Papeis.Atendente]);
        await f.Db(i.Id, db => db.VincularSetores(lider.Id, [triagem.Id]));

        async Task<JsonElement> Me(Usuario u) => await (await (await f.Entrar(i, u)).GetAsync("/api/auth/me")).Json();
        static string[] Permissoes(JsonElement j) => [.. j.GetProperty("permissoes").EnumerateArray().Select(p => p.GetString()!)];

        var (g, a, l) = (await Me(gestor), await Me(aluno), await Me(lider));

        Assert.Equal(["aparencia.gerenciar", "cadastros.gerenciar", "chamados.intervir", "chamados.ver_todos", "conhecimento.gerenciar", "indicadores.ver", "integracoes.gerenciar", "matriculas.importar", "mcp.usar", "tipos.gerenciar", "usuarios.gerenciar"], Permissoes(g));
        Assert.Equal(["assistente.usar"], Permissoes(a));
        Assert.Equal(["assistente.usar", "fila.atender", "indicadores.ver", "mcp.usar"], Permissoes(l));
        Assert.Equal(["Gestor", "Aluno", TipoDeUsuario.NomeDoLider], [g.GetProperty("tipo").GetProperty("nome").GetString(), a.GetProperty("tipo").GetProperty("nome").GetString(), l.GetProperty("tipo").GetProperty("nome").GetString()]);
        Assert.All(new[] { g, a, l }, j => Assert.False(j.TryGetProperty("papeis", out _)));
    }

    [Fact]
    public async Task Deve_trocar_senha_403_fora_de_4_rotas()
    {
        var i = await f.Instituicao();
        var u = await f.Usuario(i, [Papeis.Aluno, Papeis.Atendente, Papeis.Administrador], deveTrocarSenha: true);
        var c = await f.Entrar(i, u);

        foreach (var (metodo, padrao) in Rotas().Where(r => !LivresDaTroca.Contains(r.padrao)))
        {
            var r = await c.SendAsync(Pedido(metodo, padrao));
            Assert.True(r.StatusCode == HttpStatusCode.Forbidden, $"{metodo} {padrao}: {(int)r.StatusCode}");
        }
        Assert.Equal(HttpStatusCode.OK, (await c.GetAsync("/api/auth/me")).StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, (await c.PostAsJsonAsync("/api/auth/senha", new { senhaAtual = Semente.Senha, novaSenha = "nova-senha-1" })).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await c.GetAsync($"/api/instituicoes/{i.Slug}")).StatusCode);
    }

    [Fact]
    public async Task Conta_desativada_401_na_proxima_requisicao()
    {
        var aluno = await f.AlunoLogado();
        Assert.Equal(HttpStatusCode.OK, (await aluno.Cliente.GetAsync("/api/auth/me")).StatusCode);

        await f.Db(aluno.Instituicao.Id, db => db.Usuarios.Where(u => u.Id == aluno.Usuario.Id).ExecuteUpdateAsync(s => s.SetProperty(u => u.Ativo, false)));

        Assert.Equal(HttpStatusCode.Unauthorized, (await aluno.Cliente.GetAsync("/api/auth/me")).StatusCode);
    }
}
