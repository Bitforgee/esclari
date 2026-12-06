using Esclari.Api.Dados.Chamados;

namespace Esclari.Api.Indicadores;

public record OrigemDaCategoria(string Origem, int Chamados, double? Mantida);

public record ClassificacaoNaAbertura(double? Mantida, List<OrigemDaCategoria> PorOrigem, List<Ranking> MaisCorrigidas)
{
    public static ClassificacaoNaAbertura De(List<ChamadoLido> criados, Dictionary<long, string> categorias) => new(
        CalculoIndicadores.Taxa(criados.Count(Mantido), criados.Count),
        [.. OrigensCategoria.Todas.Select(origem => DaOrigem(origem, criados))],
        CalculoIndicadores.Ordenar(criados.Where(c => !Mantido(c)).Select(c => c.CategoriaOriginalId), categorias));

    static bool Mantido(ChamadoLido c) => c.CategoriaId == c.CategoriaOriginalId;

    static OrigemDaCategoria DaOrigem(string origem, List<ChamadoLido> criados)
    {
        var deste = criados.Where(c => c.OrigemCategoria == origem).ToList();
        return new(origem, deste.Count, CalculoIndicadores.Taxa(deste.Count(Mantido), deste.Count));
    }
}
