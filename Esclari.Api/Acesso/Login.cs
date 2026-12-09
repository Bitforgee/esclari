using System.Security.Claims;
using Mediator;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Esclari.Api.Dados;

namespace Esclari.Api.Acesso;

public sealed record ResultadoLogin(ClaimsPrincipal? Principal, IResult Resposta);

public sealed record RespostaPedeCodigo(EtapaDoCodigo Etapa, ProtecaoDoAcesso Protecao) : IResult
{
    public Task ExecuteAsync(HttpContext ctx)
    {
        SegundoFator.GravarEtapa(ctx, Protecao, Etapa);
        return Results.Ok(new Login.PedeCodigo("CODIGO")).ExecuteAsync(ctx);
    }
}

public sealed record Login(Login.Entrada Corpo) : IRequest<ResultadoLogin>
{
    public sealed record Entrada(string? Instituicao, string? Cpf, string? Senha);

    public sealed record PedeCodigo(string Etapa);

    public sealed record Resposta(long Id, string Nome, Resposta.DoTipo Tipo, IReadOnlyList<string> Permissoes, bool DeveTrocarSenha, Resposta.DaInstituicao Instituicao, bool DoisFatores, bool SoLideranca)
    {
        public static async Task<Resposta> De(EsclariDb db, Usuario u, Instituicao i) =>
            new(u.Id, u.Nome, new DoTipo(u.TipoUsuarioId, u.Tipo!.Nome), u.FuncoesEfetivas(), u.DeveTrocarSenha, new DaInstituicao(i.Slug, i.Nome), u.DoisFatores, await db.SoLideranca(u));

        public sealed record DoTipo(long Id, string Nome);

        public sealed record DaInstituicao(string Slug, string Nome);
    }

    public static void Mapear(RouteGroupBuilder g) =>
        g.MapPost("/auth/login", async (Login.Entrada i, HttpContext ctx, IMediator m) =>
        {
            var e = await m.Send(new Login(i));
            if (e.Principal is { } p) await ctx.SignInAsync(CookieAuthenticationDefaults.AuthenticationScheme, p);
            return e.Resposta;
        }).AllowAnonymous().RequireRateLimiting("auth");
}

public sealed class LoginHandler(EsclariDb db, IPasswordHasher<Usuario> hasher, TimeProvider relogio, ProtecaoDoAcesso protecao) : IRequestHandler<Login, ResultadoLogin>
{
    const string CredenciaisInvalidas = "CPF ou senha inválidos.";

    static readonly string HashFicticio = new PasswordHasher<Usuario>().HashPassword(Usuario.Criar(Cpf.Ler(""), "", ""), "senha-ficticia");

    public async ValueTask<ResultadoLogin> Handle(Login m, CancellationToken ct)
    {
        var i = m.Corpo;
        var cpf = Cpf.Tentar(i.Cpf);
        if (cpf is null) return new(null, Problemas.Invalido("CPF inválido.", "cpf"));
        if (string.IsNullOrEmpty(i.Senha)) return new(null, Problemas.Invalido("Informe a senha.", "senha"));

        var instituicao = await db.Instituicoes.FirstOrDefaultAsync(x => x.Slug == i.Instituicao && x.Ativa);
        Usuario? u = null;
        if (instituicao is not null)
        {
            db.InstituicaoAtual = instituicao.Id;
            u = await db.Usuarios.ComTipo().FirstOrDefaultAsync(x => x.Cpf == cpf);
        }
        var podeEntrar = u is { Ativo: true, SenhaHash: not null };
        var confere = hasher.VerifyHashedPassword(u ?? Usuario.Criar(Cpf.Ler(""), "", ""), podeEntrar ? u!.SenhaHash! : HashFicticio, i.Senha) != PasswordVerificationResult.Failed;
        if (!podeEntrar || !confere) return new(null, Problemas.Erro(401, CredenciaisInvalidas));

        var agora = relogio.GetUtcNow();
        if (u!.DoisFatores) return new(null, new RespostaPedeCodigo(new(u.Id, u.InstituicaoId, agora + SegundoFator.DuracaoDaEtapa), protecao));
        return new(CookieDeSessao.Principal(u, agora), Results.Ok(await Login.Resposta.De(db, u, instituicao!)));
    }
}
