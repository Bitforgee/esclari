using System.Net;
using System.Net.Http.Json;
using Microsoft.EntityFrameworkCore;
using Esclari.Api.Dados;
using Esclari.Api.Tests.Infra;

namespace Esclari.Api.Tests;

public class AlternativasDaIaTests(EsclariFactory f) : IClassFixture<EsclariFactory>
{
    record Mundo(Cenario C, Categoria Trancamento, Categoria Financeiro, Categoria Matricula, Categoria Antiga, long Padrao);

    async Task<Mundo> Montar()
    {
        var c = await Cenario.Criar(f);
        var padrao = await f.Db(c.Instituicao.Id, db => db.Categorias.Where(x => x.Padrao).Select(x => x.Id).SingleAsync());
        return new Mundo(c, await f.Categoria(c.Instituicao, "Trancamento"), await f.Categoria(c.Instituicao, "Financeiro"),
            await f.Categoria(c.Instituicao, "Matrícula"), await f.Categoria(c.Instituicao, "Antiga", ativa: false), padrao);
    }

    Task<List<long>?> UltimasAlternativas(Mundo m) =>
        f.Db(m.C.Instituicao.Id, async db => (await db.MensagensConversa.Where(x => x.Autor == "ASSISTENTE").OrderBy(x => x.Id).LastAsync()).CategoriasAlternativas);

    [Fact]
    public async Task Guarda_so_as_alternativas_validas_na_ordem_e_sem_repetir()
    {
        var m = await Montar();
        f.Llm.Devolver(new { tipo = "pergunta", texto = "Pode detalhar?", categoriaId = m.Trancamento.Id, alternativas = new[] { m.Trancamento.Id, 999999, m.Financeiro.Id, m.Financeiro.Id, m.Padrao, m.Antiga.Id, m.Matricula.Id } });

        var (_, resposta) = await m.C.Primeira("quero ajuda");

        Assert.Equal("Pode detalhar?", resposta.GetProperty("texto").GetString());
        Assert.Equal([m.Financeiro.Id, m.Matricula.Id], await UltimasAlternativas(m));
    }

    [Fact]
    public async Task Guarda_no_maximo_duas_depois_de_filtrar()
    {
        var m = await Montar();
        var extra = await f.Categoria(m.C.Instituicao, "Estágio");
        f.Llm.Devolver(new { tipo = "pergunta", texto = "Pode detalhar?", categoriaId = m.Trancamento.Id, alternativas = new[] { m.Antiga.Id, m.Financeiro.Id, m.Matricula.Id, extra.Id } });

        await m.C.Primeira("quero ajuda");

        Assert.Equal([m.Financeiro.Id, m.Matricula.Id], await UltimasAlternativas(m));
    }

    [Theory]
    [InlineData("\"alternativas\":\"8\"")]
    [InlineData("\"alternativas\":{\"id\":8}")]
    [InlineData("\"alternativas\":[8,\"x\"]")]
    [InlineData("\"alternativas\":null")]
    [InlineData("\"semAlternativas\":true")]
    public async Task Valor_ausente_ou_fora_do_formato_nao_muda_a_resposta_e_nao_guarda_nada(string campo)
    {
        var m = await Montar();
        var corpo = $$"""{"tipo":"pergunta","texto":"Pode detalhar?","categoriaId":{{m.Trancamento.Id}},{{campo}},"resumo":"Dúvida."}""";
        f.Llm.Responder = _ => Task.FromResult(LlmFalso.Bruto(corpo));

        var (_, resposta) = await m.C.Primeira("quero ajuda");

        Assert.Equal(("pergunta", "Pode detalhar?"), (resposta.GetProperty("tipo").GetString(), resposta.GetProperty("texto").GetString()));
        Assert.True((await UltimasAlternativas(m)) is null or { Count: 0 });
    }

    [Theory]
    [InlineData("tipo_desconhecido")]
    [InlineData("http_500")]
    public async Task Provedor_rejeitado_nao_guarda_sugestao_nem_alternativas(string falha)
    {
        var t = await Turma.Criar(f);
        var trancamento = await f.Categoria(t.I, "Trancamento");
        f.Llm.Responder = _ => Task.FromResult(falha == "http_500"
            ? new HttpResponseMessage(HttpStatusCode.InternalServerError)
            : LlmFalso.Conteudo(new { tipo = "outro", texto = "x", categoriaId = trancamento.Id, alternativas = new[] { t.Duvida.Id } }));

        var r = await t.ClienteAluno.PostAsJsonAsync("/api/conversas", new { mensagem = "preciso de ajuda" });

        var corpo = await r.Json();
        Assert.Equal("sem_base", corpo.GetProperty("resposta").GetProperty("tipo").GetString());
        var conversa = corpo.GetProperty("conversaId").GetInt64();
        var gravada = await f.Db(t.I.Id, db => db.MensagensConversa.Where(x => x.ConversaId == conversa && x.Autor == "ASSISTENTE").SingleAsync());
        Assert.Null(gravada.CategoriaIdSugerida);
        Assert.Null(gravada.CategoriasAlternativas);
        Assert.Empty((await t.Destino(conversa)).GetProperty("opcoes").EnumerateArray());
    }

