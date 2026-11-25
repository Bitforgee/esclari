using System.Net;
using System.Net.Http.Json;
using Microsoft.EntityFrameworkCore;
using Esclari.Api.Dados;
using Esclari.Api.Tests.Infra;

namespace Esclari.Api.Tests;

public class VersaoCitadaTests(EsclariFactory f) : IClassFixture<EsclariFactory>
{
    [Fact]
    public async Task Edicao_nao_muda_o_exibido_e_avisa_a_equipe()
    {
        var c = await Cenario.Criar(f);
        f.Llm.Devolver(c.RespostaBoletoValida("Você encontra o boleto no Portal do Aluno."));
        var (id, _) = await c.Primeira();
        var v1 = await f.Db(c.Instituicao.Id, db => db.VersoesArtigo.SingleAsync(v => v.ArtigoId == c.Boleto.Id));
        var citada = await f.Db(c.Instituicao.Id, db => db.Citacoes.Select(x => db.TrechosFonte.Where(t => t.Id == x.TrechoFonteId).Select(t => t.VersaoArtigoId).Single()).SingleAsync());
        Assert.Equal(v1.Id, citada);

        var v2 = await f.Db(c.Instituicao.Id, async db =>
        {
            var v = new VersaoArtigo { ArtigoId = c.Boleto.Id, Numero = 2, Titulo = "Boleto (novo)", Perguntas = ["boleto?"], Resposta = "Texto novo do boleto.", Links = [], CriadaEm = DateTime.UtcNow };
            db.VersoesArtigo.Add(v);
            await db.SaveChangesAsync();
            return v;
        });

        var conversa = await (await c.Cliente.GetAsync($"/api/conversas/{id}")).Json();
        Assert.Equal("Você encontra o boleto no Portal do Aluno.", conversa.GetProperty("mensagens")[1].GetProperty("texto").GetString());

        var atendente = await f.Entrar(c.Instituicao, await f.Usuario(c.Instituicao, [Papeis.Atendente]));
        var r = await atendente.GetAsync($"/api/artigos/versoes/{v1.Id}");
        Assert.Equal(HttpStatusCode.OK, r.StatusCode);
        var j = await r.Json();
        Assert.Equal("Como emitir o boleto do semestre", j.GetProperty("titulo").GetString());
        Assert.Equal(Cenario.RespostaBoleto, j.GetProperty("texto").GetString());
        Assert.Equal([Cenario.LinkBoleto, Cenario.LinkBiblioteca], j.GetProperty("links").EnumerateArray().Select(l => l.GetString()));
        Assert.Equal(v2.Id, j.GetProperty("versaoAtivaAtualId").GetInt64());

        var atual = await (await atendente.GetAsync($"/api/artigos/versoes/{v2.Id}")).Json();
        Assert.Equal(System.Text.Json.JsonValueKind.Null, atual.GetProperty("versaoAtivaAtualId").ValueKind);

        var numero = (await (await c.Cliente.PostAsJsonAsync($"/api/conversas/{id}/transferir", new { })).Json()).GetProperty("numero").GetString();
        var triagem = await f.Db(c.Instituicao.Id, db => db.Setores.SingleAsync(s => s.Nome == "Triagem"));
        var equipe = await f.Atendente(c.Instituicao, triagem);
        var detalhe = await (await equipe.Cliente.GetAsync($"/api/chamados/{numero}")).Json();
        var fonte = Assert.Single(detalhe.GetProperty("transcricao")[1].GetProperty("fontes").EnumerateArray());
        Assert.Equal((v1.Id, "Como emitir o boleto do semestre", true), (fonte.GetProperty("versaoArtigoId").GetInt64(), fonte.GetProperty("titulo").GetString(), fonte.GetProperty("atualizado").GetBoolean()));
    }
}
