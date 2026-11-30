using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Esclari.Api.Dados.Mapeamento;

public sealed class CaminhoFluxoMapeamento : IEntityTypeConfiguration<CaminhoFluxo>
{
    public void Configure(EntityTypeBuilder<CaminhoFluxo> e)
    {
        e.HasMany(x => x.Etapas).WithOne().HasForeignKey(x => x.CaminhoFluxoId);
        e.HasMany(x => x.Condicoes).WithOne().HasForeignKey(x => x.CaminhoFluxoId);
        e.HasIndex(x => new { x.VersaoFluxoId, x.Ordem }).IsUnique();
        e.HasIndex(x => x.VersaoFluxoId).IsUnique().HasFilter("padrao").HasDatabaseName("ux_caminho_fluxo_padrao");
        e.ToTable(t => t.HasCheckConstraint("ck_caminho_fluxo_ordem", "ordem BETWEEN 1 AND 10"));
    }
}
