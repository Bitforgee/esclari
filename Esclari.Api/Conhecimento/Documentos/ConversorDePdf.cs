using System.Net.Http.Headers;
using System.Text.Json;
using UglyToad.PdfPig;
using UglyToad.PdfPig.DocumentLayoutAnalysis.TextExtractor;

namespace Esclari.Api.Conhecimento.Documentos;

public sealed record OpcoesDoDocling(string? Url, int MaxPaginas, int Simultaneas, TimeSpan TempoLimite)
{
    public bool Ligado => !string.IsNullOrWhiteSpace(Url);

    public static OpcoesDoDocling Ler(IConfiguration cfg) => new(
        cfg["Docling:Url"], int.TryParse(cfg["Docling:MaxPaginas"], out var paginas) ? paginas : 30,
        int.TryParse(cfg["Docling:Simultaneas"], out var simultaneas) ? Math.Max(1, simultaneas) : 2,
        TimeSpan.FromSeconds(int.TryParse(cfg["Docling:TempoLimiteSegundos"], out var segundos) ? segundos : 120));
}

public sealed record PdfConvertido(string? Texto, string Motor, int Paginas, bool Ilegivel);

public sealed class ClienteDocling(HttpClient http, OpcoesDoDocling opcoes, ILogger<ClienteDocling> log)
{
    readonly SemaphoreSlim vagas = new(opcoes.Simultaneas);

    public async Task<string?> Converter(byte[] pdf, CancellationToken ct = default)
    {
        using var limite = CancellationTokenSource.CreateLinkedTokenSource(ct);
        limite.CancelAfter(opcoes.TempoLimite);
        var entrou = false;
        try
        {
            await vagas.WaitAsync(limite.Token);
            entrou = true;
            using var conteudo = new MultipartFormDataContent { { new StringContent("text"), "to_formats" }, { new StringContent("pt"), "ocr_lang" } };
            var arquivo = new ByteArrayContent(pdf);
            arquivo.Headers.ContentType = new MediaTypeHeaderValue("application/pdf");
            conteudo.Add(arquivo, "files", "documento.pdf");
            using var resposta = await http.PostAsync("v1/convert/file", conteudo, limite.Token);
            if (!resposta.IsSuccessStatusCode) return Falhou("docling_http_" + (int)resposta.StatusCode);
            using var json = await JsonDocument.ParseAsync(await resposta.Content.ReadAsStreamAsync(limite.Token), cancellationToken: limite.Token);
            var texto = json.RootElement.TryGetProperty("document", out var d) && d.TryGetProperty("text_content", out var t) && t.ValueKind == JsonValueKind.String ? t.GetString()?.Trim() : null;
            return string.IsNullOrEmpty(texto) ? Falhou("docling_texto_vazio") : texto;
        }
        catch (OperationCanceledException) when (!ct.IsCancellationRequested) { return Falhou("docling_tempo_esgotado"); }
        catch (Exception e) when (e is HttpRequestException or JsonException or IOException) { return Falhou("docling_indisponivel"); }
        finally { if (entrou) vagas.Release(); }
    }

    string? Falhou(string motivo)
    {
        log.LogWarning("Conversão de PDF no Docling falhou: motivo={Motivo}", motivo);
        return null;
    }
}

public sealed class ConversorDePdf(ClienteDocling docling, OpcoesDoDocling opcoes, TimeProvider relogio, ILogger<ConversorDePdf> log)
{
    public async Task<PdfConvertido> Converter(byte[] conteudo, CancellationToken ct = default)
    {
        var inicio = relogio.GetTimestamp();
        var (texto, paginas, ilegivel) = Direto(conteudo);
        var resultado = new PdfConvertido(texto, "pdfpig", paginas, ilegivel);
        if (texto is null && !ilegivel && opcoes.Ligado && paginas <= opcoes.MaxPaginas
            && await docling.Converter(conteudo, ct) is { } ocr)
            resultado = new PdfConvertido(ocr, "docling", paginas, false);
        log.LogInformation("Conversão de PDF: motor={Motor} paginas={Paginas} duracaoMs={DuracaoMs} comTexto={ComTexto}",
            resultado.Motor, paginas, (long)relogio.GetElapsedTime(inicio).TotalMilliseconds, resultado.Texto is not null);
        return resultado;
    }

    static (string? Texto, int Paginas, bool Ilegivel) Direto(byte[] conteudo)
    {
        try
        {
            using var doc = PdfDocument.Open(conteudo);
            var texto = string.Join("\n\n", doc.GetPages().Select(p => ContentOrderTextExtractor.GetText(p))).Trim();
            return (texto.Length == 0 ? null : texto, doc.NumberOfPages, false);
        }
        catch (Exception e) when (e is not OutOfMemoryException)
        {
            return (null, 0, true);
        }
    }
}
