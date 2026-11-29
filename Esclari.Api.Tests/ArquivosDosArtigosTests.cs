using System.Net;
using System.Net.Http.Json;
using Microsoft.EntityFrameworkCore;
using Esclari.Api.Conhecimento;
using Esclari.Api.Dados;
using Esclari.Api.Dados.Artigos;
using Esclari.Api.Tests.Infra;

namespace Esclari.Api.Tests;

public class LinksDeTerceirosTests
{
    [Theory]
    [InlineData("https://drive.google.com/file/d/x/view")]
    [InlineData("https://docs.google.com/document/d/abc/edit")]
    [InlineData("https://www.dropbox.com/s/x/arquivo")]
    [InlineData("https://univag.sharepoint.com/sites/x")]
    [InlineData("https://1drv.ms/b/s!abc")]
    [InlineData("https://we.tl/t-abc")]
    [InlineData("https://univag.edu.br/regulamento.PDF")]
    [InlineData("https://univag.edu.br/docs/planilha.xlsx?v=2")]
    public void Recusa_servico_de_arquivos_e_arquivo_por_extensao(string link) => Assert.True(LinksDeArtigo.DeTerceiros(link));

    [Theory]
    [InlineData("https://univag.edu.br/estagio")]
    [InlineData("https://docs.google.com/forms/d/abc/viewform")]
    [InlineData("https://portal.univag.edu.br/aluno?id=3")]
    [InlineData("https://notdropbox.com/x")]
    [InlineData("documento:42")]
    public void Aceita_pagina_e_formulario(string link) => Assert.False(LinksDeArtigo.DeTerceiros(link));

    [Fact]
    public void Referencia_do_documento_so_com_id_positivo()
    {
        Assert.Equal(42, LinksDeArtigo.Documento("documento:42"));
        Assert.Null(LinksDeArtigo.Documento("documento:0"));
        Assert.Null(LinksDeArtigo.Documento("documento:abc"));
        Assert.Null(LinksDeArtigo.Documento("https://a.br"));
    }
}

public class ArquivosDosArtigosTests(EsclariFactory f) : IClassFixture<EsclariFactory>
{
    const string Url = "http://localhost:8080";

    static object Corpo(long categoria, params string[] links) =>
        new { titulo = "Regulamento de estágio", perguntas = new[] { "Como faço estágio?" }, categoriaId = categoria, resposta = "Veja o regulamento.", links };

    async Task<long> Pdf(HttpClient admin, long categoria, string titulo = "Regulamento de estágio")
    {
        var r = await admin.Subir(titulo, categoria, Pdfs.Criar("Regulamento de estagio da instituicao."));
        Assert.Equal(HttpStatusCode.Created, r.StatusCode);
        return (await r.Json()).GetProperty("id").GetInt64();
    }

    [Fact]
    public async Task Link_de_terceiros_400_nas_tres_rotas_sem_gravar()
    {
        var (i, admin) = await Admin.Criar(f);
        var categoria = (await f.Categoria(i, "Estágio")).Id;
        const string link = "https://drive.google.com/file/d/x/view";

        var criar = await admin.PostAsJsonAsync("/api/admin/artigos", Corpo(categoria, link));
        var ok = await admin.PostAsJsonAsync("/api/admin/artigos", Corpo(categoria, "https://univag.edu.br/estagio"));
        var id = (await ok.Json()).GetProperty("id").GetInt64();
        var alterar = await admin.PutAsJsonAsync($"/api/admin/artigos/{id}", Corpo(categoria, link));

        Assert.Equal([HttpStatusCode.BadRequest, HttpStatusCode.Created, HttpStatusCode.BadRequest], [criar.StatusCode, ok.StatusCode, alterar.StatusCode]);
        var esperado = $"Arquivo hospedado fora do Esclari não é aceito: {link}. Anexe o PDF com \"Anexar PDF\".";
        Assert.Equal(esperado, (await criar.Json()).GetProperty("errors").GetProperty("links")[0].GetString());
        Assert.Equal(esperado, (await alterar.Json()).GetProperty("errors").GetProperty("links")[0].GetString());
        Assert.Equal(1, await f.Db(i.Id, db => db.Artigos.CountAsync()));
        Assert.Equal(1, await f.Db(i.Id, db => db.VersoesArtigo.CountAsync()));
    }

