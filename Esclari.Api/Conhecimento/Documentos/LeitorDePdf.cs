namespace Esclari.Api.Conhecimento.Documentos;

public static class LeitorDePdf
{
    const long MaxPdf = 20 * 1024 * 1024;
    public const string SemTexto = "O PDF não tem texto. Exporte o documento com texto, não digitalizado.";

    public record Pdf(byte[] Conteudo, string Texto, int Paginas, string Nome);

    public static async Task<(Pdf?, IResult?)> Ler(IFormFile? arquivo, ConversorDePdf conversor, CancellationToken ct = default)
    {
        if (arquivo is null) return (null, Problemas.Invalido("Envie o PDF no campo arquivo.", "arquivo"));
        var (lido, recusa) = await Arquivos.Ler(arquivo, MaxPdf, [Arquivos.Pdf], "O PDF passa de 20 MB.", "O arquivo não é PDF.");
        if (lido is null) return (null, recusa);
        var convertido = await conversor.Converter(lido.Bytes, ct);
        if (convertido.Ilegivel) return (null, Problemas.Invalido("Não foi possível ler o PDF.", "arquivo"));
        if (convertido.Texto is null) return (null, Problemas.Invalido(SemTexto, "arquivo"));
        return (new Pdf(lido.Bytes, convertido.Texto, convertido.Paginas, lido.Nome), null);
    }
}
