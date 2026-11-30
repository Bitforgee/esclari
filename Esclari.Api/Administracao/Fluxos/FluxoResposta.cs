namespace Esclari.Api.Administracao.Fluxos;

public sealed record FluxoResposta(long Id, long CategoriaId, FluxoResposta.VersaoResposta? Vigente, FluxoResposta.VersaoResposta? Rascunho)
{
    public sealed record EtapaResposta(string Destino, long? SetorId, int? PrazoHoras);

    public sealed record CondicaoResposta(string Atributo, IReadOnlyList<string> Valores);

    public sealed record CaminhoResposta(bool Padrao, IReadOnlyList<CondicaoResposta> Condicoes, IReadOnlyList<EtapaResposta> Etapas);

    public sealed record VersaoResposta(int Numero, DateTime? PublicadaEm, IReadOnlyList<CaminhoResposta> Caminhos)
    {
        public static VersaoResposta? De(VersaoFluxo? v) =>
            v is null ? null : new(v.Numero, v.PublicadaEm, [.. v.Caminhos.OrderBy(c => c.Ordem).Select(Caminho)]);

        static CaminhoResposta Caminho(CaminhoFluxo c) =>
            new(c.Padrao, [.. c.Condicoes.GroupBy(x => x.Atributo).OrderBy(g => Array.IndexOf(CondicaoCaminho.Atributos, g.Key)).Select(g => new CondicaoResposta(g.Key, [.. g.OrderBy(x => x.Id).Select(x => x.Valor)]))],
                [.. c.Etapas.OrderBy(e => e.Ordem).Select(e => new EtapaResposta(e.Destino, e.SetorId, e.PrazoHoras))]);
    }

    public static FluxoResposta De(Fluxo f) => new(f.Id, f.CategoriaId, VersaoResposta.De(f.Vigente), VersaoResposta.De(f.Rascunho));
}
