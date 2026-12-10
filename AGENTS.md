# AGENTS.md
<!-- Lido por Claude Code, opencode, Codex e outros agentes em TODA conversa. Mantenha curto (< 200 linhas).
     O CLAUDE.md da raiz fica só com @AGENTS.md. Comentários HTML não entram no contexto. -->

## Projeto
Esclari: helpdesk acadêmico multi-instituição. O aluno conversa com um assistente de IA que responde só com
fontes publicadas da instituição (RAG) e pode falar com um atendente a qualquer momento; a equipe atende
os chamados (protocolo ESC-NNNNNN), mantém a base de conhecimento e acompanha os indicadores. Univag é a primeira instituição.

- Backend: .NET 10 / ASP.NET Core minimal APIs / EF Core 10 + Npgsql / PostgreSQL 18 + pgvector — pasta `Esclari.Api/`
- Web: React 19 + Vite 8 + TypeScript, PWA (`vite-plugin-pwa`), Tailwind v4 + shadcn/ui — pasta `web/`
- Infra local: `docker-compose.yml` (postgres, mailpit, minio, api). Solução: `Esclari.slnx`
- Repositório: https://github.com/Bitforgee/Esclari · Branch principal: `main` · Pasta local `D:\esclari` (AD-059)
- Requisitos `RF-NN`/`RNF-NN`/`UC-NN`: `docs/requisitos/conteudo.md` (AD-003)
- Decisões: `openspec/decisoes.md` (`AD-NNN`). Uma decisão ativa vale mais do que o código antigo.

## Comandos (rode para verificar; não presuma que funciona)

| O quê | Comando |
|---|---|
| Subir dependências | `docker compose up -d postgres mailpit minio` (testes da API usam 5432, 9000 e 1025) |
| Restaurar web | `npm --prefix web ci` |
| Build .NET | `dotnet build Esclari.slnx -v q -nologo` (complexidade ciclomática > 10 quebra o build: CA1502, AD-018) |
| Testes .NET | `dotnet test Esclari.Api.Tests --no-build -v q --nologo` (cada classe cria o banco `esclari_teste_*` no Postgres do compose) |
| Prova real do Google | `docker compose up -d postgres`, depois, com `GEMINI_CHAVE` definida no ambiente (PowerShell: `$env:GEMINI_CHAVE`; bash: `export GEMINI_CHAVE`), `dotnet run --project Esclari.Api -- ia provar-google` (manual, nunca no CI) |
| Rodar API | `dotnet run --project Esclari.Api` → http://localhost:5226 (aplica as migrations na subida) |
| Web: dev | `npm --prefix web run dev` (proxy de `/api` e do hub para a 5226) |
| Web: tipos | `cd web && npx tsc --noEmit` |
| Web: build | `npm --prefix web run build` (gera `Esclari.Api/wwwroot`) |
| Web: testes | `npm --prefix web test` (Vitest + Testing Library) |
| Web: cobertura | `npm --prefix web run coverage` |
| E2E | `docker compose up -d --build`, `npm --prefix web run e2e:preparar` (cria as instituições `demo` e `e2e`), depois `npm --prefix web run e2e` (Playwright contra :8080, 1 worker) |
| Ícones do PWA | `npm --prefix web run icones` |
| Nova migration | `dotnet tool restore`, depois `dotnet ef migrations add <Nome> --project Esclari.Api --output-dir Dados/Migracoes` |

- O check obrigatório (`.claude/cctk.json`: build .NET + `tsc`) roda sozinho ao fim de cada turno com edição.
  Ele não roda testes: rode-os você.
- `mutator` está suspenso (AD-025): não rode; o check de mutação fica "suspenso por decisão do usuário". `crapper` e `dryer` saíram do projeto (AD-096).
- Scripts Python das skills: `python3`; no Windows, `python`.

## Como trabalhar aqui: OpenSpec (spec-driven; substitui o SDD de `.specs/`)
Mudança de comportamento: proposta aprovada por um humano → tarefas com prova → código → verificação por quem não escreveu o código.

```
/openspec-propose (humano aprova) → /openspec-apply-change → /openspec-verify-change (agente novo) → /openspec-archive-change
```

1. **Antes de tudo**: leia `openspec/decisoes.md` (`AD-NNN`, decisão ativa vale mais que código antigo), `openspec/config.yaml`
   e `openspec/changes/` (changes em andamento; confira que ninguém já está na sua). Features antigas: `openspec/changes/archive/<data>-<slug>/`
   (`proposal.md` era o `plan.md`, `tasks.md` era o `checks.md`); use-as como modelo e como histórico.
