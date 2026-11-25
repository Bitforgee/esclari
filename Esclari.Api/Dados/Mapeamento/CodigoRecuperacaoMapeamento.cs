using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Esclari.Api.Dados.Mapeamento;

public sealed class CodigoRecuperacaoMapeamento : IEntityTypeConfiguration<CodigoRecuperacao>
{
    public void Configure(EntityTypeBuilder<CodigoRecuperacao> e)
    {
        e.Property(x => x.Hash).HasColumnType("char(64)");
        e.HasIndex(x => new { x.UsuarioId, x.Hash }).IsUnique();
        e.HasOne<Usuario>().WithMany().HasForeignKey(x => x.UsuarioId).OnDelete(DeleteBehavior.Cascade);
    }
}
