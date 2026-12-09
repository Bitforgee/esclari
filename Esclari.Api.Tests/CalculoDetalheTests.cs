using Esclari.Api.Dados;
using Esclari.Api.Indicadores;
using static Esclari.Api.Dados.Chamados.EstadosChamado;

namespace Esclari.Api.Tests;

public class CalculoDetalheTests
{
    static readonly TimeZoneInfo Cuiaba = TimeZoneInfo.FindSystemTimeZoneById("America/Cuiaba");
    static readonly DateTime Meio = new(2026, 11, 10, 16, 0, 0, DateTimeKind.Utc);
    static readonly Dictionary<long, string> Categorias = new() { [1] = "Financeiro" };
    static long ultimoEvento;
    static readonly Prazos Prazos = new(30, 7, 3, 7);

    static IEnumerable<EventoChamado> Transicoes(long chamado, DateTime criado, params (double h, string de, string para)[] t) =>
        t.Select(x => new EventoChamado { Id = ++ultimoEvento, ChamadoId = chamado, Tipo = "TRANSICAO", De = x.de, Para = x.para, CriadoEm = criado.AddHours(x.h) });

    static ChamadoLido Chamado(long id, DateTime criado, string estado = Aberto, string? motivo = null) =>
        new(id, criado, estado, motivo, 0, 0, 1, 10, 100 + id, 1, "IA");

    static Massa Massa(List<ChamadoLido>? chamados = null, List<EventoChamado>? eventos = null, List<RespostaLida>? respostas = null, List<ConversaLida>? conversas = null) =>
        new(chamados ?? [], eventos ?? [], respostas ?? [], conversas, [], Categorias);

    static Detalhe Calcular(Massa m, DateOnly de, DateOnly ate, DateTime? agora = null) => CalculoDetalhe.Calcular(m, de, ate, Cuiaba, agora ?? Meio, Prazos);

    static Massa UmChamadoComResposta(double horas, long id) =>
        Massa([Chamado(id, Meio)], respostas: [new RespostaLida(id, 900, Meio.AddHours(horas))]);

    [Fact]
    public void Ate_62_dias_um_ponto_por_dia()
    {
        var d = Calcular(Massa(), new(2026, 11, 10), new(2026, 11, 12));

        Assert.Equal("dia", d.Granularidade);
        Assert.Equal([new DateOnly(2026, 11, 10), new(2026, 11, 11), new(2026, 11, 12)], d.Pontos.Select(p => p.Inicio));
        Assert.All(d.Pontos, p => Assert.Equal((0, 0), (p.ChamadosAbertos, p.ChamadosResolvidos)));
    }

    [Fact]
    public void Limite_de_62_dias()
    {
        var inicio = new DateOnly(2026, 9, 1);
        var com62 = Calcular(Massa(), inicio, inicio.AddDays(61));
        var com63 = Calcular(Massa(), inicio, inicio.AddDays(62));

        Assert.Equal(("dia", 62), (com62.Granularidade, com62.Pontos.Count));
        Assert.Equal("semana", com63.Granularidade);
    }

    [Fact]
    public void Semana_comeca_na_segunda_no_fuso()
    {
        var quarta = new DateOnly(2026, 9, 2);
        var chamadoNaSemanaDoPeriodoMasFora = Chamado(1, new(2026, 9, 1, 15, 0, 0, DateTimeKind.Utc));
        var dentro = Chamado(2, new(2026, 9, 3, 15, 0, 0, DateTimeKind.Utc));
        var d = Calcular(Massa([chamadoNaSemanaDoPeriodoMasFora, dentro]), quarta, quarta.AddDays(70));

        Assert.Equal("semana", d.Granularidade);
        Assert.All(d.Pontos, p => Assert.Equal(DayOfWeek.Monday, p.Inicio.DayOfWeek));
        Assert.Equal(new DateOnly(2026, 8, 31), d.Pontos[0].Inicio);
        Assert.Equal(11, d.Pontos.Count);
        Assert.Equal(1, d.Pontos[0].ChamadosAbertos);
        Assert.Equal(1, d.Pontos.Sum(p => p.ChamadosAbertos));
    }

    [Fact]
    public void Ponto_usa_o_fuso_da_instituicao()
    {
        var as2330Local = new DateTime(2026, 11, 11, 3, 30, 0, DateTimeKind.Utc);
        var d = Calcular(Massa([Chamado(1, as2330Local)]), new(2026, 11, 10), new(2026, 11, 11));

        Assert.Equal([1, 0], d.Pontos.Select(p => p.ChamadosAbertos));
    }

