using Esclari.Api.Dados;
using Esclari.Api.Dados.Fluxos;
using static Esclari.Api.Dados.Fluxos.RoteamentoDeFluxo;

namespace Esclari.Api.Tests;

public class FluxoDominioTests
{
    static readonly DateTime Agora = new(2026, 11, 2, 12, 0, 0, DateTimeKind.Utc);

    static EtapaFluxo.Dados Coordenacao() => new(DestinosEtapa.CoordenacaoCurso, null, null);

    static CondicaoCaminho.Dados Se(string atributo, params string[] valores) => new(atributo, valores);

    static CaminhoFluxo.Dados Caminho(CondicaoCaminho.Dados[] condicoes) => new(condicoes, [Coordenacao()]);

    static Fluxo Publicado(params CaminhoFluxo.Dados[] caminhos)
    {
        var fluxo = Fluxo.Criar(1);
        fluxo.SalvarRascunho(caminhos);
        Assert.Null(fluxo.Publicar(Agora));
        return fluxo;
    }

    static EtapaFluxo Etapa(string destino, long? setorId = null) =>
        Publicado(Fluxo.CaminhoPadrao(new EtapaFluxo.Dados(destino, setorId, null))).Vigente!.CaminhoPadrao.Etapas.Single();

    static Setor UmSetor(long id, bool ativo) => Setor.Criar($"Setor {id}", ativo).ComId(id);

    static Contexto Ctx(long? coordenacao = null, long? lideranca = null) =>
        new(new Dictionary<long, Setor> { [1] = UmSetor(1, true), [2] = UmSetor(2, false), [7] = UmSetor(7, true), [9] = UmSetor(9, true) }, coordenacao, lideranca);

    static VersaoFluxo Versao() => Publicado(
        Caminho([Se(CondicaoCaminho.Curso, "5"), Se(CondicaoCaminho.Turno, "NOTURNO")]),
        Caminho([Se(CondicaoCaminho.Semestre, "3", "4")]),
        Caminho([Se(CondicaoCaminho.Modalidade, "EAD")]),
        Fluxo.CaminhoPadrao(Coordenacao())).Vigente!;

    [Theory]
    [InlineData(5, 3, "NOTURNO", "EAD", 1)]
    [InlineData(5, 3, "MATUTINO", "PRESENCIAL", 2)]
    [InlineData(6, 4, "NOTURNO", "PRESENCIAL", 2)]
    [InlineData(6, 1, "NOTURNO", "EAD", 3)]
    [InlineData(5, 1, "MATUTINO", "PRESENCIAL", 4)]
    [InlineData(5, 1, null, null, 4)]
    [InlineData(5, 3, null, "EAD", 2)]
    public void Primeiro_caminho_que_casa_vence_e_senao_o_padrao(long curso, int semestre, string? turno, string? modalidade, int esperado)
    {
        var caminho = RoteamentoDeFluxo.Caminho(Versao(), new RoteamentoDeFluxo.Aluno(curso, semestre, turno, modalidade));

        Assert.Equal((esperado, esperado == 4), (caminho.Ordem, caminho.Padrao));
    }

    [Fact]
    public void Condicao_casa_por_AND_entre_atributos_e_OR_dentro_do_atributo()
    {
        var versao = Publicado(Caminho([Se(CondicaoCaminho.Curso, "5", "6"), Se(CondicaoCaminho.Turno, "NOTURNO", "VESPERTINO")]), Fluxo.CaminhoPadrao(Coordenacao())).Vigente!;

        Assert.False(RoteamentoDeFluxo.Caminho(versao, new(5, 1, "NOTURNO", null)).Padrao);
        Assert.False(RoteamentoDeFluxo.Caminho(versao, new(6, 1, "VESPERTINO", null)).Padrao);
        Assert.True(RoteamentoDeFluxo.Caminho(versao, new(7, 1, "NOTURNO", null)).Padrao);
        Assert.True(RoteamentoDeFluxo.Caminho(versao, new(5, 1, "MATUTINO", null)).Padrao);
    }

    [Theory]
    [InlineData(DestinosEtapa.Setor, 1L, null, null, 1L, null)]
    [InlineData(DestinosEtapa.Setor, 2L, null, null, null, SetorInativo)]
    [InlineData(DestinosEtapa.Setor, 99L, null, null, null, SetorInativo)]
    [InlineData(DestinosEtapa.Setor, 1L, 7L, 9L, 1L, null)]
    [InlineData(DestinosEtapa.CoordenacaoCurso, null, 7L, null, 7L, null)]
    [InlineData(DestinosEtapa.CoordenacaoCurso, null, null, 9L, null, SemCoordenacao)]
    [InlineData(DestinosEtapa.LiderancaSemestre, null, null, 9L, 9L, null)]
    [InlineData(DestinosEtapa.LiderancaSemestre, null, 7L, null, null, SemLideranca)]
    public void Resolve_cada_tipo_de_destino(string destino, long? setorDaEtapa, long? coordenacao, long? lideranca, long? setor, string? motivo)
    {
        var r = Etapa(destino, setorDaEtapa);

        var resolucao = RoteamentoDeFluxo.Etapa(r, Ctx(coordenacao, lideranca));

        Assert.Equal((setor, motivo), (resolucao.SetorId, resolucao.Motivo));
        Assert.Equal(setor is not null, resolucao.Resolvida);
    }

