using Microsoft.EntityFrameworkCore;
using Esclari.Api.Dados;
using Esclari.Api.Dados.Fluxos;
using static Esclari.Api.Dados.Fluxos.RoteamentoDeFluxo;

namespace Esclari.Api.Chamados.Consulta;

public static class ConsultasDeFluxo
{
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
        var fluxos = await db.Fluxos.Include(f => f.Versoes).ThenInclude(v => v.Etapas).ToListAsync();
        var categorias = fluxos.Where(f => UsaOSetor(f, setorId)).Select(f => f.CategoriaId).ToHashSet();
        return [.. (await db.Categorias.Where(c => categorias.Contains(c.Id)).Select(c => c.Nome).ToListAsync()).Distinct().Order()];
    }

    public static Task<List<Fluxo>> Candidatos(EsclariDb db, long categoriaId, long cursoId) =>
        db.Fluxos.Include(f => f.Versoes).ThenInclude(v => v.Etapas)
            .Where(f => f.CategoriaId == categoriaId && (f.CursoId == null || f.CursoId == cursoId)).ToListAsync();

    public static async Task<Rota> Rotear(EsclariDb db, Categoria categoria, Matricula matricula, bool comLideranca)
    {
        var contexto = await CarregarContexto(db, matricula.CursoId, matricula.Semestre, matricula.UsuarioId);
        if (!categoria.Padrao)
        {
            var fluxo = Escolher(await Candidatos(db, categoria.Id, matricula.CursoId), matricula.CursoId, matricula.Semestre);
            if (fluxo is not null && Proximo(fluxo.Vigente!.Etapas, 0, contexto, comLideranca) is { } passo) return new Rota(fluxo, passo, passo.SetorId);
        }
        return await NaoClassificado(db, contexto, matricula.CursoId, matricula.Semestre, comLideranca);
    }

    public static async Task<Rota> NaoClassificado(EsclariDb db, Contexto contexto, long cursoId, int semestre, bool comLideranca)
    {
        var padrao = await db.Categorias.Where(c => c.Padrao).Select(c => c.Id).SingleAsync();
        var fluxos = await Candidatos(db, padrao, cursoId);
        if (Escolher(fluxos, cursoId, semestre) is { } escolhido && Proximo(escolhido.Vigente!.Etapas, 0, contexto, comLideranca) is { } primeiro)
            return new Rota(escolhido, primeiro, primeiro.SetorId);
        var geral = fluxos.FirstOrDefault(f => f.CursoId is null && f.Semestre is null && f.Vigente is not null)
            ?? throw new InvalidOperationException("A instituição não tem o fluxo geral de Não classificado.");
        var etapas = geral.Vigente!.Etapas;
        return Proximo(etapas, 0, contexto, comLideranca) is { } passo
            ? new Rota(geral, passo, passo.SetorId)
            : new Rota(null, null, etapas.MaxBy(e => e.Ordem)!.SetorId!.Value);
    }

    public static async Task<Passo?> Seguinte(EsclariDb db, Chamado chamado)
    {
        if (chamado.VersaoFluxoId is not { } versao || chamado.EtapaOrdem is not { } ordem) return null;
        var etapas = await db.EtapasFluxo.Where(e => e.VersaoFluxoId == versao && e.Ordem > ordem).ToListAsync();
        if (etapas.Count == 0) return null;
        var cursoId = await db.Matriculas.Where(m => m.Id == chamado.MatriculaId).Select(m => m.CursoId).SingleAsync();
        return Proximo(etapas, ordem, await CarregarContexto(db, cursoId), false);
    }

    public static Task<bool> TemEtapaSeguinte(EsclariDb db, Chamado chamado) =>
        chamado.VersaoFluxoId is { } versao && chamado.EtapaOrdem is { } ordem
            ? db.EtapasFluxo.AnyAsync(e => e.VersaoFluxoId == versao && e.Ordem > ordem)
            : Task.FromResult(false);
}
