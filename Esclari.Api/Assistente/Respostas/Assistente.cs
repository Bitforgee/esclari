using System.Net.Http.Json;
using System.Text.Encodings.Web;
using System.Text.Json;
using System.Text.Json.Serialization;
using Microsoft.EntityFrameworkCore;
using Esclari.Api.Assistente.Busca;
using Esclari.Api.Conhecimento;
using Esclari.Api.Conhecimento.Documentos;
using Esclari.Api.Dados;
using Esclari.Api.Dados.Conversas;

namespace Esclari.Api.Assistente.Respostas;

public class Assistente(IHttpClientFactory http, IConfiguration cfg, TimeProvider relogio, ILogger<Assistente> log, EsclariDb db, Embeddings embeddings, ProvedorDeIa provedor, Armazenamento armazenamento, ConversorDePdf conversor)
{
    public const string Autor = MensagemConversa.AutorAssistente;

    public async Task<List<Fonte>> Buscar(float[] vetor, long instituicaoId, string provedorAtivo)
    {
        var k = cfg.GetValue("Rag:K", 5);
        var fuso = await db.Instituicoes.Where(i => i.Id == instituicaoId).Select(i => i.Fuso).SingleAsync();
        var hoje = DateOnly.FromDateTime(TimeZoneInfo.ConvertTimeFromUtc(relogio.GetUtcNow().UtcDateTime, TimeZoneInfo.FindSystemTimeZoneById(fuso)));
        return await BuscarFontes.Buscar(db, vetor, hoje, k, Tokens.UrlBase(cfg), provedorAtivo);
    }

    public async Task<MensagemConversa> Responder(Conversa conversa)
    {
        var config = await provedor.Resolver(db, conversa.InstituicaoId);
        var modelo = config.Modelo;
        var inicioBusca = relogio.GetTimestamp();
        List<Fonte> fontes;
        try
        {
            fontes = await Buscar((await embeddings.Gerar(config, [MontarPrompt.Consulta(conversa.Mensagens)]))[0], conversa.InstituicaoId, config.Provedor);
        }
        catch (Exception e) when (e is HttpRequestException or OperationCanceledException or JsonException or InvalidOperationException)
        {
            log.LogWarning(e, "Assistente respondeu sem_base por {Motivo} (instituição {InstituicaoId}, conversa {ConversaId}, provedor {Provedor})", "busca_indisponivel", conversa.InstituicaoId, conversa.Id, config.Provedor);
            return SemBase(modelo);
        }
        log.LogInformation("Busca de fontes: instituicao={InstituicaoId} conversa={ConversaId} trechos={Trechos} distancias={Distancias} duracaoMs={DuracaoMs}",
            conversa.InstituicaoId, conversa.Id, string.Join(",", fontes.Select(f => f.Id)),
            string.Join(",", fontes.Select(f => f.Distancia.ToString("0.####", System.Globalization.CultureInfo.InvariantCulture))),
            (long)relogio.GetElapsedTime(inicioBusca).TotalMilliseconds);

        var (anexos, motivoDoAnexo) = await LerAnexosDaJanela.Ler(db, armazenamento, conversor, conversa, config.EhGoogle);
        if (anexos is null)
        {
            log.LogWarning("Assistente respondeu sem_base por {Motivo} (instituição {InstituicaoId}, conversa {ConversaId}, provedor {Provedor})", motivoDoAnexo, conversa.InstituicaoId, conversa.Id, config.Provedor);
            return SemBase(modelo);
        }
        var corpo = await MontarPrompt.Montar(db, conversa, config, fontes, anexos);
        var inicio = relogio.GetTimestamp();
        var (saida, motivoDoProvedor, uso) = await ChamarProvedor.Chamar(http, relogio, log, config, corpo);
        var (tipoFinal, motivo, citacoes) = motivoDoProvedor is null ? ConferirResposta.Classificar(saida!, fontes, conversa) : (Tipos.SemBase, motivoDoProvedor, []);

        var (sugerida, alternativas) = await Sugestao(saida, motivoDoProvedor);
        if (motivo is not null)
            log.LogWarning("Assistente respondeu {TipoFinal} por {Motivo} (instituição {InstituicaoId}, conversa {ConversaId}, provedor {Provedor})", tipoFinal, motivo, conversa.InstituicaoId, conversa.Id, config.Provedor);
        log.LogInformation(
            "Chamada ao provedor de IA: instituicao={InstituicaoId} provedor={Provedor} modelo={Modelo} duracaoMs={DuracaoMs} entradaComCache={EntradaComCache} entradaSemCache={EntradaSemCache} saida={TokensSaida} tipoDevolvido={TipoDevolvido} tipoFinal={TipoFinal} artigos={Artigos} anexos={Anexos} alternativas={Alternativas}",
            conversa.InstituicaoId, config.Provedor, modelo, (long)relogio.GetElapsedTime(inicio).TotalMilliseconds, uso.ComCache, uso.SemCache, uso.Saida,
            saida?.Tipo, tipoFinal, ConferirResposta.ArtigosCitados(saida, fontes), anexos.Count, alternativas?.Count ?? 0);

        return MensagemConversa.DoAssistente(new MensagemConversa.RespostaDoAssistente
        {
            Texto = ConferirResposta.TextoFinal(tipoFinal, saida),
            TipoDevolvido = saida?.Tipo,
            TipoFinal = tipoFinal,
            Modelo = modelo,
            CategoriaIdSugerida = sugerida,
            CategoriasAlternativas = alternativas,
            Resumo = saida?.Resumo,
            CriadaEm = relogio.GetUtcNow().UtcDateTime,
            Citacoes = citacoes,
            TrechosBuscados = fontes.Select(f => f.Id).ToList(),
        });
    }

    async Task<(long?, List<long>?)> Sugestao(SaidaModelo? saida, string? motivoDoProvedor) =>
        motivoDoProvedor is null ? (saida?.CategoriaId, await AlternativasValidas(saida)) : (null, null);

    async Task<List<long>?> AlternativasValidas(SaidaModelo? saida)
    {
        if (saida?.Alternativas is not { Count: > 0 } devolvidas) return null;
        var validas = await db.Categorias.Where(c => c.Ativa && !c.Padrao).Select(c => c.Id).ToListAsync();
        var escolhidas = devolvidas.Where(id => id != saida.CategoriaId && validas.Contains(id)).Distinct().Take(2).ToList();
        return escolhidas.Count == 0 ? null : escolhidas;
    }

    MensagemConversa SemBase(string modelo) =>
        MensagemConversa.DoAssistente(new() { Texto = Textos.SemBase, TipoFinal = Tipos.SemBase, Modelo = modelo, CriadaEm = relogio.GetUtcNow().UtcDateTime, TrechosBuscados = [] });
}

