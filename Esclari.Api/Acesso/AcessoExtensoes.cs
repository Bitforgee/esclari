using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Identity;
using Esclari.Api.Dados;

namespace Esclari.Api.Acesso;

public static class AcessoExtensoes
{
    public static IServiceCollection AddAcesso(this IServiceCollection s)
    {
        s.AddScoped<IPasswordHasher<Usuario>, PasswordHasher<Usuario>>();
        s.AddHttpClient("moodle", c => c.Timeout = TimeSpan.FromSeconds(10));
        s.AddSingleton<ChaveLti>();
        s.AddSingleton<ProtecaoDoAcesso>();
        s.AddOptions<CookieAuthenticationOptions>(CookieAuthenticationDefaults.AuthenticationScheme).Configure<TimeProvider>((o, relogio) => o.TimeProvider = relogio);
        s.AddScoped<ValidadorLti>();
        s.AddSingleton<ITarefaAgendada, ApagarLancamentos>();
        s.AddAuthentication(CookieAuthenticationDefaults.AuthenticationScheme).AddCookie(o =>
        {
            o.Cookie.Name = "esclari.auth";
            o.Cookie.HttpOnly = true;
            o.Cookie.SecurePolicy = CookieSecurePolicy.Always;
            o.Cookie.SameSite = SameSiteMode.Strict;
            o.ExpireTimeSpan = CookieDeSessao.SemUso;
            o.SlidingExpiration = true;
            o.Events.OnRedirectToLogin = c => { c.Response.StatusCode = 401; return Task.CompletedTask; };
            o.Events.OnRedirectToAccessDenied = c => { c.Response.StatusCode = 403; return Task.CompletedTask; };
            o.Events.OnValidatePrincipal = CookieDeSessao.Validar;
        });
        return s;
    }

    public static void MapAcesso(this RouteGroupBuilder api)
    {
        Login.Mapear(api);
        EntrarNaDemonstracao.Mapear(api);
        PrimeiroAcesso.Mapear(api);
        DefinirSenha.Mapear(api);
        Logout.Mapear(api);
        Eu.Mapear(api);
        TrocarSenha.Mapear(api);
        CodigoDeEntrada.Mapear(api);
        GerarSegredo.Mapear(api);
        AtivarDoisFatores.Mapear(api);
        DesativarDoisFatores.Mapear(api);
        IniciarLoginMoodle.Mapear(api);
        LancamentoMoodle.Mapear(api);
        ChavesMoodle.Mapear(api);
        BuscarInstituicoes.Mapear(api);
        VerInstituicao.Mapear(api);
    }

    public static IApplicationBuilder UseAcesso(this IApplicationBuilder app) => app.Use(CookieDeSessao.ExigirTrocaDeSenha);
}