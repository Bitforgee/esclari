namespace Esclari.Api.Dados.Fluxos;

public class Fluxo : IDaInstituicao
{
    readonly List<VersaoFluxo> _versoes = [];

    Fluxo() { }

    public long Id { get; private set; }
    public long InstituicaoId { get; set; }
    public long CategoriaId { get; private set; }
    public IReadOnlyCollection<VersaoFluxo> Versoes => _versoes;

    public VersaoFluxo? Vigente => _versoes.Where(v => v.PublicadaEm is not null).MaxBy(v => v.Numero);
    public VersaoFluxo? Rascunho => _versoes.FirstOrDefault(v => v.PublicadaEm is null);

    public static Fluxo Criar(long categoriaId) => new() { CategoriaId = categoriaId };

    public static CaminhoFluxo.Dados CaminhoPadrao(params EtapaFluxo.Dados[] etapas) => new([], etapas);

    public static Fluxo CriarGeral(long categoriaId, long setorId, DateTime agora)
    {
        var fluxo = Criar(categoriaId);
        fluxo.SalvarRascunho([CaminhoPadrao(new EtapaFluxo.Dados(DestinosEtapa.Setor, setorId, null))]);
        fluxo.Publicar(agora);
        return fluxo;
    }

    public const int MaximoDeCaminhos = 10;
    public const string MotivoSemCaminho = "O fluxo precisa de ao menos um caminho.";
    public const string MotivoCaminhos = "Um fluxo tem até 10 caminhos.";
    public const string MotivoUltimoComCondicao = "O último caminho é para os demais alunos e não tem condição.";
    public const string MotivoSemCondicao = "Só o último caminho fica sem condição.";
    public const string MotivoAtributoRepetido = "Cada atributo aparece uma vez por caminho.";
    public const string MotivoCondicaoSemValor = "Marque ao menos um valor em cada condição.";
    public const string MotivoAtributo = "O atributo da condição deve ser CURSO, SEMESTRE, TURNO ou MODALIDADE.";
    public const string MotivoSemestre = "O semestre deve ficar entre 1 e 12.";
    public const string MotivoTurno = "O turno deve ser MATUTINO, VESPERTINO, NOTURNO ou INTEGRAL.";
    public const string MotivoModalidade = "A modalidade deve ser PRESENCIAL, SEMIPRESENCIAL ou EAD.";
    public const string MotivoCurso = "Escolha um curso da instituição.";
    public const string MotivoEtapas = "O fluxo precisa de 1 a 5 etapas.";
    public const string MotivoGeralTerminaEmSetor = "O fluxo geral de \"Não classificado\" precisa terminar num setor.";
    public const string MotivoDestino = "O destino deve ser SETOR, COORDENACAO_CURSO ou LIDERANCA_SEMESTRE.";
    public const string MotivoLideranca = "A liderança do semestre só pode ser a primeira etapa e nunca a última.";
    public const string MotivoSetorAtivo = "Escolha um setor ativo da instituição.";
    public const string MotivoSetorSoDeSetor = "Só a etapa de setor leva um setor.";
    public const string MotivoPublicarSemSetor = "Escolha o setor de todas as etapas de setor antes de publicar.";
    public const string MotivoPrazo = "O prazo vai de 1 a 720 horas e não vale na última etapa.";

    public static List<long> SetoresPedidos(IEnumerable<CaminhoFluxo.Dados>? caminhos) =>
        [.. (caminhos ?? []).SelectMany(c => c.Etapas ?? []).Where(e => e.Destino == DestinosEtapa.Setor && e.SetorId is not null).Select(e => e.SetorId!.Value)];

    public static List<long> CursosPedidos(IEnumerable<CaminhoFluxo.Dados>? caminhos) =>
        [.. (caminhos ?? []).SelectMany(c => c.Condicoes ?? []).Where(c => c.Atributo == CondicaoCaminho.Curso)
            .SelectMany(c => c.Valores ?? []).Select(v => long.TryParse(v, out var id) ? id : (long?)null).OfType<long>()];

    public static Invalido? Validar(IReadOnlyList<CaminhoFluxo.Dados>? caminhos, IReadOnlySet<long> setoresValidos, IReadOnlySet<long> cursosValidos, bool geralDeNaoClassificado = false)
    {
        if (caminhos is null || caminhos.Count == 0) return new Invalido(MotivoSemCaminho);
        if (caminhos.Count > MaximoDeCaminhos) return new Invalido(MotivoCaminhos);
        var erro = caminhos.Select((c, i) => ErroDoCaminho(c, i == caminhos.Count - 1, setoresValidos, cursosValidos)).FirstOrDefault(e => e is not null);
        return erro ?? (geralDeNaoClassificado && caminhos[^1].Etapas[^1].Destino != DestinosEtapa.Setor ? new Invalido(MotivoGeralTerminaEmSetor) : null);
    }

