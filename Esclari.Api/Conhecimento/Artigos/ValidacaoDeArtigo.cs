using Microsoft.EntityFrameworkCore;
using Esclari.Api.Dados;

namespace Esclari.Api.Conhecimento.Artigos;

public static class ValidacaoDeArtigo
{
    public static async Task<IResult?> Validar(EsclariDb db, string? titulo, string[]? perguntas, long? categoriaId, string? resposta, string[]? links, DateOnly? visivelDe, DateOnly? visivelAte)
    {
        if (TituloEPerguntas(titulo, perguntas) is { } erro) return erro;
        if (!await db.Categorias.AnyAsync(c => c.Id == categoriaId)) return Problemas.Invalido("Escolha uma categoria.", "categoriaId");
        return RespostaLinksEValidade(resposta, links, visivelDe, visivelAte) ?? await Anexos(db, links);
    }

    static IResult? TituloEPerguntas(string? titulo, string[]? perguntas)
    {
        if (!TituloDeConhecimento.Valido(titulo)) return Problemas.Invalido(TituloDeConhecimento.Recusa, "titulo");
        if (perguntas is null || !perguntas.Any(p => !string.IsNullOrWhiteSpace(p))) return Problemas.Invalido("Informe ao menos uma pergunta relacionada.", "perguntas");
        return null;
    }

    static IResult? RespostaLinksEValidade(string? resposta, string[]? links, DateOnly? visivelDe, DateOnly? visivelAte)
    {
        if (string.IsNullOrWhiteSpace(resposta) || resposta.Length > 8000) return Problemas.Invalido("Informe a resposta, com até 8000 caracteres.", "resposta");
        if ((links ?? []).Any(l => LinkInvalido(l) && LinksDeArtigo.Documento(l) is null))
            return Problemas.Invalido("Todo link deve começar com https:// ou http://.", "links");
        if (visivelDe > visivelAte) return Problemas.Invalido("O início da validade deve ser anterior ou igual ao fim.", "visivelDe");
        return null;
    }

    static async Task<IResult?> Anexos(EsclariDb db, string[]? links)
    {
        foreach (var l in links ?? [])
            if (LinksDeArtigo.DeTerceiros(l)) return Problemas.Invalido(LinksDeArtigo.Recusa(l), "links");
        var ids = (links ?? []).Select(LinksDeArtigo.Documento).OfType<long>().Distinct().ToList();
        if (ids.Count > 0 && await db.Documentos.CountAsync(d => ids.Contains(d.Id) && d.Estado == EstadosDocumento.Ativo) != ids.Count)
            return Problemas.Invalido("O PDF anexado não existe mais. Remova-o e anexe de novo.", "links");
        return null;
    }

    static bool LinkInvalido(string l) => !Uri.TryCreate(l, UriKind.Absolute, out var u) || u.Scheme is not ("http" or "https");

    public static VersaoArtigo Versao(string? titulo, string[]? perguntas, string? resposta, string[]? links, int numero, DateTime agora) =>
        VersaoArtigo.Criar(new(titulo!, perguntas!, resposta!, links), numero, agora);
}
