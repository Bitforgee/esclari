using Mediator;
using Microsoft.EntityFrameworkCore;
using Esclari.Api.Chamados.Acoes;
using Esclari.Api.Dados;
using static Esclari.Api.Assistente.Conversas.ConversaDoAluno;

namespace Esclari.Api.Assistente.Conversas;

public sealed record AtendimentoDireto(AtendimentoDireto.Entrada Corpo, Usuario Usuario, Instituicao Instituicao) : IRequest<IResult>
{
    public sealed record Entrada(string? Descricao, long? MatriculaId);

    public sealed record Resposta(string Numero, string Estado, string Setor);

    public static void Mapear(RouteGroupBuilder g) =>
        g.MapPost("/atendimento-direto", (AtendimentoDireto.Entrada i, HttpContext ctx, IMediator m) => m.Send(new AtendimentoDireto(i, ctx.Usuario(), ctx.Instituicao()))).RequireRateLimiting("mensagens");
}

public sealed class AtendimentoDiretoHandler(EsclariDb db, TimeProvider relogio) : IRequestHandler<AtendimentoDireto, IResult>
{
    Task<Chamado?> Recente(long alunoId, string descricao, DateTime agora, CancellationToken ct)
    {
        var limite = agora.AddSeconds(-120);
        return db.Chamados.Where(c => c.SolicitanteId == alunoId && c.CriadoEm >= limite
                && db.MensagensConversa.Count(x => x.ConversaId == c.ConversaId) == 1
                && db.MensagensConversa.Any(x => x.ConversaId == c.ConversaId && x.Autor == MensagemConversa.AutorAluno && x.Texto.Trim() == descricao))
            .OrderByDescending(c => c.Id).FirstOrDefaultAsync(ct);
    }

    public async ValueTask<IResult> Handle(AtendimentoDireto m, CancellationToken ct)
    {
        var (i, u) = (m.Corpo, m.Usuario);
        if (!await PodeUsarAssistente(db, u)) return Problemas.Erro(403, "O atendimento é só para alunos com matrícula ativa.");
        if (string.IsNullOrWhiteSpace(i.Descricao) || i.Descricao.Length > 2000)
            return Problemas.Invalido("A descrição deve ter de 1 a 2000 caracteres.", "descricao");
        var matricula = await Transferencia.Matricula(db, u.Id, i.MatriculaId);
        if (matricula is null) return Transferencia.MatriculaInvalida();

        var agora = relogio.GetUtcNow().UtcDateTime;
        var repetido = await Recente(u.Id, i.Descricao.Trim(), agora, ct);
        if (repetido is not null) return await Repetido(db, repetido, (numero, estado, setor) => new AtendimentoDireto.Resposta(numero, estado, setor));
        var conversa = Conversa.Iniciar(u.Id, agora);
        conversa.ReceberDoAluno(i.Descricao, [], agora);
        db.Conversas.Add(conversa);
        return await Transferido(db, await new AbrirChamado(conversa, matricula, ComLideranca: false).Executar(db, m.Instituicao, agora),
            (numero, estado, setor) => new AtendimentoDireto.Resposta(numero, estado, setor));
    }
}
