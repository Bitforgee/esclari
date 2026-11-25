using System.Net;
using System.Net.Http.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Esclari.Api.Chamados.Tarefas;
using Esclari.Api.Dados;
using Esclari.Api.Tests.Infra;
using static Esclari.Api.Dados.Chamados.EstadosChamado;

namespace Esclari.Api.Tests;

public class QuemRespondeTests(EsclariFactory f) : IClassFixture<EsclariFactory>
{
    const string ParaResponder = "Assuma o chamado para responder.";
    const string ParaResolver = "Assuma o chamado para resolver.";

    static async Task<string?> Detalhe(HttpResponseMessage r) => (await r.Json()).GetProperty("detail").GetString();

    static async Task<string[]> Acoes(HttpClient c, string numero) =>
        [.. (await (await c.GetAsync($"/api/chamados/{numero}")).Json()).GetProperty("acoes").EnumerateArray().Select(a => a.GetString()!)];

    async Task<(Balcao, string, Atendente)> ComIntervir()
    {
        var b = await Balcao.Criar(f);
        var numero = await b.Chamado(EmAtendimento);
        return (b, numero, await f.ComFuncoes(b.Instituicao, ["fila.atender", "chamados.intervir"], null, b.Triagem));
    }

    [Fact]
    public async Task Nao_responsavel_nao_responde_403()
    {
        var b = await Balcao.Criar(f);
        var numero = await b.Chamado(EmAtendimento);
        var antes = await f.Db(b.Instituicao.Id, db => db.MensagensChamado.CountAsync());

        var r = await Balcao.Mensagem(b.B.Cliente, numero, "Oi");

        Assert.Equal(HttpStatusCode.Forbidden, r.StatusCode);
        Assert.Equal(ParaResponder, await Detalhe(r));
        Assert.Equal(antes, await f.Db(b.Instituicao.Id, db => db.MensagensChamado.CountAsync()));
    }

    [Fact]
    public async Task Nao_responsavel_nao_resolve_nem_marca_duplicado()
    {
        var b = await Balcao.Criar(f);
        var numero = await b.Chamado(EmAtendimento);
        var original = await b.Chamado(Aberto);

        var resolver = await b.B.Cliente.PostAsJsonAsync($"/api/chamados/{numero}/resolver", new { texto = "Feito." });
        var duplicado = await b.B.Cliente.PostAsJsonAsync($"/api/chamados/{numero}/duplicado", new { numeroOriginal = original });

        Assert.Equal([HttpStatusCode.Forbidden, HttpStatusCode.Forbidden], [resolver.StatusCode, duplicado.StatusCode]);
        Assert.Equal([ParaResolver, ParaResolver], [await Detalhe(resolver), await Detalhe(duplicado)]);
        Assert.Equal(EmAtendimento, (await b.Ler(numero)).Estado);
    }

    [Fact]
    public async Task Corpo_invalido_de_nao_responsavel_e_403_nao_400()
    {
        var b = await Balcao.Criar(f);
        var numero = await b.Chamado(EmAtendimento);

        var r = await Balcao.Mensagem(b.B.Cliente, numero, "");

        Assert.Equal(HttpStatusCode.Forbidden, r.StatusCode);
    }

    [Fact]
    public async Task Com_funcao_responde_resolve_e_mantem_o_responsavel()
    {
        var (b, numero, coord) = await ComIntervir();

        var r1 = await Balcao.Mensagem(coord.Cliente, numero, "Resposta da coordenação.");
        var r2 = await coord.Cliente.PostAsJsonAsync($"/api/chamados/{numero}/resolver", new { texto = "Resolvido." });

        Assert.Equal([HttpStatusCode.Created, HttpStatusCode.OK], [r1.StatusCode, r2.StatusCode]);
        Assert.Equal(b.A.Usuario.Id, (await b.Ler(numero)).ResponsavelId);
    }

    [Fact]
    public async Task Com_funcao_marca_duplicado()
    {
        var (b, numero, coord) = await ComIntervir();
        var original = await b.Chamado(Aberto);

        var r = await coord.Cliente.PostAsJsonAsync($"/api/chamados/{numero}/duplicado", new { numeroOriginal = original });

        Assert.Equal(HttpStatusCode.OK, r.StatusCode);
        Assert.Equal(b.A.Usuario.Id, (await b.Ler(numero)).ResponsavelId);
    }

    [Fact]
    public async Task Sem_responsavel_atendente_responde_e_assume()
    {
        var b = await Balcao.Criar(f);
        var numero = await b.Chamado(Aberto);

        var r = await Balcao.Mensagem(b.B.Cliente, numero, "Vou ver.");

        Assert.Equal(HttpStatusCode.Created, r.StatusCode);
        Assert.Equal(b.B.Usuario.Id, (await b.Ler(numero)).ResponsavelId);
    }

    [Fact]
    public async Task Nao_responsavel_escreve_nota_e_assume()
    {
        var b = await Balcao.Criar(f);
        var numero = await b.Chamado(EmAtendimento);

        var nota = await Balcao.Mensagem(b.B.Cliente, numero, "Nota do setor.", "NOTA");
        var assumir = await b.B.Cliente.PostAsync($"/api/chamados/{numero}/assumir", null);

        Assert.Equal([HttpStatusCode.Created, HttpStatusCode.OK], [nota.StatusCode, assumir.StatusCode]);
        Assert.Equal(b.B.Usuario.Id, (await b.Ler(numero)).ResponsavelId);
        Assert.Equal(HttpStatusCode.Created, (await Balcao.Mensagem(b.B.Cliente, numero, "Agora sou eu.")).StatusCode);
    }

