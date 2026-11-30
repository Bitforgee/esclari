using Microsoft.Extensions.DependencyInjection.Extensions;
using Esclari.Api.Acesso;
using Esclari.Api.Administracao;
using Esclari.Api.Assistente;
using Esclari.Api.Assistente.Busca;
using Esclari.Api.Chamados;
using Esclari.Api.Chamados.Push;
using Esclari.Api.Conhecimento;
using Esclari.Api.Indicadores;
using Esclari.Api.Instituicoes;
using Esclari.Api.Plataforma;
using Esclari.Api.Mcp;

namespace Esclari.Api;

public class Program
{
    public static async Task<int> Main(string[] args)
    {
        if (Despachar(args, () => Montar(args).Services, Environment.GetEnvironmentVariable, Terminal.Saida, Terminal.Erro) is { } comando) return await comando;
        var app = Montar(args);
        await app.Services.GetRequiredService<Armazenamento>().Preparar();
        app.UseTratamentoDeErros();
        app.UseStaticFiles();
        app.UseAuthentication();
        app.UseAcesso();
        app.UseSeguranca();
        app.MapMcp();
        var api = app.MapGroup("/api").RequireAuthorization();
        api.MapAcesso();
        api.MapInstituicoes();
        api.MapAssistente();
        api.MapChamados();
        api.MapConhecimento();
        api.MapAdministracao();
        api.MapIndicadores();
        app.MapPlataforma();
        app.MapFallback("/api/{**resto}", () => Problemas.Erro(404, "Recurso não encontrado."));
        app.MapFallbackToFile("index.html");
        app.Run();
        return 0;
    }

    static WebApplication Montar(string[] args)
    {
        var builder = WebApplication.CreateBuilder(args);
        if (SemLogNoTerminal(args)) builder.Logging.ClearProviders();
        builder.Services.TryAddSingleton(TimeProvider.System);
        builder.Services.AddPersistencia().AddArmazenamento().AddSeguranca().AddTratamentoDeErros()
            .AddAssistente().AddChamados().AddIndexacaoDeTrechos().AddEnvioDePush().AddConhecimento()
            .AddIndicadores().AddInstituicoes().AddAdministracao().AddMcp().AddAcesso().AddPlataforma();
        var app = builder.Build();
        _ = app.Services.GetRequiredService<Prazos>();
        app.Services.MigrarBanco();
        return app;
    }

    public static Task<int>? Despachar(string[] args, Func<IServiceProvider> servicos, Func<string, string?> ambiente, TextWriter saida, TextWriter erro) => args switch
    {
        ["push", .. var resto] => Task.FromResult(PushComando.Executar(resto, saida, erro)),
        ["plataforma", .. var comando] => PlataformaComando.Executar(servicos(), comando, saida, erro),
        ["ia", "provar-google"] => ComandoProvarGoogle.Executar(servicos(), ambiente("GEMINI_CHAVE"), saida, erro),
        ["ia", ..] => Task.FromResult(UsoDaIa(erro)),
        ["instituicao", "avaliar-busca", ..] => ComandoAvaliarBusca.Executar(servicos(), args[1..], saida, erro),
        ["instituicao", .. var resto] => InstituicaoComando.Executar(servicos(), resto, saida, erro),
        _ => null,
    };

    public static bool SemLogNoTerminal(string[] args) => args is ["instituicao" or "plataforma" or "ia", ..];

    static int UsoDaIa(TextWriter erro)
    {
        erro.WriteLine(ComandoProvarGoogle.Uso);
        return 1;
    }
}
