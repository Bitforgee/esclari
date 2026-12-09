using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Esclari.Api.Dados;
using Esclari.Api.Tests.Infra;

namespace Esclari.Api.Tests;

public class LiderVisaoTests(EsclariFactory f) : IClassFixture<EsclariFactory>
{
    [Fact]
    public async Task Detalhe_do_lider_com_transcricao_sem_fontes_anexos_nem_matricula()
    {
        var t = await Turma.Criar(f);
        var numero = await t.NaLideranca();
        var antes = await t.Detalhe(t.Lider!.Cliente, numero);
        Assert.Equal(["assumir", "nota", "resolver", "responder", "subir"], antes.GetProperty("acoes").EnumerateArray().Select(a => a.GetString()!).Order());
        Assert.True((await Balcao.Mensagem(t.Lider.Cliente, numero, "Vamos olhar isso")).IsSuccessStatusCode);
        Assert.True((await Balcao.Mensagem(t.Lider.Cliente, numero, "Anotação interna", tipo: "NOTA")).IsSuccessStatusCode);

        var d = await t.Detalhe(t.Lider.Cliente, numero);

        var transcricao = d.GetProperty("transcricao").EnumerateArray().ToList();
        Assert.Equal([("ALUNO", "preciso de ajuda com a nota"), ("ASSISTENTE", "Pode detalhar?")], transcricao.Select(m => (m.GetProperty("autor").GetString()!, m.GetProperty("texto").GetString()!)));
        Assert.All(transcricao, m => Assert.Equal(["autor", "criadaEm", "texto"], m.EnumerateObject().Select(p => p.Name).Order()));
        Assert.Equal(JsonValueKind.Null, d.GetProperty("matricula").GetProperty("numero").ValueKind);
        Assert.Equal(JsonValueKind.Null, d.GetProperty("categorias").ValueKind);
        Assert.Equal(JsonValueKind.Null, d.GetProperty("setores").ValueKind);
        Assert.Equal(JsonValueKind.Null, d.GetProperty("origemCategoria").ValueKind);
        Assert.Equal(t.Aluno.Usuario.Nome, d.GetProperty("solicitante").GetString());
        Assert.Equal("Dúvida sobre a nota da prova.", d.GetProperty("resumo").GetString());
        Assert.Equal(("ADS", 3), (d.GetProperty("matricula").GetProperty("curso").GetString(), d.GetProperty("matricula").GetProperty("semestre").GetInt32()));
        Assert.Contains("NOTA", d.GetProperty("mensagens").EnumerateArray().Select(m => m.GetProperty("tipo").GetString()));
        Assert.Contains("Vamos olhar isso", d.GetProperty("mensagens").EnumerateArray().Select(m => m.GetProperty("texto").GetString()));
        Assert.NotEqual(0, d.GetProperty("eventos").GetArrayLength());
        Assert.Equal(1, d.GetProperty("fluxo").GetProperty("etapa").GetInt32());
        Assert.Equal("LIDERANCA_SEMESTRE", d.GetProperty("fluxo").GetProperty("destino").GetString());
        var texto = d.GetRawText();
        var numeroDaMatricula = await f.Db(t.I.Id, db => db.Matriculas.Where(m => m.UsuarioId == t.Aluno.Usuario.Id).Select(m => m.Numero).SingleAsync());
        Assert.DoesNotContain(numeroDaMatricula, texto);

        var aluno = await t.Detalhe(t.ClienteAluno, numero);
        Assert.Equal(1, aluno.GetProperty("transcricao").EnumerateArray().Count(m => m.GetProperty("texto").GetString() == "preciso de ajuda com a nota"));
    }

    [Fact]
    public async Task Setores_do_detalhe_da_equipe_nao_oferecem_lideranca()
    {
        var t = await Turma.Criar(f);
        var financeiro = await f.Setor(t.I, "Financeiro");
        var numero = await t.NaLideranca();
        Assert.Equal(HttpStatusCode.OK, (await t.Lider!.Cliente.PostAsJsonAsync($"/api/chamados/{numero}/subir", new { motivo = "É da coordenação" })).StatusCode);

        var d = await t.Detalhe(t.Coord.Cliente, numero);

        var ofertados = d.GetProperty("setores").EnumerateArray().Select(s => s.GetProperty("id").GetInt64()).ToList();
        Assert.Contains(financeiro.Id, ofertados);
        Assert.DoesNotContain(t.Lideranca!.Id, ofertados);
    }

