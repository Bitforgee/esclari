namespace Esclari.Api.Dados.Fluxos;

public class CaminhoFluxo : IDaInstituicao
{
    readonly List<EtapaFluxo> _etapas = [];
    readonly List<CondicaoCaminho> _condicoes = [];

    CaminhoFluxo() { }

    public long Id { get; private set; }
    public long InstituicaoId { get; set; }
    public long VersaoFluxoId { get; private set; }
    public int Ordem { get; private set; }
    public bool Padrao { get; private set; }
    public IReadOnlyList<EtapaFluxo> Etapas => _etapas;
    public IReadOnlyList<CondicaoCaminho> Condicoes => _condicoes;

    public sealed record Dados(IReadOnlyList<CondicaoCaminho.Dados> Condicoes, IReadOnlyList<EtapaFluxo.Dados> Etapas);

    internal static CaminhoFluxo De(int ordem, bool padrao, Dados d)
    {
        var caminho = new CaminhoFluxo { Ordem = ordem, Padrao = padrao };
        caminho._condicoes.AddRange(d.Condicoes.SelectMany(CondicaoCaminho.De));
        caminho._etapas.AddRange(d.Etapas.Select((e, i) => EtapaFluxo.De(i + 1, e)));
        return caminho;
    }

    public IEnumerable<IGrouping<string, string>> ValoresPorAtributo() => _condicoes.GroupBy(c => c.Atributo, c => c.Valor);
}
