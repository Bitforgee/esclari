using Esclari.Api.Dados;
using Esclari.Api.Indicadores;
using static Esclari.Api.Dados.Chamados.EstadosChamado;

namespace Esclari.Api.Tests;

public class IndicadoresCalculoTests
{
    static readonly DateTime Base = new(2026, 11, 10, 12, 0, 0, DateTimeKind.Utc);
    static readonly DateOnly Dia = new(2026, 11, 10);
    static readonly TimeZoneInfo Cuiaba = TimeZoneInfo.FindSystemTimeZoneById("America/Cuiaba");
    const long Atendente = 900, CatFinanceiro = 1, CatSecretaria = 2, Triagem = 10, Financeiro = 11;
    static readonly Dictionary<long, string> Categorias = new() { [CatFinanceiro] = "Financeiro", [CatSecretaria] = "Secretaria" };

    static long ultimoEvento;

    static IEnumerable<EventoChamado> Transicoes(long chamado, DateTime criado, params (double h, string de, string para)[] t) =>
        t.Select(x => new EventoChamado { Id = ++ultimoEvento, ChamadoId = chamado, Tipo = "TRANSICAO", De = x.de, Para = x.para, CriadoEm = criado.AddHours(x.h) });

    static ChamadoLido Chamado(long id, DateTime criado, string estado, long categoria, long setor, long aluno, string? motivo = null, int reaberturas = 0, int encaminhamentos = 0, long? atual = null, string origem = "IA") =>
        new(id, criado, estado, motivo, reaberturas, encaminhamentos, categoria, setor, aluno, atual ?? categoria, origem);

    [Fact]
    public void Resolucao_desconta_aguardando()
    {
        var chamado = Chamado(1, Base, Resolvido, CatSecretaria, Triagem, aluno: 100);
        var eventos = Transicoes(1, Base, (1, Aberto, EmAtendimento), (3, EmAtendimento, AguardandoAluno), (7, AguardandoAluno, EmAtendimento), (10, EmAtendimento, Resolvido)).ToList();

        var r = CalculoIndicadores.Calcular(new Massa([chamado], eventos, [], [], [], Categorias), Dia, Dia, Cuiaba, null);

        Assert.Equal(6, r.TempoResolucaoHoras);
    }

    [Fact]
    public void Subida_nao_derruba_o_roteamento_correto()
    {
        var subiu = Esclari.Api.Dados.Chamados.Chamado.Abrir(new("ESC-000001", "Duvida", null, new(1, 100, 3, 4), new(CatSecretaria, "IA", Triagem, new Esclari.Api.Dados.Chamados.Chamado.NaEtapa(5, 6, 1))), Base);
        subiu.Assumir(Atendente, null, "Ana", Base.AddHours(1));
        subiu.Subir(Atendente, new(Financeiro, "Líderes", "Coordenação", "Ana"), 2, "A coordenação resolve", Base.AddHours(2));
        subiu.Resolver(Atendente, "Beto", "Resolvido pela coordenação.", Base.AddHours(3));
        var encaminhado = Esclari.Api.Dados.Chamados.Chamado.Abrir(new("ESC-000002", "Duvida", null, new(2, 101, 3, 4), new(CatSecretaria, "IA", Triagem)), Base);
        encaminhado.Encaminhar(Atendente, new(Financeiro, "Triagem", "Financeiro", null), "Não é daqui", Base.AddHours(2));
        encaminhado.Resolver(Atendente, "Beto", "Resolvido pelo financeiro.", Base.AddHours(3));

        double? Roteamento(Esclari.Api.Dados.Chamados.Chamado c) => CalculoIndicadores.Calcular(
            new Massa([new ChamadoLido(0, Base, c.Estado, c.MotivoFechamento, c.Reaberturas, c.Encaminhamentos, c.CategoriaOriginalId, c.SetorId, c.SolicitanteId, c.CategoriaId, c.OrigemCategoria)], [.. c.Eventos], [], [], [], Categorias),
            Dia, Dia, Cuiaba, null).RoteamentoCorreto;

        Assert.Equal((Resolvido, 0), (subiu.Estado, subiu.Encaminhamentos));
        Assert.Equal(1.0, Roteamento(subiu));
        Assert.Equal(0.0, Roteamento(encaminhado));
    }

