using Mediator;
using Microsoft.EntityFrameworkCore;
using Pgvector;
using Esclari.Api.Assistente.Busca;
using Esclari.Api.Dados;
using Esclari.Api.Dados.Ia;

namespace Esclari.Api.Administracao.Integracoes;

public sealed record AlterarIa(AlterarIa.Entrada Corpo) : IRequest<IResult>
{
    const int MaximoDaChave = 200;

    public sealed record Entrada(string? Provedor, string? Chave, string? Modelo, string? ModeloEmbeddings);

    public sealed record Resposta : IaDados
    {
        public Resposta(IaDados d) : base(d) { }
    }

    public static void Mapear(RouteGroupBuilder g) => g.MapPut("/ia", (Entrada e, IMediator m) => m.Send(new AlterarIa(e)));

    static string? Limpo(string? s) => string.IsNullOrWhiteSpace(s) ? null : s.Trim();

    public static Entrada Normalizar(Entrada e) => new(Limpo(e.Provedor)?.ToLowerInvariant(), e.Chave?.Trim(), Limpo(e.Modelo), Limpo(e.ModeloEmbeddings));

    public static IResult? Validar(Entrada e, bool temChave)
    {
        if (!ModelosDeIa.ProvedorConhecido(e.Provedor)) return Problemas.Invalido("O provedor deve ser openai ou google.", "provedor");
        return e.Provedor == ConfiguracaoIa.OpenAi ? null : ValidarChave(e.Chave, temChave) ?? ValidarModelos(e);
    }

    static IResult? ValidarChave(string? chave, bool temChave)
    {
        if (chave is { Length: 0 }) return Problemas.Invalido("A chave não pode ficar vazia.", "chave");
        if (chave is { Length: > MaximoDaChave }) return Problemas.Invalido($"A chave aceita até {MaximoDaChave} caracteres.", "chave");
        return chave is null && !temChave ? Problemas.Invalido("Informe a chave de API do Google.", "chave") : null;
    }

    static IResult? ValidarModelos(Entrada e)
    {
        if (e.Modelo is not null && !ModelosDeIa.ChatGoogle.Contains(e.Modelo)) return Problemas.Invalido("Modelo de chat não permitido.", "modelo");
        return e.ModeloEmbeddings is not null && !ModelosDeIa.EmbeddingsGoogle.Contains(e.ModeloEmbeddings) ? Problemas.Invalido("Modelo de embeddings não permitido.", "modeloEmbeddings") : null;
    }
}

public sealed class AlterarIaHandler(EsclariDb db, ProvedorDeIa provedor, Embeddings embeddings, TimeProvider relogio) : IRequestHandler<AlterarIa, IResult>
{
    public async ValueTask<IResult> Handle(AlterarIa m, CancellationToken ct)
    {
        var e = AlterarIa.Normalizar(m.Corpo);
        var linha = await db.ConfiguracoesIa.FirstOrDefaultAsync(ct);
        if (AlterarIa.Validar(e, linha?.ChaveProtegida is not null) is { } erro) return erro;
        var chaveProtegida = e.Chave is null ? linha?.ChaveProtegida : provedor.Proteger(e.Chave);
        var depois = e.Provedor == ConfiguracaoIa.OpenAi ? provedor.Padrao() : provedor.De(Montar(e, chaveProtegida, relogio));
        if (e.Chave is not null && e.Provedor == ConfiguracaoIa.Google && await Testar(depois with { Chave = e.Chave }) is { } recusa) return recusa;
        await Gravar(e, linha, chaveProtegida, provedor.De(linha), depois, ct);
        return Results.Ok(new AlterarIa.Resposta(await IaDados.Ler(db, provedor, ct)));
    }

    async Task Gravar(AlterarIa.Entrada e, ConfiguracaoIa? linha, string? chaveProtegida, ConfigDeIa antes, ConfigDeIa depois, CancellationToken ct)
    {
        var agora = relogio.GetUtcNow().UtcDateTime;
        await using var transacao = await db.Database.BeginTransactionAsync(ct);
        if (linha is null) db.ConfiguracoesIa.Add(linha = ConfiguracaoIa.Criar(agora));
        if (e.Provedor == ConfiguracaoIa.OpenAi) linha.VoltarAoPadrao(agora);
        else linha.Ativar(ConfiguracaoIa.Google, chaveProtegida, e.Modelo, e.ModeloEmbeddings, agora);
        await db.SaveChangesAsync(ct);
        if (antes.Provedor != depois.Provedor || antes.ModeloEmbeddings != depois.ModeloEmbeddings) await Reindexar(agora, ct);
        await transacao.CommitAsync(ct);
    }

    static ConfiguracaoIa Montar(AlterarIa.Entrada e, string? chaveProtegida, TimeProvider relogio)
    {
        var nova = ConfiguracaoIa.Criar(relogio.GetUtcNow().UtcDateTime);
        nova.Ativar(ConfiguracaoIa.Google, chaveProtegida, e.Modelo, e.ModeloEmbeddings, relogio.GetUtcNow().UtcDateTime);
        return nova;
    }

    async Task<IResult?> Testar(ConfigDeIa config)
    {
        try
        {
            await embeddings.Gerar(config, ["teste"]);
            return null;
        }
        catch (HttpRequestException falha) when (falha.StatusCode is System.Net.HttpStatusCode.BadRequest or System.Net.HttpStatusCode.Unauthorized or System.Net.HttpStatusCode.Forbidden)
        {
            return Problemas.Erro(StatusCodes.Status422UnprocessableEntity, "O Google recusou a chave.");
        }
        catch (Exception falha) when (falha is HttpRequestException or OperationCanceledException or System.Text.Json.JsonException)
        {
            return Problemas.Erro(StatusCodes.Status502BadGateway, "Não foi possível falar com o Google agora. Tente de novo em instantes.");
        }
    }

    Task Reindexar(DateTime agora, CancellationToken ct) =>
        db.TrechosFonte.ExecuteUpdateAsync(s => s.SetProperty(t => t.Embedding, (Vector?)null).SetProperty(t => t.EmbeddingProvedor, (string?)null)
            .SetProperty(t => t.Tentativas, 0).SetProperty(t => t.ProximaTentativa, agora), ct);
}
