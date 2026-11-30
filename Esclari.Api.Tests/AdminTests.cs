using System.Net;
using System.Net.Http.Json;
using System.Text;
using System.Text.RegularExpressions;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Esclari.Api.Administracao.Usuarios;
using Esclari.Api.Dados;
using Esclari.Api.Tests.Infra;
using static Esclari.Api.Dados.Chamados.EstadosChamado;

namespace Esclari.Api.Tests;

public static class Admin
{
    public static async Task<(Instituicao i, HttpClient admin)> Criar(EsclariFactory f)
    {
        var i = await f.Instituicao(nome: "Univag");
        return (i, await f.Entrar(i, await f.Usuario(i, [Papeis.Administrador])));
    }

    public static Task<HttpResponseMessage> Importar(this HttpClient c, string csv) =>
        c.PostAsync("/api/admin/matriculas/importacao", new MultipartFormDataContent
        {
            { new ByteArrayContent(Encoding.UTF8.GetBytes(csv)), "arquivo", "alunos.csv" },
        });
}

public class AdminTests(EsclariFactory f) : IClassFixture<EsclariFactory>
{
    [Fact]
    public async Task Sem_papel_admin_403()
    {
        var i = await f.Instituicao();
        var setor = await f.Db(i.Id, db => db.Setores.SingleAsync());
        var clientes = new[] { (await f.AlunoLogado(i)).Cliente, (await f.Atendente(i, setor)).Cliente };
        var rotas = f.Services.GetRequiredService<EndpointDataSource>().Endpoints.OfType<RouteEndpoint>()
            .Where(e => e.RoutePattern.RawText!.StartsWith("/api/admin/"))
            .SelectMany(e => e.Metadata.GetMetadata<HttpMethodMetadata>()!.HttpMethods.Select(m => (m, e.RoutePattern.RawText!)))
            .ToList();
        Assert.Equal(50, rotas.Count);

        foreach (var c in clientes)
            foreach (var (metodo, padrao) in rotas)
            {
                var url = Regex.Replace(padrao, @"\{[^}]+\}", setor.Id.ToString());
                var r = await c.SendAsync(new HttpRequestMessage(new HttpMethod(metodo), url) { Content = metodo == "GET" ? null : JsonContent.Create(new { nome = "Intruso", triagem = true }) });
                Assert.True(r.StatusCode == HttpStatusCode.Forbidden, $"{metodo} {padrao}: {(int)r.StatusCode}");
            }
        Assert.Equal(["Triagem"], await f.Db(i.Id, db => db.Setores.Select(s => s.Nome).ToListAsync()));
    }

    [Fact]
    public async Task Usuario_grava_uma_vez()
    {
        var (i, admin) = await Admin.Criar(f);
        var triagem = await f.Db(i.Id, db => db.Setores.SingleAsync());
        var financeiro = await f.Setor(i, "Financeiro");
        var secretaria = await f.Setor(i, "Secretaria");
        var cpf = Semente.NovoCpf();
        object Corpo(long tipoId, long[] setores) => new { cpf, nome = "Atendente Novo", email = $"{Guid.NewGuid():N}@univag.edu.br", tipoId, setores };
        Task<(string?, long[])> Gravado(long id) => f.Db(i.Id, async db => (
            (await db.Usuarios.Include(u => u.Tipo).SingleAsync(u => u.Id == id)).Tipo!.Sistema,
            (await db.AtendenteSetores.Where(a => a.UsuarioId == id).Select(a => a.SetorId).ToListAsync()).Order().ToArray()));

        f.Gravacoes.Zerar();
        var criado = await admin.PostAsJsonAsync("/api/admin/usuarios", Corpo(await f.TipoId(i, TipoDeUsuario.Atendente), [triagem.Id, financeiro.Id]));
        Assert.Equal(HttpStatusCode.Created, criado.StatusCode);
        Assert.Equal(1, f.Gravacoes.Total);
        var id = (await criado.Json()).GetProperty("id").GetInt64();
        var (sistema, setores) = await Gravado(id);
        Assert.Equal(TipoDeUsuario.Atendente, sistema);
        Assert.Equal(new[] { triagem.Id, financeiro.Id }.Order(), setores);

        f.Gravacoes.Zerar();
        var editado = await admin.PutAsJsonAsync($"/api/admin/usuarios/{id}", Corpo(await f.TipoId(i, TipoDeUsuario.Gestor), [financeiro.Id, secretaria.Id]));
        Assert.Equal(HttpStatusCode.OK, editado.StatusCode);
        Assert.Equal(1, f.Gravacoes.Total);
        (sistema, setores) = await Gravado(id);
        Assert.Equal(TipoDeUsuario.Gestor, sistema);
        Assert.Equal(new[] { financeiro.Id, secretaria.Id }.Order(), setores);
    }
}

public class ImportacaoTests(EsclariFactory f) : IClassFixture<EsclariFactory>
{
    const string Cabecalho = "cpf;nome;email;matricula;curso;semestre;situacao";

