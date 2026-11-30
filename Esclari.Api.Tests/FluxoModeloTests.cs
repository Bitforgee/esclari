using Microsoft.EntityFrameworkCore;
using Npgsql;
using Esclari.Api.Dados;
using Esclari.Api.Tests.Infra;

namespace Esclari.Api.Tests;

public class FluxoModeloTests(EsclariFactory f) : IClassFixture<EsclariFactory>
{
    async Task<NpgsqlConnection> Abrir()
    {
        var con = new NpgsqlConnection(f.ConnectionString);
        await con.OpenAsync();
        return con;
    }

    static async Task<long> Inserir(NpgsqlConnection con, string sql)
    {
        await using var cmd = new NpgsqlCommand(sql + " RETURNING id", con);
        return (long)(await cmd.ExecuteScalarAsync())!;
    }

    static async Task<string?> Violou(NpgsqlConnection con, string sql)
    {
        try
        {
            await using var cmd = new NpgsqlCommand(sql, con);
            await cmd.ExecuteNonQueryAsync();
            return null;
        }
        catch (PostgresException e)
        {
            return e.ConstraintName;
        }
    }

    [Fact]
    public async Task Constraints_e_indices_do_fluxo_com_caminhos()
    {
        var i = await f.Instituicao();
        var categoria = await f.Categoria(i, "Boleto");
        await using var con = await Abrir();
        string Fluxo(long categoriaId) => $"INSERT INTO fluxo (instituicao_id, categoria_id) VALUES ({i.Id}, {categoriaId})";

        var fluxo = await Inserir(con, Fluxo(categoria.Id));
        Assert.Equal("ux_fluxo_categoria", await Violou(con, Fluxo(categoria.Id)));
        Assert.Null(await Violou(con, Fluxo((await f.Categoria(i, "Outra")).Id)));

        string Versao(long fluxoId, int numero, bool publicada) =>
            $"INSERT INTO versao_fluxo (instituicao_id, fluxo_id, numero, publicada_em) VALUES ({i.Id}, {fluxoId}, {numero}, {(publicada ? "now()" : "NULL")})";
        var v1 = await Inserir(con, Versao(fluxo, 1, true));
        Assert.Equal("ix_versao_fluxo_fluxo_id_numero", await Violou(con, Versao(fluxo, 1, true)));
        Assert.Null(await Violou(con, Versao(fluxo, 2, false)));
        Assert.Equal("ux_versao_rascunho", await Violou(con, Versao(fluxo, 3, false)));
        Assert.Null(await Violou(con, Versao(fluxo, 3, true)));

        string Caminho(int ordem, bool padrao) => $"INSERT INTO caminho_fluxo (instituicao_id, versao_fluxo_id, ordem, padrao) VALUES ({i.Id}, {v1}, {ordem}, {padrao})";
        var padrao = await Inserir(con, Caminho(10, true));
        Assert.Equal("ix_caminho_fluxo_versao_fluxo_id_ordem", await Violou(con, Caminho(10, false)));
        Assert.Equal("ux_caminho_fluxo_padrao", await Violou(con, Caminho(9, true)));
        Assert.Equal("ck_caminho_fluxo_ordem", await Violou(con, Caminho(0, false)));
        Assert.Equal("ck_caminho_fluxo_ordem", await Violou(con, Caminho(11, false)));
        var condicional = await Inserir(con, Caminho(1, false));

        string Condicao(long caminho, string atributo, string valor) =>
            $"INSERT INTO condicao_caminho (instituicao_id, caminho_fluxo_id, atributo, valor) VALUES ({i.Id}, {caminho}, '{atributo}', '{valor}')";
        Assert.Null(await Violou(con, Condicao(condicional, "TURNO", "NOTURNO")));
        Assert.Equal("ix_condicao_caminho_caminho_fluxo_id_atributo_valor", await Violou(con, Condicao(condicional, "TURNO", "NOTURNO")));
        Assert.Null(await Violou(con, Condicao(condicional, "TURNO", "INTEGRAL")));
        Assert.Equal("ck_condicao_caminho_atributo", await Violou(con, Condicao(condicional, "COR", "AZUL")));

        string Etapa(int ordem, string prazo = "NULL", long? caminho = null) =>
            $"INSERT INTO etapa_fluxo (instituicao_id, versao_fluxo_id, caminho_fluxo_id, ordem, destino, prazo_horas) VALUES ({i.Id}, {v1}, {caminho ?? condicional}, {ordem}, 'COORDENACAO_CURSO', {prazo})";
        Assert.Null(await Violou(con, Etapa(1)));
        Assert.Equal("ix_etapa_fluxo_caminho_fluxo_id_ordem", await Violou(con, Etapa(1)));
        Assert.Null(await Violou(con, Etapa(1, caminho: padrao)));
        Assert.Equal("ck_etapa_fluxo_ordem", await Violou(con, Etapa(0)));
        Assert.Equal("ck_etapa_fluxo_ordem", await Violou(con, Etapa(6)));
        Assert.Null(await Violou(con, Etapa(5)));
        Assert.Equal("ck_etapa_fluxo_prazo", await Violou(con, Etapa(2, prazo: "0")));
        Assert.Equal("ck_etapa_fluxo_prazo", await Violou(con, Etapa(2, prazo: "721")));
        Assert.Null(await Violou(con, Etapa(2, prazo: "1")));
        Assert.Null(await Violou(con, Etapa(3, prazo: "720")));
    }

