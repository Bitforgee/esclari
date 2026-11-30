using System.Net;
using System.Net.Http.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql;
using Esclari.Api.Dados;
using Esclari.Api.Tests.Infra;
using static Esclari.Api.Tests.Infra.SementeAtendimento;

namespace Esclari.Api.Tests;

public class NaoClassificadoTests(EsclariFactory f) : IClassFixture<EsclariFactory>
{
    record Mundo(Instituicao I, Curso Ads, Categoria Duvida, Categoria Padrao, Setor Financeiro, Setor Secretaria, Setor Triagem);

    async Task<Mundo> Montar()
    {
        var i = await f.Instituicao();
        var ads = await f.Db(i.Id, async db => { var c = Curso.Criar("ADS"); db.Cursos.Add(c); await db.SaveChangesAsync(); return c; });
        return new Mundo(i, ads, await f.Categoria(i, "Dúvida"), await f.Db(i.Id, db => db.Categorias.SingleAsync(c => c.Padrao)),
            await f.Setor(i, "Financeiro"), await f.Setor(i, "Secretaria"), await f.Db(i.Id, db => db.Setores.SingleAsync(s => s.Nome == "Triagem")));
    }

    async Task<Aluno> AlunoDe(Mundo m, int semestre)
    {
        var aluno = await f.AlunoLogado(m.I);
        await f.Db(m.I.Id, db => db.Matriculas.Where(x => x.UsuarioId == aluno.Usuario.Id)
            .ExecuteUpdateAsync(s => s.SetProperty(x => x.CursoId, m.Ads.Id).SetProperty(x => x.Semestre, semestre)));
        return aluno;
    }

    async Task<string> Direto(Aluno aluno, string descricao)
    {
        var r = await aluno.Cliente.PostAsJsonAsync("/api/atendimento-direto", new { descricao });
        Assert.Equal(HttpStatusCode.Created, r.StatusCode);
        return (await r.Json()).GetProperty("setor").GetString()!;
    }

    async Task<string> Transferir(Aluno aluno, Categoria categoria)
    {
        f.Llm.Devolver(new { tipo = "pergunta", texto = "Pode detalhar?", categoriaId = categoria.Id });
        var id = (await (await aluno.Cliente.PostAsJsonAsync("/api/conversas", new { mensagem = "preciso de ajuda" })).Json()).GetProperty("conversaId").GetInt64();
        var r = await aluno.Cliente.PostAsJsonAsync($"/api/conversas/{id}/transferir", new { });
        Assert.Equal(HttpStatusCode.Created, r.StatusCode);
        return (await r.Json()).GetProperty("setor").GetString()!;
    }

    [Fact]
    public async Task Fluxo_do_semestre_vence_e_o_geral_segue_como_destino_final()
    {
        var m = await Montar();
        await f.Fluxo(m.I, m.Padrao, m.Ads.Id, 3, Etapa(DestinosEtapa.Setor, m.Secretaria.Id));

        Assert.Equal("Secretaria", await Direto(await AlunoDe(m, 3), "Quero ajuda do semestre"));
        Assert.Equal("Triagem", await Direto(await AlunoDe(m, 5), "Quero ajuda de outro semestre"));
    }

    [Fact]
    public async Task Categoria_sem_fluxo_segue_o_fluxo_de_nao_classificado_e_grava_a_rota()
    {
        var m = await Montar();
        await f.Fluxo(m.I, m.Padrao, m.Ads.Id, null, Etapa(DestinosEtapa.Setor, m.Financeiro.Id), Etapa(DestinosEtapa.Setor, m.Secretaria.Id));
        var aluno = await AlunoDe(m, 3);

        var setor = await Transferir(aluno, m.Duvida);

        Assert.Equal("Financeiro", setor);
        var chamado = await f.Db(m.I.Id, db => db.Chamados.SingleAsync(c => c.CategoriaId == m.Duvida.Id));
        Assert.Equal((1, true), (chamado.EtapaOrdem, chamado.VersaoFluxoId is not null));
    }

    [Fact]
    public async Task Fluxo_de_nao_classificado_sem_etapa_resolvida_cai_no_geral()
    {
        var m = await Montar();
        await f.Fluxo(m.I, m.Padrao, m.Ads.Id, null, Etapa(DestinosEtapa.CoordenacaoCurso));

        Assert.Equal("Triagem", await Direto(await AlunoDe(m, 3), "Sem coordenação"));
    }

    [Fact]
    public async Task Geral_sem_etapa_resolvida_usa_o_setor_da_ultima_etapa()
    {
        var m = await Montar();
        await f.Fluxo(m.I, m.Padrao, null, null, Etapa(DestinosEtapa.CoordenacaoCurso), Etapa(DestinosEtapa.Setor, m.Secretaria.Id));
        await f.Db(m.I.Id, db => db.Setores.Where(s => s.Id == m.Secretaria.Id).ExecuteUpdateAsync(s => s.SetProperty(x => x.Ativo, false)));
        var aluno = await AlunoDe(m, 3);

        var setor = await Direto(aluno, "Tudo falha");

        Assert.Equal("Secretaria", setor);
        var chamado = await f.Db(m.I.Id, db => db.Chamados.SingleAsync());
        Assert.Equal((null, null), (chamado.VersaoFluxoId, chamado.EtapaOrdem));
    }