2. **Propose** (`openspec/changes/<nome>/`): `proposal.md` (problema, critérios de aceite em EARS "Quando <gatilho>, o sistema
   deve <resposta>", `## Dimensões`, `## Celular` se houver tela), `design.md` (Flow, Impact, Relations, Surface com rota,
   entrada, saída e status; `## Landing` com formato literal e alternativa rejeitada para schema, contrato de API e migration),
   `specs/` (deltas) e `tasks.md` (cada tarefa é uma afirmação observável com valor concreto + a prova, teste ou comando cujo exit code decide).
   Nenhum código antes do "aprovado" de um humano. Aprovada, a tarefa não muda: tarefa errada é parar e perguntar.
3. **Apply**: testes escritos a partir das tarefas, nunca lendo a implementação. Passos pequenos, build e testes a cada passo,
   commits coerentes. Decisão nova difícil de desfazer entra no `design.md` antes do código e vira `AD-NNN` em `openspec/decisoes.md`.
4. **Verify**: depois do último commit, agente novo (subagente `spec-reviewer`), sem o contexto de quem construiu, roda a prova de cada tarefa em
   `<base>..HEAD`, injeta ao menos uma falha à mão por área testada e escreve PASS/FAIL por tarefa com a saída em `verification.md`
   da change. Feito = todos com PASS. Fechar com risco aceito exige um AD do dono do projeto (ex.: AD-036).
5. **Archive**: só depois do PASS.

- **Ajuste pequeno** (até ~3 arquivos, sem decisão difícil de desfazer): change só com `proposal.md` curto e `tasks.md`, sem `design.md`.
- **Fora do OpenSpec**: só o que não muda comportamento (typo, docs, formatação, versão de dependência sem efeito).
- **Modelos** (decisão de 11/11/2026): propor e construir com **Opus 5.5** em esforço **high**, sem trocar entre fases.
- **Mudança de tela**: confira no navegador (MCP `playwright`) antes de dizer "pronto".
- Nunca enfraqueça uma asserção, apague ou pule um teste para a suíte passar.
- Na dúvida entre os caminhos, pergunte antes de codar. Só diga "pronto" com build e testes passando, mostrando a saída.
- `openspec/historico/` (LESSONS, `lessons.json`, prompts-mestre, relatórios) é histórico congelado da skill `tlc-spec-lean`: não edite.

## Arquitetura da API (AD-017, AD-019, AD-024, AD-056)
- Fatias verticais: `Esclari.Api/<Fatia>/`, namespace `Esclari.Api.<Fatia>` (`Acesso`, `Administracao`, `Assistente`,
  `Chamados`, `Conhecimento`, `Indicadores`, `Instituicoes`, `Plataforma`). Compartilhado só em `Esclari.Api/Dados/` e `Esclari.Api/*.cs`.
- Subpasta por assunto (AD-056): `Chamados`, `Administracao`, `Assistente`, `Conhecimento` e `Instituicoes` se dividem em
  `<Fatia>/<Subpasta>/` (um nível, nomes da lista fechada do AD-056, máx. 12 arquivos por subpasta e 4 na raiz da fatia);
  o namespace segue a pasta. `Acesso`, `Mcp`, `Indicadores` e `Plataforma` ficam planas.
- Um arquivo por caso de uso: `record` de request com `static Mapear(RouteGroupBuilder)`, `Entrada`/resposta nomeadas no
  mesmo arquivo e o `...Handler` (`IRequestHandler`, pacote `Mediator` 3.x, não MediatR). Modelo: `Chamados/Acoes/ResolverChamado.cs`.
  Sem objeto anônimo na resposta, sem DTO compartilhado entre fatias.
- Domínio rico em `Esclari.Api/Dados/<Agregado>/`, uma entidade por arquivo: transições são métodos com setter privado;
  o domínio não referencia ASP.NET Core, Mediator nem handlers. Handler só orquestra dados e efeitos.
- Sem camadas Domain/Application/Infrastructure, sem repositório sobre o EF Core, sem `Common`/`Utils`; compartilhe só no terceiro uso.
- Multi-instituição (AD-008): toda tabela tem `instituicao_id` não nulo e query filter global. `IgnoreQueryFilters` só nas
  classes `ITarefaAgendada`. Tabelas e colunas em snake_case; datas `timestamptz`.
