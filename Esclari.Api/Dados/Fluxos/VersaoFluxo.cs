namespace Esclari.Api.Dados.Fluxos;

public class VersaoFluxo : IDaInstituicao
{
    readonly List<CaminhoFluxo> _caminhos = [];
    readonly List<EtapaFluxo> _todasAsEtapas = [];

    VersaoFluxo() { }

    public long Id { get; private set; }
    public long InstituicaoId { get; set; }
    public long FluxoId { get; private set; }
    public int Numero { get; private set; }
    public DateTime? PublicadaEm { get; private set; }
    public IReadOnlyList<CaminhoFluxo> Caminhos => _caminhos;
    public IReadOnlyList<EtapaFluxo> TodasAsEtapas => _todasAsEtapas;

    public CaminhoFluxo CaminhoPadrao => _caminhos.Single(c => c.Padrao);

    internal static VersaoFluxo Nova(int numero) => new() { Numero = numero };

    internal void Substituir(IReadOnlyList<CaminhoFluxo.Dados> caminhos)
    {
        _caminhos.Clear();
        _todasAsEtapas.Clear();
        foreach (var (dados, i) in caminhos.Select((d, i) => (d, i)))
        {
            var caminho = CaminhoFluxo.De(i + 1, i == caminhos.Count - 1, dados);
            _caminhos.Add(caminho);
            _todasAsEtapas.AddRange(caminho.Etapas);
        }
    }

    internal void Publicar(DateTime agora) => PublicadaEm = agora;
}