    [Fact]
    public void Lideranca_sem_conversa_nao_resolve_e_o_proximo_passo_a_pula()
    {
        var fluxo = Publicado(Fluxo.CaminhoPadrao(new(DestinosEtapa.LiderancaSemestre, null, null), new(DestinosEtapa.CoordenacaoCurso, null, null)));
        var etapas = fluxo.Vigente!.CaminhoPadrao.Etapas;
        var contexto = Ctx(coordenacao: 7, lideranca: 9);

        Assert.Equal(SemConversa, Situacao(etapas[0], contexto, comLideranca: false).Motivo);
        Assert.Equal(9, Proximo(etapas, 0, contexto, comLideranca: true)!.SetorId);
        var pulou = Proximo(etapas, 0, contexto, comLideranca: false)!;
        Assert.Equal((7L, 2), (pulou.SetorId, pulou.Etapa.Ordem));
    }

    [Fact]
    public void Proximo_pula_a_etapa_que_nao_resolve_e_acaba_sem_resolver()
    {
        var fluxo = Publicado(Fluxo.CaminhoPadrao(new(DestinosEtapa.CoordenacaoCurso, null, null), new(DestinosEtapa.Setor, 2, null), new(DestinosEtapa.Setor, 1, null)));
        var etapas = fluxo.Vigente!.CaminhoPadrao.Etapas;

        Assert.Equal(3, Proximo(etapas, 0, Ctx(coordenacao: null), false)!.Etapa.Ordem);
        Assert.Equal(1, Proximo(etapas, 0, Ctx(coordenacao: 7), false)!.Etapa.Ordem);
        Assert.Null(Proximo(etapas, 3, Ctx(coordenacao: 7), false));
    }

    [Fact]
    public void Versao_publicada_numera_e_o_rascunho_descartado_some()
    {
        var fluxo = Publicado(Fluxo.CaminhoPadrao(Coordenacao()));
        Assert.Equal(1, fluxo.Vigente!.Numero);
        Assert.Null(fluxo.Rascunho);

        fluxo.SalvarRascunho([Fluxo.CaminhoPadrao(new(DestinosEtapa.Setor, 1, null), new(DestinosEtapa.CoordenacaoCurso, null, null))]);
        Assert.Equal(2, fluxo.Rascunho!.Numero);
        Assert.Equal(1, fluxo.Vigente!.Numero);
        Assert.Single(fluxo.Vigente.CaminhoPadrao.Etapas);

        Assert.Null(fluxo.DescartarRascunho());
        Assert.Null(fluxo.Rascunho);
        Assert.NotNull(fluxo.DescartarRascunho());
        Assert.NotNull(fluxo.Publicar(Agora));
        Assert.Equal(1, fluxo.Vigente!.Numero);
    }

    [Theory]
    [InlineData(DestinosEtapa.Setor, true, false)]
    [InlineData(DestinosEtapa.CoordenacaoCurso, true, false)]
    [InlineData(DestinosEtapa.LiderancaSemestre, false, true)]
    public void Visao_e_ciencia_vem_do_tipo(string destino, bool veTudo, bool pedeCiencia)
    {
        Assert.Equal(veTudo, DestinosEtapa.VeTudo(destino));
        Assert.Equal(pedeCiencia, DestinosEtapa.PedeCiencia(destino));

        var etapa = Etapa(destino, destino == DestinosEtapa.Setor ? 1 : null);
        var resolucao = Situacao(etapa, Ctx(coordenacao: 7, lideranca: 9), comLideranca: false);
        Assert.Equal(!pedeCiencia, resolucao.Resolvida);
        Assert.Equal(pedeCiencia ? SemConversa : null, resolucao.Motivo);
        Assert.True(Situacao(etapa, Ctx(coordenacao: 7, lideranca: 9), comLideranca: true).Resolvida);
    }

    [Fact]
    public void Todo_tipo_de_destino_tem_visao_definida()
    {
        Assert.Equal(3, DestinosEtapa.Todos.Length);
        Assert.Single(DestinosEtapa.Todos, d => DestinosEtapa.PedeCiencia(d));
        Assert.Single(DestinosEtapa.Todos, d => !DestinosEtapa.VeTudo(d));
    }
}
