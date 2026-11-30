using System.Net;
using System.Net.Http.Json;
using Microsoft.EntityFrameworkCore;
using Esclari.Api.Dados;
using Esclari.Api.Tests.Infra;
using static Esclari.Api.Dados.Chamados.EstadosChamado;

namespace Esclari.Api.Tests;

public class FluxoPrazoTests(EsclariFactory f) : IClassFixture<EsclariFactory>
{
    static readonly TimeSpan Dois = TimeSpan.FromHours(48);

    async Task<string> Atendido(Cadeia c)
    {
        var numero = await c.Transferir();
        await c.A.Cliente.PostAsync($"/api/chamados/{numero}/assumir", null);
        return numero;
    }

    [Fact]
    public async Task Sobe_no_prazo_e_nao_antes()
    {
        var c = await Cadeia.Criar(f, prazoPrimeira: 48);
        var aberto = await c.Transferir();
        var emAtendimento = await Atendido(c);
        var antes = await c.Transferir();
        await c.EntrouNaEtapaHa(aberto, Dois);
        await c.EntrouNaEtapaHa(emAtendimento, Dois);
        await c.EntrouNaEtapaHa(antes, Dois - TimeSpan.FromHours(1));

        await c.Agendador.Executar();

        foreach (var numero in new[] { aberto, emAtendimento })
        {
            var chamado = await c.Ler(numero);
            Assert.Equal((c.Coordenacao.Id, 2, Aberto, null), (chamado.SetorId, chamado.EtapaOrdem, chamado.Estado, chamado.ResponsavelId));
        }
        var cedo = await c.Ler(antes);
        Assert.Equal((c.Lideres.Id, 1), (cedo.SetorId, cedo.EtapaOrdem));
    }

    [Fact]
    public async Task Subida_do_agendador_registra_o_prazo_da_etapa()
    {
        foreach (var horas in new[] { 48, 12 })
        {
            var c = await Cadeia.Criar(f, prazoPrimeira: horas);
            var numero = await Atendido(c);
            await c.EntrouNaEtapaHa(numero, TimeSpan.FromHours(horas));

            await c.Agendador.Executar();

            var eventos = await c.Eventos(numero);
            var subida = Assert.Single(eventos, e => e.Tipo == "SUBIDA");
            Assert.Equal((null, "Líderes", "Coordenação", $"Sem resposta em {horas} horas"), (subida.AtorId, subida.De, subida.Para, subida.Detalhe));
            var chamado = await c.Ler(numero);
            Assert.Equal((Aberto, null, 0), (chamado.Estado, chamado.ResponsavelId, chamado.Encaminhamentos));
            Assert.Contains(eventos, e => e is { Tipo: "ATRIBUICAO", De: not null, Para: null });
            Assert.Equal(0, await f.Db(c.I.Id, db => db.MensagensChamado.CountAsync(m => m.ChamadoId == chamado.Id)));
        }
    }

    [Fact]
    public async Task Duas_subidas_simultaneas_uma_so()
    {
        var c = await Cadeia.Criar(f, prazoPrimeira: 48, prazoSegunda: 48, tresEtapas: true);

        var duas = await Atendido(c);
        await c.EntrouNaEtapaHa(duas, Dois);
        await Task.WhenAll(c.Agendador.Executar(), c.Agendador.Executar());
        Assert.Equal(2, (await c.Ler(duas)).EtapaOrdem);
        Assert.Single(await c.Eventos(duas), e => e.Tipo == "SUBIDA");

        var junto = await Atendido(c);
        await c.EntrouNaEtapaHa(junto, Dois);
        var respostas = await Task.WhenAll(c.Subir(c.A.Cliente, junto), Task.Run(async () => { await c.Agendador.Executar(); return new HttpResponseMessage(HttpStatusCode.NoContent); }));
        Assert.Contains(respostas[0].StatusCode, new[] { HttpStatusCode.OK, HttpStatusCode.Conflict, HttpStatusCode.NotFound });
        Assert.Equal(2, (await c.Ler(junto)).EtapaOrdem);
        Assert.Single(await c.Eventos(junto), e => e.Tipo == "SUBIDA");
    }

