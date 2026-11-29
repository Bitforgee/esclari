using System.Text.Json;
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
}
