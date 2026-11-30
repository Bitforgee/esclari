using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Esclari.Api.Dados.Mapeamento;

public sealed class MatriculaMapeamento : IEntityTypeConfiguration<Matricula>
{
    public void Configure(EntityTypeBuilder<Matricula> e)
    {
        e.Property(x => x.Numero).HasMaxLength(20);
        e.HasIndex(x => new { x.InstituicaoId, x.Numero }).IsUnique();
        e.ToTable(t =>
        {
            t.HasCheckConstraint("ck_matricula_turno", "turno IS NULL OR turno IN ('MATUTINO','VESPERTINO','NOTURNO','INTEGRAL')");
            t.HasCheckConstraint("ck_matricula_modalidade", "modalidade IS NULL OR modalidade IN ('PRESENCIAL','SEMIPRESENCIAL','EAD')");
        });
    }
}
