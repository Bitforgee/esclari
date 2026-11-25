using Mediator;
using Microsoft.AspNetCore.Identity;
using Esclari.Api.Dados;

namespace Esclari.Api.Acesso;

public sealed record TrocarSenha(TrocarSenha.Entrada Corpo, Usuario Usuario) : IRequest<ResultadoSessao>
{
    public sealed record Entrada(string? SenhaAtual, string? NovaSenha, string? Codigo);

    public static void Mapear(RouteGroupBuilder g) =>
        g.MapPost("/auth/senha", async (TrocarSenha.Entrada i, HttpContext ctx, IMediator m) =>
        {
            var r = await m.Send(new TrocarSenha(i, ctx.Usuario()));
            if (r.Regravar is { } u) await CookieDeSessao.Regravar(ctx, u);
            return r.Resposta;
        });
}

public sealed class TrocarSenhaHandler(EsclariDb db, TimeProvider relogio, IPasswordHasher<Usuario> hasher, ProtecaoDoAcesso protecao) : IRequestHandler<TrocarSenha, ResultadoSessao>
{
    public async ValueTask<ResultadoSessao> Handle(TrocarSenha m, CancellationToken ct)
    {
        var (i, u) = (m.Corpo, m.Usuario);
        if (u.SenhaHash is null || string.IsNullOrEmpty(i.SenhaAtual) ||
            hasher.VerifyHashedPassword(u, u.SenhaHash, i.SenhaAtual) == PasswordVerificationResult.Failed)
            return new(null, Problemas.Invalido("A senha atual está incorreta.", "senhaAtual"));
        if (!Senha.Valida(i.NovaSenha)) return new(null, Problemas.Invalido(Senha.ForaDoTamanho, "novaSenha"));
        if (u.DoisFatores && !await SegundoFator.Conferir(db, protecao, u, i.Codigo, relogio.GetUtcNow(), ct)) return new(null, Problemas.Invalido(Senha.InformeOCodigo, "codigo"));

        u.TrocarSenha(hasher.HashPassword(u, i.NovaSenha!));
        await db.SaveChangesAsync();
        return new(u, Results.NoContent());
    }
}
