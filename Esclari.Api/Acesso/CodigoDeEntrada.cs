using Mediator;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.EntityFrameworkCore;
using Esclari.Api.Dados;

namespace Esclari.Api.Acesso;

public sealed record CodigoDeEntrada(CodigoDeEntrada.Entrada Corpo, EtapaDoCodigo? Etapa) : IRequest<ResultadoLogin>
{
    public sealed record Entrada(string? Codigo);

    public static void Mapear(RouteGroupBuilder g) =>
        g.MapPost("/auth/codigo", async (Entrada i, HttpContext ctx, IMediator m, ProtecaoDoAcesso protecao, TimeProvider relogio) =>
        {
            var r = await m.Send(new CodigoDeEntrada(i, SegundoFator.LerEtapa(ctx, protecao, relogio.GetUtcNow())));
            if (r.Principal is not { } principal) return r.Resposta;
            await ctx.SignInAsync(CookieAuthenticationDefaults.AuthenticationScheme, principal);
            SegundoFator.ApagarEtapa(ctx);
            return r.Resposta;
        }).AllowAnonymous().RequireRateLimiting("auth");
}

public sealed class CodigoDeEntradaHandler(EsclariDb db, TimeProvider relogio, ProtecaoDoAcesso protecao) : IRequestHandler<CodigoDeEntrada, ResultadoLogin>
{
    public async ValueTask<ResultadoLogin> Handle(CodigoDeEntrada m, CancellationToken ct)
    {
        var codigo = m.Corpo.Codigo?.Trim();
        if (!SegundoFator.FormatoValido(codigo)) return new(null, Problemas.Invalido(SegundoFator.FormatoDoCodigo, "codigo"));
        if (m.Etapa is not { } etapa) return new(null, Problemas.Erro(401, SegundoFator.EntradaExpirada));
        db.InstituicaoAtual = etapa.InstituicaoId;
        var u = await db.Usuarios.ComTipo().FirstOrDefaultAsync(x => x.Id == etapa.UsuarioId && x.Ativo, ct);
        var instituicao = await db.Instituicoes.FirstOrDefaultAsync(x => x.Id == etapa.InstituicaoId && x.Ativa, ct);
        if (u is not { DoisFatores: true } || instituicao is null) return new(null, Problemas.Erro(401, SegundoFator.EntradaExpirada));

        var agora = relogio.GetUtcNow();
        if (!await SegundoFator.Conferir(db, protecao, u, codigo, agora, ct)) return new(null, Problemas.Erro(401, SegundoFator.CodigoInvalido));
        return new(CookieDeSessao.Principal(u, agora), Results.Ok(await Login.Resposta.De(db, u, instituicao)));
    }
}
