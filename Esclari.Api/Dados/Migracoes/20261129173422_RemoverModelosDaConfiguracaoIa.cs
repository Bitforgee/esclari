using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Esclari.Api.Dados.Migracoes
{
    /// <inheritdoc />
    public partial class RemoverModelosDaConfiguracaoIa : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "modelo",
                table: "configuracao_ia");

            migrationBuilder.DropColumn(
                name: "modelo_embeddings",
                table: "configuracao_ia");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "modelo",
                table: "configuracao_ia",
                type: "character varying(100)",
                maxLength: 100,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "modelo_embeddings",
                table: "configuracao_ia",
                type: "character varying(100)",
                maxLength: 100,
                nullable: true);
        }
    }
}
