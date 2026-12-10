using MailKit.Net.Smtp;
using MailKit.Security;
using System.Text.RegularExpressions;
using Microsoft.EntityFrameworkCore;
using MimeKit;
using Esclari.Api.Dados;
using Esclari.Api.Dados.Emails;

namespace Esclari.Api;

public partial class EnviadorSmtp(IConfiguration cfg, Armazenamento armazenamento, ILogger<EnviadorSmtp> log)
{
    static readonly TimeSpan PrazoDoLogo = TimeSpan.FromSeconds(3);

    [GeneratedRegex(@"^[^@\s]+@[^@\s]+\.[^@\s]+$")] public static partial Regex Valido();

    const string RecursoDoLogoDoEsclari = "logo-horizontal-email.png";

    public static byte[] LogoDoEsclari()
    {
        using var fluxo = typeof(EnviadorSmtp).Assembly.GetManifestResourceStream(RecursoDoLogoDoEsclari)
            ?? throw new InvalidOperationException($"Recurso {RecursoDoLogoDoEsclari} não está embutido no projeto.");
        using var ms = new MemoryStream();
        fluxo.CopyTo(ms);
        return ms.ToArray();
    }

    public async Task Enviar(EsclariDb db, Instituicao instituicao, string para, string assunto, string corpo, string? titulo = null, AcaoDoEmail? acao = null)
    {
        if (cfg.EhDemonstracao(instituicao.Slug)) return;
        var propria = await Logo(db, instituicao.Id);
        var logo = propria ?? (LogoDoEsclari(), "image/png");
        var msg = new MimeMessage();
        msg.From.Add(new MailboxAddress(instituicao.Nome, cfg["Smtp:Remetente"] ?? "nao-responda@esclari.com.br"));
        msg.To.Add(MailboxAddress.Parse(para));
        msg.Subject = assunto;
        var partes = new BodyBuilder { TextBody = corpo, HtmlBody = LayoutEmail.Html(instituicao.Nome, instituicao.Cor, true, corpo, assunto, titulo, acao, Tokens.UrlBase(cfg), logoDoEsclari: propria is null) };
        partes.LinkedResources.Add("logo", logo.Bytes, ContentType.Parse(logo.Tipo)).ContentId = "logo";
        msg.Body = partes.ToMessageBody();

        using var smtp = new SmtpClient { Timeout = 10_000 };
        await smtp.ConnectAsync(cfg["Smtp:Host"] ?? "localhost", int.Parse(cfg["Smtp:Porta"] ?? "1025"), SecureSocketOptions.Auto);
        if (!string.IsNullOrEmpty(cfg["Smtp:Usuario"]))
            await smtp.AuthenticateAsync(cfg["Smtp:Usuario"]!, cfg["Smtp:Senha"] ?? "");
        await smtp.SendAsync(msg);
        await smtp.DisconnectAsync(true);
    }

    async Task<(byte[] Bytes, string Tipo)?> Logo(EsclariDb db, long instituicaoId)
    {
        var imagem = await db.ImagensInstituicao.Where(x => x.InstituicaoId == instituicaoId && x.Tipo == "logo" && x.RemovidaEm == null).Select(x => new LogoGuardado(x.Conteudo, x.Chave)).FirstOrDefaultAsync();
        if (imagem is null) return null;
        using var prazo = new CancellationTokenSource(PrazoDoLogo);
        try
        {
            using var fluxo = await armazenamento.Baixar(imagem.Chave).WaitAsync(prazo.Token);
            using var ms = new MemoryStream();
            await fluxo.CopyToAsync(ms, prazo.Token);
            return (ms.ToArray(), imagem.Conteudo);
        }
        catch (Exception e) when (e is ArmazenamentoIndisponivel or OperationCanceledException or IOException)
        {
            log.LogWarning(e, "Logo da instituição {InstituicaoId} indisponível; o e-mail segue sem ele", instituicaoId);
            return null;
        }
    }

    record LogoGuardado(string Conteudo, string Chave);
}