using Mediator;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Esclari.Api.Dados;

namespace Esclari.Api.Acesso;

public sealed record DesativarDoisFatores(DesativarDoisFatores.Entrada Corpo, Usuario Usuario) : IRequest<ResultadoSessao>
{
    public sealed record Entrada(string? Senha, string? Codigo);

    public static void Mapear(RouteGroupBuilder g) =>
        g.MapDelete("/auth/2fa", async ([FromBody] Entrada i, HttpContext ctx, IMediator m) =>
        {
            var r = await m.Send(new DesativarDoisFatores(i, ctx.Usuario()));
            if (r.Regravar is { } u) await CookieDeSessao.Regravar(ctx, u);
            return r.Resposta;
        }).RequireRateLimiting("auth");
}

public sealed class DesativarDoisFatoresHandler(EsclariDb db, TimeProvider relogio, IPasswordHasher<Usuario> hasher, ProtecaoDoAcesso protecao) : IRequestHandler<DesativarDoisFatores, ResultadoSessao>
{
    public async ValueTask<ResultadoSessao> Handle(DesativarDoisFatores m, CancellationToken ct)
    {
        var (i, u) = (m.Corpo, m.Usuario);
        if (!u.DoisFatores) return new(null, Problemas.Erro(409, "A verificação em 2 etapas não está ativa."));
        if (u.SenhaHash is null || string.IsNullOrEmpty(i.Senha) || hasher.VerifyHashedPassword(u, u.SenhaHash, i.Senha) == PasswordVerificationResult.Failed)
            return new(null, Problemas.Invalido(SegundoFator.SenhaIncorreta, "senha"));
        if (!await SegundoFator.Conferir(db, protecao, u, i.Codigo, relogio.GetUtcNow(), ct))
            return new(null, Problemas.Invalido(SegundoFator.CodigoNaoConfere, "codigo"));

        u.RemoverDoisFatores();
        await db.CodigosRecuperacao.Where(c => c.UsuarioId == u.Id).ExecuteDeleteAsync(ct);
        await db.SaveChangesAsync(ct);
        return new(u, Results.NoContent());
    }
}