    [Fact]
    public async Task Csv_valido_cria_e_atualiza()
    {
        var (i, admin) = await Admin.Criar(f);
        var ads = await f.Db(i.Id, async db => { var c = Curso.Criar("ADS"); db.Cursos.Add(c); db.Cursos.Add(Curso.Criar("Direito")); await db.SaveChangesAsync(); return c; });
        var existente = await f.Usuario(i, [Papeis.Aluno], matricula: "2000000001");
        var (novo1, novo2) = (Semente.NovoCpf(), Semente.NovoCpf());
        var csv = $"""
            {Cabecalho}
            {existente.Cpf.Valor};Nome Novo;novo@aluno.com;2000000001;Direito;5;INATIVA
            {novo1};Bia;bia@aluno.com;2000000002;ADS;1;ATIVA
            {novo1};Bia;bia@aluno.com;2000000003;Direito;2;ATIVA
            {novo2};Caio;caio@aluno.com;2000000004;ADS;12;ATIVA

            """;

        var r = await admin.Importar(csv);

        Assert.Equal(HttpStatusCode.OK, r.StatusCode);
        var j = await r.Json();
        Assert.Equal((3, 1), (j.GetProperty("criados").GetInt32(), j.GetProperty("atualizados").GetInt32()));
        var alunos = await f.Db(i.Id, db => db.Usuarios.Include(u => u.Matriculas).ThenInclude(m => m.Curso).Where(u => u.Tipo!.Sistema == TipoDeUsuario.Aluno).ToListAsync());
        Assert.Equal(3, alunos.Count);
        var atualizado = alunos.Single(u => u.Cpf.Valor == existente.Cpf.Valor);
        Assert.Equal(("Nome Novo", "novo@aluno.com"), (atualizado.Nome, atualizado.Email));
        Assert.NotNull(atualizado.SenhaHash);
        var m = Assert.Single(atualizado.Matriculas);
        Assert.Equal(("Direito", 5, "INATIVA"), (m.Curso!.Nome, m.Semestre, m.Situacao));
        var bia = alunos.Single(u => u.Cpf.Valor == novo1);
        Assert.Null(bia.SenhaHash);
        Assert.Equal(["2000000002", "2000000003"], bia.Matriculas.Select(x => x.Numero).Order());
        Assert.Equal(ads.Id, alunos.Single(u => u.Cpf.Valor == novo2).Matriculas.Single().CursoId);
    }

    [Fact]
    public async Task Importacao_de_nove_colunas_grava_turno_e_modalidade_e_a_de_sete_nao_mexe()
    {
        var (i, admin) = await Admin.Criar(f);
        await f.Db(i.Id, async db => { db.Cursos.Add(Curso.Criar("ADS")); await db.SaveChangesAsync(); });
        var (cpf1, cpf2) = (Semente.NovoCpf(), Semente.NovoCpf());
        var completo = "cpf;nome;email;matricula;curso;semestre;situacao;turno;modalidade";

        var primeira = await admin.Importar($"{completo}\n{cpf1};Ana;ana@aluno.com;2000000010;ADS;2;ATIVA; noturno ;Semipresencial\n{cpf2};Bia;bia@aluno.com;2000000011;ADS;2;ATIVA;;\n");
        var antigo = await admin.Importar($"{Cabecalho}\n{cpf1};Ana;ana@aluno.com;2000000010;ADS;3;ATIVA\n");
        var invalida = await admin.Importar($"{completo}\n{cpf2};Bia;bia@aluno.com;2000000011;ADS;2;ATIVA;madrugada;\n");

        Assert.Equal(HttpStatusCode.OK, primeira.StatusCode);
        Assert.Equal(HttpStatusCode.OK, antigo.StatusCode);
        var matriculas = await f.Db(i.Id, db => db.Matriculas.Where(m => m.Numero.StartsWith("20000000")).OrderBy(m => m.Numero).ToListAsync());
        Assert.Equal([("2000000010", 3, "NOTURNO", "SEMIPRESENCIAL"), ("2000000011", 2, null, null)], matriculas.Select(m => (m.Numero, m.Semestre, m.Turno, m.Modalidade)));
        Assert.Equal(HttpStatusCode.BadRequest, invalida.StatusCode);
        Assert.Contains("turno deve ser", (await invalida.Json()).GetProperty("erros")[0].GetProperty("motivo").GetString());
        var segunda = await admin.Importar($"{completo}\n{cpf1};Ana;ana@aluno.com;2000000010;ADS;3;ATIVA;;\n");
        Assert.Equal(HttpStatusCode.OK, segunda.StatusCode);
        Assert.Equal((null, null), await f.Db(i.Id, async db => { var m = await db.Matriculas.SingleAsync(x => x.Numero == "2000000010"); return (m.Turno, m.Modalidade); }));
    }

