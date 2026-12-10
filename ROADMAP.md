# Esclari: roadmap

- **Data:** 18/11/2026 (em 15-17/11: `renomear-esclari` (troca de nome para Esclari, AD-058/AD-059), `esclari-pendencias`, `indicadores-claros` (PASS com risco aceito, AD-060/AD-061), `marca-esclari`, `interface-marca-esclari` e `seletor-de-cor` (PASS), `filtros-e-relatorios` (PASS na rodada 3, AD-066/AD-067). Em 17-18/11 foram construídas `validade-do-conhecimento` (AD-069), `prazos-de-atendimento` (AD-068) e `artigo-a-partir-do-chamado` (AD-070). Essas três tiveram uma rodada em FAIL, com 1 check reprovado cada (C23, C22 e C14), corrigido só com testes em `c06eaa2`, `6ddc5c2` e `061f8d5`, e fecharam com PASS numa rodada escopada em 18/11 (só os checks reprovados e os gaps, sem injeção de falta nem suíte inteira). Falta ainda: `crapper` e `dryer` noutro computador (AD-044), verificar `mobile-m1-casca`, `cadastros-fluxo-visual` e `mobile-m0`, decidir `historico-frases`, a Etapa 5 (dados da Univag) e o `git push` dos commits posteriores a 17/11, que pede o "ok" do dono. O trabalho continua direto na `main`, sem PR (AD-043).)
- **Base:**
  - `openspec/changes/archive/2026-11-01-mvp-one/proposal.md`: o que entra no MVP, slices S1 a S13;
  - `openspec/changes/archive/2026-11-01-mvp-one/tasks.md`: os 195 critérios com prova e as decisões tomadas no build (`## Handoff`);
  - `openspec/changes/archive/2026-11-02-rag/proposal.md` e `checks.md`: o RAG (Etapa 4), 46 checks;
  - `openspec/changes/archive/2026-11-02-refatoracao-solid/proposal.md` e `checks.md`: a refatoração (Etapa 4b), 36 critérios, 39 checks;
  - `openspec/changes/archive/2026-11-02-vertical-slice-completa/`: um arquivo por caso de uso com `Mediator` (Etapa 4c), 31 checks;
  - `openspec/changes/archive/2026-11-02-interface-nova/`: shadcn/ui e Tailwind no `web/` (Etapa 4c), 61 critérios, 94 checks;
  - `openspec/changes/archive/2026-11-02-dominio-e-contratos/`: domínio rico e contratos por caso de uso (Etapa 4c), 28 critérios, 41 checks;
  - `openspec/changes/archive/2026-11-02-arquivos-minio/`: anexos e PDFs no MinIO (Etapa 4c), 25 critérios, 30 checks;
  - `openspec/changes/archive/2026-11-02-tempo-real-signalr/`: telas atualizadas pelo hub SignalR (Etapa 4c), 51 checks;
  - `openspec/changes/archive/2026-11-02-web-push/`: aviso ao aluno com o app fechado (Etapa 4c), 29 critérios, 53 checks;
  - `openspec/changes/archive/2026-11-04-anexos-assistente/`: fotos e PDFs na conversa, lidos pela IA (04/11), 29 critérios, 40 checks;
  - `openspec/changes/archive/2026-11-04-aparencia-instituicao/`: aparência por instituição, revisão visual e celular (04/11), 53 critérios, 64 checks;
  - `openspec/changes/archive/2026-11-04-protecao-injecao/`: proteção contra prompt injection (04/11), 9 checks;
  - `openspec/changes/archive/2026-11-04-instituicoes-plataforma/`: tela de instituições para o papel `OPERADOR` (04/11), 28 critérios, 38 checks;
  - `openspec/changes/archive/2026-11-04-revisao-ux/`: pesquisa, auditoria, plano e 73 checks da revisão de UI/UX (04/11);
  - `openspec/changes/archive/2026-11-04-push-com-marca/`, `identidade-visual/`, `estrutura-visual/`: aviso com a marca e o visual (05/11);
  - `openspec/changes/archive/2026-11-05-historico-frases/`: autor certo em cada frase do Histórico (05/11), 11 checks;
  - `openspec/changes/archive/2026-11-08-fluxos-atendimento/`, `base-fluxos/`, `cadastros-fluxo-visual/`, `mobile-m0/`, `pastas-padrao-dotnet/`: fluxos configuráveis, correções da base (E0), cadastros e editor n8n, correções do celular e pastas `Esclari.Api/` (08/11);
  - `openspec/changes/archive/2026-11-08-chat-linha-do-tempo/`, `editor-fluxo-integrado/`, `aparencia-enxuta/`, `remover-comentarios/`: linha do tempo do chamado, editor de fluxo como página, aparência enxuta e código sem comentários (09/11);
  - `openspec/changes/archive/2026-11-10-integracao-moodle/`, `integracoes-admin/`, `mcp-one/`: login pelo Moodle (LTI 1.3), aba Integrações e servidor MCP (10/11);
  - `openspec/changes/archive/2026-11-12-mobile-m1-casca/`: barra de navegação inferior no celular (11/11);
  - `openspec/changes/archive/2026-11-13-refatoracao-back-limpa/`: refatoração do `Esclari.Api` sem mudar rotas, JSON nem schema (12-13/11), 104 checks;
  - `openspec/changes/archive/2026-11-14-fatias-em-subpastas/`: uma subpasta por assunto dentro das fatias da API e de `web/src/administracao` (13/11), 19 checks;
  - `openspec/changes/archive/2026-11-15-renomear-esclari/`, `esclari-pendencias/`, `indicadores-claros/`, `marca-esclari/`, `interface-marca-esclari/`, `seletor-de-cor/`: nome Esclari, painel de indicadores, marca e paleta (15-17/11);
  - `openspec/changes/archive/2026-11-17-filtros-e-relatorios/`, `validade-do-conhecimento/`, `prazos-de-atendimento/`, `artigo-a-partir-do-chamado/`: busca e exportação de chamados, validade do conhecimento, prazos de atendimento e artigo a partir do chamado (17-18/11), AD-066 a AD-071;
  - `openspec/historico/prompt-evolucao-one.md`: plano-mestre da evolução (fluxos em grafo, perfis e permissões, personalização, UX), épicos E0 a E8;
  - `openspec/historico/prompt-mobile-first.md`: o app instalado no celular como experiência principal, épicos M0 a M4;
  - `openspec/decisoes.md`: decisões AD-001 a AD-071;
  - `AGENTS.md`: instruções para qualquer agente de IA no repositório (fluxo SDD, arquitetura, testes, colaboração);
  - `openspec/changes/archive/2026-11-01-mvp-one/glpi-referencia.md`: o que foi aproveitado do GLPI.
- **Substitui:** `D:\One\One\roadmap.md` (23/09/2026). Aquele roadmap ainda deixava
  multi-instituição para a Fase 7 e mostrava o artigo ao aluno, duas coisas que mudaram.
- **Regra:** uma etapa só fecha quando os critérios dela estão provados por teste. A data é meta;
  quem decide é o critério de saída.

## O produto em uma frase

Helpdesk acadêmico automatizado para várias instituições, no modelo de atendimento de banco:
- um assistente de IA tenta resolver usando a base interna de orientações da instituição;
- o aluno pode pedir um atendente a qualquer momento;
- o caso chega ao setor certo com protocolo e contexto, sem o aluno repetir nada;
- a instituição mede tudo.

A Univag é o primeiro cliente.

## Antes da banca: o que entra acima do congelamento (decisão de 18/11)

O congelamento de código de 17/11 a 20/11 (só correção de bug) foi levantado pelo dono em 18/11 para quatro features, nesta ordem (AD-072). Cada uma segue o fluxo SDD (plano aprovado, checks, build, verificação independente) e só entra na banca se fechar com PASS; o que não fechar até 19/11 sai da demonstração e volta para depois.

| Ordem | Feature | Depende de | O que a banca vê |
| --- | --- | --- | --- |
| 1 | `marca-padrao-esclari` | nada | toda instituição nova com a identidade do Esclari, trocável pela gestão |
| 2 | `console-da-plataforma` | nada | entrada própria da equipe, saúde por instituição e auditoria |
| 3 | `implantacao-de-instituicao` | 2 | criar uma instituição, aplicar a carga e criar a equipe sem servidor |
| 4 | `parametros-por-instituicao` | 2 | prazos próprios por instituição na aba Parâmetros |

Risco: são quatro features em dois dias. A ordem acima é a de corte: se faltar tempo, sai primeiro a 4, depois a 3. O ensaio com a chave real da OpenAI e a hospedagem da Etapa 5 continuam obrigatórios e não podem ser empurrados por elas.

## Datas fixas

| Data | Marco | O que precisa estar pronto |
| --- | --- | --- |
| 13/11/2026 (qui) | 1ª versão no AVA | entrar, conversar com o assistente e ver a resposta conferida |
| 20/11/2026 (qui) | Aplicação para a banca | todos os slices P1 funcionando de ponta a ponta, hospedados, com os dados da Univag |
| 27/11/2026 (sex) | Entrega final | P2 que couber, documento ABNT atualizado, relatório de verificação |

## Atualização de 09/12/2026

| Entrega | Estado |
|---|---|
| Marca da Univag (`marca-univag-na-producao`) | Aplicada em produção: cor, logo, ícone, foto e textos do login. Falta a conferência no navegador (4.3), a troca da senha do servidor pelo dono (5.2) e a verificação independente |
| Fluxo aluno > líder do semestre > coordenação (`fluxo-lider-coordenacao-ti`) | Configurado em produção. Falta o ensaio de ponta a ponta com o assistente real e a verificação independente |
| Líder vê a conversa do aluno (`lider-ve-a-conversa`, AD-103) | Publicado. Falta a verificação independente |
| Acesso de demonstração (`acesso-do-avaliador`, AD-104) | Publicado, com verificação independente **aprovada** na rodada 2. Três botões (aluno, líder de semestre e gestor) numa instituição separada, só com dados fictícios. **Provisório:** sai do ar quando a avaliação terminar |

Riscos aceitos enquanto o acesso de demonstração estiver no ar: ver `openspec/changes/acesso-do-avaliador/verification.md`.

## Onde estamos (18/11/2026)

O código do MVP inteiro (P1, P2 e P3) e o RAG ficaram prontos bem antes das datas. O que falta
para a banca deixou de ser código: a verificação do RAG fechar, dados reais, chave da OpenAI,
hospedagem e ensaio.

