using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Esclari.Api.Dados.Migracoes
{
    /// <inheritdoc />
    public partial class TriagemViraFluxo : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("""
                DO $$
                DECLARE r record; novo_fluxo bigint; nova_versao bigint;
                BEGIN
                  FOR r IN
                    SELECT s.instituicao_id, s.id AS setor_id, c.id AS categoria_id
                    FROM setor s
                    JOIN categoria c ON c.instituicao_id = s.instituicao_id AND c.padrao
                    WHERE s.triagem
                      AND NOT EXISTS (SELECT 1 FROM fluxo f WHERE f.instituicao_id = s.instituicao_id AND f.categoria_id = c.id AND f.curso_id IS NULL AND f.semestre IS NULL)
                  LOOP
                    INSERT INTO fluxo (instituicao_id, categoria_id) VALUES (r.instituicao_id, r.categoria_id) RETURNING id INTO novo_fluxo;
                    INSERT INTO versao_fluxo (instituicao_id, fluxo_id, numero, publicada_em) VALUES (r.instituicao_id, novo_fluxo, 1, now()) RETURNING id INTO nova_versao;
                    INSERT INTO etapa_fluxo (instituicao_id, versao_fluxo_id, ordem, destino, setor_id) VALUES (r.instituicao_id, nova_versao, 1, 'SETOR', r.setor_id);
                  END LOOP;
                END $$;
                """);

            migrationBuilder.DropIndex(
                name: "ux_setor_triagem",
                table: "setor");

            migrationBuilder.DropColumn(
                name: "triagem",
                table: "setor");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<bool>(
                name: "triagem",
                table: "setor",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.Sql("""
                UPDATE setor SET triagem = true
                WHERE id IN (
                  SELECT DISTINCT ON (f.instituicao_id) e.setor_id
                  FROM fluxo f
                  JOIN categoria c ON c.id = f.categoria_id AND c.padrao
                  JOIN versao_fluxo v ON v.fluxo_id = f.id AND v.publicada_em IS NOT NULL
                  JOIN etapa_fluxo e ON e.versao_fluxo_id = v.id
                  WHERE f.curso_id IS NULL AND f.semestre IS NULL AND e.setor_id IS NOT NULL
                  ORDER BY f.instituicao_id, v.numero DESC, e.ordem DESC);
                """);

            migrationBuilder.CreateIndex(
                name: "ux_setor_triagem",
                table: "setor",
                column: "instituicao_id",
                unique: true,
                filter: "triagem");
        }
    }
}
