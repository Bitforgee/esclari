using Microsoft.EntityFrameworkCore;
using Esclari.Api.Dados;
using Esclari.Api.Dados.Fluxos;
using static Esclari.Api.Dados.Fluxos.RoteamentoDeFluxo;

namespace Esclari.Api.Chamados.Consulta;

public static class ConsultasDeFluxo
{
    public static IQueryable<Fluxo> ComCaminhos(this IQueryable<Fluxo> fluxos) =>
        fluxos.Include(f => f.Versoes).ThenInclude(v => v.Caminhos).ThenInclude(c => c.Condicoes)
            .Include(f => f.Versoes).ThenInclude(v => v.Caminhos).ThenInclude(c => c.Etapas);

    public static async Task<long?> Lideranca(EsclariDb db, long cursoId, int semestre, long alunoId) =>
        await db.Setores
            .Where(s => s.CursoId == cursoId && s.Semestre == semestre && s.Ativo
                && db.AtendenteSetores.Any(a => a.SetorId == s.Id && a.UsuarioId != alunoId && db.Usuarios.Any(u => u.Id == a.UsuarioId && u.Ativo)))
            .Select(s => (long?)s.Id).FirstOrDefaultAsync();

    public static async Task<Contexto> CarregarContexto(EsclariDb db, long cursoId, int? semestre = null, long alunoId = 0)
    {
        var setores = await db.Setores.ToDictionaryAsync(s => s.Id);
        var coordenacao = await db.Cursos.Where(c => c.Id == cursoId).Select(c => c.SetorCoordenacaoId).SingleOrDefaultAsync();
        return new Contexto(setores, coordenacao, semestre is { } s ? await Lideranca(db, cursoId, s, alunoId) : null);
    }

    public static async Task<List<string>> CategoriasQueUsamOSetor(EsclariDb db, long setorId)
    {
        var fluxos = await db.Fluxos.ComCaminhos().ToListAsync();
        var categorias = fluxos.Where(f => UsaOSetor(f, setorId)).Select(f => f.CategoriaId).ToHashSet();
        return [.. (await db.Categorias.Where(c => categorias.Contains(c.Id)).Select(c => c.Nome).ToListAsync()).Distinct().Order()];
    }

    public static Task<Fluxo?> DaCategoria(EsclariDb db, long categoriaId) =>
        db.Fluxos.ComCaminhos().FirstOrDefaultAsync(f => f.CategoriaId == categoriaId);

    public static async Task<Rota> Rotear(EsclariDb db, Categoria categoria, Matricula matricula, bool comLideranca)
    {
        var contexto = await CarregarContexto(db, matricula.CursoId, matricula.Semestre, matricula.UsuarioId);
        var aluno = Aluno.De(matricula);
        if (!categoria.Padrao && await DaCategoria(db, categoria.Id) is { Vigente: { } vigente } fluxo
            && Proximo(Caminho(vigente, aluno).Etapas, 0, contexto, comLideranca) is { } passo)
            return new Rota(fluxo, passo, passo.SetorId);
        return await NaoClassificado(db, contexto, aluno, comLideranca);
    }

    public static async Task<Rota> NaoClassificado(EsclariDb db, Contexto contexto, Aluno aluno, bool comLideranca)
    {
        var padrao = await db.Categorias.Where(c => c.Padrao).Select(c => c.Id).SingleAsync();
        var geral = await DaCategoria(db, padrao);
        var vigente = geral?.Vigente ?? throw new InvalidOperationException("A instituição não tem o fluxo geral de Não classificado.");
        var escolhido = Caminho(vigente, aluno);
        var passo = Proximo(escolhido.Etapas, 0, contexto, comLideranca) ?? Proximo(vigente.CaminhoPadrao.Etapas, 0, contexto, comLideranca);
        return passo is not null
            ? new Rota(geral, passo, passo.SetorId)
            : new Rota(null, null, vigente.CaminhoPadrao.Etapas.MaxBy(e => e.Ordem)!.SetorId!.Value);
    }

    public static async Task<Passo?> Seguinte(EsclariDb db, Chamado chamado)
    {
        if (chamado.CaminhoFluxoId is not { } caminho || chamado.EtapaOrdem is not { } ordem) return null;
        var etapas = await db.EtapasFluxo.Where(e => e.CaminhoFluxoId == caminho && e.Ordem > ordem).ToListAsync();
        if (etapas.Count == 0) return null;
        var cursoId = await db.Matriculas.Where(m => m.Id == chamado.MatriculaId).Select(m => m.CursoId).SingleAsync();
        return Proximo(etapas, ordem, await CarregarContexto(db, cursoId), false);
    }

    public static Task<bool> TemEtapaSeguinte(EsclariDb db, Chamado chamado) =>
        chamado.CaminhoFluxoId is { } caminho && chamado.EtapaOrdem is { } ordem
            ? db.EtapasFluxo.AnyAsync(e => e.CaminhoFluxoId == caminho && e.Ordem > ordem)
            : Task.FromResult(false);
}
