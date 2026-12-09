using System.Net;
using System.Net.Http.Json;
using Microsoft.EntityFrameworkCore;
using Esclari.Api.Dados;
using Esclari.Api.Tests.Infra;

namespace Esclari.Api.Tests;

public class LoginTests(EsclariFactory f) : IClassFixture<EsclariFactory>
{
    [Fact]
    public async Task Login_valido_200_com_tipo_e_permissoes()
    {
        var i = await f.Instituicao(nome: "Univag");
        var cpf = Semente.NovoCpf();
        var u = await f.Usuario(i, [Papeis.Aluno], cpf: cpf);
        var gestor = await f.Usuario(i, [Papeis.Administrador]);
        var comMascara = $"{cpf[..3]}.{cpf[3..6]}.{cpf[6..9]}-{cpf[9..]}";

        var r = await f.Cliente().Login(i.Slug, comMascara);

        Assert.Equal(HttpStatusCode.OK, r.StatusCode);
        var j = await r.Json();
        Assert.Equal(u.Id, j.GetProperty("id").GetInt64());
        Assert.Equal(u.Nome, j.GetProperty("nome").GetString());
        Assert.Equal((await f.TipoId(i, TipoDeUsuario.Aluno), "Aluno"), (j.GetProperty("tipo").GetProperty("id").GetInt64(), j.GetProperty("tipo").GetProperty("nome").GetString()));
        Assert.Equal(["assistente.usar"], j.GetProperty("permissoes").EnumerateArray().Select(p => p.GetString()));
        Assert.False(j.TryGetProperty("papeis", out _));
        Assert.False(j.GetProperty("deveTrocarSenha").GetBoolean());
        Assert.Equal(i.Slug, j.GetProperty("instituicao").GetProperty("slug").GetString());
        Assert.Equal("Univag", j.GetProperty("instituicao").GetProperty("nome").GetString());

        var cliente = f.Cliente();
        var login = await (await cliente.Login(i.Slug, gestor.Cpf.Valor)).Json();
        var me = await (await cliente.GetAsync("/api/auth/me")).Json();
        Assert.Equal(me.GetProperty("tipo").ToString(), login.GetProperty("tipo").ToString());
        Assert.Equal(me.GetProperty("permissoes").ToString(), login.GetProperty("permissoes").ToString());
        Assert.False(login.TryGetProperty("papeis", out _));
    }
[Fact]
    public async Task Login_com_cpf_123_456_789_09()
    {
        var i = await f.Instituicao();
        await f.Usuario(i, [Papeis.Aluno], cpf: "12345678909");
        Assert.Equal(HttpStatusCode.OK, (await f.Cliente().Login(i.Slug, "123.456.789-09")).StatusCode);
    }

    [Fact]
    public async Task Cpf_invalido_400_sem_consultar_senha()
    {
        var i = await f.Instituicao();
        var cpf = Semente.NovoCpf();
        await f.Usuario(i, [Papeis.Aluno], cpf: cpf);
        var dvErrado = cpf[..10] + (char)('0' + (cpf[10] - '0' + 1) % 10);

        foreach (var invalido in new[] { cpf[..10], cpf + "1", dvErrado })
        {
            var antes = f.Hasher.Verificacoes;
            var r = await f.Cliente().Login(i.Slug, invalido);
            Assert.Equal(HttpStatusCode.BadRequest, r.StatusCode);
            Assert.Equal("CPF inválido.", (await r.Json()).GetProperty("detail").GetString());
            Assert.Equal(antes, f.Hasher.Verificacoes);
        }

        var semSenha = f.Hasher.Verificacoes;
        var vazia = await f.Cliente().Login(i.Slug, cpf, "");
        Assert.Equal(HttpStatusCode.BadRequest, vazia.StatusCode);
        Assert.Equal("Informe a senha.", (await vazia.Json()).GetProperty("detail").GetString());
        Assert.Equal(semSenha, f.Hasher.Verificacoes);
    }

    [Fact]
    public async Task Tres_falhas_mesmo_401()
    {
        var i = await f.Instituicao();
        var u = await f.Usuario(i, [Papeis.Aluno]);
        var inativa = await f.Instituicao();
        var daInativa = await f.Usuario(inativa, [Papeis.Aluno]);
        await f.Db(null, db => db.Instituicoes.Where(x => x.Id == inativa.Id).ExecuteUpdateAsync(s => s.SetProperty(x => x.Ativa, false)));

        var respostas = new[]
        {
            await f.Cliente().Login("instituicao-inexistente", u.Cpf.Valor),
            await f.Cliente().Login(inativa.Slug, daInativa.Cpf.Valor),
            await f.Cliente().Login(i.Slug, Semente.NovoCpf()),
            await f.Cliente().Login(i.Slug, u.Cpf.Valor, "senha-errada-1"),
        };

        foreach (var r in respostas)
        {
            Assert.Equal(HttpStatusCode.Unauthorized, r.StatusCode);
            Assert.Equal("CPF ou senha inválidos.", (await r.Json()).GetProperty("detail").GetString());
        }
    }

