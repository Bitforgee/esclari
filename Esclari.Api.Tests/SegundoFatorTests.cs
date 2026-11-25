using System.Net;
using System.Net.Http.Json;
using System.Security.Claims;
using System.Text.RegularExpressions;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;
using Esclari.Api.Dados;
using Esclari.Api.Tests.Infra;

namespace Esclari.Api.Tests;

public class SegundoFatorTests(EsclariFactory f) : IClassFixture<EsclariFactory>
{
    record Conta(Instituicao I, Usuario U, HttpClient Cliente, string Segredo, string[] Codigos);

    string Codigo(string segredo, int deslocamento = 0) => Totp.Codigo(segredo, Totp.PassoDe(f.Relogio.GetUtcNow()) + deslocamento);

    void ProximoPasso() => f.Relogio.Advance(TimeSpan.FromSeconds(Totp.Passo));

    static Task<HttpResponseMessage> Excluir(HttpClient c, string url, object corpo) =>
        c.SendAsync(new HttpRequestMessage(HttpMethod.Delete, url) { Content = JsonContent.Create(corpo) });

    static async Task<string> Campo(HttpResponseMessage r, string campo) => (await r.Json()).GetProperty("errors").GetProperty(campo)[0].GetString()!;

    async Task<Conta> ComDoisFatores(string[]? papeis = null, Instituicao? instituicao = null)
    {
        var i = instituicao ?? await f.Instituicao();
        var u = await f.Usuario(i, papeis ?? [Papeis.Aluno]);
        var c = await f.Entrar(i, u);
        var segredo = (await (await c.PostAsync("/api/auth/2fa/segredo", null)).Json()).GetProperty("segredo").GetString()!;
        var r = await c.PostAsJsonAsync("/api/auth/2fa", new { senha = Semente.Senha, segredo, codigo = Codigo(segredo) });
        Assert.Equal(HttpStatusCode.OK, r.StatusCode);
        var codigos = (await r.Json()).GetProperty("codigosDeRecuperacao").EnumerateArray().Select(x => x.GetString()!).ToArray();
        ProximoPasso();
        return new(i, u, c, segredo, codigos);
    }

    async Task<(HttpClient Cliente, HttpResponseMessage Resposta)> EntrarSemCodigo(Conta c)
    {
        var cliente = f.Cliente();
        return (cliente, await cliente.Login(c.I.Slug, c.U.Cpf.Valor));
    }

    async Task<int> Versao(Instituicao i, Usuario u) => (await f.Db(i.Id, db => db.Usuarios.SingleAsync(x => x.Id == u.Id))).VersaoSessao;

    Task<Usuario> Recarregar(Conta c) => f.Db(c.I.Id, db => db.Usuarios.SingleAsync(u => u.Id == c.U.Id));

    HttpClient ComCookie(AuthenticationTicket ticket)
    {
        var opcoes = f.Services.GetRequiredService<IOptionsMonitor<CookieAuthenticationOptions>>().Get(CookieAuthenticationDefaults.AuthenticationScheme);
        var cliente = f.Cliente();
        cliente.DefaultRequestHeaders.Add("Cookie", $"esclari.auth={opcoes.TicketDataFormat.Protect(ticket)}");
        return cliente;
    }

    AuthenticationTicket Bilhete(Usuario u, params Claim[] extras)
    {
        var agora = f.Relogio.GetUtcNow();
        var claims = new[] { new Claim("sub", u.Id.ToString()), new Claim("instituicao_id", u.InstituicaoId.ToString()) }.Concat(extras);
        return new(new ClaimsPrincipal(new ClaimsIdentity(claims, CookieAuthenticationDefaults.AuthenticationScheme)),
            new AuthenticationProperties { IssuedUtc = agora, ExpiresUtc = agora.AddHours(1) }, CookieAuthenticationDefaults.AuthenticationScheme);
    }

    [Fact]
    public async Task Sessao_cai_com_1h_sem_uso()
    {
        var aluno = await f.AlunoLogado();

        f.Relogio.Advance(TimeSpan.FromMinutes(59));
        Assert.Equal(HttpStatusCode.OK, (await aluno.Cliente.GetAsync("/api/auth/me")).StatusCode);
        f.Relogio.Advance(TimeSpan.FromMinutes(61));

        Assert.Equal(HttpStatusCode.Unauthorized, (await aluno.Cliente.GetAsync("/api/auth/me")).StatusCode);
    }