    [Fact]
    public async Task Resposta_da_equipe_na_etapa_segura_o_chamado()
    {
        var c = await Cadeia.Criar(f, prazoPrimeira: 48);
        var t0 = f.Relogio.GetUtcNow().UtcDateTime;
        var respondido = await Atendido(c);
        Assert.Equal(HttpStatusCode.Created, (await Balcao.Mensagem(c.A.Cliente, respondido, "Estou vendo.")).StatusCode);
        var antigo = await Atendido(c);
        await Balcao.Mensagem(c.A.Cliente, antigo, "Resposta da etapa anterior.");
        var nota = await Atendido(c);
        await Balcao.Mensagem(c.A.Cliente, nota, "Só uma nota.", "NOTA");
        await Balcao.Mensagem(c.Aluno.Cliente, nota, "Alguém aí?");

        f.Relogio.Advance(TimeSpan.FromHours(49));
        Task Entrou(string numero, DateTime quando) => f.Db(c.I.Id, db => db.Chamados.Where(x => x.Numero == numero).ExecuteUpdateAsync(s => s.SetProperty(x => x.EtapaDesde, quando)));
        await Entrou(respondido, t0 - TimeSpan.FromHours(1));
        await Entrou(antigo, t0 + TimeSpan.FromHours(1));
        await Entrou(nota, t0 - TimeSpan.FromHours(1));

        await c.Agendador.Executar();

        Assert.Equal((c.Lideres.Id, 1), ((await c.Ler(respondido)).SetorId, (await c.Ler(respondido)).EtapaOrdem));
        Assert.Equal(2, (await c.Ler(antigo)).EtapaOrdem);
        Assert.Equal(2, (await c.Ler(nota)).EtapaOrdem);
    }

    [Fact]
    public async Task Aguardando_aluno_nao_sobe()
    {
        var c = await Cadeia.Criar(f, prazoPrimeira: 48);
        var numero = await Atendido(c);
        await f.Db(c.I.Id, db => db.Chamados.Where(x => x.Numero == numero)
            .ExecuteUpdateAsync(s => s.SetProperty(x => x.Estado, AguardandoAluno).SetProperty(x => x.AguardandoDesde, f.Relogio.GetUtcNow().UtcDateTime)));
        await c.EntrouNaEtapaHa(numero, Dois);

        await c.Agendador.Executar();

        var chamado = await c.Ler(numero);
        Assert.Equal((AguardandoAluno, c.Lideres.Id, 1), (chamado.Estado, chamado.SetorId, chamado.EtapaOrdem));
        Assert.DoesNotContain(await c.Eventos(numero), e => e.Tipo == "SUBIDA");
    }

    [Fact]
    public async Task Prazo_vem_da_etapa_do_caminho_do_chamado()
    {
        var c = await Cadeia.ComDoisCaminhos(f);
        var cedo = await c.Transferir();
        var noPrazo = await c.Transferir();
        await c.EntrouNaEtapaHa(cedo, TimeSpan.FromHours(30));
        await c.EntrouNaEtapaHa(noPrazo, TimeSpan.FromHours(72));

        await c.Agendador.Executar();

        var naoSubiu = await c.Ler(cedo);
        Assert.Equal((c.Coordenacao.Id, 1), (naoSubiu.SetorId, naoSubiu.EtapaOrdem));
        var subiu = await c.Ler(noPrazo);
        Assert.Equal((c.Secretaria.Id, 2, Aberto), (subiu.SetorId, subiu.EtapaOrdem, subiu.Estado));
        var subida = Assert.Single(await c.Eventos(noPrazo), e => e.Tipo == "SUBIDA");
        Assert.Equal((null, "Coordenação", "Secretaria", "Sem resposta em 72 horas"), (subida.AtorId, subida.De, subida.Para, subida.Detalhe));
    }
}
