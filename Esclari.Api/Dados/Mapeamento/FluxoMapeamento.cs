using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Esclari.Api.Dados.Mapeamento;

public sealed class FluxoMapeamento : IEntityTypeConfiguration<Fluxo>
{
    public void Configure(EntityTypeBuilder<Fluxo> e)
    {
        e.HasOne<Categoria>().WithMany().HasForeignKey(x => x.CategoriaId);
        e.HasMany(x => x.Versoes).WithOne().HasForeignKey(v => v.FluxoId);
        e.HasIndex(x => new { x.InstituicaoId, x.CategoriaId }).IsUnique().HasDatabaseName("ux_fluxo_categoria");
    }
}