    [Fact]
    public async Task Formulario_e_pagina_continuam_aceitos()
    {
        var (i, admin) = await Admin.Criar(f);
        var categoria = (await f.Categoria(i, "Estágio")).Id;

        var r = await admin.PostAsJsonAsync("/api/admin/artigos", Corpo(categoria, "https://docs.google.com/forms/d/abc/viewform", "https://portal.univag.edu.br/aluno?id=3"));

        Assert.Equal(HttpStatusCode.Created, r.StatusCode);
    }

    [Fact]
    public async Task Documento_inexistente_ou_arquivado_400()
    {
        var (i, admin) = await Admin.Criar(f);
        var categoria = (await f.Categoria(i, "Estágio")).Id;
        var arquivado = await Pdf(admin, categoria);
        await admin.PostAsync($"/api/admin/documentos/{arquivado}/arquivar", null);

        foreach (var id in new[] { 999_999L, arquivado })
        {
            var r = await admin.PostAsJsonAsync("/api/admin/artigos", Corpo(categoria, $"documento:{id}"));

            Assert.Equal(HttpStatusCode.BadRequest, r.StatusCode);
            Assert.Equal("O PDF anexado não existe mais. Remova-o e anexe de novo.", (await r.Json()).GetProperty("errors").GetProperty("links")[0].GetString());
        }
    }

    [Fact]
    public async Task Artigo_com_pdf_grava_a_referencia_e_o_aluno_baixa_pelo_esclari()
    {
        var (i, admin) = await Admin.Criar(f);
        var categoria = (await f.Categoria(i, "Estágio")).Id;
        var documento = await Pdf(admin, categoria);
        var criado = await admin.PostAsJsonAsync("/api/admin/artigos", Corpo(categoria, $"documento:{documento}"));
        var artigo = (await criado.Json()).GetProperty("id").GetInt64();
        var aluno = await f.Entrar(i, await f.Usuario(i, [Papeis.Aluno]));

        var antes = await aluno.GetAsync($"/api/documentos/{documento}/arquivo");
        await admin.PostAsync($"/api/admin/artigos/{artigo}/ativar", null);
        var depois = await aluno.GetAsync($"/api/documentos/{documento}/arquivo");

        Assert.Equal(HttpStatusCode.Created, criado.StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, antes.StatusCode);
        Assert.Equal(HttpStatusCode.OK, depois.StatusCode);
        Assert.Equal("application/pdf", depois.Content.Headers.ContentType!.MediaType);
        Assert.StartsWith("%PDF", System.Text.Encoding.Latin1.GetString(await depois.Content.ReadAsByteArrayAsync()));
        await admin.PostAsync($"/api/admin/artigos/{artigo}/arquivar", null);
        Assert.Equal(HttpStatusCode.NotFound, (await aluno.GetAsync($"/api/documentos/{documento}/arquivo")).StatusCode);
    }

