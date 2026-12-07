using System.Net;
using System.Net.Http.Json;
using Microsoft.EntityFrameworkCore;
using Esclari.Api.Dados;
using Esclari.Api.Dados.Fluxos;
using Esclari.Api.Tests.Infra;
using static Esclari.Api.Tests.Infra.SementeAtendimento;

namespace Esclari.Api.Tests;

public class FluxoRoteamentoTests(EsclariFactory f) : IClassFixture<EsclariFactory>
{
    record Mundo(Instituicao I, Curso Ads, Curso Direito, Categoria Duvida, Setor Financeiro, Setor Secretaria, Setor Biblioteca, Setor Triagem);

    async Task<Mundo> Montar()
    {
        var i = await f.Instituicao();
        var (ads, direito) = await f.Db(i.Id, async db =>
        {
            var a = Curso.Criar("ADS");
            var d = Curso.Criar("Direito");
            db.Cursos.AddRange(a, d);
            await db.SaveChangesAsync();
            return (a, d);
        });
        return new Mundo(i, ads, direito, await f.Categoria(i, "Dúvida"), await f.Setor(i, "Financeiro"), await f.Setor(i, "Secretaria"), await f.Setor(i, "Biblioteca"),
            await f.Db(i.Id, db => db.Setores.SingleAsync(s => s.Nome == "Triagem")));
    }

    async Task<Aluno> AlunoDe(Mundo m, Curso curso, int semestre, string? turno = null, string? modalidade = null)
    {
        var aluno = await f.AlunoLogado(m.I);
        await f.Db(m.I.Id, db => db.Matriculas.Where(x => x.UsuarioId == aluno.Usuario.Id)
            .ExecuteUpdateAsync(s => s.SetProperty(x => x.CursoId, curso.Id).SetProperty(x => x.Semestre, semestre).SetProperty(x => x.Turno, turno).SetProperty(x => x.Modalidade, modalidade)));
        return aluno;
    }

    async Task<(string Numero, string Setor)> Transferir(Aluno aluno, Categoria categoria, long? matriculaId = null)
    {
        f.Llm.Devolver(new { tipo = "pergunta", texto = "Pode detalhar?", categoriaId = categoria.Id });
        var id = (await (await aluno.Cliente.PostAsJsonAsync("/api/conversas", new { mensagem = "preciso de ajuda" })).Json()).GetProperty("conversaId").GetInt64();
        var r = await aluno.Cliente.PostAsJsonAsync($"/api/conversas/{id}/transferir", new { matriculaId });
        Assert.Equal(HttpStatusCode.Created, r.StatusCode);
        var j = await r.Json();
        return (j.GetProperty("numero").GetString()!, j.GetProperty("setor").GetString()!);
    }

    Task<Chamado> Ler(Mundo m, string numero) => f.Db(m.I.Id, db => db.Chamados.SingleAsync(c => c.Numero == numero));

    async Task<Fluxo> FluxoComCaminhos(Mundo m)
    {
        var padrao = await f.Db(m.I.Id, db => db.Categorias.SingleAsync(c => c.Padrao));
        await f.Fluxo(m.I, padrao, null, null, Etapa(DestinosEtapa.Setor, m.Triagem.Id));
        return await f.Caminhos(m.I, m.Duvida, true,
            Caminho([Se(CondicaoCaminho.Curso, m.Ads.Id), Se(CondicaoCaminho.Turno, "NOTURNO")], Etapa(DestinosEtapa.Setor, m.Biblioteca.Id)),
            Caminho([Se(CondicaoCaminho.Semestre, 5)], Etapa(DestinosEtapa.Setor, m.Secretaria.Id)),
            Caminho([], Etapa(DestinosEtapa.Setor, m.Financeiro.Id)));
    }

    static CaminhoFluxo PrimeiroCaminho(params CondicaoCaminho.Dados[] condicoes)
    {
        var fluxo = Dados.Fluxos.Fluxo.Criar(1);
        var etapas = new[] { new EtapaFluxo.Dados(DestinosEtapa.CoordenacaoCurso, null, null) };
        fluxo.SalvarRascunho([new CaminhoFluxo.Dados(condicoes, etapas), Dados.Fluxos.Fluxo.CaminhoPadrao(etapas)]);
        return fluxo.Rascunho!.Caminhos[0];
    }

    static CondicaoCaminho.Dados Condicao(string atributo, params string[] valores) => new(atributo, valores);