| Item | Estado |
| --- | --- |
| MVP (`mvp-one`) | 195 checks provados; verificação independente **aprovada** em 02/11 (rodada 9) |
| RAG (`rag`) | 46 checks provados; verificação independente **aprovada** em 02/11 (rodada 3). As rodadas 1 e 2 reprovaram só por testes faltando, fechados em `a92daae` e `00d439c` |
| Código | No GitHub desde 07/11: https://github.com/Bitforgee/Esclari (público). Desde 08/11 as pastas seguem o padrão .NET (`Esclari.Api/`, `Esclari.Api.Tests/`, `web/`; AD-040, `pastas-padrao-dotnet` com PASS na rodada 4). O trabalho é em dupla, cada pessoa com o seu agente de IA, e **vai direto na `main`, sem branch por feature nem PR** (AD-043, que substitui a parte de branch e PR do AD-039). `git push` ainda pede o "ok" do dono; o Verificador independente é a única revisão antes do código chegar à `main`. A `main` foi enviada para o GitHub em 13/11 (`0db0975`) |
| Trabalho em dupla com IA (`AGENTS.md`) | **Commitado em 07/11** (`923e1f8`). Lido por Claude Code, opencode, Codex e outros agentes. Traz: o fluxo SDD (plano aprovado por humano → checks com prova → build → verificador independente) descrito sem exigir a skill `tlc-spec-lean`, que fica opcional; as regras de arquitetura da API e do web, já testadas em `ArquiteturaTests` e `estrutura.test.ts`; como os testes rodam; branch + PR, numeração de AD e conflito de migration entre as duas pessoas; limites (segredos, LGPD, push e merge só com ok). Build, `dotnet test` e Vitest conferidos ao escrever; e2e, `crapper`, `dryer` e `dotnet ef migrations add` não |
| Histórico com o autor certo (`historico-frases`) | 11 checks; correção em `e565c50` (05/11): a resposta do aluno passa a ser "respondeu à equipe" e assumir passa a ser "assumiu a solicitação", decidido pelo id do autor e não pelo nome. **Verificação independente em FAIL na rodada 1**: os 11 checks passam e as 5 falhas injetadas foram pegas, mas depois de renomear um atendente o Histórico ainda escreve uma frase falsa ("Nome Corrigido atribuiu a Pessoa ..."), caso que o plano prometia e nenhum check cobre. Não é regressão (a redação antiga caía no mesmo ramo). **Espera decisão do usuário**: ampliar o plano com esse caso ou fechar com risco aceito |
| Fluxos de atendimento (`fluxos-atendimento`) | Plano aprovado em 08/11 (AD-041, emenda AD-042). A regra de roteamento por categoria virou um **fluxo configurável**: cadeia de 1 a 5 etapas por categoria e abrangência (todos os cursos, um curso ou um semestre), destinos Setor, Coordenação do curso e Liderança do semestre, versões publicadas imutáveis mais um rascunho, subida por botão ou prazo, simulador e editor de arrastar e soltar (`@xyflow/react`). Só o fluxo decide passar pela liderança; o aluno nunca escolhe (AD-042). **113 checks, 112 com PASS na rodada 4 (e confirmação do C105 em `a4821c7`)**: as rodadas 1 a 3 reprovaram por specs e2e velhos depois do AD-042, textos de acessibilidade do canvas em inglês, provas com nome trocado e elementos do canvas sem check, tudo corrigido; o código do produto nunca foi o defeito. **Em aberto só o C104**: o `crapper.exe` está bloqueado pela política do Windows neste computador (AD-044); o `validate_verification.py` sai 1 por essa linha. O `crapper` precisa rodar noutro computador antes de 20/11 |
| Cadastros e editor de fluxo (`cadastros-fluxo-visual`) | **Construído e commitado em `675d6df` (08/11), sem verificação independente** (só `proposal.md` e `tasks.md`). Só `web/`: Cadastros com abas em coluna, contagem, título e frase por cadastro, busca, botão com o nome do objeto, badges e fluxos com a cadeia em mini-etapas; editor de fluxo estilo n8n em tela cheia, "+" no meio de cada ligação, "Adicionar etapa", "Organizar", barra "Remover" e simulador na coluna da direita. Seus efeitos colaterais já foram consertados em `fluxos-atendimento`: specs do Login e do celular, título de Cadastros em serifa, textos dos checks C40 e C105. Falta o Verificador e o `crapper` (mesmo bloqueio, AD-044) |
| Base dos fluxos, E0 (`base-fluxos`) | **Fechada com PASS em 08/11** (rodada 2, 25 checks, `validate_verification.py` sai 0; plano aprovado pelo usuário). Corrige três falhas da base: (F1) o líder, que só tem `ATENDENTE` em liderança, lia versões de artigo e documento e os indicadores (agora 404, 404 e 403; a regra ignora setor comum desativado); (F2) reclassificar mantinha a cadeia da categoria antiga (agora o chamado sai do fluxo e fica no setor); (F7) desativar um setor usado por fluxo publicado o fazia ser pulado em silêncio (agora 409 com as categorias). Provas escritas antes e vistas falhar. API 705 e Vitest 569 verdes. Fica de fora, por decisão, o hub de tempo real e a fila do líder; o menu ainda mostra "Indicadores" ao líder, que vê o alerta de 403 (resolve no E5) |
| Evolução do Esclari (`openspec/historico/prompt-evolucao-one.md`) | Plano-mestre escrito em 08/11 com pesquisa de n8n, Zendesk, Freshdesk, Jira Service Management e GLPI: fluxos em grafo com condições e execuções (E1), modelos de fluxo (E2), editor n8n completo (E3), liderança com mandato (E4), perfis e permissões por módulo e escopo (E5), personalização com limites (E6), linha do tempo do aluno (E7) e experiência da equipe (E8). Recomendação: **só o E0 antes do congelamento de 17/11** (feito); E1 a E8 depois da banca, na ordem E1, E4, E5, E2, E3, E7, E8, E6. Perguntas abertas ao dono: a Univag aceita estudante atendendo estudante e com qual termo (bloqueia a liderança com alunos reais); CSAT e SLA entram?; fluxo por texto livre com o LLM?; domínio próprio por instituição? |
| Mobile-first (`openspec/historico/prompt-mobile-first.md`, `mobile-m0`) | Plano-mestre do app instalado no celular (M0 a M4: correções, casca adaptativa, conversa e teclado, chamado e fila, PWA). O **M0** (alvos de 44 px, estado offline honesto, área segura, itens de menu, botão de mostrar senha) foi construído e commitado (`4af4c53`), com a autoverificação do construtor; **falta o Verificador independente**. `erro-visivel-acesso`: mensagem "Preencha este campo." nos formulários de acesso (`f06a357`). O **M1** (`mobile-m1-casca`, AD-052) foi construído em 11/11 (`64ecf75`): abaixo de 768 px, ou celular deitado, todo papel tem barra inferior com 3 a 5 destinos, tela Gerir e "Voltar" no chamado; **falta o Verificador independente** |
| Integrações (`integracao-moodle`, `integracoes-admin`, `mcp-one`) | **Construídas em 10/11.** Moodle (AD-048): o aluno entra pelo Moodle 4.5+ por LTI 1.3 em janela nova; o login por CPF segue como acesso principal; verificação em FAIL só pelo C38 (`dryer` bloqueado). Aba Integrações (Moodle e MCP) com 7 de 8 checks PASS, FAIL só pelo C7 (`dryer`). MCP (AD-049): servidor somente leitura em `POST /api/mcp/{slug}` com 4 ferramentas e tokens pessoais, API 810 e web 646 verdes, FAIL só pelo C41 (`crapper`). Fecham com PASS quando o `dryer` e o `crapper` rodarem noutro computador, ou com AD de risco aceito |
| Líder de semestre (`lider-semestre`) | **Absorvido por `fluxos-atendimento` em 08/11 (AD-041); a pasta do rascunho foi apagada em 11/11** (`9f6c736`; o plano segue no git em `e1320eb`). Pergunta aberta que continua valendo: a Univag aceita estudante atendendo estudante, e com qual termo de confidencialidade (bloqueia o uso real da liderança) |
| Vídeo de apresentação (`web/apresentacao/`) | **Gerado em 03/11**: o Playwright grava o app com cursor, legenda e selo do papel, uma voz sintetizada narra cada passo e o `ffmpeg` monta MP4 + `.srt` (`apresentacao-esclari.mp4`, entregue na pasta 0 Inbox do Drive). O `preparar.ts` cria uma instituição limpa pelos fluxos reais antes de cada tomada. Script no git desde 07/11 (`3116b8f`); vídeo, dados e saída continuam fora |
| Testes | Em 13/11, na verificação do `fatias-em-subpastas`: API 986 e web (Vitest) 991 verdes, build sem erro, `dryer` limpo; o `crapper` continua bloqueado. Em 10/11, na verificação do `mcp-one`: API 810 e web (Vitest) 646 verdes, build sem erro (em 08/11, no `a4821c7`: API 705, web 569, e2e simulado 220, e2e real 22). O `crapper` não roda neste computador (AD-044); o `dryer` volta a rodar desde 11/11. `PushAgendadorTests.Subscricao_movida_de_instituicao_nao_recebe_item_antigo` e `Falha_e_demora_do_push_seguem_os_outros_itens` interferem entre si conforme a ordem dos testes (a fixture compartilhada fica com um `Task.Delay` infinito); já existia na base `e1320eb`, não é regressão: corrigir à parte |
| Repositório remoto do grupo | **Criado em 07/11**: https://github.com/Bitforgee/Esclari, público, com os 370 commits da `main`. Antes do envio o histórico foi varrido: nenhuma chave real, só os valores de desenvolvimento do `docker-compose.yml`; o `.env` nunca entrou no git. Falta proteger a `main` no GitHub (exigir PR), o que só o dono do repositório faz |
| Chave da OpenAI no `.env` | **Colocada.** Em 04/11 uma chamada real ao `gpt-6-luna` com imagem e PDF respondeu 200 (`provedor_aceita_anexos.py`, C20 de `anexos-assistente`). O ensaio de ponta a ponta da Etapa 5 continua por fazer |
| Refatoração (`refatoracao-solid`) | 39 checks provados; verificação independente **aprovada** em 02/11 (rodada 2). A rodada 1 reprovou só por um teste faltando (aviso de versão atualizada do documento citado), fechado em `f18ad08`. API 268 testes, web 99, e2e 11; CA1502 de 18 métodos para 0; pior CRAP do `web/` de 120,9 para 9,0; 282 mutantes mortos |
| Vertical slice completa (`vertical-slice-completa`) | 31 checks provados; verificação independente **aprovada** em 02/11 (rodada 2). A rodada 1 reprovou só por uma ordem de recusa sem teste (transferir: 409 antes de 400), fechada em `45fba58`. 58 casos de uso, um arquivo cada, com `Mediator` 3.0.2 |
| Refatoração do back (`refatoracao-back-limpa`) | **Fechada com PASS em 13/11** (rodada 3, `683e6a6..3e292dc`, AD-054). `Esclari.Api` refatorado sem mudar rotas, status, JSON, migrations nem schema: o `Agendador` só roda as `ITarefaAgendada` de cada fatia, cada fatia expõe `Add<Fatia>`/`Map<Fatia>`, exceções de arquitetura em listas que só podem encolher. 104 checks: 100 PASS e 4 PASS com lacuna; suíte 979/979. Risco aceito AD-055 (a ferramenta MCP `ver_chamado` mantém a ida e volta por JSON). Resíduos R1 a R7 para o dono decidir, no `verification.md` |
| Fatias em subpastas (`fatias-em-subpastas`) | **Fechada com PASS em 13/11** (rodada 3, `eab6d1c..99f3689`, AD-056). Só organização, sem mudança de comportamento: `Chamados` (6 subpastas), `Administracao` (8), `Assistente` (3), `Conhecimento` (2) e `Instituicoes` (3) ganharam uma subpasta por assunto, com namespace igual à pasta (`Esclari.Api.Chamados.Push`); `Acesso`, `Mcp` e `Indicadores` ficam planas. `web/src/administracao` em `aparencia`, `fluxos`, `cadastros`, `integracoes` e `instituicoes`, com os módulos usados por duas subpastas na raiz da fatia. Regras testadas em `ArquiteturaTests` (lista fechada de nomes, até 12 arquivos por subpasta) e `estrutura.test.ts` (mapa arquivo a arquivo). API 986/986, web 991/991, `dryer` limpo. Risco aceito AD-057: o `crapper` não rodou (bloqueado neste computador). O e2e foi rodado só pelo construtor (303 passaram, 8 falhas de ambiente que também falham na base) |
| Nome e marca (`renomear-esclari`, `esclari-pendencias`, `marca-esclari`, `interface-marca-esclari`, `seletor-de-cor`) | **Construídos em 15-17/11** (AD-058 a AD-065). O produto troca de nome para Esclari (`esclari.com.br`), protocolo `ESC-NNNNNN`, token `esclarimcp_`, repositório `Bitforgee/Esclari`. Marca "Fio de procedência", paleta Tinta e Papel e seletor de cor. `interface-marca-esclari` e `seletor-de-cor` fechadas com PASS; em 18/11, numa rodada escopada: `marca-esclari` fechou com PASS (o C3 foi superado pelo redesenho do AD-062); `renomear-esclari` ficou em FAIL só no C20, causado por duas citações do nome antigo no próprio roadmap, já reescritas, e o guarda `NomeDoProdutoTests` passa (9/9); `esclari-pendencias` teve os 3 itens corrigidos em 18/11 com o "ok" do dono (C12 instituições de teste apagadas do banco local, C14 `STATE.md`/`AGENTS.md` com o endereço novo e teste novo, C16 check emendado para `D:\esclari`); as provas passam, mas o `verification.md` segue FAIL até um verificador independente reexecutar |
| Indicadores (`indicadores-claros`) | **Fechada com PASS e risco aceito em 16-17/11** (rodada 4, AD-060 e AD-061): tela organizada por perguntas do gestor, com séries, desfechos, fila e percentis. 43 checks; resíduo aceito pelo dono (M11, C7, C37, C41) |
| Busca e exportação de chamados (`filtros-e-relatorios`) | **Fechada com PASS em 17/11** (rodada 3, 72 checks, AD-066 e AD-067). Rota `GET /api/chamados/busca` com busca e filtros no servidor, exportação e filtros na Fila. Os 5 testes de `filtros.spec.ts` no Playwright aparecem entre as falhas de e2e da rodada 3; conferir se são de ambiente |
| Validade do conhecimento (`validade-do-conhecimento`) | **Construída em 17/11** (AD-069, `1f725c0` e `1431bf6`): artigo e documento valem 12 meses, com renovação, aviso de vencimento, filtro e indicador. 50 checks. Verificação independente em FAIL na rodada 2 só pelo C23 (corrigido em `c06eaa2`); **PASS na rodada 3 escopada (18/11)**, sem injeção de falta nem suíte inteira |
| Prazos de atendimento (`prazos-de-atendimento`) | **Construída em 17/11** (AD-068, `761f988` e `dcce2cf`): prazo de primeira resposta (24 h) e de resolução (120 h), previsão para o aluno, marca de atrasado, filtro e seção nos indicadores. 53 checks. Verificação independente em FAIL só pelo C22 (corrigido em `6ddc5c2`); **PASS na rodada 2 escopada (18/11)**, sem injeção de falta nem suíte inteira |
| Artigo a partir do chamado (`artigo-a-partir-do-chamado`) | **Construída em 17/11** (AD-070, `cd7e95f` e `9243ee4`): a equipe transforma a resposta de um chamado resolvido em rascunho de artigo, com a origem visível e filtro por estado. 34 checks. Verificação independente em FAIL só pelo C14 (corrigido em `061f8d5`); **PASS na rodada 2 escopada (18/11)**, sem injeção de falta nem suíte inteira |
| Arquivos no MinIO (`arquivos-minio`) | 30 checks provados; verificação independente **aprovada** em 03/11 (rodada 3). Anexos e PDFs saíram do `bytea` para o MinIO (`cgr.dev/chainguard/minio` fixada por digest), download por streaming com o mesmo `Content-Length`, chave com a instituição, bucket versionado sem exclusão, 503 quando o armazenamento cai. A verificação achou e o build corrigiu: erro do S3 virando 500, objetos órfãos em dois 409 |
| E-mails com a marca da instituição (`emails-com-marca`) | **Construída e verificada em 18/11** (`8162b29..4125b2f`, 31 checks, verificação independente PASS com 5 falhas injetadas mortas, API 1214 de 1214). Molde de coluna única de 600 px com logo ou nome e filete na cor da instituição, título, botão de 44 px, endereço por extenso e rodapé; os sete e-mails ganharam título e botão; `email_saida` ganhou `titulo`, `acao_rotulo` e `acao_url`. Feita depois do congelamento de código de 17/11, a pedido do dono |
| Console da plataforma (`console-da-plataforma`) | **Construída em 18/11** (`3c2c49f..HEAD`; API 1270 de 1270, Vitest 1138 de 1138; verificação independente PASS em 18/11, 55 checks, 2 rodadas, faltas injetadas mortas; AD-073). Conta de operador separada das instituições (e-mail, senha e aplicativo autenticador), saúde por instituição (última atividade, taxa de "não encontrei", fila, e-mails falhando, conteúdo vencido), ciclo de vida da instituição pelo painel e registro de auditoria. Supersede o AD-033 (papel `OPERADOR`) e emenda o AD-008 |
| Parâmetros por instituição (`parametros-por-instituicao`) | **Construída em 18/11** (`2b1f6b0..HEAD`; API 1309 de 1309, Vitest 1145 de 1145; verificação independente PASS em 3 rodadas, 22 checks, 9 falhas injetadas mortas; AD-075). Os sete valores de `Prazos` passam a ter valor próprio por instituição, com herança do padrão global; ajustados na aba "Parâmetros" do console |
| Implantação de instituição pelo console (`implantacao-de-instituicao`) | **Construída em 18/11** (`f2c6391..HEAD`; API 1291 de 1291, Vitest 1142 de 1142; verificação independente PASS na rodada 2, 24 checks, 6 falhas injetadas e 5 mortas na rodada 1, 3 de 3 na rodada 2; AD-074). O operador implanta um cliente sem servidor: modelo de carga e simulação antes de importar, administradores e atendentes criados por convite e vinculados a setores (nunca alunos, nunca senha do operador), e lista de prontidão com a situação `CONFIGURANDO` ou `ATIVA` |
| Marca padrão do Esclari (`marca-padrao-esclari`) | **Construída e verificada em 18/11** (`6444f4c..19e5e57`, 22 checks, verificação independente PASS na rodada 2 escopada, 4 falhas injetadas mortas; API 1219 de 1219 e Vitest 1140 de 1140 no build). Toda instituição sem marca própria mostra o símbolo e a logo do Esclari na barra, na entrada e no avatar do assistente, o PNG do Esclari no e-mail (`Esclari.Api/Instituicoes/Aparencia/logo-horizontal-email.png`, gerado por `npm --prefix web run logo-email`) e `theme_color` `#f7f5ee` no manifest; a gestão volta ao padrão por "Usar a marca do Esclari" e "Usar a cor padrão". Primeira das quatro features de antes da banca (AD-072) |
| Tempo real com SignalR (`tempo-real-signalr`) | Plano e 51 checks aprovados em 02/11. **Construído em 03/11** (`d67ad50..dfa2573`): hub `/api/tempo-real` com o cookie atual, grupos com a instituição no nome e a mesma regra do GET, sinais sem dados (`ChamadoMudou`, `FilaMudou`) disparados depois do commit, recarga de segurança a cada 60 s com o hub e 15 s sem. Decisões do usuário em 03/11: C28 sem o caso impossível (reclassificar não troca setor); `SessaoTests` com o hub na contagem (54 → 56 rotas privadas). Verificação: rodada 1 reprovou só por testes fracos (aviso antes do commit não pego no C23, `FilaMudou` conferido uma vez para 3 tarefas no C22, endereço do hub no `web/` sem teste — um endereço errado deixava tudo verde e caía em silêncio na recarga de 15 s); corrigido só com testes em `6a96420..8793668`; **rodada 2 aprovada** em 03/11 |
| Web Push (`web-push`) | 53 checks provados; verificação independente **aprovada** em 03/11 (rodada 2). Servidor: inscrições por instituição, fila `push_saida` na mesma transação do e-mail, agendador com novas tentativas e limpeza no 404/410, comando `push chaves`; envio com `Lib.Net.Http.WebPush` 3.3.1 em `aes128gcm` com `vapid` (Safari e iPhone). Web: `sw.ts` com `injectManifest`, sino na barra e texto na gaveta e no menu "Mais", permissão só no clique, inscrição desfeita se o servidor recusar. Decisões do usuário: troca de biblioteca, `DELETE ?endpoint=`, botão. Falta só a conferência manual com o par VAPID de produção |
| Interface nova (`interface-nova`) | **Concluída em 02/11** (`2aa8a9a..bd7d7ce`): 15 telas em shadcn/ui e Tailwind, Bootstrap removido, cabeçalho com nomes sempre visíveis e menu "Mais". Verificação: rodada 1 reprovou por sobreposição no cabeçalho e lacunas de teste, rodada 2 pela contagem de links da barra, rodada 3 só pelo C7 (mutação suspensa, AD-025). Decisão do usuário (AD-026): fechar com o C7 aberto. Vitest 168, e2e 45 |
| Domínio rico e contratos (`dominio-e-contratos`) | 41 checks provados; verificação independente **aprovada** em 02/11 (rodada 2). A rodada 1 reprovou só pelo C27 (`Agendador.cs` mudou só nos comentários removidos a pedido do usuário), aceito pelo usuário. 28 falhas injetadas, todas pegas; API 329, nenhuma migração |
| Visual de 03/11 (`redesign-institucional`, `barra-lateral-grupos`, `historico-legivel`, `layout-painel`, `login-institucional`) | Todas verificadas em 03/11 (AD-027 a AD-030). Em 04/11, `2512a37` deixou login, barra, painel e compositor com menos cara de modelo, e `688aedc` transformou os links da resposta do assistente em botões |
| Anexos na conversa (`anexos-assistente`) | 40 checks provados; verificação independente **aprovada** em 04/11 (rodada 2). O aluno anexa fotos (JPG, PNG) e PDFs, até 10 MB cada e 3 por conversa, com texto obrigatório; a IA lê o anexo na própria requisição ao `gpt-6-luna`, mas a resposta continua só das fontes (AD-012); o atendente baixa os anexos na transcrição do chamado. O modelo continua o `gpt-6-luna`: o `gpt-4o-mini` custa mais por token e por imagem e será desligado em 14/01/2027 (AD-031). A rodada 1 reprovou por login demais no e2e, um teste velho de relógio e uma rota sem prova de 503 |
| Aparência da instituição (`aparencia-instituicao`) | 71 checks; verificação independente **aprovada** em 04/11 (rodada 4, a 4ª autorizada pelo usuário). O admin define, na tela "Aparência" com prévia, logo, ícone do app, cor (recusada abaixo de 4,5:1 de contraste), imagem e textos do login, o assistente (nome, foto, boas-vindas, até 4 perguntas) e o contato; mais e-mails com a marca, manifesto do app por instituição, 6 ilustrações próprias, alertas consertados, alvos de 44 px e listas em cartões no celular (AD-032). As rodadas 1 a 3 reprovaram por testes que não mediam o que diziam (selo condicional, centralização medida no contêiner), nunca por defeito no código, exceto as iniciais da prévia ("CE" contra "CG"), corrigidas |
| Proteção contra prompt injection (`protecao-injecao`) | 9 checks; verificação independente **aprovada** em 04/11 (rodada 3). Regra no prompt de que o aluno é dado e não instrução, resposta de até 700 caracteres, números da resposta conferidos inteiros só com as fontes citadas (nunca com os do aluno), dígitos fora de 0-9 recusados e pergunta de volta sem link. Riscos aceitos: cópia longa do texto da fonte (artigo interno, AD-012), número por extenso, números dentro de links e um valor reescrito ("R$ 1250,00" contra "R$ 1.250,00") virar "não encontrei" |
| Instituições pela tela (`instituicoes-plataforma`) | 38 checks; verificação independente **aprovada** em 04/11 (rodada 2). Papel `OPERADOR`, dado só pelo comando `instituicao operador`, com a tela "Instituições": listar, criar (o admin recebe o link de primeiro acesso por e-mail, na mesma transação), importar a carga JSON, desativar e reativar (nunca a própria) e reenviar o acesso. Só as rotas `/api/plataforma` gravam em outra instituição (AD-033). O comando `instituicao criar` continua como era |
| Revisão de UI/UX (`revisao-ux`) | 73 checks; verificação independente **aprovada** em 04/11 (rodada 3), com as decisões de design delegadas pelo usuário e baseadas em `pesquisa.md` (NN/g, Baymard, WCAG, HIG, Material, GOV.UK, Lei 15.263/2025) e `auditoria.md` (44 achados medidos). Aluno no celular com barra de abas (Assistente, Solicitações, Conta); "Isso resolveu?" sob a resposta; transferência que diz para onde foi e onde chega a resposta; listas densas com o próximo passo; ação principal do atendente na barra; diálogos em tela cheia no celular com erro no campo; erros com "Tentar de novo"; alvos de 44 px e campos de 16 px também em tablet de toque; contraste de borda 3:1; verde só em status; neutros tingidos e títulos em tamanho óptico da Inter; cor da instituição só onde há ação. Só `web/` mudou. Fica para depois: o aviso de push que vem da API ainda diz "Seu chamado" |
| Ajustes de push e links (`ajustes-push-e-links`) | 9 checks; verificação independente **aprovada** em 04/11 (rodada 2). Com o push desligado, `GET /api/push/chave` responde `204` (antes `404`, que sujava o console de toda tela). Links no fim da resposta viram botões e a frase termina em dois-pontos ("Você também pode acessar diretamente:"); links no meio ficam na frase como link curto; "?" e "!" ficam; parêntese e traço soltos saem; texto hostil (`javascript:`, `data:`, HTML) não gera nada perigoso. Limites conhecidos: lista com um link por linha, links separados por `|` e parêntese com mais de duas palavras antes do link |
| Push ligado no ambiente local | Em 04/11 as chaves VAPID foram geradas com `push chaves` e gravadas no `.env` (fora do git), com `PUSH_ASSUNTO=mailto:eu.alfredoneto@hotmail.com`. Teste de ponta a ponta no Chrome do usuário: a aluna ativou os avisos, o atendente respondeu o chamado 4 e a notificação chegou (envio confirmado pelo agendador às 03:40:01). Não trocar as chaves: invalida as inscrições. |
| Aviso com a marca da instituição (`push-com-marca`) | 10 checks; verificação independente **aprovada** em 05/11 (rodada 2). O push leva o nome curto da instituição como título ("Univag"), o ícone do app da tela Aparência (ou o do Esclari) e um texto pelo estado da solicitação ("tem uma resposta nova", "aguarda sua resposta", "foi resolvida"), sem dado pessoal; o service worker só aceita os dois formatos de ícone que o Esclari gera. Testado no Chrome do usuário: chegou com título, ícone e texto. O assunto do e-mail de resolução passou a "foi resolvida". Para saber: quem já tinha ativado os avisos só vê o ícone depois que o navegador baixa o service worker novo (na próxima abertura do Esclari) |
| Identidade visual (`identidade-visual`) | 57 checks; **fechada com risco aceito pelo usuário em 05/11, sem PASS**: a verificação independente ficou em FAIL na rodada 6 e o `validate_verification.py` sai 1. Os 57 checks passam e nenhuma rodada desde a 3ª achou defeito novo de tela; o que reprovou foram brechas de teste para código que não existe (variações de uma regra de CSS do formulário de resposta). O último ajuste do teste C57 só foi conferido pelo orquestrador. Entrega: fontes Public Sans e Source Serif 4, escala de raios, login em coluna única, boas-vindas do Assistente com a solicitação em aberto e perguntas em linhas, Indicadores com número principal e variação contra o período anterior, blocos sem caixa no detalhe, estados vazios com ícone. **Em aberto:** o anel de foco abaixo de 3:1 no app inteiro e a área tracejada de anexos em 1,21:1 continuam no produto e entram no plano da rodada da estrutura (AD-035). A nota de "cara de IA" da rodada 1 do verificador é 4 de 10: as telas tocadas melhoraram, e a estrutura comum (barra lateral, topo, caixa de envio, tabelas, gráficos) ainda parece modelo |
| Estrutura visual (`estrutura-visual`) | 41 checks; **fechada com risco aceito pelo usuário em 05/11, sem PASS**: a verificação independente ficou em FAIL na rodada 4, por um ponto de teste, e o `validate_verification.py` sai 1. Os verificadores acharam e as rodadas corrigiram defeitos reais de tela; na última, nenhum defeito de tela. O ajuste final do teste só foi conferido pelo orquestrador. Entrega: barra lateral tingida com o item ativo em barra de 3 px, Tema, usuário em texto e recolher no rodapé, topo opaco sem separador, caixa de envio como campo comum com "Enviar" escrito, tabelas sem caixa, rankings com barra e total na própria tabela e sem `recharts`, foco global de 2 px com 3:1 (AD-035 resolvida, inclusive cores forçadas e área de anexos). **"Cara de IA": 3 de 10** (era 4), julgamento dos verificadores com a logo real; barra, topo e conteúdo continuam a forma de muito painel. **Em aberto:** Esc pede 2 toques a partir de Tema e Contato na gaveta; a barra recolhida corta `Aparência` em telas baixas; sem internet, o login diz "Instituição não encontrada."; endereço inexistente como `/{slug}/login` abre página em branco; Safari, Firefox, aparelho físico e leitor de tela não testados |
| Perguntas que bloqueiam o uso real | 6 abertas (ver "Decisões e bloqueios") |