    [Fact]
    public async Task Linha_invalida_nada_entra()
    {
        var (i, admin) = await Admin.Criar(f);
        await f.Db(i.Id, async db => { db.Cursos.Add(Curso.Criar("ADS")); await db.SaveChangesAsync(); });
        var dono = await f.Usuario(i, [Papeis.Aluno], matricula: "2000000099");
        var valida = $"{Semente.NovoCpf()};Ana;ana@aluno.com;2000000001;ADS;3;ATIVA";
        var semArquivo = await admin.PostAsync("/api/admin/matriculas/importacao", new MultipartFormDataContent { { new StringContent("x"), "outro" } });
        Assert.Equal(HttpStatusCode.BadRequest, semArquivo.StatusCode);
        Assert.True((await semArquivo.Json()).GetProperty("errors").TryGetProperty("arquivo", out _));
        var ruins = new (string linha, string motivo)[]
        {
            ("12345678900;Bia;bia@aluno.com;2000000002;ADS;3;ATIVA", "CPF inválido"),
            ($"{Semente.NovoCpf()};Bia;sem-arroba;2000000002;ADS;3;ATIVA", "e-mail inválido"),
            ($"{Semente.NovoCpf()};Bia;bia@aluno.com;2000000002;Medicina;3;ATIVA", "curso inexistente"),
            ($"{Semente.NovoCpf()};Bia;bia@aluno.com;2000000002;ADS;0;ATIVA", "semestre fora de 1 a 12"),
            ($"{Semente.NovoCpf()};Bia;bia@aluno.com;2000000002;ADS;13;ATIVA", "semestre fora de 1 a 12"),
            ($"{Semente.NovoCpf()};Bia;bia@aluno.com;2000000002;ADS;3;TRANCADA", "situação deve ser ATIVA ou INATIVA"),
            ($"{Semente.NovoCpf()};Bia;bia@aluno.com;2000000099;ADS;3;ATIVA", "matrícula já ligada a outro CPF"),
            ($"{Semente.NovoCpf()};Bia;{dono.Email};2000000002;ADS;3;ATIVA", "e-mail já usado por outro CPF"),
            ($"{Semente.NovoCpf()};;bia@aluno.com;2000000002;ADS;3;ATIVA", "nome vazio ou com mais de 200 caracteres"),
            ($"{Semente.NovoCpf()};{new string('n', 201)};bia@aluno.com;2000000002;ADS;3;ATIVA", "nome vazio ou com mais de 200 caracteres"),
            ($"{Semente.NovoCpf()};Bia;bia@aluno.com;;ADS;3;ATIVA", "matrícula vazia ou com mais de 20 caracteres"),
            ($"{Semente.NovoCpf()};Bia;bia@aluno.com;{new string('1', 21)};ADS;3;ATIVA", "matrícula vazia ou com mais de 20 caracteres"),
            ($"{Semente.NovoCpf()};Bia;bia@aluno.com;2000000002", "7 campos"),
        };
        var antes = await f.Db(i.Id, db => db.Usuarios.CountAsync());

        foreach (var (linha, motivo) in ruins)
        {
            var r = await admin.Importar($"{Cabecalho}\n{valida}\n{linha}\n");

            Assert.Equal(HttpStatusCode.BadRequest, r.StatusCode);
            var erro = Assert.Single((await r.Json()).GetProperty("erros").EnumerateArray());
            Assert.Equal(3, erro.GetProperty("linha").GetInt32());
            Assert.Contains(motivo, erro.GetProperty("motivo").GetString());
        }
        var conflitos = new (string linhas, string motivo)[]
        {
            ($"{Semente.NovoCpf()};Bia;bia@aluno.com;2000000005;ADS;3;ATIVA\n{Semente.NovoCpf()};Caio;caio@aluno.com;2000000005;ADS;3;ATIVA", "matrícula já ligada a outro CPF"),
            ($"{Semente.NovoCpf()};Bia;mesmo@aluno.com;2000000006;ADS;3;ATIVA\n{Semente.NovoCpf()};Caio;mesmo@aluno.com;2000000007;ADS;3;ATIVA", "e-mail já usado por outro CPF"),
        };
        foreach (var (linhas, motivo) in conflitos)
        {
            var r = await admin.Importar($"{Cabecalho}\n{linhas}\n");
            Assert.Equal(HttpStatusCode.BadRequest, r.StatusCode);
            var erro = Assert.Single((await r.Json()).GetProperty("erros").EnumerateArray());
            Assert.Equal(3, erro.GetProperty("linha").GetInt32());
            Assert.Contains(motivo, erro.GetProperty("motivo").GetString());
        }

        foreach (var arquivo in new[] { $"cpf;nome;email\n{valida}\n", "" })
        {
            var r = await admin.Importar(arquivo);
            Assert.Equal(HttpStatusCode.BadRequest, r.StatusCode);
            var erro = Assert.Single((await r.Json()).GetProperty("erros").EnumerateArray());
            Assert.Equal(1, erro.GetProperty("linha").GetInt32());
            Assert.Contains("cabeçalho", erro.GetProperty("motivo").GetString());
        }
        Assert.Equal(antes, await f.Db(i.Id, db => db.Usuarios.CountAsync()));
        Assert.Equal(["2000000099"], await f.Db(i.Id, db => db.Matriculas.Select(m => m.Numero).ToListAsync()));
        Assert.Equal(dono.Id, await f.Db(i.Id, db => db.Matriculas.Select(m => m.UsuarioId).SingleAsync()));

        var limite = await admin.Importar($"{Cabecalho}\n{Semente.NovoCpf()};{new string('n', 200)};limite@aluno.com;{new string('2', 20)};ADS;3;ATIVA\n");
        Assert.Equal(HttpStatusCode.OK, limite.StatusCode);
        Assert.Equal(1, (await limite.Json()).GetProperty("criados").GetInt32());
    }

    [Fact]
    public async Task Matricula_inativa_sai_das_novas_transferencias()
    {
        var (i, admin) = await Admin.Criar(f);
        var aluno = await f.AlunoLogado(i);
        var m = await f.Db(i.Id, db => db.Matriculas.Include(x => x.Curso).SingleAsync(x => x.UsuarioId == aluno.Usuario.Id));
        var antigo = (await (await aluno.Cliente.PostAsJsonAsync("/api/atendimento-direto", new { descricao = "antes" })).Json()).GetProperty("numero").GetString();

        var r = await admin.Importar($"{Cabecalho}\n{aluno.Usuario.Cpf.Valor};{aluno.Usuario.Nome};{aluno.Usuario.Email};{m.Numero};{m.Curso!.Nome};3;INATIVA\n");
        Assert.Equal(HttpStatusCode.OK, r.StatusCode);

        var id = await f.Db(i.Id, async db =>
        {
            var c = Esclari.Api.Dados.Conversas.Conversa.Iniciar(aluno.Usuario.Id, f.Relogio.GetUtcNow().UtcDateTime);
            c.Registrar(MensagemConversa.DoAluno("depois", [], c.CriadaEm));
            db.Conversas.Add(c);
            await db.SaveChangesAsync();
            return c.Id;
        });
        Assert.Equal(HttpStatusCode.BadRequest, (await aluno.Cliente.PostAsJsonAsync($"/api/conversas/{id}/transferir", new { matriculaId = m.Id })).StatusCode);
        Assert.Equal(m.Id, (await f.Db(i.Id, db => db.Chamados.SingleAsync(c => c.Numero == antigo))).MatriculaId);
    }
}

