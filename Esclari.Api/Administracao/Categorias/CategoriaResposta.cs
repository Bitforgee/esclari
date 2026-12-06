namespace Esclari.Api.Administracao.Categorias;

public sealed record CategoriaResposta(long Id, string Nome, bool Ativa, bool Padrao, string? Descricao, IReadOnlyList<string> Exemplos)
{
    public static CategoriaResposta De(Categoria c) => new(c.Id, c.Nome, c.Ativa, c.Padrao, c.Descricao, c.Exemplos);
}