    [Fact]
    public async Task Sessao_em_uso_cai_8h_depois_do_login()
    {
        var aluno = await f.AlunoLogado();

        for (var i = 1; i <= 9; i++)
        {
            f.Relogio.Advance(TimeSpan.FromMinutes(50));
            Assert.Equal(HttpStatusCode.OK, (await aluno.Cliente.GetAsync("/api/auth/me")).StatusCode);
        }
        f.Relogio.Advance(TimeSpan.FromMinutes(50));

        var r = await aluno.Cliente.GetAsync("/api/auth/me");

        Assert.Equal(HttpStatusCode.Unauthorized, r.StatusCode);
        Assert.Contains(r.Headers.GetValues("Set-Cookie"), x => x.StartsWith("esclari.auth=;"));
    }

    [Fact]
    public async Task Cookie_sem_inicio_ou_sem_versao_401_e_completo_200()
    {
        var aluno = await f.AlunoLogado();
        var agora = f.Relogio.GetUtcNow().ToUnixTimeSeconds().ToString();
        var versao = (await Versao(aluno.Instituicao, aluno.Usuario)).ToString();

        var completo = ComCookie(Bilhete(aluno.Usuario, new Claim("inicio", agora), new Claim("versao", versao)));
        var semInicio = ComCookie(Bilhete(aluno.Usuario, new Claim("versao", versao)));
        var semVersao = ComCookie(Bilhete(aluno.Usuario, new Claim("inicio", agora)));

        Assert.Equal(HttpStatusCode.OK, (await completo.GetAsync("/api/auth/me")).StatusCode);
        foreach (var c in new[] { semInicio, semVersao })
        {
            var r = await c.GetAsync("/api/auth/me");
            Assert.Equal(HttpStatusCode.Unauthorized, r.StatusCode);
            Assert.Contains(r.Headers.GetValues("Set-Cookie"), x => x.StartsWith("esclari.auth=;"));
        }
    }

    [Fact]
    public async Task Versao_da_sessao_diferente_401()
    {
        var aluno = await f.AlunoLogado();
        Assert.Equal(HttpStatusCode.OK, (await aluno.Cliente.GetAsync("/api/auth/me")).StatusCode);

        await f.Db(aluno.Instituicao.Id, db => db.Usuarios.Where(u => u.Id == aluno.Usuario.Id).ExecuteUpdateAsync(s => s.SetProperty(u => u.VersaoSessao, u => u.VersaoSessao + 1)));

        Assert.Equal(HttpStatusCode.Unauthorized, (await aluno.Cliente.GetAsync("/api/auth/me")).StatusCode);
    }

    [Fact]
    public async Task Segredo_200_com_uri_do_aplicativo_e_nada_gravado()
    {
        var aluno = await f.AlunoLogado();

        var r = await aluno.Cliente.PostAsync("/api/auth/2fa/segredo", null);

        Assert.Equal(HttpStatusCode.OK, r.StatusCode);
        var j = await r.Json();
        var segredo = j.GetProperty("segredo").GetString()!;
        Assert.Matches("^[A-Z2-7]{32}$", segredo);
        Assert.Equal($"otpauth://totp/Esclari:{aluno.Usuario.Cpf.Mascarado}?secret={segredo}&issuer=Esclari", j.GetProperty("uri").GetString());
        var u = await f.Db(aluno.Instituicao.Id, db => db.Usuarios.SingleAsync(x => x.Id == aluno.Usuario.Id));
        Assert.Null(u.TotpSegredo);
    }

    [Fact]
    public async Task Ativar_grava_segredo_protegido_e_devolve_10_codigos_em_hash()
    {
        var c = await ComDoisFatores();

        Assert.Equal(10, c.Codigos.Distinct().Count());
        Assert.All(c.Codigos, x => Assert.Matches("^[a-z0-9]{4}-[a-z0-9]{4}$", x));
        var u = await Recarregar(c);
        Assert.NotNull(u.TotpSegredo);
        Assert.DoesNotContain(c.Segredo, u.TotpSegredo);
        Assert.NotNull(u.TotpUltimoPasso);
        var hashes = await f.Db(c.I.Id, db => db.CodigosRecuperacao.Where(x => x.UsuarioId == c.U.Id).Select(x => x.Hash).ToListAsync());
        Assert.Equal(c.Codigos.Select(x => Tokens.Hash(x.Replace("-", ""))).Order(), hashes.Order());
        Assert.True((await (await c.Cliente.GetAsync("/api/auth/me")).Json()).GetProperty("doisFatores").GetBoolean());
    }

