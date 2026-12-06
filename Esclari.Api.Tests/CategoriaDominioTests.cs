using Esclari.Api.Dados;
using Esclari.Api.Dados.Cadastros;

namespace Esclari.Api.Tests;

public class CategoriaDominioTests
{
    [Theory]
    [InlineData("")]
    [InlineData("   ")]
    [InlineData(null)]
    public void Validar_nome_vazio_devolve_Invalido(string? nome)
    {
        Assert.Equal(new Invalido("Informe o nome da categoria."), Categoria.Validar(nome, true));
    }

    [Fact]
    public void Validar_limita_o_nome_a_100_caracteres()
    {
        Assert.Null(Categoria.Validar(new string('a', 100), true));
        Assert.Equal(new Invalido("Informe o nome da categoria."), Categoria.Validar(new string('a', 101), true));
    }

    [Fact]
    public void Validar_padrao_nao_renomeia_nem_desativa()
    {
        var padrao = Categoria.CriarPadrao();
        var motivo = new Invalido("A categoria \"Não classificado\" não pode ser renomeada nem desativada.");
        Assert.Equal(motivo, Categoria.Validar("Outro nome", true, padrao));
        Assert.Equal(motivo, Categoria.Validar("Não classificado", false, padrao));
        Assert.Null(Categoria.Validar("Não classificado", true, padrao));
        Assert.Null(Categoria.Validar("Outro nome", false, Categoria.Criar("Boletos")));
    }

    [Fact]
    public void Descrever_apara_a_descricao_e_os_exemplos_e_descarta_vazios()
    {
        var c = Categoria.Criar("Trancamento");

        c.Descrever("  Pedidos para trancar ou destrancar o curso ", ["quero trancar o curso", "  ", " como destranco minha matrícula "]);

        Assert.Equal("Pedidos para trancar ou destrancar o curso", c.Descricao);
        Assert.Equal(["quero trancar o curso", "como destranco minha matrícula"], c.Exemplos);
    }

    [Theory]
    [InlineData("")]
    [InlineData("   ")]
    [InlineData(null)]
    public void Descricao_vazia_vira_nula(string? descricao)
    {
        var c = Categoria.Criar("Trancamento");
        c.Descrever("antes", ["um"]);

        c.Descrever(descricao, null);

        Assert.Null(c.Descricao);
        Assert.Empty(c.Exemplos);
    }

    [Fact]
    public void Descricao_aceita_300_depois_de_aparada_e_recusa_301()
    {
        Assert.Null(Categoria.ValidarDescricao("  " + new string('a', 300) + "  "));
        Assert.Equal(new Invalido("A descrição tem no máximo 300 caracteres."), Categoria.ValidarDescricao(new string('a', 301)));
        Assert.Null(Categoria.ValidarDescricao(null));
    }

    [Fact]
    public void Exemplos_aceitam_5_de_120_e_recusam_6_ou_121()
    {
        var cinco = Enumerable.Range(1, 5).Select(n => n + new string('a', 119)).Cast<string?>().ToList();
        var limite = new Invalido("Use até 5 exemplos de até 120 caracteres.");

        Assert.Null(Categoria.ValidarExemplos(cinco));
        Assert.Null(Categoria.ValidarExemplos([.. cinco, "   "]));
        Assert.Equal(limite, Categoria.ValidarExemplos([.. cinco, "sexto"]));
        Assert.Equal(limite, Categoria.ValidarExemplos([new string('a', 121)]));
        Assert.Null(Categoria.ValidarExemplos(null));
    }

    [Theory]
    [InlineData("Trancar curso", " trancar CURSO ")]
    [InlineData("Trancar curso", " trancar  CURSO")]
    [InlineData("matrícula", "matricula")]
    public void Exemplo_repetido_ignorando_caixa_acento_e_espacos(string um, string outro)
    {
        Assert.Equal(new Invalido("Exemplo repetido."), Categoria.ValidarExemplos([um, outro]));
    }
}
