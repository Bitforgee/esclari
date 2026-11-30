using Esclari.Api.Dados;

namespace Esclari.Api.Tests;

public class MatriculaDominioTests
{
    static Matricula UmaMatricula() => Usuario.Criar(Cpf.Ler("52998224725"), "Ana", "ana@teste.esclari").AdicionarMatricula("2024001", 5, 3, "ATIVA");

    [Fact]
    public void Nasce_sem_turno_e_sem_modalidade()
    {
        var m = UmaMatricula();

        Assert.Equal((null, null), (m.Turno, m.Modalidade));
    }

    [Theory]
    [InlineData("MATUTINO", "PRESENCIAL")]
    [InlineData("VESPERTINO", "SEMIPRESENCIAL")]
    [InlineData("NOTURNO", "EAD")]
    [InlineData("INTEGRAL", null)]
    [InlineData(null, "EAD")]
    [InlineData(null, null)]
    public void Guarda_turno_e_modalidade_ou_nulo(string? turno, string? modalidade)
    {
        var m = UmaMatricula();
        m.DefinirPerfil("NOTURNO", "EAD");

        m.DefinirPerfil(turno, modalidade);

        Assert.Equal((turno, modalidade), (m.Turno, m.Modalidade));
    }

    [Fact]
    public void Atualizar_curso_semestre_e_situacao_nao_mexe_no_perfil()
    {
        var m = UmaMatricula();
        m.DefinirPerfil("NOTURNO", "EAD");

        m.Atualizar(6, 4, "INATIVA");

        Assert.Equal((6L, 4, "INATIVA", "NOTURNO", "EAD"), (m.CursoId, m.Semestre, m.Situacao, m.Turno, m.Modalidade));
    }

    [Fact]
    public void Listas_fechadas_do_censo()
    {
        Assert.Equal(["MATUTINO", "VESPERTINO", "NOTURNO", "INTEGRAL"], Matricula.Turnos);
        Assert.Equal(["PRESENCIAL", "SEMIPRESENCIAL", "EAD"], Matricula.Modalidades);
    }
}