### O que já funciona

- **Instituições (S1):** várias instituições no mesmo banco, com filtro por instituição em toda
  tabela; comandos `instituicao criar` e `instituicao carga`.
- **Acesso (S2):** login por CPF dentro da instituição, primeiro acesso por e-mail, troca de senha
  e limite de tentativas.
- **Assistente (S3 e RAG):** conversa com o `gpt-6-luna` da OpenAI. A cada mensagem, as 3
  últimas falas do aluno viram um embedding (`text-embedding-3-small`) e o `pgvector` traz os 5
  trechos mais próximos, só de artigos ativos e válidos e de documentos ativos da instituição. O
  servidor confere cada trecho e cada link contra o trecho buscado; se algo não confere, ou se a
  busca cair, o aluno vê "não encontrei". Números longos e e-mails são retirados antes do envio, e
  nada de artigo ou documento chega ao aluno.
- **Documentos (RAG):** tela Documentos para enviar PDFs com texto (até 20 MB), subir nova versão e
  arquivar. O texto vira trechos de até 1500 caracteres, e o agendador gera os embeddings em
  segundo plano, com até 5 tentativas. Artigos e documentos mostram "Indexando", "Indexado" ou
  "Falhou". No chamado, a equipe vê a fonte citada (artigo ou documento, com link para o PDF da
  versão citada).
