using Mediator;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.EntityFrameworkCore;
using Esclari.Api.Dados;

namespace Esclari.Api.Acesso;

public sealed record EntrarNaDemonstracao(EntrarNaDemonstracao.Entrada Corpo) : IRequest<ResultadoLogin>
{
    public sealed record Entrada(string? Instituicao, string? Perfil);

    public static void Mapear(RouteGroupBuilder g) =>
        g.MapPost("/auth/demonstracao", async (Entrada i, HttpContext ctx, IMediator m) =>
        {
            var e = await m.Send(new EntrarNaDemonstracao(i));
            if (e.Principal is { } p) await ctx.SignInAsync(CookieAuthenticationDefaults.AuthenticationScheme, p);
            return e.Resposta;
        }).AllowAnonymous().RequireRateLimiting("auth");
}

public sealed class EntrarNaDemonstracaoHandler(EsclariDb db, TimeProvider relogio, IConfiguration cfg) : IRequestHandler<EntrarNaDemonstracao, ResultadoLogin>
{
    const string Indisponivel = "Acesso de demonstração indisponível.";

    static readonly Dictionary<string, string> EmailDoPerfil = new()
    {
        ["aluno"] = "aluno@avaliador.invalid",
        ["lider"] = "lider@avaliador.invalid",
        ["gestor"] = "gestor@avaliador.invalid",
    };

    public async ValueTask<ResultadoLogin> Handle(EntrarNaDemonstracao m, CancellationToken ct)
    {
        var slug = m.Corpo.Instituicao;
        if (!cfg.EhDemonstracao(slug)) return new(null, Problemas.Erro(404, Indisponivel));
        if (!EmailDoPerfil.TryGetValue(m.Corpo.Perfil ?? "", out var email)) return new(null, Problemas.Invalido("Perfil desconhecido.", "perfil"));

        var instituicao = await db.Instituicoes.FirstOrDefaultAsync(x => x.Slug == slug && x.Ativa, ct);
        if (instituicao is null) return new(null, Problemas.Erro(404, Indisponivel));
        db.InstituicaoAtual = instituicao.Id;
        var u = await db.Usuarios.ComTipo().FirstOrDefaultAsync(x => x.Email == email && x.Ativo, ct);
        if (u is null) return new(null, Problemas.Erro(404, Indisponivel));
        return new(CookieDeSessao.Principal(u, relogio.GetUtcNow()), Results.Ok(await Login.Resposta.De(db, u, instituicao)));
    }
}
