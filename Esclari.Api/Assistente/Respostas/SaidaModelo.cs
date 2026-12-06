using System.Text.Json;
using System.Text.Json.Serialization;
using Esclari.Api.Assistente.Busca;

namespace Esclari.Api.Assistente.Respostas;

public record SaidaModelo(string? Tipo, string? Texto, List<long>? FonteIds, List<Trecho>? Trechos, long? CategoriaId, string? Resumo,
    [property: JsonConverter(typeof(IdsTolerantes))] List<long>? Alternativas = null);

public sealed class IdsTolerantes : JsonConverter<List<long>?>
{
    public override List<long>? Read(ref Utf8JsonReader reader, Type tipo, JsonSerializerOptions opcoes)
    {
        using var documento = JsonDocument.ParseValue(ref reader);
        if (documento.RootElement.ValueKind != JsonValueKind.Array) return null;
        var ids = new List<long>();
        foreach (var item in documento.RootElement.EnumerateArray())
        {
            if (item.ValueKind != JsonValueKind.Number || !item.TryGetInt64(out var id)) return null;
            ids.Add(id);
        }
        return ids;
    }

    public override void Write(Utf8JsonWriter writer, List<long>? valor, JsonSerializerOptions opcoes) => JsonSerializer.Serialize(writer, valor, opcoes);
}