    [Fact]
    public async Task Matricula_so_aceita_turno_e_modalidade_da_lista()
    {
        var i = await f.Instituicao();
        var aluno = await f.AlunoLogado(i);
        var curso = await f.Db(i.Id, db => db.Cursos.FirstAsync());
        var usuario = aluno.Usuario;
        await using var con = await Abrir();
        var n = 0;
        string Matricula(string turno, string modalidade) =>
            $"INSERT INTO matricula (instituicao_id, usuario_id, curso_id, numero, semestre, situacao, turno, modalidade) VALUES ({i.Id}, {usuario.Id}, {curso.Id}, 'M{i.Id}{++n}', 1, 'ATIVA', {turno}, {modalidade})";

        Assert.Null(await Violou(con, Matricula("NULL", "NULL")));
        Assert.Null(await Violou(con, Matricula("'NOTURNO'", "'SEMIPRESENCIAL'")));
        Assert.Equal("ck_matricula_turno", await Violou(con, Matricula("'MADRUGADA'", "NULL")));
        Assert.Equal("ck_matricula_modalidade", await Violou(con, Matricula("NULL", "'HIBRIDA'")));
    }

    [Fact]
    public async Task Chamado_com_caminho_so_com_versao_ou_fora_da_etapa()
    {
        var c = await Cadeia.Criar(f);
        var numero = await c.Transferir();
        var chamado = await c.Ler(numero);
        await using var con = await Abrir();
        string Mudar(string set) => $"UPDATE chamado SET {set} WHERE id = {chamado.Id}";

        Assert.Equal("ck_chamado_caminho", await Violou(con, Mudar("caminho_fluxo_id = NULL")));
        Assert.Equal("ck_chamado_caminho", await Violou(con, Mudar("versao_fluxo_id = NULL, etapa_ordem = 1")));
        Assert.Null(await Violou(con, Mudar("caminho_fluxo_id = NULL, etapa_ordem = NULL, etapa_desde = NULL")));
    }