    [Fact]
    public void Os_14_iguais_aos_da_rota()
    {
        var (a, b, c, d) = (100L, 101L, 102L, 103L);
        var conversas = new List<ConversaLida>
        {
            new(a, Desfechos.Resolvida, SemBase: false),
            new(a, Desfechos.Abandonada, SemBase: true),
            new(b, Desfechos.Transferida, SemBase: true),
            new(c, Desfechos.Transferida, SemBase: false),
            new(c, null, SemBase: false),
        };
        var chamados = new List<ChamadoLido>
        {
            Chamado(1, Base.AddHours(1), Fechado, CatFinanceiro, Financeiro, b, motivo: "CONFIRMADO"),
            Chamado(2, Base.AddHours(2), Resolvido, CatSecretaria, Triagem, c, reaberturas: 1, encaminhamentos: 1),
            Chamado(3, Base.AddDays(-1), Aberto, CatSecretaria, Triagem, d),
        };
        var eventos = Transicoes(1, Base.AddHours(1), (2, Aberto, EmAtendimento), (5, EmAtendimento, Resolvido), (6, Resolvido, Fechado))
            .Concat(Transicoes(2, Base.AddHours(2), (4, Aberto, EmAtendimento), (5, EmAtendimento, AguardandoAluno), (7, AguardandoAluno, EmAtendimento),
                (8, EmAtendimento, Resolvido), (9, Resolvido, EmAtendimento), (11, EmAtendimento, Resolvido))).ToList();
        var respostas = new List<RespostaLida> { new(1, Atendente, Base.AddHours(3)), new(2, Atendente, Base.AddHours(6)) };

        var r = CalculoIndicadores.Calcular(new Massa(chamados, eventos, respostas, conversas, [CatFinanceiro, CatFinanceiro], Categorias), Dia, Dia, Cuiaba, null);

        Assert.False(r.SemDados);
        Assert.Equal(3, r.AlunosAtivos);
        Assert.Equal(5, r.Conversas);
        Assert.Equal(0.25, r.TaxaAutoatendimento);
        Assert.Equal(0.5, r.TaxaEscalonamento);
        Assert.Equal(0.25, r.TaxaAbandono);
        Assert.Equal(0.4, r.TaxaPerguntasSemArtigo);
        Assert.Equal(2, r.ChamadosAbertos);
        Assert.Equal(2, r.ChamadosResolvidos);
        Assert.Equal(3, r.TempoPrimeiraRespostaHoras);
        Assert.Equal(7, r.TempoResolucaoHoras);
        Assert.Equal(0.5, r.RoteamentoCorreto);
        Assert.Equal(0.5, r.TaxaReabertura);
        Assert.Equal([new Ranking("Financeiro", 2)], r.PrincipaisCategorias.PorConversas);
        Assert.Equal([new Ranking("Financeiro", 1), new Ranking("Secretaria", 1)], r.PrincipaisCategorias.PorChamados);
        Assert.Equal(0.5, r.IndicadorPrincipal);
    }

    static Massa Nascidos(params ChamadoLido[] chamados) => new([.. chamados], [], [], [], [], Categorias);

    static ClassificacaoNaAbertura Classificar(Massa m) => CalculoIndicadores.Calcular(m, Dia, Dia, Cuiaba, null).ClassificacaoNaAbertura;

    [Fact]
    public void Categoria_certa_na_abertura_por_origem()
    {
        var chamados = new List<ChamadoLido>();
        for (var n = 1; n <= 6; n++) chamados.Add(Chamado(n, Base, Aberto, CatFinanceiro, Triagem, 100 + n, atual: n <= 2 ? CatSecretaria : null, origem: "IA"));
        for (var n = 7; n <= 10; n++) chamados.Add(Chamado(n, Base, Aberto, CatFinanceiro, Triagem, 100 + n, origem: "ALUNO"));

        var c = Classificar(Nascidos([.. chamados]));

        Assert.Equal(0.8, c.Mantida);
        Assert.Equal(
            [new("IA", 6, 0.6667), new("ALUNO", 4, 1), new("ARTIGO", 0, null), new("PADRAO", 0, null)],
            c.PorOrigem);
        Assert.Equal([new Ranking("Financeiro", 2)], c.MaisCorrigidas);
    }

