using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Time.Testing;
using Esclari.Api.Conhecimento.Documentos;
using Esclari.Api.Tests.Infra;

namespace Esclari.Api.Tests;

public class ConversorDePdfTests
{
    const string Url = "http://docling.teste:5001";

    sealed record Montagem(ConversorDePdf Conversor, DoclingFalso Docling, LogCapturado Logs);

    static Montagem Montar(string? url = Url, int maxPaginas = 30, int simultaneas = 2, int tempoLimiteMs = 120_000)
    {
        var docling = new DoclingFalso();
        var logs = new LogCapturado();
        var fabrica = LoggerFactory.Create(b => b.AddProvider(logs));
        var opcoes = new OpcoesDoDocling(url, maxPaginas, simultaneas, TimeSpan.FromMilliseconds(tempoLimiteMs));
        var http = new HttpClient(docling) { BaseAddress = new Uri(Url + "/") };
        var cliente = new ClienteDocling(http, opcoes, fabrica.CreateLogger<ClienteDocling>());
        return new Montagem(new ConversorDePdf(cliente, opcoes, new FakeTimeProvider(), fabrica.CreateLogger<ConversorDePdf>()), docling, logs);
    }

    static byte[] Escaneado(int paginas = 1) => Pdfs.Criar([.. Enumerable.Repeat("", paginas)]);

    static Log Conversao(Montagem m) => m.Logs.Entradas.Single(l => l.Mensagem.StartsWith("Conversão de PDF:"));

