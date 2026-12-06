using Mediator;
using Microsoft.EntityFrameworkCore;
using Esclari.Api.Dados;

namespace Esclari.Api.Administracao.Categorias;

public sealed record CriarCategoria(CriarCategoria.Entrada Corpo) : IRequest<IResult>
{
    public sealed record Entrada(string? Nome, bool? Ativa, string? Descricao, IReadOnlyList<string?>? Exemplos);

    public static void Mapear(RouteGroupBuilder g) => g.MapPost("/categorias", (CriarCategoria.Entrada i, IMediator m) => m.Send(new CriarCategoria(i)));
}

public sealed class CriarCategoriaHandler(EsclariDb db) : IRequestHandler<CriarCategoria, IResult>
{
    public async ValueTask<IResult> Handle(CriarCategoria m, CancellationToken ct)
    {
        var e = m.Corpo;
        if (Categoria.Validar(e.Nome, e.Ativa) is { } invalido) return Problemas.Invalido(invalido.Motivo, "nome");
        if (Categoria.ValidarDescricao(e.Descricao) is { } longa) return Problemas.Invalido(longa.Motivo, "descricao");
        if (Categoria.ValidarExemplos(e.Exemplos) is { } recusados) return Problemas.Invalido(recusados.Motivo, "exemplos");
        if (await db.Categorias.AnyAsync(c => c.Nome == e.Nome, ct)) return ErrosDeAdmin.Repetido("Já existe uma categoria com este nome.");
        var categoria = Categoria.Criar(e.Nome!, e.Ativa);
        categoria.Descrever(e.Descricao, e.Exemplos);
        db.Categorias.Add(categoria);
        await db.SaveChangesAsync(ct);
        return Results.Created($"/api/admin/categorias/{categoria.Id}", CategoriaResposta.De(categoria));
    }
}
