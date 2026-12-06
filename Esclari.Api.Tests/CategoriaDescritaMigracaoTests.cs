using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql;
using Esclari.Api.Dados;

namespace Esclari.Api.Tests;

public class CategoriaDescritaMigracaoTests
{
    const string Servidor = "Host=localhost;Port=5432;Username=postgres;Password=postgres";
    const string Anterior = "20261130131318_FluxosComCaminhos";
    const string Nova = "CategoriaDescritaEAlternativas";

    const string Colunas = """
        SELECT table_name || '.' || column_name || ' ' || udt_name || ' ' || is_nullable || ' ' || coalesce(column_default, '-')
        FROM information_schema.columns
        WHERE (table_name, column_name) IN (('categoria', 'descricao'), ('categoria', 'exemplos'), ('mensagem_conversa', 'categorias_alternativas'))
        ORDER BY 1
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
    public async Task Cria_as_tres_colunas_com_os_defaults_e_desfaz()
    {
        var banco = "esclari_mig_" + Guid.NewGuid().ToString("N")[..12];
        var cs = $"{Servidor};Database={banco}";
        await Executar(Servidor, $"CREATE DATABASE {banco}");
        try
        {
            async Task Migrar(string alvo)
            {
                var opcoes = new DbContextOptionsBuilder<EsclariDb>().UseNpgsql(cs, n => n.UseVector()).Options;
                await using var db = new EsclariDb(opcoes);
                await db.GetService<IMigrator>().MigrateAsync(alvo);
            }

            await Migrar(Anterior);
            await Executar(cs, """
                INSERT INTO instituicao (slug, nome, fuso, ativa, criada_em) VALUES ('a', 'A', 'America/Cuiaba', true, now());
                INSERT INTO categoria (instituicao_id, nome, ativa, padrao) VALUES (1, 'Boleto', true, false);
                """);
            Assert.Empty(await Consultar(cs, Colunas));

            await Migrar(Nova);

            Assert.Equal(
                [
                    "categoria.descricao text YES -",
                    "categoria.exemplos _text NO '{}'::text[]",
                    "mensagem_conversa.categorias_alternativas _int8 YES -",
                ],
                await Consultar(cs, Colunas));
            Assert.Equal(["Boleto|nulo|0"], await Consultar(cs, "SELECT nome || '|' || coalesce(descricao, 'nulo') || '|' || cardinality(exemplos) FROM categoria"));

            await Migrar(Anterior);

            Assert.Empty(await Consultar(cs, Colunas));
            Assert.Equal(["Boleto"], await Consultar(cs, "SELECT nome FROM categoria"));
        }
        finally
        {
            NpgsqlConnection.ClearAllPools();
            await Executar(Servidor, $"DROP DATABASE IF EXISTS {banco} WITH (FORCE)");
        }
    }
}