    [Fact]
    public async Task Ativar_de_novo_409()
    {
        var c = await ComDoisFatores();

        var segredo = await c.Cliente.PostAsync("/api/auth/2fa/segredo", null);
        var ativar = await c.Cliente.PostAsJsonAsync("/api/auth/2fa", new { senha = Semente.Senha, segredo = c.Segredo, codigo = Codigo(c.Segredo) });

        Assert.Equal([HttpStatusCode.Conflict, HttpStatusCode.Conflict], [segredo.StatusCode, ativar.StatusCode]);
        Assert.Equal("A verificação em 2 etapas já está ativa.", (await segredo.Json()).GetProperty("detail").GetString());
    }

    [Fact]
    public async Task Ativar_com_senha_ou_codigo_errados_400_e_nao_grava()
    {
        var aluno = await f.AlunoLogado();
        var segredo = Totp.NovoSegredo();

        var senha = await aluno.Cliente.PostAsJsonAsync("/api/auth/2fa", new { senha = "errada-errada", segredo, codigo = Codigo(segredo) });
        var codigo = await aluno.Cliente.PostAsJsonAsync("/api/auth/2fa", new { senha = Semente.Senha, segredo, codigo = Codigo(segredo, 5) });
        var semSegredo = await aluno.Cliente.PostAsJsonAsync("/api/auth/2fa", new { senha = Semente.Senha, segredo = "ABC", codigo = "123456" });

        Assert.Equal([HttpStatusCode.BadRequest, HttpStatusCode.BadRequest, HttpStatusCode.BadRequest], [senha.StatusCode, codigo.StatusCode, semSegredo.StatusCode]);
        Assert.Equal("A senha está incorreta.", await Campo(senha, "senha"));
        Assert.Equal("Código inválido. Confira o horário do celular e tente de novo.", await Campo(codigo, "codigo"));
        var u = await f.Db(aluno.Instituicao.Id, db => db.Usuarios.SingleAsync(x => x.Id == aluno.Usuario.Id));
        Assert.Null(u.TotpSegredo);
        Assert.Equal(0, await f.Db(aluno.Instituicao.Id, db => db.CodigosRecuperacao.CountAsync()));
    }

    [Fact]
    public async Task Desativar_com_codigo_de_recuperacao_204_apaga_tudo_e_mantem_a_sessao()
    {
        var c = await ComDoisFatores();
        var antes = await Versao(c.I, c.U);

        var r = await Excluir(c.Cliente, "/api/auth/2fa", new { senha = Semente.Senha, codigo = c.Codigos[0] });

        Assert.Equal(HttpStatusCode.NoContent, r.StatusCode);
        var u = await Recarregar(c);
        Assert.Equal((null, null, antes + 1), (u.TotpSegredo, u.TotpUltimoPasso, u.VersaoSessao));
        Assert.Equal(0, await f.Db(c.I.Id, db => db.CodigosRecuperacao.CountAsync(x => x.UsuarioId == c.U.Id)));
        var me = await c.Cliente.GetAsync("/api/auth/me");
        Assert.Equal(HttpStatusCode.OK, me.StatusCode);
        Assert.False((await me.Json()).GetProperty("doisFatores").GetBoolean());
    }

    [Fact]
    public async Task Desativar_com_senha_ou_codigo_errados_400_e_mantem()
    {
        var c = await ComDoisFatores();

        var senha = await Excluir(c.Cliente, "/api/auth/2fa", new { senha = "errada-errada", codigo = Codigo(c.Segredo) });
        var codigo = await Excluir(c.Cliente, "/api/auth/2fa", new { senha = Semente.Senha, codigo = "000000" });

        Assert.Equal([HttpStatusCode.BadRequest, HttpStatusCode.BadRequest], [senha.StatusCode, codigo.StatusCode]);
        Assert.Equal("A senha está incorreta.", await Campo(senha, "senha"));
        Assert.Equal("Código inválido. Confira o horário do celular e tente de novo.", await Campo(codigo, "codigo"));
        Assert.True((await Recarregar(c)).DoisFatores);
    }

