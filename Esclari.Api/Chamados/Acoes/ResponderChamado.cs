using Mediator;
using Esclari.Api.Chamados.Consulta;
using Esclari.Api.Chamados.Permissao;
using Esclari.Api.Dados;
using static Esclari.Api.Chamados.Permissao.AcoesChamado;
using static Esclari.Api.Dados.Chamados.EstadosChamado;

namespace Esclari.Api.Chamados.Acoes;

public sealed record ResponderChamado(string Numero, IFormCollection Form, Usuario Usuario, Instituicao Instituicao) : IAcaoChamado
{
    public static void Mapear(RouteGroupBuilder g) =>
        g.MapPost("/chamados/{numero}/mensagens", async (string numero, HttpRequest req, HttpContext ctx, IMediator m) =>
            await m.Send(new ResponderChamado(numero, req.HasFormContentType ? await req.ReadFormAsync() : FormCollection.Empty, ctx.Usuario(), ctx.Instituicao()))).RequireRateLimiting("acoes");

    public string Tipo => Form["tipo"].ToString() is TiposMensagem.Nota ? TiposMensagem.Nota : TiposMensagem.Publica;
    public string Texto => Form["texto"].ToString();
    public bool AguardaAluno => bool.TryParse(Form["aguardaAluno"], out var x) && x;
    public IReadOnlyList<IFormFile> Anexos => Form.Files.GetFiles("anexos");
    public string Acao => Tipo == TiposMensagem.Nota ? "nota" : "responder";
    public bool Criado => true;

    public async ValueTask<IResult?> Validar(AcessoChamado a, EsclariDb db)
    {
        if (AcoesChamado.Texto(Texto, "texto", "A mensagem deve ter de 1 a 4000 caracteres.") is { } erro) return erro;
        if (Anexos.Count > 0 && Tipo == TiposMensagem.Nota) return Problemas.Invalido("Nota interna não aceita anexos.", "anexos");
        foreach (var f in Anexos)
            if ((await AnexoDeFormulario.Ler(f)).Item2 is { } recusa) return recusa;
        return null;
    }
}

public sealed class ResponderChamadoHandler(EsclariDb db, AcessoChamado a, Armazenamento armazenamento, IConfiguration cfg, PrazosAtuais atuais) : IRequestHandler<ResponderChamado, IResult>
{
    public async ValueTask<IResult> Handle(ResponderChamado m, CancellationToken ct)
    {
        var prazos = await atuais.Ler();
        var c = a.Chamado;
        if (m.Tipo == TiposMensagem.Nota) { c.Anotar(m.Usuario.Id, m.Texto, a.Agora); return Results.Empty; }
        var lidos = new List<Arquivos.Lido>();
        var anexos = new List<Anexo>();
        foreach (var f in m.Anexos)
        {
            var lido = (await AnexoDeFormulario.Ler(f)).Item1!;
            lidos.Add(lido);
            anexos.Add(new Anexo { Nome = lido.Nome, Tipo = lido.Tipo, Tamanho = lido.Bytes.Length, Chave = Armazenamento.NovaChave(m.Instituicao.Id, "anexos"), Hash = Armazenamento.Hash(lido.Bytes) });
        }
        async Task Guardar()
        {
            for (var i = 0; i < anexos.Count; i++) await armazenamento.Gravar(anexos[i].Chave, lidos[i].Bytes);
        }
        if (a.Papel == PermissoesChamado.Aluno)
        {
            if (c.Estado == Resolvido)
            {
                var r = await RejeitarResolucao(db, a, m.Usuario, prazos, m.Texto, anexos);
                if (ReferenceEquals(r, Results.Empty)) await Guardar();
                return r;
            }
            c.ResponderComoAluno(m.Usuario.Id, m.Texto, anexos, a.Agora);
            await Guardar();
            return Results.Empty;
        }
        c.ResponderComoEquipe(m.Usuario.Id, m.Usuario.Nome, m.Texto, anexos, m.AguardaAluno, a.Agora);
        await Guardar();
        await Avisos.NovaResposta(db, cfg, m.Instituicao, c, a.Agora);
        return Results.Empty;
    }
}
