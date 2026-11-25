using Mediator;
using Esclari.Api.Dados;

namespace Esclari.Api.Acesso;

public sealed record GerarSegredo(Usuario Usuario) : IRequest<IResult>
{
    public sealed record Resposta(string Segredo, string Uri);

    public static void Mapear(RouteGroupBuilder g) =>
        g.MapPost("/auth/2fa/segredo", (HttpContext ctx, IMediator m) => m.Send(new GerarSegredo(ctx.Usuario())));
}

public sealed class GerarSegredoHandler : IRequestHandler<GerarSegredo, IResult>
{
    public ValueTask<IResult> Handle(GerarSegredo m, CancellationToken ct)
    {
        if (m.Usuario.DoisFatores) return ValueTask.FromResult(Problemas.Erro(409, SegundoFator.JaAtivo));
        var segredo = Totp.NovoSegredo();
        return ValueTask.FromResult(Results.Ok(new GerarSegredo.Resposta(segredo, Totp.Uri(m.Usuario.Cpf.Mascarado, segredo))));
    }
}
