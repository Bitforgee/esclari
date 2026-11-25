using System.Globalization;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.EntityFrameworkCore;
using Esclari.Api.Dados;

namespace Esclari.Api.Acesso;

public sealed class ProtecaoDoAcesso(IDataProtectionProvider provedor)
{
    public IDataProtector Etapa { get; } = provedor.CreateProtector("acesso.etapa");
    public IDataProtector Segredo { get; } = provedor.CreateProtector("acesso.totp");
}

public sealed record EtapaDoCodigo(long UsuarioId, long InstituicaoId, DateTimeOffset ExpiraEm);

public static class SegundoFator
{
    public const string CookieDaEtapa = "esclari.etapa";
    public const string Caminho = "/api/auth";
    public const string CodigoInvalido = "Código inválido.";
    public const string EntradaExpirada = "Sua entrada expirou. Entre de novo.";
    public const string FormatoDoCodigo = "Informe os 6 dígitos do aplicativo ou um código de recuperação.";
    public const string SenhaIncorreta = "A senha está incorreta.";
    public const string CodigoNaoConfere = "Código inválido. Confira o horário do celular e tente de novo.";
    public const string JaAtivo = "A verificação em 2 etapas já está ativa.";
    public static readonly TimeSpan DuracaoDaEtapa = TimeSpan.FromMinutes(5);

    public static bool FormatoValido(string? codigo) =>
        codigo is not null && ((codigo.Trim() is { Length: Totp.Digitos } d && d.All(char.IsAsciiDigit)) || CodigoRecuperacao.Formato(codigo));

    static CookieOptions Opcoes() => new() { HttpOnly = true, Path = Caminho, SameSite = SameSiteMode.Strict, Secure = true, MaxAge = DuracaoDaEtapa, IsEssential = true };

    public static void GravarEtapa(HttpContext ctx, ProtecaoDoAcesso protecao, EtapaDoCodigo etapa)
    {
        var texto = string.Join('|', etapa.UsuarioId, etapa.InstituicaoId, etapa.ExpiraEm.ToUnixTimeSeconds());
        ctx.Response.Cookies.Append(CookieDaEtapa, protecao.Etapa.Protect(texto), Opcoes());
    }

    public static EtapaDoCodigo? LerEtapa(HttpContext ctx, ProtecaoDoAcesso protecao, DateTimeOffset agora)
    {
        if (!ctx.Request.Cookies.TryGetValue(CookieDaEtapa, out var valor)) return null;
        try
        {
            var p = protecao.Etapa.Unprotect(valor).Split('|');
            var etapa = new EtapaDoCodigo(long.Parse(p[0], CultureInfo.InvariantCulture), long.Parse(p[1], CultureInfo.InvariantCulture), DateTimeOffset.FromUnixTimeSeconds(long.Parse(p[2], CultureInfo.InvariantCulture)));
            return etapa.ExpiraEm > agora ? etapa : null;
        }
        catch (Exception e) when (e is System.Security.Cryptography.CryptographicException or FormatException or IndexOutOfRangeException) { return null; }
    }

    public static void ApagarEtapa(HttpContext ctx) => ctx.Response.Cookies.Delete(CookieDaEtapa, new CookieOptions { Path = Caminho });

    public static async Task<bool> Conferir(EsclariDb db, ProtecaoDoAcesso protecao, Usuario u, string? codigo, DateTimeOffset agora, CancellationToken ct)
    {
        if (!FormatoValido(codigo) || u.TotpSegredo is null) return false;
        var limpo = codigo!.Trim();
        if (limpo.Length != Totp.Digitos)
        {
            var hash = CodigoRecuperacao.HashDe(limpo);
            return await db.CodigosRecuperacao.Where(c => c.UsuarioId == u.Id && c.Hash == hash && c.UsadoEm == null)
                .ExecuteUpdateAsync(s => s.SetProperty(c => c.UsadoEm, agora.UtcDateTime), ct) == 1;
        }
        if (Totp.Verificar(protecao.Segredo.Unprotect(u.TotpSegredo), limpo, agora, u.TotpUltimoPasso) is not { } passo) return false;
        return await db.Usuarios.Where(x => x.Id == u.Id && (x.TotpUltimoPasso == null || x.TotpUltimoPasso < passo))
            .ExecuteUpdateAsync(s => s.SetProperty(x => x.TotpUltimoPasso, passo), ct) == 1;
    }
}