    static readonly RoteamentoDeFluxo.Aluno DeEnfermagem = new(7, 2, "MATUTINO", "PRESENCIAL");

    [Fact]
    public void Curso_de_outro_valor_falha_no_curso() =>
        Assert.Equal("CURSO", RoteamentoDeFluxo.AtributoQueFalha(PrimeiroCaminho(Condicao(CondicaoCaminho.Curso, "8")), DeEnfermagem));

    [Fact]
    public void Curso_e_turno_falhando_informa_o_curso()
    {
        var caminho = PrimeiroCaminho(Condicao(CondicaoCaminho.Turno, "NOTURNO"), Condicao(CondicaoCaminho.Curso, "8"));

        Assert.Equal("CURSO", RoteamentoDeFluxo.AtributoQueFalha(caminho, DeEnfermagem));
    }

    [Fact]
    public void Semestre_falha_antes_de_turno_e_modalidade()
    {
        var caminho = PrimeiroCaminho(Condicao(CondicaoCaminho.Modalidade, "EAD"), Condicao(CondicaoCaminho.Turno, "NOTURNO"), Condicao(CondicaoCaminho.Semestre, "5"), Condicao(CondicaoCaminho.Curso, "7"));

        Assert.Equal("SEMESTRE", RoteamentoDeFluxo.AtributoQueFalha(caminho, DeEnfermagem));
    }

    [Fact]
    public void Aluno_sem_turno_falha_no_turno() =>
        Assert.Equal("TURNO", RoteamentoDeFluxo.AtributoQueFalha(PrimeiroCaminho(Condicao(CondicaoCaminho.Turno, "NOTURNO")), DeEnfermagem with { Turno = null }));

    [Fact]
    public void Modalidade_fora_dos_marcados_falha_na_modalidade() =>
        Assert.Equal("MODALIDADE", RoteamentoDeFluxo.AtributoQueFalha(PrimeiroCaminho(Condicao(CondicaoCaminho.Modalidade, "EAD", "SEMIPRESENCIAL")), DeEnfermagem));

    [Fact]
    public void Todas_as_condicoes_casando_nao_ha_atributo_que_falha()
    {
        var caminho = PrimeiroCaminho(Condicao(CondicaoCaminho.Curso, "7", "9"), Condicao(CondicaoCaminho.Semestre, "2"), Condicao(CondicaoCaminho.Turno, "MATUTINO"), Condicao(CondicaoCaminho.Modalidade, "PRESENCIAL"));

        Assert.Null(RoteamentoDeFluxo.AtributoQueFalha(caminho, DeEnfermagem));
        Assert.True(RoteamentoDeFluxo.Casa(caminho, DeEnfermagem));
    }

    [Fact]
    public async Task Primeiro_caminho_que_casa_vence_e_senao_o_padrao()
    {
        var m = await Montar();
        var fluxo = await FluxoComCaminhos(m);
        var caminhos = await f.Db(m.I.Id, db => db.CaminhosFluxo.Where(c => db.VersoesFluxo.Any(v => v.Id == c.VersaoFluxoId && v.FluxoId == fluxo.Id)).OrderBy(c => c.Ordem).ToListAsync());

        var noturno = await Transferir(await AlunoDe(m, m.Ads, 3, turno: "NOTURNO"), m.Duvida);
        var quintoSemestre = await Transferir(await AlunoDe(m, m.Ads, 5, turno: "MATUTINO"), m.Duvida);
        var noturnoNoQuinto = await Transferir(await AlunoDe(m, m.Ads, 5, turno: "NOTURNO"), m.Duvida);
        var outroCurso = await Transferir(await AlunoDe(m, m.Direito, 3, turno: "NOTURNO"), m.Duvida);

        Assert.Equal(["Biblioteca", "Secretaria", "Biblioteca", "Financeiro"], [noturno.Setor, quintoSemestre.Setor, noturnoNoQuinto.Setor, outroCurso.Setor]);
        Assert.Equal([caminhos[0].Id, caminhos[1].Id, caminhos[0].Id, caminhos[2].Id], [(await Ler(m, noturno.Numero)).CaminhoFluxoId!.Value, (await Ler(m, quintoSemestre.Numero)).CaminhoFluxoId!.Value,
            (await Ler(m, noturnoNoQuinto.Numero)).CaminhoFluxoId!.Value, (await Ler(m, outroCurso.Numero)).CaminhoFluxoId!.Value]);
    }

