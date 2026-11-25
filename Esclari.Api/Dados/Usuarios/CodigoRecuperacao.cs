using System.Security.Cryptography;

namespace Esclari.Api.Dados.Usuarios;

public class CodigoRecuperacao : IDaInstituicao
{
    public const int Quantidade = 10;
    const string Alfabeto = "abcdefghijklmnopqrstuvwxyz0123456789";

    CodigoRecuperacao() { }

    public long Id { get; private set; }
    public long InstituicaoId { get; set; }
    public long UsuarioId { get; private set; }
    public string Hash { get; private set; } = "";
    public DateTime? UsadoEm { get; private set; }

    public static string Normalizar(string codigo) => codigo.Replace("-", "").Trim().ToLowerInvariant();

    public static bool Formato(string? codigo) =>
        codigo is not null && Normalizar(codigo) is { Length: 8 } n && n.All(c => Alfabeto.Contains(c));

    public static (string Codigo, CodigoRecuperacao Registro) Gerar(long usuarioId)
    {
        var n = new string([.. Enumerable.Range(0, 8).Select(_ => Alfabeto[RandomNumberGenerator.GetInt32(Alfabeto.Length)])]);
        return ($"{n[..4]}-{n[4..]}", new() { UsuarioId = usuarioId, Hash = Tokens.Hash(n) });
    }

    public static string HashDe(string codigo) => Tokens.Hash(Normalizar(codigo));
}
