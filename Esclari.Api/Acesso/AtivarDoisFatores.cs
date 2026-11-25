using System.Text.RegularExpressions;
using Mediator;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.Identity;
using Esclari.Api.Dados;

namespace Esclari.Api.Acesso;

public sealed record AtivarDoisFatores(AtivarDoisFatores.Entrada Corpo, Usuario Usuario) : IRequest<IResult>
{
    public sealed record Entrada(string? Senha, string? Segredo, string? Codigo);

    public sealed record Resposta(IReadOnlyList<string> CodigosDeRecuperacao);

    public static void Mapear(RouteGroupBuilder g) =>
        g.MapPost("/auth/2fa", (Entrada i, HttpContext ctx, IMediator m) => m.Send(new AtivarDoisFatores(i, ctx.Usuario()))).RequireRateLimiting("auth");
}

public sealed partial class AtivarDoisFatoresHandler(EsclariDb db, TimeProvider relogio, IPasswordHasher<Usuario> hasher, ProtecaoDoAcesso protecao) : IRequestHandler<AtivarDoisFatores, IResult>
{
    [GeneratedRegex("^[A-Z2-7]{32}$")]
    private static partial Regex SegredoValido();

    public async ValueTask<IResult> Handle(AtivarDoisFatores m, CancellationToken ct)
    {
        var (i, u) = (m.Corpo, m.Usuario);
        if (u.DoisFatores) return Problemas.Erro(409, SegundoFator.JaAtivo);
        if (u.SenhaHash is null || string.IsNullOrEmpty(i.Senha) || hasher.VerifyHashedPassword(u, u.SenhaHash, i.Senha) == PasswordVerificationResult.Failed)
            return Problemas.Invalido(SegundoFator.SenhaIncorreta, "senha");
        var passo = i.Segredo is not null && SegredoValido().IsMatch(i.Segredo) ? Totp.Verificar(i.Segredo, i.Codigo?.Trim(), relogio.GetUtcNow(), null) : null;
        if (passo is not { } p) return Problemas.Invalido(SegundoFator.CodigoNaoConfere, "codigo");

        var codigos = Enumerable.Range(0, CodigoRecuperacao.Quantidade).Select(_ => CodigoRecuperacao.Gerar(u.Id)).ToList();
        u.AtivarDoisFatores(protecao.Segredo.Protect(i.Segredo!), p);
        db.CodigosRecuperacao.AddRange(codigos.Select(c => c.Registro));
        await db.SaveChangesAsync(ct);
        return Results.Ok(new AtivarDoisFatores.Resposta([.. codigos.Select(c => c.Codigo)]));
    }
}
