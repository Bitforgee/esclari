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

    static object E(string destino, long? setorId = null, int? prazoHoras = null) => new { destino, setorId, prazoHoras };

    static object C(object[] condicoes, params object[] etapas) => new { condicoes, etapas };

    static object Quando(string atributo, params object[] valores) => new { atributo, valores = valores.Select(v => v.ToString()).ToArray() };

    static Task<HttpResponseMessage> SimularCom(HttpClient admin, long fluxo, string versao, object[]? caminhos, long cursoId, int semestre = 2, string? turno = null, string? modalidade = null) =>
        admin.PostAsJsonAsync($"/api/admin/fluxos/{fluxo}/simular", new { versao, cursoId, semestre, turno, modalidade, caminhos });

    static async Task<string> Listado(HttpClient admin, long fluxo)
    {
        var lista = await (await admin.GetAsync("/api/admin/fluxos")).Json();
        return lista.EnumerateArray().Single(x => x.GetProperty("id").GetInt64() == fluxo).GetRawText();
    }

    static async Task Recusa(HttpResponseMessage r, string campo, string mensagem)
    {
        Assert.Equal(HttpStatusCode.BadRequest, r.StatusCode);
        var erros = (await r.Json()).GetProperty("errors");
        Assert.True(erros.TryGetProperty(campo, out var doCampo), erros.GetRawText());
        Assert.Equal(mensagem, doCampo[0].GetString());
    }

    static (int, bool, string?)[] Avaliados(JsonElement j) =>
        [.. j.GetProperty("caminhos").EnumerateArray().Select(c => (c.GetProperty("ordem").GetInt32(), c.GetProperty("casa").GetBoolean(), c.GetProperty("falhou").GetString()))];

    static (int, bool) Vale(JsonElement j) => (j.GetProperty("caminho").GetProperty("ordem").GetInt32(), j.GetProperty("caminho").GetProperty("padrao").GetBoolean());

    [Fact]
    public async Task Simular_edicao_nao_grava_nada()
    {
        var m = await Montar();
        var fluxo = await f.Fluxo(m.I, m.Duvida, null, null, Etapa(DestinosEtapa.Setor, m.Biblioteca.Id));
        var salvo = await m.Admin.PutAsJsonAsync($"/api/admin/fluxos/{fluxo.Id}/rascunho", new { caminhos = new[] { C([], E("COORDENACAO_CURSO")) } });
        Assert.Equal(HttpStatusCode.OK, salvo.StatusCode);
        var (antes, contagens) = (await Listado(m.Admin, fluxo.Id), await Contagens(m));
        object[] edicao = [C([Quando("CURSO", m.Ads.Id)], E("SETOR", m.Financeiro.Id, 48), E("COORDENACAO_CURSO")), C([], E("SETOR", m.Biblioteca.Id))];

        var daAds = await SimularCom(m.Admin, fluxo.Id, "EDICAO", edicao, m.Ads.Id);
        var doDireito = await SimularCom(m.Admin, fluxo.Id, "EDICAO", edicao, m.Direito.Id);

        Assert.Equal(HttpStatusCode.OK, daAds.StatusCode);
        var (ads, direito) = (await daAds.Json(), await doDireito.Json());
        Assert.Equal((1, false), Vale(ads));
        Assert.Equal("Financeiro", ads.GetProperty("inicial").GetString());
        Assert.Equal(["Financeiro", "Coordenação ADS"], ads.GetProperty("etapas").EnumerateArray().Select(e => e.GetProperty("setor").GetString()));
        Assert.Equal((2, true), Vale(direito));
        Assert.Equal("Biblioteca", direito.GetProperty("inicial").GetString());
        Assert.Equal(antes, await Listado(m.Admin, fluxo.Id));
        Assert.Equal(contagens, await Contagens(m));
    }

    [Fact]
    public async Task Edicao_com_onze_caminhos_e_recusada()
    {
        var m = await Montar();
        var fluxo = await f.Fluxo(m.I, m.Duvida, null, null, Etapa(DestinosEtapa.Setor, m.Biblioteca.Id));
        object[] onze = [.. Enumerable.Range(1, 10).Select(n => C([Quando("SEMESTRE", n)], E("SETOR", m.Biblioteca.Id))), C([], E("SETOR", m.Biblioteca.Id))];

        await Recusa(await SimularCom(m.Admin, fluxo.Id, "EDICAO", onze, m.Ads.Id), "caminhos", "Um fluxo tem até 10 caminhos.");
    }

    [Fact]
    public async Task Edicao_passa_pela_mesma_validacao_do_rascunho()
    {
        var m = await Montar();
        var fluxo = await f.Fluxo(m.I, m.Duvida, null, null, Etapa(DestinosEtapa.Setor, m.Biblioteca.Id));

        await Recusa(await SimularCom(m.Admin, fluxo.Id, "EDICAO", null, m.Ads.Id), "caminhos", "O fluxo precisa de ao menos um caminho.");
        await Recusa(await SimularCom(m.Admin, fluxo.Id, "EDICAO", [C([], E("SETOR"))], m.Ads.Id), "caminhos", "Escolha um setor ativo da instituição.");
    }

    [Fact]
    public async Task Versao_desconhecida_e_recusada()
    {
        var m = await Montar();
        var fluxo = await f.Fluxo(m.I, m.Duvida, null, null, Etapa(DestinosEtapa.Setor, m.Biblioteca.Id));

        await Recusa(await SimularCom(m.Admin, fluxo.Id, "PUBLICADA", null, m.Ads.Id), "versao", "A versão deve ser RASCUNHO, VIGENTE ou EDICAO.");
    }

    [Fact]
    public async Task Rascunho_ignora_os_caminhos_do_corpo()
    {
        var m = await Montar();
        var fluxo = await f.Fluxo(m.I, m.Duvida, null, null, false, Etapa(DestinosEtapa.Setor, m.Biblioteca.Id));

        var r = await SimularCom(m.Admin, fluxo.Id, "RASCUNHO", [C([], E("SETOR", m.Financeiro.Id))], m.Ads.Id);

        Assert.Equal(HttpStatusCode.OK, r.StatusCode);
        Assert.Equal("Biblioteca", (await r.Json()).GetProperty("inicial").GetString());
    }

    [Fact]
    public async Task Vigente_ignora_os_caminhos_do_corpo()
    {
        var m = await Montar();
        var fluxo = await f.Fluxo(m.I, m.Duvida, null, null, Etapa(DestinosEtapa.Setor, m.Biblioteca.Id));

        var r = await SimularCom(m.Admin, fluxo.Id, "VIGENTE", [C([], E("SETOR", m.Financeiro.Id))], m.Ads.Id);

        Assert.Equal(HttpStatusCode.OK, r.StatusCode);
        Assert.Equal("Biblioteca", (await r.Json()).GetProperty("inicial").GetString());
    }

    [Fact]
    public async Task Resposta_traz_o_resultado_de_cada_caminho_ate_o_que_vale()
    {
        var m = await Montar();
        var fluxo = await f.Caminhos(m.I, m.Duvida, true,
            Caminho([Se(CondicaoCaminho.Curso, m.Direito.Id)], Etapa(DestinosEtapa.Setor, m.Financeiro.Id)),
            Caminho([Se(CondicaoCaminho.Modalidade, "EAD")], Etapa(DestinosEtapa.Setor, m.Financeiro.Id)),
            Caminho([Se(CondicaoCaminho.Semestre, 2)], Etapa(DestinosEtapa.Setor, m.Biblioteca.Id)),
            Caminho([], Etapa(DestinosEtapa.Setor, m.Financeiro.Id)));

        var j = await (await Simular(m.Admin, fluxo.Id, "VIGENTE", m.Ads.Id, 2, modalidade: "PRESENCIAL")).Json();

        Assert.Equal([(1, false, "CURSO"), (2, false, "MODALIDADE"), (3, true, null)], Avaliados(j));
        Assert.Equal((3, false), Vale(j));
    }

    [Fact]
    public async Task Quando_vale_o_padrao_o_ultimo_item_casa()
    {
        var m = await Montar();
        var fluxo = await f.Caminhos(m.I, m.Duvida, true,
            Caminho([Se(CondicaoCaminho.Turno, "NOTURNO"), Se(CondicaoCaminho.Curso, m.Direito.Id)], Etapa(DestinosEtapa.Setor, m.Financeiro.Id)),
            Caminho([Se(CondicaoCaminho.Turno, "NOTURNO")], Etapa(DestinosEtapa.Setor, m.Financeiro.Id)),
            Caminho([], Etapa(DestinosEtapa.Setor, m.Biblioteca.Id)));

        var j = await (await Simular(m.Admin, fluxo.Id, "VIGENTE", m.Ads.Id, 2, turno: "MATUTINO")).Json();

        Assert.Equal([(1, false, "CURSO"), (2, false, "TURNO"), (3, true, null)], Avaliados(j));
        Assert.Equal((3, true), Vale(j));
    }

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
