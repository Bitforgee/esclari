using System.Net;
using System.Net.Http.Json;
using Microsoft.EntityFrameworkCore;
using Esclari.Api.Dados;
using Esclari.Api.Tests.Infra;

namespace Esclari.Api.Tests;

public class AssuntoConfirmadoTests(EsclariFactory f) : IClassFixture<EsclariFactory>
{
    const string Recusa = "Escolha o assunto do seu pedido.";

    record Mundo(Turma T, Categoria Trancamento, long Padrao);

    async Task<Mundo> Montar()
    {
        var t = await Turma.Criar(f);
        var trancamento = await f.Categoria(t.I, "Trancamento");
        return new Mundo(t, trancamento, await f.Db(t.I.Id, db => db.Categorias.Where(x => x.Padrao).Select(x => x.Id).SingleAsync()));
    }

    Task<long> EmDuvida(Mundo m, params long[] alternativas) => m.T.Conversa(categoria: m.Trancamento, alternativas: alternativas);

    Task<HttpResponseMessage> Transferir(Mundo m, long conversa, object corpo) => m.T.ClienteAluno.PostAsJsonAsync($"/api/conversas/{conversa}/transferir", corpo);

    async Task<(HttpResponseMessage, int)> TransferirContando(Mundo m, long conversa, object corpo)
    {
        var antes = await f.Db(m.T.I.Id, db => db.Chamados.CountAsync());
        var r = await Transferir(m, conversa, corpo);
        return (r, await f.Db(m.T.I.Id, db => db.Chamados.CountAsync()) - antes);
    }

    [Fact]
    public async Task Aluno_escolhe_uma_alternativa()
    {
        var m = await Montar();
        var conversa = await EmDuvida(m, m.T.Duvida.Id);

        var r = await Transferir(m, conversa, new { categoriaId = m.T.Duvida.Id });

        Assert.Equal(HttpStatusCode.Created, r.StatusCode);
        var chamado = await m.T.Ler((await r.Json()).GetProperty("numero").GetString()!);
        Assert.Equal((m.T.Duvida.Id, m.T.Duvida.Id, "ALUNO"), (chamado.CategoriaId, chamado.CategoriaOriginalId, chamado.OrigemCategoria));
        Assert.Equal(m.T.Lideranca!.Id, chamado.SetorId);
    }

    [Fact]
    public async Task Aluno_marca_a_sugestao_da_ia_e_a_origem_e_aluno()
    {
        var m = await Montar();
        var conversa = await EmDuvida(m, m.T.Duvida.Id);

        var r = await Transferir(m, conversa, new { categoriaId = m.Trancamento.Id });

        var chamado = await m.T.Ler((await r.Json()).GetProperty("numero").GetString()!);
        Assert.Equal((m.Trancamento.Id, "ALUNO"), (chamado.CategoriaId, chamado.OrigemCategoria));
    }

    [Fact]
    public async Task Outro_assunto_vai_para_nao_classificado()
    {
        var m = await Montar();
        var conversa = await EmDuvida(m, m.T.Duvida.Id);

        var r = await Transferir(m, conversa, new { categoriaId = m.Padrao });

        Assert.Equal(HttpStatusCode.Created, r.StatusCode);
        var chamado = await m.T.Ler((await r.Json()).GetProperty("numero").GetString()!);
        Assert.Equal((m.Padrao, "ALUNO"), (chamado.CategoriaId, chamado.OrigemCategoria));
    }

    [Fact]
    public async Task Sem_categoria_com_opcoes_recusa_e_nao_cria_chamado()
    {
        var m = await Montar();
        var conversa = await EmDuvida(m, m.T.Duvida.Id);

        var (r, criados) = await TransferirContando(m, conversa, new { });

        Assert.Equal(HttpStatusCode.BadRequest, r.StatusCode);
        Assert.Equal(Recusa, (await r.Json()).GetProperty("errors").GetProperty("categoriaId")[0].GetString());
        Assert.Equal(0, criados);
        Assert.Null(await f.Db(m.T.I.Id, db => db.Conversas.Where(c => c.Id == conversa).Select(c => c.Desfecho).SingleAsync()));
    }

