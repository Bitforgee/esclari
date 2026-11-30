using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Esclari.Api.Dados;
using Esclari.Api.Dados.Fluxos;
using Esclari.Api.Tests.Infra;
using static Esclari.Api.Tests.Infra.SementeAtendimento;

namespace Esclari.Api.Tests;

public class FluxoRastroTests(EsclariFactory f) : IClassFixture<EsclariFactory>
{
    [Fact]
    public async Task Detalhe_traz_fluxo_e_caminho()
    {
        var c = await Cadeia.Criar(f);
        var matricula = await f.Db(c.I.Id, db => db.Matriculas.SingleAsync(m => m.UsuarioId == c.Aluno.Usuario.Id));
        var curso = await f.Db(c.I.Id, db => db.Cursos.SingleAsync(x => x.Id == matricula.CursoId));
        var doCurso = await f.Categoria(c.I, "Do curso");
        var doSemestre = await f.Categoria(c.I, "Do semestre");
        var doTurno = await f.Categoria(c.I, "Do turno");
        await f.Fluxo(c.I, doCurso, curso.Id, null, Etapa(DestinosEtapa.Setor, c.Lideres.Id), Etapa(DestinosEtapa.Setor, c.Coordenacao.Id), Etapa(DestinosEtapa.Setor, c.Secretaria.Id));
        await f.Fluxo(c.I, doSemestre, curso.Id, matricula.Semestre, Etapa(DestinosEtapa.Setor, c.Lideres.Id), Etapa(DestinosEtapa.Setor, c.Coordenacao.Id));
        await f.Caminhos(c.I, doTurno, true, Caminho([Se(CondicaoCaminho.Turno, "NOTURNO")], Etapa(DestinosEtapa.Setor, c.Secretaria.Id)),
            Caminho([], Etapa(DestinosEtapa.Setor, c.Lideres.Id), Etapa(DestinosEtapa.Setor, c.Coordenacao.Id), Etapa(DestinosEtapa.Setor, c.Secretaria.Id)));

        foreach (var (categoria, ordem, totalDeCaminhos, total) in new (Categoria, int, int, int)[]
        {
            (c.Duvida, 1, 1, 2),
            (doCurso, 1, 2, 3),
            (doSemestre, 1, 2, 2),
            (doTurno, 2, 2, 3),
        })
        {
            var numero = await c.Transferir(categoria: categoria);

            var fluxo = (await c.Detalhe(c.A.Cliente, numero)).GetProperty("fluxo");

            Assert.Equal((1, (ordem, totalDeCaminhos), 1, total, "SETOR"),
                (fluxo.GetProperty("versao").GetInt32(), (fluxo.GetProperty("caminho").GetProperty("ordem").GetInt32(), fluxo.GetProperty("caminho").GetProperty("total").GetInt32()),
                 fluxo.GetProperty("etapa").GetInt32(), fluxo.GetProperty("total").GetInt32(), fluxo.GetProperty("destino").GetString()));
            Assert.False(fluxo.TryGetProperty("abrangencia", out _));
        }
        var subido = await c.Transferir();
        await c.Subir(c.A.Cliente, subido);
        var depois = (await c.Detalhe(c.B.Cliente, subido)).GetProperty("fluxo");
        Assert.Equal((1, 2), (depois.GetProperty("versao").GetInt32(), depois.GetProperty("etapa").GetInt32()));
    }

    [Fact]
    public async Task Direto_entra_no_fluxo_geral_e_encaminhado_fica_sem_fluxo()
    {
        var c = await Cadeia.Criar(f);
        var triagem = await f.Db(c.I.Id, db => db.Setores.SingleAsync(s => s.Nome == "Triagem"));
        var daTriagem = await f.Atendente(c.I, triagem);
        var direto = await c.Direto();
        var encaminhado = await c.Transferir();
        await c.A.Cliente.PostAsJsonAsync($"/api/chamados/{encaminhado}/encaminhar", new { setorId = c.Secretaria.Id, motivo = "É da secretaria." });

        var doDireto = await c.Detalhe(daTriagem.Cliente, direto);
        var doEncaminhado = await c.Detalhe(c.C.Cliente, encaminhado);

        Assert.Equal(JsonValueKind.Object, doDireto.GetProperty("fluxo").ValueKind);
        Assert.Equal(JsonValueKind.Null, doEncaminhado.GetProperty("fluxo").ValueKind);
        Assert.Equal(JsonValueKind.Null, (await c.Detalhe(c.Aluno.Cliente, direto)).GetProperty("fluxo").ValueKind);
    }
}
