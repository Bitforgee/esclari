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
    public const string Edicao = "EDICAO";
    public const string Resolvida = "RESOLVIDA";
    public const string NaoResolvida = "NAO_RESOLVIDA";

    public sealed record Entrada(string? Versao, long? CursoId, int? Semestre, string? Turno = null, string? Modalidade = null, List<SalvarRascunho.CaminhoEntrada>? Caminhos = null);

    public sealed record Resposta(IReadOnlyList<Resposta.DaEtapa> Etapas, string Inicial, Resposta.DoCaminho Caminho, IReadOnlyList<Resposta.Avaliado> Caminhos)
    {
        public sealed record DaEtapa(int Ordem, string Destino, string? Setor, string Situacao, string? Motivo);

        public sealed record DoCaminho(int Ordem, bool Padrao);

        public sealed record Avaliado(int Ordem, bool Casa, string? Falhou);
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
        var edicao = i.Versao == SimularFluxo.Edicao ? ValidacaoDeFluxo.Dados(i.Caminhos) : null;
        if (await Validar(i, fluxo, edicao) is { } erro) return erro;

        var versao = Versao(i.Versao!, fluxo, edicao);
        var aluno = new RoteamentoDeFluxo.Aluno(i.CursoId!.Value, i.Semestre!.Value, i.Turno, i.Modalidade);
        var caminho = RoteamentoDeFluxo.Caminho(versao, aluno);
        var contexto = await ConsultasDeFluxo.CarregarContexto(db, aluno.CursoId, aluno.Semestre);
        var etapas = caminho.Etapas.OrderBy(e => e.Ordem).Select(e => Etapa(e, contexto)).ToList();
        var inicial = RoteamentoDeFluxo.Proximo(caminho.Etapas, 0, contexto, true)?.SetorId ?? (await ConsultasDeFluxo.NaoClassificado(db, contexto, aluno, true)).SetorId;
        return Results.Ok(new SimularFluxo.Resposta(etapas, contexto.Setores[inicial].Nome, new(caminho.Ordem, caminho.Padrao), Avaliados(versao, caminho, aluno)));
    }

    static VersaoFluxo Versao(string pedida, Fluxo fluxo, CaminhoFluxo.Dados[]? edicao)
    {
        if (pedida != SimularFluxo.Edicao) return pedida == SimularFluxo.Rascunho ? fluxo.Rascunho! : fluxo.Vigente!;
        var emMemoria = VersaoFluxo.Nova(0);
        emMemoria.Substituir(edicao!);
        return emMemoria;
    }

    static List<SimularFluxo.Resposta.Avaliado> Avaliados(VersaoFluxo versao, CaminhoFluxo vale, RoteamentoDeFluxo.Aluno aluno) =>
        [.. versao.Caminhos.Where(c => c.Ordem <= vale.Ordem).OrderBy(c => c.Ordem)
            .Select(c => new SimularFluxo.Resposta.Avaliado(c.Ordem, c.Ordem == vale.Ordem, c.Ordem == vale.Ordem ? null : RoteamentoDeFluxo.AtributoQueFalha(c, aluno)))];

    async Task<IResult?> Validar(SimularFluxo.Entrada i, Fluxo fluxo, CaminhoFluxo.Dados[]? edicao)
    {
        if (await ValidarVersao(i.Versao, fluxo, edicao) is { } versao) return versao;
        if (i.Semestre is null or < 1 or > 12) return Problemas.Invalido("O semestre deve ficar entre 1 e 12.", "semestre");
        if (ValidarPerfil(i) is { } perfil) return perfil;
        return i.CursoId is null || !await db.Cursos.AnyAsync(c => c.Id == i.CursoId) ? Problemas.Invalido("Escolha um curso da instituição.", "cursoId") : null;
    }

    async Task<IResult?> ValidarVersao(string? versao, Fluxo fluxo, CaminhoFluxo.Dados[]? edicao)
    {
        if (versao == SimularFluxo.Edicao) return await ValidacaoDeFluxo.Caminhos(db, fluxo, edicao);
        if (versao is not (SimularFluxo.Rascunho or SimularFluxo.Vigente)) return Problemas.Invalido("A versão deve ser RASCUNHO, VIGENTE ou EDICAO.", "versao");
        return (versao == SimularFluxo.Rascunho ? fluxo.Rascunho : fluxo.Vigente) is null ? Problemas.Invalido("O fluxo não tem essa versão.", "versao") : null;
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