    [Fact]
    public async Task Sem_base_do_modelo_guarda_sugestao_e_alternativas()
    {
        var t = await Turma.Criar(f);
        var trancamento = await f.Categoria(t.I, "Trancamento");
        f.Llm.Devolver(new { tipo = "sem_base", texto = "", categoriaId = trancamento.Id, alternativas = new[] { t.Duvida.Id }, resumo = "Dúvida sem base." });

        var r = await t.ClienteAluno.PostAsJsonAsync("/api/conversas", new { mensagem = "preciso de ajuda" });

        var corpo = await r.Json();
        Assert.Equal("sem_base", corpo.GetProperty("resposta").GetProperty("tipo").GetString());
        var conversa = corpo.GetProperty("conversaId").GetInt64();
        var gravada = await f.Db(t.I.Id, db => db.MensagensConversa.Where(x => x.ConversaId == conversa && x.Autor == "ASSISTENTE").SingleAsync());
        Assert.Equal(trancamento.Id, gravada.CategoriaIdSugerida);
        Assert.Equal([t.Duvida.Id], gravada.CategoriasAlternativas);
        var opcoes = (await t.Destino(conversa)).GetProperty("opcoes").EnumerateArray().Select(o => o.GetProperty("id").GetInt64()).ToList();
        Assert.Equal(3, opcoes.Count);
        Assert.Equal([trancamento.Id, t.Duvida.Id], opcoes.Take(2));
    }

    [Theory]
    [InlineData("fonte_invalida", "sem_base")]
    [InlineData("fora_do_escopo", "fora_do_escopo")]
    public async Task Resposta_recusada_na_conferencia_guarda_sugestao_e_alternativas(string motivo, string tipoFinal)
    {
        var t = await Turma.Criar(f);
        var trancamento = await f.Categoria(t.I, "Trancamento");
        var comum = new { categoriaId = trancamento.Id, alternativas = new[] { t.Duvida.Id }, resumo = "Dúvida recusada." };
        f.Llm.Devolver(motivo == "fonte_invalida"
            ? new { tipo = "resposta", texto = "O boleto vence dia 10.", fonteIds = new long[] { 999999 }, comum.categoriaId, comum.alternativas, comum.resumo }
            : new { tipo = "fora_do_escopo", texto = "x", fonteIds = Array.Empty<long>(), comum.categoriaId, comum.alternativas, comum.resumo });

        var r = await t.ClienteAluno.PostAsJsonAsync("/api/conversas", new { mensagem = "preciso de ajuda" });

        var corpo = await r.Json();
        Assert.Equal(tipoFinal, corpo.GetProperty("resposta").GetProperty("tipo").GetString());
        var conversa = corpo.GetProperty("conversaId").GetInt64();
        var gravada = await f.Db(t.I.Id, db => db.MensagensConversa.Where(x => x.ConversaId == conversa && x.Autor == "ASSISTENTE").SingleAsync());
        Assert.Equal(trancamento.Id, gravada.CategoriaIdSugerida);
        Assert.Equal([t.Duvida.Id], gravada.CategoriasAlternativas);
        Assert.Equal(3, (await t.Destino(conversa)).GetProperty("opcoes").GetArrayLength());
    }

    [Fact]
    public async Task Log_da_chamada_conta_as_alternativas_guardadas()
    {
        var m = await Montar();
        f.Llm.Devolver(new { tipo = "pergunta", texto = "Pode detalhar?", categoriaId = m.Trancamento.Id, alternativas = new[] { m.Financeiro.Id, m.Matricula.Id } });

        await m.C.Primeira("quero ajuda");

        var log = Assert.Single(f.Logs.Entradas, l => l.Mensagem.StartsWith("Chamada ao provedor de IA") && Equals(l.Campos.GetValueOrDefault("InstituicaoId"), m.C.Instituicao.Id));
        Assert.Equal(2, log.Campos["Alternativas"]);
        Assert.Contains("alternativas=2", log.Mensagem);
    }
}
