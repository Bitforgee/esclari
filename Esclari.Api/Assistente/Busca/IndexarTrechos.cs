using System.Security.Cryptography;
using Microsoft.EntityFrameworkCore;
using Esclari.Api.Dados;
using Esclari.Api.Dados.Ia;
using Esclari.Api.Dados.Trechos;
using Pgvector;

namespace Esclari.Api.Assistente.Busca;

public sealed class IndexarTrechos(Embeddings embeddings, ProvedorDeIa provedor, ILogger<Agendador> log) : ITarefaAgendada
{
    record Pendente(long Id, string Texto, long InstituicaoId, int Tentativas);

    public string Tipo => "trecho";

    public int Lote => Embeddings.Lote;

    public Task<List<ItemAgendado>> Ler(EsclariDb db, DateTime agora) =>
        db.TrechosFonte.IgnoreQueryFilters().Where(TrechoFonte.SemEmbedding).Where(t => t.Tentativas < Agendador.MaxTentativas && t.ProximaTentativa <= agora)
            .OrderBy(t => t.Id).Select(t => new ItemAgendado("trecho", t.Id, t.InstituicaoId)).ToListAsync();

    public async Task Executar(EsclariDb db, IReadOnlyList<ItemAgendado> itens, DateTime agora, CancellationToken parar)
    {
        var ids = itens.Select(i => i.Id).ToList();
        var trechos = await db.TrechosFonte.IgnoreQueryFilters().Where(t => ids.Contains(t.Id)).Where(TrechoFonte.SemEmbedding).OrderBy(t => t.Id)
            .Select(t => new Pendente(t.Id, t.Texto, t.InstituicaoId, t.Tentativas)).ToListAsync(parar);
        if (trechos.Count == 0) return;
        var instituicoes = trechos.Select(t => t.InstituicaoId).Distinct().ToList();
        var linhas = await db.ConfiguracoesIa.IgnoreQueryFilters().Where(c => instituicoes.Contains(c.InstituicaoId)).ToDictionaryAsync(c => c.InstituicaoId, parar);
        foreach (var grupo in trechos.GroupBy(t => ConfigDe(linhas, t.InstituicaoId)))
            await Indexar(db, grupo.Key, [.. grupo], agora);
    }

    ConfigDeIa? ConfigDe(Dictionary<long, ConfiguracaoIa> linhas, long instituicaoId)
    {
        try { return provedor.De(linhas.GetValueOrDefault(instituicaoId)); }
        catch (CryptographicException) { return null; }
    }

    async Task Indexar(EsclariDb db, ConfigDeIa? config, List<Pendente> trechos, DateTime agora)
    {
        try
        {
            if (config is null) throw new CryptographicException("chave de IA ilegível");
            var vetores = await embeddings.Gerar(config, trechos.Select(t => t.Texto).ToList());
            var ativo = config.Provedor;
            for (var i = 0; i < trechos.Count; i++)
            {
                var (id, vetor) = (trechos[i].Id, new Vector(vetores[i]));
                await db.TrechosFonte.IgnoreQueryFilters().Where(t => t.Id == id).Where(TrechoFonte.SemEmbedding)
                    .Where(t => (db.ConfiguracoesIa.IgnoreQueryFilters().Where(c => c.InstituicaoId == t.InstituicaoId).Select(c => c.Provedor).FirstOrDefault() ?? ConfiguracaoIa.OpenAi) == ativo)
                    .ExecuteUpdateAsync(s => s.SetProperty(t => t.Embedding, vetor).SetProperty(t => t.EmbeddingProvedor, ativo));
            }
            log.LogInformation("Agendador indexou {Quantidade} trechos de fonte", trechos.Count);
        }
        catch (Exception falha)
        {
            await Falhar(db, trechos, agora, falha);
        }
    }

    async Task Falhar(EsclariDb db, List<Pendente> trechos, DateTime agora, Exception falha)
    {
        foreach (var t in trechos)
        {
            var tentativas = t.Tentativas + 1;
            await db.TrechosFonte.IgnoreQueryFilters().Where(x => x.Id == t.Id).Where(TrechoFonte.SemEmbedding)
                .ExecuteUpdateAsync(s => s.SetProperty(x => x.Tentativas, tentativas).SetProperty(x => x.ProximaTentativa, agora.AddMinutes(Math.Pow(2, tentativas))));
        }
        foreach (var instituicao in trechos.GroupBy(t => t.InstituicaoId))
            log.LogWarning(falha, "Falha ao gerar embeddings de {Quantidade} trechos da instituição {InstituicaoId}, tentativa {Tentativas}",
                instituicao.Count(), instituicao.Key, instituicao.Max(t => t.Tentativas) + 1);
    }
}