    [Fact]
    public async Task Matricula_sem_turno_nao_casa_em_condicao_de_turno_e_cai_no_padrao()
    {
        var m = await Montar();
        await FluxoComCaminhos(m);

        var (numero, setor) = await Transferir(await AlunoDe(m, m.Ads, 3), m.Duvida);

        Assert.Equal("Financeiro", setor);
        Assert.True((await Ler(m, numero)).CaminhoFluxoId is not null);
    }

    [Fact]
    public async Task Matricula_sem_turno_pula_o_caminho_de_turno_e_avalia_o_seguinte()
    {
        var m = await Montar();
        await FluxoComCaminhos(m);

        var (numero, setor) = await Transferir(await AlunoDe(m, m.Ads, 5), m.Duvida);

        Assert.Equal("Secretaria", setor);
        var caminho = await f.Db(m.I.Id, db => db.CaminhosFluxo.SingleAsync(c => c.Id == db.Chamados.Single(x => x.Numero == numero).CaminhoFluxoId));
        Assert.Equal(2, caminho.Ordem);
    }

    [Fact]
    public async Task Atendimento_direto_tambem_grava_o_caminho_do_fluxo_de_nao_classificado()
    {
        var m = await Montar();
        var padrao = await f.Db(m.I.Id, db => db.Categorias.SingleAsync(c => c.Padrao));
        await f.Caminhos(m.I, padrao, true, Caminho([Se(CondicaoCaminho.Turno, "NOTURNO")], Etapa(DestinosEtapa.Setor, m.Biblioteca.Id)), Caminho([], Etapa(DestinosEtapa.Setor, m.Triagem.Id)));
        var noturno = await AlunoDe(m, m.Ads, 3, turno: "NOTURNO");
        var diurno = await AlunoDe(m, m.Ads, 3, turno: "MATUTINO");

        var doNoturno = await Ler(m, (await (await noturno.Cliente.PostAsJsonAsync("/api/atendimento-direto", new { descricao = "Preciso de ajuda" })).Json()).GetProperty("numero").GetString()!);
        var doDiurno = await Ler(m, (await (await diurno.Cliente.PostAsJsonAsync("/api/atendimento-direto", new { descricao = "Preciso de ajuda" })).Json()).GetProperty("numero").GetString()!);

        var caminhos = await f.Db(m.I.Id, db => db.CaminhosFluxo.OrderBy(c => c.Id).ToListAsync());
        var (c1, c2) = (caminhos.Single(c => c.Id == doNoturno.CaminhoFluxoId), caminhos.Single(c => c.Id == doDiurno.CaminhoFluxoId));
        Assert.Equal((m.Biblioteca.Id, 1, false, m.Triagem.Id, 2, true), (doNoturno.SetorId, c1.Ordem, c1.Padrao, doDiurno.SetorId, c2.Ordem, c2.Padrao));
        Assert.Equal((1, c1.VersaoFluxoId, 1, c2.VersaoFluxoId), (doNoturno.EtapaOrdem, doNoturno.VersaoFluxoId, doDiurno.EtapaOrdem, doDiurno.VersaoFluxoId));
    }

    [Fact]
    public async Task Chamado_guarda_versao_caminho_etapa_e_entrada()
    {
        var m = await Montar();
        var fluxo = await f.Fluxo(m.I, m.Duvida, null, null, Etapa(DestinosEtapa.Setor, m.Financeiro.Id), Etapa(DestinosEtapa.Setor, m.Secretaria.Id));
        var versao = await f.Db(m.I.Id, db => db.VersoesFluxo.Include(v => v.Caminhos).SingleAsync(v => v.FluxoId == fluxo.Id));
        f.Relogio.SetUtcNow(new DateTimeOffset(2026, 11, 3, 9, 30, 0, TimeSpan.Zero));

        var (numero, setor) = await Transferir(await AlunoDe(m, m.Ads, 3), m.Duvida);

        var chamado = await Ler(m, numero);
        Assert.Equal("Financeiro", setor);
        Assert.Equal((versao.Id, versao.Caminhos.Single().Id, 1, f.Relogio.GetUtcNow().UtcDateTime), (chamado.VersaoFluxoId, chamado.CaminhoFluxoId, chamado.EtapaOrdem, chamado.EtapaDesde));
    }