- **Medição da busca (RAG):** comando `instituicao avaliar-busca --slug --arquivo` com perguntas e
  a fonte esperada; mostra acerto e posição, ou o que veio no lugar, e o total. Não chama o chat
  nem grava nada.
- **Transferência (S4):** "Falar com atendente" a qualquer momento, com protocolo `ESC-NNNNNN` contado
  por instituição. A categoria vem da IA, do artigo ou do padrão, e o setor sai da regra. Quando o
  aluno tem mais de uma matrícula ativa, ele escolhe qual usar. A conversa é atualizada a cada 15 s.
- **Atendimento (S5, S6):** Fila, Minhas solicitações e detalhe do chamado. As ações são assumir,
  responder, nota interna, aguardando aluno, resolver, confirmar, rejeitar, cancelar, encaminhar e
  reclassificar. Uma tabela única define o que cada papel faz em cada estado, edição simultânea
  dá conflito, e o histórico não pode ser alterado nem apagado.
- **Base de conhecimento (S7):** tela Artigos para escrever, versionar, ativar e arquivar, com
  validade por data (S13).
- **Administração (S8):** importação do CSV de matrículas, que não grava nada se houver erro e
  mostra o erro de cada linha. Usuários com papéis, setores e senha temporária. Cadastros de
  setores, categorias, cursos, regras e respostas prontas.
