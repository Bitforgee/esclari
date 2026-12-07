using Microsoft.EntityFrameworkCore;
using Esclari.Api.Dados;
using Esclari.Api.Dados.Fluxos;

namespace Esclari.Api.Administracao.Fluxos;

public static class ValidacaoDeFluxo
{
    public static CaminhoFluxo.Dados[]? Dados(List<SalvarRascunho.CaminhoEntrada>? caminhos) => caminhos?.Select(c => new CaminhoFluxo.Dados(
        [.. (c.Condicoes ?? []).Select(x => new CondicaoCaminho.Dados(x.Atributo ?? "", x.Valores ?? []))],
        [.. (c.Etapas ?? []).Select(e => new EtapaFluxo.Dados(e.Destino ?? "", e.SetorId, e.PrazoHoras))])).ToArray();

    public static async Task<IResult?> Caminhos(EsclariDb db, Fluxo fluxo, CaminhoFluxo.Dados[]? caminhos)
    {
        var pedidos = Fluxo.SetoresPedidos(caminhos);
        var ativos = (await db.Setores.Where(s => s.Ativo && s.CursoId == null && pedidos.Contains(s.Id)).Select(s => s.Id).ToListAsync()).ToHashSet();
        var cursosPedidos = Fluxo.CursosPedidos(caminhos);
        var cursos = (await db.Cursos.Where(c => cursosPedidos.Contains(c.Id)).Select(c => c.Id).ToListAsync()).ToHashSet();
        var erro = Fluxo.Validar(caminhos, ativos, cursos, await db.Categorias.AnyAsync(c => c.Id == fluxo.CategoriaId && c.Padrao));
        return erro is null ? null : Problemas.Invalido(erro.Motivo, "caminhos");
    }
}
