# Checks: triagem-por-fluxo

Profile: ui
Plan: `.specs/features/triagem-por-fluxo/plan.md`

## Intent

Base `1fc30ef`. Plano aprovado pelo dono em 25/11 (AD-079). Provas: `dotnet test Esclari.Api.Tests` exit 0 (1452 testes) e `npm --prefix web test` exit 0.

## Checks

**C1** - Fluxo de "Não classificado" do semestre vence; categoria comum sem fluxo segue o fluxo de "Não classificado" e grava versão e etapa (AC 1, 3)
Proof: `dotnet test Esclari.Api.Tests --filter "FullyQualifiedName~NaoClassificadoTests.Fluxo_do_semestre_vence|FullyQualifiedName~NaoClassificadoTests.Categoria_sem_fluxo_segue"`

**C2** - Fluxo sem etapa resolvida cai no geral; geral sem etapa resolvida usa o setor da última etapa, sem fluxo gravado (AC 4, 5)
Proof: `dotnet test Esclari.Api.Tests --filter "FullyQualifiedName~NaoClassificadoTests.Fluxo_de_nao_classificado_sem_etapa|FullyQualifiedName~NaoClassificadoTests.Geral_sem_etapa_resolvida"`

**C3** - `POST /fluxos` aceita "Não classificado"; repetido `409`; rascunho do geral que não termina em setor `400` com `errors.etapas`; de curso aceita (AC 9–12)
Proof: `dotnet test Esclari.Api.Tests --filter "FullyQualifiedName~NaoClassificadoTests.Gestor_cria_fluxo"`

**C4** - Simulação sem etapa resolvida mostra o destino final (AC 13)
Proof: `dotnet test Esclari.Api.Tests --filter "FullyQualifiedName~NaoClassificadoTests.Simulacao_sem_etapa"`

**C5** - Setores sem `triagem` na resposta e ignorado no corpo (AC 16, 17)
Proof: `dotnet test Esclari.Api.Tests --filter "FullyQualifiedName~CadastroTests.Setor_ignora_triagem"`

**C6** - Setor do fluxo geral não desativa (`409`) (AC 18)
Proof: `dotnet test Esclari.Api.Tests --filter "FullyQualifiedName~NaoClassificadoTests.Setor_do_fluxo_geral_nao_desativa"`

**C7** - Instituição criada pelo console ou CLI tem o fluxo geral v1 com o setor Triagem (AC 20)
Proof: `dotnet test Esclari.Api.Tests --filter "FullyQualifiedName~PlataformaTests|FullyQualifiedName~InstituicaoComandoTests"`

**C8** - Migration cria o fluxo geral, remove coluna e índice e mantém o chamado (AC 21–23)
Proof: `dotnet test Esclari.Api.Tests --filter "FullyQualifiedName~TriagemViraFluxoMigracaoTests"`

**C9** - Aba Fluxos com "Destino final" e frase nova; aba Setores sem marca (AC 14, 15, 19)
Proof: `npm --prefix web test -- fluxos.test.tsx cadastros.test.tsx textos.test.tsx`

**C10** - Liderança como 1ª etapa de "Não classificado", atendimento direto, aviso e subida (AC 2, 6–8)
Proof: coberto pelas provas existentes de fluxo (mesmo `Proximo`); sem teste novo

**C11** - 360×780 e 844×390 (AC 24, 25)
Proof: e2e Playwright não rodado neste ciclo

## Coverage

| Set (size) | Member -> proof | Unproven |
| --- | --- | --- |
| `GET /api/admin/setores` statuses (3) | 200 C5 | 401 (sem check); 403 (só `RetratoTests` existente, sem check) |
| `POST /api/admin/setores` statuses (5) | 201 C5 | 400, 401, 409 (sem check); 403 (só `RetratoTests` existente, sem check) |
| `PUT /api/admin/setores/{id}` statuses (6) | 200 C5 · 409 C6 | 400, 401, 404 (sem check); 403 (só `RetratoTests` existente, sem check) |
| `POST /api/admin/fluxos` statuses (5) | 201 C3 · 409 C3 | 400 (`categoriaId` inexistente) e 401 (sem check); 403 (só `RetratoTests` existente, sem check) |
| `PUT /api/admin/fluxos/{id}/rascunho` statuses (5) | 200 C3 · 400 C3 | 401, 404 (sem check); 403 (só `RetratoTests` existente, sem check) |
| Landing doors (4) | door 1 C8 · door 2 C1, C2 · door 3 C3 · door 4 C5 | door 1: `Down` e o ramo `NOT EXISTS` sem prova; door 2 (b) com `comLideranca` sem prova (C10 sem teste, mutante vivo) |
| passos de `Rotear` (4) | (a) C1 · (b) C1 · (c) C2 · (d) C2 | (b) com `comLideranca` (atendimento direto): C10 sem teste |
| Relations (5) | Instituicao-Fluxo geral exatamente um C7, C8, C3 · Categoria "Não classificado"-Fluxo C3 · Fluxo-VersaoFluxo C7, C8 · VersaoFluxo-EtapaFluxo, última SETOR no geral C3 · EtapaFluxo-Setor C7, C8 | - |
| ordem de especificidade do AC 1 (3) | semestre do curso C1 · todos os cursos C1, C2 | curso: nenhum check prova curso vencendo o geral nem perdendo para o semestre |
| métodos de `/api/admin/setores*` sem `triagem`, AC 16 (3) | GET C5 · POST C5 · PUT C5 | - |
| recusas removidas, AC 17 (2) | "exatamente um setor de triagem" C5 · "não pode ser uma liderança" C5 | - |
| origens da instituição nova, AC 20 (2) | console C7 · CLI C7 | - |
| objetos removidos pela migration, AC 22 (2) | índice `ux_setor_triagem` C8 · coluna `setor.triagem` C8 | - |
| colunas do chamado mantidas, AC 22 (3) | `setor_id` C8 · `versao_fluxo_id` C8 · `etapa_ordem` C8 | - |
| abas no celular, AC 24 (2) | Setores C11 · Fluxos C11 | Setores, Fluxos: C11 não rodado; nenhum e2e abre a aba Fluxos com o selo "Destino final" |
| Critérios de aceite (25) | 1 C1 · 3 C1 · 4 C2 · 5 C2 · 9 C3 · 10 C3 · 11 C3 · 12 C3 · 13 C4 · 16 C5 · 17 C5 · 18 C6 · 20 C7 · 21 C8 · 22 C8 · 14 C9 · 15 C9 · 19 C9 | 2, 6, 7, 8 (C10 sem teste); 14 (linha do selo, mutante vivo); 23 (nenhum teste abre chamado depois da migration); 24, 25 (C11 e2e não rodado) |

## Swept

- validation: C3
- failure modes: C2; migration numa transação, sem check
- idempotency: C8, C3
- authorization: existing - `cadastros.gerenciar` nas rotas de admin
- concurrency: existing - `ux_fluxo_abrangencia` barra dois fluxos gerais criados ao mesmo tempo
- data lifecycle: C8
- dependency failure: n/a - roteamento só lê o banco
- state transitions: C1, C2, C10
- observability: existing - o chamado grava fluxo, versão e etapa; o evento de abertura e o `SUBIDA` já registram o caminho
