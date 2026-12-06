using Microsoft.EntityFrameworkCore;
using Esclari.Api.Conhecimento;
using Esclari.Api.Dados;
using Esclari.Api.Dados.Chamados;

namespace Esclari.Api.Chamados.Acoes;

public static class Transferencia
{
    public const string MotivoAssunto = "Escolha o assunto do seu pedido.";
    public const string OrigemAluno = OrigensCategoria.Aluno;
    public const string OrigemIa = OrigensCategoria.Ia;
    public const string OrigemArtigo = OrigensCategoria.Artigo;
    public const string OrigemPadrao = OrigensCategoria.Padrao;

    public static async Task<Matricula?> Matricula(EsclariDb db, long alunoId, long? matriculaId)
    {
        var ativas = await db.Matriculas.Where(m => m.UsuarioId == alunoId && m.Situacao == "ATIVA").ToListAsync();
        return matriculaId is null
            ? (ativas.Count == 1 ? ativas[0] : null)
            : ativas.FirstOrDefault(m => m.Id == matriculaId);
    }

    public static IResult MatriculaInvalida() =>
        Problemas.Invalido("Escolha uma das suas matrículas ativas.", "matriculaId");

    public static List<MensagemConversa> DoAssistente(Conversa conversa) =>
        [.. conversa.Mensagens.Where(m => m.Autor == MensagemConversa.AutorAssistente).OrderByDescending(m => m.Id)];

    public static IResult AssuntoInvalido() => Problemas.Invalido(MotivoAssunto, "categoriaId");

    public static bool EscolhaInvalida(List<Categoria> opcoes, long? categoriaId, bool exigir) =>
        categoriaId is { } id ? opcoes.All(o => o.Id != id) : exigir && opcoes.Count > 0;

    public static async Task<List<Categoria>> Opcoes(EsclariDb db, Conversa conversa)
    {
        var ativas = await db.Categorias.Where(c => c.Ativa).ToListAsync();
        var sugestao = DoAssistente(conversa).FirstOrDefault(m => ativas.Any(c => c.Id == m.CategoriaIdSugerida));
        if (sugestao is null) return [];
        var ids = new[] { sugestao.CategoriaIdSugerida!.Value }.Concat(sugestao.CategoriasAlternativas ?? []).Distinct();
        var assuntos = ids.Select(id => ativas.FirstOrDefault(c => c.Id == id)).OfType<Categoria>().Where(c => !c.Padrao).ToList();
        return assuntos.Count < 2 ? [] : [.. assuntos, ativas.Single(c => c.Padrao)];
    }

    public static async Task<(Categoria Categoria, string Origem)> EscolherCategoria(EsclariDb db, Conversa conversa, long? escolhida = null)
    {
        if (escolhida is { } id) return (await db.Categorias.SingleAsync(c => c.Id == id), OrigemAluno);
        var assistente = DoAssistente(conversa);
        var categoriasAtivas = await db.Categorias.Where(c => c.Ativa).ToListAsync();
        var sugerida = assistente.Select(m => m.CategoriaIdSugerida).FirstOrDefault(id => id is not null && categoriasAtivas.Any(c => c.Id == id));
        if (sugerida is not null) return (await db.Categorias.SingleAsync(c => c.Id == sugerida), OrigemIa);
        if (assistente.FirstOrDefault(m => m.Citacoes.Count > 0) is not { } citou) return (categoriasAtivas.Single(c => c.Padrao), OrigemPadrao);
        var ultima = citou.Citacoes.OrderBy(c => c.Id).Last();
        var categoriaId = await db.CategoriasCitadas().Where(x => x.CitacaoId == ultima.Id).Select(x => x.CategoriaId).SingleAsync();
        return (await db.Categorias.SingleAsync(c => c.Id == categoriaId), OrigemArtigo);
    }
}
