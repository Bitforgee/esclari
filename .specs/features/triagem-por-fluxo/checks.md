# Checks: triagem-por-fluxo

Base `1fc30ef`. Plano aprovado pelo dono em 25/11 (AD-079). Provas: `dotnet test Esclari.Api.Tests` exit 0 (1452 testes) e `npm --prefix web test` exit 0.

| # | AC | Afirmação observável | Prova |
|---|---|---|---|
| C1 | 1, 3 | Fluxo de "Não classificado" do semestre vence; categoria comum sem fluxo segue o fluxo de "Não classificado" e grava versão e etapa | `NaoClassificadoTests.Fluxo_do_semestre_vence...`, `Categoria_sem_fluxo_segue...` |
| C2 | 4, 5 | Fluxo sem etapa resolvida cai no geral; geral sem etapa resolvida usa o setor da última etapa, sem fluxo gravado | `NaoClassificadoTests.Fluxo_de_nao_classificado_sem_etapa...`, `Geral_sem_etapa_resolvida...` |
| C3 | 9–12 | `POST /fluxos` aceita "Não classificado"; repetido `409`; rascunho do geral que não termina em setor `400` com `errors.etapas`; de curso aceita | `NaoClassificadoTests.Gestor_cria_fluxo...` |
| C4 | 13 | Simulação sem etapa resolvida mostra o destino final | `NaoClassificadoTests.Simulacao_sem_etapa...` |
| C5 | 16, 17 | Setores sem `triagem` na resposta e ignorado no corpo | `CadastroTests.Setor_ignora_triagem...` |
| C6 | 18 | Setor do fluxo geral não desativa (`409`) | `NaoClassificadoTests.Setor_do_fluxo_geral_nao_desativa` |
| C7 | 20 | Instituição criada pelo console ou CLI tem o fluxo geral v1 com o setor Triagem | `PlataformaTests`, `InstituicaoComandoTests` |
| C8 | 21–23 | Migration cria o fluxo geral, remove coluna e índice e mantém o chamado | `TriagemViraFluxoMigracaoTests` |
| C9 | 14, 15, 19 | Aba Fluxos com "Destino final" e frase nova; aba Setores sem marca | `fluxos.test.tsx`, `cadastros.test.tsx`, `textos.test.tsx` |
| C10 | 2, 6–8 | Liderança como 1ª etapa de "Não classificado", atendimento direto, aviso e subida | coberto pelas provas existentes de fluxo (mesmo `Proximo`); sem teste novo |
| C11 | 24, 25 | 360×780 e 844×390 | e2e Playwright não rodado neste ciclo |