    [Fact]
    public async Task Fluxo_de_nao_classificado_ja_existe_e_so_o_caminho_padrao_exige_setor_no_fim()
    {
        var m = await Montar();
        var admin = await f.Entrar(m.I, await f.Usuario(m.I, [Papeis.Administrador]));
        var geral = await f.Db(m.I.Id, db => db.Fluxos.SingleAsync(x => x.CategoriaId == m.Padrao.Id));
        object Caminho(object[] condicoes, string destino, long? setorId = null) => new { condicoes, etapas = new object[] { new { destino, setorId } } };
        var semestre3 = new object[] { new { atributo = "SEMESTRE", valores = new[] { "3" } } };

        var repetido = await admin.PostAsJsonAsync("/api/admin/fluxos", new { categoriaId = m.Padrao.Id });
        var padraoEmCoordenacao = await admin.PutAsJsonAsync($"/api/admin/fluxos/{geral.Id}/rascunho", new { caminhos = new[] { Caminho([], "COORDENACAO_CURSO") } });
        var condicionalEmCoordenacao = await admin.PutAsJsonAsync($"/api/admin/fluxos/{geral.Id}/rascunho", new { caminhos = new[] { Caminho(semestre3, "COORDENACAO_CURSO"), Caminho([], "SETOR", m.Triagem.Id) } });

        Assert.Equal([HttpStatusCode.Conflict, HttpStatusCode.BadRequest, HttpStatusCode.OK], [repetido.StatusCode, padraoEmCoordenacao.StatusCode, condicionalEmCoordenacao.StatusCode]);
        Assert.Equal("O fluxo geral de \"Não classificado\" precisa terminar num setor.", (await padraoEmCoordenacao.Json()).GetProperty("errors").GetProperty("caminhos")[0].GetString());
    }

    [Fact]
    public async Task Setor_do_fluxo_geral_nao_desativa()
    {
        var m = await Montar();
        var admin = await f.Entrar(m.I, await f.Usuario(m.I, [Papeis.Administrador]));

        var r = await admin.PutAsJsonAsync($"/api/admin/setores/{m.Triagem.Id}", new { nome = "Triagem", ativo = false });

        Assert.Equal(HttpStatusCode.Conflict, r.StatusCode);
    }

    [Fact]
    public async Task Simulacao_sem_etapa_resolvida_mostra_o_destino_final()
    {
        var m = await Montar();
        var admin = await f.Entrar(m.I, await f.Usuario(m.I, [Papeis.Administrador]));
        var fluxo = await f.Fluxo(m.I, m.Duvida, null, null, Etapa(DestinosEtapa.CoordenacaoCurso));

        var r = await admin.PostAsJsonAsync($"/api/admin/fluxos/{fluxo.Id}/simular", new { versao = "VIGENTE", cursoId = m.Ads.Id, semestre = 3 });

        Assert.Equal("Triagem", (await r.Json()).GetProperty("inicial").GetString());
    }
}

public class TriagemViraFluxoMigracaoTests
{
    const string Servidor = "Host=localhost;Port=5432;Username=postgres;Password=postgres";
    const string Antes = "20261119113138_TiposDeUsuario";

    static async Task Executar(string cs, string sql)
    {
        await using var con = new NpgsqlConnection(cs);
        await con.OpenAsync();
        await new NpgsqlCommand(sql, con).ExecuteNonQueryAsync();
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

    static async Task Migrar(string cs, string? alvo)
    {
        var opcoes = new DbContextOptionsBuilder<EsclariDb>().UseNpgsql(cs, n => n.UseVector()).Options;
        await using var db = new EsclariDb(opcoes);
        await db.GetService<IMigrator>().MigrateAsync(alvo);
    }

    [Fact]
    public async Task Cria_o_fluxo_geral_com_o_setor_de_triagem_e_remove_a_marca()
    {
        var banco = "esclari_mig_" + Guid.NewGuid().ToString("N")[..12];
        var cs = $"{Servidor};Database={banco}";
        await Executar(Servidor, $"CREATE DATABASE {banco}");
        try
        {
            await Migrar(cs, Antes);
            await Executar(cs, """
                INSERT INTO instituicao (slug, nome, fuso, ativa, criada_em) VALUES ('a', 'A', 'America/Cuiaba', true, now());
                INSERT INTO setor (instituicao_id, nome, triagem, ativo) VALUES (1, 'Triagem', true, true), (1, 'Financeiro', false, true);
                INSERT INTO categoria (instituicao_id, nome, ativa, padrao) VALUES (1, 'Não classificado', true, true);
                SET session_replication_role = replica;
                INSERT INTO chamado (instituicao_id, numero, conversa_id, setor_id) VALUES (1, 'ESC-000001', 1, 1);
                """);

            await Migrar(cs, "20261125181727_TriagemViraFluxo");

            Assert.Equal(["1,true,1,SETOR,1"], await Consultar(cs, """
                SELECT f.categoria_id || ',' || (f.curso_id IS NULL AND f.semestre IS NULL) || ',' || v.numero || ',' || e.destino || ',' || e.setor_id
                FROM fluxo f JOIN versao_fluxo v ON v.fluxo_id = f.id AND v.publicada_em IS NOT NULL JOIN etapa_fluxo e ON e.versao_fluxo_id = v.id
                """));
            Assert.Equal([""], await Consultar(cs, "SELECT coalesce((SELECT column_name FROM information_schema.columns WHERE table_name = 'setor' AND column_name = 'triagem'), '')"));
            Assert.Equal([""], await Consultar(cs, "SELECT coalesce(to_regclass('public.ux_setor_triagem')::text, '')"));
            Assert.Equal(["1,true,true"], await Consultar(cs, "SELECT setor_id || ',' || (versao_fluxo_id IS NULL) || ',' || (etapa_ordem IS NULL) FROM chamado"));
        }
        finally
        {
            NpgsqlConnection.ClearAllPools();
            await Executar(Servidor, $"DROP DATABASE IF EXISTS {banco} WITH (FORCE)");
        }
    }
}