    [Fact]
    public async Task Download_404_de_documento_solto_ou_arquivado_e_401_sem_sessao()
    {
        var (i, admin) = await Admin.Criar(f);
        var categoria = (await f.Categoria(i, "Estágio")).Id;
        var solto = await Pdf(admin, categoria, "Calendário interno");
        var ligado = await Pdf(admin, categoria);
        var artigo = (await (await admin.PostAsJsonAsync("/api/admin/artigos", Corpo(categoria, $"documento:{ligado}"))).Json()).GetProperty("id").GetInt64();
        await admin.PostAsync($"/api/admin/artigos/{artigo}/ativar", null);
        var aluno = await f.Entrar(i, await f.Usuario(i, [Papeis.Aluno]));
        Assert.Equal(HttpStatusCode.OK, (await aluno.GetAsync($"/api/documentos/{ligado}/arquivo")).StatusCode);

        var deSolto = await aluno.GetAsync($"/api/documentos/{solto}/arquivo");
        await admin.PostAsync($"/api/admin/documentos/{ligado}/arquivar", null);
        var deArquivado = await aluno.GetAsync($"/api/documentos/{ligado}/arquivo");
        var anonimo = await f.Cliente().GetAsync($"/api/documentos/{ligado}/arquivo");

        Assert.Equal([HttpStatusCode.NotFound, HttpStatusCode.NotFound, HttpStatusCode.Unauthorized], [deSolto.StatusCode, deArquivado.StatusCode, anonimo.StatusCode]);
        Assert.Equal("Documento não encontrado.", (await deSolto.Json()).GetProperty("detail").GetString());
    }

    [Fact]
    public async Task Download_404_de_documento_de_outra_instituicao()
    {
        var (i, admin) = await Admin.Criar(f);
        var categoria = (await f.Categoria(i, "Estágio")).Id;
        var documento = await Pdf(admin, categoria);
        var artigo = (await (await admin.PostAsJsonAsync("/api/admin/artigos", Corpo(categoria, $"documento:{documento}"))).Json()).GetProperty("id").GetInt64();
        await admin.PostAsync($"/api/admin/artigos/{artigo}/ativar", null);
        var outra = await f.AlunoLogado();

        Assert.Equal(HttpStatusCode.NotFound, (await outra.Cliente.GetAsync($"/api/documentos/{documento}/arquivo")).StatusCode);
    }

    [Fact]
    public async Task Prompt_e_mcp_recebem_o_link_do_esclari_e_nunca_o_de_terceiros_nem_o_arquivado()
    {
        var (i, admin) = await Admin.Criar(f);
        var categoria = (await f.Categoria(i, "Estágio")).Id;
        var ativo = await Pdf(admin, categoria, "Ativo");
        var arquivado = await Pdf(admin, categoria, "Arquivado");
        await admin.PostAsync($"/api/admin/documentos/{arquivado}/arquivar", null);
        await f.Artigo(i, "Estágio com anexos", "Regulamento do estágio supervisionado.",
            [$"documento:{ativo}", $"documento:{arquivado}", "https://dropbox.com/s/x.pdf", "https://drive.google.com/file/d/x/view", "https://univag.edu.br/estagio"]);

        var fontes = await f.Db(i.Id, async db => await BuscarFontes.Buscar(db, LlmFalso.Vetor("Estágio com anexos"), DateOnly.FromDateTime(f.Relogio.GetUtcNow().UtcDateTime), 5, Url, "openai"));

        var doArtigo = Assert.Single(fontes, x => x.ArtigoId is not null);
        Assert.Equal([$"{Url}/api/documentos/{ativo}/arquivo", "https://univag.edu.br/estagio"], doArtigo.Links);
    }

    [Fact]
    public async Task Lista_marca_arquivoExterno_em_artigo_antigo_com_link_de_terceiros()
    {
        var (i, admin) = await Admin.Criar(f);
        var limpo = await f.Artigo(i, "Limpo", "Resposta limpa.", ["https://univag.edu.br/estagio"]);
        var antigo = await f.Artigo(i, "Antigo", "Resposta antiga.", ["https://dropbox.com/s/x.pdf"]);

        var lista = await (await admin.GetAsync("/api/admin/artigos")).Json();

        var marcas = lista.EnumerateArray().ToDictionary(a => a.GetProperty("id").GetInt64(), a => a.GetProperty("arquivoExterno").GetBoolean());
        Assert.Equal((false, true), (marcas[limpo.Id], marcas[antigo.Id]));
    }
}
