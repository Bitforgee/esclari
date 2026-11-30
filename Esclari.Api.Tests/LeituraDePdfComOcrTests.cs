using System.Net;
using System.Net.Http.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using Esclari.Api.Assistente.Busca;
using Esclari.Api.Conhecimento.Documentos;
using Esclari.Api.Dados;
using Esclari.Api.Dados.Ia;
using Esclari.Api.Tests.Infra;

namespace Esclari.Api.Tests;

public class DocumentoEscaneadoComDoclingTests(EsclariFactoryComDocling f) : IClassFixture<EsclariFactoryComDocling>
{
    static byte[] Escaneado => Pdfs.Criar("");

    async Task<(Instituicao I, HttpClient Admin, long Categoria)> Mundo()
    {
        var (i, admin) = await Admin.Criar(f);
        return (i, admin, (await f.Categoria(i, "Editais")).Id);
    }

    [Fact]
    public async Task Pdf_escaneado_cria_o_documento_com_o_texto_do_docling()
    {
        var (i, admin, categoria) = await Mundo();
        var antes = f.Docling.Pedidos.Count;

        var r = await admin.Subir("Edital escaneado", categoria, Escaneado);

        Assert.Equal(HttpStatusCode.Created, r.StatusCode);
        Assert.Equal(antes + 1, f.Docling.Pedidos.Count);
        var id = (await r.Json()).GetProperty("id").GetInt64();
        var versao = await f.Db(i.Id, db => db.VersoesDocumento.SingleAsync(v => v.DocumentoId == id));
        Assert.Equal(DoclingFalso.TextoPadrao, versao.Texto);
        Assert.NotEmpty(await f.Db(i.Id, db => db.TrechosFonte.Where(t => t.VersaoDocumentoId == versao.Id).ToListAsync()));
        Assert.Contains(f.Logs.Entradas, l => Equals(l.Campos.GetValueOrDefault("Motor"), "docling"));
    }

    [Fact]
    public async Task Nova_versao_escaneada_usa_o_texto_do_docling()
    {
        var (i, admin, categoria) = await Mundo();
        var id = (await (await admin.Subir("Edital", categoria, Pdfs.Criar("Primeira versão com texto."))).Json()).GetProperty("id").GetInt64();
        var antes = f.Docling.Pedidos.Count;

        var r = await admin.NovaVersao(id, Escaneado);

        Assert.Equal(HttpStatusCode.Created, r.StatusCode);
        Assert.Equal(antes + 1, f.Docling.Pedidos.Count);
        var versao = await f.Db(i.Id, db => db.VersoesDocumento.SingleAsync(v => v.DocumentoId == id && v.Numero == 2));
        Assert.Equal(DoclingFalso.TextoPadrao, versao.Texto);
    }

    [Fact]
    public async Task Pdf_com_texto_nao_vai_ao_docling()
    {
        var (_, admin, categoria) = await Mundo();
        var antes = f.Docling.Pedidos.Count;

        var r = await admin.Subir("Regulamento", categoria, Pdfs.Criar("Texto direto do PDF."));

        Assert.Equal(HttpStatusCode.Created, r.StatusCode);
        Assert.Equal(antes, f.Docling.Pedidos.Count);
    }

    [Fact]
    public async Task Docling_fora_do_ar_mantem_a_recusa_de_pdf_sem_texto()
    {
        var (_, admin, categoria) = await Mundo();
        f.Docling.Responder = _ => throw new HttpRequestException("recusou");
        try
        {
            var r = await admin.Subir("Edital", categoria, Escaneado);

            Assert.Equal(HttpStatusCode.BadRequest, r.StatusCode);
            Assert.Equal(LeitorDePdf.SemTexto, (await r.Json()).GetProperty("detail").GetString());
            Assert.Contains(f.Logs.Entradas, l => l.Nivel == LogLevel.Warning && Equals(l.Campos.GetValueOrDefault("Motivo"), "docling_indisponivel"));
        }
        finally { f.Docling.Responder = _ => Task.FromResult(DoclingFalso.Texto(DoclingFalso.TextoPadrao)); }
    }

    [Fact]
    public async Task Pdf_escaneado_acima_do_limite_de_paginas_nao_vai_ao_docling()
    {
        var (_, admin, categoria) = await Mundo();
        var antes = f.Docling.Pedidos.Count;

        var r = await admin.Subir("Edital grande", categoria, Pdfs.Criar([.. Enumerable.Repeat("", 31)]));

        Assert.Equal(HttpStatusCode.BadRequest, r.StatusCode);
        Assert.Equal(LeitorDePdf.SemTexto, (await r.Json()).GetProperty("detail").GetString());
        Assert.Equal(antes, f.Docling.Pedidos.Count);
    }
}

