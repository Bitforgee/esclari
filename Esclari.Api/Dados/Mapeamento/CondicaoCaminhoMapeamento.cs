using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Esclari.Api.Dados.Mapeamento;

public sealed class CondicaoCaminhoMapeamento : IEntityTypeConfiguration<CondicaoCaminho>
{
    public void Configure(EntityTypeBuilder<CondicaoCaminho> e)
    {
        e.HasIndex(x => new { x.CaminhoFluxoId, x.Atributo, x.Valor }).IsUnique();
        e.ToTable(t => t.HasCheckConstraint("ck_condicao_caminho_atributo", "atributo IN ('CURSO','SEMESTRE','TURNO','MODALIDADE')"));
    }
}