public class UsuarioAdminTests(EsclariFactory f) : IClassFixture<EsclariFactory>
{
    static object Corpo(string cpf, long tipoId, string? email = null, long[]? setores = null, string? senhaTemporaria = null) => new
    {
        cpf,
        nome = "Atendente Novo",
        email = email ?? $"{Guid.NewGuid():N}@univag.edu.br",
        senhaTemporaria,
        tipoId,
        setores = setores ?? [],
    };

    [Fact]
    public async Task Criar_com_e_sem_senha_temporaria()
    {
        var (i, admin) = await Admin.Criar(f);
        var triagem = await f.Db(i.Id, db => db.Setores.SingleAsync());

        var com = await admin.PostAsJsonAsync("/api/admin/usuarios", Corpo(Semente.NovoCpf(), await f.TipoId(i, TipoDeUsuario.Atendente), setores: [triagem.Id], senhaTemporaria: "12345678"));
        var sem = await admin.PostAsJsonAsync("/api/admin/usuarios", Corpo(Semente.NovoCpf(), await f.TipoId(i, TipoDeUsuario.Gestor)));

        Assert.Equal(HttpStatusCode.Created, com.StatusCode);
        Assert.Equal(HttpStatusCode.Created, sem.StatusCode);
        var (uCom, uSem) = (await Ler(i, com), await Ler(i, sem));
        Assert.True(uCom.Ativo && uCom.DeveTrocarSenha && uCom.SenhaHash is not null);
        Assert.True(uSem.Ativo && uSem.SenhaHash is null);
        Assert.Equal([triagem.Id], await f.Db(i.Id, db => db.AtendenteSetores.Where(a => a.UsuarioId == uCom.Id).Select(a => a.SetorId).ToListAsync()));
        var login = await f.Cliente().Login(i.Slug, uCom.Cpf.Valor, "12345678");
        Assert.True((await login.Json()).GetProperty("deveTrocarSenha").GetBoolean());
    }

    async Task<Usuario> Ler(Instituicao i, HttpResponseMessage r)
    {
        var id = (await r.Json()).GetProperty("id").GetInt64();
        return await f.Db(i.Id, db => db.Usuarios.SingleAsync(u => u.Id == id));
    }

