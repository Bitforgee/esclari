using System.Globalization;
using System.Security.Claims;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.EntityFrameworkCore;
using Esclari.Api.Dados;

namespace Esclari.Api.Acesso;

public sealed record ResultadoSessao(Usuario? Regravar, IResult Resposta);

public static class CookieDeSessao
{
    static readonly HashSet<string> LivresDaTroca = ["/api/auth/login", "/api/auth/logout", "/api/auth/me", "/api/auth/senha"];

    public static readonly TimeSpan SemUso = TimeSpan.FromHours(1);
    public static readonly TimeSpan Maxima = TimeSpan.FromHours(8);

    public static ClaimsPrincipal Principal(Usuario u, DateTimeOffset inicio) =>
        new(new ClaimsIdentity([new Claim("sub", u.Id.ToString()), new Claim("instituicao_id", u.InstituicaoId.ToString()),
            new Claim("inicio", inicio.ToUnixTimeSeconds().ToString(CultureInfo.InvariantCulture)), new Claim("versao", u.VersaoSessao.ToString(CultureInfo.InvariantCulture))],
            CookieAuthenticationDefaults.AuthenticationScheme));

    public static Task Regravar(HttpContext ctx, Usuario u) =>
        ctx.SignInAsync(CookieAuthenticationDefaults.AuthenticationScheme, Principal(u, DateTimeOffset.FromUnixTimeSeconds(long.Parse(ctx.User.FindFirstValue("inicio")!, CultureInfo.InvariantCulture))));

    static async Task Rejeitar(CookieValidatePrincipalContext ctx)
    {
        ctx.RejectPrincipal();
        await ctx.HttpContext.SignOutAsync(CookieAuthenticationDefaults.AuthenticationScheme);
    }

    public static async Task Validar(CookieValidatePrincipalContext ctx)
    {
        var db = ctx.HttpContext.RequestServices.GetRequiredService<EsclariDb>();
        var agora = ctx.HttpContext.RequestServices.GetRequiredService<TimeProvider>().GetUtcNow().ToUnixTimeSeconds();
        if (!long.TryParse(ctx.Principal!.FindFirstValue("inicio"), CultureInfo.InvariantCulture, out var inicio) ||
            !int.TryParse(ctx.Principal.FindFirstValue("versao"), CultureInfo.InvariantCulture, out var versao) || agora - inicio > Maxima.TotalSeconds)
        {
            await Rejeitar(ctx);
            return;
        }
        var sub = long.Parse(ctx.Principal!.FindFirstValue("sub")!);
        var instituicaoId = long.Parse(ctx.Principal!.FindFirstValue("instituicao_id")!);
        db.InstituicaoAtual = instituicaoId;
        var instituicao = await db.Instituicoes.FindAsync(instituicaoId);
        var usuario = await db.Usuarios.ComTipo().FirstOrDefaultAsync(u => u.Id == sub);
        if (instituicao is not { Ativa: true } || usuario is not { Ativo: true } || usuario.VersaoSessao != versao)
        {
            db.InstituicaoAtual = null;
            await Rejeitar(ctx);
            return;
        }
        ctx.HttpContext.Items[typeof(Usuario)] = usuario;
        ctx.HttpContext.Items[typeof(Instituicao)] = instituicao;
        ctx.ShouldRenew = true;
    }

    public static async Task ExigirTrocaDeSenha(HttpContext ctx, RequestDelegate next)
    {
        if (ctx.Items[typeof(Usuario)] is Usuario { DeveTrocarSenha: true } && !LivresDaTroca.Contains(ctx.Request.Path.Value ?? ""))
        {
            await Problemas.Erro(403, "Troque a senha para continuar.").ExecuteAsync(ctx);
            return;
        }
        await next(ctx);
    }
}