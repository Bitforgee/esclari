using System;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace Esclari.Api.Dados.Migracoes
{
    /// <inheritdoc />
    public partial class ConfiguracaoIa : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "embedding_provedor",
                table: "trecho_fonte",
                type: "character varying(20)",
                maxLength: 20,
                nullable: true);

            migrationBuilder.Sql("UPDATE trecho_fonte SET embedding_provedor = 'openai' WHERE embedding IS NOT NULL");

            migrationBuilder.Sql("""
                CREATE OR REPLACE FUNCTION protege_trecho_fonte() RETURNS trigger LANGUAGE plpgsql AS $$
                BEGIN
                    IF TG_OP = 'DELETE' THEN RAISE EXCEPTION 'trecho_fonte não aceita DELETE'; END IF;
                    IF NEW.texto IS DISTINCT FROM OLD.texto OR NEW.ordem IS DISTINCT FROM OLD.ordem
                       OR NEW.versao_artigo_id IS DISTINCT FROM OLD.versao_artigo_id OR NEW.versao_documento_id IS DISTINCT FROM OLD.versao_documento_id
                       OR NEW.instituicao_id IS DISTINCT FROM OLD.instituicao_id
                       OR (OLD.embedding IS NOT NULL AND NEW.embedding IS NOT NULL AND NEW.embedding IS DISTINCT FROM OLD.embedding) THEN
                        RAISE EXCEPTION 'trecho_fonte: só o embedding vazio e as tentativas podem mudar';
                    END IF;
                    RETURN NEW;
                END $$;
                """);

            migrationBuilder.CreateTable(
                name: "configuracao_ia",
                columns: table => new
                {
                    id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    instituicao_id = table.Column<long>(type: "bigint", nullable: false),
                    provedor = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    chave_protegida = table.Column<string>(type: "character varying(2000)", maxLength: 2000, nullable: true),
                    modelo = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: true),
                    modelo_embeddings = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: true),
                    atualizada_em = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_configuracao_ia", x => x.id);
                    table.ForeignKey(
                        name: "fk_configuracao_ia_instituicoes_instituicao_id",
                        column: x => x.instituicao_id,
                        principalTable: "instituicao",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateIndex(
                name: "ix_configuracao_ia_instituicao_id",
                table: "configuracao_ia",
                column: "instituicao_id",
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("""
                CREATE OR REPLACE FUNCTION protege_trecho_fonte() RETURNS trigger LANGUAGE plpgsql AS $$
                BEGIN
                    IF TG_OP = 'DELETE' THEN RAISE EXCEPTION 'trecho_fonte não aceita DELETE'; END IF;
                    IF NEW.texto IS DISTINCT FROM OLD.texto OR NEW.ordem IS DISTINCT FROM OLD.ordem
                       OR NEW.versao_artigo_id IS DISTINCT FROM OLD.versao_artigo_id OR NEW.versao_documento_id IS DISTINCT FROM OLD.versao_documento_id
                       OR NEW.instituicao_id IS DISTINCT FROM OLD.instituicao_id
                       OR (OLD.embedding IS NOT NULL AND NEW.embedding IS DISTINCT FROM OLD.embedding) THEN
                        RAISE EXCEPTION 'trecho_fonte: só o embedding vazio e as tentativas podem mudar';
                    END IF;
                    RETURN NEW;
                END $$;
                """);

            migrationBuilder.DropTable(
                name: "configuracao_ia");

            migrationBuilder.DropColumn(
                name: "embedding_provedor",
                table: "trecho_fonte");
        }
    }
}