    [Fact]
    public async Task Sem_tipo_ou_setor_400()
    {
        var (i, admin) = await Admin.Criar(f);
        var antes = await f.Db(i.Id, db => db.Usuarios.CountAsync());

        Assert.Equal(HttpStatusCode.BadRequest, (await admin.PostAsJsonAsync("/api/admin/usuarios", new { cpf = Semente.NovoCpf(), nome = "X", email = "x@x.com" })).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await admin.PostAsJsonAsync("/api/admin/usuarios", Corpo(Semente.NovoCpf(), await f.TipoId(i, TipoDeUsuario.Atendente), setores: []))).StatusCode);
        Assert.Equal(antes, await f.Db(i.Id, db => db.Usuarios.CountAsync()));
    }

    [Fact]
    public async Task Campos_invalidos_400()
    {
        var (i, admin) = await Admin.Criar(f);
        var triagem = await f.Db(i.Id, db => db.Setores.SingleAsync());
        var (gestor, atendente) = (await f.TipoId(i, TipoDeUsuario.Gestor), await f.TipoId(i, TipoDeUsuario.Atendente));
        var alvo = await f.Usuario(i, [Papeis.Aluno]);
        var antes = await f.Db(i.Id, db => db.Usuarios.CountAsync());
        var cpf = Semente.NovoCpf();
        var recusas = new (string campo, object corpo)[]
        {
            ("cpf", new { cpf = "12345678900", nome = "X", email = "x@x.com", tipoId = gestor }),
            ("nome", new { cpf, nome = " ", email = "x@x.com", tipoId = gestor }),
            ("nome", new { cpf, nome = new string('n', 201), email = "x@x.com", tipoId = gestor }),
            ("email", new { cpf, nome = "X", email = "sem-arroba", tipoId = gestor }),
            ("email", new { cpf, nome = "X", email = "", tipoId = gestor }),
            ("tipoId", new { cpf, nome = "X", email = "x@x.com", tipoId = 999999L }),
            ("setores", new { cpf, nome = "X", email = "x@x.com", tipoId = atendente, setores = new[] { 999999L } }),
            ("senhaTemporaria", new { cpf, nome = "X", email = "x@x.com", tipoId = gestor, senhaTemporaria = "1234567" }),
            ("senhaTemporaria", new { cpf, nome = "X", email = "x@x.com", tipoId = gestor, senhaTemporaria = new string('s', 129) }),
        };
        foreach (var (campo, corpo) in recusas)
        {
            var post = await admin.PostAsJsonAsync("/api/admin/usuarios", corpo);
            Assert.True(post.StatusCode == HttpStatusCode.BadRequest, $"POST {campo}: {(int)post.StatusCode}");
            Assert.True((await post.Json()).GetProperty("errors").TryGetProperty(campo, out _), $"POST {campo}");
            var put = await admin.PutAsJsonAsync($"/api/admin/usuarios/{alvo.Id}", corpo);
            Assert.True(put.StatusCode == HttpStatusCode.BadRequest, $"PUT {campo}: {(int)put.StatusCode}");
            Assert.True((await put.Json()).GetProperty("errors").TryGetProperty(campo, out _), $"PUT {campo}");
        }
        Assert.Equal(antes, await f.Db(i.Id, db => db.Usuarios.CountAsync()));
        Assert.Equal(HttpStatusCode.Created, (await admin.PostAsJsonAsync("/api/admin/usuarios",
            new { cpf, nome = "X", email = "x@x.com", tipoId = atendente, setores = new[] { triagem.Id }, senhaTemporaria = new string('s', 128) })).StatusCode);
    }

    [Fact]
    public async Task Cpf_ou_email_repetido_409()
    {
        var (i, admin) = await Admin.Criar(f);
        var demo = await f.Instituicao();
        var existente = await f.Usuario(i, [Papeis.Aluno]);
        var outroAluno = await f.Usuario(i, [Papeis.Aluno]);
        var deOutra = await f.Usuario(demo, [Papeis.Aluno]);
        var gestor = await f.TipoId(i, TipoDeUsuario.Gestor);
        var antes = await f.Db(i.Id, db => db.Usuarios.CountAsync());

        Assert.Equal(HttpStatusCode.Conflict, (await admin.PostAsJsonAsync("/api/admin/usuarios", Corpo(existente.Cpf.Valor, gestor))).StatusCode);
        Assert.Equal(HttpStatusCode.Conflict, (await admin.PostAsJsonAsync("/api/admin/usuarios", Corpo(Semente.NovoCpf(), gestor, existente.Email))).StatusCode);
        Assert.Equal(HttpStatusCode.Conflict, (await admin.PutAsJsonAsync($"/api/admin/usuarios/{outroAluno.Id}", Corpo(existente.Cpf.Valor, gestor, outroAluno.Email))).StatusCode);
        Assert.Equal(HttpStatusCode.Conflict, (await admin.PutAsJsonAsync($"/api/admin/usuarios/{outroAluno.Id}", Corpo(outroAluno.Cpf.Valor, gestor, existente.Email))).StatusCode);
        Assert.Equal(antes, await f.Db(i.Id, db => db.Usuarios.CountAsync()));
        Assert.Equal(HttpStatusCode.Created, (await admin.PostAsJsonAsync("/api/admin/usuarios", Corpo(deOutra.Cpf.Valor, gestor, deOutra.Email))).StatusCode);
    }

    [Fact]
    public async Task Senha_temporaria_obriga_troca()
    {
        var (i, admin) = await Admin.Criar(f);
        var aluno = await f.Usuario(i, [Papeis.Aluno]);

        var r = await admin.PutAsJsonAsync($"/api/admin/usuarios/{aluno.Id}", new { cpf = aluno.Cpf.Valor, nome = aluno.Nome, email = aluno.Email, tipoId = await f.TipoId(i, TipoDeUsuario.Aluno), senhaTemporaria = "temporaria-1" });

        Assert.Equal(HttpStatusCode.OK, r.StatusCode);
        Assert.True((await f.Db(i.Id, db => db.Usuarios.SingleAsync(u => u.Id == aluno.Id))).DeveTrocarSenha);
        Assert.Equal(HttpStatusCode.OK, (await f.Cliente().Login(i.Slug, aluno.Cpf.Valor, "temporaria-1")).StatusCode);
    }

    [Fact]
    public async Task Desativar_mantem_historico()
    {
        var b = await Balcao.Criar(f);
        var admin = await f.Entrar(b.Instituicao, await f.Usuario(b.Instituicao, [Papeis.Administrador]));
        var numero = await b.Chamado(Resolvido);
        var contar = () => f.Db(b.Instituicao.Id, async db => (await db.Conversas.CountAsync(), await db.Chamados.CountAsync(), await db.MensagensChamado.CountAsync(), await db.EventosChamado.CountAsync(), await db.MensagensConversa.CountAsync()));
        var antes = await contar();

        var r = await admin.PostAsJsonAsync($"/api/admin/usuarios/{b.Aluno.Usuario.Id}/desativar", new { });

        Assert.Equal(HttpStatusCode.OK, r.StatusCode);
        Assert.False((await f.Db(b.Instituicao.Id, db => db.Usuarios.SingleAsync(u => u.Id == b.Aluno.Usuario.Id))).Ativo);
        Assert.Equal(antes, await contar());
        Assert.Equal(b.Aluno.Usuario.Id, (await b.Ler(numero)).SolicitanteId);
    }

    [Fact]
    public async Task Desativar_atendente_devolve_chamados()
    {
        var b = await Balcao.Criar(f);
        var adminUsuario = await f.Usuario(b.Instituicao, [Papeis.Administrador]);
        var admin = await f.Entrar(b.Instituicao, adminUsuario);
        var em = await b.Chamado(EmAtendimento);
        var aguardando = await b.Chamado(AguardandoAluno);
        var resolvido = await b.Chamado(Resolvido);
        var fechado = await b.Chamado(Fechado);

        var r = await admin.PostAsJsonAsync($"/api/admin/usuarios/{b.A.Usuario.Id}/desativar", new { });

        Assert.Equal(HttpStatusCode.OK, r.StatusCode);
        foreach (var (numero, estado) in new[] { (em, Aberto), (aguardando, Aberto), (resolvido, Resolvido) })
        {
            var c = await b.Ler(numero);
            Assert.Equal((estado, (long?)null), (c.Estado, c.ResponsavelId));
            Assert.Contains(await b.Eventos(numero), e => e.Tipo == "ATRIBUICAO" && e.AtorId == adminUsuario.Id && e.De == b.A.Usuario.Nome);
        }
        Assert.Contains(await b.Eventos(em), e => e.Tipo == "TRANSICAO" && e.AtorId == adminUsuario.Id && e.Para == Aberto);
        Assert.Equal(b.A.Usuario.Id, (await b.Ler(fechado)).ResponsavelId);
    }

    static async Task<string> Detalhe(HttpResponseMessage r) => (await r.Json()).GetProperty("detail").GetString()!;

    [Fact]
    public async Task Admin_nao_desativa_a_si_mesmo()
    {
        var i = await f.Instituicao(nome: "Univag");
        var eu = await f.Usuario(i, [Papeis.Administrador]);
        var admin = await f.Entrar(i, eu);

        var r = await admin.PostAsJsonAsync($"/api/admin/usuarios/{eu.Id}/desativar", new { });

        Assert.Equal(HttpStatusCode.Conflict, r.StatusCode);
        Assert.Equal("Você não pode desativar a própria conta.", await Detalhe(r));
        Assert.True((await f.Db(i.Id, db => db.Usuarios.SingleAsync(u => u.Id == eu.Id))).Ativo);
    }

    [Fact]
    public async Task Admin_desativa_outro_administrador()
    {
        var i = await f.Instituicao(nome: "Univag");
        var admin = await f.Entrar(i, await f.Usuario(i, [Papeis.Administrador]));
        var outro = await f.Usuario(i, [Papeis.Administrador]);

        var r = await admin.PostAsJsonAsync($"/api/admin/usuarios/{outro.Id}/desativar", new { });

        Assert.Equal(HttpStatusCode.OK, r.StatusCode);
        Assert.False((await f.Db(i.Id, db => db.Usuarios.SingleAsync(u => u.Id == outro.Id))).Ativo);
    }

    [Fact]
    public async Task Ultimo_gestor_ativo_nao_se_perde()
    {
        var i = await f.Instituicao(nome: "Univag");
        var unico = await f.Usuario(i, [Papeis.Administrador]);
        var aluno = await f.Usuario(i, [Papeis.Aluno]);
        Task<IResult?> consultar(long id, bool continua) =>
            f.Db(i.Id, async db => await ValidacaoDeUsuario.UltimoGestor(db, await db.Usuarios.Include(u => u.Tipo).SingleAsync(u => u.Id == id), continua));

        var recusa = Assert.IsType<ProblemHttpResult>(await consultar(unico.Id, false));
        Assert.Equal(409, recusa.StatusCode);
        Assert.Equal("A instituição precisa de ao menos um gestor ativo.", recusa.ProblemDetails.Detail);
        Assert.Null(await consultar(unico.Id, true));
        Assert.Null(await consultar(aluno.Id, false));

        var segundo = await f.Usuario(i, [Papeis.Administrador]);
        Assert.Null(await consultar(unico.Id, false));

        await f.Db(i.Id, async db =>
        {
            (await db.Usuarios.SingleAsync(u => u.Id == segundo.Id)).Desativar();
            await db.SaveChangesAsync();
        });
        Assert.IsType<ProblemHttpResult>(await consultar(unico.Id, false));
        Assert.Null(await consultar(segundo.Id, false));
    }

    [Fact]
    public async Task Usuario_inexistente_404()
    {
        var (i, admin) = await Admin.Criar(f);

        Assert.Equal(HttpStatusCode.NotFound, (await admin.PutAsJsonAsync("/api/admin/usuarios/999999", Corpo(Semente.NovoCpf(), await f.TipoId(i, TipoDeUsuario.Gestor)))).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await admin.PostAsJsonAsync("/api/admin/usuarios/999999/desativar", new { })).StatusCode);
    }

    [Fact]
    public async Task Csv_cpf_novo_nasce_no_tipo_aluno()
    {
        var (i, admin) = await Admin.Criar(f);
        await f.Db(i.Id, async db => { db.Cursos.Add(Curso.Criar("ADS")); await db.SaveChangesAsync(); });
        var cpf = Semente.NovoCpf();

        var r = await admin.Importar($"cpf;nome;email;matricula;curso;semestre;situacao\n{cpf};Bia;bia@aluno.com;2000000002;ADS;1;ATIVA\n");

        Assert.Equal(HttpStatusCode.OK, r.StatusCode);
        var u = await f.Db(i.Id, db => db.Usuarios.Include(x => x.Tipo).Include(x => x.Matriculas).SingleAsync(x => x.Cpf == Cpf.Ler(cpf)));
        Assert.Equal(TipoDeUsuario.Aluno, u.Tipo!.Sistema);
        Assert.Equal(["2000000002"], u.Matriculas.Select(m => m.Numero));
    }

    [Fact]
    public async Task Csv_cpf_existente_mantem_o_tipo()
    {
        var (i, admin) = await Admin.Criar(f);
        await f.Db(i.Id, async db => { db.Cursos.Add(Curso.Criar("ADS")); await db.SaveChangesAsync(); });
        var lider = await f.Usuario(i, [Papeis.Aluno, Papeis.Atendente], matricula: "2000000010");
        var gestor = await f.Usuario(i, [Papeis.Administrador]);
        var antes = await f.Db(i.Id, db => db.Usuarios.Include(u => u.Tipo).Where(u => u.Id == lider.Id || u.Id == gestor.Id).ToDictionaryAsync(u => u.Id, u => u.Tipo!.Nome));

        var r = await admin.Importar($"cpf;nome;email;matricula;curso;semestre;situacao\n{lider.Cpf.Valor};{lider.Nome};{lider.Email};2000000011;ADS;2;ATIVA\n{gestor.Cpf.Valor};{gestor.Nome};{gestor.Email};2000000012;ADS;3;ATIVA\n");

        Assert.Equal(HttpStatusCode.OK, r.StatusCode);
        var depois = await f.Db(i.Id, db => db.Usuarios.Include(u => u.Tipo).Include(u => u.Matriculas).Where(u => u.Id == lider.Id || u.Id == gestor.Id).ToListAsync());
        Assert.Equal(antes, depois.ToDictionary(u => u.Id, u => u.Tipo!.Nome));
        Assert.Equal(TipoDeUsuario.NomeDoLider, antes[lider.Id]);
        Assert.Equal(["2000000010", "2000000011"], depois.Single(u => u.Id == lider.Id).Matriculas.Select(m => m.Numero).Order());
        Assert.Equal(["2000000012"], depois.Single(u => u.Id == gestor.Id).Matriculas.Select(m => m.Numero));
    }
}
public class CadastroTests(EsclariFactory f) : IClassFixture<EsclariFactory>
{
    [Fact]
    public async Task Setor_ignora_triagem_no_corpo_e_nao_devolve_o_campo()
    {
        var (i, admin) = await Admin.Criar(f);
        var triagem = await f.Db(i.Id, db => db.Setores.SingleAsync());

        var criado = await admin.PostAsJsonAsync("/api/admin/setores", new { nome = "Recepção", triagem = true });
        var alterado = await admin.PutAsJsonAsync($"/api/admin/setores/{triagem.Id}", new { nome = "Triagem geral", triagem = false });

        Assert.Equal([HttpStatusCode.Created, HttpStatusCode.OK], [criado.StatusCode, alterado.StatusCode]);
        Assert.False((await criado.Json()).TryGetProperty("triagem", out _));
        Assert.False((await alterado.Json()).TryGetProperty("triagem", out _));
        Assert.Equal(["Recepção", "Triagem geral"], await f.Db(i.Id, db => db.Setores.OrderBy(s => s.Nome).Select(s => s.Nome).ToListAsync()));
    }