    [Fact]
    public async Task Login_com_2fa_so_pede_o_codigo_e_o_codigo_abre_a_sessao()
    {
        var c = await ComDoisFatores();

        var (cliente, r) = await EntrarSemCodigo(c);

        Assert.Equal(HttpStatusCode.OK, r.StatusCode);
        Assert.Equal("""{"etapa":"CODIGO"}""", await r.Content.ReadAsStringAsync());
        var etapa = Assert.Single(r.Headers.GetValues("Set-Cookie"), x => x.StartsWith("esclari.etapa="));
        Assert.Matches("(?i)httponly", etapa);
        Assert.Matches("(?i)samesite=strict", etapa);
        Assert.Matches("(?i)path=/api/auth", etapa);
        Assert.DoesNotContain(r.Headers.GetValues("Set-Cookie"), x => x.StartsWith("esclari.auth="));
        Assert.Equal(HttpStatusCode.Unauthorized, (await cliente.GetAsync("/api/auth/me")).StatusCode);

        var entrou = await cliente.PostAsJsonAsync("/api/auth/codigo", new { codigo = Codigo(c.Segredo) });

        Assert.Equal(HttpStatusCode.OK, entrou.StatusCode);
        var j = await entrou.Json();
        Assert.Equal((c.U.Id, true), (j.GetProperty("id").GetInt64(), j.GetProperty("doisFatores").GetBoolean()));
        Assert.Contains(entrou.Headers.GetValues("Set-Cookie"), x => x.StartsWith("esclari.etapa=;"));
        Assert.Equal(HttpStatusCode.OK, (await cliente.GetAsync("/api/auth/me")).StatusCode);
    }

    [Fact]
    public async Task Login_com_senha_errada_continua_401_sem_revelar_o_2fa()
    {
        var c = await ComDoisFatores();

        var r = await f.Cliente().Login(c.I.Slug, c.U.Cpf.Valor, "senha-errada-1");

        Assert.Equal(HttpStatusCode.Unauthorized, r.StatusCode);
        Assert.DoesNotContain("etapa", await r.Content.ReadAsStringAsync());
    }

    [Fact]
    public async Task Mesmo_codigo_do_aplicativo_nao_vale_duas_vezes()
    {
        var c = await ComDoisFatores();
        var codigo = Codigo(c.Segredo);
        var (primeiro, _) = await EntrarSemCodigo(c);
        var (segundo, _) = await EntrarSemCodigo(c);

        var a = await primeiro.PostAsJsonAsync("/api/auth/codigo", new { codigo });
        var b = await segundo.PostAsJsonAsync("/api/auth/codigo", new { codigo });

        Assert.Equal([HttpStatusCode.OK, HttpStatusCode.Unauthorized], [a.StatusCode, b.StatusCode]);
        Assert.Equal("Código inválido.", (await b.Json()).GetProperty("detail").GetString());
    }

    [Fact]
    public async Task Codigo_de_recuperacao_entra_uma_vez_e_fica_com_usado_em()
    {
        var c = await ComDoisFatores();
        var (primeiro, _) = await EntrarSemCodigo(c);
        var (segundo, _) = await EntrarSemCodigo(c);

        var a = await primeiro.PostAsJsonAsync("/api/auth/codigo", new { codigo = c.Codigos[3] });
        var b = await segundo.PostAsJsonAsync("/api/auth/codigo", new { codigo = c.Codigos[3].ToUpperInvariant().Replace("-", "") });

        Assert.Equal([HttpStatusCode.OK, HttpStatusCode.Unauthorized], [a.StatusCode, b.StatusCode]);
        Assert.Equal("Código inválido.", (await b.Json()).GetProperty("detail").GetString());
        var usados = await f.Db(c.I.Id, db => db.CodigosRecuperacao.Where(x => x.UsuarioId == c.U.Id && x.UsadoEm != null).CountAsync());
        Assert.Equal(1, usados);
    }

