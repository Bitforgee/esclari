using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Esclari.Api.Dados;
using Esclari.Api.Dados.Fluxos;
using Esclari.Api.Tests.Infra;
using static Esclari.Api.Tests.Infra.SementeAtendimento;

namespace Esclari.Api.Tests;

public class FluxoSimulacaoTests(EsclariFactory f) : IClassFixture<EsclariFactory>
{
    record Mundo(Instituicao I, HttpClient Admin, Categoria Duvida, Curso Ads, Curso Direito, Setor Financeiro, Setor Biblioteca, Setor CoordAds);

    async Task<Mundo> Montar()
    {
        var (i, admin) = await Admin.Criar(f);
        var coordAds = await f.Setor(i, "Coordenação ADS");
        var (ads, direito) = await f.Db(i.Id, async db =>
        {
            var a = Curso.Criar("ADS", coordAds.Id);
            var d = Curso.Criar("Direito");
            db.Cursos.AddRange(a, d);
            await db.SaveChangesAsync();
            return (a, d);
        });
        return new Mundo(i, admin, await f.Categoria(i, "Dúvida"), ads, direito, await f.Setor(i, "Financeiro"), await f.Setor(i, "Biblioteca"), coordAds);
    }

    static Task<HttpResponseMessage> Simular(HttpClient admin, long fluxo, string versao, long cursoId, int semestre, string? turno = null, string? modalidade = null) =>
        admin.PostAsJsonAsync($"/api/admin/fluxos/{fluxo}/simular", new { versao, cursoId, semestre, turno, modalidade });

    async Task<int[]> Contagens(Mundo m) => await f.Db(m.I.Id, async db =>
        new[] { await db.Chamados.CountAsync(), await db.Fluxos.CountAsync(), await db.VersoesFluxo.CountAsync(), await db.CaminhosFluxo.CountAsync(), await db.EtapasFluxo.CountAsync() });

    [Fact]
    public async Task Simula_sem_gravar()
    {
        var m = await Montar();
        var fluxo = await f.Fluxo(m.I, m.Duvida, m.Ads.Id, 3, Etapa(DestinosEtapa.Setor, m.Financeiro.Id, prazoHoras: 24), Etapa(DestinosEtapa.CoordenacaoCurso));
        var antes = await Contagens(m);

        var r = await Simular(m.Admin, fluxo.Id, "VIGENTE", m.Ads.Id, 3);

        Assert.Equal(HttpStatusCode.OK, r.StatusCode);
        var j = await r.Json();
        var etapas = j.GetProperty("etapas").EnumerateArray().ToList();
        Assert.Equal([(1, "SETOR", "Financeiro", "RESOLVIDA"), (2, "COORDENACAO_CURSO", "Coordenação ADS", "RESOLVIDA")],
            etapas.Select(e => (e.GetProperty("ordem").GetInt32(), e.GetProperty("destino").GetString(), e.GetProperty("setor").GetString(), e.GetProperty("situacao").GetString())));
        Assert.Equal("Financeiro", j.GetProperty("inicial").GetString());
        var caminho = j.GetProperty("caminho");
        Assert.Equal((1, false), (caminho.GetProperty("ordem").GetInt32(), caminho.GetProperty("padrao").GetBoolean()));
        Assert.Equal(antes, await Contagens(m));
    }

