using System.Globalization;
using System.Text;

namespace Esclari.Api.Dados.Cadastros;

public class Categoria : IDaInstituicao
{
    public const string MotivoNome = "Informe o nome da categoria.";
    public const string MotivoPadrao = "A categoria \"Não classificado\" não pode ser renomeada nem desativada.";
    public const string MotivoDescricao = "A descrição tem no máximo 300 caracteres.";
    public const string MotivoExemplos = "Use até 5 exemplos de até 120 caracteres.";
    public const string MotivoExemploRepetido = "Exemplo repetido.";

    Categoria() { }

    public long Id { get; private set; }
    public long InstituicaoId { get; set; }
    public string Nome { get; private set; } = "";
    public bool Ativa { get; private set; } = true;
    public bool Padrao { get; private set; }
    public string? Descricao { get; private set; }
    public List<string> Exemplos { get; private set; } = [];

    public static Invalido? Validar(string? nome, bool? ativa, Categoria? atual = null)
    {
        if (string.IsNullOrWhiteSpace(nome) || nome.Length > 100) return new Invalido(MotivoNome);
        return atual is { Padrao: true } && (nome != atual.Nome || ativa == false) ? new Invalido(MotivoPadrao) : null;
    }

    public static Invalido? ValidarDescricao(string? descricao) =>
        descricao?.Trim().Length > 300 ? new Invalido(MotivoDescricao) : null;

    public static Invalido? ValidarExemplos(IEnumerable<string?>? exemplos)
    {
        var limpos = Limpar(exemplos);
        if (limpos.Count > 5 || limpos.Any(e => e.Length > 120)) return new Invalido(MotivoExemplos);
        return limpos.Select(Chave).Distinct().Count() < limpos.Count ? new Invalido(MotivoExemploRepetido) : null;
    }

    static List<string> Limpar(IEnumerable<string?>? exemplos) =>
        [.. (exemplos ?? []).Where(e => !string.IsNullOrWhiteSpace(e)).Select(e => e!.Trim())];

    static string Chave(string exemplo) =>
        string.Concat(string.Join(' ', exemplo.Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries))
            .Normalize(NormalizationForm.FormD)
            .Where(c => CharUnicodeInfo.GetUnicodeCategory(c) != UnicodeCategory.NonSpacingMark)).ToUpperInvariant();

    public static Categoria Criar(string nome, bool? ativa = null) => new() { Nome = nome, Ativa = ativa ?? true };

    public static Categoria CriarPadrao() => new() { Nome = "Não classificado", Padrao = true };

    public void Alterar(string nome, bool? ativa) => (Nome, Ativa) = (nome, ativa ?? true);

    public void Descrever(string? descricao, IEnumerable<string?>? exemplos) =>
        (Descricao, Exemplos) = (string.IsNullOrWhiteSpace(descricao) ? null : descricao.Trim(), Limpar(exemplos));
}
