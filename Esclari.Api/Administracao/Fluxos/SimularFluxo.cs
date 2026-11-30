using Mediator;
using Microsoft.EntityFrameworkCore;
using Esclari.Api.Chamados.Consulta;
using Esclari.Api.Dados;
using Esclari.Api.Dados.Fluxos;

namespace Esclari.Api.Administracao.Fluxos;

public sealed record SimularFluxo(long Id, SimularFluxo.Entrada Corpo) : IRequest<IResult>
{
    public const string Rascunho = "RASCUNHO";
    public const string Vigente = "VIGENTE";
    public const string Resolvida = "RESOLVIDA";
    public const string NaoResolvida = "NAO_RESOLVIDA";

    public sealed record Entrada(string? Versao, long? CursoId, int? Semestre, string? Turno = null, string? Modalidade = null);

    public sealed record Resposta(IReadOnlyList<Resposta.DaEtapa> Etapas, string Inicial, Resposta.DoCaminho Caminho)
    {
        public sealed record DaEtapa(int Ordem, string Destino, string? Setor, string Situacao, string? Motivo);

        public sealed record DoCaminho(int Ordem, bool Padrao);
    }

    public static void Mapear(RouteGroupBuilder g) =>
        g.MapPost("/fluxos/{id:long}/simular", (long id, SimularFluxo.Entrada i, IMediator m) => m.Send(new SimularFluxo(id, i)));
}

public sealed class SimularFluxoHandler(EsclariDb db) : IRequestHandler<SimularFluxo, IResult>
{
    public async ValueTask<IResult> Handle(SimularFluxo m, CancellationToken ct)
    {
        var i = m.Corpo;
        var fluxo = await db.Fluxos.ComCaminhos().FirstOrDefaultAsync(f => f.Id == m.Id);
        if (fluxo is null) return ErrosDeAdmin.NaoEncontrado();
        if (await Validar(i, fluxo) is { } erro) return erro;

        var versao = i.Versao == SimularFluxo.Rascunho ? fluxo.Rascunho! : fluxo.Vigente!;
        var aluno = new RoteamentoDeFluxo.Aluno(i.CursoId!.Value, i.Semestre!.Value, i.Turno, i.Modalidade);
        var caminho = RoteamentoDeFluxo.Caminho(versao, aluno);
        var contexto = await ConsultasDeFluxo.CarregarContexto(db, aluno.CursoId, aluno.Semestre);
        var etapas = caminho.Etapas.OrderBy(e => e.Ordem).Select(e => Etapa(e, contexto)).ToList();
        var inicial = RoteamentoDeFluxo.Proximo(caminho.Etapas, 0, contexto, true)?.SetorId ?? (await ConsultasDeFluxo.NaoClassificado(db, contexto, aluno, true)).SetorId;
        return Results.Ok(new SimularFluxo.Resposta(etapas, contexto.Setores[inicial].Nome, new(caminho.Ordem, caminho.Padrao)));
    }

    async Task<IResult?> Validar(SimularFluxo.Entrada i, Fluxo fluxo)
    {
        if (i.Versao is not (SimularFluxo.Rascunho or SimularFluxo.Vigente)) return Problemas.Invalido("A versão deve ser RASCUNHO ou VIGENTE.", "versao");
        if ((i.Versao == SimularFluxo.Rascunho ? fluxo.Rascunho : fluxo.Vigente) is null) return Problemas.Invalido("O fluxo não tem essa versão.", "versao");
        if (i.Semestre is null or < 1 or > 12) return Problemas.Invalido("O semestre deve ficar entre 1 e 12.", "semestre");
        if (ValidarPerfil(i) is { } perfil) return perfil;
        return i.CursoId is null || !await db.Cursos.AnyAsync(c => c.Id == i.CursoId) ? Problemas.Invalido("Escolha um curso da instituição.", "cursoId") : null;
    }

    static IResult? ValidarPerfil(SimularFluxo.Entrada i)
    {
        if (i.Turno is not null && !Matricula.Turnos.Contains(i.Turno)) return Problemas.Invalido(Fluxo.MotivoTurno, "turno");
        return i.Modalidade is not null && !Matricula.Modalidades.Contains(i.Modalidade) ? Problemas.Invalido(Fluxo.MotivoModalidade, "modalidade") : null;
    }

    static SimularFluxo.Resposta.DaEtapa Etapa(EtapaFluxo e, RoteamentoDeFluxo.Contexto contexto)
    {
        var r = RoteamentoDeFluxo.Situacao(e, contexto, true);
        return new(e.Ordem, e.Destino, r.SetorId is { } id ? contexto.Setores[id].Nome : null, r.Resolvida ? SimularFluxo.Resolvida : SimularFluxo.NaoResolvida, r.Motivo);
    }
}