- **Prazos (S9, S13):** conversa parada há 30 min é dada como abandonada; chamado resolvido fecha
  sozinho em 7 dias; em "aguardando aluno", lembrete no 3º dia e resolução automática no 7º.
- **Indicadores (S11):** os 14 do Quadro 12, contados no fuso da instituição, descontando o tempo
  em "aguardando aluno". A coordenação vê só os setores dela.
- **E-mail e anexos (S10):** fila `email_saida` com até 5 tentativas; anexos PDF, JPG e PNG de até
  10 MB, com o tipo conferido pelo conteúdo do arquivo.
- **Extras do GLPI (S13):** respostas prontas e marcação de chamado duplicado.
- **Plataforma (S12):** PWA instalável, sem rolagem horizontal a 360 px, erros em português num
  `Alert`.

## Etapas até a banca

```text
 Etapa 0      Etapa 1–3                 Etapa 4          Etapa 4b        Etapa 4c                       Etapa 5                   Banca    Piloto
 Preparar  →  Código (feito 01–02/11)  → RAG com OpenAI → Refatoração → Arquitetura, interface,   →  Dados, IA real e ensaio → 20/11 →  Univag
 01–03/11                                código 02/11     até 03/11      arquivos e tempo real         09–19/11 (ensaio 17–19/11)
                                                                         feita em 02–03/11 (congelado a partir de 17/11)
                       ▲ 13/11 AVA: a versão do `main` verde nesse dia
```

### Etapa 0: preparar

- [x] Aprovar `plan.md`.
- [x] Escrever `checks.md` (skill `tlc-spec-lean`).
- [x] `git init` em `D:\esclari`.
- [x] Criar o repositório remoto do grupo e enviar `main`: https://github.com/Bitforgee/Esclari (07/11).
- [x] Conta da OpenAI criada (substitui a conta DeepSeek, que não é mais necessária).
- [x] Colocar a chave da OpenAI no `.env` da raiz (`LLM_CHAVE_API=...`; o arquivo é ignorado pelo
      git). A chamada real respondeu 200 em 04/11; o crédito continua a conferir antes do ensaio.
- [x] `AGENTS.md` com o fluxo SDD e as convenções, para o trabalho em dupla com IA (07/11, `923e1f8`).
- [ ] Pedir à coordenação da Univag os setores, os atendentes e o texto dos primeiros 10 a 30
      artigos (pergunta 6). **É o item de prazo mais longo.**

### Etapas 1 a 3: código, feitas em 01–02/11

- [x] Lote 1: fundação e assistente (S1, S2, S12, S3).
- [x] Lote 2: transferência, atendimento e importação (S4, S5, S8), mais as rotas do S6.
- [x] Lote 3: tela do S6, artigos (S7), prazos (S9) e indicadores (S11).
- [x] Lote 4: e-mail e anexos (S10), extras do GLPI (S13) e as telas de administração.
- [x] Verificação independente aprovada em 02/11/2026, na rodada 9 (`verification.md`). As rodadas
      1 a 8 reprovaram por testes faltando e um teste que mascarava três regras do link de senha;
      a única mudança de código foi recusar curso repetido na carga.

### Etapa 4: RAG com OpenAI (previsto 03–09/11; código feito em 02/11), no `main`

Decisões do grupo em 02/11/2026: o RAG entra **antes** da banca, direto no `main`, e a banca de
20/11 roda com ele, sem uma versão anterior pronta para voltar (AD-014). Plano e checks aprovados
em `openspec/changes/archive/2026-11-02-rag/` (46 checks):
- troca do DeepSeek pela OpenAI (`gpt-6-luna` no chat, `text-embedding-3-small` nos embeddings);
- busca por significado com `pgvector` no próprio PostgreSQL (imagem
  `pgvector/pgvector:0.8.7-pg18-trixie`, door R8: a variante `bookworm` dava desencontro de
  collation com o banco existente);
- documentos da instituição em PDF como fonte, além dos artigos;
- comando `instituicao avaliar-busca` para medir a busca com perguntas reais;
- sem framework de agentes (MAF) nem `Microsoft.Extensions.AI`: as chamadas continuam pelo
  `HttpClient` próprio (door R7 do plano).

- [x] S1 e S2: troca para a OpenAI, indexação pelo agendador e busca (`9c0a7a3`, `564a5f3`).
- [x] S3: documentos em PDF, tela Documentos, indexação na tela Artigos e fonte de documento no
      chamado (`cf83134`).
- [x] S4: comando `instituicao avaliar-busca` (`c29942e`).
- [x] Verificação independente aprovada em 02/11, na rodada 3. Rodada 1 reprovou com 2 checks
      fracos e 7 falhas injetadas que nenhum teste pegava; rodada 2 com 3 mutantes sobreviventes (URL
      de `/embeddings`, título de 200 aceito, JSON `null` no `avaliar-busca`). Todas lacunas de
      teste, nenhum erro de código; fechadas em `a92daae` e `00d439c`.
- [ ] Chamada real com a chave para responder a pergunta aberta 1 do plano (o `gpt-6-luna` aceita
      `temperature: 0`?).

**Saída:** RAG no `main` com os checks verdes e a verificação aprovada. Com o código adiantado,
a semana de 03–09/11 fica para a chave real, a pergunta aberta 1 e a Etapa 5.

### Etapa 4b: refatoração SOLID e clean code, em fatias verticais (obrigatória antes da banca)

Decisão do usuário em 02/11/2026: a refatoração entra **inteira antes da banca** (AD-018), e o
código passa para uma arquitetura de **fatias verticais simples** (AD-017). Plano e checks em
`openspec/changes/archive/2026-11-02-refatoracao-solid/` (skills `tlc-spec-lean` e `ub-mode`, perfil `standard`),
feitos a partir de uma auditoria do código e do `crapper`/`dryer` em 02/11.

Nada muda para o usuário: nenhuma rota, campo JSON, tabela ou chave de configuração. O que justifica
fazer antes da banca:
- **um defeito latente:** os prazos vêm de `Prazos:*`, mas os textos dizem "7 dias" e "3 dias"
  fixos, e o prazo de rejeição é outra constante. Mudar a configuração manda e-mail com o prazo
  errado e tira do aluno o direito de rejeitar antes do fechamento. A rejeição passa a seguir
  `Prazos:ConfirmacaoDias`;
- o código está por camada técnica (`api/Rotas/`, `web/src/telas/`), não por assunto: mexer em
  "documentos" hoje é abrir 5 arquivos em 4 pastas;
- a mesma consulta "última versão do artigo/documento" em 11 lugares, e "artigo ou documento" em 4;
- regras centrais (permissões, 14 indicadores, carga, CSV) só testáveis subindo o PostgreSQL;
- telas com complexidade alta: `ChamadoDetalhe` 64, `Cadastros` 45, `Assistente` 40.

**A arquitetura (door 3 do plano, AD-017):**
- `api/` em 7 fatias por assunto: `Acesso`, `Assistente`, `Chamados`, `Conhecimento`,
  `Indicadores`, `Administracao`, `Instituicoes`. Cada uma guarda as rotas, as regras e os tipos do
  seu assunto. Compartilhado só em `api/Dados/` e nos arquivos da raiz (`Program`, `Problemas`,
  `Sessao`, `Cpf`, `Tokens`, `Email`, `Agendador`, prazos);
- `web/src/` em 6 fatias: `acesso`, `assistente`, `chamados`, `conhecimento`, `indicadores`,
  `administracao`, com o teste de cada tela dentro da fatia;
- uma fatia só usa outra pelos pares de uma lista fechada no `ArquiteturaTests`;
- **sem** handler por caso de uso nem MediatR (seriam ~60 arquivos e uma interface sem segundo
  uso), e **sem** camadas de serviços/repositórios, controllers ou mapeadores de DTO.

**Medição (`ub-mode`):** o `dotnet build` passa a barrar método com complexidade ciclomática acima
de 10 (CA1502, AD-018); no `web/`, `mutator` sem sobreviventes (o `mutator` está suspenso desde 02/11, AD-025; `crapper` e `dryer` saíram do projeto em 30/11, AD-096). As ferramentas do `ub-mode` não leem C#; no `api/` a mutação é a
injeção de falhas do Verifier.

- [x] Aprovar o `plan.md` (02/11: recomendações aceitas; fatias verticais; tudo antes da banca).
- [x] Escrever `checks.md`: 39 checks em 5 slices, validados pelo `validate_checks.py`.
- [x] Mecanismo do build: handoff em 2 lotes, `api/` (S1 a S4) e depois `web/` (S5), porque a
      estimativa (180k) passa do budget de 150k.
- [x] Verificação do `rag` aprovada (rodada 3, 02/11).
- [x] S1: rede de segurança e medição (nenhuma asserção existente pode sumir; CA1502; cobertura
      do `web/`).
- [x] S2: uma decisão em um lugar (prazos, literais gravados, consultas repetidas, glossário).
- [x] S3: regras de negócio puras, com teste sem banco.
- [x] S4: `api/` em fatias verticais; `ChamadoRotas`, `AdminRotas` e `Assistente` com uma
      responsabilidade cada.
- [x] S5: `web/` em fatias verticais; telas abaixo de CRAP 10.
- [x] Verificação independente aprovada em 02/11, na rodada 2 (`verification.md`). A rodada 1 reprovou
      com 1 falha injetada que nenhum teste pegava (o aviso de versão atualizada para documento citado);
      fechada em `f18ad08`. Texto impreciso em C17, C21, C32 e C35, com as afirmações provadas.

