namespace Esclari.Api.Dados.Fluxos;

public class CondicaoCaminho : IDaInstituicao
{
    CondicaoCaminho() { }

    public const string Curso = "CURSO";
    public const string Semestre = "SEMESTRE";
    public const string Turno = "TURNO";
    public const string Modalidade = "MODALIDADE";

    public static readonly string[] Atributos = [Curso, Semestre, Turno, Modalidade];

    public long Id { get; private set; }
    public long InstituicaoId { get; set; }
    public long CaminhoFluxoId { get; private set; }
    public string Atributo { get; private set; } = "";
    public string Valor { get; private set; } = "";

    public sealed record Dados(string Atributo, IReadOnlyList<string> Valores);

    internal static IEnumerable<CondicaoCaminho> De(Dados d) =>
        d.Valores.Distinct().Select(v => new CondicaoCaminho { Atributo = d.Atributo, Valor = v });
}