    [Fact]
    public async Task Regra_unica_por_categoria()
    {
        var (i, admin) = await Admin.Criar(f);
        var categoria = await f.Categoria(i, "Boleto");

        var primeira = await admin.PostAsJsonAsync("/api/admin/fluxos", new { categoriaId = categoria.Id });
        var segunda = await admin.PostAsJsonAsync("/api/admin/fluxos", new { categoriaId = categoria.Id });

        Assert.Equal(HttpStatusCode.Created, primeira.StatusCode);
        Assert.Equal(HttpStatusCode.Conflict, segunda.StatusCode);
        Assert.Equal(1, await f.Db(i.Id, db => db.Fluxos.CountAsync(x => x.CategoriaId == categoria.Id)));
    }

    [Fact]
    public async Task Regra_setor_fixo_sem_setor_400()
    {
        var (i, admin) = await Admin.Criar(f);
        var categoria = await f.Categoria(i, "Boleto");
        var id = (await (await admin.PostAsJsonAsync("/api/admin/fluxos", new { categoriaId = categoria.Id })).Json()).GetProperty("id").GetInt64();

        var r = await admin.PutAsJsonAsync($"/api/admin/fluxos/{id}/rascunho", new { caminhos = new[] { new { condicoes = Array.Empty<object>(), etapas = new[] { new { destino = "SETOR" } } } } });

        Assert.Equal(HttpStatusCode.BadRequest, r.StatusCode);
        Assert.Equal(1, await f.Db(i.Id, db => db.VersoesFluxo.CountAsync(v => v.FluxoId == id)));
        Assert.Null(await f.Db(i.Id, db => db.EtapasFluxo.Where(e => db.VersoesFluxo.Any(v => v.Id == e.VersaoFluxoId && v.FluxoId == id)).Select(e => e.SetorId).SingleAsync()));
    }