    [Fact]
    public async Task Fluxo_so_com_rascunho_e_ignorado()
    {
        var m = await Montar();
        var padrao = await f.Db(m.I.Id, db => db.Categorias.SingleAsync(c => c.Padrao));
        await f.Fluxo(m.I, padrao, null, null, Etapa(DestinosEtapa.Setor, m.Financeiro.Id));
        await f.Fluxo(m.I, m.Duvida, m.Ads.Id, 3, false, Etapa(DestinosEtapa.Setor, m.Biblioteca.Id));
        var geral = await f.Db(m.I.Id, db => db.VersoesFluxo.Where(v => db.Fluxos.Any(x => x.Id == v.FluxoId && x.CategoriaId == padrao.Id) && v.PublicadaEm != null).OrderByDescending(v => v.Numero).FirstAsync());

        var (numero, setor) = await Transferir(await AlunoDe(m, m.Ads, 3), m.Duvida);

        Assert.Equal("Financeiro", setor);
        Assert.Equal(geral.Id, (await Ler(m, numero)).VersaoFluxoId);
    }

    [Fact]
    public async Task Sem_fluxo_publicado_segue_o_fluxo_geral_de_nao_classificado()
    {
        var m = await Montar();
        var padrao = await f.Db(m.I.Id, db => db.Categorias.SingleAsync(c => c.Padrao));
        var comRascunho = await f.Categoria(m.I, "Só rascunho");
        await f.Fluxo(m.I, comRascunho, null, null, false, Etapa(DestinosEtapa.Setor, m.Financeiro.Id));
        await f.Fluxo(m.I, padrao, null, null, Etapa(DestinosEtapa.Setor, m.Financeiro.Id));
        var aluno = await AlunoDe(m, m.Ads, 3);

        foreach (var categoria in new[] { m.Duvida, comRascunho, padrao })
        {
            var (numero, setor) = await Transferir(aluno, categoria);
            var chamado = await Ler(m, numero);
            Assert.Equal("Financeiro", setor);
            Assert.Equal((true, 1), (chamado.VersaoFluxoId is not null, chamado.EtapaOrdem));
        }
    }

    [Fact]
    public async Task Coordenacao_do_curso_da_matricula()
    {
        var m = await Montar();
        var (coordAds, coordDireito) = (await f.Setor(m.I, "Coordenação ADS"), await f.Setor(m.I, "Coordenação Direito"));
        await f.Db(m.I.Id, async db =>
        {
            await db.Cursos.Where(c => c.Id == m.Ads.Id).ExecuteUpdateAsync(s => s.SetProperty(c => c.SetorCoordenacaoId, coordAds.Id));
            await db.Cursos.Where(c => c.Id == m.Direito.Id).ExecuteUpdateAsync(s => s.SetProperty(c => c.SetorCoordenacaoId, coordDireito.Id));
        });
        await f.Fluxo(m.I, m.Duvida, null, null, Etapa(DestinosEtapa.CoordenacaoCurso));
        var aluno = await AlunoDe(m, m.Ads, 3);
        var daSegunda = await f.Db(m.I.Id, async db =>
        {
            return (await db.AdicionarMatricula(aluno.Usuario.Id, m.Direito.Id, "3000000001", 2)).Id;
        });

        var (numero, setor) = await Transferir(aluno, m.Duvida, daSegunda);

        Assert.Equal("Coordenação Direito", setor);
        Assert.Equal(1, (await Ler(m, numero)).EtapaOrdem);
    }

    [Fact]
    public async Task Etapa_que_nao_resolve_passa_para_a_seguinte()
    {
        var m = await Montar();
        await f.Fluxo(m.I, m.Duvida, m.Ads.Id, null, Etapa(DestinosEtapa.CoordenacaoCurso), Etapa(DestinosEtapa.Setor, m.Secretaria.Id));
        var soCoordenacao = await f.Categoria(m.I, "Só coordenação");
        await f.Fluxo(m.I, soCoordenacao, m.Ads.Id, null, Etapa(DestinosEtapa.CoordenacaoCurso));
        var aluno = await AlunoDe(m, m.Ads, 3);

        var (numero, setor) = await Transferir(aluno, m.Duvida);
        var (numeroSemSaida, setorSemSaida) = await Transferir(aluno, soCoordenacao);

        var chamado = await Ler(m, numero);
        Assert.Equal("Secretaria", setor);
        Assert.Equal(2, chamado.EtapaOrdem);
        var semSaida = await Ler(m, numeroSemSaida);
        Assert.Equal("Triagem", setorSemSaida);
        Assert.Equal((1, true), (semSaida.EtapaOrdem, semSaida.VersaoFluxoId is not null));
    }
}
