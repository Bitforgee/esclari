using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Esclari.Api.Assistente.Busca;
using Esclari.Api.Dados;
using Esclari.Api.Dados.Ia;
using Esclari.Api.Tests.Infra;

namespace Esclari.Api.Tests;

public class MensagemSystemDoGoogleTests(EsclariFactory f) : IClassFixture<EsclariFactory>
{
    async Task AtivarGoogle(Instituicao i)
    {
        var provedor = f.Services.GetRequiredService<ProvedorDeIa>();
        await f.Db(i.Id, async db =>
        {
            var linha = new ConfiguracaoIa();
            linha.Ativar("google", provedor.Proteger("chave-da-univag"), new DateTime(2026, 11, 29, 12, 0, 0, DateTimeKind.Utc));
            db.ConfiguracoesIa.Add(linha);
            await db.SaveChangesAsync();
        });
    }

    [Fact]
    public async Task Pergunta_com_google_envia_uma_unica_mensagem_system()
    {
        var c = await Cenario.Criar(f);
        await AtivarGoogle(c.Instituicao);
        f.Llm.Devolver(c.RespostaBoletoValida());

        await c.Primeira("onde emito o boleto do semestre?");

        var mensagens = f.Llm.UltimoCorpo.GetProperty("messages").EnumerateArray().ToList();
        Assert.Equal(["system", "user"], mensagens.Select(m => m.GetProperty("role").GetString()));
        var sistema = mensagens[0].GetProperty("content").GetString()!;
        Assert.Contains("Fontes (JSON):", sistema);
        Assert.Contains("Categorias (JSON):", sistema);
    }

    [Fact]
    public async Task Pergunta_com_openai_envia_tres_mensagens_system()
    {
        var c = await Cenario.Criar(f);
        f.Llm.Devolver(c.RespostaBoletoValida());

        await c.Primeira("onde emito o boleto do semestre?");

        var papeis = f.Llm.UltimoCorpo.GetProperty("messages").EnumerateArray().Select(m => m.GetProperty("role").GetString());
        Assert.Equal(["system", "system", "system", "user"], papeis);
    }

    [Fact]
    public async Task Categorias_e_regra_7_chegam_ao_provedor_com_o_texto_exato()
    {
        var c = await Cenario.Criar(f);
        await AtivarGoogle(c.Instituicao);
        var trancamento = await f.Categoria(c.Instituicao, "Trancamento");
        var financeiro = await f.Categoria(c.Instituicao, "Financeiro");
        var padrao = await f.Db(c.Instituicao.Id, async db =>
        {
            var descrita = await db.Categorias.SingleAsync(x => x.Id == trancamento.Id);
            descrita.Descrever("Pedidos para trancar ou destrancar o curso", ["quero trancar o curso"]);
            await db.SaveChangesAsync();
            return await db.Categorias.Where(x => x.Padrao).Select(x => x.Id).SingleAsync();
        });
        f.Llm.Devolver(c.RespostaBoletoValida());

        await c.Primeira("onde emito o boleto do semestre?");

        var sistema = f.Llm.UltimoCorpo.GetProperty("messages")[0].GetProperty("content").GetString()!.ReplaceLineEndings("\n");
        Assert.Contains(
            """
            7. Em "categoriaId", sugira a categoria do assunto entre as categorias abaixo, usando o nome, a descrição e os exemplos de cada uma. Em "alternativas", ponha até 2 ids de outras categorias que também podem ser o assunto, da mais provável para a menos provável; se não houver dúvida, devolva []. Em "resumo", resuma o caso em uma frase para o atendente, sem dados pessoais.
            """, sistema);
        Assert.Contains(
            """
            {"tipo":"resposta"|"pergunta"|"sem_base"|"transferir"|"fora_do_escopo","texto":"...","fonteIds":[12],"trechos":[{"fonteId":12,"texto":"..."}],"categoriaId":3,"alternativas":[],"resumo":"..."}
            """, sistema);
        var esperado = $$$"""[{"id":{{{padrao}}},"nome":"Não classificado"},{"id":{{{trancamento.Id}}},"nome":"Trancamento","descricao":"Pedidos para trancar ou destrancar o curso","exemplos":["quero trancar o curso"]},{"id":{{{financeiro.Id}}},"nome":"Financeiro"}]""";
        Assert.EndsWith("Categorias (JSON):\n" + esperado, sistema);
    }
}
