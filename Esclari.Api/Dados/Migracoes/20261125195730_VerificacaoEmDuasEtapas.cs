using System;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace Esclari.Api.Dados.Migracoes
{
    /// <inheritdoc />
    public partial class VerificacaoEmDuasEtapas : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "totp_segredo",
                table: "usuario",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<long>(
                name: "totp_ultimo_passo",
                table: "usuario",
                type: "bigint",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "versao_sessao",
                table: "usuario",
                type: "integer",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.CreateTable(
                name: "codigo_recuperacao",
                columns: table => new
                {
                    id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    instituicao_id = table.Column<long>(type: "bigint", nullable: false),
                    usuario_id = table.Column<long>(type: "bigint", nullable: false),
                    hash = table.Column<string>(type: "char(64)", nullable: false),
                    usado_em = table.Column<DateTime>(type: "timestamp with time zone", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_codigo_recuperacao", x => x.id);
                    table.ForeignKey(
                        name: "fk_codigo_recuperacao_instituicoes_instituicao_id",
                        column: x => x.instituicao_id,
                        principalTable: "instituicao",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "fk_codigo_recuperacao_usuarios_usuario_id",
                        column: x => x.usuario_id,
                        principalTable: "usuario",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "ix_codigo_recuperacao_instituicao_id",
                table: "codigo_recuperacao",
                column: "instituicao_id");

            migrationBuilder.CreateIndex(
                name: "ix_codigo_recuperacao_usuario_id_hash",
                table: "codigo_recuperacao",
                columns: new[] { "usuario_id", "hash" },
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "codigo_recuperacao");

            migrationBuilder.DropColumn(
                name: "totp_segredo",
                table: "usuario");

            migrationBuilder.DropColumn(
                name: "totp_ultimo_passo",
                table: "usuario");

            migrationBuilder.DropColumn(
                name: "versao_sessao",
                table: "usuario");
        }
    }
}
