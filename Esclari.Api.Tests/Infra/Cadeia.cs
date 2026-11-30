using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Esclari.Api.Dados;
using Esclari.Api.Dados.Fluxos;
using static Esclari.Api.Tests.Infra.SementeAtendimento;

namespace Esclari.Api.Tests.Infra;

public record Cadeia(EsclariFactory F, Instituicao I, Aluno Aluno, Categoria Duvida, Setor Lideres, Setor Coordenacao, Setor Secretaria, Atendente A, Atendente B, Atendente C)
{
    public static async Task<Cadeia> Criar(EsclariFactory f, int? prazoPrimeira = null, int? prazoSegunda = null, bool tresEtapas = false, long? cursoId = null, int? semestre = null)
    {
        var i = await f.Instituicao(nome: "Univag");
        var (lideres, coordenacao, secretaria) = (await f.Setor(i, "Líderes"), await f.Setor(i, "Coordenação"), await f.Setor(i, "Secretaria"));
        var duvida = await f.Categoria(i, "Dúvida");
        var etapas = new List<Esclari.Api.Dados.Fluxos.EtapaFluxo.Dados>
        {
            Etapa(DestinosEtapa.Setor, lideres.Id, prazoPrimeira),
            Etapa(DestinosEtapa.Setor, coordenacao.Id, tresEtapas ? prazoSegunda : null),
        };
        if (tresEtapas) etapas.Add(Etapa(DestinosEtapa.Setor, secretaria.Id));
        await f.Fluxo(i, duvida, cursoId, semestre, [.. etapas]);
        return new Cadeia(f, i, await f.AlunoLogado(i), duvida, lideres, coordenacao, secretaria,
            await f.Atendente(i, lideres), await f.Atendente(i, coordenacao), await f.Atendente(i, secretaria));
    }

    public static async Task<Cadeia> ComDoisCaminhos(EsclariFactory f)
    {
        var c = await Criar(f);
        await f.Db(c.I.Id, async db =>
        {
            (await db.Cursos.SingleAsync()).DefinirCoordenacao(c.Coordenacao.Id);
            await db.SaveChangesAsync();
        });
        await f.Caminhos(c.I, c.Duvida, true,
            Caminho([Se(CondicaoCaminho.Turno, "NOTURNO")], Etapa(DestinosEtapa.Setor, c.Lideres.Id, 24), Etapa(DestinosEtapa.Setor, c.Coordenacao.Id)),
            Caminho([], Etapa(DestinosEtapa.CoordenacaoCurso, prazoHoras: 72), Etapa(DestinosEtapa.Setor, c.Secretaria.Id)));
        return c;
    }

    public Agendador Agendador => F.Services.GetRequiredService<Agendador>();

    public async Task<string> Transferir(Aluno? aluno = null, Categoria? categoria = null)
    {
        aluno ??= Aluno;
        F.Llm.Devolver(new { tipo = "pergunta", texto = "Pode detalhar?", categoriaId = (categoria ?? Duvida).Id });
        var id = (await (await aluno.Cliente.PostAsJsonAsync("/api/conversas", new { mensagem = "preciso de ajuda" })).Json()).GetProperty("conversaId").GetInt64();
        var r = await aluno.Cliente.PostAsJsonAsync($"/api/conversas/{id}/transferir", new { });
        Assert.Equal(System.Net.HttpStatusCode.Created, r.StatusCode);
        return (await r.Json()).GetProperty("numero").GetString()!;
    }

    public async Task<string> Direto()
    {
        var r = await Aluno.Cliente.PostAsJsonAsync("/api/atendimento-direto", new { descricao = "Preciso de ajuda" });
        Assert.Equal(System.Net.HttpStatusCode.Created, r.StatusCode);
        return (await r.Json()).GetProperty("numero").GetString()!;
    }

    public Task<Chamado> Ler(string numero) => F.Db(I.Id, db => db.Chamados.SingleAsync(c => c.Numero == numero));

    public Task<List<EventoChamado>> Eventos(string numero) =>
        F.Db(I.Id, db => db.EventosChamado.Where(e => db.Chamados.Any(c => c.Id == e.ChamadoId && c.Numero == numero)).OrderBy(e => e.Id).ToListAsync());

    public Task<HttpResponseMessage> Subir(HttpClient c, string numero, object? motivo = null) =>
        c.PostAsJsonAsync($"/api/chamados/{numero}/subir", new { motivo = motivo ?? "A coordenação resolve" });

    public async Task<JsonElement> Detalhe(HttpClient c, string numero) => await (await c.GetAsync($"/api/chamados/{numero}")).Json();

    public Task EntrouNaEtapaHa(string numero, TimeSpan quanto) =>
        F.Db(I.Id, db => db.Chamados.Where(c => c.Numero == numero).ExecuteUpdateAsync(s => s.SetProperty(c => c.EtapaDesde, F.Relogio.GetUtcNow().UtcDateTime - quanto)));
}
