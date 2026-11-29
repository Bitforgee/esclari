using Microsoft.EntityFrameworkCore;
using Esclari.Api.Assistente.Busca;
using Esclari.Api.Dados;
using Esclari.Api.Dados.Ia;

namespace Esclari.Api.Administracao.Integracoes;

public record IaDados(string Provedor, bool ChaveConfigurada, string? Modelo, string? ModeloEmbeddings, IaDados.Padrao PadraoDaPlataforma, IaDados.Permitidos ModelosPermitidos, int Trechos, int Indexados)
{
    public sealed record Padrao(string Provedor, string Modelo, string ModeloEmbeddings);

    public sealed record Permitidos(IReadOnlyList<string> Chat, IReadOnlyList<string> Embeddings);

    public static async Task<IaDados> Ler(EsclariDb db, ProvedorDeIa provedor, CancellationToken ct)
    {
        var linha = await db.ConfiguracoesIa.FirstOrDefaultAsync(ct);
        var ativo = provedor.De(linha);
        var padrao = provedor.Padrao();
        var trechos = await db.TrechosFonte.CountAsync(ct);
        var indexados = await db.TrechosFonte.CountAsync(t => t.Embedding != null && t.EmbeddingProvedor == ativo.Provedor, ct);
        return new(ativo.Provedor, linha?.ChaveProtegida is not null, linha?.Modelo, linha?.ModeloEmbeddings,
            new(padrao.Provedor, padrao.Modelo, padrao.ModeloEmbeddings), new(ModelosDeIa.ChatGoogle, ModelosDeIa.EmbeddingsGoogle), trechos, indexados);
    }
}
