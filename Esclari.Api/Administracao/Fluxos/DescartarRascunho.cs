using Mediator;
using Microsoft.EntityFrameworkCore;
using Esclari.Api.Chamados.Consulta;
using Esclari.Api.Dados;
using Esclari.Api.Dados.Fluxos;

namespace Esclari.Api.Administracao.Fluxos;

public sealed record DescartarRascunho(long Id) : IRequest<IResult>
{
    public static void Mapear(RouteGroupBuilder g) => g.MapDelete("/fluxos/{id:long}/rascunho", (long id, IMediator m) => m.Send(new DescartarRascunho(id)));
}

public sealed class DescartarRascunhoHandler(EsclariDb db) : IRequestHandler<DescartarRascunho, IResult>
{
    public async ValueTask<IResult> Handle(DescartarRascunho m, CancellationToken ct)
    {
        var fluxo = await db.Fluxos.ComCaminhos().FirstOrDefaultAsync(f => f.Id == m.Id);
        if (fluxo is null || fluxo.DescartarRascunho() is not null) return ErrosDeAdmin.NaoEncontrado();
        await db.SaveChangesAsync();
        return Results.NoContent();
    }
}
