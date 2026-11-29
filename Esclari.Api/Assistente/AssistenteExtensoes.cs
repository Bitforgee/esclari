using Esclari.Api.Assistente.Busca;
using Esclari.Api.Assistente.Conversas;

namespace Esclari.Api.Assistente;

public static class AssistenteExtensoes
{
    public static IServiceCollection AddAssistente(this IServiceCollection s)
    {
        s.AddScoped<Respostas.Assistente>();
        s.AddSingleton<ProvedorDeIa>();
        s.AddSingleton<Embeddings>();
        s.AddHttpClient("llm", Llm);
        s.AddSingleton<ITarefaAgendada, AbandonarConversas>();
        return s;
    }

    public static IServiceCollection AddIndexacaoDeTrechos(this IServiceCollection s) => s.AddSingleton<ITarefaAgendada, IndexarTrechos>();

    public static void MapAssistente(this RouteGroupBuilder api)
    {
        NovaConversa.Mapear(api);
        NovaMensagem.Mapear(api);
        VerConversa.Mapear(api);
        BaixarAnexoConversa.Mapear(api);
        AvaliarConversa.Mapear(api);
        TransferirConversa.Mapear(api);
        VerDestino.Mapear(api);
        AtendimentoDireto.Mapear(api);
        EncerrarConversa.Mapear(api);
    }

    static void Llm(IServiceProvider sp, HttpClient c) => c.Timeout = Timeout.InfiniteTimeSpan;
}