**Saída (meta 08/11, limite 12/11):** S1 a S5 no `main` com a suíte inteira verde, nenhuma
asserção existente removida, e a verificação aprovada.
**Congelamento de código de 17/11 a 20/11** (era 13/11; mudou em 02/11 porque a Etapa 4c entrou
antes da banca): só correção de bug, para o ensaio da Etapa 5 rodar sobre o código que vai à banca. Se o limite de 12/11 estiver em risco, o grupo decide
antes o que corta; a decisão de 02/11 é que a refatoração entra antes da banca.

### Etapa 4c: arquitetura completa, interface nova, arquivos e tempo real (concluída em 03/11)

Decisão do usuário em 02/11/2026: **todos os assuntos discutidos em 02/11 entram antes da banca**
(AD-019 a AD-024). Cada item é uma feature própria do `tlc-spec-lean` (plano e checks aprovados
antes do código, verificação independente depois), e a próxima só começa com a anterior verde. No
`api/` uma feature por vez; a interface nova, que só mexe no `web/`, corre em paralelo.

| Quando | Feature | Onde |
| --- | --- | --- |
| 02/11 | vertical slice completa com `Mediator`: **feita e verificada** (rodada 2, `verification.md`); API 292 testes, 58 casos de uso | `api/` |
| 02/11 | domínio rico e contratos por caso de uso (AD-024): **feito e verificado** (rodada 2) | `api/` |
| 03–05/11 | arquivos no MinIO (`arquivos-minio`): **feito e verificado** (rodada 3, 03/11; `9ca2325..e84ca8d`) | `api/`, `docker-compose.yml` |
| 05–07/11 | tempo real com SignalR (`tempo-real-signalr`): construído em 03/11 (`d67ad50..dfa2573`); **feito e verificado** (rodada 2, 03/11) | `api/`, `web/` |
| 07–09/11 | Web Push (`web-push`): **feito e verificado** (rodada 2, 03/11; `9db8dcd..be21741`) | `api/`, `web/` (service worker) |
| 02/11 | interface nova (shadcn/ui e Tailwind): **concluída**, as 15 telas migradas e o Bootstrap removido; C7 (mutação) aberto por decisão do usuário (AD-026) | `web/` |
| 13/11 | 1ª versão no AVA: o que estiver verde no `main` nesse dia | |
| 16/11 | limite: o que não estiver verificado sai da banca e volta para depois | |

O tema sobre o Bootstrap (`tema.css`) que estava previsto aqui foi descartado: com a interface nova
antes da banca, ele seria jogado fora. Logo e cores do Esclari: o grupo fornece ou aprova a proposta
antes de 04/11.

**Vertical slice completa com `Mediator` (AD-019)**

- hoje são ~50 rotas em 12 arquivos (`Chamados/AcoesChamado.cs` tem 9); cada rota vira um arquivo com request, handler e validação, dentro das 7 fatias que já existem.
- mediator: **`Mediator` (martinothamar), decidido em 02/11**, no lugar do MediatR, que ficou comercial em 2025. É MIT, gerado em compilação, com pipeline behaviors, 10,7 mi de downloads e versão de 03/2026. A 3.0.2 roda no .NET 10: testado em 02/11 com request, handler e pipeline behavior. Um request sem handler dá o aviso `MSG0005` no build, e `MSG0005` entra no `WarningsAsErrors`. Descartado: `Balta.Mediator` (André Baltieri, MIT), que hoje tem 1 commit, ~500 downloads, alvo .NET 8, resolve o handler por reflexão e só oferece `SendAsync`.
- o pipeline `Agir` (permissões dos chamados) vira um pipeline behavior, para continuar em um lugar só.
- planejar com `tlc-spec-lean` (feature `vertical-slice-completa`, plano e checks antes do código), mantendo as regras do `ArquiteturaTests` e o CA1502.

**Domínio rico e contratos por caso de uso (AD-024)**

Plano e checks aprovados em 02/11. Build em 3 lotes, cada um só com o anterior verde:
- [x] Lote 1 (S1): rede de segurança gravada contra o código de antes: JSON de sucesso de 59 chamadas
      (`sucessos.txt`), importação, o que cada ação grava (`gravacoes.txt`: colunas, mensagens, eventos)
      e a ordem de recusa de cada handler reescrito. API 303, e2e 23; `api/` sem mudança.
- [x] Lote 2 (S5, S3, S4): uma entidade por arquivo em pastas por agregado, regra de dependência no
      `ArquiteturaTests`, `Chamado` rico (12 transições e `Abrir`), `Artigo` e `Documento` ricos. API 323,
      e2e 27, nenhuma migração (o `EsclariDb` percorre as entidades por nome para manter os nomes das FKs).
- [x] Lote 3 (S2): respostas nomeadas e 29 `Entrada`, um por caso de uso; as compartilhadas por 3 ou mais
      casos em `Shared/`. API 329, retratos de JSON idênticos. Decisão do usuário em 02/11: aceita a troca
      do nome do tipo citado numa asserção antiga (`Chamados.DetalheChamado` → `Chamados.Shared.DetalheChamado`).
- [x] Verificação independente aprovada em 02/11 (rodada 2).

Decisão do usuário em 02/11/2026: a vertical slice não basta se as entidades ficam todas num
arquivo, sem regra, e as respostas são objetos anônimos. Entra logo depois da verificação da vertical
slice e antes do MinIO, para que MinIO e SignalR já nasçam no formato novo. Princípios, das fontes
abaixo:

- **cada caso de uso é dono do seu request e da sua resposta**: um `record` de entrada e um de saída
  nomeados no arquivo do caso de uso, sem objetos anônimos nem DTO compartilhado entre fatias (um DTO
  compartilhado acumula campos que ficam vazios metade do tempo). O retrato das respostas que a
  vertical slice já grava prova que o JSON não muda;
- **as fatias compartilham o modelo de domínio**, e a regra de negócio desce para ele: as transições de
  estado do `Chamado` (assumir, responder, resolver, rejeitar, cancelar, encaminhar…) e as de
  `Artigo`/`Documento` viram métodos da entidade, com setters privados; o handler só faz o trabalho
  "sujo" (ler e gravar, chamar e-mail e IA). Hoje essas regras estão em helpers estáticos
  (`AcoesChamado.Mudar`, `Atribuir`);
- **uma entidade por arquivo**, agrupadas por agregado em `api/Dados/` (hoje são 24 classes em
  `Entidades.cs`, 366 linhas);
- **regra de dependência da arquitetura limpa dentro do projeto**: o domínio não referencia ASP.NET
  Core, Mediator nem os handlers, e isso vira regra do `ArquiteturaTests`;
- **teste de unidade no domínio, de integração nos handlers e na API**;
- **compartilhar só depois do terceiro uso**; nada de pasta `Common`/`Utils`; o que duas fatias da
  mesma família usam fica numa pasta `Shared` da fatia;
- **sem** projetos separados Domain/Application/Infrastructure nem repositórios sobre o EF Core: o EF
  já é a unidade de trabalho, e as camadas desfariam a coesão por fatia (opção rejeitada pelo usuário
  em 02/11).