    [Fact]
    public async Task Pdf_com_texto_nao_chama_o_docling()
    {
        var m = Montar();

        var r = await m.Conversor.Converter(Pdfs.Criar("Vencimento em 15/11 do boleto"));

        Assert.Equal("Vencimento em 15/11 do boleto", r.Texto);
        Assert.Equal("pdfpig", r.Motor);
        Assert.Empty(m.Docling.Pedidos);
        Assert.Equal("pdfpig", Conversao(m).Campos["Motor"]);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   ")]
    public async Task Sem_texto_e_sem_url_devolve_sem_texto(string? url)
    {
        var m = Montar(url);

        var r = await m.Conversor.Converter(Escaneado());

        Assert.Null(r.Texto);
        Assert.False(r.Ilegivel);
        Assert.Empty(m.Docling.Pedidos);
    }

    [Fact]
    public async Task Sem_texto_com_mais_paginas_que_o_limite_nao_chama_o_docling()
    {
        var m = Montar();

        var r31 = await m.Conversor.Converter(Escaneado(31));
        var r30 = await m.Conversor.Converter(Escaneado(30));

        Assert.Null(r31.Texto);
        Assert.Equal(31, r31.Paginas);
        Assert.Equal(DoclingFalso.TextoPadrao, r30.Texto);
        Assert.Single(m.Docling.Pedidos);
    }

    [Fact]
    public async Task Sucesso_devolve_o_texto_com_motor_docling_e_loga_sem_o_texto()
    {
        var m = Montar();

        var r = await m.Conversor.Converter(Escaneado(2));

        Assert.Equal(DoclingFalso.TextoPadrao, r.Texto);
        Assert.Equal(("docling", 2), (r.Motor, r.Paginas));
        Assert.Equal("http://docling.teste:5001/v1/convert/file", m.Docling.Pedidos.Single().ToString());
        var log = Conversao(m);
        Assert.Equal("docling", log.Campos["Motor"]);
        Assert.Equal(2, log.Campos["Paginas"]);
        Assert.True(log.Campos.ContainsKey("DuracaoMs"));
        Assert.DoesNotContain(m.Logs.Entradas, l => l.Mensagem.Contains("OCR") || l.Campos.Values.Any(v => v?.ToString()?.Contains("OCR") == true));
    }

    [Fact]
    public async Task Docling_com_erro_500_devolve_sem_texto_e_loga_o_motivo()
    {
        var m = Montar();
        m.Docling.Responder = _ => Task.FromResult(new HttpResponseMessage(System.Net.HttpStatusCode.InternalServerError));

        var r = await m.Conversor.Converter(Escaneado());

        Assert.Null(r.Texto);
        Assert.Contains(m.Logs.Entradas, l => l.Nivel == LogLevel.Warning && Equals(l.Campos.GetValueOrDefault("Motivo"), "docling_http_500"));
    }

    [Fact]
    public async Task Docling_fora_do_ar_devolve_sem_texto()
    {
        var m = Montar();
        m.Docling.Responder = _ => throw new HttpRequestException("recusou a conexão");

        var r = await m.Conversor.Converter(Escaneado());

        Assert.Null(r.Texto);
        Assert.Contains(m.Logs.Entradas, l => l.Nivel == LogLevel.Warning && Equals(l.Campos.GetValueOrDefault("Motivo"), "docling_indisponivel"));
    }

    [Fact]
    public async Task Corpo_da_resposta_cortado_no_meio_devolve_sem_texto()
    {
        var m = Montar();
        m.Docling.Responder = _ => throw new IOException("conexão fechada no meio do corpo");

        var r = await m.Conversor.Converter(Escaneado());

        Assert.Null(r.Texto);
        Assert.Contains(m.Logs.Entradas, l => l.Nivel == LogLevel.Warning && Equals(l.Campos.GetValueOrDefault("Motivo"), "docling_indisponivel"));
    }

    [Fact]
    public async Task Docling_lento_estoura_o_tempo_limite_e_devolve_sem_texto()
    {
        var m = Montar(tempoLimiteMs: 100);
        m.Docling.Responder = async ct =>
        {
            await Task.Delay(Timeout.Infinite, ct);
            return DoclingFalso.Texto("nunca");
        };

        var r = await m.Conversor.Converter(Escaneado());

        Assert.Null(r.Texto);
        Assert.Contains(m.Logs.Entradas, l => l.Nivel == LogLevel.Warning && Equals(l.Campos.GetValueOrDefault("Motivo"), "docling_tempo_esgotado"));
    }

    [Theory]
    [InlineData("")]
    [InlineData("   ")]
    public async Task Docling_com_texto_vazio_devolve_sem_texto(string texto)
    {
        var m = Montar();
        m.Docling.Responder = _ => Task.FromResult(DoclingFalso.Texto(texto));

        var r = await m.Conversor.Converter(Escaneado());

        Assert.Null(r.Texto);
        Assert.Contains(m.Logs.Entradas, l => Equals(l.Campos.GetValueOrDefault("Motivo"), "docling_texto_vazio"));
    }

    [Fact]
    public async Task Resposta_sem_json_valido_devolve_sem_texto()
    {
        var m = Montar();
        m.Docling.Responder = _ => Task.FromResult(new HttpResponseMessage(System.Net.HttpStatusCode.OK) { Content = new StringContent("<html>") });

        Assert.Null((await m.Conversor.Converter(Escaneado())).Texto);
    }

    [Fact]
    public async Task Pdf_ilegivel_nao_chama_o_docling()
    {
        var m = Montar();

        var r = await m.Conversor.Converter("isto não é um pdf"u8.ToArray());

        Assert.True(r.Ilegivel);
        Assert.Null(r.Texto);
        Assert.Empty(m.Docling.Pedidos);
    }

    [Fact]
    public async Task No_maximo_as_conversoes_simultaneas_configuradas()
    {
        var m = Montar(simultaneas: 2);
        int ativas = 0, pico = 0;
        m.Docling.Responder = async ct =>
        {
            var agora = Interlocked.Increment(ref ativas);
            int visto;
            while (agora > (visto = Volatile.Read(ref pico))) Interlocked.CompareExchange(ref pico, agora, visto);
            await Task.Delay(100, ct);
            Interlocked.Decrement(ref ativas);
            return DoclingFalso.Texto("lido");
        };
        var pdf = Escaneado();

        var resultados = await Task.WhenAll(Enumerable.Range(0, 6).Select(_ => m.Conversor.Converter(pdf)));

        Assert.All(resultados, r => Assert.Equal("lido", r.Texto));
        Assert.Equal(6, m.Docling.Pedidos.Count);
        Assert.Equal(2, pico);
    }
}