public class DocumentoEscaneadoSemDoclingTests(EsclariFactory f) : IClassFixture<EsclariFactory>
{
    [Fact]
    public async Task Sem_docling_pdf_escaneado_continua_400_com_a_mensagem_de_hoje()
    {
        var (i, admin) = await Admin.Criar(f);
        var categoria = (await f.Categoria(i, "Editais")).Id;
        var antes = f.Docling.Pedidos.Count;

        var criar = await admin.Subir("Edital", categoria, Pdfs.Criar(""));
        var id = (await (await admin.Subir("Edital com texto", categoria, Pdfs.Criar("Com texto."))).Json()).GetProperty("id").GetInt64();
        var versao = await admin.NovaVersao(id, Pdfs.Criar(""));

        foreach (var r in new[] { criar, versao })
        {
            Assert.Equal(HttpStatusCode.BadRequest, r.StatusCode);
            Assert.Equal(LeitorDePdf.SemTexto, (await r.Json()).GetProperty("detail").GetString());
        }
        Assert.Equal(antes, f.Docling.Pedidos.Count);
    }
}

public class AnexoEscaneadoComDoclingTests(EsclariFactoryComDocling f) : IClassFixture<EsclariFactoryComDocling>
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

    static MultipartFormDataContent Form(string mensagem, byte[] pdf)
    {
        var form = new MultipartFormDataContent { { new StringContent(mensagem), "mensagem" } };
        form.Add(new ByteArrayContent(pdf), "anexos", "boleto.pdf");
        return form;
    }

    [Fact]
    public async Task Duas_mensagens_com_o_mesmo_pdf_escaneado_chamam_o_docling_uma_vez()
    {
        var c = await Cenario.Criar(f);
        await AtivarGoogle(c.Instituicao);
        f.Llm.Devolver(c.RespostaBoletoValida());
        var antes = f.Docling.Pedidos.Count;

        var primeira = await c.Cliente.PostAsync("/api/conversas", Form("esse boleto está certo?", Pdfs.Criar("")));
        var conversaId = (await primeira.Json()).GetProperty("conversaId").GetInt64();
        var segunda = await c.Cliente.PostAsJsonAsync($"/api/conversas/{conversaId}/mensagens", new { mensagem = "e o vencimento?" });

        Assert.Equal(HttpStatusCode.OK, segunda.StatusCode);
        Assert.Equal(antes + 1, f.Docling.Pedidos.Count);
        var guardado = await f.Db(c.Instituicao.Id, db => db.AnexosConversa.Select(a => a.TextoExtraido).SingleAsync());
        Assert.Equal(DoclingFalso.TextoPadrao, guardado);
        Assert.Contains(DoclingFalso.TextoPadrao, f.Llm.Corpos[^1]);
        Assert.Contains(DoclingFalso.TextoPadrao, f.Llm.Corpos[^2]);
    }

    [Fact]
    public async Task Pdf_sem_texto_que_o_docling_nao_le_gera_sem_base_com_o_motivo()
    {
        var c = await Cenario.Criar(f);
        await AtivarGoogle(c.Instituicao);
        f.Docling.Responder = _ => Task.FromResult(DoclingFalso.Texto(""));
        var chats = f.Llm.Pedidos.Count;
        try
        {
            var r = await c.Cliente.PostAsync("/api/conversas", Form("esse boleto está certo?", Pdfs.Criar("")));
            var j = await r.Json();

            Assert.Equal("sem_base", j.GetProperty("resposta").GetProperty("tipo").GetString());
            Assert.Equal(chats, f.Llm.Pedidos.Count);
            Assert.Contains(f.Logs.Entradas, l => l.Nivel == LogLevel.Warning && Equals(l.Campos.GetValueOrDefault("Motivo"), "anexo_pdf_sem_texto")
                && Equals(l.Campos.GetValueOrDefault("ConversaId"), j.GetProperty("conversaId").GetInt64()));
            Assert.Null(await f.Db(c.Instituicao.Id, db => db.AnexosConversa.Select(a => a.TextoExtraido).SingleAsync()));
        }
        finally { f.Docling.Responder = _ => Task.FromResult(DoclingFalso.Texto(DoclingFalso.TextoPadrao)); }
    }

    [Fact]
    public async Task Com_a_openai_o_pdf_escaneado_continua_como_file_sem_chamar_o_docling()
    {
        var c = await Cenario.Criar(f);
        f.Llm.Devolver(c.RespostaBoletoValida());
        var antes = f.Docling.Pedidos.Count;

        await c.Cliente.PostAsync("/api/conversas", Form("esse boleto está certo?", Pdfs.Criar("")));

        var corpo = f.Llm.Corpos[^1];
        Assert.Contains("\"type\":\"file\"", corpo);
        Assert.Contains("data:application/pdf;base64,", corpo);
        Assert.Equal(antes, f.Docling.Pedidos.Count);
    }
}