    [Fact]
    public async Task Simula_o_rascunho_e_recusa_versao_que_nao_existe()
    {
        var m = await Montar();
        var fluxo = await f.Fluxo(m.I, m.Duvida, null, null, false, Etapa(DestinosEtapa.Setor, m.Biblioteca.Id));

        var rascunho = await Simular(m.Admin, fluxo.Id, "RASCUNHO", m.Ads.Id, 1);
        var vigente = await Simular(m.Admin, fluxo.Id, "VIGENTE", m.Ads.Id, 1);

        Assert.Equal(HttpStatusCode.OK, rascunho.StatusCode);
        var j = await rascunho.Json();
        Assert.Equal("Biblioteca", j.GetProperty("inicial").GetString());
        Assert.Equal((1, true), (j.GetProperty("caminho").GetProperty("ordem").GetInt32(), j.GetProperty("caminho").GetProperty("padrao").GetBoolean()));
        Assert.Equal(HttpStatusCode.BadRequest, vigente.StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await Simular(m.Admin, fluxo.Id, "OUTRA", m.Ads.Id, 1)).StatusCode);
    }

    [Fact]
    public async Task Etapa_nao_resolvida_com_motivo()
    {
        var m = await Montar();
        var fluxo = await f.Fluxo(m.I, m.Duvida, null, null, Etapa(DestinosEtapa.LiderancaSemestre), Etapa(DestinosEtapa.CoordenacaoCurso), Etapa(DestinosEtapa.Setor, m.Biblioteca.Id));

        var j = await (await Simular(m.Admin, fluxo.Id, "VIGENTE", m.Direito.Id, 2)).Json();

        var etapas = j.GetProperty("etapas").EnumerateArray().ToList();
        Assert.Equal([("NAO_RESOLVIDA", "Sem liderança disponível", (string?)null), ("NAO_RESOLVIDA", "Curso sem coordenação", null), ("RESOLVIDA", null, "Biblioteca")],
            etapas.Select(e => (e.GetProperty("situacao").GetString()!, e.GetProperty("motivo").GetString(), e.GetProperty("setor").GetString())));
        Assert.Equal("Biblioteca", j.GetProperty("inicial").GetString());
    }

    [Fact]
    public async Task Informa_o_caminho_que_vale_pelo_turno()
    {
        var m = await Montar();
        var fluxo = await f.Caminhos(m.I, m.Duvida, true,
            Caminho([Se(CondicaoCaminho.Turno, "NOTURNO")], Etapa(DestinosEtapa.Setor, m.Financeiro.Id)), Caminho([], Etapa(DestinosEtapa.Setor, m.Biblioteca.Id)));

        var noturno = await (await Simular(m.Admin, fluxo.Id, "VIGENTE", m.Ads.Id, 3, turno: "NOTURNO")).Json();
        var semTurno = await (await Simular(m.Admin, fluxo.Id, "VIGENTE", m.Ads.Id, 3)).Json();

        Assert.Equal((1, false, "Financeiro"), (noturno.GetProperty("caminho").GetProperty("ordem").GetInt32(), noturno.GetProperty("caminho").GetProperty("padrao").GetBoolean(), noturno.GetProperty("inicial").GetString()));
        Assert.Equal((2, true, "Biblioteca"), (semTurno.GetProperty("caminho").GetProperty("ordem").GetInt32(), semTurno.GetProperty("caminho").GetProperty("padrao").GetBoolean(), semTurno.GetProperty("inicial").GetString()));
    }

    [Fact]
    public async Task Simulacao_igual_a_transferencia_real()
    {
        var m = await Montar();
        var fluxo = await f.Caminhos(m.I, m.Duvida, true,
            Caminho([Se(CondicaoCaminho.Curso, m.Ads.Id), Se(CondicaoCaminho.Semestre, 3)], Etapa(DestinosEtapa.Setor, m.Biblioteca.Id), Etapa(DestinosEtapa.CoordenacaoCurso)),
            Caminho([Se(CondicaoCaminho.Curso, m.Ads.Id)], Etapa(DestinosEtapa.CoordenacaoCurso)),
            Caminho([Se(CondicaoCaminho.Turno, "NOTURNO"), Se(CondicaoCaminho.Modalidade, "EAD", "PRESENCIAL")], Etapa(DestinosEtapa.Setor, m.Financeiro.Id)),
            Caminho([], Etapa(DestinosEtapa.CoordenacaoCurso), Etapa(DestinosEtapa.Setor, m.Financeiro.Id)));
        var alunos = new (Curso curso, int semestre, string? turno, string? modalidade)[]
        {
            (m.Ads, 3, null, null), (m.Ads, 5, "NOTURNO", "EAD"), (m.Ads, 1, null, null), (m.Direito, 3, "NOTURNO", "EAD"), (m.Direito, 12, "NOTURNO", "SEMIPRESENCIAL"), (m.Direito, 1, null, "EAD"),
        };

        foreach (var (curso, semestre, turno, modalidade) in alunos)
        {
            var aluno = await f.AlunoLogado(m.I);
            await f.Db(m.I.Id, db => db.Matriculas.Where(x => x.UsuarioId == aluno.Usuario.Id)
                .ExecuteUpdateAsync(s => s.SetProperty(x => x.CursoId, curso.Id).SetProperty(x => x.Semestre, semestre).SetProperty(x => x.Turno, turno).SetProperty(x => x.Modalidade, modalidade)));

            var inicial = (await (await Simular(m.Admin, fluxo.Id, "VIGENTE", curso.Id, semestre, turno, modalidade)).Json()).GetProperty("inicial").GetString();
            f.Llm.Devolver(new { tipo = "pergunta", texto = "Pode detalhar?", categoriaId = m.Duvida.Id });
            var conversa = (await (await aluno.Cliente.PostAsJsonAsync("/api/conversas", new { mensagem = "ajuda" })).Json()).GetProperty("conversaId").GetInt64();
            var real = (await (await aluno.Cliente.PostAsJsonAsync($"/api/conversas/{conversa}/transferir", new { })).Json()).GetProperty("setor").GetString();

            Assert.Equal(real, inicial);
        }
    }
}