    [Fact]
    public async Task Codigo_sem_etapa_vencida_ou_com_usuario_desativado_401_entrada_expirou()
    {
        var c = await ComDoisFatores();
        var (vencida, _) = await EntrarSemCodigo(c);
        var (desativado, _) = await EntrarSemCodigo(c);
        await f.Db(c.I.Id, db => db.Usuarios.Where(u => u.Id == c.U.Id).ExecuteUpdateAsync(s => s.SetProperty(u => u.Ativo, false)));
        var (anonimo, _) = (f.Cliente(), 0);

        var semEtapa = await anonimo.PostAsJsonAsync("/api/auth/codigo", new { codigo = Codigo(c.Segredo) });
        var comUsuarioDesativado = await desativado.PostAsJsonAsync("/api/auth/codigo", new { codigo = Codigo(c.Segredo) });
        await f.Db(c.I.Id, db => db.Usuarios.Where(u => u.Id == c.U.Id).ExecuteUpdateAsync(s => s.SetProperty(u => u.Ativo, true)));
        f.Relogio.Advance(TimeSpan.FromMinutes(6));
        var comEtapaVencida = await vencida.PostAsJsonAsync("/api/auth/codigo", new { codigo = Codigo(c.Segredo) });

        foreach (var r in new[] { semEtapa, comUsuarioDesativado, comEtapaVencida })
        {
            Assert.Equal(HttpStatusCode.Unauthorized, r.StatusCode);
            Assert.Equal("Sua entrada expirou. Entre de novo.", (await r.Json()).GetProperty("detail").GetString());
        }
    }

    [Theory]
    [InlineData("12345")]
    [InlineData("abc")]
    [InlineData("1234567")]
    [InlineData("")]
    public async Task Codigo_fora_do_formato_400(string codigo)
    {
        var c = await ComDoisFatores();
        var (cliente, _) = await EntrarSemCodigo(c);

        var r = await cliente.PostAsJsonAsync("/api/auth/codigo", new { codigo });

        Assert.Equal(HttpStatusCode.BadRequest, r.StatusCode);
        Assert.Equal("Informe os 6 dígitos do aplicativo ou um código de recuperação.", await Campo(r, "codigo"));
    }

    [Fact]
    public async Task Trocar_senha_com_2fa_exige_o_codigo()
    {
        var c = await ComDoisFatores();

        var sem = await c.Cliente.PostAsJsonAsync("/api/auth/senha", new { senhaAtual = Semente.Senha, novaSenha = "nova-senha-boa-1" });
        var errado = await c.Cliente.PostAsJsonAsync("/api/auth/senha", new { senhaAtual = Semente.Senha, novaSenha = "nova-senha-boa-1", codigo = "000000" });
        var certo = await c.Cliente.PostAsJsonAsync("/api/auth/senha", new { senhaAtual = Semente.Senha, novaSenha = "nova-senha-boa-1", codigo = Codigo(c.Segredo) });

        Assert.Equal([HttpStatusCode.BadRequest, HttpStatusCode.BadRequest, HttpStatusCode.NoContent], [sem.StatusCode, errado.StatusCode, certo.StatusCode]);
        Assert.Equal("Informe o código do aplicativo.", await Campo(sem, "codigo"));
        Assert.Equal("Informe o código do aplicativo.", await Campo(errado, "codigo"));
        Assert.Equal(HttpStatusCode.OK, (await c.Cliente.GetAsync("/api/auth/me")).StatusCode);
    }

