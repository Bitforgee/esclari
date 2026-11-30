using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace Esclari.Api.Dados.Migracoes
{
    /// <inheritdoc />
    public partial class FluxosComCaminhos : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(name: "modalidade", table: "matricula", type: "text", nullable: true);
            migrationBuilder.AddColumn<string>(name: "turno", table: "matricula", type: "text", nullable: true);
            migrationBuilder.AddCheckConstraint(name: "ck_matricula_modalidade", table: "matricula", sql: "modalidade IS NULL OR modalidade IN ('PRESENCIAL','SEMIPRESENCIAL','EAD')");
            migrationBuilder.AddCheckConstraint(name: "ck_matricula_turno", table: "matricula", sql: "turno IS NULL OR turno IN ('MATUTINO','VESPERTINO','NOTURNO','INTEGRAL')");

            migrationBuilder.CreateTable(
                name: "caminho_fluxo",
                columns: table => new
                {
                    id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    instituicao_id = table.Column<long>(type: "bigint", nullable: false),
                    versao_fluxo_id = table.Column<long>(type: "bigint", nullable: false),
                    ordem = table.Column<int>(type: "integer", nullable: false),
                    padrao = table.Column<bool>(type: "boolean", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_caminho_fluxo", x => x.id);
                    table.CheckConstraint("ck_caminho_fluxo_ordem", "ordem BETWEEN 1 AND 10");
                    table.ForeignKey(
                        name: "fk_caminho_fluxo_instituicoes_instituicao_id",
                        column: x => x.instituicao_id,
                        principalTable: "instituicao",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "fk_caminho_fluxo_versoes_fluxo_versao_fluxo_id",
                        column: x => x.versao_fluxo_id,
                        principalTable: "versao_fluxo",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "condicao_caminho",
                columns: table => new
                {
                    id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    instituicao_id = table.Column<long>(type: "bigint", nullable: false),
                    caminho_fluxo_id = table.Column<long>(type: "bigint", nullable: false),
                    atributo = table.Column<string>(type: "text", nullable: false),
                    valor = table.Column<string>(type: "text", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_condicao_caminho", x => x.id);
                    table.CheckConstraint("ck_condicao_caminho_atributo", "atributo IN ('CURSO','SEMESTRE','TURNO','MODALIDADE')");
                    table.ForeignKey(
                        name: "fk_condicao_caminho_caminho_fluxo_caminho_fluxo_id",
                        column: x => x.caminho_fluxo_id,
                        principalTable: "caminho_fluxo",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "fk_condicao_caminho_instituicoes_instituicao_id",
                        column: x => x.instituicao_id,
                        principalTable: "instituicao",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateIndex(name: "ix_caminho_fluxo_instituicao_id", table: "caminho_fluxo", column: "instituicao_id");
            migrationBuilder.CreateIndex(name: "ix_caminho_fluxo_versao_fluxo_id_ordem", table: "caminho_fluxo", columns: new[] { "versao_fluxo_id", "ordem" }, unique: true);
            migrationBuilder.CreateIndex(name: "ux_caminho_fluxo_padrao", table: "caminho_fluxo", column: "versao_fluxo_id", unique: true, filter: "padrao");
            migrationBuilder.CreateIndex(name: "ix_condicao_caminho_caminho_fluxo_id_atributo_valor", table: "condicao_caminho", columns: new[] { "caminho_fluxo_id", "atributo", "valor" }, unique: true);
            migrationBuilder.CreateIndex(name: "ix_condicao_caminho_instituicao_id", table: "condicao_caminho", column: "instituicao_id");

            migrationBuilder.DropIndex(name: "ix_etapa_fluxo_versao_fluxo_id_ordem", table: "etapa_fluxo");
            migrationBuilder.AddColumn<long>(name: "caminho_fluxo_id", table: "etapa_fluxo", type: "bigint", nullable: true);
            migrationBuilder.AddColumn<long>(name: "caminho_fluxo_id", table: "chamado", type: "bigint", nullable: true);
            migrationBuilder.CreateIndex(name: "ix_etapa_fluxo_caminho_fluxo_id_ordem", table: "etapa_fluxo", columns: new[] { "caminho_fluxo_id", "ordem" }, unique: true);
            migrationBuilder.CreateIndex(name: "ix_etapa_fluxo_versao_fluxo_id", table: "etapa_fluxo", column: "versao_fluxo_id");
            migrationBuilder.CreateIndex(name: "ix_chamado_caminho_fluxo_id", table: "chamado", column: "caminho_fluxo_id");
            migrationBuilder.AddForeignKey(name: "fk_chamado_caminho_fluxo_caminho_fluxo_id", table: "chamado", column: "caminho_fluxo_id", principalTable: "caminho_fluxo", principalColumn: "id");
            migrationBuilder.AddForeignKey(name: "fk_etapa_fluxo_caminho_fluxo_caminho_fluxo_id", table: "etapa_fluxo", column: "caminho_fluxo_id", principalTable: "caminho_fluxo", principalColumn: "id", onDelete: ReferentialAction.Cascade);

            migrationBuilder.Sql(PassoUm);
            migrationBuilder.Sql(PassosDeFusao);

            migrationBuilder.AlterColumn<long>(name: "caminho_fluxo_id", table: "etapa_fluxo", type: "bigint", nullable: false, oldClrType: typeof(long), oldType: "bigint", oldNullable: true);
            migrationBuilder.AddCheckConstraint(name: "ck_chamado_caminho", table: "chamado", sql: "(caminho_fluxo_id IS NULL) = (versao_fluxo_id IS NULL) OR etapa_ordem IS NULL");

            migrationBuilder.DropForeignKey(name: "fk_fluxo_curso_curso_id", table: "fluxo");
            migrationBuilder.DropIndex(name: "ix_fluxo_curso_id", table: "fluxo");
            migrationBuilder.DropIndex(name: "ux_fluxo_abrangencia", table: "fluxo");
            migrationBuilder.DropCheckConstraint(name: "ck_fluxo_semestre", table: "fluxo");
            migrationBuilder.DropCheckConstraint(name: "ck_fluxo_semestre_com_curso", table: "fluxo");
            migrationBuilder.DropCheckConstraint(name: "ck_etapa_fluxo_posicao", table: "etapa_fluxo");
            migrationBuilder.DropColumn(name: "curso_id", table: "fluxo");
            migrationBuilder.DropColumn(name: "semestre", table: "fluxo");
            migrationBuilder.DropColumn(name: "pos_x", table: "etapa_fluxo");
            migrationBuilder.DropColumn(name: "pos_y", table: "etapa_fluxo");
            migrationBuilder.CreateIndex(name: "ux_fluxo_categoria", table: "fluxo", columns: new[] { "instituicao_id", "categoria_id" }, unique: true);
        }

        const string PassoUm = @"
INSERT INTO caminho_fluxo (instituicao_id, versao_fluxo_id, ordem, padrao)
SELECT instituicao_id, id, 1, true FROM versao_fluxo;
UPDATE etapa_fluxo e SET caminho_fluxo_id = c.id FROM caminho_fluxo c WHERE c.versao_fluxo_id = e.versao_fluxo_id;
UPDATE chamado ch SET caminho_fluxo_id = c.id FROM caminho_fluxo c WHERE c.versao_fluxo_id = ch.versao_fluxo_id;";

        const string PassosDeFusao = @"
DO $$
DECLARE excedente record;
BEGIN
    FOR excedente IN
        SELECT f.instituicao_id, f.categoria_id, COUNT(*) AS total
        FROM fluxo f
        WHERE f.curso_id IS NOT NULL
          AND EXISTS (SELECT 1 FROM versao_fluxo v WHERE v.fluxo_id = f.id AND v.publicada_em IS NOT NULL)
        GROUP BY f.instituicao_id, f.categoria_id
        HAVING COUNT(*) > 9
        ORDER BY f.instituicao_id, f.categoria_id
        LIMIT 1
    LOOP
        RAISE EXCEPTION 'A categoria % da instituição % tem % fluxos por curso ou semestre e um fluxo aceita no máximo 9 caminhos com condição. Junte ou apague fluxos dessa categoria e rode a migration de novo.', excedente.categoria_id, excedente.instituicao_id, excedente.total;
    END LOOP;
END $$;

CREATE TEMP TABLE _fusao AS
SELECT f.instituicao_id, f.categoria_id,
       COALESCE(MIN(f.id) FILTER (WHERE f.curso_id IS NULL), MIN(f.id)) AS mantido_id,
       CAST(NULL AS bigint) AS nova_versao_id
FROM fluxo f
WHERE EXISTS (SELECT 1 FROM fluxo x WHERE x.instituicao_id = f.instituicao_id AND x.categoria_id = f.categoria_id AND x.curso_id IS NOT NULL)
GROUP BY f.instituicao_id, f.categoria_id;

DELETE FROM versao_fluxo v USING fluxo f, _fusao m
WHERE v.fluxo_id = f.id AND v.publicada_em IS NULL AND f.instituicao_id = m.instituicao_id AND f.categoria_id = m.categoria_id;

CREATE TEMP TABLE _origem AS
SELECT f.id AS fluxo_id, f.instituicao_id, f.categoria_id, f.curso_id, f.semestre, cu.nome AS curso_nome,
       (SELECT c.id FROM caminho_fluxo c WHERE c.padrao AND c.versao_fluxo_id =
            (SELECT v.id FROM versao_fluxo v WHERE v.fluxo_id = f.id AND v.publicada_em IS NOT NULL ORDER BY v.numero DESC LIMIT 1)) AS caminho_id
FROM fluxo f
JOIN _fusao m ON m.instituicao_id = f.instituicao_id AND m.categoria_id = f.categoria_id
LEFT JOIN curso cu ON cu.id = f.curso_id;
DELETE FROM _origem WHERE caminho_id IS NULL;

CREATE TEMP TABLE _padrao_geral AS
SELECT ca.instituicao_id,
       (SELECT c.id FROM caminho_fluxo c WHERE c.padrao AND c.versao_fluxo_id =
            (SELECT v.id FROM versao_fluxo v WHERE v.fluxo_id = f.id AND v.publicada_em IS NOT NULL ORDER BY v.numero DESC LIMIT 1)) AS caminho_id
FROM categoria ca JOIN fluxo f ON f.categoria_id = ca.id AND f.curso_id IS NULL
WHERE ca.padrao;

INSERT INTO versao_fluxo (instituicao_id, fluxo_id, numero, publicada_em)
SELECT m.instituicao_id, m.mantido_id, COALESCE((SELECT MAX(v.numero) FROM versao_fluxo v WHERE v.fluxo_id = m.mantido_id), 0) + 1, now()
FROM _fusao m;

UPDATE _fusao m SET nova_versao_id = (SELECT v.id FROM versao_fluxo v WHERE v.fluxo_id = m.mantido_id ORDER BY v.numero DESC LIMIT 1);

CREATE TEMP TABLE _plano (
    instituicao_id bigint, categoria_id bigint, versao_id bigint, ordem int, padrao boolean,
    caminho_origem_id bigint, fluxo_origem_id bigint, curso_id bigint, semestre int, novo_caminho_id bigint);

INSERT INTO _plano (instituicao_id, categoria_id, versao_id, ordem, padrao, caminho_origem_id, fluxo_origem_id, curso_id, semestre)
SELECT o.instituicao_id, o.categoria_id, m.nova_versao_id,
       CAST(ROW_NUMBER() OVER (PARTITION BY o.instituicao_id, o.categoria_id ORDER BY (o.semestre IS NULL), o.curso_nome, o.semestre) AS int),
       false, o.caminho_id, o.fluxo_id, o.curso_id, o.semestre
FROM _origem o
JOIN _fusao m ON m.instituicao_id = o.instituicao_id AND m.categoria_id = o.categoria_id
WHERE o.curso_id IS NOT NULL;

INSERT INTO _plano (instituicao_id, categoria_id, versao_id, ordem, padrao, caminho_origem_id)
SELECT m.instituicao_id, m.categoria_id, m.nova_versao_id,
       CAST((SELECT COUNT(*) FROM _plano p WHERE p.instituicao_id = m.instituicao_id AND p.categoria_id = m.categoria_id) AS int) + 1,
       true,
       COALESCE(
           (SELECT o.caminho_id FROM _origem o WHERE o.instituicao_id = m.instituicao_id AND o.categoria_id = m.categoria_id AND o.curso_id IS NULL),
           (SELECT g.caminho_id FROM _padrao_geral g WHERE g.instituicao_id = m.instituicao_id))
FROM _fusao m;

INSERT INTO caminho_fluxo (instituicao_id, versao_fluxo_id, ordem, padrao)
SELECT instituicao_id, versao_id, ordem, padrao FROM _plano;
UPDATE _plano p SET novo_caminho_id = c.id FROM caminho_fluxo c WHERE c.versao_fluxo_id = p.versao_id AND c.ordem = p.ordem;

INSERT INTO condicao_caminho (instituicao_id, caminho_fluxo_id, atributo, valor)
SELECT instituicao_id, novo_caminho_id, 'CURSO', CAST(curso_id AS text) FROM _plano WHERE NOT padrao
UNION ALL
SELECT instituicao_id, novo_caminho_id, 'SEMESTRE', CAST(semestre AS text) FROM _plano WHERE NOT padrao AND semestre IS NOT NULL;

INSERT INTO etapa_fluxo (instituicao_id, versao_fluxo_id, caminho_fluxo_id, ordem, destino, setor_id, prazo_horas)
SELECT p.instituicao_id, p.versao_id, p.novo_caminho_id, e.ordem, e.destino, e.setor_id, e.prazo_horas
FROM _plano p JOIN etapa_fluxo e ON e.caminho_fluxo_id = p.caminho_origem_id;

UPDATE chamado ch SET versao_fluxo_id = NULL, caminho_fluxo_id = NULL, etapa_ordem = NULL, etapa_desde = NULL
FROM versao_fluxo v
JOIN _plano p ON p.fluxo_origem_id = v.fluxo_id
WHERE ch.versao_fluxo_id = v.id AND ch.etapa_ordem IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM etapa_fluxo e WHERE e.caminho_fluxo_id = p.novo_caminho_id AND e.ordem = ch.etapa_ordem);

UPDATE chamado ch SET versao_fluxo_id = p.versao_id, caminho_fluxo_id = p.novo_caminho_id
FROM versao_fluxo v
JOIN _plano p ON p.fluxo_origem_id = v.fluxo_id
WHERE ch.versao_fluxo_id = v.id;

DELETE FROM fluxo f USING _fusao m
WHERE f.instituicao_id = m.instituicao_id AND f.categoria_id = m.categoria_id AND f.id <> m.mantido_id;

DROP TABLE _plano;
DROP TABLE _padrao_geral;
DROP TABLE _origem;
DROP TABLE _fusao;";


        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "fk_chamado_caminho_fluxo_caminho_fluxo_id",
                table: "chamado");

            migrationBuilder.DropForeignKey(
                name: "fk_etapa_fluxo_caminho_fluxo_caminho_fluxo_id",
                table: "etapa_fluxo");

            migrationBuilder.DropTable(
                name: "condicao_caminho");

            migrationBuilder.DropTable(
                name: "caminho_fluxo");

            migrationBuilder.DropCheckConstraint(
                name: "ck_matricula_modalidade",
                table: "matricula");

            migrationBuilder.DropCheckConstraint(
                name: "ck_matricula_turno",
                table: "matricula");

            migrationBuilder.DropIndex(
                name: "ux_fluxo_categoria",
                table: "fluxo");

            migrationBuilder.DropIndex(
                name: "ix_etapa_fluxo_caminho_fluxo_id_ordem",
                table: "etapa_fluxo");

            migrationBuilder.DropIndex(
                name: "ix_etapa_fluxo_versao_fluxo_id",
                table: "etapa_fluxo");

            migrationBuilder.DropIndex(
                name: "ix_chamado_caminho_fluxo_id",
                table: "chamado");

            migrationBuilder.DropCheckConstraint(
                name: "ck_chamado_caminho",
                table: "chamado");

            migrationBuilder.DropColumn(
                name: "modalidade",
                table: "matricula");

            migrationBuilder.DropColumn(
                name: "turno",
                table: "matricula");

            migrationBuilder.DropColumn(
                name: "caminho_fluxo_id",
                table: "etapa_fluxo");

            migrationBuilder.DropColumn(
                name: "caminho_fluxo_id",
                table: "chamado");

            migrationBuilder.AddColumn<long>(
                name: "curso_id",
                table: "fluxo",
                type: "bigint",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "semestre",
                table: "fluxo",
                type: "integer",
                nullable: true);

            migrationBuilder.AddColumn<double>(
                name: "pos_x",
                table: "etapa_fluxo",
                type: "double precision",
                nullable: true);

            migrationBuilder.AddColumn<double>(
                name: "pos_y",
                table: "etapa_fluxo",
                type: "double precision",
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "ix_fluxo_curso_id",
                table: "fluxo",
                column: "curso_id");

            migrationBuilder.CreateIndex(
                name: "ux_fluxo_abrangencia",
                table: "fluxo",
                columns: new[] { "instituicao_id", "categoria_id", "curso_id", "semestre" },
                unique: true)
                .Annotation("Npgsql:NullsDistinct", false);

            migrationBuilder.AddCheckConstraint(
                name: "ck_fluxo_semestre",
                table: "fluxo",
                sql: "semestre BETWEEN 1 AND 12");

            migrationBuilder.AddCheckConstraint(
                name: "ck_fluxo_semestre_com_curso",
                table: "fluxo",
                sql: "semestre IS NULL OR curso_id IS NOT NULL");

            migrationBuilder.CreateIndex(
                name: "ix_etapa_fluxo_versao_fluxo_id_ordem",
                table: "etapa_fluxo",
                columns: new[] { "versao_fluxo_id", "ordem" },
                unique: true);

            migrationBuilder.AddCheckConstraint(
                name: "ck_etapa_fluxo_posicao",
                table: "etapa_fluxo",
                sql: "(pos_x IS NULL) = (pos_y IS NULL)");

            migrationBuilder.AddForeignKey(
                name: "fk_fluxo_curso_curso_id",
                table: "fluxo",
                column: "curso_id",
                principalTable: "curso",
                principalColumn: "id");
        }
    }
}
