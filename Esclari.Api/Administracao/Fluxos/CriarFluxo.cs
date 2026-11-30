using Mediator;
using Microsoft.EntityFrameworkCore;
using Esclari.Api.Dados;
using Esclari.Api.Dados.Fluxos;

namespace Esclari.Api.Administracao.Fluxos;

public sealed record CriarFluxo(CriarFluxo.Entrada Corpo) : IRequest<IResult>
{
    public sealed record Entrada(long? CategoriaId);

    public static void Mapear(RouteGroupBuilder g) => g.MapPost("/fluxos", (CriarFluxo.Entrada i, IMediator m) => m.Send(new CriarFluxo(i)));
}

public sealed class CriarFluxoHandler(EsclariDb db) : IRequestHandler<CriarFluxo, IResult>
{
    public async ValueTask<IResult> Handle(CriarFluxo m, CancellationToken ct)
    {
        var categoriaId = m.Corpo.CategoriaId;
        if (!await db.Categorias.AnyAsync(c => c.Id == categoriaId)) return Problemas.Invalido("Escolha uma categoria da instituição.", "categoriaId");
        if (await db.Fluxos.AnyAsync(f => f.CategoriaId == categoriaId)) return ErrosDeAdmin.Repetido("Esta categoria já tem um fluxo.");
        var fluxo = Fluxo.Criar(categoriaId!.Value);
        fluxo.SalvarRascunho([Fluxo.CaminhoPadrao(new EtapaFluxo.Dados(DestinosEtapa.Setor, null, null))]);
        db.Fluxos.Add(fluxo);
        await db.SaveChangesAsync();
        return Results.Created($"/api/admin/fluxos/{fluxo.Id}", FluxoResposta.De(fluxo));
    }
}
