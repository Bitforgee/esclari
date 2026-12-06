using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Esclari.Api.Tests.Infra;

namespace Esclari.Api.Tests;

public class CategoriasDescritasTests(EsclariFactory f) : IClassFixture<EsclariFactory>
{
    const string Descricao = "Pedidos para trancar ou destrancar o curso";

    static string[] Textos(JsonElement categoria) => [.. categoria.GetProperty("exemplos").EnumerateArray().Select(e => e.GetString()!)];

    static async Task<JsonElement> DaLista(HttpClient admin, long id) =>
        (await (await admin.GetAsync("/api/admin/categorias")).Json()).EnumerateArray().Single(c => c.GetProperty("id").GetInt64() == id);

    static async Task<long> CriarDescrita(HttpClient admin, string nome = "Trancamento")
    {
        var r = await admin.PostAsJsonAsync("/api/admin/categorias", new { nome, descricao = Descricao, exemplos = new[] { "quero trancar o curso" } });
        Assert.Equal(HttpStatusCode.Created, r.StatusCode);
        return (await r.Json()).GetProperty("id").GetInt64();
    }

    [Fact]
    public async Task Cria_com_descricao_e_exemplos_aparados_e_a_lista_os_traz()
    {
        var (_, admin) = await Admin.Criar(f);

        var r = await admin.PostAsJsonAsync("/api/admin/categorias",
            new { nome = "Trancamento", descricao = "  " + Descricao + " ", exemplos = new[] { "quero trancar o curso", "  ", "como destranco minha matrícula" } });

        Assert.Equal(HttpStatusCode.Created, r.StatusCode);
        var criada = await r.Json();
        Assert.Equal(Descricao, criada.GetProperty("descricao").GetString());
        Assert.Equal(["quero trancar o curso", "como destranco minha matrícula"], Textos(criada));
        var lida = await DaLista(admin, criada.GetProperty("id").GetInt64());
        Assert.Equal(Descricao, lida.GetProperty("descricao").GetString());
        Assert.Equal(["quero trancar o curso", "como destranco minha matrícula"], Textos(lida));
    }

    [Fact]
    public async Task Categoria_sem_descricao_lista_nulo_e_vazio()
    {
        var (_, admin) = await Admin.Criar(f);

        var r = await admin.PostAsJsonAsync("/api/admin/categorias", new { nome = "Financeiro" });

        var lida = await DaLista(admin, (await r.Json()).GetProperty("id").GetInt64());
        Assert.Equal(JsonValueKind.Null, lida.GetProperty("descricao").ValueKind);
        Assert.Empty(Textos(lida));
    }

    [Fact]
    public async Task Altera_a_descricao_e_os_exemplos()
    {
        var (_, admin) = await Admin.Criar(f);
        var id = await CriarDescrita(admin);

        var r = await admin.PutAsJsonAsync($"/api/admin/categorias/{id}", new { nome = "Trancamento", descricao = "Outra", exemplos = new[] { "um", "dois" } });

        Assert.Equal(HttpStatusCode.OK, r.StatusCode);
        var lida = await DaLista(admin, id);
        Assert.Equal("Outra", lida.GetProperty("descricao").GetString());
        Assert.Equal(["um", "dois"], Textos(lida));
    }

    [Fact]
    public async Task Put_sem_os_campos_limpa_os_dois()
    {
        var (_, admin) = await Admin.Criar(f);
        var id = await CriarDescrita(admin);

        var r = await admin.PutAsJsonAsync($"/api/admin/categorias/{id}", new { nome = "Trancamento", ativa = false });

        var alterada = await r.Json();
        Assert.Equal(JsonValueKind.Null, alterada.GetProperty("descricao").ValueKind);
        Assert.Empty(Textos(alterada));
        var lida = await DaLista(admin, id);
        Assert.Equal(JsonValueKind.Null, lida.GetProperty("descricao").ValueKind);
        Assert.Empty(Textos(lida));
    }

