using Microsoft.EntityFrameworkCore;
using Esclari.Api.Conhecimento.Documentos;
using Esclari.Api.Dados;
using Esclari.Api.Dados.Conversas;

namespace Esclari.Api.Assistente.Respostas;

public static class LerAnexosDaJanela
{
    public const int MaximoDeTextoDoPdf = 20_000;
    public const string AnexoIndisponivel = "anexo_indisponivel";
    public const string PdfSemTexto = "anexo_pdf_sem_texto";

    record ParaOProvedor(long Id, string Chave, string Tipo, string? TextoExtraido);

    public static async Task<(Dictionary<long, string>? Lidos, string? Motivo)> Ler(EsclariDb db, Armazenamento armazenamento, ConversorDePdf conversor, Conversa conversa, bool comoTexto)
    {
        var mensagens = MontarPrompt.Janela(conversa).Select(m => m.Id).ToList();
        var anexos = await db.AnexosConversa.Where(x => mensagens.Contains(x.MensagemConversaId)).OrderBy(x => x.Id).Select(x => new ParaOProvedor(x.Id, x.Chave, x.Tipo, x.TextoExtraido)).ToListAsync();
        var lidos = new Dictionary<long, string>();
        try
        {
            foreach (var a in anexos)
            {
                var conteudo = comoTexto && a.Tipo == Arquivos.Pdf ? await TextoDoPdf(db, armazenamento, conversor, a) : await ComoDados(armazenamento, a);
                if (conteudo is null) return (null, PdfSemTexto);
                lidos[a.Id] = conteudo;
            }
        }
        catch (ArmazenamentoIndisponivel) { return (null, AnexoIndisponivel); }
        return (lidos, null);
    }

    static async Task<byte[]> Baixar(Armazenamento armazenamento, ParaOProvedor a)
    {
        using var ms = new MemoryStream();
        await using (var fluxo = await armazenamento.Baixar(a.Chave)) await fluxo.CopyToAsync(ms);
        return ms.ToArray();
    }

    static async Task<string> ComoDados(Armazenamento armazenamento, ParaOProvedor a) =>
        $"data:{a.Tipo};base64,{Convert.ToBase64String(await Baixar(armazenamento, a))}";

    static async Task<string?> TextoDoPdf(EsclariDb db, Armazenamento armazenamento, ConversorDePdf conversor, ParaOProvedor a)
    {
        var guardado = a.TextoExtraido;
        if (guardado is null)
        {
            guardado = (await conversor.Converter(await Baixar(armazenamento, a))).Texto;
            if (guardado is null) return null;
            await db.AnexosConversa.Where(x => x.Id == a.Id).ExecuteUpdateAsync(s => s.SetProperty(x => x.TextoExtraido, guardado));
        }
        return guardado.Length <= MaximoDeTextoDoPdf ? guardado : guardado[..MaximoDeTextoDoPdf] + $"\n[texto cortado em {MaximoDeTextoDoPdf} caracteres]";
    }
}