    [Fact]
    public async Task Conta_desativada_ou_sem_senha_401_sem_cookie()
    {
        var i = await f.Instituicao();
        var desativada = await f.Usuario(i, [Papeis.Aluno]);
        await f.Db(i.Id, db => db.Usuarios.Where(u => u.Id == desativada.Id).ExecuteUpdateAsync(s => s.SetProperty(u => u.Ativo, false)));
        var semSenha = await f.Usuario(i, [Papeis.Aluno], senha: null);

        foreach (var cpf in new[] { desativada.Cpf.Valor, semSenha.Cpf.Valor })
        {
            var r = await f.Cliente().Login(i.Slug, cpf);
            Assert.Equal(HttpStatusCode.Unauthorized, r.StatusCode);
            Assert.Equal("CPF ou senha inválidos.", (await r.Json()).GetProperty("detail").GetString());
            Assert.False(r.Headers.Contains("Set-Cookie"));
        }
    }

    async Task<Setor> SetorDeCurso(Instituicao i)
    {
        var curso = await f.Db(i.Id, async db => { var c = Curso.Criar("ADS " + Guid.NewGuid().ToString("N")[..4]); db.Cursos.Add(c); await db.SaveChangesAsync(); return c; });
        return await f.Lideranca(i, curso, 3, "Líderes " + curso.Nome);
    }

    static readonly string[] VerTudo = [Funcoes.ChamadosVerTodos, Funcoes.IndicadoresVer];

    static async Task<bool> SoLideranca(HttpResponseMessage r)
    {
        Assert.Equal(HttpStatusCode.OK, r.StatusCode);
        return (await r.Json()).GetProperty("soLideranca").GetBoolean();
    }

    [Fact]
    public async Task So_lideranca_no_login_e_no_me_segue_as_funcoes_e_os_setores()
    {
        var i = await f.Instituicao();
        var turma = await SetorDeCurso(i);
        var comum = await f.Setor(i, "Financeiro");
        var gestor = await f.Usuario(i, [Papeis.Administrador]);
        var aluno = await f.Usuario(i, [Papeis.Aluno]);
        var atendente = await f.Atendente(i, comum);
        var coordenadorDeTurma = await f.ComFuncoes(i, VerTudo, null, turma);
        var comConhecimento = await f.ComFuncoes(i, [.. VerTudo, Funcoes.ConhecimentoGerenciar], null, turma);
        var comSetorComum = await f.ComFuncoes(i, VerTudo, null, turma, comum);

        var casos = new (string Quem, Usuario U, bool Esperado)[]
        {
            ("gestor", gestor, false), ("aluno", aluno, false), ("atendente de setor comum", atendente.Usuario, false),
            ("só turma, sem conhecimento", coordenadorDeTurma.Usuario, true), ("turma com conhecimento.gerenciar", comConhecimento.Usuario, false),
            ("turma e setor comum", comSetorComum.Usuario, false),
        };
        foreach (var (quem, u, esperado) in casos)
        {
            var cliente = f.Cliente();
            Assert.True(esperado == await SoLideranca(await cliente.Login(i.Slug, u.Cpf.Valor)), $"login: {quem}");
            Assert.True(esperado == await SoLideranca(await cliente.GetAsync("/api/auth/me")), $"me: {quem}");
        }
    }

    string Codigo(string segredo) => Totp.Codigo(segredo, Totp.PassoDe(f.Relogio.GetUtcNow()));

    async Task<string> AtivarDoisFatores(Instituicao i, Usuario u)
    {
        var c = await f.Entrar(i, u);
        var segredo = (await (await c.PostAsync("/api/auth/2fa/segredo", null)).Json()).GetProperty("segredo").GetString()!;
        var r = await c.PostAsJsonAsync("/api/auth/2fa", new { senha = Semente.Senha, segredo, codigo = Codigo(segredo) });
        Assert.Equal(HttpStatusCode.OK, r.StatusCode);
        f.Relogio.Advance(TimeSpan.FromSeconds(Totp.Passo));
        return segredo;
    }

    [Fact]
    public async Task So_lideranca_tambem_vem_na_entrada_com_codigo_de_2_etapas()
    {
        var i = await f.Instituicao();
        var turma = await SetorDeCurso(i);
        var gestor = await f.Usuario(i, [Papeis.Administrador]);
        var coordenadorDeTurma = (await f.ComFuncoes(i, VerTudo, null, turma)).Usuario;

        foreach (var (u, esperado) in new[] { (gestor, false), (coordenadorDeTurma, true) })
        {
            var segredo = await AtivarDoisFatores(i, u);
            var cliente = f.Cliente();
            Assert.Equal("""{"etapa":"CODIGO"}""", await (await cliente.Login(i.Slug, u.Cpf.Valor)).Content.ReadAsStringAsync());

            var entrou = await cliente.PostAsJsonAsync("/api/auth/codigo", new { codigo = Codigo(segredo) });

            Assert.Equal(esperado, await SoLideranca(entrou));
        }
    }
}