    [Fact]
    public async Task Curso_com_coordenacao_roteia()
    {
        var (i, admin) = await Admin.Criar(f);
        var aluno = await f.AlunoLogado(i);
        var curso = await f.Db(i.Id, db => db.Cursos.SingleAsync());
        var notas = await f.Categoria(i, "Notas");
        var coordAds = (await (await admin.PostAsJsonAsync("/api/admin/setores", new { nome = "Coordenação ADS" })).Json()).GetProperty("id").GetInt64();
        await f.Regra(i, notas, null);

        var r = await admin.PutAsJsonAsync($"/api/admin/cursos/{curso.Id}", new { nome = curso.Nome, setorCoordenacaoId = coordAds });
        Assert.Equal(HttpStatusCode.OK, r.StatusCode);

        f.Llm.Devolver(new { tipo = "pergunta", texto = "Qual disciplina?", categoriaId = notas.Id });
        var id = (await (await aluno.Cliente.PostAsJsonAsync("/api/conversas", new { mensagem = "minha nota" })).Json()).GetProperty("conversaId").GetInt64();
        var transferido = await (await aluno.Cliente.PostAsJsonAsync($"/api/conversas/{id}/transferir", new { })).Json();
        Assert.Equal("Coordenação ADS", transferido.GetProperty("setor").GetString());
    }

