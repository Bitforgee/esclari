using Esclari.Api.Dados;
using Esclari.Api.Dados.Fluxos;

namespace Esclari.Api.Tests;

public class FluxoValidacaoDominioTests
{
    static readonly IReadOnlySet<long> Setores = new HashSet<long> { 7 };
    static readonly IReadOnlySet<long> Cursos = new HashSet<long> { 12 };

    static EtapaFluxo.Dados Coordenacao(int? prazo = null) => new(DestinosEtapa.CoordenacaoCurso, null, prazo);

    static EtapaFluxo.Dados Lideranca() => new(DestinosEtapa.LiderancaSemestre, null, null);

    static CondicaoCaminho.Dados Se(string atributo, params string[] valores) => new(atributo, valores);

    static CaminhoFluxo.Dados Condicional(params CondicaoCaminho.Dados[] condicoes) => new(condicoes, [Coordenacao()]);

    static CaminhoFluxo.Dados Padrao(params EtapaFluxo.Dados[] etapas) => new([], etapas);

    static Invalido? Validar(params CaminhoFluxo.Dados[] caminhos) => Fluxo.Validar(caminhos, Setores, Cursos);

    static Invalido? ValidarEtapas(params EtapaFluxo.Dados[] etapas) => Validar(Padrao(etapas));

    static Invalido? Erro(string motivo) => new Invalido(motivo);

    [Fact]
    public void Aceita_um_rascunho_valido_de_tres_caminhos()
    {
        var erro = Validar(
            Condicional(Se(CondicaoCaminho.Curso, "12"), Se(CondicaoCaminho.Turno, "NOTURNO", "VESPERTINO")),
            Condicional(Se(CondicaoCaminho.Semestre, "1", "2"), Se(CondicaoCaminho.Modalidade, "EAD")),
            Padrao(Lideranca(), Coordenacao(24), new EtapaFluxo.Dados(DestinosEtapa.Setor, 7, null)));

        Assert.Null(erro);
    }

    [Fact]
    public void Recusa_zero_caminhos_e_ausentes()
    {
        Assert.Equal(Erro("O fluxo precisa de ao menos um caminho."), Validar());
        Assert.Equal(Erro("O fluxo precisa de ao menos um caminho."), Fluxo.Validar(null, Setores, Cursos));
    }

    [Theory]
    [InlineData(10, true)]
    [InlineData(11, false)]
    public void Caminhos_de_ate_10_contando_o_ultimo(int total, bool aceita)
    {
        var caminhos = Enumerable.Range(1, total - 1).Select(i => Condicional(Se(CondicaoCaminho.Semestre, (i % 12 + 1).ToString()))).Append(Padrao(Coordenacao())).ToArray();

        Assert.Equal(aceita ? null : Erro("Um fluxo tem até 10 caminhos."), Validar(caminhos));
    }

    [Fact]
    public void Ultimo_caminho_nao_pode_ter_condicao()
    {
        Assert.Equal(Erro("O último caminho é para os demais alunos e não tem condição."), Validar(Condicional(Se(CondicaoCaminho.Turno, "NOTURNO"))));
        Assert.Equal(Erro("O último caminho é para os demais alunos e não tem condição."), Validar(Condicional(Se(CondicaoCaminho.Semestre, "1")), Condicional(Se(CondicaoCaminho.Turno, "NOTURNO"))));
    }

    [Fact]
    public void Caminho_que_nao_e_o_ultimo_precisa_de_condicao()
    {
        Assert.Equal(Erro("Só o último caminho fica sem condição."), Validar(Padrao(Coordenacao()), Padrao(Coordenacao())));
    }

    [Fact]
    public void Atributo_repetido_no_caminho()
    {
        var erro = Validar(Condicional(Se(CondicaoCaminho.Turno, "NOTURNO"), Se(CondicaoCaminho.Turno, "INTEGRAL")), Padrao(Coordenacao()));

        Assert.Equal(Erro("Cada atributo aparece uma vez por caminho."), erro);
    }

    [Fact]
    public void Condicao_sem_valor()
    {
        Assert.Equal(Erro("Marque ao menos um valor em cada condição."), Validar(Condicional(Se(CondicaoCaminho.Curso)), Padrao(Coordenacao())));
    }

    [Theory]
    [InlineData("0", false)]
    [InlineData("1", true)]
    [InlineData("12", true)]
    [InlineData("13", false)]
    [InlineData("abc", false)]
    public void Semestre_de_1_a_12(string semestre, bool aceita)
    {
        var erro = Validar(Condicional(Se(CondicaoCaminho.Semestre, semestre)), Padrao(Coordenacao()));

        Assert.Equal(aceita ? null : Erro("O semestre deve ficar entre 1 e 12."), erro);
    }

    [Theory]
    [InlineData("MATUTINO", true)]
    [InlineData("VESPERTINO", true)]
    [InlineData("NOTURNO", true)]
    [InlineData("INTEGRAL", true)]
    [InlineData("MADRUGADA", false)]
    [InlineData("noturno", false)]
    public void Turno_da_lista_fechada(string turno, bool aceita)
    {
        var erro = Validar(Condicional(Se(CondicaoCaminho.Turno, turno)), Padrao(Coordenacao()));

        Assert.Equal(aceita ? null : Erro("O turno deve ser MATUTINO, VESPERTINO, NOTURNO ou INTEGRAL."), erro);
    }

