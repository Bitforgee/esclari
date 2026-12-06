using Mediator;
using Microsoft.EntityFrameworkCore;
using Esclari.Api.Chamados.Acoes;
using Esclari.Api.Dados;
using static Esclari.Api.Assistente.Conversas.ConversaDoAluno;

namespace Esclari.Api.Assistente.Conversas;

public sealed record TransferirConversa(long Id, TransferirConversa.Entrada? Corpo, Usuario Usuario, Instituicao Instituicao) : IRequest<IResult>
{
    public sealed record Entrada(long? MatriculaId, long? CategoriaId);

    public sealed record Resposta(string Numero, string Estado, string Setor, int PrazoPrimeiraRespostaHoras);

    public static void Mapear(RouteGroupBuilder g) =>
        g.MapPost("/conversas/{id:long}/transferir", (long id, TransferirConversa.Entrada? i, HttpContext ctx, IMediator m) => m.Send(new TransferirConversa(id, i, ctx.Usuario(), ctx.Instituicao()))).RequireRateLimiting("acoes");
}

public sealed class TransferirConversaHandler(EsclariDb db, TimeProvider relogio, PrazosAtuais atuais) : IRequestHandler<TransferirConversa, IResult>
{
    public async ValueTask<IResult> Handle(TransferirConversa m, CancellationToken ct)
    {
        var prazos = await atuais.Ler();
        var conversa = await DoAluno(db, m.Usuario, m.Id);
        if (conversa is null) return NaoEncontrada();
        Func<string, string, string, TransferirConversa.Resposta> resposta = (numero, estado, setor) => new(numero, estado, setor, prazos.PrimeiraRespostaHoras);
        if (conversa.Desfecho is not null) return await ChamadoDaConversa(conversa.Id) is { } ja ? await Repetido(db, ja, resposta) : JaEncerrada();
        var matricula = await Transferencia.Matricula(db, conversa.AlunoId, m.Corpo?.MatriculaId);
        if (matricula is null) return Transferencia.MatriculaInvalida();
        var categoriaId = m.Corpo?.CategoriaId;
        if (Transferencia.EscolhaInvalida(await Transferencia.Opcoes(db, conversa), categoriaId, exigir: true)) return Transferencia.AssuntoInvalido();
        try
        {
            return await Transferido(db, await new AbrirChamado(conversa, matricula, CategoriaId: categoriaId).Executar(db, m.Instituicao, relogio.GetUtcNow().UtcDateTime), resposta);
        }
        catch (DbUpdateException)
        {
            db.ChangeTracker.Clear();
            return await ChamadoDaConversa(conversa.Id) is { } simultaneo ? await Repetido(db, simultaneo, resposta) : throw new InvalidOperationException("Falha ao abrir o chamado da conversa.");
        }
    }

    Task<Chamado?> ChamadoDaConversa(long conversaId) => db.Chamados.FirstOrDefaultAsync(c => c.ConversaId == conversaId);
}
