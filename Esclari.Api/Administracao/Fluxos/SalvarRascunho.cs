using Mediator;
using Microsoft.EntityFrameworkCore;
using Esclari.Api.Chamados.Consulta;
using Esclari.Api.Dados;
using Esclari.Api.Dados.Fluxos;

namespace Esclari.Api.Administracao.Fluxos;

public sealed record SalvarRascunho(long Id, SalvarRascunho.Entrada Corpo) : IRequest<IResult>
{
    public sealed record Entrada(List<CaminhoEntrada>? Caminhos);

    public sealed record CaminhoEntrada(List<CondicaoEntrada>? Condicoes, List<EtapaEntrada>? Etapas);

    public sealed record CondicaoEntrada(string? Atributo, List<string>? Valores);

    public sealed record EtapaEntrada(string? Destino, long? SetorId, int? PrazoHoras);

    public static void Mapear(RouteGroupBuilder g) =>
        g.MapPut("/fluxos/{id:long}/rascunho", (long id, SalvarRascunho.Entrada i, IMediator m) => m.Send(new SalvarRascunho(id, i)));
}

public sealed class SalvarRascunhoHandler(EsclariDb db) : IRequestHandler<SalvarRascunho, IResult>
{
    public async ValueTask<IResult> Handle(SalvarRascunho m, CancellationToken ct)
    {
        var fluxo = await db.Fluxos.ComCaminhos().FirstOrDefaultAsync(f => f.Id == m.Id);
        if (fluxo is null) return ErrosDeAdmin.NaoEncontrado();
        var caminhos = ValidacaoDeFluxo.Dados(m.Corpo.Caminhos);
        if (await ValidacaoDeFluxo.Caminhos(db, fluxo, caminhos) is { } erro) return erro;
        fluxo.SalvarRascunho(caminhos!);
        await db.SaveChangesAsync();
        return Results.Ok(FluxoResposta.VersaoResposta.De(fluxo.Rascunho));
    }
}
