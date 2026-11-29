using Microsoft.EntityFrameworkCore;
using Esclari.Api.Assistente.Busca;
using Esclari.Api.Dados;
using Esclari.Api.Dados.Ia;

namespace Esclari.Api.Administracao.Integracoes;

public record IaDados(string Provedor, bool ChaveConfigurada, IaDados.ModelosPorProvedor Modelos, int Trechos, int Indexados)
{
    public sealed record ModeloPar(string Chat, string Embeddings);

    public sealed record ModelosPorProvedor(ModeloPar Openai, ModeloPar Google);

    public static async Task<IaDados> Ler(EsclariDb db, ProvedorDeIa provedor, CancellationToken ct)
    {
        var linha = await db.ConfiguracoesIa.FirstOrDefaultAsync(ct);
        var ativo = provedor.De(linha);
        var padrao = provedor.Padrao();
        var trechos = await db.TrechosFonte.CountAsync(ct);
        var indexados = await db.TrechosFonte.CountAsync(t => t.Embedding != null && t.EmbeddingProvedor == ativo.Provedor, ct);
        return new(ativo.Provedor, linha?.ChaveProtegida is not null,
            new(new(padrao.Modelo, padrao.ModeloEmbeddings), new(ModelosDeIa.PadraoChatGoogle, ModelosDeIa.PadraoEmbeddingsGoogle)), trechos, indexados);
    }
}