    [Fact]
    public void Sem_chamados_tempos_nulos()
    {
        var d = Calcular(Massa(), new(2026, 11, 10), new(2026, 11, 10));

        Assert.Equal(new Tempos(null, null, null, null), d.Tempos);
    }

    [Fact]
    public void Mediana_e_p90_da_primeira_resposta()
    {
        var horas = new double[] { 1, 2, 3, 10 };
        var chamados = horas.Select((h, i) => Chamado(i + 1, Meio)).ToList();
        var respostas = horas.Select((h, i) => new RespostaLida(i + 1, 900, Meio.AddHours(h))).ToList();

        var d = Calcular(Massa(chamados, respostas: respostas), new(2026, 11, 10), new(2026, 11, 10));

        Assert.Equal(2.5, d.Tempos.PrimeiraRespostaMedianaHoras);
        Assert.Equal(10, d.Tempos.PrimeiraRespostaP90Horas);
    }

    [Fact]
    public void P90_usa_o_posto_mais_proximo_com_dez_valores()
    {
        var chamados = Enumerable.Range(1, 10).Select(i => Chamado(i, Meio)).ToList();
        var respostas = Enumerable.Range(1, 10).Select(i => new RespostaLida(i, 900, Meio.AddHours(i))).ToList();

        var d = Calcular(Massa(chamados, respostas: respostas), new(2026, 11, 10), new(2026, 11, 10));

        Assert.Equal(5.5, d.Tempos.PrimeiraRespostaMedianaHoras);
        Assert.Equal(9, d.Tempos.PrimeiraRespostaP90Horas);
    }
    [Fact]
    public void Resolucao_desconta_aguardando_aluno()
    {
        var eventos = Transicoes(1, Meio, (1, Aberto, EmAtendimento), (3, EmAtendimento, AguardandoAluno), (7, AguardandoAluno, EmAtendimento), (10, EmAtendimento, Resolvido)).ToList();

        var d = Calcular(Massa([Chamado(1, Meio, Resolvido)], eventos), new(2026, 11, 10), new(2026, 11, 10));

        Assert.Equal(6, d.Tempos.ResolucaoMedianaHoras);
        Assert.Equal(6, d.Tempos.ResolucaoP90Horas);
    }

    [Fact]
    public void Mais_antigo_conta_so_o_que_espera_a_equipe()
    {
        var agora = new DateTime(2026, 11, 19, 3, 0, 0, DateTimeKind.Utc);
        var d = Calcular(Massa([
            Chamado(1, agora.AddDays(-9).AddHours(-3)),
            Chamado(2, agora.AddDays(-20), AguardandoAluno),
            Chamado(3, agora.AddDays(-30), Resolvido),
            Chamado(4, agora.AddDays(-40), Fechado, "CONFIRMADO")]), new(2026, 11, 10), new(2026, 11, 10), agora);

        Assert.Equal(9, d.MaisAntigoDias);
        Assert.Equal(new Dictionary<string, int> { [Aberto] = 1, [EmAtendimento] = 0, [AguardandoAluno] = 1, [Resolvido] = 1 }, d.ChamadosPorEstado);

        var nenhum = Calcular(Massa([Chamado(2, agora.AddDays(-20), AguardandoAluno)]), new(2026, 11, 10), new(2026, 11, 10), agora);
        Assert.Null(nenhum.MaisAntigoDias);
    }

    [Fact]
    public void Desfechos_contam_cada_um_e_ficam_nulos_sem_conversas_lidas()
    {
        var conversas = new[] { Desfechos.Resolvida, Desfechos.Resolvida, Desfechos.Transferida, Desfechos.Abandonada, Desfechos.Encerrada, null }
            .Select(x => new ConversaLida(1, x, false, Meio)).ToList();

        var com = Calcular(Massa(conversas: conversas), new(2026, 11, 10), new(2026, 11, 10));
        var sem = Calcular(Massa(), new(2026, 11, 10), new(2026, 11, 10));

        Assert.Equal(new DesfechosEmContagem(2, 1, 1, 1, 1), com.Desfechos);
        Assert.Equal(6, com.Pontos.Single().Conversas);
        Assert.Null(sem.Desfechos);
        Assert.Null(sem.Pontos.Single().Conversas);
    }

    static readonly DateOnly Dia = new(2026, 11, 10);

    static (List<ChamadoLido>, List<RespostaLida>) Respondidos(int dentro, int fora, long inicio = 1)
    {
        var chamados = new List<ChamadoLido>();
        var respostas = new List<RespostaLida>();
        for (var n = 0; n < dentro + fora; n++)
        {
            var id = inicio + n;
            chamados.Add(Chamado(id, Meio.AddHours(-3)));
            respostas.Add(new RespostaLida(id, 900, Meio.AddHours(-3).AddHours(n < dentro ? 24 : 25)));
        }
        return (chamados, respostas);
    }

