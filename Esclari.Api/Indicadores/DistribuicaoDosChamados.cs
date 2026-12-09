using static Esclari.Api.Dados.Chamados.EstadosChamado;

namespace Esclari.Api.Indicadores;

public record FilaPorIdade(int Ate1Dia, int De2a3Dias, int De4a7Dias, int MaisDe7Dias);
public record ChamadoNaHora(int DiaDaSemana, int Hora, int Chamados);

public static class DistribuicaoDosChamados
{
    public static FilaPorIdade PorIdade(List<ChamadoLido> chamados, DateTime agora)
    {
        var dias = chamados.Where(c => c.Estado is Aberto or EmAtendimento).Select(c => (int)(agora - c.CriadoEm).TotalDays).ToList();
        return new(dias.Count(d => d <= 1), dias.Count(d => d is 2 or 3), dias.Count(d => d is >= 4 and <= 7), dias.Count(d => d > 7));
    }

    public static List<ChamadoNaHora> PorDiaEHora(List<ChamadoLido> criados, TimeZoneInfo fuso) =>
        criados.Select(c => TimeZoneInfo.ConvertTimeFromUtc(c.CriadoEm, fuso))
            .GroupBy(l => (Dia: ((int)l.DayOfWeek + 6) % 7 + 1, l.Hour))
            .OrderBy(g => g.Key.Dia).ThenBy(g => g.Key.Hour)
            .Select(g => new ChamadoNaHora(g.Key.Dia, g.Key.Hour, g.Count())).ToList();
}