- Acesso de demonstração (AD-104, provisório): `POST /api/auth/demonstracao` abre sessão sem senha só nas instituições de `Demonstracao:Instituicoes`, que não enviam e-mail e só podem ter dados fictícios. Nunca inclua ali uma instituição com pessoas reais.
- Erros como ProblemDetails. Relógio sempre por `TimeProvider`, nunca `DateTime.Now`.
- IA por instituição (AD-089): `Llm:*` é só o padrão da plataforma (OpenAI) e só `Assistente/Busca/ProvedorDeIa` o lê; chat, embeddings e indexação recebem o `ConfigDeIa` resolvido da instituição (Google opcional, chave cifrada em `configuracao_ia`), nunca `IConfiguration` direto. Sem fallback entre provedores.
- Regras testadas em `Esclari.Api.Tests/ArquiteturaTests.cs`: mudou a regra, mude o AD primeiro.

## Web (AD-017, AD-020, AD-023)
- Fatias em `web/src/<fatia>/` (`acesso`, `administracao`, `assistente`, `chamados`, `conhecimento`, `indicadores`,
  `plataforma`), com o teste de cada tela dentro da fatia. Pastas sem tela: `ui/` e `ilustracoes/` (`web/src/test/estrutura.test.ts`).
- `web/src/ui/` é shadcn/ui (`new-york`); só ele importa `radix-ui`, `cva`, `clsx`, `tailwind-merge`. Ícones Lucide; dados com
  TanStack Query; formulários com React Hook Form + Zod; rotas com `react-router`; avisos com Sonner.
- Cores, fonte e tema vêm dos tokens de `web/src/index.css` e dos ADs de visual (AD-027 em diante). Não invente valor visual:
  decisão de UI nova precisa de referência pesquisada registrada no plano.
- Textos da interface em português do Brasil. Fora de `ui/`, import relativo (`../ui/button`); o alias `@/` fica só no código do shadcn.

## Testes
- API: xUnit v3 com `WebApplicationFactory` (`Esclari.Api.Tests/Infra/EsclariFactory.cs`): Postgres, MinIO e Mailpit reais do
  compose; relógio (`FakeTimeProvider`), LLM e push falsos. Integração bate na rota HTTP; regra de domínio tem teste unitário
  na entidade. Nomes em português: `Assumir_de_outro_troca_e_registra`.
- Web: Vitest + jsdom + Testing Library (`web/src/test/setup.ts`). E2E em `web/e2e/`; `*-real.spec.ts` usa a API de verdade.
- Nunca chame a API real de IA nem envie e-mail real em teste.

## Colaboração (duas pessoas, cada uma com seu agente; AD-043)
- Commits direto na `main`, sem branch por feature e sem PR; `git pull` antes de começar. Uma change = uma pasta
  `openspec/changes/<nome>/`; o Verify independente é a única revisão.
- Novo `AD-NNN`: pegue o próximo número depois de atualizar a `main`; se colidir no merge, renumere o seu.
- Conflito no `EsclariDbModelSnapshot.cs`: `git pull --rebase`, apague a sua migration e gere de novo. Nunca edite o snapshot à mão.

## Convenções
- C#: nullable habilitado, async até o fim (sem `.Result`/`.Wait()`), `sealed record` para mensagens e DTOs.
- Código, identificadores e testes em português; sem comentários no código (feature `remover-comentarios`); o porquê vai
  no `design.md` ou num AD de `openspec/decisoes.md`.
- Commits (Conventional Commits, em inglês): `<tipo>(<escopo>): <resumo>`. Tipos: feat, fix, refactor, test, docs, chore.
  Ex.: `fix(chamados): name the real author in the ticket history`.

## Fontes de verdade (consulte antes de chutar uma API)
- .NET / ASP.NET Core / EF Core → MCP `microsoft-learn`
- Pacotes NuGet e npm (React, Vite, Tailwind, shadcn, TanStack, Mediator) → MCP `context7`
- Navegador real (telas, e2e, screenshots) → MCP `playwright`

## Limites
- Nunca leia, imprima ou commite segredos: `.env` (chave da IA), user secrets, tokens.
- CPF, nome e matrícula reais nunca vão para testes, logs, commits ou PRs: use dados fictícios (LGPD).
- Schema e dados mudam só por migration no código, nunca direto no banco.
- Commit local é livre depois do plano aprovado. `git push`, merge na `main`, deploy e qualquer dado de produção só com "ok" explícito de um humano.
- Não altere: `Esclari.Api/Dados/Migracoes/` já aplicadas, `Esclari.Api/wwwroot/` (gerado), `bin/`, `obj/`, `.metrics/`.
