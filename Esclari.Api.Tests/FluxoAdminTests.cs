using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Esclari.Api.Dados;
using Esclari.Api.Tests.Infra;

namespace Esclari.Api.Tests;

public class FluxoAdminTests(EsclariFactory f) : IClassFixture<EsclariFactory>
{
    record Mundo(Instituicao I, HttpClient Admin, Categoria Duvida, Setor Financeiro, Setor Secretaria, Curso Ads);

    async Task<Mundo> Montar()
    {
        var (i, admin) = await Admin.Criar(f);
        var ads = await f.Db(i.Id, async db => { var c = Curso.Criar("ADS"); db.Cursos.Add(c); await db.SaveChangesAsync(); return c; });
        return new Mundo(i, admin, await f.Categoria(i, "Dúvida"), await f.Setor(i, "Financeiro"), await f.Setor(i, "Secretaria"), ads);
    }

    static object E(string destino, long? setorId = null, int? prazoHoras = null) => new { destino, setorId, prazoHoras };

    static object C(object[] condicoes, params object[] etapas) => new { condicoes, etapas };

    static object Se(string atributo, params object[] valores) => new { atributo, valores = valores.Select(v => v.ToString()).ToArray() };

    static async Task<long> Criar(HttpClient admin, object corpo)
    {
        var r = await admin.PostAsJsonAsync("/api/admin/fluxos", corpo);
        Assert.Equal(HttpStatusCode.Created, r.StatusCode);
        return (await r.Json()).GetProperty("id").GetInt64();
    }

    static Task<HttpResponseMessage> Salvar(HttpClient admin, long id, params object[] etapas) =>
        SalvarCaminhos(admin, id, C([], etapas));

    static Task<HttpResponseMessage> SalvarCaminhos(HttpClient admin, long id, params object[] caminhos) =>
        admin.PutAsJsonAsync($"/api/admin/fluxos/{id}/rascunho", new { caminhos });

    static async Task Recusa400(HttpResponseMessage r, string onde, string? mensagem = null)
    {
        Assert.True(r.StatusCode == HttpStatusCode.BadRequest, $"{onde}: {(int)r.StatusCode}");
        var json = await r.Json();
        Assert.True(json.GetProperty("errors").TryGetProperty("caminhos", out var erros), $"{onde}: sem errors.caminhos");
        if (mensagem is not null) Assert.Equal(mensagem, erros[0].GetString());
    }

    static async Task<JsonElement> Listado(HttpClient admin, long id)
    {
        var lista = await (await admin.GetAsync("/api/admin/fluxos")).Json();
        return lista.EnumerateArray().Single(x => x.GetProperty("id").GetInt64() == id);
    }

    static bool SemPadrao(Categoria c) => !c.Padrao;

    Task<int> FluxosDoMundo(Mundo m) => f.Db(m.I.Id, db => db.Fluxos.CountAsync(x => !db.Categorias.Any(c => c.Id == x.CategoriaId && c.Padrao)));

    [Fact]
    public async Task Cria_fluxo_com_rascunho_de_um_caminho_padrao_e_uma_etapa_de_setor()
    {
        var m = await Montar();

        var r = await m.Admin.PostAsJsonAsync("/api/admin/fluxos", new { categoriaId = m.Duvida.Id });

        Assert.Equal(HttpStatusCode.Created, r.StatusCode);
        var j = await r.Json();
        Assert.Equal(m.Duvida.Id, j.GetProperty("categoriaId").GetInt64());
        Assert.Equal(JsonValueKind.Null, j.GetProperty("vigente").ValueKind);
        var caminho = Assert.Single(j.GetProperty("rascunho").GetProperty("caminhos").EnumerateArray());
        Assert.True(caminho.GetProperty("padrao").GetBoolean());
        Assert.Equal(0, caminho.GetProperty("condicoes").GetArrayLength());
        var etapa = Assert.Single(caminho.GetProperty("etapas").EnumerateArray());
        Assert.Equal(("SETOR", JsonValueKind.Null), (etapa.GetProperty("destino").GetString(), etapa.GetProperty("setorId").ValueKind));
        Assert.False(j.TryGetProperty("cursoId", out _) || j.TryGetProperty("semestre", out _));
    }

