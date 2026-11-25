using System.Text.RegularExpressions;
using Microsoft.EntityFrameworkCore;
using Esclari.Api.Dados;
using Esclari.Api.Dados.Emails;

namespace Esclari.Api.Plataforma;

public record NovaInstituicao(string Slug, string Nome, string Fuso, Cpf? Cpf, string AdminNome, string Email);

public record ErroDeCampo(string Campo, string Mensagem, bool Repetido = false);

public static partial class Criacao
{
    public const string SlugReservado = "plataforma";

    [GeneratedRegex("^[a-z0-9-]{3,30}$")] private static partial Regex SlugValido();

    public static async Task<List<ErroDeCampo>> Validar(EsclariDb db, NovaInstituicao n)
    {
        var erros = new List<ErroDeCampo>();
        if (!SlugValido().IsMatch(n.Slug)) erros.Add(new("slug", $"\"{n.Slug}\" deve casar com ^[a-z0-9-]{{3,30}}$"));
        else if (n.Slug == SlugReservado) erros.Add(new("slug", $"\"{n.Slug}\" é reservado para o console da plataforma"));
        else if (await db.Instituicoes.AnyAsync(i => i.Slug == n.Slug)) erros.Add(new("slug", $"\"{n.Slug}\" já existe", Repetido: true));
        if (n.Nome == "") erros.Add(new("nome", "obrigatório"));
        if (!(TimeZoneInfo.TryFindSystemTimeZoneById(n.Fuso, out var tz) && tz.HasIanaId)) erros.Add(new("fuso", $"\"{n.Fuso}\" não é um fuso IANA (ex.: America/Cuiaba)"));
        if (n.Cpf is null) erros.Add(new("admin.cpf", "CPF inválido"));
        if (n.AdminNome == "") erros.Add(new("admin.nome", "obrigatório"));
        if (!EnviadorSmtp.Valido().IsMatch(n.Email)) erros.Add(new("admin.email", $"\"{n.Email}\" não é um e-mail válido"));
        return erros;
    }

    public static async Task<(Instituicao, string)> Gravar(EsclariDb db, NovaInstituicao n, DateTime agora, IConfiguration? cfg, OperadorPlataforma? operador = null)
    {
        await using var tx = await db.Database.BeginTransactionAsync();
        var instituicao = Instituicao.Criar(n.Slug, n.Nome, n.Fuso, agora);
        db.Instituicoes.Add(instituicao);
        await db.SaveChangesAsync();
        db.InstituicaoAtual = instituicao.Id;

        var triagem = Setor.Criar("Triagem");
        var padrao = Categoria.CriarPadrao();
        db.Setores.Add(triagem);
        db.Categorias.Add(padrao);
        await db.SaveChangesAsync();
        db.Fluxos.Add(Fluxo.CriarGeral(padrao.Id, triagem.Id, agora));
        var tipos = new[] { TipoDeUsuario.Aluno, TipoDeUsuario.Gestor, TipoDeUsuario.Atendente }.Select(TipoDeUsuario.DeSistema).ToList();
        db.TiposDeUsuario.AddRange(tipos);
        var admin = Usuario.Criar(n.Cpf!, n.AdminNome, n.Email);
        admin.DefinirTipo(tipos.Single(t => t.Sistema == TipoDeUsuario.Gestor));
        db.Usuarios.Add(admin);
        await db.SaveChangesAsync();
        var (token, registro) = TokenAcesso.Criar(n.Slug, admin.Id, agora);
        db.Tokens.Add(registro);
        if (cfg is not null) db.EmailsSaida.Add(EmailDeAcesso(cfg, instituicao, admin.Email, token, agora));
        if (operador is not null) db.AuditoriaDaPlataforma.Add(AuditoriaPlataforma.Registrar(AcoesDaPlataforma.InstituicaoCriada, operador.Id, instituicao.Id, $"Criou a instituição {instituicao.Slug}", agora));
        await db.SaveChangesAsync();
        await tx.CommitAsync();
        return (instituicao, token);
    }

    public static EmailSaida EmailDeAcesso(IConfiguration cfg, Instituicao i, string para, string token, DateTime agora, string funcao = "administrador")
    {
        var link = Tokens.Link(cfg, i.Slug, token);
        return EmailSaida.Criar(para,
            $"[{i.Nome}] Crie sua senha",
            $"Você é {funcao} de {i.Nome} no Esclari.\n\nPara criar sua senha, abra o link abaixo (vale 60 minutos):\n{link}\n\nSe você não pediu isso, ignore este e-mail.\n", agora,
            new("Crie a sua senha", new("Criar senha", link)));
    }
}
