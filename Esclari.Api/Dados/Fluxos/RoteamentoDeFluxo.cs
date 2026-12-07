namespace Esclari.Api.Dados.Fluxos;

public static class RoteamentoDeFluxo
{
    public const string SemCoordenacao = "Curso sem coordenação";
    public const string SemLideranca = "Sem liderança disponível";
    public const string SetorInativo = "Setor inativo";
    public const string SemConversa = "Atendimento direto não passa pela liderança";

    public sealed record Contexto(IReadOnlyDictionary<long, Setor> Setores, long? CoordenacaoDoCurso, long? Lideranca);

    public sealed record Resolucao(long? SetorId, string? Motivo)
    {
        public bool Resolvida => SetorId is not null;
    }

    public sealed record Passo(EtapaFluxo Etapa, long SetorId);

    public sealed record Rota(Fluxo? Fluxo, Passo? Passo, long SetorId);

    public sealed record Aluno(long CursoId, int Semestre, string? Turno, string? Modalidade)
    {
        public static Aluno De(Matricula m) => new(m.CursoId, m.Semestre, m.Turno, m.Modalidade);
    }

    public static CaminhoFluxo Caminho(VersaoFluxo versao, Aluno aluno) =>
        versao.Caminhos.OrderBy(c => c.Ordem).FirstOrDefault(c => !c.Padrao && Casa(c, aluno)) ?? versao.CaminhoPadrao;

    public static bool Casa(CaminhoFluxo caminho, Aluno aluno) => AtributoQueFalha(caminho, aluno) is null;

    public static string? AtributoQueFalha(CaminhoFluxo caminho, Aluno aluno)
    {
        var marcados = caminho.ValoresPorAtributo().ToDictionary(g => g.Key);
        return CondicaoCaminho.Atributos.FirstOrDefault(a => marcados.TryGetValue(a, out var valores) && !(ValorDoAluno(a, aluno) is { } valor && valores.Contains(valor)));
    }

    static string? ValorDoAluno(string atributo, Aluno aluno) => atributo switch
    {
        CondicaoCaminho.Curso => aluno.CursoId.ToString(),
        CondicaoCaminho.Semestre => aluno.Semestre.ToString(),
        CondicaoCaminho.Turno => aluno.Turno,
        _ => aluno.Modalidade,
    };

    public static bool UsaOSetor(Fluxo fluxo, long setorId) =>
        fluxo.Vigente is { } v && v.TodasAsEtapas.Any(e => e.Destino == DestinosEtapa.Setor && e.SetorId == setorId);

    public static Resolucao Etapa(EtapaFluxo etapa, Contexto contexto) => etapa.Destino switch
    {
        DestinosEtapa.Setor => contexto.Setores.TryGetValue(etapa.SetorId ?? 0, out var s) && s.Ativo ? new Resolucao(s.Id, null) : new Resolucao(null, SetorInativo),
        DestinosEtapa.CoordenacaoCurso => contexto.CoordenacaoDoCurso is { } id ? new Resolucao(id, null) : new Resolucao(null, SemCoordenacao),
        _ => contexto.Lideranca is { } lider ? new Resolucao(lider, null) : new Resolucao(null, SemLideranca),
    };

    public static Resolucao Situacao(EtapaFluxo etapa, Contexto contexto, bool comLideranca)
    {
        var resolucao = Etapa(etapa, contexto);
        return DestinosEtapa.PedeCiencia(etapa.Destino) && resolucao.Resolvida && !comLideranca ? new Resolucao(null, SemConversa) : resolucao;
    }

    public static Passo? Proximo(IEnumerable<EtapaFluxo> etapas, int depoisDe, Contexto contexto, bool comLideranca) =>
        etapas.Where(e => e.Ordem > depoisDe).OrderBy(e => e.Ordem)
            .Select(e => (Etapa: e, Resolucao: Situacao(e, contexto, comLideranca)))
            .Where(x => x.Resolucao.Resolvida)
            .Select(x => new Passo(x.Etapa, x.Resolucao.SetorId!.Value))
            .FirstOrDefault();
}