    [Fact]
    public async Task Segundo_fluxo_na_mesma_categoria_409_e_categoria_invalida_400()
    {
        var m = await Montar();
        var padrao = await f.Db(m.I.Id, db => db.Categorias.SingleAsync(c => c.Padrao));
        var outra = await f.Instituicao();
        var categoriaAlheia = await f.Categoria(outra, "Alheia");
        await Criar(m.Admin, new { categoriaId = m.Duvida.Id });

        var repetido = await m.Admin.PostAsJsonAsync("/api/admin/fluxos", new { categoriaId = m.Duvida.Id });

        Assert.Equal(HttpStatusCode.Conflict, repetido.StatusCode);
        Assert.Equal("Esta categoria já tem um fluxo.", (await repetido.Json()).GetProperty("detail").GetString());
        Assert.Equal(HttpStatusCode.Conflict, (await m.Admin.PostAsJsonAsync("/api/admin/fluxos", new { categoriaId = padrao.Id })).StatusCode);
        foreach (var id in new long[] { 999999, categoriaAlheia.Id })
        {
            var r = await m.Admin.PostAsJsonAsync("/api/admin/fluxos", new { categoriaId = id });
            Assert.Equal(HttpStatusCode.BadRequest, r.StatusCode);
            Assert.True((await r.Json()).GetProperty("errors").TryGetProperty("categoriaId", out _));
        }
        Assert.Equal(1, await FluxosDoMundo(m));
    }

    [Fact]
    public async Task Criacao_simultanea_uma_so()
    {
        var m = await Montar();

        var respostas = await Task.WhenAll(Enumerable.Range(0, 2).Select(_ => m.Admin.PostAsJsonAsync("/api/admin/fluxos", new { categoriaId = m.Duvida.Id })));

        Assert.Equal([HttpStatusCode.Created, HttpStatusCode.Conflict], respostas.Select(r => r.StatusCode).Order());
        Assert.Equal(1, await FluxosDoMundo(m));
    }

    [Fact]
    public async Task Rascunho_e_substituido_inteiro()
    {
        var m = await Montar();
        var id = await Criar(m.Admin, new { categoriaId = m.Duvida.Id });

        var primeiro = await Salvar(m.Admin, id, E("SETOR", m.Financeiro.Id, 24), E("SETOR", m.Secretaria.Id, 48), E("COORDENACAO_CURSO"));
        var segundo = await Salvar(m.Admin, id, E("COORDENACAO_CURSO", prazoHoras: 12), E("SETOR", m.Financeiro.Id));

        Assert.Equal(HttpStatusCode.OK, primeiro.StatusCode);
        Assert.Equal(3, (await primeiro.Json()).GetProperty("caminhos")[0].GetProperty("etapas").GetArrayLength());
        Assert.Equal(HttpStatusCode.OK, segundo.StatusCode);
        var etapas = (await segundo.Json()).GetProperty("caminhos")[0].GetProperty("etapas").EnumerateArray().ToList();
        Assert.Equal(["COORDENACAO_CURSO", "SETOR"], etapas.Select(e => e.GetProperty("destino").GetString()));
        var gravadas = await f.Db(m.I.Id, db => db.EtapasFluxo.Where(e => db.VersoesFluxo.Any(v => v.Id == e.VersaoFluxoId && v.FluxoId == id)).OrderBy(e => e.Ordem).ToListAsync());
        Assert.Equal([(1, "COORDENACAO_CURSO", (int?)12), (2, "SETOR", null)], gravadas.Select(e => (e.Ordem, e.Destino, e.PrazoHoras)));
        Assert.Equal(1, await f.Db(m.I.Id, db => db.VersoesFluxo.CountAsync(v => v.FluxoId == id)));
        Assert.Equal(1, await f.Db(m.I.Id, db => db.CaminhosFluxo.CountAsync(c => db.VersoesFluxo.Any(v => v.Id == c.VersaoFluxoId && v.FluxoId == id))));
    }

