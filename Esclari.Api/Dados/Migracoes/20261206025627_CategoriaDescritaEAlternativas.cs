using System.Collections.Generic;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Esclari.Api.Dados.Migracoes
{
    /// <inheritdoc />
    public partial class CategoriaDescritaEAlternativas : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<List<long>>(
                name: "categorias_alternativas",
                table: "mensagem_conversa",
                type: "bigint[]",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "descricao",
                table: "categoria",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<List<string>>(
                name: "exemplos",
                table: "categoria",
                type: "text[]",
                nullable: false,
                defaultValueSql: "'{}'::text[]");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "categorias_alternativas",
                table: "mensagem_conversa");

            migrationBuilder.DropColumn(
                name: "descricao",
                table: "categoria");

            migrationBuilder.DropColumn(
                name: "exemplos",
                table: "categoria");
        }
    }
}