    [Fact]
    public async Task Desativar_mantem_descricao_e_exemplos()
    {
        var (_, admin) = await Admin.Criar(f);
        var id = await CriarDescrita(admin);

        var r = await admin.PutAsJsonAsync($"/api/admin/categorias/{id}", new { nome = "Trancamento", ativa = false, descricao = Descricao, exemplos = new[] { "quero trancar o curso" } });

        Assert.Equal(HttpStatusCode.OK, r.StatusCode);
        var lida = await DaLista(admin, id);
        Assert.False(lida.GetProperty("ativa").GetBoolean());
        Assert.Equal(Descricao, lida.GetProperty("descricao").GetString());
        Assert.Equal(["quero trancar o curso"], Textos(lida));
    }

    [Fact]
    public async Task Categoria_desativada_sai_do_prompt_e_volta_com_a_descricao_ao_reativar()
    {
        var t = await Turma.Criar(f);
        var admin = await f.Entrar(t.I, await f.Usuario(t.I, [Papeis.Administrador]));
        var id = await CriarDescrita(admin, "Trancamento");
        string Trancamento(bool ativa) => $"{{\"nome\":\"Trancamento\",\"ativa\":{(ativa ? "true" : "false")},\"descricao\":\"{Descricao}\",\"exemplos\":[\"quero trancar o curso\"]}}";
        async Task<string> Prompt()
        {
            f.Llm.Corpos.Clear();
            await t.ClienteAluno.PostAsJsonAsync("/api/conversas", new { mensagem = "quero trancar" });
            return f.Llm.Corpos.Last();
        }

        Assert.Contains(Descricao, await Prompt());
        await admin.PutAsync($"/api/admin/categorias/{id}", new StringContent(Trancamento(false), System.Text.Encoding.UTF8, "application/json"));
        Assert.DoesNotContain(Descricao, await Prompt());
        await admin.PutAsync($"/api/admin/categorias/{id}", new StringContent(Trancamento(true), System.Text.Encoding.UTF8, "application/json"));
        Assert.Contains(Descricao, await Prompt());
    }

    public static TheoryData<string, string[], string, string> Recusas => new()
    {
        { new string('a', 301), [], "descricao", "A descrição tem no máximo 300 caracteres." },
        { "", ["1", "2", "3", "4", "5", "6"], "exemplos", "Use até 5 exemplos de até 120 caracteres." },
        { "", [new string('a', 121)], "exemplos", "Use até 5 exemplos de até 120 caracteres." },
        { "", ["matrícula", "matricula"], "exemplos", "Exemplo repetido." },
        { "", ["Trancar curso", " trancar CURSO "], "exemplos", "Exemplo repetido." },
    };

    [Theory]
    [MemberData(nameof(Recusas))]
    public async Task Post_e_put_recusam_no_campo_certo_sem_gravar(string descricao, string[] exemplos, string campo, string mensagem)
    {
        var (_, admin) = await Admin.Criar(f);
        var id = await CriarDescrita(admin);

        foreach (var r in new[]
        {
            await admin.PostAsJsonAsync("/api/admin/categorias", new { nome = "Nova", descricao, exemplos }),
            await admin.PutAsJsonAsync($"/api/admin/categorias/{id}", new { nome = "Trancamento", descricao, exemplos }),
        })
        {
            Assert.Equal(HttpStatusCode.BadRequest, r.StatusCode);
            Assert.Equal(mensagem, (await r.Json()).GetProperty("errors").GetProperty(campo)[0].GetString());
        }

        var lista = (await (await admin.GetAsync("/api/admin/categorias")).Json()).EnumerateArray().Select(c => c.GetProperty("nome").GetString());
        Assert.DoesNotContain("Nova", lista);
        Assert.Equal(Descricao, (await DaLista(admin, id)).GetProperty("descricao").GetString());
    }
}
