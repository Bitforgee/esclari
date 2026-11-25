using Mediator;
using Microsoft.EntityFrameworkCore;
using Esclari.Api.Dados;

namespace Esclari.Api.Acesso;

public sealed record RedefinirDoisFatores(long Id) : IRequest<IResult>
{
    public static void Mapear(RouteGroupBuilder g) =>
        g.MapPost("/usuarios/{id:long}/redefinir-2fa", (long id, IMediator m) => m.Send(new RedefinirDoisFatores(id)));
}

public sealed class RedefinirDoisFatoresHandler(EsclariDb db) : IRequestHandler<RedefinirDoisFatores, IResult>
{
    public async ValueTask<IResult> Handle(RedefinirDoisFatores m, CancellationToken ct)
    {
        var u = await db.Usuarios.FirstOrDefaultAsync(x => x.Id == m.Id, ct);
        if (u is null) return Problemas.Erro(404, "Item não encontrado.");
        if (!u.DoisFatores) return Problemas.Erro(409, "Este usuário não usa a verificação em 2 etapas.");

        u.RemoverDoisFatores();
        await db.CodigosRecuperacao.Where(c => c.UsuarioId == u.Id).ExecuteDeleteAsync(ct);
        await db.SaveChangesAsync(ct);
        return Results.NoContent();
    }
}