    [Fact]
    public async Task Categoria_fora_das_opcoes_ou_sem_opcoes_recusa()
    {
        var m = await Montar();
        var outra = await f.Categoria(m.T.I, "Outra");
        var comOpcoes = await EmDuvida(m, m.T.Duvida.Id);
        var semOpcoes = await EmDuvida(m);

        foreach (var (conversa, id) in new[] { (comOpcoes, outra.Id), (semOpcoes, m.Trancamento.Id) })
        {
            var (r, criados) = await TransferirContando(m, conversa, new { categoriaId = id });

            Assert.Equal(HttpStatusCode.BadRequest, r.StatusCode);
            Assert.Equal(Recusa, (await r.Json()).GetProperty("errors").GetProperty("categoriaId")[0].GetString());
            Assert.Equal(0, criados);
        }
    }

    [Fact]
    public async Task Opcao_desativada_antes_da_confirmacao_recusa_e_a_tela_pode_buscar_de_novo()
    {
        var m = await Montar();
        var conversa = await EmDuvida(m, m.T.Duvida.Id);
        Assert.Equal(3, (await m.T.Destino(conversa)).GetProperty("opcoes").GetArrayLength());
        await f.Db(m.T.I.Id, db => db.Database.ExecuteSqlAsync($"UPDATE categoria SET ativa = false WHERE id = {m.T.Duvida.Id}"));

        var (r, criados) = await TransferirContando(m, conversa, new { categoriaId = m.T.Duvida.Id });

        Assert.Equal(HttpStatusCode.BadRequest, r.StatusCode);
        Assert.Equal(Recusa, (await r.Json()).GetProperty("errors").GetProperty("categoriaId")[0].GetString());
        Assert.Equal(0, criados);
        Assert.Equal(0, (await m.T.Destino(conversa)).GetProperty("opcoes").GetArrayLength());
    }

    [Fact]
    public async Task Sem_duvida_segue_a_ordem_de_hoje_com_origem_ia()
    {
        var m = await Montar();
        var conversa = await EmDuvida(m);

        var r = await Transferir(m, conversa, new { });

        Assert.Equal(HttpStatusCode.Created, r.StatusCode);
        var chamado = await m.T.Ler((await r.Json()).GetProperty("numero").GetString()!);
        Assert.Equal((m.Trancamento.Id, "IA"), (chamado.CategoriaId, chamado.OrigemCategoria));
    }

    [Fact]
    public async Task Segundo_post_sem_categoria_devolve_o_chamado_que_ja_existe()
    {
        var m = await Montar();
        var conversa = await EmDuvida(m, m.T.Duvida.Id);
        var primeiro = await Transferir(m, conversa, new { categoriaId = m.T.Duvida.Id });
        Assert.Equal(HttpStatusCode.Created, primeiro.StatusCode);

        var segundo = await Transferir(m, conversa, new { });

        Assert.Equal(HttpStatusCode.OK, segundo.StatusCode);
        Assert.Equal((await primeiro.Json()).GetProperty("numero").GetString(), (await segundo.Json()).GetProperty("numero").GetString());
    }

    [Fact]
    public async Task Segundo_post_com_outra_escolha_devolve_o_mesmo_chamado()
    {
        var m = await Montar();
        var conversa = await EmDuvida(m, m.T.Duvida.Id);
        var primeiro = await Transferir(m, conversa, new { categoriaId = m.T.Duvida.Id });
        Assert.Equal(HttpStatusCode.Created, primeiro.StatusCode);
        var numero = (await primeiro.Json()).GetProperty("numero").GetString()!;

        foreach (var corpo in new object[] { new { }, new { categoriaId = m.Padrao }, new { categoriaId = 999999 } })
        {
            var (r, criados) = await TransferirContando(m, conversa, corpo);

            Assert.Equal(HttpStatusCode.OK, r.StatusCode);
            Assert.Equal(numero, (await r.Json()).GetProperty("numero").GetString());
            Assert.Equal(0, criados);
        }
        var chamado = await m.T.Ler(numero);
        Assert.Equal((m.T.Duvida.Id, "ALUNO"), (chamado.CategoriaId, chamado.OrigemCategoria));
    }

    [Fact]
    public async Task Atendimento_direto_continua_padrao()
    {
        var m = await Montar();

        var r = await m.T.ClienteAluno.PostAsJsonAsync("/api/atendimento-direto", new { descricao = "Quero falar com alguém" });

        Assert.Equal(HttpStatusCode.Created, r.StatusCode);
        var chamado = await m.T.Ler((await r.Json()).GetProperty("numero").GetString()!);
        Assert.Equal((m.Padrao, "PADRAO"), (chamado.CategoriaId, chamado.OrigemCategoria));
    }
}
