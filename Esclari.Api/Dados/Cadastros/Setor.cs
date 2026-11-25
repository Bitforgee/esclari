namespace Esclari.Api.Dados.Cadastros;

public class Setor : IDaInstituicao
{
    public const string MotivoNome = "Informe o nome do setor.";
    public const string MotivoTurmaJunta = "Informe o curso e o semestre da liderança juntos.";
    public const string MotivoSemestre = "O semestre deve ficar entre 1 e 12.";
    public const string MotivoCurso = "Escolha um curso da instituição.";

    public const int LimiteNome = 100;

    Setor() { }

    public long Id { get; private set; }
    public long InstituicaoId { get; set; }
    public string Nome { get; private set; } = "";
    public bool Ativo { get; private set; } = true;
    public long? CursoId { get; private set; }
    public int? Semestre { get; private set; }

    public static Invalido? Validar(string? nome, long? cursoId, int? semestre, bool cursoExiste = true)
    {
        if (string.IsNullOrWhiteSpace(nome) || nome.Length > LimiteNome) return new Invalido(MotivoNome);
        return Turma(cursoId, semestre, cursoExiste);
    }

    static Invalido? Turma(long? cursoId, int? semestre, bool cursoExiste)
    {
        if (cursoId is null && semestre is null) return null;
        if (cursoId is null || semestre is null) return new Invalido(MotivoTurmaJunta);
        if (semestre is < 1 or > 12) return new Invalido(MotivoSemestre);
        return cursoExiste ? null : new Invalido(MotivoCurso);
    }

    public static Setor Criar(string? nome, bool? ativo = null, long? cursoId = null, int? semestre = null)
    {
        if (string.IsNullOrWhiteSpace(nome) || Turma(cursoId, semestre, true) is not null) throw new InvalidOperationException("Setor sem validar.");
        return new() { Nome = nome!, Ativo = ativo ?? true, CursoId = cursoId, Semestre = semestre };
    }

    public void Alterar(string? nome, bool? ativo)
    {
        if (Validar(nome, null, null) is not null) throw new InvalidOperationException("Setor sem validar.");
        (Nome, Ativo) = (nome!, ativo ?? true);
    }
}