    static Invalido? ErroDoCaminho(CaminhoFluxo.Dados c, bool ultimo, IReadOnlySet<long> setoresValidos, IReadOnlySet<long> cursosValidos) =>
        ErroDoPadrao(c, ultimo) ?? ErroDasCondicoes(c.Condicoes ?? [], cursosValidos) ?? ErroDasEtapas(c.Etapas, setoresValidos);

    static Invalido? ErroDoPadrao(CaminhoFluxo.Dados c, bool ultimo)
    {
        var comCondicao = c.Condicoes is { Count: > 0 };
        if (ultimo) return comCondicao ? new Invalido(MotivoUltimoComCondicao) : null;
        return comCondicao ? null : new Invalido(MotivoSemCondicao);
    }

    static Invalido? ErroDasCondicoes(IReadOnlyList<CondicaoCaminho.Dados> condicoes, IReadOnlySet<long> cursosValidos)
    {
        if (condicoes.Select(c => c.Atributo).Distinct().Count() != condicoes.Count) return new Invalido(MotivoAtributoRepetido);
        return condicoes.Select(c => ErroDaCondicao(c, cursosValidos)).FirstOrDefault(e => e is not null);
    }

    static Invalido? ErroDaCondicao(CondicaoCaminho.Dados c, IReadOnlySet<long> cursosValidos)
    {
        if (!CondicaoCaminho.Atributos.Contains(c.Atributo)) return new Invalido(MotivoAtributo);
        if (c.Valores is not { Count: > 0 }) return new Invalido(MotivoCondicaoSemValor);
        return c.Valores.Select(v => ErroDoValor(c.Atributo, v, cursosValidos)).FirstOrDefault(e => e is not null);
    }

    static Invalido? ErroDoValor(string atributo, string valor, IReadOnlySet<long> cursosValidos) => atributo switch
    {
        CondicaoCaminho.Curso => long.TryParse(valor, out var id) && cursosValidos.Contains(id) ? null : new Invalido(MotivoCurso),
        CondicaoCaminho.Semestre => int.TryParse(valor, out var s) && s is >= 1 and <= 12 ? null : new Invalido(MotivoSemestre),
        CondicaoCaminho.Turno => Matricula.Turnos.Contains(valor) ? null : new Invalido(MotivoTurno),
        _ => Matricula.Modalidades.Contains(valor) ? null : new Invalido(MotivoModalidade),
    };

    static Invalido? ErroDasEtapas(IReadOnlyList<EtapaFluxo.Dados>? etapas, IReadOnlySet<long> setoresValidos)
    {
        if (etapas is null || etapas.Count is < 1 or > 5) return new Invalido(MotivoEtapas);
        return etapas.Select((e, i) => ErroDaEtapa(e, i, etapas.Count, setoresValidos)).FirstOrDefault(erro => erro is not null);
    }

    static Invalido? ErroDaEtapa(EtapaFluxo.Dados e, int indice, int total, IReadOnlySet<long> setoresValidos) =>
        ErroDoDestino(e, indice, total) ?? ErroDoSetor(e, setoresValidos) ?? ErroDoPrazo(e, indice, total);

    static Invalido? ErroDoDestino(EtapaFluxo.Dados e, int indice, int total)
    {
        if (!DestinosEtapa.Todos.Contains(e.Destino)) return new Invalido(MotivoDestino);
        var lideranca = e.Destino == DestinosEtapa.LiderancaSemestre;
        return lideranca && (indice != 0 || indice == total - 1) ? new Invalido(MotivoLideranca) : null;
    }

    static Invalido? ErroDoSetor(EtapaFluxo.Dados e, IReadOnlySet<long> setoresValidos)
    {
        if (e.Destino == DestinosEtapa.Setor)
            return e.SetorId is { } id && setoresValidos.Contains(id) ? null : new Invalido(MotivoSetorAtivo);
        return e.SetorId is null ? null : new Invalido(MotivoSetorSoDeSetor);
    }

    static Invalido? ErroDoPrazo(EtapaFluxo.Dados e, int indice, int total) =>
        e.PrazoHoras is { } horas && (horas is < 1 or > 720 || indice == total - 1)
            ? new Invalido(MotivoPrazo)
            : null;

    public void SalvarRascunho(IEnumerable<CaminhoFluxo.Dados> caminhos)
    {
        var rascunho = Rascunho;
        if (rascunho is null)
        {
            rascunho = VersaoFluxo.Nova(_versoes.Select(v => v.Numero).DefaultIfEmpty(0).Max() + 1);
            _versoes.Add(rascunho);
        }
        rascunho.Substituir([.. caminhos]);
    }

    public Recusa? Publicar(DateTime agora)
    {
        if (Rascunho is not { } rascunho) return new Recusa("Não há rascunho para publicar.");
        if (rascunho.TodasAsEtapas.Any(e => e.Destino == DestinosEtapa.Setor && e.SetorId is null)) return new Recusa(MotivoPublicarSemSetor);
        rascunho.Publicar(agora);
        return null;
    }

    public Recusa? DescartarRascunho()
    {
        if (Rascunho is not { } rascunho) return new Recusa("Não há rascunho para descartar.");
        _versoes.Remove(rascunho);
        return null;
    }
}