    [Fact]
    public async Task Lider_nao_reclassifica_nem_encaminha()
    {
        var t = await Turma.Criar(f);
        var numero = await t.NaLideranca();
        var outra = await f.Categoria(t.I, "Financeiro");

        var reclassificar = await t.Lider!.Cliente.PostAsJsonAsync($"/api/chamados/{numero}/reclassificar", new { categoriaId = outra.Id });
        var duplicado = await t.Lider.Cliente.PostAsJsonAsync($"/api/chamados/{numero}/duplicado", new { numeroOriginal = "ESC-000001" });
        var encaminhar = await t.Lider.Cliente.PostAsJsonAsync($"/api/chamados/{numero}/encaminhar", new { setorId = t.Coordenacao.Id, motivo = "Passa para a coordenação" });

        Assert.Equal([HttpStatusCode.Forbidden, HttpStatusCode.Forbidden, HttpStatusCode.Forbidden], [reclassificar.StatusCode, duplicado.StatusCode, encaminhar.StatusCode]);
        Assert.Equal(t.Lideranca!.Id, (await t.Ler(numero)).SetorId);
    }

    [Fact]
    public async Task Anexo_da_conversa_404_para_o_lider()
    {
        var t = await Turma.Criar(f);
        var conversa = await t.Conversa();
        var mensagem = await t.ClienteAluno.PostAsync($"/api/conversas/{conversa}/mensagens", new MultipartFormDataContent
        {
            { new StringContent("segue o comprovante"), "mensagem" },
            { new ByteArrayContent(Balcao.Arquivo(Balcao.Pdf, 200)), "anexos", "prova.pdf" },
        });
        Assert.True(mensagem.IsSuccessStatusCode, $"{(int)mensagem.StatusCode}");
        var numero = (await (await t.ClienteAluno.PostAsJsonAsync($"/api/conversas/{conversa}/transferir", new { })).Json()).GetProperty("numero").GetString()!;
        var anexo = await f.Db(t.I.Id, db => db.AnexosConversa.Select(a => a.Id).SingleAsync());

        var daConversa = (await t.Detalhe(t.Lider!.Cliente, numero)).GetProperty("transcricao");
        Assert.Contains("segue o comprovante", daConversa.EnumerateArray().Select(m => m.GetProperty("texto").GetString()));
        Assert.DoesNotContain("prova.pdf", daConversa.GetRawText());
        Assert.Equal(HttpStatusCode.NotFound, (await t.Lider.Cliente.GetAsync($"/api/conversas/anexos/{anexo}")).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await t.ClienteAluno.GetAsync($"/api/conversas/anexos/{anexo}")).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await t.Lider.Cliente.PostAsJsonAsync($"/api/chamados/{numero}/subir", new { motivo = "É da coordenação" })).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await t.Coord.Cliente.GetAsync($"/api/conversas/anexos/{anexo}")).StatusCode);
    }

    [Fact]
    public async Task Lider_perde_o_chamado_ao_subir()
    {
        var t = await Turma.Criar(f);
        var numero = await t.NaLideranca();
        Assert.Equal(HttpStatusCode.OK, (await t.Lider!.Cliente.GetAsync($"/api/chamados/{numero}")).StatusCode);

        var subiu = await t.Lider.Cliente.PostAsJsonAsync($"/api/chamados/{numero}/subir", new { motivo = "É assunto da coordenação" });

        Assert.Equal(HttpStatusCode.OK, subiu.StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await t.Lider.Cliente.GetAsync($"/api/chamados/{numero}")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await t.Lider.Cliente.PostAsJsonAsync($"/api/chamados/{numero}/subir", new { motivo = "De novo" })).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await t.Coord.Cliente.GetAsync($"/api/chamados/{numero}")).StatusCode);
        var chamado = await t.Ler(numero);
        Assert.Equal((t.Coordenacao.Id, 2, 0), (chamado.SetorId, chamado.EtapaOrdem, chamado.Encaminhamentos));
    }

    [Fact]
    public async Task Solicitante_atendente_ve_como_aluno()
    {
        var t = await Turma.Criar(f);
        var dupla = await f.Usuario(t.I, [Papeis.Aluno, Papeis.Atendente]);
        await f.Db(t.I.Id, db => db.VincularSetores(dupla.Id, t.Lideranca!.Id));
        var aluno = new Aluno(t.I, dupla, Semente.Senha, await f.Entrar(t.I, dupla));
        var numero = await t.Transferir(null, aluno);
        Assert.Equal(t.Lideranca!.Id, (await t.Ler(numero)).SetorId);

        var d = await t.Detalhe(aluno.Cliente, numero);

        Assert.Equal(JsonValueKind.Null, d.GetProperty("categorias").ValueKind);
        Assert.NotEqual(JsonValueKind.Null, d.GetProperty("matricula").GetProperty("numero").ValueKind);
        Assert.Equal(1, d.GetProperty("transcricao").EnumerateArray().Count(m => m.GetProperty("texto").GetString() == "preciso de ajuda com a nota"));
        Assert.Contains("cancelar", d.GetProperty("acoes").EnumerateArray().Select(a => a.GetString()));
        Assert.DoesNotContain("subir", d.GetProperty("acoes").EnumerateArray().Select(a => a.GetString()));
        Assert.Equal(HttpStatusCode.Forbidden, (await aluno.Cliente.PostAsJsonAsync($"/api/chamados/{numero}/subir", new { motivo = "Quero subir" })).StatusCode);
    }
}
