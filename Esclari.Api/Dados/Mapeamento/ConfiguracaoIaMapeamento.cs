using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Esclari.Api.Dados.Mapeamento;

public sealed class ConfiguracaoIaMapeamento : IEntityTypeConfiguration<ConfiguracaoIa>
{
    public void Configure(EntityTypeBuilder<ConfiguracaoIa> e)
    {
        e.HasIndex(x => x.InstituicaoId).IsUnique();
        e.Property(x => x.Provedor).HasMaxLength(20).IsRequired();
        e.Property(x => x.ChaveProtegida).HasMaxLength(2000);
    }
}
