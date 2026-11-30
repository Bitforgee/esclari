using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql;
using Esclari.Api.Dados;

namespace Esclari.Api.Tests;

public class FluxoMigracaoTests
{
    const string Servidor = "Host=localhost;Port=5432;Username=postgres;Password=postgres";
    const string AntesDosFluxos = "20261104192340_ImagemRemovida";
    const string DepoisDosFluxos = "20261108055610_Fluxos";

    const string Linhas = """
        INSERT INTO instituicao (slug, nome, fuso, ativa, criada_em) VALUES ('a', 'A', 'America/Cuiaba', true, now()), ('b', 'B', 'America/Cuiaba', true, now());
        INSERT INTO setor (instituicao_id, nome, triagem, ativo) VALUES (1, 'Triagem', true, true), (1, 'Financeiro', false, true), (2, 'Triagem', true, true), (2, 'Financeiro', false, true);
        INSERT INTO categoria (instituicao_id, nome, ativa, padrao) VALUES (1, 'Boleto', true, false), (1, 'Notas', true, false), (2, 'Boleto', true, false);
        INSERT INTO regra_roteamento (instituicao_id, categoria_id, destino, setor_id) VALUES (1, 1, 'SETOR', 2), (1, 2, 'COORDENACAO_CURSO', NULL), (2, 3, 'SETOR', 4);
        SET session_replication_role = replica;
        INSERT INTO chamado (instituicao_id, numero, conversa_id, setor_id) VALUES (1, 'ESC-000001', 1, 2);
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

    static Task Com(Func<string, Task> prova) => Com(AntesDosFluxos, Linhas, DepoisDosFluxos, prova);

    static async Task Com(string antes, string linhas, string depois, Func<string, Task> prova, Func<string, Task>? aposFalha = null)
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
            await Migrar(antes);
            await Executar(cs, linhas);
            try { await Migrar(depois); }
            catch when (aposFalha is not null) { await aposFalha(cs); throw; }
            await prova(cs);
        }
        finally
        {
            NpgsqlConnection.ClearAllPools();
            await Executar(Servidor, $"DROP DATABASE IF EXISTS {banco} WITH (FORCE)");
        }
    }

    [Fact]
    public Task Regra_vira_fluxo_de_todos_os_cursos_com_uma_etapa() => Com(async cs =>
    {
        var fluxos = await Consultar(cs, "SELECT instituicao_id || ',' || categoria_id || ',' || coalesce(curso_id::text, 'nulo') || ',' || coalesce(semestre::text, 'nulo') FROM fluxo ORDER BY 1");
        Assert.Equal(["1,1,nulo,nulo", "1,2,nulo,nulo", "2,3,nulo,nulo"], fluxos);

        var versoes = await Consultar(cs, "SELECT numero || ',' || (publicada_em IS NOT NULL) FROM versao_fluxo");
        Assert.Equal(["1,true", "1,true", "1,true"], versoes);

        var etapas = await Consultar(cs, """
            SELECT f.instituicao_id || ',' || f.categoria_id || ',' || e.ordem || ',' || e.destino || ',' || coalesce(e.setor_id::text, 'nulo') || ',' || coalesce(e.prazo_horas::text, 'nulo')
            FROM etapa_fluxo e JOIN versao_fluxo v ON v.id = e.versao_fluxo_id JOIN fluxo f ON f.id = v.fluxo_id ORDER BY 1
            """);
        Assert.Equal(["1,1,1,SETOR,2,nulo", "1,2,1,COORDENACAO_CURSO,nulo,nulo", "2,3,1,SETOR,4,nulo"], etapas);
    });

    [Fact]
    public Task Chamados_antigos_ficam_fora_de_fluxo_e_a_tabela_some() => Com(async cs =>
    {
        var chamado = await Consultar(cs, "SELECT (versao_fluxo_id IS NULL) || ',' || (etapa_ordem IS NULL) || ',' || (etapa_desde IS NULL) FROM chamado");
        Assert.Equal(["true,true,true"], chamado);
        Assert.Equal([""], await Consultar(cs, "SELECT coalesce(to_regclass('public.regra_roteamento')::text, '')"));
    });

    const string AntesDosCaminhos = "20261130015432_TextoExtraidoDoAnexo";
    const string DepoisDosCaminhos = "20261130131318_FluxosComCaminhos";

    const string FluxosAntigos = """
        INSERT INTO instituicao (id, slug, nome, fuso, ativa, criada_em) OVERRIDING SYSTEM VALUE VALUES (1, 'a', 'A', 'America/Cuiaba', true, now()), (2, 'b', 'B', 'America/Cuiaba', true, now());
        INSERT INTO setor (id, instituicao_id, nome, ativo) OVERRIDING SYSTEM VALUE VALUES (1, 1, 'Triagem', true), (2, 1, 'Financeiro', true), (3, 1, 'Secretaria', true), (4, 1, 'Biblioteca', true), (11, 2, 'Triagem B', true), (12, 2, 'Financeiro B', true);
        INSERT INTO categoria (id, instituicao_id, nome, ativa, padrao) OVERRIDING SYSTEM VALUE VALUES
            (1, 1, 'Não classificado', true, true), (2, 1, 'Financeiro', true, false), (3, 1, 'Só Direito', true, false), (4, 1, 'Única', true, false), (5, 1, 'Antiga', true, false),
            (11, 2, 'Não classificado', true, true), (12, 2, 'Só Direito B', true, false);
        INSERT INTO curso (id, instituicao_id, nome) OVERRIDING SYSTEM VALUE VALUES (1, 1, 'Direito'), (2, 1, 'ADS'), (12, 2, 'Direito');
        INSERT INTO fluxo (id, instituicao_id, categoria_id, curso_id, semestre) OVERRIDING SYSTEM VALUE VALUES
            (1, 1, 1, NULL, NULL), (2, 1, 2, NULL, NULL), (3, 1, 2, 1, NULL), (4, 1, 2, 1, 1), (6, 1, 3, 1, NULL), (7, 1, 4, NULL, NULL),
            (8, 1, 5, NULL, NULL), (9, 1, 5, 2, NULL), (10, 1, 5, 1, NULL), (11, 2, 11, NULL, NULL), (12, 2, 12, 12, NULL);
        INSERT INTO versao_fluxo (id, instituicao_id, fluxo_id, numero, publicada_em) OVERRIDING SYSTEM VALUE VALUES
            (1, 1, 1, 1, now()), (2, 1, 2, 1, now()), (3, 1, 3, 1, now()), (4, 1, 3, 2, NULL), (5, 1, 4, 1, now()), (6, 1, 6, 1, now()), (7, 1, 7, 1, now()),
            (8, 1, 8, 1, now()), (9, 1, 9, 1, now()), (10, 1, 10, 1, now()), (11, 1, 10, 2, now()), (12, 2, 11, 1, now()), (13, 2, 12, 1, now()),
            (14, 1, 2, 2, NULL), (15, 1, 6, 2, NULL);
        INSERT INTO etapa_fluxo (instituicao_id, versao_fluxo_id, ordem, destino, setor_id, prazo_horas) VALUES
            (1, 1, 1, 'SETOR', 1, NULL),
            (1, 2, 1, 'SETOR', 2, 24), (1, 2, 2, 'SETOR', 3, NULL),
            (1, 3, 1, 'SETOR', 2, 48), (1, 3, 2, 'SETOR', 3, NULL), (1, 3, 3, 'SETOR', 4, NULL),
            (1, 4, 1, 'SETOR', 4, NULL),
            (1, 5, 1, 'SETOR', 4, NULL),
            (1, 6, 1, 'SETOR', 3, NULL), (1, 6, 2, 'SETOR', 4, NULL),
            (1, 7, 1, 'SETOR', 2, NULL), (1, 7, 2, 'SETOR', 3, NULL),
            (1, 8, 1, 'SETOR', 2, NULL),
            (1, 9, 1, 'SETOR', 3, NULL),
            (1, 10, 1, 'SETOR', 2, NULL), (1, 10, 2, 'SETOR', 3, NULL), (1, 10, 3, 'SETOR', 4, NULL),
            (1, 11, 1, 'SETOR', 3, NULL), (1, 11, 2, 'SETOR', 4, NULL),
            (2, 12, 1, 'SETOR', 11, NULL),
            (2, 13, 1, 'SETOR', 12, NULL),
            (1, 14, 1, 'SETOR', 4, NULL),
            (1, 15, 1, 'SETOR', 2, NULL);
        SELECT setval(pg_get_serial_sequence('fluxo', 'id'), 100), setval(pg_get_serial_sequence('versao_fluxo', 'id'), 100), setval(pg_get_serial_sequence('instituicao', 'id'), 100);
        ALTER TABLE chamado DISABLE TRIGGER ALL;
        INSERT INTO chamado (instituicao_id, numero, conversa_id, setor_id, estado, versao_fluxo_id, etapa_ordem, etapa_desde) VALUES
            (1, 'ESC-000001', 1, 3, 'ABERTO', 3, 2, now()),
            (1, 'ESC-000002', 2, 4, 'FECHADO', 5, 1, now()),
            (1, 'ESC-000003', 3, 4, 'ABERTO', 10, 3, now()),
            (1, 'ESC-000004', 4, 2, 'ABERTO', 2, 1, now()),
            (1, 'ESC-000005', 5, 2, 'FECHADO', 3, NULL, NULL),
            (1, 'ESC-000006', 6, 4, 'ABERTO', 11, 2, now()),
            (1, 'ESC-000007', 7, 3, 'ABERTO', 7, 2, now()),
            (1, 'ESC-000008', 8, 3, 'ABERTO', 6, 1, now()),
            (2, 'ESC-000009', 9, 12, 'ABERTO', 13, 1, now());
        """;

    static Task ComFluxosAntigos(Func<string, Task> prova) => Com(AntesDosCaminhos, FluxosAntigos, DepoisDosCaminhos, prova);

    static string Caminhos(int categoria, int versao) => $"""
        SELECT c.ordem || ':' || c.padrao::text || ':' || coalesce((SELECT string_agg(x.atributo || '=' || x.valor, ',' ORDER BY x.atributo) FROM condicao_caminho x WHERE x.caminho_fluxo_id = c.id), '')
            || ':' || coalesce((SELECT string_agg(e.ordem || '/' || e.setor_id || '/' || coalesce(e.prazo_horas::text, '-'), ',' ORDER BY e.ordem) FROM etapa_fluxo e WHERE e.caminho_fluxo_id = c.id), '')
        FROM caminho_fluxo c JOIN versao_fluxo v ON v.id = c.versao_fluxo_id JOIN fluxo f ON f.id = v.fluxo_id
        WHERE f.categoria_id = {categoria} AND v.numero = {versao} ORDER BY c.ordem
        """;

    static Task<List<string>> DoChamado(string cs, int n) => Consultar(cs, $"""
        SELECT coalesce(v.numero::text, '-') || ':' || coalesce(c.ordem::text, '-') || ':' || coalesce(ch.etapa_ordem::text, '')
        FROM chamado ch LEFT JOIN versao_fluxo v ON v.id = ch.versao_fluxo_id LEFT JOIN caminho_fluxo c ON c.id = ch.caminho_fluxo_id WHERE ch.numero = 'ESC-00000{n}'
        """);

    [Fact]
    public Task Schema_novo_tem_caminhos_condicoes_e_matricula_com_turno_e_modalidade() => ComFluxosAntigos(async cs =>
    {
        Assert.Equal(["caminho_fluxo", "condicao_caminho"], await Consultar(cs, "SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' AND table_name IN ('caminho_fluxo', 'condicao_caminho') ORDER BY 1"));
        Assert.Equal(["ux_caminho_fluxo_padrao", "ux_fluxo_categoria"], await Consultar(cs, "SELECT indexname FROM pg_indexes WHERE indexname IN ('ux_caminho_fluxo_padrao', 'ux_fluxo_categoria') ORDER BY 1"));
        Assert.Equal(["NO"], await Consultar(cs, "SELECT is_nullable FROM information_schema.columns WHERE table_name = 'etapa_fluxo' AND column_name = 'caminho_fluxo_id'"));
        Assert.Equal([""], await Consultar(cs, "SELECT coalesce(string_agg(column_name, ','), '') FROM information_schema.columns WHERE (table_name = 'etapa_fluxo' AND column_name IN ('pos_x', 'pos_y')) OR (table_name = 'fluxo' AND column_name IN ('curso_id', 'semestre'))"));
        Assert.Equal(["caminho_fluxo_id"], await Consultar(cs, "SELECT column_name FROM information_schema.columns WHERE table_name = 'chamado' AND column_name = 'caminho_fluxo_id'"));
        Assert.Equal(["modalidade", "turno"], await Consultar(cs, "SELECT column_name FROM information_schema.columns WHERE table_name = 'matricula' AND column_name IN ('turno', 'modalidade') ORDER BY 1"));
        Assert.Equal(["ck_matricula_modalidade", "ck_matricula_turno"], await Consultar(cs, "SELECT conname FROM pg_constraint WHERE conname IN ('ck_matricula_turno', 'ck_matricula_modalidade') ORDER BY 1"));
    });

    [Fact]
    public Task Financeiro_vira_um_fluxo_com_tres_caminhos_na_ordem_certa() => ComFluxosAntigos(async cs =>
    {
        Assert.Equal(["1"], await Consultar(cs, "SELECT count(*) FROM fluxo WHERE categoria_id = 2"));
        Assert.Equal(["1:false:CURSO=1,SEMESTRE=1:1/4/-", "2:false:CURSO=1:1/2/48,2/3/-,3/4/-", "3:true::1/2/24,2/3/-"], await Consultar(cs, Caminhos(2, 2)));
        Assert.Equal(["1:true::1/2/24,2/3/-"], await Consultar(cs, Caminhos(2, 1)));
        Assert.Equal(["0"], await Consultar(cs, "SELECT count(*) FROM versao_fluxo WHERE publicada_em IS NULL"));
        Assert.Equal(["2:true"], await Consultar(cs, "SELECT v.numero || ':' || (v.publicada_em IS NOT NULL)::text FROM versao_fluxo v JOIN fluxo f ON f.id = v.fluxo_id WHERE f.categoria_id = 2 ORDER BY v.numero DESC LIMIT 1"));
    });

    [Fact]
    public Task Caminhos_de_curso_vem_ordenados_pelo_nome_do_curso() => ComFluxosAntigos(async cs =>
    {
        Assert.Equal(["1:false:CURSO=2:1/3/-", "2:false:CURSO=1:1/3/-,2/4/-", "3:true::1/2/-"], await Consultar(cs, Caminhos(5, 2)));
    });

    [Fact]
    public Task Chamados_dos_fluxos_juntados_vao_para_a_versao_nova_e_o_caminho_de_origem() => ComFluxosAntigos(async cs =>
    {
        Assert.Equal(["2:2:2"], await DoChamado(cs, 1));
        Assert.Equal(["2:1:1"], await DoChamado(cs, 2));
        Assert.Equal(["2:2:"], await DoChamado(cs, 5));
        Assert.Equal(["2:2:2"], await DoChamado(cs, 6));
        Assert.Equal(["1:1:1"], await DoChamado(cs, 4));
        Assert.Equal(["1"], await Consultar(cs, "SELECT count(*) FROM chamado WHERE numero = 'ESC-000001' AND etapa_desde IS NOT NULL"));
    });

    [Fact]
    public Task Chamado_numa_etapa_que_nao_existe_mais_sai_do_fluxo_e_fica_no_setor() => ComFluxosAntigos(async cs =>
    {
        Assert.Equal(["true:true:true:true:4"], await Consultar(cs, "SELECT (versao_fluxo_id IS NULL)::text || ':' || (caminho_fluxo_id IS NULL)::text || ':' || (etapa_ordem IS NULL)::text || ':' || (etapa_desde IS NULL)::text || ':' || setor_id FROM chamado WHERE numero = 'ESC-000003'"));
    });

    [Fact]
    public Task Categoria_so_com_fluxo_de_curso_ganha_o_padrao_do_nao_classificado_da_propria_instituicao() => ComFluxosAntigos(async cs =>
    {
        Assert.Equal(["1:false:CURSO=1:1/3/-,2/4/-", "2:true::1/1/-"], await Consultar(cs, Caminhos(3, 2)));
        Assert.Equal(["1:false:CURSO=12:1/12/-", "2:true::1/11/-"], await Consultar(cs, Caminhos(12, 2)));
    });

    [Fact]
    public Task Categoria_com_um_unico_fluxo_geral_fica_com_um_caminho_padrao_e_os_chamados_ganham_o_caminho() => ComFluxosAntigos(async cs =>
    {
        Assert.Equal(["1:true::1/2/-,2/3/-"], await Consultar(cs, Caminhos(4, 1)));
        Assert.Equal(["1"], await Consultar(cs, "SELECT count(*) FROM versao_fluxo v JOIN fluxo f ON f.id = v.fluxo_id WHERE f.categoria_id = 4"));
        Assert.Equal(["1:1:2"], await DoChamado(cs, 7));
    });

    [Fact]
    public Task Rascunho_do_fluxo_que_fica_tambem_e_descartado() => ComFluxosAntigos(async cs =>
    {
        Assert.Equal(["0", "0"], [(await Consultar(cs, "SELECT count(*) FROM versao_fluxo WHERE fluxo_id = 2 AND publicada_em IS NULL"))[0], (await Consultar(cs, "SELECT count(*) FROM versao_fluxo WHERE fluxo_id = 6 AND publicada_em IS NULL"))[0]]);
        Assert.Equal(["0"], await Consultar(cs, "SELECT count(*) FROM etapa_fluxo WHERE versao_fluxo_id IN (14, 15)"));
        Assert.Equal(["2:true"], await Consultar(cs, "SELECT numero || ':' || (publicada_em IS NOT NULL)::text FROM versao_fluxo WHERE fluxo_id = 2 ORDER BY numero DESC LIMIT 1"));
    });

    [Fact]
    public Task Chamado_do_fluxo_geral_mantido_fica_na_versao_antiga_e_o_do_fluxo_de_curso_mantido_vai_para_o_caminho_do_curso() => ComFluxosAntigos(async cs =>
    {
        Assert.Equal(["1:1:1"], await DoChamado(cs, 4));
        Assert.Equal(["2:1:1"], await DoChamado(cs, 8));
        Assert.Equal(["2:1:1"], await DoChamado(cs, 9));
        Assert.Equal(["CURSO=1"], await Consultar(cs, "SELECT string_agg(x.atributo || '=' || x.valor, ',') FROM chamado ch JOIN condicao_caminho x ON x.caminho_fluxo_id = ch.caminho_fluxo_id WHERE ch.numero = 'ESC-000008'"));
    });

    [Fact]
    public async Task Categoria_com_mais_de_9_fluxos_de_curso_recusa_a_migration_com_mensagem_clara()
    {
        var cursos = string.Join(", ", Enumerable.Range(1, 10).Select(n => $"({n}, 1, 'Curso {n}')"));
        var fluxos = string.Join(", ", Enumerable.Range(1, 10).Select(n => $"({n}, 1, 2, {n}, NULL)"));
        var versoes = string.Join(", ", Enumerable.Range(1, 10).Select(n => $"({n}, 1, {n}, 1, now())"));
        var etapas = string.Join(", ", Enumerable.Range(1, 10).Select(n => $"(1, {n}, 1, 'SETOR', 1, NULL)"));
        var linhas = $"""
            INSERT INTO instituicao (id, slug, nome, fuso, ativa, criada_em) OVERRIDING SYSTEM VALUE VALUES (1, 'a', 'A', 'America/Cuiaba', true, now());
            INSERT INTO setor (id, instituicao_id, nome, ativo) OVERRIDING SYSTEM VALUE VALUES (1, 1, 'Triagem', true);
            INSERT INTO categoria (id, instituicao_id, nome, ativa, padrao) OVERRIDING SYSTEM VALUE VALUES (2, 1, 'Financeiro', true, false);
            INSERT INTO curso (id, instituicao_id, nome) OVERRIDING SYSTEM VALUE VALUES {cursos};
            INSERT INTO fluxo (id, instituicao_id, categoria_id, curso_id, semestre) OVERRIDING SYSTEM VALUE VALUES {fluxos};
            INSERT INTO versao_fluxo (id, instituicao_id, fluxo_id, numero, publicada_em) OVERRIDING SYSTEM VALUE VALUES {versoes};
            INSERT INTO etapa_fluxo (instituicao_id, versao_fluxo_id, ordem, destino, setor_id, prazo_horas) VALUES {etapas};
            """;

        var erro = await Assert.ThrowsAnyAsync<Exception>(() => Com(AntesDosCaminhos, linhas, DepoisDosCaminhos, _ => Task.CompletedTask, async cs =>
            Assert.Equal(["", "0"], [(await Consultar(cs, "SELECT coalesce(to_regclass('public.caminho_fluxo')::text, '')"))[0], (await Consultar(cs, "SELECT count(*) FROM information_schema.columns WHERE table_name = 'matricula' AND column_name = 'turno'"))[0]])));

        Assert.Contains("A categoria 2 da instituição 1 tem 10 fluxos por curso ou semestre", erro.ToString());
    }
}
