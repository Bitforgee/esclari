using Mediator;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Esclari.Api.Dados;

namespace Esclari.Api.Acesso;

public sealed record DefinirSenha(DefinirSenha.Entrada Corpo) : IRequest<IResult>
{
    public sealed record Entrada(string? Token, string? NovaSenha, string? Codigo);

    public static void Mapear(RouteGroupBuilder g) =>
        g.MapPost("/auth/definir-senha", (DefinirSenha.Entrada i, IMediator m) => m.Send(new DefinirSenha(i))).AllowAnonymous().RequireRateLimiting("auth");
}

public sealed class DefinirSenhaHandler(EsclariDb db, TimeProvider relogio, IPasswordHasher<Usuario> hasher, ProtecaoDoAcesso protecao) : IRequestHandler<DefinirSenha, IResult>
{
    const string LinkInvalido = "Link inválido ou vencido.";

    public async ValueTask<IResult> Handle(DefinirSenha m, CancellationToken ct)
    {
        var i = m.Corpo;
        var agora = relogio.GetUtcNow().UtcDateTime;
        var (token, u) = await TokenValido(i.Token, agora);
        if (token is null || u is null) return Problemas.Erro(400, LinkInvalido);
        if (!Senha.Valida(i.NovaSenha)) return Problemas.Invalido(Senha.ForaDoTamanho, "novaSenha");

        if (u.DoisFatores && !await SegundoFator.Conferir(db, protecao, u, i.Codigo, relogio.GetUtcNow(), ct)) return Problemas.Invalido(Senha.InformeOCodigo, "codigo");

        u.DefinirSenha(hasher.HashPassword(u, i.NovaSenha!), token, agora);
        await db.SaveChangesAsync();
        return Results.NoContent();
    }

    async Task<(TokenAcesso?, Usuario?)> TokenValido(string? texto, DateTime agora)
    {
        var slug = texto?.Split('.')[0];
        var instituicao = await db.Instituicoes.FirstOrDefaultAsync(x => x.Slug == slug && x.Ativa);
        if (instituicao is null) return (null, null);
        db.InstituicaoAtual = instituicao.Id;
        var hash = Tokens.Hash(texto!);
        var token = await db.Tokens.FirstOrDefaultAsync(t => t.Hash == hash);
        if (token is null || !token.Valido(agora)) return (null, null);
        return (token, await db.Usuarios.FirstOrDefaultAsync(x => x.Id == token.UsuarioId && x.Ativo));
    }
}
