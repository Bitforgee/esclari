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
