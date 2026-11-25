using System.Net;
using System.Net.Http.Json;
using Microsoft.AspNetCore.Hosting;
using Microsoft.EntityFrameworkCore;
using Esclari.Api.Dados;
using Esclari.Api.Tests.Infra;

namespace Esclari.Api.Tests;

public class CliquesRepetidosTests(EsclariFactory f) : IClassFixture<EsclariFactory>
{
    static Task<HttpResponseMessage> Direto(Aluno a, string descricao) => a.Cliente.PostAsJsonAsync("/api/atendimento-direto", new { descricao });

    [Fact]
    public async Task Transferir_de_novo_devolve_o_mesmo_chamado_200()
    {
        var aluno = await f.AlunoLogado();
        var id = (await (await aluno.Cliente.PostAsJsonAsync("/api/conversas", new { mensagem = "oi" })).Json()).GetProperty("conversaId").GetInt64();

        var primeira = await aluno.Cliente.PostAsJsonAsync($"/api/conversas/{id}/transferir", new { });
        var segunda = await aluno.Cliente.PostAsJsonAsync($"/api/conversas/{id}/transferir", new { });

        Assert.Equal([HttpStatusCode.Created, HttpStatusCode.OK], [primeira.StatusCode, segunda.StatusCode]);
        var (a, b) = (await primeira.Json(), await segunda.Json());
        foreach (var campo in new[] { "numero", "estado", "setor", "prazoPrimeiraRespostaHoras" })
            Assert.Equal(a.GetProperty(campo).ToString(), b.GetProperty(campo).ToString());
        Assert.Equal(1, await f.Db(aluno.Instituicao.Id, db => db.Chamados.CountAsync(c => c.ConversaId == id)));
    }

    [Fact]
    public async Task Conversa_encerrada_sem_chamado_segue_409()
    {
        var aluno = await f.AlunoLogado();
        var id = (await (await aluno.Cliente.PostAsJsonAsync("/api/conversas", new { mensagem = "oi" })).Json()).GetProperty("conversaId").GetInt64();
        await f.Db(aluno.Instituicao.Id, db => db.Conversas.Where(c => c.Id == id).ExecuteUpdateAsync(s => s.SetProperty(c => c.Desfecho, Desfechos.Resolvida)));

        var r = await aluno.Cliente.PostAsJsonAsync($"/api/conversas/{id}/transferir", new { });

        Assert.Equal(HttpStatusCode.Conflict, r.StatusCode);
        Assert.Equal("Esta conversa já foi encerrada.", (await r.Json()).GetProperty("detail").GetString());
    }

    [Fact]
    public async Task Atendimento_direto_repetido_em_120_s_devolve_o_mesmo_200()
    {
        var aluno = await f.AlunoLogado();

        var primeiro = await Direto(aluno, "Preciso do histórico");
        f.Relogio.Advance(TimeSpan.FromSeconds(119));
        var repetido = await Direto(aluno, "  Preciso do histórico  ");

        Assert.Equal([HttpStatusCode.Created, HttpStatusCode.OK], [primeiro.StatusCode, repetido.StatusCode]);
        Assert.Equal((await primeiro.Json()).GetProperty("numero").GetString(), (await repetido.Json()).GetProperty("numero").GetString());
        Assert.Equal(1, await f.Db(aluno.Instituicao.Id, db => db.Chamados.CountAsync()));
        Assert.Equal(1, await f.Db(aluno.Instituicao.Id, db => db.Conversas.CountAsync()));
    }

    [Fact]
    public async Task Atendimento_direto_com_outra_descricao_ou_depois_de_120_s_abre_outro()
    {
        var aluno = await f.AlunoLogado();

        var a = await Direto(aluno, "Preciso do histórico escolar");
        var outra = await Direto(aluno, "Preciso do boleto");
        f.Relogio.Advance(TimeSpan.FromSeconds(121));
        var depois = await Direto(aluno, "Preciso do histórico escolar");

        Assert.All(new[] { a, outra, depois }, r => Assert.Equal(HttpStatusCode.Created, r.StatusCode));
        Assert.Equal(3, await f.Db(aluno.Instituicao.Id, db => db.Chamados.CountAsync()));
    }

}

public class AcoesComLimiteTests
{
    sealed class Fabrica : EsclariFactory
    {
        protected override void ConfigureWebHost(IWebHostBuilder builder)
        {
            base.ConfigureWebHost(builder);
            builder.UseSetting("Limites:AcoesPorMinuto", "2");
        }
    }

    [Fact]
    public async Task Acima_do_limite_429_por_usuario()
    {
        await using var f = new Fabrica();
        await f.InitializeAsync();
        var b = await Balcao.Criar(f);
        var numeros = new List<string>();
        for (var n = 0; n < 4; n++) numeros.Add(await b.Chamado());

        var codigos = new List<HttpStatusCode>();
        foreach (var numero in numeros) codigos.Add((await b.A.Cliente.PostAsync($"/api/chamados/{numero}/assumir", null)).StatusCode);
        var deOutro = await b.B.Cliente.PostAsync($"/api/chamados/{numeros[0]}/assumir", null);

        Assert.Equal([HttpStatusCode.OK, HttpStatusCode.OK, HttpStatusCode.TooManyRequests, HttpStatusCode.TooManyRequests], codigos);
        Assert.NotEqual(HttpStatusCode.TooManyRequests, deOutro.StatusCode);
        Assert.Equal(Assunto429, (await (await b.A.Cliente.PostAsync($"/api/chamados/{numeros[0]}/assumir", null)).Json()).GetProperty("status").GetInt32());
    }

    const int Assunto429 = 429;
}