    [Fact]
    public async Task Colunas_do_chamado_e_do_setor()
    {
        var i = await f.Instituicao();
        var curso = await f.Db(i.Id, async db => { var c = Curso.Criar("ADS"); db.Cursos.Add(c); await db.SaveChangesAsync(); return c; });
        await using var con = await Abrir();
        await using var cmd = new NpgsqlCommand("""
            SELECT column_name || '.' || data_type || '.' || is_nullable FROM information_schema.columns
            WHERE table_name = 'chamado' AND column_name IN ('versao_fluxo_id', 'caminho_fluxo_id', 'etapa_ordem', 'etapa_desde') ORDER BY 1
            """, con);
        await using var r = await cmd.ExecuteReaderAsync();
        var colunas = new List<string>();
        while (await r.ReadAsync()) colunas.Add(r.GetString(0));

        Assert.Equal(["caminho_fluxo_id.bigint.YES", "etapa_desde.timestamp with time zone.YES", "etapa_ordem.integer.YES", "versao_fluxo_id.bigint.YES"], colunas);
        await using var segunda = await Abrir();
        await ColunasEConstraintsDoSetor(segunda);
        await SetorRecusadoPeloBanco(segunda, i, curso.Id);
    }

    static async Task SetorRecusadoPeloBanco(NpgsqlConnection con, Instituicao i, long cursoId)
    {
        string Setor(string nome, string curso, string semestre, string ativo = "true") =>
            $"INSERT INTO setor (instituicao_id, nome, ativo, curso_id, semestre) VALUES ({i.Id}, '{nome}', {ativo}, {curso}, {semestre})";
        Assert.Equal("ck_setor_curso_e_semestre", await Violou(con, Setor("so curso", $"{cursoId}", "NULL")));
        Assert.Equal("ck_setor_curso_e_semestre", await Violou(con, Setor("so semestre", "NULL", "3")));
        Assert.Equal("ck_setor_semestre", await Violou(con, Setor("semestre 0", $"{cursoId}", "0")));
        Assert.Equal("ck_setor_semestre", await Violou(con, Setor("semestre 13", $"{cursoId}", "13")));
        Assert.Null(await Violou(con, Setor("semestre 1", $"{cursoId}", "1")));
        Assert.Null(await Violou(con, Setor("semestre 12", $"{cursoId}", "12")));
        Assert.Equal("ux_setor_lideranca", await Violou(con, Setor("outra do 1", $"{cursoId}", "1")));
        Assert.Null(await Violou(con, Setor("inativa do 1", $"{cursoId}", "1", "false")));
        Assert.Null(await Violou(con, Setor("sem turma a", "NULL", "NULL")));
        Assert.Null(await Violou(con, Setor("sem turma b", "NULL", "NULL")));
    }

    static async Task ColunasEConstraintsDoSetor(NpgsqlConnection con)
    {
        var colunas = await Lista(con, "SELECT column_name || '.' || data_type || '.' || is_nullable FROM information_schema.columns WHERE table_name = 'setor' AND column_name IN ('curso_id', 'semestre') ORDER BY 1");
        Assert.Equal(["curso_id.bigint.YES", "semestre.integer.YES"], colunas);

        var checks = await Lista(con, "SELECT conname || ':' || pg_get_constraintdef(oid) FROM pg_constraint WHERE conrelid = 'setor'::regclass AND contype = 'c' ORDER BY 1");
        Assert.Equal(["ck_setor_curso_e_semestre:CHECK (((curso_id IS NULL) = (semestre IS NULL)))", "ck_setor_semestre:CHECK (((semestre >= 1) AND (semestre <= 12)))"], checks);

        var indice = await Lista(con, "SELECT indexdef FROM pg_indexes WHERE indexname = 'ux_setor_lideranca'");
        var definicao = Assert.Single(indice);
        Assert.Contains("UNIQUE INDEX ux_setor_lideranca ON public.setor USING btree (instituicao_id, curso_id, semestre)", definicao);
        Assert.Contains("WHERE ((curso_id IS NOT NULL) AND ativo)", definicao);
    }

    static async Task<List<string>> Lista(NpgsqlConnection con, string sql)
    {
        await using var cmd = new NpgsqlCommand(sql, con);
        await using var r = await cmd.ExecuteReaderAsync();
        var linhas = new List<string>();
        while (await r.ReadAsync()) linhas.Add(r.GetString(0));
        return linhas;
    }
}
