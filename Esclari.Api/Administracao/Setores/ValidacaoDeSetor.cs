using Microsoft.EntityFrameworkCore;
using Esclari.Api.Dados;

namespace Esclari.Api.Administracao.Setores;

public static class ValidacaoDeSetor
{
    public static string Campo(Invalido erro) => erro.Motivo switch
    {
        Setor.MotivoNome => "nome",
        Setor.MotivoTurmaJunta or Setor.MotivoSemestre => "semestre",
        Setor.MotivoCurso => "cursoId",
        _ => "nome",
    };

    public static async Task<IResult?> NomeRepetido(EsclariDb db, string? nome, long idAtual) =>
        await db.Setores.AnyAsync(s => s.Nome == nome && s.Id != idAtual) ? ErrosDeAdmin.Repetido("Já existe um setor com este nome.") : null;

    public static async Task<IResult?> LiderancaRepetida(EsclariDb db, long? curso, int? semestre, bool? ativo, long idAtual)
    {
        if (curso is null || ativo == false) return null;
        return await db.Setores.AnyAsync(s => s.CursoId == curso && s.Semestre == semestre && s.Ativo && s.Id != idAtual)
            ? ErrosDeAdmin.Repetido("Já existe uma liderança ativa para este curso e semestre.")
            : null;
    }
}