    [Fact]
    public async Task Recusas_dos_cadastros_400()
    {
        var (i, admin) = await Admin.Criar(f);
        var setor = await f.Setor(i, "Financeiro");
        var categoria = await f.Categoria(i, "Boleto");
        var padrao = await f.Db(i.Id, db => db.Categorias.SingleAsync(c => c.Padrao));
        var recusas = new (string rota, string campo, object corpo)[]
        {
            ("setores", "nome", new { nome = " " }),
            ("setores", "nome", new { nome = new string('s', 101) }),
            ("categorias", "nome", new { nome = "" }),
            ("categorias", "nome", new { nome = new string('c', 101) }),
            ("cursos", "nome", new { nome = "" }),
            ("cursos", "nome", new { nome = new string('c', 201) }),
            ("cursos", "setorCoordenacaoId", new { nome = "Direito", setorCoordenacaoId = 999999 }),
            ("fluxos", "categoriaId", new { categoriaId = 999999 }),
            ("fluxos", "categoriaId", new { categoriaId = (long?)null }),
            ("respostas-prontas", "setorId", new { setorId = 999999, titulo = "Boleto", texto = "x" }),
            ("respostas-prontas", "titulo", new { setorId = setor.Id, titulo = " ", texto = "x" }),
            ("respostas-prontas", "titulo", new { setorId = setor.Id, titulo = new string('t', 201), texto = "x" }),
            ("respostas-prontas", "texto", new { setorId = setor.Id, titulo = "Boleto", texto = "" }),
            ("respostas-prontas", "texto", new { setorId = setor.Id, titulo = "Boleto", texto = new string('t', 4001) }),
        };
        foreach (var (rota, campo, corpo) in recusas)
        {
            var r = await admin.PostAsJsonAsync($"/api/admin/{rota}", corpo);
            Assert.True(r.StatusCode == HttpStatusCode.BadRequest, $"{rota}.{campo}: {(int)r.StatusCode}");
            Assert.True((await r.Json()).GetProperty("errors").TryGetProperty(campo, out _), $"{rota}.{campo}");
        }
        Assert.Equal(1, await f.Db(i.Id, db => db.Fluxos.CountAsync()));
        Assert.Equal(0, await f.Db(i.Id, db => db.RespostasProntas.CountAsync()));
        Assert.Equal(0, await f.Db(i.Id, db => db.Cursos.CountAsync()));
        Assert.Equal(["Financeiro", "Triagem"], await f.Db(i.Id, db => db.Setores.OrderBy(x => x.Nome).Select(x => x.Nome).ToListAsync()));
        Assert.Equal(["Boleto", "Não classificado"], await f.Db(i.Id, db => db.Categorias.OrderBy(x => x.Nome).Select(x => x.Nome).ToListAsync()));
        Assert.Equal(HttpStatusCode.Created, (await admin.PostAsJsonAsync("/api/admin/respostas-prontas", new { setorId = setor.Id, titulo = "Boleto", texto = new string('t', 4000) })).StatusCode);
    }

    [Fact]
    public async Task Renomear_nao_classificado_400()
    {
        var (i, admin) = await Admin.Criar(f);
        var padrao = await f.Db(i.Id, db => db.Categorias.SingleAsync(c => c.Padrao));

        var r = await admin.PutAsJsonAsync($"/api/admin/categorias/{padrao.Id}", new { nome = "Outros" });
        var desativar = await admin.PutAsJsonAsync($"/api/admin/categorias/{padrao.Id}", new { nome = "Não classificado", ativa = false });

        Assert.Equal(HttpStatusCode.BadRequest, r.StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, desativar.StatusCode);
        Assert.True((await f.Db(i.Id, db => db.Categorias.SingleAsync(c => c.Padrao))).Ativa);
        Assert.Equal("Não classificado", (await f.Db(i.Id, db => db.Categorias.SingleAsync(c => c.Padrao))).Nome);
    }

    [Fact]
    public async Task Crud_dos_cadastros()
    {
        var (i, admin) = await Admin.Criar(f);
        var setor = await f.Setor(i, "Financeiro");
        var categoria = await f.Categoria(i, "Boleto");
        var cadastros = new (string rota, object novo, object alterado, string campo, string valor)[]
        {
            ("setores", new { nome = "Secretaria" }, new { nome = "Secretaria Acadêmica" }, "nome", "Secretaria Acadêmica"),
            ("categorias", new { nome = "Notas" }, new { nome = "Notas e frequência" }, "nome", "Notas e frequência"),
            ("cursos", new { nome = "Direito" }, new { nome = "Direito", setorCoordenacaoId = setor.Id }, "setorCoordenacaoId", setor.Id.ToString()),
            ("respostas-prontas", new { setorId = setor.Id, titulo = "Boleto", texto = "Segue o boleto." }, new { setorId = setor.Id, titulo = "Boleto", texto = "Segue o boleto atualizado." }, "texto", "Segue o boleto atualizado."),
        };
        foreach (var (rota, novo, alterado, campo, valor) in cadastros)
        {
            var criado = await admin.PostAsJsonAsync($"/api/admin/{rota}", novo);
            Assert.True(criado.StatusCode == HttpStatusCode.Created, $"POST {rota}: {(int)criado.StatusCode}");
            var id = (await criado.Json()).GetProperty("id").GetInt64();

            var lista = await admin.GetAsync($"/api/admin/{rota}");
            Assert.Equal(HttpStatusCode.OK, lista.StatusCode);
            Assert.Contains((await lista.Json()).EnumerateArray(), x => x.GetProperty("id").GetInt64() == id);

            var put = await admin.PutAsJsonAsync($"/api/admin/{rota}/{id}", alterado);
            Assert.True(put.StatusCode == HttpStatusCode.OK, $"PUT {rota}: {(int)put.StatusCode}");
            Assert.Equal(valor, (await put.Json()).GetProperty(campo).ToString());

            Assert.Equal(HttpStatusCode.NotFound, (await admin.PutAsJsonAsync($"/api/admin/{rota}/999999", alterado)).StatusCode);
        }
    }

    [Fact]
    public async Task Nome_repetido_409()
    {
        var (i, admin) = await Admin.Criar(f);
        var setor = await f.Setor(i, "Financeiro");
        await f.Db(i.Id, async db => { db.Cursos.Add(Curso.Criar("ADS")); db.RespostasProntas.Add(RespostaPronta.Criar(setor.Id, "Boleto", "x")); await db.SaveChangesAsync(); });

        foreach (var (rota, corpo) in new (string, object)[]
        {
            ("setores", new { nome = "Financeiro" }),
            ("categorias", new { nome = "Não classificado" }),
            ("cursos", new { nome = "ADS" }),
            ("respostas-prontas", new { setorId = setor.Id, titulo = "Boleto", texto = "y" }),
        })
            Assert.True((await admin.PostAsJsonAsync($"/api/admin/{rota}", corpo)).StatusCode == HttpStatusCode.Conflict, rota);
    }
}
