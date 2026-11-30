using Esclari.Api.Conhecimento.Artigos;
using Esclari.Api.Conhecimento.Documentos;

namespace Esclari.Api.Conhecimento;

public static class ConhecimentoExtensoes
{
    public static IServiceCollection AddConhecimento(this IServiceCollection s)
    {
        s.AddSingleton<ITarefaAgendada, AvisarValidade>();
        s.AddSingleton(sp => OpcoesDoDocling.Ler(sp.GetRequiredService<IConfiguration>()));
        s.AddHttpClient("docling", (sp, c) =>
        {
            var opcoes = sp.GetRequiredService<OpcoesDoDocling>();
            if (opcoes.Ligado) c.BaseAddress = new Uri(opcoes.Url!.TrimEnd('/') + "/");
            c.Timeout = Timeout.InfiniteTimeSpan;
        });
        s.AddSingleton(sp => new ClienteDocling(sp.GetRequiredService<IHttpClientFactory>().CreateClient("docling"), sp.GetRequiredService<OpcoesDoDocling>(), sp.GetRequiredService<ILogger<ClienteDocling>>()));
        s.AddSingleton<ConversorDePdf>();
        return s;
    }

    public static void MapConhecimento(this RouteGroupBuilder api)
    {
        VerVersaoArtigo.Mapear(api);
        CriarArtigoDoChamado.Mapear(api);
        BaixarVersaoDocumento.Mapear(api);
        BaixarArquivoDoDocumento.Mapear(api);
        var admin = api.MapAdmin(Funcoes.ConhecimentoGerenciar);
        ListarArtigos.Mapear(admin);
        CriarArtigo.Mapear(admin);
        AlterarArtigo.Mapear(admin);
        AtivarArtigo.Mapear(admin);
        ArquivarArtigo.Mapear(admin);
        RenovarArtigo.Mapear(admin);
        ListarDocumentos.Mapear(admin);
        CriarDocumento.Mapear(admin);
        NovaVersaoDocumento.Mapear(admin);
        ArquivarDocumento.Mapear(admin);
        RenovarDocumento.Mapear(admin);
    }
}
