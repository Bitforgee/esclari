using System.Net;
using System.Net.Http.Json;
using Esclari.Api.Dados;
using Esclari.Api.Tests.Infra;

namespace Esclari.Api.Tests;

public class RateLimitTests : IAsyncLifetime
{
    readonly EsclariFactoryComLimites f = new();

    public ValueTask InitializeAsync() => f.InitializeAsync();
    public ValueTask DisposeAsync() => f.DisposeAsync();

    [Fact]
    public async Task Login_e_primeiro_acesso_somam_5_por_minuto()
    {
        var i = await f.Instituicao();
        var u = await f.Usuario(i, [Papeis.Aluno]);
        var c = f.Cliente();

        for (var n = 0; n < 3; n++) Assert.Equal(HttpStatusCode.OK, (await c.Login(i.Slug, u.Cpf.Valor)).StatusCode);
        for (var n = 0; n < 2; n++)
            Assert.Equal(HttpStatusCode.Accepted, (await c.PostAsJsonAsync("/api/auth/primeiro-acesso", new { instituicao = i.Slug, cpf = Semente.NovoCpf() })).StatusCode);

        Assert.Equal(HttpStatusCode.TooManyRequests, (await c.Login(i.Slug, u.Cpf.Valor)).StatusCode);
        Assert.Equal(HttpStatusCode.TooManyRequests, (await c.PostAsJsonAsync("/api/auth/primeiro-acesso", new { instituicao = i.Slug, cpf = Semente.NovoCpf() })).StatusCode);
    }

    [Fact]
    public async Task Onze_mensagens_em_60s_429()
    {
        var aluno = await f.AlunoLogado();
        var outra = (await (await aluno.Cliente.PostAsJsonAsync("/api/conversas", new { mensagem = "primeira" })).Json()).GetProperty("conversaId").GetInt64();
        var segunda = (await (await aluno.Cliente.PostAsJsonAsync("/api/conversas", new { mensagem = "segunda" })).Json()).GetProperty("conversaId").GetInt64();

        for (var n = 3; n <= 10; n++)
        {
            var conversa = n % 2 == 0 ? outra : segunda;
            Assert.Equal(HttpStatusCode.OK, (await aluno.Cliente.PostAsJsonAsync($"/api/conversas/{conversa}/mensagens", new { mensagem = $"mensagem {n}" })).StatusCode);
        }

        Assert.Equal(HttpStatusCode.TooManyRequests, (await aluno.Cliente.PostAsJsonAsync("/api/conversas", new { mensagem = "décima primeira" })).StatusCode);
        Assert.Equal(HttpStatusCode.TooManyRequests, (await aluno.Cliente.PostAsJsonAsync($"/api/conversas/{outra}/mensagens", new { mensagem = "décima segunda" })).StatusCode);
    }

    [Fact]
    public async Task Seis_exportacoes_em_60s_429()
    {
        await using var g = new EsclariFactoryComLimites();
        await g.InitializeAsync();
        var i = await g.Instituicao();
        var triagem = await g.Db(i.Id, db => Microsoft.EntityFrameworkCore.EntityFrameworkQueryableExtensions.SingleAsync(db.Setores, s => s.Nome == "Triagem"));
        var a = await g.Atendente(i, triagem);

        for (var n = 1; n <= 5; n++)
            Assert.Equal(HttpStatusCode.OK, (await a.Cliente.GetAsync("/api/chamados/exportar?escopo=fila")).StatusCode);

        Assert.Equal(HttpStatusCode.TooManyRequests, (await a.Cliente.GetAsync("/api/chamados/exportar?escopo=fila")).StatusCode);
    }

    [Fact]
    public async Task Atendimento_direto_conta_no_limite_do_aluno()
    {
        var aluno = await f.AlunoLogado();
        for (var n = 1; n <= 5; n++)
            Assert.Equal(HttpStatusCode.Created, (await aluno.Cliente.PostAsJsonAsync("/api/conversas", new { mensagem = $"mensagem {n}" })).StatusCode);
        for (var n = 6; n <= 10; n++)
            Assert.Equal(HttpStatusCode.Created, (await aluno.Cliente.PostAsJsonAsync("/api/atendimento-direto", new { descricao = $"pedido {n}" })).StatusCode);

        Assert.Equal(HttpStatusCode.TooManyRequests, (await aluno.Cliente.PostAsJsonAsync("/api/atendimento-direto", new { descricao = "décimo primeiro" })).StatusCode);
        Assert.Equal(HttpStatusCode.TooManyRequests, (await aluno.Cliente.PostAsJsonAsync("/api/conversas", new { mensagem = "décima segunda" })).StatusCode);
    }
}