    [Fact]
    public async Task Trocar_senha_derruba_as_outras_sessoes_e_mantem_a_atual()
    {
        var i = await f.Instituicao();
        var u = await f.Usuario(i, [Papeis.Aluno]);
        var atual = await f.Entrar(i, u);
        var outra = await f.Entrar(i, u);

        var r = await atual.PostAsJsonAsync("/api/auth/senha", new { senhaAtual = Semente.Senha, novaSenha = "nova-senha-boa-1" });

        Assert.Equal(HttpStatusCode.NoContent, r.StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await atual.GetAsync("/api/auth/me")).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await outra.GetAsync("/api/auth/me")).StatusCode);
    }

    [Fact]
    public async Task Definir_senha_com_2fa_exige_o_codigo_e_derruba_as_sessoes()
    {
        var c = await ComDoisFatores();
        var (token, registro) = TokenAcesso.Criar(c.I.Slug, c.U.Id, f.Relogio.GetUtcNow().UtcDateTime);
        await f.Db(c.I.Id, db => { db.Tokens.Add(registro); return db.SaveChangesAsync(); });

        var sem = await f.Cliente().PostAsJsonAsync("/api/auth/definir-senha", new { token, novaSenha = "nova-senha-boa-1" });
        var com = await f.Cliente().PostAsJsonAsync("/api/auth/definir-senha", new { token, novaSenha = "nova-senha-boa-1", codigo = c.Codigos[0] });

        Assert.Equal([HttpStatusCode.BadRequest, HttpStatusCode.NoContent], [sem.StatusCode, com.StatusCode]);
        Assert.Equal("Informe o código do aplicativo.", await Campo(sem, "codigo"));
        Assert.Equal(HttpStatusCode.Unauthorized, (await c.Cliente.GetAsync("/api/auth/me")).StatusCode);
    }

    [Fact]
    public async Task Gestor_redefine_o_2fa_e_o_usuario_entra_so_com_a_senha()
    {
        var c = await ComDoisFatores();
        var gestor = await f.Entrar(c.I, await f.Usuario(c.I, [Papeis.Administrador]));
        var antes = await Versao(c.I, c.U);

        var r = await gestor.PostAsync($"/api/admin/usuarios/{c.U.Id}/redefinir-2fa", null);

        Assert.Equal(HttpStatusCode.NoContent, r.StatusCode);
        var u = await Recarregar(c);
        Assert.Equal((null, antes + 1), (u.TotpSegredo, u.VersaoSessao));
        Assert.Equal(0, await f.Db(c.I.Id, db => db.CodigosRecuperacao.CountAsync(x => x.UsuarioId == c.U.Id)));
        Assert.Equal(HttpStatusCode.Unauthorized, (await c.Cliente.GetAsync("/api/auth/me")).StatusCode);
        var (cliente, login) = await EntrarSemCodigo(c);
        Assert.Equal(c.U.Id, (await login.Json()).GetProperty("id").GetInt64());
        Assert.Equal(HttpStatusCode.OK, (await cliente.GetAsync("/api/auth/me")).StatusCode);
    }

    [Fact]
    public async Task Redefinir_2fa_409_sem_2fa_403_sem_permissao_404_de_outra_instituicao()
    {
        var i = await f.Instituicao();
        var gestor = await f.Entrar(i, await f.Usuario(i, [Papeis.Administrador]));
        var semDoisFatores = await f.Usuario(i, [Papeis.Aluno]);
        var aluno = await f.Entrar(i, await f.Usuario(i, [Papeis.Aluno]));
        var outra = await ComDoisFatores();

        var sem = await gestor.PostAsync($"/api/admin/usuarios/{semDoisFatores.Id}/redefinir-2fa", null);
        var proibido = await aluno.PostAsync($"/api/admin/usuarios/{semDoisFatores.Id}/redefinir-2fa", null);
        var alheio = await gestor.PostAsync($"/api/admin/usuarios/{outra.U.Id}/redefinir-2fa", null);

        Assert.Equal([HttpStatusCode.Conflict, HttpStatusCode.Forbidden, HttpStatusCode.NotFound], [sem.StatusCode, proibido.StatusCode, alheio.StatusCode]);
        Assert.Equal("Este usuário não usa a verificação em 2 etapas.", (await sem.Json()).GetProperty("detail").GetString());
        Assert.True((await Recarregar(outra)).DoisFatores);
    }

    [Fact]
    public async Task Lista_de_usuarios_mostra_quem_usa_2fa()
    {
        var c = await ComDoisFatores();
        var gestor = await f.Entrar(c.I, await f.Usuario(c.I, [Papeis.Administrador]));

        var lista = await (await gestor.GetAsync("/api/admin/usuarios")).Json();

        var dele = lista.EnumerateArray().Single(x => x.GetProperty("id").GetInt64() == c.U.Id);
        Assert.True(dele.GetProperty("doisFatores").GetBoolean());
        Assert.Equal(1, lista.EnumerateArray().Count(x => x.GetProperty("doisFatores").GetBoolean()));
    }
}