    [Fact]
    public void Ida_e_volta_conta_como_mantido()
    {
        var chamado = Chamado(1, Base, Aberto, CatFinanceiro, Triagem, 101);
        var eventos = new List<EventoChamado>
        {
            new() { Id = 900, ChamadoId = 1, Tipo = "RECLASSIFICACAO", De = "Financeiro", Para = "Secretaria", CriadoEm = Base.AddHours(1) },
            new() { Id = 901, ChamadoId = 1, Tipo = "RECLASSIFICACAO", De = "Secretaria", Para = "Financeiro", CriadoEm = Base.AddHours(2) },
        };

        var c = Classificar(new Massa([chamado], eventos, [], [], [], Categorias));

        Assert.Equal(1.0, c.Mantida);
        Assert.Empty(c.MaisCorrigidas);
    }

    [Fact]
    public void Periodo_vazio_tem_mantida_nula_e_as_quatro_origens_na_ordem()
    {
        var c = Classificar(Nascidos(Chamado(1, Base.AddDays(-1), Aberto, CatFinanceiro, Triagem, 101, atual: CatSecretaria)));

        Assert.Null(c.Mantida);
        Assert.Equal(["IA", "ALUNO", "ARTIGO", "PADRAO"], c.PorOrigem.Select(o => o.Origem));
        Assert.All(c.PorOrigem, o => Assert.Equal((0, (double?)null), (o.Chamados, o.Mantida)));
        Assert.Empty(c.MaisCorrigidas);
    }

    [Fact]
    public void Mais_corrigidas_traz_no_maximo_5_por_total_e_depois_por_nome()
    {
        var nomes = new Dictionary<long, string>(Categorias);
        for (var n = 3; n <= 7; n++) nomes[n] = $"Cat {n}";
        var chamados = new List<ChamadoLido>();
        long id = 0;
        void Corrigidos(long original, int quantos)
        {
            for (var k = 0; k < quantos; k++) chamados.Add(Chamado(++id, Base, Aberto, original, Triagem, 100 + id, atual: CatSecretaria == original ? CatFinanceiro : CatSecretaria));
        }
        Corrigidos(CatFinanceiro, 3);
        Corrigidos(7, 2);
        Corrigidos(3, 1);
        Corrigidos(4, 1);
        Corrigidos(5, 1);
        Corrigidos(6, 1);

        var c = CalculoIndicadores.Calcular(new Massa(chamados, [], [], [], [], nomes), Dia, Dia, Cuiaba, null).ClassificacaoNaAbertura;

        Assert.Equal([new Ranking("Financeiro", 3), new Ranking("Cat 7", 2), new Ranking("Cat 3", 1), new Ranking("Cat 4", 1), new Ranking("Cat 5", 1)], c.MaisCorrigidas);
    }

    [Fact]
    public void Conta_so_os_chamados_criados_no_periodo_e_nos_setores_do_filtro()
    {
        var antes = Chamado(1, Base.AddDays(-1), Aberto, CatFinanceiro, Triagem, 101, atual: CatSecretaria);
        var noSetor = Chamado(2, Base, Aberto, CatFinanceiro, Financeiro, 102);
        var foraDoSetor = Chamado(3, Base, Aberto, CatFinanceiro, Triagem, 103, atual: CatSecretaria);
        var massa = new Massa(CalculoIndicadores.DosSetores([antes, noSetor, foraDoSetor], [], [Financeiro], ["Financeiro"]), [], [], null, null, Categorias);

        var c = CalculoIndicadores.Calcular(massa, Dia, Dia, Cuiaba, Financeiro).ClassificacaoNaAbertura;

        Assert.Equal(1.0, c.Mantida);
        Assert.Equal(1, c.PorOrigem[0].Chamados);
    }
}
