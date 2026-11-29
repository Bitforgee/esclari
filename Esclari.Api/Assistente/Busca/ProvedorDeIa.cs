using Microsoft.AspNetCore.DataProtection;
using Microsoft.EntityFrameworkCore;
using Esclari.Api.Dados;

namespace Esclari.Api.Assistente.Busca;

public sealed record ConfigDeIa(string Provedor, string BaseUrl, string? Chave, string Modelo, string ModeloEmbeddings)
{
    public bool EhGoogle => Provedor == ConfiguracaoIa.Google;
}

public sealed class ProvedorDeIa(IConfiguration cfg, IDataProtectionProvider protecao)
{
    public const string UrlGoogle = "https://generativelanguage.googleapis.com/v1beta/openai/";

    readonly IDataProtector protetor = protecao.CreateProtector("Esclari.ConfiguracaoIa");

    public string Proteger(string chave) => protetor.Protect(chave);

    public ConfigDeIa Padrao() => new(ConfiguracaoIa.OpenAi, (cfg["Llm:BaseUrl"] ?? "https://api.openai.com/v1").TrimEnd('/') + "/", cfg["Llm:ChaveApi"],
        cfg["Llm:Modelo"] ?? ModelosDeIa.PadraoChatOpenAi, cfg["Llm:ModeloEmbeddings"] ?? ModelosDeIa.PadraoEmbeddingsOpenAi);

    public ConfigDeIa De(ConfiguracaoIa? linha) => linha is not { Provedor: ConfiguracaoIa.Google }
        ? Padrao()
        : Google(linha.ChaveProtegida is null ? null : protetor.Unprotect(linha.ChaveProtegida));

    public static ConfigDeIa Google(string? chave) => new(ConfiguracaoIa.Google, UrlGoogle, chave, ModelosDeIa.PadraoChatGoogle, ModelosDeIa.PadraoEmbeddingsGoogle);

    public async Task<ConfigDeIa> Resolver(EsclariDb db, long instituicaoId) =>
        De(await db.ConfiguracoesIa.FirstOrDefaultAsync(c => c.InstituicaoId == instituicaoId));
}