    static (List<ChamadoLido>, List<EventoChamado>) Resolvidos(int dentro, int fora, long inicio = 100)
    {
        var chamados = new List<ChamadoLido>();
        var eventos = new List<EventoChamado>();
        for (var n = 0; n < dentro + fora; n++)
        {
            var id = inicio + n;
            var horas = n < dentro ? 150 : 151;
            var criado = Meio.AddHours(-horas);
            chamados.Add(Chamado(id, criado, Resolvido));
            eventos.AddRange(Transicoes(id, criado, (1, Aberto, AguardandoAluno), (31, AguardandoAluno, EmAtendimento), (horas, EmAtendimento, Resolvido)));
        }
        return (chamados, eventos);
    }

    [Fact]
    public void Primeira_resposta_no_prazo()
    {
        var (chamados, respostas) = Respondidos(8, 2);
        chamados.Add(Chamado(50, Meio.AddHours(-3)));
        chamados.Add(Chamado(51, Meio.AddHours(-3)));
        respostas.Add(new RespostaLida(51, 100 + 51, Meio.AddHours(-2)));

        var p = Calcular(Massa(chamados, respostas: respostas), Dia, Dia, Meio.AddDays(3)).Prazos;

        Assert.Equal(0.8, p.PrimeiraRespostaNoPrazo);
        Assert.Equal(24, p.PrimeiraRespostaMetaHoras);
    }

    [Fact]
    public void Resolucao_no_prazo_com_pausa()
    {
        var (chamados, eventos) = Resolvidos(7, 3);

        var p = Calcular(Massa(chamados, eventos), Dia, Dia, Meio.AddDays(3)).Prazos;

        Assert.Equal(0.7, p.ResolucaoNoPrazo);
        Assert.Equal(120, p.ResolucaoMetaHoras);
    }

    [Fact]
    public void Taxas_de_prazo_exigem_10_casos()
    {
        var (c9, r9) = Respondidos(9, 0);
        var (s9, e9) = Resolvidos(9, 0);
        var nove = Calcular(Massa([.. c9, .. s9], e9, r9), Dia, Dia, Meio.AddDays(3)).Prazos;
        var (c10, r10) = Respondidos(9, 1);
        var (s10, e10) = Resolvidos(9, 1);
        var dez = Calcular(Massa([.. c10, .. s10], e10, r10), Dia, Dia, Meio.AddDays(3)).Prazos;

        Assert.Equal(((double?)null, (double?)null), (nove.PrimeiraRespostaNoPrazo, nove.ResolucaoNoPrazo));
        Assert.Equal(((double?)0.9, (double?)0.9), (dez.PrimeiraRespostaNoPrazo, dez.ResolucaoNoPrazo));
        Assert.Equal(10, CalculoDetalhe.MinimoDeCasos);
    }

    static readonly DateTime Agora = new(2026, 11, 20, 12, 0, 0, DateTimeKind.Utc);

    static FilaPorIdade PorIdade(IEnumerable<(TimeSpan idade, string estado)> chamados, DateOnly? de = null, DateOnly? ate = null)
    {
        var lidos = chamados.Select((c, i) => Chamado(i + 1, Agora - c.idade, c.estado, c.estado == Fechado ? "CONFIRMADO" : null)).ToList();
        return Calcular(Massa(lidos), de ?? new(2026, 11, 19), ate ?? new(2026, 11, 20), Agora).PorIdade;
    }

    [Fact]
    public void Por_idade_separa_as_faixas_em_dias_completos()
    {
        var idades = new[] { TimeSpan.FromMinutes(47 * 60 + 59), TimeSpan.FromHours(48), TimeSpan.FromMinutes(95 * 60 + 59), TimeSpan.FromHours(96), TimeSpan.FromMinutes(191 * 60 + 59), TimeSpan.FromHours(192) };

        var p = PorIdade(idades.Select(i => (i, Aberto)));

        Assert.Equal([1, 2, 2, 1], [p.Ate1Dia, p.De2a3Dias, p.De4a7Dias, p.MaisDe7Dias]);
    }

    [Fact]
    public void Por_idade_e_a_faixa_concordam_com_o_mais_antigo()
    {
        var d = Calcular(Massa([Chamado(1, Agora - TimeSpan.FromHours(7 * 24 + 20), EmAtendimento)]), new(2026, 11, 19), new(2026, 11, 20), Agora);

        Assert.Equal(7, d.MaisAntigoDias);
        Assert.Equal([0, 0, 1, 0], [d.PorIdade.Ate1Dia, d.PorIdade.De2a3Dias, d.PorIdade.De4a7Dias, d.PorIdade.MaisDe7Dias]);
    }

