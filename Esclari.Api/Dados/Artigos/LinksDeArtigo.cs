namespace Esclari.Api.Dados.Artigos;

public static class LinksDeArtigo
{
    public const string PrefixoDoDocumento = "documento:";

    static readonly string[] Dominios =
    [
        "drive.google.com", "docs.google.com", "dropbox.com", "dropboxusercontent.com", "onedrive.live.com", "1drv.ms", "sharepoint.com",
        "box.com", "mega.nz", "wetransfer.com", "we.tl", "icloud.com", "scribd.com",
    ];

    static readonly string[] Extensoes = [".pdf", ".doc", ".docx", ".xls", ".xlsx", ".ppt", ".pptx", ".odt", ".ods", ".odp", ".rtf", ".zip"];

    public static string DoDocumento(long id) => $"{PrefixoDoDocumento}{id}";

    public static long? Documento(string link) =>
        link.StartsWith(PrefixoDoDocumento, StringComparison.Ordinal) && long.TryParse(link.AsSpan(PrefixoDoDocumento.Length), out var id) && id > 0 ? id : null;

    public static bool DeTerceiros(string link)
    {
        if (!Uri.TryCreate(link, UriKind.Absolute, out var uri) || uri.Scheme is not ("http" or "https")) return false;
        var host = uri.Host.StartsWith("www.", StringComparison.OrdinalIgnoreCase) ? uri.Host[4..] : uri.Host;
        var formulario = host.Equals("docs.google.com", StringComparison.OrdinalIgnoreCase) && uri.AbsolutePath.StartsWith("/forms/", StringComparison.Ordinal);
        var dominio = Dominios.Any(d => host.Equals(d, StringComparison.OrdinalIgnoreCase) || host.EndsWith("." + d, StringComparison.OrdinalIgnoreCase));
        return (dominio && !formulario) || Extensoes.Any(e => uri.AbsolutePath.EndsWith(e, StringComparison.OrdinalIgnoreCase));
    }

    public static string Recusa(string link) => $"Arquivo hospedado fora do Esclari não é aceito: {link}. Anexe o PDF com \"Anexar PDF\".";
}
