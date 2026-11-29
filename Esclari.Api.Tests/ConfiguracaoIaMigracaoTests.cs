using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql;
using Esclari.Api.Dados;

namespace Esclari.Api.Tests;

public class ConfiguracaoIaMigracaoTests
{
    const string Servidor = "Host=localhost;Port=5432;Username=postgres;Password=postgres";
    const string AntesDaConfiguracaoIa = "20261125195730_VerificacaoEmDuasEtapas";

    const string Linhas = """
        INSERT INTO instituicao (slug, nome, fuso, ativa, criada_em) VALUES ('a', 'A', 'America/Cuiaba', true, now());
        SET session_replication_role = replica;
        INSERT INTO trecho_fonte (instituicao_id, versao_artigo_id, ordem, texto, embedding, tentativas, proxima_tentativa)
            VALUES (1, 1, 0, 'com vetor', array_fill(0.1::real, ARRAY[1536])::vector(1536), 0, now()),
                   (1, 2, 0, 'sem vetor', NULL, 0, now());
        """;

    static async Task Executar(string cs, string sql)
    {
        await using var con = new NpgsqlConnection(cs);
        await con.OpenAsync();
        await using var cmd = new NpgsqlCommand(sql, con);
        await cmd.ExecuteNonQueryAsync();
    }

    static async Task<List<string>> Consultar(string cs, string sql)
    {
        await using var con = new NpgsqlConnection(cs);
        await con.OpenAsync();
        await using var r = await new NpgsqlCommand(sql, con).ExecuteReaderAsync();
        var lista = new List<string>();
        while (await r.ReadAsync()) lista.Add(r.GetValue(0)?.ToString() ?? "");
        return lista;
    }

    [Fact]
    public async Task Trecho_com_vetor_vira_openai_e_trecho_sem_vetor_fica_sem_provedor()
    {
        var banco = "esclari_mig_" + Guid.NewGuid().ToString("N")[..12];
        var cs = $"{Servidor};Database={banco}";
        await Executar(Servidor, $"CREATE DATABASE {banco}");
        try
        {
            async Task Migrar(string? alvo)
            {
                var opcoes = new DbContextOptionsBuilder<EsclariDb>().UseNpgsql(cs, n => n.UseVector()).Options;
                await using var db = new EsclariDb(opcoes);
                await db.GetService<IMigrator>().MigrateAsync(alvo);
            }
            await Migrar(AntesDaConfiguracaoIa);
            await Executar(cs, Linhas);
            await Migrar(null);

            var trechos = await Consultar(cs, "SELECT texto || ',' || coalesce(embedding_provedor, 'nulo') FROM trecho_fonte ORDER BY id");
            Assert.Equal(["com vetor,openai", "sem vetor,nulo"], trechos);
            Assert.Equal(["0"], await Consultar(cs, "SELECT count(*) FROM configuracao_ia"));
        }
        finally
        {
            NpgsqlConnection.ClearAllPools();
            await Executar(Servidor, $"DROP DATABASE IF EXISTS {banco} WITH (FORCE)");
        }
    }
}
