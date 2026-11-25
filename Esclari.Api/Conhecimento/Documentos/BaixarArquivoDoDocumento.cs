using Mediator;
using Microsoft.EntityFrameworkCore;
using Esclari.Api.Dados;

namespace Esclari.Api.Conhecimento.Documentos;

public sealed record BaixarArquivoDoDocumento(long Id) : IRequest<IResult>
{
    public static void Mapear(RouteGroupBuilder g) =>
        g.MapGet("/documentos/{id:long}/arquivo", (long id, IMediator m) => m.Send(new BaixarArquivoDoDocumento(id)));
}

public sealed class BaixarArquivoDoDocumentoHandler(EsclariDb db, TimeProvider relogio, Armazenamento armazenamento) : IRequestHandler<BaixarArquivoDoDocumento, IResult>
{
    record PdfBaixado(string Chave, string NomeArquivo, long Tamanho);

    public async ValueTask<IResult> Handle(BaixarArquivoDoDocumento m, CancellationToken ct)
    {
        var hoje = await db.Hoje(relogio);
        var id = m.Id;
        var referencia = LinksDeArtigo.DoDocumento(id);
        var ligado = await db.VersoesAtuais().AnyAsync(v => v.Artigo!.Estado == EstadosArtigo.Ativo && v.Links.Contains(referencia), ct);
        var v = ligado
            ? await db.VersoesDocumentoAtuais().Where(x => x.DocumentoId == id && x.Documento!.Estado == EstadosDocumento.Ativo && x.Documento.ValidoAte >= hoje)
                .Select(x => new PdfBaixado(x.Chave, x.NomeArquivo, x.Tamanho)).FirstOrDefaultAsync(ct)
            : null;
        return v is null ? Problemas.Erro(404, "Documento não encontrado.")
            : new ResultadoComTamanho(Results.Stream(await armazenamento.Baixar(v.Chave), Arquivos.Pdf, v.NomeArquivo), v.Tamanho);
    }
}
