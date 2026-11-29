using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql;
using Esclari.Api.Dados;

namespace Esclari.Api.Tests;

public class MigracaoModelosIaTests
{
    const string Servidor = "Host=localhost;Port=5432;Username=postgres;Password=postgres";

    [Fact]
    public async Task Migration_remove_as_colunas_de_modelo_e_mantem_a_chave()
    {
        var nome = "esclari_mig_" + Guid.NewGuid().ToString("N")[..12];
        await Executar(Servidor, $"CREATE DATABASE {nome}");
        try
        {
            var cs = $"{Servidor};Database={nome}";
            await using (var con = new NpgsqlConnection(cs))
            {
                var opcoes = new DbContextOptionsBuilder<EsclariDb>().UseNpgsql(con, n => n.UseVector()).Options;
                await using var db = new EsclariDb(opcoes);
                await db.GetService<IMigrator>().MigrateAsync(null);
            }
            var colunas = await Colunas(cs);
            Assert.DoesNotContain("modelo", colunas);
            Assert.DoesNotContain("modelo_embeddings", colunas);
            Assert.Contains("chave_protegida", colunas);
        }
        finally
        {
            NpgsqlConnection.ClearAllPools();
            await Executar(Servidor, $"DROP DATABASE IF EXISTS {nome} WITH (FORCE)");
        }
    }

    static async Task<List<string>> Colunas(string cs)
    {
        await using var con = new NpgsqlConnection(cs);
        await con.OpenAsync();
        await using var cmd = new NpgsqlCommand("SELECT column_name FROM information_schema.columns WHERE table_name = 'configuracao_ia'", con);
        await using var r = await cmd.ExecuteReaderAsync();
        var lista = new List<string>();
        while (await r.ReadAsync()) lista.Add(r.GetString(0));
        return lista;
    }

    static async Task Executar(string cs, string sql)
    {
        await using var con = new NpgsqlConnection(cs);
        await con.OpenAsync();
        await using var cmd = new NpgsqlCommand(sql, con);
        await cmd.ExecuteNonQueryAsync();
    }
}