    [Fact]
    public async Task Grava_e_devolve_caminhos_com_condicoes_sem_as_chaves_antigas()
    {
        var m = await Montar();
        var id = await Criar(m.Admin, new { categoriaId = m.Duvida.Id });
        var noturno = C([Se("CURSO", m.Ads.Id), Se("TURNO", "NOTURNO", "VESPERTINO"), Se("SEMESTRE", 3)], E("SETOR", m.Financeiro.Id, 48), E("COORDENACAO_CURSO"));
        var padrao = C([], E("SETOR", m.Secretaria.Id));

        var r = await SalvarCaminhos(m.Admin, id, noturno, padrao);

        Assert.Equal(HttpStatusCode.OK, r.StatusCode);
        using var doc = JsonDocument.Parse(await r.Content.ReadAsStringAsync());
        var caminhos = doc.RootElement.GetProperty("caminhos").EnumerateArray().ToList();
        Assert.Equal([false, true], caminhos.Select(c => c.GetProperty("padrao").GetBoolean()));
        var condicoes = caminhos[0].GetProperty("condicoes").EnumerateArray().Select(c => (c.GetProperty("atributo").GetString(), string.Join("|", c.GetProperty("valores").EnumerateArray().Select(v => v.GetString())))).ToList();
        Assert.Equal([("CURSO", m.Ads.Id.ToString()), ("SEMESTRE", "3"), ("TURNO", "NOTURNO|VESPERTINO")], condicoes);
        Assert.Equal(2, caminhos[0].GetProperty("etapas").GetArrayLength());
        var etapa = caminhos[0].GetProperty("etapas")[0];
        Assert.Equal(["destino", "prazoHoras", "setorId"], etapa.EnumerateObject().Select(p => p.Name).Order());
        Assert.False(caminhos[0].TryGetProperty("cursoId", out _) || doc.RootElement.TryGetProperty("cursoId", out _) || doc.RootElement.TryGetProperty("semestre", out _));
    }

    [Fact]
    public async Task Caminhos_de_1_a_10_com_o_ultimo_sem_condicao()
    {
        var m = await Montar();
        var id = await Criar(m.Admin, new { categoriaId = m.Duvida.Id });
        var fim = E("COORDENACAO_CURSO");
        object Condicional(int semestre) => C([Se("SEMESTRE", semestre)], fim);

        await Recusa400(await m.Admin.PutAsJsonAsync($"/api/admin/fluxos/{id}/rascunho", new { caminhos = Array.Empty<object>() }), "0 caminhos");
        await Recusa400(await SalvarCaminhos(m.Admin, id, [.. Enumerable.Range(1, 10).Select(Condicional), C([], fim)]), "11 caminhos", "Um fluxo tem até 10 caminhos.");
        Assert.Equal(HttpStatusCode.OK, (await SalvarCaminhos(m.Admin, id, [.. Enumerable.Range(1, 9).Select(Condicional), C([], fim)])).StatusCode);
        await Recusa400(await SalvarCaminhos(m.Admin, id, Condicional(1), Condicional(2)), "último com condição", "O último caminho é para os demais alunos e não tem condição.");
        await Recusa400(await SalvarCaminhos(m.Admin, id, C([], fim), C([], fim)), "meio sem condição", "Só o último caminho fica sem condição.");
    }

