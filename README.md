<div align="center">

# Esclari

**Helpdesk acadêmico multi-instituição: o aluno tira a dúvida com um assistente de IA que responde só com as fontes publicadas da instituição, e fala com um atendente quando quiser.**

![.NET](https://img.shields.io/badge/.NET-10-512BD4?logo=dotnet&logoColor=white)
![ASP.NET Core](https://img.shields.io/badge/ASP.NET_Core-minimal_APIs-512BD4)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-18_+_pgvector-4169E1?logo=postgresql&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-Vite_8-3178C6?logo=typescript&logoColor=white)
![PWA](https://img.shields.io/badge/PWA-instalável-5A0FC8)

<img src="docs/imagens/aluno-assistente-celular.png" alt="Assistente do Esclari no celular respondendo a segunda via do boleto" width="300">

</div>

## Sumário

- [Sobre o projeto](#sobre-o-projeto)
- [Telas](#telas)
- [Funcionalidades](#funcionalidades)
- [Tecnologias](#tecnologias)
- [Como rodar](#como-rodar)
- [Acesso de demonstração](#acesso-de-demonstração)
- [Testes](#testes)
- [Estrutura do repositório](#estrutura-do-repositório)
- [Como trabalhamos](#como-trabalhamos)
- [Roadmap](#roadmap)
- [Licença](#licença)

## Sobre o projeto

O Esclari reúne em um lugar o atendimento ao estudante, no modelo de atendimento de banco:

1. O aluno entra com CPF e senha na página da sua instituição e conversa com o assistente.
2. O assistente busca nas orientações publicadas da instituição (RAG com `pgvector`) e só responde se a fonte confere. Quando não encontra, diz que não encontrou e oferece um atendente.
3. O aluno pode pedir um atendente a qualquer momento. O chamado chega ao setor certo com o protocolo `ESC-NNNNNN` e o contexto da conversa, sem o aluno repetir nada.
4. A equipe atende os chamados, mantém a base de conhecimento e acompanha os indicadores.

Várias instituições convivem no mesmo banco, isoladas por `instituicao_id` em toda tabela. A Univag é a primeira instituição.

## Telas

Capturas feitas com o Playwright sobre uma instituição fictícia (nomes, CPFs e matrículas inventados).

<table>
  <tr>
    <td width="50%"><img src="docs/imagens/login.png" alt="Login da instituição"><br><sub><b>Login por instituição</b>, com a marca e os textos definidos pela própria instituição.</sub></td>
    <td width="50%"><img src="docs/imagens/atendente-fila.png" alt="Fila de chamados do atendente"><br><sub><b>Fila</b> do atendente, com busca, filtros, filtro de atrasados e exportação em CSV.</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/imagens/atendente-chamado.png" alt="Detalhe de um chamado"><br><sub><b>Chamado</b> com o resumo da IA, a conversa com o assistente, ações por papel e respostas prontas.</sub></td>
    <td width="50%"><img src="docs/imagens/gestor-indicadores.png" alt="Painel de indicadores"><br><sub><b>Indicadores</b> organizados pelas perguntas do gestor: o assistente está resolvendo?</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/imagens/gestor-artigos.png" alt="Base de conhecimento"><br><sub><b>Base de conhecimento</b> com versões, validade de 12 meses e estado de cada artigo.</sub></td>
    <td width="50%"><img src="docs/imagens/gestor-cadastros.png" alt="Cadastros de setores, categorias e fluxos"><br><sub><b>Cadastros</b> de setores, categorias, cursos, fluxos de atendimento e respostas prontas.</sub></td>
  </tr>
</table>

## Funcionalidades

**Aluno**
- Assistente com resposta conferida contra as fontes da instituição; anexos de fotos e PDFs na conversa.
- "Falar com atendente" a qualquer momento, com protocolo `ESC-NNNNNN` e previsão de resposta.
- Acompanhamento das solicitações, avisos por e-mail e por push com o app fechado.
- App instalável no celular (PWA), com barra de navegação inferior.

**Equipe**
- Fila, minhas solicitações e detalhe do chamado: assumir, responder, nota interna, aguardar aluno, resolver, encaminhar e reclassificar, com histórico imutável.
- Fluxos de atendimento configuráveis por categoria e abrangência, com simulador e editor visual.
- Prazos de primeira resposta e de resolução, com marca de atraso.
- Transformar a resposta de um chamado resolvido em rascunho de artigo.
- Liderança do semestre como primeira etapa do fluxo, com a conversa do aluno com o assistente no chamado; se não resolver, o chamado sobe para a coordenação do curso.

**Gestão**
- Artigos e documentos (PDF) com versões, validade e renovação; indexação em segundo plano.
- Importação de matrículas por CSV, usuários, papéis e setores.
- Aparência por instituição (cor, logo, textos do login e do assistente).
- Indicadores, integração com o Moodle (LTI 1.3) e servidor MCP somente leitura.

## Tecnologias

| Camada | Tecnologia |
| --- | --- |
| API | .NET 10, ASP.NET Core minimal APIs, EF Core 10 + Npgsql, `Mediator` 3.x, SignalR |
| Dados | PostgreSQL 18 + `pgvector`, MinIO (anexos e PDFs), Mailpit (e-mail em desenvolvimento) |
| Web | React 19, Vite 8, TypeScript, Tailwind v4, shadcn/ui, TanStack Query, React Hook Form + Zod |
| IA | OpenAI (chat e `text-embedding-3-small`), com resposta conferida contra as fontes |
| Testes | xUnit v3 com `WebApplicationFactory`, Vitest + Testing Library, Playwright |

A API é organizada em fatias verticais por assunto (`Acesso`, `Administracao`, `Assistente`, `Chamados`, `Conhecimento`, `Indicadores`, `Instituicoes`), com um arquivo por caso de uso. As regras de arquitetura são testadas em `Esclari.Api.Tests/ArquiteturaTests.cs`.

## Como rodar

**Pré-requisitos:** .NET 10 SDK, Node 24, Docker.

```bash
git clone https://github.com/Bitforgee/Esclari.git
cd Esclari

# dependências: Postgres, Mailpit e MinIO
docker compose up -d postgres mailpit minio

# API em http://localhost:5226 (aplica as migrations na subida)
dotnet run --project Esclari.Api

# Web com proxy para a API
npm --prefix web ci
npm --prefix web run dev
```

Para a IA responder, informe a chave da OpenAI em `dotnet user-secrets` (`Llm:ChaveApi`) ou na variável `LLM_CHAVE_API` do `.env`. Sem a chave, o restante do sistema funciona e o assistente não responde. Nunca versione o `.env`.

**Leitura de PDF escaneado (OCR, opcional).** O PdfPig lê o PDF que já tem texto. Para PDF escaneado, suba o Docling, que roda só na rede interna do compose, sem porta publicada (imagem de cerca de 8 GB, tag fixa no `docker-compose.yml`):

```bash
docker compose up -d docling   # Docling__Url=http://docling:5001 já vem na API do compose
```

Fora do compose, aponte `Docling__Url` (ou `Docling:Url`) para o serviço; com a URL vazia o OCR fica desligado e o PDF sem texto segue recusado. Ajustes: `Docling__MaxPaginas` (30), `Docling__Simultaneas` (2) e `Docling__TempoLimiteSegundos` (120). O PDF sem texto só é enviado ao Docling quando tem até `MaxPaginas` páginas.

**Primeira instituição.** Crie a instituição e o primeiro administrador pelo CLI da API:

```bash
dotnet run --project Esclari.Api -- instituicao criar \
  --slug demo --nome "Instituição Demo" --fuso America/Cuiaba \
  --admin-cpf <cpf> --admin-nome "Admin Demo" --admin-email admin@demo.exemplo
```

O link para criar a senha chega ao Mailpit em http://localhost:8025. Depois, acesse `http://localhost:5173/demo` (endereço do Vite).

**Tudo em contêineres:**

```bash
docker compose up -d --build   # app em http://localhost:8080
```

## Acesso de demonstração

Provisório, para a avaliação do projeto (AD-104). Numa instituição de demonstração, a tela de login mostra um aviso e três botões, que abrem a sessão sem CPF e senha:

| Botão | Perfil | Usuário que precisa existir | Tela inicial |
| --- | --- | --- | --- |
| Entrar como aluno | `aluno` | `aluno@avaliador.invalid` | Assistente |
| Entrar como líder de semestre | `lider` | `lider@avaliador.invalid` | Assistente |
| Entrar como gestor | `gestor` | `gestor@avaliador.invalid` | Indicadores |

- **Onde vale:** só nas instituições listadas em `Demonstracao:Instituicoes`, no `Esclari.Api/appsettings.json` (hoje, `apresentacao`). Nas demais, o login não muda e a rota `POST /api/auth/demonstracao` responde 404.
- **Só dados fictícios:** qualquer visitante entra, inclusive como gestor, que vê o CPF completo dos usuários. Nunca inclua na lista uma instituição com pessoas reais.
- **Sem e-mail:** o sistema não envia e-mail dessas instituições.
- **Como montar:** crie a instituição com `instituicao criar`, usando `gestor@avaliador.invalid` como administrador, carregue os dados com `instituicao carga` e cadastre o aluno e o líder no mesmo curso e semestre, sem senha temporária.
- **Como encerrar:** reverta o commit da funcionalidade, publique e desative a instituição no console da plataforma.

Detalhes em [`openspec/changes/acesso-do-avaliador/`](openspec/changes/acesso-do-avaliador/).

## Testes

| O quê | Comando |
| --- | --- |
| API | `dotnet test Esclari.Api.Tests` (usa o Postgres, o MinIO e o Mailpit do compose; cada classe cria o próprio banco) |
| Web | `npm --prefix web test` |
| Cobertura da web | `npm --prefix web run coverage` |
| E2E | `docker compose up -d --build`, `npm --prefix web run e2e:preparar` e `npm --prefix web run e2e` |

Os testes nunca chamam a IA real nem enviam e-mail de verdade: o relógio, o LLM e o push são falsos. O build quebra com complexidade ciclomática acima de 10 (CA1502).

## Estrutura do repositório

```text
Esclari.Api/          API .NET: fatias verticais por assunto e domínio em Dados/
Esclari.Api.Tests/    testes de integração e de domínio (xUnit v3)
web/                  React + Vite (PWA), uma pasta por fatia em src/
docs/imagens/         capturas de tela usadas neste README
openspec/            changes (propostas, design, tarefas e specs), arquivo das features antigas e decisões (decisoes.md)
ROADMAP.md            etapas, estado atual e riscos
AGENTS.md             instruções para agentes de IA e para quem contribui
```

## Como trabalhamos

O projeto segue desenvolvimento orientado por especificação: todo trabalho que muda comportamento passa por uma proposta aprovada por uma pessoa (OpenSpec), por tarefas com prova (teste ou comando), pela construção e por uma verificação feita por quem não escreveu o código. As decisões ficam em [`openspec/decisoes.md`](openspec/decisoes.md) e cada mudança tem a própria pasta em [`openspec/changes/`](openspec/changes/) (as features antigas estão em [`openspec/changes/archive/`](openspec/changes/archive/)). Os detalhes e as convenções estão em [`AGENTS.md`](AGENTS.md).

Commits seguem Conventional Commits, em inglês (`feat(chamados): ...`), direto na `main`.

## Roadmap

Estado, etapas e riscos estão no [`ROADMAP.md`](ROADMAP.md). Em resumo: o código do MVP está pronto e verificado, e o sistema está hospedado, com a marca da Univag aplicada e um acesso de demonstração provisório para a avaliação. Falta o piloto com a Univag (dados reais e ensaio de ponta a ponta).

## Licença

Ainda não há arquivo de licença no repositório. Até que os autores definam uma, todos os direitos permanecem reservados.
