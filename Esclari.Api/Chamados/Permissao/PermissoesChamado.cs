using static Esclari.Api.Dados.Chamados.EstadosChamado;

namespace Esclari.Api.Chamados.Permissao;

public static class PermissoesChamado
{
    public const string Aluno = "ALUNO";
    public const string Atendente = "ATENDENTE";
    public const string Lider = "LIDER";
    public const string Leitura = "LEITURA";

    static readonly string[] Abertos = [Aberto, EmAtendimento, AguardandoAluno];
    static readonly string[] NaoFechados = [.. Abertos, Resolvido];

    static readonly Dictionary<(string acao, string papel), string[]> Permitidas = new()
    {
        [("responder", Aluno)] = NaoFechados,
        [("responder", Atendente)] = Abertos,
        [("nota", Atendente)] = NaoFechados,
        [("assumir", Atendente)] = Abertos,
        [("resolver", Atendente)] = Abertos,
        [("confirmar", Aluno)] = [Resolvido],
        [("rejeitar", Aluno)] = [Resolvido],
        [("cancelar", Aluno)] = Abertos,
        [("encaminhar", Atendente)] = Abertos,
        [("reclassificar", Atendente)] = NaoFechados,
        [("duplicado", Atendente)] = Abertos,
        [("subir", Atendente)] = Abertos,
        [("responder", Lider)] = Abertos,
        [("nota", Lider)] = NaoFechados,
        [("assumir", Lider)] = Abertos,
        [("resolver", Lider)] = Abertos,
        [("subir", Lider)] = Abertos,
    };

    public static readonly string[] DoResponsavel = ["responder", "resolver", "duplicado"];

    public static string? Recusa(string acao, string papel, long? responsavelId, long usuarioId, bool podeIntervir) =>
        papel is Atendente or Lider && DoResponsavel.Contains(acao) && responsavelId is { } r && r != usuarioId && !podeIntervir
            ? $"Assuma o chamado para {(acao == "responder" ? "responder" : "resolver")}."
            : null;

    public static string[]? Estados(string acao, string papel) => Permitidas.GetValueOrDefault((acao, papel));

    public static IEnumerable<string> Acoes(string estado, string papel, long? responsavelId, long usuarioId, bool podeIntervir = false) =>
        Permitidas.Where(p => p.Key.papel == papel && p.Value.Contains(estado))
            .Select(p => p.Key.acao)
            .Where(a => a != "assumir" || responsavelId != usuarioId)
            .Where(a => Recusa(a, papel, responsavelId, usuarioId, podeIntervir) is null);
}
