using Mediator;
using Microsoft.EntityFrameworkCore;
using Esclari.Api.Chamados.Consulta;
using Esclari.Api.Dados;
using Esclari.Api.Dados.Fluxos;

namespace Esclari.Api.Administracao.Fluxos;

public sealed record SalvarRascunho(long Id, SalvarRascunho.Entrada Corpo) : IRequest<IResult>
{
    public sealed record Entrada(List<CaminhoEntrada>? Caminhos);

    public sealed record CaminhoEntrada(List<CondicaoEntrada>? Condicoes, List<EtapaEntrada>? Etapas);

    public sealed record CondicaoEntrada(string? Atributo, List<string>? Valores);

    public sealed record EtapaEntrada(string? Destino, long? SetorId, int? PrazoHoras);

    public static void Mapear(RouteGroupBuilder g) =>
        g.MapPut("/fluxos/{id:long}/rascunho", (long id, SalvarRascunho.Entrada i, IMediator m) => m.Send(new SalvarRascunho(id, i)));

    internal static CaminhoFluxo.Dados[]? Dados(List<CaminhoEntrada>? caminhos) => caminhos?.Select(c => new CaminhoFluxo.Dados(
        [.. (c.Condicoes ?? []).Select(x => new CondicaoCaminho.Dados(x.Atributo ?? "", x.Valores ?? []))],
        [.. (c.Etapas ?? []).Select(e => new EtapaFluxo.Dados(e.Destino ?? "", e.SetorId, e.PrazoHoras))])).ToArray();
}

public sealed class SalvarRascunhoHandler(EsclariDb db) : IRequestHandler<SalvarRascunho, IResult>
{
    public async ValueTask<IResult> Handle(SalvarRascunho m, CancellationToken ct)
    {
        var fluxo = await db.Fluxos.ComCaminhos().FirstOrDefaultAsync(f => f.Id == m.Id);
        if (fluxo is null) return ErrosDeAdmin.NaoEncontrado();
        var caminhos = SalvarRascunho.Dados(m.Corpo.Caminhos);
        if (await Validar(db, fluxo, caminhos) is { } erro) return erro;
        fluxo.SalvarRascunho(caminhos!);
        await db.SaveChangesAsync();
        return Results.Ok(FluxoResposta.VersaoResposta.De(fluxo.Rascunho));
    }

    internal static async Task<IResult?> Validar(EsclariDb db, Fluxo fluxo, CaminhoFluxo.Dados[]? caminhos)
    {
        var pedidos = Fluxo.SetoresPedidos(caminhos);
        var ativos = (await db.Setores.Where(s => s.Ativo && s.CursoId == null && pedidos.Contains(s.Id)).Select(s => s.Id).ToListAsync()).ToHashSet();
        var cursosPedidos = Fluxo.CursosPedidos(caminhos);
        var cursos = (await db.Cursos.Where(c => cursosPedidos.Contains(c.Id)).Select(c => c.Id).ToListAsync()).ToHashSet();
        var erro = Fluxo.Validar(caminhos, ativos, cursos, await db.Categorias.AnyAsync(c => c.Id == fluxo.CategoriaId && c.Padrao));
        return erro is null ? null : Problemas.Invalido(erro.Motivo, "caminhos");
    }
}
