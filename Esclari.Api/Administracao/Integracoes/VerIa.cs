using Mediator;
using Esclari.Api.Assistente.Busca;
using Esclari.Api.Dados;

namespace Esclari.Api.Administracao.Integracoes;

public sealed record VerIa : IRequest<IResult>
{
    public sealed record Resposta : IaDados
    {
        public Resposta(IaDados d) : base(d) { }
    }

    public static void Mapear(RouteGroupBuilder g) => g.MapGet("/ia", (IMediator m) => m.Send(new VerIa()));
}

public sealed class VerIaHandler(EsclariDb db, ProvedorDeIa provedor) : IRequestHandler<VerIa, IResult>
{
    public async ValueTask<IResult> Handle(VerIa m, CancellationToken ct) =>
        Results.Ok(new VerIa.Resposta(await IaDados.Ler(db, provedor, ct)));
}
