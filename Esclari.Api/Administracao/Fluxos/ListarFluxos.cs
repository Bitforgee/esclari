using Mediator;
using Microsoft.EntityFrameworkCore;
using Esclari.Api.Chamados.Consulta;
using Esclari.Api.Dados;
using Esclari.Api.Dados.Fluxos;

namespace Esclari.Api.Administracao.Fluxos;

public sealed record ListarFluxos : IRequest<IResult>
{
    public static void Mapear(RouteGroupBuilder g) => g.MapGet("/fluxos", (IMediator m) => m.Send(new ListarFluxos()));
}

public sealed class ListarFluxosHandler(EsclariDb db) : IRequestHandler<ListarFluxos, IResult>
{
    public async ValueTask<IResult> Handle(ListarFluxos m, CancellationToken ct) =>
        Results.Ok((await db.Fluxos.ComCaminhos().OrderBy(f => f.Id).ToListAsync()).Select(FluxoResposta.De));
}