    [Theory]
    [InlineData("PRESENCIAL", true)]
    [InlineData("SEMIPRESENCIAL", true)]
    [InlineData("EAD", true)]
    [InlineData("HIBRIDA", false)]
    public void Modalidade_da_lista_fechada(string modalidade, bool aceita)
    {
        var erro = Validar(Condicional(Se(CondicaoCaminho.Modalidade, modalidade)), Padrao(Coordenacao()));

        Assert.Equal(aceita ? null : Erro("A modalidade deve ser PRESENCIAL, SEMIPRESENCIAL ou EAD."), erro);
    }

    [Theory]
    [InlineData("12", true)]
    [InlineData("13", false)]
    [InlineData("x", false)]
    public void Curso_so_da_instituicao(string curso, bool aceita)
    {
        var erro = Validar(Condicional(Se(CondicaoCaminho.Curso, curso)), Padrao(Coordenacao()));

        Assert.Equal(aceita ? null : Erro("Escolha um curso da instituição."), erro);
    }

    [Fact]
    public void Atributo_fora_da_lista()
    {
        Assert.Equal(Erro("O atributo da condição deve ser CURSO, SEMESTRE, TURNO ou MODALIDADE."), Validar(Condicional(Se("COR", "AZUL")), Padrao(Coordenacao())));
    }

    [Theory]
    [InlineData(0, false)]
    [InlineData(1, true)]
    [InlineData(5, true)]
    [InlineData(6, false)]
    public void Etapas_de_1_a_5_em_cada_caminho(int quantidade, bool aceita)
    {
        var etapas = Enumerable.Repeat(Coordenacao(), quantidade).ToArray();

        Assert.Equal(aceita ? null : Erro("O fluxo precisa de 1 a 5 etapas."), ValidarEtapas(etapas));
        Assert.Equal(aceita ? null : Erro("O fluxo precisa de 1 a 5 etapas."), Validar(new CaminhoFluxo.Dados([Se(CondicaoCaminho.Semestre, "1")], etapas), Padrao(Coordenacao())));
    }

    [Theory]
    [InlineData(0, true)]
    [InlineData(1, false)]
    [InlineData(2, false)]
    public void Lideranca_so_na_primeira_e_nunca_a_ultima(int posicao, bool aceita)
    {
        var etapas = new[] { Coordenacao(), Coordenacao(), Coordenacao() };
        etapas[posicao] = Lideranca();

        Assert.Equal(aceita ? null : Erro("A liderança do semestre só pode ser a primeira etapa e nunca a última."), ValidarEtapas(etapas));
    }

    [Fact]
    public void Lideranca_como_unica_etapa_e_a_ultima()
    {
        Assert.Equal(Erro("A liderança do semestre só pode ser a primeira etapa e nunca a última."), ValidarEtapas(Lideranca()));
    }

    [Theory]
    [InlineData(1, false, true)]
    [InlineData(720, false, true)]
    [InlineData(0, false, false)]
    [InlineData(721, false, false)]
    [InlineData(48, true, false)]
    [InlineData(null, true, true)]
    public void Prazo_de_1_a_720_e_nunca_na_ultima(int? prazo, bool naUltima, bool aceita)
    {
        EtapaFluxo.Dados[] etapas = naUltima ? [Coordenacao(), Coordenacao(prazo)] : [Coordenacao(prazo), Coordenacao()];

        Assert.Equal(aceita ? null : Erro("O prazo vai de 1 a 720 horas e não vale na última etapa."), ValidarEtapas(etapas));
    }

    [Fact]
    public void Destino_fora_da_lista_e_invalido()
    {
        Assert.Equal(Erro("O destino deve ser SETOR, COORDENACAO_CURSO ou LIDERANCA_SEMESTRE."), ValidarEtapas(new EtapaFluxo.Dados("OUTRO", null, null)));
    }

    [Theory]
    [InlineData(DestinosEtapa.Setor, null, "Escolha um setor ativo da instituição.")]
    [InlineData(DestinosEtapa.Setor, 8L, "Escolha um setor ativo da instituição.")]
    [InlineData(DestinosEtapa.Setor, 7L, null)]
    [InlineData(DestinosEtapa.CoordenacaoCurso, 7L, "Só a etapa de setor leva um setor.")]
    public void Setor_so_na_etapa_de_setor_e_entre_os_ativos(string destino, long? setorId, string? motivo)
    {
        var erro = ValidarEtapas(new EtapaFluxo.Dados(destino, setorId, null));

        Assert.Equal(motivo is null ? null : Erro(motivo), erro);
    }

    [Fact]
    public void Padrao_de_nao_classificado_termina_em_setor()
    {
        var comCoordenacaoNoFim = Padrao(new EtapaFluxo.Dados(DestinosEtapa.Setor, 7, null), Coordenacao());

        Assert.Equal(Erro("O fluxo geral de \"Não classificado\" precisa terminar num setor."), Fluxo.Validar([comCoordenacaoNoFim], Setores, Cursos, geralDeNaoClassificado: true));
        Assert.Null(Fluxo.Validar([comCoordenacaoNoFim], Setores, Cursos));
        Assert.Null(Fluxo.Validar([Condicional(Se(CondicaoCaminho.Turno, "NOTURNO")), Padrao(new EtapaFluxo.Dados(DestinosEtapa.Setor, 7, null))], Setores, Cursos, geralDeNaoClassificado: true));
    }
}
