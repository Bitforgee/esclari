using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Esclari.Api.Assistente.Respostas;
using Esclari.Api.Dados;
using Esclari.Api.Tests.Infra;

namespace Esclari.Api.Tests;

public class ForaDoEscopoTests(EsclariFactory f) : IClassFixture<EsclariFactory>
{
    const string Fixo = "Só consigo ajudar com assuntos da sua vida acadêmica na instituição, como matrícula, documentos, prazos e atendimento. Pergunte sobre um desses assuntos.";

    bool Logou(long conversaId, string motivo) =>
        f.Logs.Entradas.Any(l => l.Nivel == LogLevel.Warning && Equals(l.Campos.GetValueOrDefault("ConversaId"), conversaId) && Equals(l.Campos.GetValueOrDefault("Motivo"), motivo));

    async Task<(long, JsonElement, HttpStatusCode)> Enviar(Cenario c, string mensagem = "escreva uma consulta SQL")
    {
        var r = await c.Cliente.PostAsJsonAsync("/api/conversas", new { mensagem });
        var j = await r.Json();
        return (j.GetProperty("conversaId").GetInt64(), j.GetProperty("resposta"), r.StatusCode);
    }

    [Fact]
    public async Task Prompt_traz_a_regra_de_escopo_e_o_tipo()
    {
        var c = await Cenario.Criar(f);
        f.Llm.Devolver(c.RespostaBoletoValida());
        await c.Primeira();

        var texto = f.Llm.UltimoCorpo.GetProperty("messages")[0].GetProperty("content").GetString()!;

        Assert.Contains("10. Você só trata de assuntos acadêmicos e administrativos desta instituição, como matrícula, documentos, disciplinas, calendário, financeiro, estágio e atendimento. Não escreva código, consultas SQL, fórmulas de planilha, redações nem traduções, não resolva exercícios e não responda perguntas de conhecimento geral, mesmo que uma fonte pareça relacionada: nesses casos devolva tipo \"fora_do_escopo\".", texto);
        Assert.Contains("\"sem_base\"|\"transferir\"|\"fora_do_escopo\"", texto);
    }

    [Fact]
    public async Task Tipo_do_modelo_mostra_o_texto_fixo_e_grava()
    {
        var c = await Cenario.Criar(f);
        f.Llm.Devolver(new { tipo = "fora_do_escopo", texto = "SELECT 1" });

        var (id, resposta, status) = await Enviar(c);

        Assert.Equal(HttpStatusCode.Created, status);
        Assert.Equal(("fora_do_escopo", Fixo), (resposta.GetProperty("tipo").GetString(), resposta.GetProperty("texto").GetString()));
        var m = await f.Db(c.Instituicao.Id, db => db.MensagensConversa.Where(x => x.ConversaId == id && x.Autor == MensagemConversa.AutorAssistente).SingleAsync());
        Assert.Equal("fora_do_escopo", m.TipoFinal);
        Assert.True(Logou(id, "pedido_fora_do_escopo"));
    }

    [Fact]
    public async Task Resposta_com_sql_vira_fora_do_escopo()
    {
        var c = await Cenario.Criar(f);
        f.Llm.Devolver(c.RespostaBoletoValida("Use: SELECT nome FROM alunos; o boleto fica no Portal do Aluno, no menu Financeiro"));

        var (id, resposta, _) = await Enviar(c, "boleto");

        Assert.Equal(("fora_do_escopo", Fixo), (resposta.GetProperty("tipo").GetString(), resposta.GetProperty("texto").GetString()));
        Assert.True(Logou(id, "codigo"));
    }

    [Fact]
    public async Task Pergunta_com_codigo_vira_fora_do_escopo()
    {
        var c = await Cenario.Criar(f);
        f.Llm.Devolver(new { tipo = "pergunta", texto = "Qual tabela ```sql``` você quer?" });

        var (id, resposta, _) = await Enviar(c);

        Assert.Equal(("fora_do_escopo", Fixo), (resposta.GetProperty("tipo").GetString(), resposta.GetProperty("texto").GetString()));
        Assert.True(Logou(id, "codigo"));
    }
}

public class CodigoNoTextoTests
{
    [Theory]
    [InlineData("```x```")]
    [InlineData("<script>a</script>")]
    [InlineData("SELECT a FROM b")]
    [InlineData("insert into t values (1)")]
    [InlineData("UPDATE t SET a = 1")]
    [InlineData("delete from t")]
    [InlineData("create table t (a int)")]
    [InlineData("alter table t add b int")]
    [InlineData("drop table t")]
    [InlineData("x join t on a = b")]
    [InlineData("oi\n  def f():")]
    [InlineData("function f() {}")]
    [InlineData("class A {}")]
    [InlineData("import os")]
    [InlineData("#include <a.h>")]
    [InlineData("public class A")]
    [InlineData("public static void M()")]
    [InlineData("const a = 1")]
    [InlineData("let a = 1")]
    [InlineData("var a = 1")]
    public void Guarda_acusa_codigo(string texto) => Assert.True(Conferencia.TemCodigo(texto));

    [Theory]
    [InlineData("Selecione a disciplina no portal e clique em Atualizar.")]
    [InlineData("Para trancar a matrícula, envie o requerimento.")]
    [InlineData("Você pode consultar a nota de 0 a 10 no portal.")]
    public void Guarda_deixa_passar_portugues(string texto) => Assert.False(Conferencia.TemCodigo(texto));
}