Fontes: [Jimmy Bogard, Vertical Slice Architecture](https://jimmybogard.com/vertical-slice-architecture/);
[Bogard, slides do dotNET 2022](https://cdn.plainconcepts.com/wp-content/uploads/2022/08/dotNET-2022-Vertical-Slice-Architecture.pdf)
("push behavior down", "encapsulating data", "unit test domain");
[Milan Jovanović, onde mora a lógica compartilhada](https://milanjovanovic.tech/blog/vertical-slice-architecture-where-does-the-shared-logic-live);
[Jovanović, vertical slice vs clean architecture](https://milanjovanovic.tech/blog/vertical-slice-vs-clean-architecture).

**Arquivos no MinIO (AD-021)**

- **arquivos em armazenamento de objetos (MinIO/S3)**: hoje os anexos (até 10 MB) e os PDFs da instituição (até 20 MB) ficam no PostgreSQL em `bytea` (door 13), lidos inteiros na memória no download (`shortcut:` em `api/Dados/Entidades.cs`). Foi escolhido no lugar do disco local, que some em hospedagem efêmera e fica fora do backup. Assim há um só backup, e o filtro por instituição e o append-only valem para os arquivos. Na troca: o banco guarda só a chave, o hash e o tamanho; o download passa a ser por streaming ou URL pré-assinada; o caminho é prefixado pela instituição; o bucket tem versionamento ou object lock para manter o append-only. Decisão revista em 02/11: troca antes da banca.

**Tempo real com SignalR (AD-022)**

- **tempo real (SignalR)**: hoje a tela do chamado aberta pergunta à API a cada 15 s (door 18), e o SignalR foi rejeitado no plano. Motivos: o atendente responde em minutos ou horas; a resposta da IA não pode chegar aos poucos, porque o servidor confere os trechos antes de mostrar (AD-012); com mais de um servidor, o SignalR pede sessão fixa e backplane (Redis ou Azure SignalR Service); e a conexão cai com a PWA em segundo plano. Decisão revista em 02/11: entra antes da banca, com os limites abaixo.
- Antes da banca, o SignalR substitui o polling de 15 s (door 18 do `mvp-one`) para avisar a tela
  do chamado e a fila do atendente que algo mudou. **A resposta da IA continua indo inteira, só
  depois da conferência dos trechos** (AD-012): nada de texto chegando aos poucos.
- Uma só instância da API na banca, então sem backplane; o Redis entra quando houver mais de uma.

**Web Push (AD-022)**

- **aviso com o app fechado**: Web Push pelo service worker que a Vite PWA já registra, não SignalR. Hoje esse papel é do e-mail (`email_saida`).

### Etapa 5: dados, IA real e ensaio (09–19/11)

- [ ] **Ensaio obrigatório com a chave real da OpenAI**, porque a banca roda no RAG sem versão
      anterior para voltar: chat da OpenAI, imagem `pgvector`, indexação de artigos e PDFs pelo
      agendador, e o assistente respondendo de ponta a ponta no contêiner.
- [ ] **Medir com a OpenAI de verdade** quantas respostas caem em "não encontrei" porque o trecho
      não confere, e rodar o `avaliar-busca` com perguntas reais. Se passar de 1 em cada 3, ajustar
      o prompt ou a base. **É o maior risco técnico que sobrou, e os testes não medem isso:** eles
      usam um provedor simulado.
- [ ] PDFs de exemplo ou reais da Univag (estatuto, regulamento de estágio, calendário) na tela
      Documentos.
- [ ] Arquivo de carga da `univag` (setores, cursos, categorias do Quadro 6 mais `Ouvidoria`,
      regras e artigos) e uma segunda instituição `demo`, para mostrar a separação.
- [ ] CSV de alunos de teste para a demonstração, importado pela tela Matrículas.
- [ ] Hospedagem e domínio da banca (pergunta 5). Plano B: `docker compose` num notebook do grupo;
      a imagem já sobe com `docker compose up -d --build` e aplica as migrações sozinha.
- [ ] SMTP de verdade (pergunta 4), ou demonstrar o e-mail no Mailpit.
- [ ] Roteiro da demonstração em 5 minutos:
  1. o aluno pergunta sobre o boleto e o assistente resolve;
  2. o aluno pergunta sobre falta abonada, a IA inventa e o sistema segura com "não encontrei";
  3. o aluno pede um atendente e o chamado chega à coordenação de ADS;
  4. o atendente responde com uma resposta pronta e um PDF, e depois resolve; o aluno confirma;
  5. o administrador abre os indicadores do dia;
  6. a `demo` não vê nada da `univag`.
- [ ] Ensaiar com a internet caída: o assistente precisa cair em "não encontrei" sem travar.

**Saída (20/11):** demonstração ensaiada com a chave real, hospedada, com as duas verificações
(MVP e RAG) aprovadas.

### Histórico: como a Etapa 4 (RAG) foi decidida

Decisão do grupo em 02/11/2026 (AD-014): o piloto na Univag só começa com o assistente usando
RAG. Hoje o catálogo inteiro de artigos ativos vai no prompt (door 4), sem busca nem embeddings.
Essa forma serve para 10 a 30 artigos e deixa de servir com a base real de uma instituição.

As decisões abaixo eram as que estavam em aberto em 02/11 de manhã. O plano aprovado à tarde
escolheu: artigos **e** documentos, busca por embeddings com `pgvector`, e a OpenAI gerando os
embeddings (o DeepSeek não tem API de embeddings).

| Decisão em aberto | Opções | Ponto de atenção |
| --- | --- | --- |
| O que entra na base consultada | só os artigos aprovados, como hoje, ou também documentos da instituição (estatuto, regulamentos, calendário em PDF) quebrados em trechos | documento bruto sem revisão humana enfraquece a regra de que a IA só fala o que a instituição aprovou (AD-012); uma saída é o PDF virar rascunhos de artigo que alguém revisa e ativa |
| Como buscar | busca textual em português do PostgreSQL (`to_tsvector('portuguese')`); embeddings com `pgvector`; ou as duas juntas (busca híbrida) | a busca textual não pede dependência nova; embeddings acham paráfrases, mas pedem um modelo de embeddings e reindexar quando um artigo muda |
| Quem gera os embeddings | API externa ou modelo local | é mais um envio de dados para fora: a mesma questão de LGPD da pergunta 2. Conferir antes se o DeepSeek oferece embeddings; não está confirmado |
| Quantos trechos vão ao modelo | os *k* mais próximos, com nota mínima | se a busca não trouxer o artigo certo, o aluno recebe "não encontrei" mesmo com a resposta existindo; isso precisa ser medido |

O que não muda com o RAG:
- a conferência literal dos trechos e dos links no servidor (door 19);
- o "não encontrei" quando algo não confere;
- o filtro por instituição (door 16), que vale também para a busca e para os vetores;
- nenhum dado de artigo chega ao aluno (AD-012).

**Saída:** com a base real da Univag, a taxa de "não encontrei" com RAG fica igual ou menor que
com o catálogo inteiro, medida sobre as mesmas perguntas, e todos os checks do plano novo verdes
com a verificação independente aprovada.

## Depois da banca (21–27/11): entrega final

O código previsto para esta semana (S6, S7, S9, S11 e o resto do S8) já está pronto. Sobra:

| Prioridade | Item | Tipo |
| --- | --- | --- |
| 1 | Atualizar o documento ABNT em `D:\One\One`. O modelo lógico precisa de instituição em toda tabela, CPF e senha em `usuario`, `matricula`, conversa com várias mensagens, artigo interno com validade, trechos citados, `resumo` e origem da categoria em `chamado`, anexos em `bytea` e `email_saida` | documentação |
| 2 | Relatório de verificação final (`verification.md`), aprovado pelo `validate_verification.py` | processo |
| 3 | Ajustes que a banca pedir | produto |

## Depois da entrega: piloto e produto

| Fase | Objetivo | Itens |
| --- | --- | --- |
| Piloto na Univag | provar o resultado com alunos reais de ADS | <ul><li>roda no RAG (Etapa 4), já usado na banca;</li><li>resolver as perguntas 1, 2 e 4 (CSV real, aceite da OpenAI pela LGPD, sem região de dados no Brasil, e SMTP);</li><li>medir autoatendimento, transferência e tempo de resolução contra a linha de base do Quadro 5</li></ul> |
| Escala | aguentar o volume de mais alunos | <ul><li>consultas N+1 em `AdminRotas` e `DocumentoRotas`;</li><li>indicadores agregados em SQL (`shortcut:` em `IndicadorRotas.cs`)</li></ul> |
| Qualidade da IA | aprender com o que falhou | <ul><li>relatório de perguntas sem base;</li><li>revisão das respostas da IA pelo administrador;</li><li>botão "reportar resposta errada";</li><li>atendente sugere artigo a partir da resolução</li></ul> |
| Segunda instituição | provar o produto multi-instituição | <ul><li>tela do operador (`console-da-plataforma`, plano pronto);</li><li>prazos por instituição (`parametros-por-instituicao`, plano pronto);</li><li>provedor de IA e marca por instituição;</li><li>subdomínio próprio</li></ul> |
| Integrações | tirar o CSV do caminho | <ul><li>API dos ERPs acadêmicos;</li><li>Moodle com botão "Preciso de ajuda";</li><li>WhatsApp como primeiro canal extra</li></ul> |
| Produto comercial | vender | <ul><li>cobrança por resolução ou por aluno ativo;</li><li>LGPD completa;</li><li>observabilidade;</li><li>busca no INPI pelo nome "Esclari"</li></ul> |

### Interface nova (Etapa 4c, antes da banca)

- [x] Lote 1 (S0 a S2, C1 a C38): portões, fundação (Tailwind v4, shadcn/ui, TanStack Query) e o chat do
      Assistente. Vitest 118, e2e 23, 300 mutantes mortos. Achado: as classes utilitárias do Bootstrap
      usam `!important` e vencem as do Tailwind com o mesmo nome; um bloco provisório em `index.css`
      corrige até a S9 apagar o Bootstrap.
- [x] Lote 2 (S3 a S5, C39 a C59): detalhe do chamado, Indicadores (Recharts carregado sob demanda,
      TanStack Table 8.21.3, DayPicker 10.0.2 em português) e listas. Vitest 131, e2e 27, pior CRAP 9,0,
      dryer limpo. A mutação desse lote foi interrompida em 02/11 (AD-025); os checks de mutação ficam abertos.
- [x] Lote 3 (S6 a S9, C60 a C94): acesso, conhecimento (Tiptap só texto, área de arrastar arquivo),
      administração e a saída do Bootstrap. Sem mutação (AD-025); construtor no Sonnet. Decisão do usuário
      em 02/11: a tela do chamado troca o `setInterval` pelo `refetchInterval` do TanStack Query, e o teste
      "atualiza chamado a cada 15 s" passa a avançar o relógio com `await` (nenhum `expect` muda).
- [x] Verificação independente (perfil `ui`), 3 rodadas: todos os checks provados menos o C7 (mutação),
      suspenso pela AD-025. Decisão do usuário em 02/11 (AD-026): a interface fecha com o C7 aberto, que roda
      quando a mutação for liberada. O cabeçalho mostra os nomes sempre, com 3, 5 e 7 links a partir de 1024,
      1280 e 1536 px e o resto no menu "Mais"; abaixo de 1024 px, a gaveta.

Decisão do usuário em 02/11/2026 (AD-020): o `web/` troca o Bootstrap por esta stack antes da banca, tela a tela,
dentro das 6 fatias do AD-017. Planejar com `tlc-spec-lean` perfil `ui`, e a migração não pode
mudar nenhum teste de comportamento.

A coluna "Em 07/11" diz o que está de fato no `web/package.json` e importado em `web/src/` nessa data.

| Categoria | Biblioteca | Onde entra no Esclari | Observação | Em 07/11 |
| --- | --- | --- | --- | --- |
| Componentes UI | [shadcn/ui](https://ui.shadcn.com) | todas as telas | substitui o `react-bootstrap` | **em uso**, `new-york`, copiado em `web/src/ui/`; Bootstrap removido |
| Estilização | [Tailwind CSS](https://tailwindcss.com) | todas as telas | substitui o CSS do Bootstrap | **em uso**, v4 com `@tailwindcss/vite`; tokens em `web/src/index.css` |
| Ícones | [Lucide React](https://lucide.dev) | todas as telas | substitui o `bootstrap-icons` | **em uso** |
| Componentes acessíveis | [Radix UI](https://www.radix-ui.com) | base do shadcn/ui | vem junto, não é escolha à parte | **em uso**, pacote único `radix-ui`, importado só em `web/src/ui/` |
| Animações | [Motion](https://motion.dev) | chat e transições | só onde ajuda a entender o estado | **em uso**, em 2 lugares (`motion/react`) |
| Navegação mobile | [Vaul](https://vaul.emilkowal.ski) (drawer) | menu e ações em 360 px | | **removido** em `layout-painel` (03/11): a gaveta é o `Sheet` do shadcn; teste garante que `vaul` não volta |
| Gráficos | [Recharts](https://recharts.org) | indicadores | | **removido** em `estrutura-visual` (05/11): rankings viraram barras em HTML na própria tabela |
| Tabelas responsivas | [TanStack Table](https://tanstack.com/table) | filas de chamados, cadastros, usuários | | **em uso** só em Indicadores; as outras tabelas usam o `table` do shadcn direto |
| Formulários | [React Hook Form](https://react-hook-form.com) | login, cadastros, artigos | | **em uso** em 1 tela, com `@hookform/resolvers` |
| Validação | [Zod](https://zod.dev) | formulários | a API continua sendo a fonte da validação (Problem Details); o Zod só antecipa o erro na tela | **em uso** em 1 tela |
| Notificações visuais | [Sonner](https://sonner.emilkowal.ski) | resultado das ações | | **em uso** |
| Calendário | [React DayPicker](https://daypicker.dev) | período dos indicadores | só se houver campo de data | **em uso** no período dos Indicadores |
| Editor de texto | [Tiptap](https://tiptap.dev) | edição de artigo | o texto do artigo é a fonte da conferência literal de trechos (AD-012): o editor não pode gravar marcação que mude o texto conferido | **em uso**, só documento, parágrafo e texto |
| Upload de arquivos | [React Dropzone](https://react-dropzone.js.org) | anexos e documentos | a API continua conferindo tipo e tamanho | **em uso** (`CampoArquivo.tsx`) |
| Chat | [AI Elements](https://ui.shadcn.com/docs/ai-elements) | Assistente | foi feito para o `useChat` do Vercel AI SDK. No Esclari a resposta passa pela API, que confere os trechos (AD-012), então entram só os componentes visuais, sem AI SDK no navegador | **em uso**: `conversation.tsx` e `message.tsx` em `web/src/ui/`, com `use-stick-to-bottom` |
| Fontes | [Inter](https://fonts.google.com/specimen/Inter) | todas as telas | | **trocada** em `identidade-visual` (AD-034, 05/11): Public Sans para texto e controles e Source Serif 4 para títulos de conteúdo, via `@fontsource-variable`, só o subconjunto latino no cache do PWA |
| Temas claro/escuro | [next-themes](https://github.com/pacocoursey/next-themes) | todas as telas | é pensado para Next.js; no Vite o shadcn/ui documenta um `ThemeProvider` próprio, que é o que entra | **não instalado**: `web/src/ui/theme-provider.tsx` próprio, com Claro, Escuro, Preto e Sistema (AD-027) |
| PWA / Service Worker | [Vite PWA](https://vite-pwa-org.netlify.app) | app instalável | já em uso | **em uso**, `injectManifest` com `sw.ts` próprio (Workbox) para o Web Push |
| Cache e sincronização | [TanStack Query](https://tanstack.com/query) | chamadas à API | substitui o `useAcao` e as buscas manuais | **em uso** |
| Tempo real | [SignalR](https://learn.microsoft.com/aspnet/core/signalr) (`@microsoft/signalr`) | fila e detalhe do chamado | não estava na lista de 02/11 | **em uso** desde `tempo-real-signalr` (03/11) |
| Armazenamento offline | [Dexie.js](https://dexie.org) | a decidir no plano | guardar conversas e chamados no aparelho é questão de LGPD, e o assistente precisa de rede; só dado não sensível | **não instalado**: nenhum plano pediu |
| Listas virtualizadas | [TanStack Virtual](https://tanstack.com/virtual) | listas longas | só se uma lista real passar de algumas centenas de itens | **não instalado**: nenhuma lista chegou a esse tamanho |

## Decisões e bloqueios

| # | Pergunta | Quem resolve | Até | Se não resolver |
| --- | --- | --- | --- | --- |
| 1 | A Univag fornece o CSV dos alunos do piloto? | coordenação / TI Univag | piloto | só alunos de teste |
| 2 | A Univag aceita a OpenAI processando conversas mascaradas e documentos, sem região de dados no Brasil (LGPD art. 33)? Desde 04/11 inclui fotos e PDFs anexados pelo aluno, que vão sem máscara de CPF e nome (AD-031) | Univag (jurídico) | piloto | o assistente e os anexos rodam só em teste |
| 3 | ~~Quem cria a conta de IA?~~ Resolvida: conta criada e chave no `.env`; a chamada real respondeu 200 em 04/11 | grupo | ~~03/11~~ | - |
| 4 | Qual conta SMTP envia os e-mails? | grupo | 16/11 | Mailpit local e senha temporária dada pelo admin |
| 5 | Onde hospedar a banca, e com qual domínio? | grupo | **16/11** | `docker compose` num notebook |
| 6 | A coordenação fornece setores, atendentes e textos dos artigos? | coordenação Univag | **06/11** | carga de exemplo escrita pelo grupo |
| 7 | A "exigência do MEC" são os indicadores 3.10, 3.11 e 2.3? | coordenadora | 27/11 | vale o padrão: nada é apagado, sem relatório para o MEC |

## Código sem comentários no `api/` (02/11)

Pedido do usuário em 02/11/2026: os comentários do código do `api/` foram removidos (`0960b70`, 65 arquivos,
202 linhas), com uma ferramenta sobre o Roslyn que só tira o que o compilador chama de comentário (os `//`
dentro de textos, como URLs, ficam). Ficaram de fora as migrações geradas pelo EF, cujo cabeçalho
`// <auto-generated />` mantém o limite de complexidade longe delas, e o `api.Tests/`, cujas linhas os scripts
de asserções preservadas comparam. Build com CA1502, barreira do Mediator e API 329/329 verdes. As referências
aos critérios (`// AC 18`) e os dois `shortcut:` saíram do código; os limites conhecidos continuam na linha
"Escala" deste roadmap e a ligação com os critérios fica nos `plan.md`/`checks.md` e no git.

## Próximas features (a partir de 02/11)

Pedido do usuário em 02/11/2026: seguir com MinIO, SignalR e Web Push em subagentes. Os três planos são
escritos em paralelo (só documentos); o build segue uma feature por vez no `api/`, nesta ordem: MinIO,
SignalR, Web Push, cada uma só depois da anterior verificada. Construtores no Sonnet, sem mutação (AD-025),
Verifier no modelo mais forte.

| Feature | Plano e checks | Decisões do usuário (02/11) | Build |
| --- | --- | --- | --- |
| `arquivos-minio` | 25 critérios, 30 checks; API 367, e2e 46 | imagem `cgr.dev/chainguard/minio` fixada por digest (a `minio/minio` comunitária deixou de ser publicada em 10/2025: o MinIO Community virou só código-fonte, AGPLv3); sem cópia dos `bytea` antigos, o banco de desenvolvimento é recriado; C5 vale pela base (415), C29 com e2e real de anexo | construído; verificação: rodada 1 reprovou (tamanho no cabeçalho, contador de leituras, erro do bucket virando 500, objetos órfãos em dois 409, falta de e2e com anexo), rodada 2 reprovou só pela gravação da rejeição aceita com anexo, corrigida em `e84ca8d`; **rodada 3 aprovada** em 03/11 |
| `tempo-real-signalr` | 51 checks | recarga de segurança a cada 60 s com o hub aberto (15 s sem conexão); o sinal não leva dados e também chega ao aluno nas notas internas | **feito e verificado** em 03/11 (API 405, Vitest 186, e2e 46) |
| `web-push` | 29 critérios, 53 checks | push só para o aluno, nos 3 eventos do e-mail; par VAPID gerado uma vez pelo comando `push chaves` e guardado no `.env` do servidor (sem ele o push fica desligado) | **feito e verificado** em 03/11 (API 449, Vitest 213, e2e 51); rodada 1 reprovou por checks que não batiam com o build (botão só com ícone, DELETE na URL, estado de erro sem teste), corrigidos com as decisões do usuário |

Três asserções antigas mudam por consequência direta do plano do MinIO aprovado (o retrato de erros passa de 8
para 9 corpos com o novo 503, o anexo é lido do objeto e não da coluna, a lista de arquivos da raiz ganha
`Armazenamento.cs`); estão numa lista de exceções explícita que o Verifier confere.

## Custo do build com subagentes

Em 02/11 os subagentes desta etapa (planos, checks, construtores e Verifiers) somaram cerca de 4 milhões
de tokens: um construtor gasta de 340 a 410 mil, um Verifier de 90 a 270 mil. Decisão do usuário em
02/11: daqui em diante os construtores rodam no Sonnet, com briefing curto e saída de testes filtrada; o
Verifier continua no modelo mais forte, porque é ele que tenta provar que os testes podem falhar.

**Mutação suspensa (AD-025, 02/11):** por decisão do usuário, o `mutator` não roda mais até segunda
ordem; cada rodada levava de 20 a 40 minutos por lote. Os checks de mutação já escritos ficam abertos e
aparecem como "suspensos por decisão do usuário", não como aprovados. Continuam valendo
as suítes, o e2e e as falhas injetadas à mão pelo Verifier.

## Riscos

| Risco | Mitigação |
| --- | --- |
| A IA inventa uma regra (caso Air Canada) | o servidor confere trechos e links; se algo falha, mostra "não encontrei"; tudo fica gravado (door 19, AD-012) |
| O modelo não copia os trechos literalmente e quase tudo vira "não encontrei" | **ainda não medido**. Medir com a OpenAI na Etapa 5, ajustar o prompt e a base |
| A busca não traz a fonte certa e o aluno recebe "não encontrei" com a resposta existindo | rodar o `avaliar-busca` com perguntas reais antes do piloto (pergunta aberta 4 do plano `rag`) |
| A banca roda no RAG sem versão anterior para voltar | ensaio obrigatório com a chave real na Etapa 5; se a IA ou a busca caírem, o aluno ainda vê "não encontrei" e fala com um atendente |
| A base interna vaza para o aluno | AC 40 com teste na API do aluno; fontes só para atendente e administrador |
| Dados de uma instituição aparecem em outra | filtro global (door 16) e teste com duas instituições nas 27 rotas com id |
| O código ficou pronto, mas sem dados reais nem IA real | a Etapa 5 inteira é sobre isso; a carga de exemplo é o plano B |
| O repositório existe só numa máquina | **resolvido** em 07/11: código em https://github.com/Bitforgee/Esclari |
| O repositório é público | nenhum segredo no histórico (varrido em 07/11); `.env` e user secrets continuam fora do git; dados reais da Univag nunca entram em teste, commit ou PR (`AGENTS.md`) |
| Duas pessoas com dois agentes mexendo no mesmo código | `AGENTS.md`: uma feature por branch e por pasta `openspec/changes/<nome>/`, PR revisado, verificador independente, regras de AD e de migration para conflitos |
| Não ter artigos reais da Univag a tempo | pedir em 03/11; plano B: o grupo escreve 10 artigos a partir do Quadro 6 |
| Internet ou API de IA fora do ar na banca | "não encontrei" com transferência continua funcionando; ensaiar sem rede |
| Aluno preso no robô | "Falar com atendente" sempre visível, inclusive antes da primeira mensagem |
| Expectativa inflada de autoatendimento | meta do piloto de 20 a 40% (Gartner), não os 65 a 98% dos fornecedores |
| A refatoração quebra algo às vésperas da banca | nenhuma asserção existente pode sumir (C2); verificação com injeção de falhas; congelamento de 17/11 a 20/11 |
| A Etapa 4c (5 features em 14 dias) não cabe ou quebra algo antes da banca | **resolvido**: as 6 features da Etapa 4c foram construídas e verificadas em 02–03/11, uma por vez no `api/`; nenhuma asserção existente mudou sem decisão do usuário registrada no `## Handoff` de cada uma |
| Crescimento de escopo | a seção `Out of scope` do plano decide; item novo entra lá antes de entrar no código |