    [Fact]
    public async Task Condicoes_validas_por_atributo()
    {
        var m = await Montar();
        var id = await Criar(m.Admin, new { categoriaId = m.Duvida.Id });
        var outra = await f.Instituicao();
        var cursoAlheio = await f.Db(outra.Id, async db => { var c = Curso.Criar("Medicina"); db.Cursos.Add(c); await db.SaveChangesAsync(); return c; });
        var fim = E("COORDENACAO_CURSO");
        Task<HttpResponseMessage> Com(params object[] condicoes) => SalvarCaminhos(m.Admin, id, C(condicoes, fim), C([], fim));

        await Recusa400(await Com(Se("TURNO", "NOTURNO"), Se("TURNO", "INTEGRAL")), "atributo repetido", "Cada atributo aparece uma vez por caminho.");
        await Recusa400(await Com(Se("CURSO")), "sem valor", "Marque ao menos um valor em cada condição.");
        foreach (var semestre in new[] { 0, 13 }) await Recusa400(await Com(Se("SEMESTRE", semestre)), $"semestre {semestre}");
        await Recusa400(await Com(Se("TURNO", "MADRUGADA")), "turno inválido");
        await Recusa400(await Com(Se("MODALIDADE", "HIBRIDA")), "modalidade inválida");
        await Recusa400(await Com(Se("COR", "AZUL")), "atributo desconhecido");
        await Recusa400(await Com(Se("CURSO", cursoAlheio.Id)), "curso de outra instituição");
        await Recusa400(await Com(Se("CURSO", 999999)), "curso inexistente");
        foreach (var semestre in new[] { 1, 12 }) Assert.Equal(HttpStatusCode.OK, (await Com(Se("SEMESTRE", semestre))).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await Com(Se("CURSO", m.Ads.Id), Se("MODALIDADE", "EAD", "SEMIPRESENCIAL", "PRESENCIAL"), Se("TURNO", "MATUTINO", "VESPERTINO", "NOTURNO", "INTEGRAL"))).StatusCode);
    }

    [Fact]
    public async Task Etapas_de_1_a_5_em_cada_caminho()
    {
        var m = await Montar();
        var id = await Criar(m.Admin, new { categoriaId = m.Duvida.Id });
        var coordenacao = E("COORDENACAO_CURSO");

        await Recusa400(await Salvar(m.Admin, id), "0 etapas");
        await Recusa400(await Salvar(m.Admin, id, [.. Enumerable.Repeat(coordenacao, 6)]), "6 etapas");
        await Recusa400(await SalvarCaminhos(m.Admin, id, C([Se("SEMESTRE", 1)], [.. Enumerable.Repeat(coordenacao, 6)]), C([], coordenacao)), "6 etapas no caminho condicional");
        Assert.Equal(HttpStatusCode.OK, (await Salvar(m.Admin, id, coordenacao)).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await Salvar(m.Admin, id, [.. Enumerable.Repeat(coordenacao, 5)])).StatusCode);
        Assert.Equal(5, await f.Db(m.I.Id, db => db.EtapasFluxo.CountAsync(e => db.VersoesFluxo.Any(v => v.Id == e.VersaoFluxoId && v.FluxoId == id))));
    }

    [Fact]
    public async Task Destino_desconhecido_400()
    {
        var m = await Montar();
        var id = await Criar(m.Admin, new { categoriaId = m.Duvida.Id });

        await Recusa400(await Salvar(m.Admin, id, E("COORDENACAO")), "destino desconhecido");
        await Recusa400(await Salvar(m.Admin, id, E("setor", m.Financeiro.Id)), "destino em minúsculas");
        await Recusa400(await Salvar(m.Admin, id, new { setorId = m.Financeiro.Id }), "destino ausente");
    }

    [Fact]
    public async Task Setor_da_etapa_invalido_400()
    {
        var m = await Montar();
        var id = await Criar(m.Admin, new { categoriaId = m.Duvida.Id });
        var alheio = await f.Setor(await f.Instituicao(), "Alheio");
        var inativo = await f.Setor(m.I, "Antigo");
        await f.Db(m.I.Id, db => db.Setores.Where(s => s.Id == inativo.Id).ExecuteUpdateAsync(s => s.SetProperty(x => x.Ativo, false)));
        var coordenacao = E("COORDENACAO_CURSO");

        await Recusa400(await Salvar(m.Admin, id, E("SETOR"), coordenacao), "sem setor");
        await Recusa400(await Salvar(m.Admin, id, E("SETOR", 999999), coordenacao), "setor inexistente");
        await Recusa400(await Salvar(m.Admin, id, E("SETOR", alheio.Id), coordenacao), "setor de outra instituição");
        await Recusa400(await Salvar(m.Admin, id, E("SETOR", inativo.Id), coordenacao), "setor inativo");
        await Recusa400(await SalvarCaminhos(m.Admin, id, C([Se("SEMESTRE", 2)], E("SETOR", inativo.Id), coordenacao), C([], coordenacao)), "setor inativo em caminho condicional");
        Assert.Equal(HttpStatusCode.OK, (await Salvar(m.Admin, id, E("SETOR", m.Financeiro.Id), coordenacao)).StatusCode);
    }

    [Fact]
    public async Task Setor_so_na_etapa_de_setor()
    {
        var m = await Montar();
        var id = await Criar(m.Admin, new { categoriaId = m.Duvida.Id });

        await Recusa400(await Salvar(m.Admin, id, E("COORDENACAO_CURSO", m.Financeiro.Id)), "coordenação com setor");
        await Recusa400(await Salvar(m.Admin, id, E("LIDERANCA_SEMESTRE", m.Financeiro.Id), E("COORDENACAO_CURSO")), "liderança com setor");
    }

    [Fact]
    public async Task Prazo_de_1_a_720_e_nunca_na_ultima()
    {
        var m = await Montar();
        var id = await Criar(m.Admin, new { categoriaId = m.Duvida.Id });
        var fim = E("COORDENACAO_CURSO");

        foreach (var horas in new[] { 0, 721 })
            await Recusa400(await Salvar(m.Admin, id, E("SETOR", m.Financeiro.Id, horas), fim), $"prazo {horas}");
        foreach (var horas in new[] { 1, 720 })
            Assert.Equal(HttpStatusCode.OK, (await Salvar(m.Admin, id, E("SETOR", m.Financeiro.Id, horas), fim)).StatusCode);
        await Recusa400(await Salvar(m.Admin, id, E("SETOR", m.Financeiro.Id, 24)), "prazo na única etapa");
        await Recusa400(await Salvar(m.Admin, id, E("SETOR", m.Financeiro.Id), E("COORDENACAO_CURSO", prazoHoras: 24)), "prazo na última etapa");
    }

    [Fact]
    public async Task Lideranca_so_na_primeira_e_nunca_a_ultima()
    {
        var m = await Montar();
        var id = await Criar(m.Admin, new { categoriaId = m.Duvida.Id });
        var lideranca = E("LIDERANCA_SEMESTRE");

        await Recusa400(await Salvar(m.Admin, id, E("SETOR", m.Financeiro.Id), lideranca), "liderança em segundo");
        await Recusa400(await Salvar(m.Admin, id, lideranca), "liderança única");
        await Recusa400(await Salvar(m.Admin, id, E("SETOR", m.Financeiro.Id), lideranca, E("COORDENACAO_CURSO")), "liderança no meio");
        Assert.Equal(HttpStatusCode.OK, (await Salvar(m.Admin, id, lideranca, E("COORDENACAO_CURSO"))).StatusCode);
    }

    [Fact]
    public async Task Fluxo_de_nao_classificado_termina_em_setor_no_caminho_padrao()
    {
        var m = await Montar();
        var geral = await f.Db(m.I.Id, db => db.Fluxos.SingleAsync(x => db.Categorias.Any(c => c.Id == x.CategoriaId && c.Padrao)));
        var comCoordenacao = E("COORDENACAO_CURSO");

        var recusado = await Salvar(m.Admin, geral.Id, E("SETOR", m.Financeiro.Id), comCoordenacao);
        var condicionalTerminaEmCoordenacao = await SalvarCaminhos(m.Admin, geral.Id, C([Se("SEMESTRE", 1)], comCoordenacao), C([], E("SETOR", m.Financeiro.Id)));

        await Recusa400(recusado, "padrão terminando em coordenação", "O fluxo geral de \"Não classificado\" precisa terminar num setor.");
        Assert.Equal(HttpStatusCode.OK, condicionalTerminaEmCoordenacao.StatusCode);
    }

    [Fact]
    public async Task Publicar_numera_e_remove_o_rascunho()
    {
        var m = await Montar();
        var id = await Criar(m.Admin, new { categoriaId = m.Duvida.Id });
        await Salvar(m.Admin, id, E("SETOR", m.Financeiro.Id));

        var v1 = await m.Admin.PostAsync($"/api/admin/fluxos/{id}/publicar", null);
        var depoisDeV1 = await Listado(m.Admin, id);
        await Salvar(m.Admin, id, E("SETOR", m.Secretaria.Id));
        var v2 = await m.Admin.PostAsync($"/api/admin/fluxos/{id}/publicar", null);

        Assert.Equal(HttpStatusCode.Created, v1.StatusCode);
        Assert.Equal(1, (await v1.Json()).GetProperty("numero").GetInt32());
        Assert.Equal(JsonValueKind.Null, depoisDeV1.GetProperty("rascunho").ValueKind);
        Assert.Equal(1, depoisDeV1.GetProperty("vigente").GetProperty("numero").GetInt32());
        Assert.Equal(HttpStatusCode.Created, v2.StatusCode);
        Assert.Equal(2, (await v2.Json()).GetProperty("numero").GetInt32());
        var depoisDeV2 = await Listado(m.Admin, id);
        Assert.Equal(JsonValueKind.Null, depoisDeV2.GetProperty("rascunho").ValueKind);
        Assert.Equal(2, depoisDeV2.GetProperty("vigente").GetProperty("numero").GetInt32());
    }

    [Fact]
    public async Task Publicar_o_rascunho_recem_criado_sem_setor_409_e_nao_publica()
    {
        var m = await Montar();
        var id = await Criar(m.Admin, new { categoriaId = m.Duvida.Id });

        var r = await m.Admin.PostAsync($"/api/admin/fluxos/{id}/publicar", null);

        Assert.Equal(HttpStatusCode.Conflict, r.StatusCode);
        Assert.Equal("Escolha o setor de todas as etapas de setor antes de publicar.", (await r.Json()).GetProperty("detail").GetString());
        var fluxo = await Listado(m.Admin, id);
        Assert.Equal(JsonValueKind.Null, fluxo.GetProperty("vigente").ValueKind);
        Assert.NotEqual(JsonValueKind.Null, fluxo.GetProperty("rascunho").ValueKind);
    }

    [Fact]
    public async Task Lista_traz_publicadaEm_na_vigente_e_null_no_rascunho()
    {
        var m = await Montar();
        var id = await Criar(m.Admin, new { categoriaId = m.Duvida.Id });
        await Salvar(m.Admin, id, E("SETOR", m.Financeiro.Id));
        await m.Admin.PostAsync($"/api/admin/fluxos/{id}/publicar", null);
        var publicadoEm = f.Relogio.GetUtcNow().UtcDateTime;
        await Salvar(m.Admin, id, E("SETOR", m.Secretaria.Id));

        var fluxo = await Listado(m.Admin, id);

        Assert.Equal(publicadoEm, fluxo.GetProperty("vigente").GetProperty("publicadaEm").GetDateTime().ToUniversalTime());
        Assert.Equal(JsonValueKind.Null, fluxo.GetProperty("rascunho").GetProperty("publicadaEm").ValueKind);
    }

    [Fact]
    public async Task Publicar_sem_rascunho_409()
    {
        var m = await Montar();
        var id = await Criar(m.Admin, new { categoriaId = m.Duvida.Id });
        await Salvar(m.Admin, id, E("SETOR", m.Financeiro.Id));

        Assert.Equal(HttpStatusCode.Created, (await m.Admin.PostAsync($"/api/admin/fluxos/{id}/publicar", null)).StatusCode);
        Assert.Equal(HttpStatusCode.Conflict, (await m.Admin.PostAsync($"/api/admin/fluxos/{id}/publicar", null)).StatusCode);
    }

    [Fact]
    public async Task Publicacao_simultanea_uma_so()
    {
        var m = await Montar();
        var id = await Criar(m.Admin, new { categoriaId = m.Duvida.Id });
        await Salvar(m.Admin, id, E("SETOR", m.Financeiro.Id));

        var respostas = await Task.WhenAll(Enumerable.Range(0, 2).Select(_ => m.Admin.PostAsync($"/api/admin/fluxos/{id}/publicar", null)));

        Assert.Equal([HttpStatusCode.Created, HttpStatusCode.Conflict], respostas.Select(r => r.StatusCode).Order());
        Assert.Equal(1, await f.Db(m.I.Id, db => db.VersoesFluxo.CountAsync(v => v.FluxoId == id && v.PublicadaEm != null)));
    }

    [Fact]
    public async Task Versao_antiga_e_chamado_nao_mudam()
    {
        var m = await Montar();
        var id = await Criar(m.Admin, new { categoriaId = m.Duvida.Id });
        await Salvar(m.Admin, id, E("SETOR", m.Financeiro.Id));
        await m.Admin.PostAsync($"/api/admin/fluxos/{id}/publicar", null);
        var aluno = await f.AlunoLogado(m.I);
        f.Llm.Devolver(new { tipo = "pergunta", texto = "Pode detalhar?", categoriaId = m.Duvida.Id });
        var conversa = (await (await aluno.Cliente.PostAsJsonAsync("/api/conversas", new { mensagem = "ajuda" })).Json()).GetProperty("conversaId").GetInt64();
        var numero = (await (await aluno.Cliente.PostAsJsonAsync($"/api/conversas/{conversa}/transferir", new { })).Json()).GetProperty("numero").GetString();
        var antes = await f.Db(m.I.Id, db => db.Chamados.SingleAsync(c => c.Numero == numero));

        await Salvar(m.Admin, id, E("SETOR", m.Secretaria.Id), E("COORDENACAO_CURSO"));
        Assert.Equal(HttpStatusCode.Created, (await m.Admin.PostAsync($"/api/admin/fluxos/{id}/publicar", null)).StatusCode);

        var v1 = await f.Db(m.I.Id, db => db.VersoesFluxo.Include(v => v.Caminhos).ThenInclude(c => c.Etapas).SingleAsync(v => v.Numero == 1 && v.FluxoId == id));
        Assert.Equal([(1, m.Financeiro.Id)], v1.Caminhos.Single().Etapas.Select(e => (e.Ordem, e.SetorId!.Value)));
        var depois = await f.Db(m.I.Id, db => db.Chamados.SingleAsync(c => c.Numero == numero));
        Assert.Equal((v1.Id, v1.Caminhos.Single().Id, 1), (depois.VersaoFluxoId, depois.CaminhoFluxoId, depois.EtapaOrdem));
        Assert.Equal((antes.SetorId, antes.EtapaDesde), (depois.SetorId, depois.EtapaDesde));
    }

    [Fact]
    public async Task Descartar_rascunho()
    {
        var m = await Montar();
        var id = await Criar(m.Admin, new { categoriaId = m.Duvida.Id });
        await Salvar(m.Admin, id, E("SETOR", m.Financeiro.Id));
        await m.Admin.PostAsync($"/api/admin/fluxos/{id}/publicar", null);
        Assert.Equal(HttpStatusCode.NotFound, (await m.Admin.DeleteAsync($"/api/admin/fluxos/{id}/rascunho")).StatusCode);
        await Salvar(m.Admin, id, E("SETOR", m.Secretaria.Id));

        var descartado = await m.Admin.DeleteAsync($"/api/admin/fluxos/{id}/rascunho");

        Assert.Equal(HttpStatusCode.NoContent, descartado.StatusCode);
        var fluxo = await Listado(m.Admin, id);
        Assert.Equal(JsonValueKind.Null, fluxo.GetProperty("rascunho").ValueKind);
        Assert.Equal(1, fluxo.GetProperty("vigente").GetProperty("numero").GetInt32());
        Assert.Equal(1, await f.Db(m.I.Id, db => db.VersoesFluxo.CountAsync(v => v.FluxoId == id)));
        Assert.Equal(1, await f.Db(m.I.Id, db => db.EtapasFluxo.CountAsync(e => db.VersoesFluxo.Any(v => v.Id == e.VersaoFluxoId && v.FluxoId == id))));
        Assert.Equal(1, await f.Db(m.I.Id, db => db.CaminhosFluxo.CountAsync(c => db.VersoesFluxo.Any(v => v.Id == c.VersaoFluxoId && v.FluxoId == id))));
        Assert.Equal(HttpStatusCode.NotFound, (await m.Admin.DeleteAsync($"/api/admin/fluxos/{id}/rascunho")).StatusCode);
    }

    [Fact]
    public async Task Simular_400_e_id_desconhecido_404()
    {
        var m = await Montar();
        var id = await Criar(m.Admin, new { categoriaId = m.Duvida.Id });
        await Salvar(m.Admin, id, E("SETOR", m.Financeiro.Id));
        await m.Admin.PostAsync($"/api/admin/fluxos/{id}/publicar", null);
        var simular = $"/api/admin/fluxos/{id}/simular";

        async Task Recusa(object corpo, string campo)
        {
            var r = await m.Admin.PostAsJsonAsync(simular, corpo);
            Assert.Equal(HttpStatusCode.BadRequest, r.StatusCode);
            Assert.True((await r.Json()).GetProperty("errors").TryGetProperty(campo, out _), campo);
        }

        await Recusa(new { versao = "VIGENTE", cursoId = m.Ads.Id, semestre = 0 }, "semestre");
        await Recusa(new { versao = "VIGENTE", cursoId = m.Ads.Id, semestre = 13 }, "semestre");
        await Recusa(new { versao = "VIGENTE", cursoId = 999999, semestre = 3 }, "cursoId");
        await Recusa(new { versao = "VIGENTE", cursoId = m.Ads.Id, semestre = 3, turno = "MADRUGADA" }, "turno");
        await Recusa(new { versao = "VIGENTE", cursoId = m.Ads.Id, semestre = 3, modalidade = "HIBRIDA" }, "modalidade");
        Assert.Equal(HttpStatusCode.OK, (await m.Admin.PostAsJsonAsync(simular, new { versao = "VIGENTE", cursoId = m.Ads.Id, semestre = 12 })).StatusCode);

        var outra = await f.Instituicao();
        var alheio = await f.Fluxo(outra, await f.Categoria(outra, "Alheia"), null, null, SementeAtendimento.Etapa(DestinosEtapa.CoordenacaoCurso));
        foreach (var desconhecido in new long[] { 999999, alheio.Id })
        {
            var rota = $"/api/admin/fluxos/{desconhecido}";
            Assert.Equal(HttpStatusCode.NotFound, (await Salvar(m.Admin, desconhecido, E("COORDENACAO_CURSO"))).StatusCode);
            Assert.Equal(HttpStatusCode.NotFound, (await m.Admin.DeleteAsync($"{rota}/rascunho")).StatusCode);
            Assert.Equal(HttpStatusCode.NotFound, (await m.Admin.PostAsync($"{rota}/publicar", null)).StatusCode);
            Assert.Equal(HttpStatusCode.NotFound, (await m.Admin.PostAsJsonAsync($"{rota}/simular", new { versao = "VIGENTE", cursoId = m.Ads.Id, semestre = 3 })).StatusCode);
        }
    }

    [Fact]
    public async Task Lista_uma_linha_por_categoria_so_da_instituicao()
    {
        var m = await Montar();
        var id = await Criar(m.Admin, new { categoriaId = m.Duvida.Id });
        await SalvarCaminhos(m.Admin, id, C([Se("CURSO", m.Ads.Id), Se("TURNO", "NOTURNO")], E("SETOR", m.Financeiro.Id, 24), E("COORDENACAO_CURSO")), C([], E("COORDENACAO_CURSO")));
        await m.Admin.PostAsync($"/api/admin/fluxos/{id}/publicar", null);
        await Salvar(m.Admin, id, E("COORDENACAO_CURSO"));
        var outra = await f.Instituicao();
        await f.Fluxo(outra, await f.Categoria(outra, "Alheia"), null, null, SementeAtendimento.Etapa(DestinosEtapa.CoordenacaoCurso));

        var r = await m.Admin.GetAsync("/api/admin/fluxos");

        Assert.Equal(HttpStatusCode.OK, r.StatusCode);
        var lista = await r.Json();
        Assert.Equal(2, lista.GetArrayLength());
        var fluxo = Assert.Single(lista.EnumerateArray(), x => x.GetProperty("id").GetInt64() == id);
        Assert.Equal((id, m.Duvida.Id), (fluxo.GetProperty("id").GetInt64(), fluxo.GetProperty("categoriaId").GetInt64()));
        Assert.False(fluxo.TryGetProperty("cursoId", out _) || fluxo.TryGetProperty("semestre", out _));
        var vigente = fluxo.GetProperty("vigente");
        Assert.Equal(1, vigente.GetProperty("numero").GetInt32());
        var caminhos = vigente.GetProperty("caminhos");
        Assert.Equal(2, caminhos.GetArrayLength());
        Assert.Equal(["CURSO", "TURNO"], caminhos[0].GetProperty("condicoes").EnumerateArray().Select(c => c.GetProperty("atributo").GetString()));
        var primeira = caminhos[0].GetProperty("etapas")[0];
        Assert.Equal(("SETOR", m.Financeiro.Id, 24), (primeira.GetProperty("destino").GetString(), primeira.GetProperty("setorId").GetInt64(), primeira.GetProperty("prazoHoras").GetInt32()));
        Assert.False(primeira.TryGetProperty("x", out _) || primeira.TryGetProperty("y", out _));
        Assert.Equal(2, caminhos[0].GetProperty("etapas").GetArrayLength());
        var rascunho = fluxo.GetProperty("rascunho");
        Assert.Equal(2, rascunho.GetProperty("numero").GetInt32());
        Assert.Equal(1, rascunho.GetProperty("caminhos").GetArrayLength());
    }
}
