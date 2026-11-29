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

    record ParaOProvedor(long Id, string Chave, string Tipo);

    public static async Task<(Dictionary<long, string>? Lidos, string? Motivo)> Ler(EsclariDb db, Armazenamento armazenamento, Conversa conversa, bool comoTexto)
    {
        var mensagens = MontarPrompt.Janela(conversa).Select(m => m.Id).ToList();
        var anexos = await db.AnexosConversa.Where(x => mensagens.Contains(x.MensagemConversaId)).OrderBy(x => x.Id).Select(x => new ParaOProvedor(x.Id, x.Chave, x.Tipo)).ToListAsync();
        var lidos = new Dictionary<long, string>();
        try
        {
            foreach (var a in anexos)
            {
                using var ms = new MemoryStream();
                await using (var fluxo = await armazenamento.Baixar(a.Chave)) await fluxo.CopyToAsync(ms);
                var conteudo = Conteudo(a, ms.ToArray(), comoTexto);
                if (conteudo is null) return (null, PdfSemTexto);
                lidos[a.Id] = conteudo;
            }
        }
        catch (ArmazenamentoIndisponivel) { return (null, AnexoIndisponivel); }
        return (lidos, null);
    }

    static string? Conteudo(ParaOProvedor a, byte[] bytes, bool comoTexto)
    {
        if (!comoTexto || a.Tipo != Arquivos.Pdf) return $"data:{a.Tipo};base64,{Convert.ToBase64String(bytes)}";
        var texto = LeitorDePdf.Texto(bytes);
        return texto is null || texto.Length <= MaximoDeTextoDoPdf ? texto : texto[..MaximoDeTextoDoPdf] + $"\n[texto cortado em {MaximoDeTextoDoPdf} caracteres]";
    }
}