    [Fact]
    public void Por_idade_conta_so_aberto_e_em_atendimento()
    {
        var dias5 = TimeSpan.FromDays(5);

        var p = PorIdade([(dias5, Aberto), (dias5, EmAtendimento), (dias5, AguardandoAluno), (dias5, Resolvido), (dias5, Fechado)]);

        Assert.Equal([0, 0, 2, 0], [p.Ate1Dia, p.De2a3Dias, p.De4a7Dias, p.MaisDe7Dias]);
    }

    [Fact]
    public void Por_idade_nao_depende_do_periodo()
    {
        var chamados = new[] { (TimeSpan.FromHours(5), Aberto), (TimeSpan.FromDays(3), Aberto), (TimeSpan.FromDays(30), EmAtendimento) };

        var hoje = PorIdade(chamados, new(2026, 11, 20), new(2026, 11, 20));
        var antigo = PorIdade(chamados, new(2026, 1, 1), new(2026, 1, 2));

        Assert.Equal([1, 1, 0, 1], [hoje.Ate1Dia, hoje.De2a3Dias, hoje.De4a7Dias, hoje.MaisDe7Dias]);
        Assert.Equal(hoje, antigo);
    }

    [Fact]
    public void Por_idade_sem_chamados_e_tudo_zero()
    {
        var p = PorIdade([]);

        Assert.Equal([0, 0, 0, 0], [p.Ate1Dia, p.De2a3Dias, p.De4a7Dias, p.MaisDe7Dias]);
    }

    static List<ChamadoNaHora> PorDiaEHora(DateTime[] criados, DateOnly de, DateOnly ate) =>
        Calcular(Massa(criados.Select((c, i) => Chamado(i + 1, c)).ToList()), de, ate, Agora).PorDiaEHora;

    [Fact]
    public void Por_dia_e_hora_usa_o_fuso_da_instituicao()
    {
        var terca = new DateTime(2026, 11, 11, 3, 30, 0, DateTimeKind.Utc);

        var p = PorDiaEHora([terca], new(2026, 11, 10), new(2026, 11, 11));

        Assert.Equal([new ChamadoNaHora(2, 23, 1)], p);
    }

    [Fact]
    public void Por_dia_e_hora_conta_domingo_como_7()
    {
        var domingo = new DateTime(2026, 11, 15, 15, 0, 0, DateTimeKind.Utc);
        var segunda = new DateTime(2026, 11, 16, 12, 0, 0, DateTimeKind.Utc);

        var p = PorDiaEHora([domingo, segunda], new(2026, 11, 15), new(2026, 11, 16));

        Assert.Equal([new ChamadoNaHora(1, 8, 1), new(7, 11, 1)], p);
    }

    [Fact]
    public void Por_dia_e_hora_deixa_de_fora_quem_abriu_fora_do_periodo()
    {
        var dentro = new DateTime(2026, 11, 10, 16, 0, 0, DateTimeKind.Utc);
        var antes = new DateTime(2026, 11, 9, 16, 0, 0, DateTimeKind.Utc);
        var depois = new DateTime(2026, 11, 11, 16, 0, 0, DateTimeKind.Utc);

        var p = PorDiaEHora([antes, dentro, depois], new(2026, 11, 10), new(2026, 11, 10));

        Assert.Equal([new ChamadoNaHora(2, 12, 1)], p);
    }

    [Fact]
    public void Por_dia_e_hora_sai_em_ordem_de_dia_e_hora_sem_zeros()
    {
        var sexta9 = new DateTime(2026, 11, 13, 13, 0, 0, DateTimeKind.Utc);
        var segunda9 = new DateTime(2026, 11, 9, 13, 10, 0, DateTimeKind.Utc);
        var segunda8 = new DateTime(2026, 11, 9, 12, 50, 0, DateTimeKind.Utc);
        var segunda9Outro = new DateTime(2026, 11, 16, 13, 59, 0, DateTimeKind.Utc);

        var p = PorDiaEHora([sexta9, segunda9, segunda8, segunda9Outro], new(2026, 11, 9), new(2026, 11, 16));

        Assert.Equal([new ChamadoNaHora(1, 8, 1), new(1, 9, 2), new(5, 9, 1)], p);
    }

    [Fact]
    public void Por_dia_e_hora_sem_chamados_e_lista_vazia()
    {
        Assert.Empty(PorDiaEHora([], new(2026, 11, 10), new(2026, 11, 10)));
    }
}