    [Fact]
    public async Task Acoes_do_detalhe_seguem_a_regra()
    {
        var (b, numero, coord) = await ComIntervir();

        var deB = await Acoes(b.B.Cliente, numero);
        var deA = await Acoes(b.A.Cliente, numero);
        var deCoord = await Acoes(coord.Cliente, numero);

        Assert.All(new[] { "responder", "resolver", "duplicado" }, a => Assert.DoesNotContain(a, deB));
        Assert.Contains("nota", deB);
        Assert.Contains("assumir", deB);
        Assert.All(new[] { "responder", "resolver", "duplicado" }, a => Assert.Contains(a, deA));
        Assert.All(new[] { "responder", "resolver", "duplicado" }, a => Assert.Contains(a, deCoord));
    }

    [Fact]
    public async Task Tipo_personalizado_ganha_a_funcao_ao_gravar()
    {
        var b = await Balcao.Criar(f);
        var numero = await b.Chamado(EmAtendimento);
        var tipo = await f.Tipo(b.Instituicao, "Coordenação X", "fila.atender");
        var u = await f.Usuario(b.Instituicao, [], tipo: tipo.Nome);
        await f.Db(b.Instituicao.Id, db => db.VincularSetores(u.Id, [b.Triagem.Id]));
        var c = await f.Entrar(b.Instituicao, u);
        Assert.Equal(HttpStatusCode.Forbidden, (await Balcao.Mensagem(c, numero, "Antes")).StatusCode);

        await f.Db(b.Instituicao.Id, async db =>
        {
            var t = await db.TiposDeUsuario.Include(x => x.Funcoes).SingleAsync(x => x.Id == tipo.Id);
            t.Redefinir(t.Nome, ["fila.atender", "chamados.intervir"]);
            await db.SaveChangesAsync();
        });

        Assert.Equal(HttpStatusCode.Created, (await Balcao.Mensagem(c, numero, "Depois")).StatusCode);
    }

    async Task<(Balcao, HttpClient, string)> ChamadoDoProprioAtendente()
    {
        var b = await Balcao.Criar(f);
        var u = await f.Usuario(b.Instituicao, [Papeis.Aluno, Papeis.Atendente]);
        await f.Db(b.Instituicao.Id, db => db.VincularSetores(u.Id, [b.Triagem.Id]));
        var c = await f.Entrar(b.Instituicao, u);
        var r = await c.PostAsJsonAsync("/api/atendimento-direto", new { descricao = "Preciso de ajuda com o meu boleto" });
        Assert.Equal(HttpStatusCode.Created, r.StatusCode);
        return (b, c, (await r.Json()).GetProperty("numero").GetString()!);
    }

    [Fact]
    public async Task Proprio_chamado_nao_aparece_na_fila_nem_na_busca()
    {
        var (b, c, numero) = await ChamadoDoProprioAtendente();
        var outro = await b.Chamado(Aberto);

        var fila = await (await c.GetAsync("/api/chamados?escopo=fila")).Json();
        var busca = await (await c.GetAsync("/api/chamados/busca?escopo=fila")).Json();

        var naFila = fila.EnumerateArray().Select(x => x.GetProperty("numero").GetString()).ToList();
        var naBusca = busca.GetProperty("itens").EnumerateArray().Select(x => x.GetProperty("numero").GetString()).ToList();
        Assert.DoesNotContain(numero, naFila);
        Assert.DoesNotContain(numero, naBusca);
        Assert.Contains(outro, naFila);
        Assert.Contains(outro, naBusca);
    }

    [Fact]
    public async Task Solicitante_atendente_e_aluno_no_proprio_chamado()
    {
        var (_, c, numero) = await ChamadoDoProprioAtendente();

        var assumir = await c.PostAsync($"/api/chamados/{numero}/assumir", null);
        var resolver = await c.PostAsJsonAsync($"/api/chamados/{numero}/resolver", new { texto = "Feito." });
        var nota = await Balcao.Mensagem(c, numero, "Nota", "NOTA");

        Assert.All(new[] { assumir, resolver, nota }, r => Assert.Equal(HttpStatusCode.Forbidden, r.StatusCode));
        Assert.DoesNotContain("assumir", await Acoes(c, numero));
    }

    [Fact]
    public async Task Atraso_sem_responsavel_nao_avisa_o_solicitante()
    {
        var (b, _, numero) = await ChamadoDoProprioAtendente();
        var solicitante = await f.Db(b.Instituicao.Id, db => db.Chamados.Where(x => x.Numero == numero).Select(x => x.SolicitanteId).SingleAsync());
        var email = await f.EmailDe(b.Instituicao, solicitante);
        var emailDeA = await f.EmailDe(b.Instituicao, b.A.Usuario.Id);
        await b.Recuar(numero, TimeSpan.FromHours(25));

        await f.Services.GetRequiredService<Agendador>().Executar();

        var emails = await f.EmailsDeAtraso(b.Instituicao);
        Assert.DoesNotContain(emails, e => e.Destinatario == email);
        Assert.Contains(emails, e => e.Destinatario == emailDeA);
    }
}
