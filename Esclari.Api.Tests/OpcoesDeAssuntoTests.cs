using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Esclari.Api.Dados;
using Esclari.Api.Tests.Infra;
using static Esclari.Api.Tests.Infra.SementeAtendimento;

namespace Esclari.Api.Tests;

public class OpcoesDeAssuntoTests(EsclariFactory f) : IClassFixture<EsclariFactory>
{
    const string Recusa = "Escolha o assunto do seu pedido.";

    record Mundo(Turma T, Categoria Trancamento, Categoria Outra, long Padrao);

    async Task<Mundo> Montar()
    {
        var t = await Turma.Criar(f);
        var trancamento = await f.Categoria(t.I, "Trancamento");
        var outra = await f.Categoria(t.I, "Outra");
        var padrao = await f.Db(t.I.Id, db => db.Categorias.Where(x => x.Padrao).Select(x => x.Id).SingleAsync());
        return new Mundo(t, trancamento, outra, padrao);
    }

    static (long Id, string Nome, bool Padrao)[] Opcoes(JsonElement j) =>
        [.. j.GetProperty("opcoes").EnumerateArray().Select(o => (o.GetProperty("id").GetInt64(), o.GetProperty("nome").GetString()!, o.GetProperty("padrao").GetBoolean()))];

    Task<long> EmDuvida(Mundo m, params long[] alternativas) => m.T.Conversa(categoria: m.Trancamento, alternativas: alternativas);

    [Fact]
    public async Task IA_em_duvida_traz_a_sugerida_as_alternativas_e_nao_classificado()
    {
        var m = await Montar();
        var conversa = await EmDuvida(m, m.T.Duvida.Id);

        var j = await m.T.Destino(conversa);

        Assert.Equal([(m.Trancamento.Id, "Trancamento", false), (m.T.Duvida.Id, "Dúvida", false), (m.Padrao, "Não classificado", true)], Opcoes(j));
    }

    [Fact]
    public async Task IA_sem_duvida_nao_traz_opcoes()
    {
        var m = await Montar();

        Assert.Empty(Opcoes(await m.T.Destino(await EmDuvida(m))));
    }

    [Fact]
    public async Task Alternativa_desativada_some_das_opcoes_e_sem_alternativa_nao_ha_opcoes()
    {
        var m = await Montar();
        var conversa = await EmDuvida(m, m.T.Duvida.Id, m.Outra.Id);
        Assert.Equal(4, Opcoes(await m.T.Destino(conversa)).Length);

        await f.Db(m.T.I.Id, db => db.Database.ExecuteSqlAsync($"UPDATE categoria SET ativa = false WHERE id = {m.Outra.Id}"));
        Assert.Equal([m.Trancamento.Id, m.T.Duvida.Id, m.Padrao], Opcoes(await m.T.Destino(conversa)).Select(o => o.Id));

        await f.Db(m.T.I.Id, db => db.Database.ExecuteSqlAsync($"UPDATE categoria SET ativa = false WHERE id = {m.T.Duvida.Id}"));
        Assert.Empty(Opcoes(await m.T.Destino(conversa)));
    }

    [Fact]
    public async Task Escolha_muda_o_destino()
    {
        var m = await Montar();
        var conversa = await EmDuvida(m, m.T.Duvida.Id);

        Assert.False((await m.T.Destino(conversa)).GetProperty("lideranca").GetBoolean());
        Assert.False((await m.T.Destino(conversa, categoriaId: m.Trancamento.Id)).GetProperty("lideranca").GetBoolean());
        Assert.True((await m.T.Destino(conversa, categoriaId: m.T.Duvida.Id)).GetProperty("lideranca").GetBoolean());
        Assert.False((await m.T.Destino(conversa, categoriaId: m.Padrao)).GetProperty("lideranca").GetBoolean());
    }

    [Fact]
    public async Task Categoria_fora_das_opcoes_da_400_no_destino()
    {
        var m = await Montar();
        var comOpcoes = await EmDuvida(m, m.T.Duvida.Id);
        var semOpcoes = await EmDuvida(m);

        foreach (var (conversa, id) in new[] { (comOpcoes, m.Outra.Id), (comOpcoes, 999999), (semOpcoes, m.Trancamento.Id) })
        {
            var r = await m.T.ClienteAluno.GetAsync($"/api/conversas/{conversa}/destino?categoriaId={id}");

            Assert.Equal(HttpStatusCode.BadRequest, r.StatusCode);
            Assert.Equal(Recusa, (await r.Json()).GetProperty("errors").GetProperty("categoriaId")[0].GetString());
        }
    }

    [Fact]
    public async Task Sugestao_mais_recente_inativa_usa_as_alternativas_da_mensagem_anterior()
    {
        var m = await Montar();
        var conversa = await EmDuvida(m, m.T.Duvida.Id);
        f.Llm.Devolver(new { tipo = "pergunta", texto = "E agora?", categoriaId = m.Outra.Id, alternativas = new[] { m.T.Duvida.Id, m.Trancamento.Id } });
        Assert.Equal(HttpStatusCode.OK, (await m.T.ClienteAluno.PostAsJsonAsync($"/api/conversas/{conversa}/mensagens", new { mensagem = "mais detalhes" })).StatusCode);
        Assert.Equal([m.Outra.Id, m.T.Duvida.Id, m.Trancamento.Id, m.Padrao], Opcoes(await m.T.Destino(conversa)).Select(o => o.Id));

        await f.Db(m.T.I.Id, db => db.Database.ExecuteSqlAsync($"UPDATE categoria SET ativa = false WHERE id = {m.Outra.Id}"));

        Assert.Equal([m.Trancamento.Id, m.T.Duvida.Id, m.Padrao], Opcoes(await m.T.Destino(conversa)).Select(o => o.Id));
    }
}
