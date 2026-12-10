## 1. API

- [ ] 1.1 `POST /api/auth/demonstracao` responde 200 com cookie `esclari.auth` e as permissões do perfil para `aluno`, `lider` e `gestor`. Prova: `dotnet test Esclari.Api.Tests --filter "FullyQualifiedName~DemonstracaoTests"`.
- [ ] 1.2 Instituição fora da lista responde 404 sem `Set-Cookie`; perfil `outro` responde 400; usuário inativo responde 404. Prova: o mesmo filtro.
- [ ] 1.3 `GET /api/instituicoes/{slug}` traz `demonstracao` verdadeiro só para instituição da lista. Prova: o mesmo filtro.
- [ ] 1.4 E-mail de instituição da lista não chega ao Mailpit; o de outra instituição chega. Prova: o mesmo filtro.

## 2. Web

- [ ] 2.1 Com `demonstracao` verdadeiro o login mostra o aviso e os três botões, e cada um envia o perfil certo e navega para a tela inicial; com falso, nada disso aparece. Prova: `npm --prefix web test -- src/acesso/demonstracao.test.tsx`.
- [ ] 2.2 Em 360×780, 844×390 e 1280×800 a tela não tem rolagem horizontal. Prova: navegador real, `document.documentElement.scrollWidth <= window.innerWidth`.

## 3. Fechamento local

- [ ] 3.1 Build, tipos e suítes completas saem com 0. Prova: `dotnet build Esclari.slnx`, `dotnet test Esclari.Api.Tests`, `npx tsc --noEmit`, `npm --prefix web test`.
- [ ] 3.2 Verificação independente (`spec-reviewer`) em `verification.md` com PASS nas tarefas 1.1 a 3.1.

## 4. Produção (só com o "ok" explícito do dono)

- [ ] 4.1 Antes de publicar há cópia do banco e a imagem anterior fica guardada para voltar. Prova: arquivo de `pg_dump` com tamanho maior que 0 e `docker image ls` com a etiqueta anterior.
- [ ] 4.2 A versão nova está no ar e `POST /api/auth/demonstracao` com `univag` responde 404. Prova: `curl`.
- [ ] 4.3 A `apresentacao` existe, criada pelo CLI `instituicao criar` e pelas rotas `/api/admin/*`, com 3 perfis fictícios, curso, semestre, setores, fluxo, marca e artigos publicados. Prova: os três perfis respondem 200 e o simulador de fluxo devolve liderança e depois coordenação.
- [ ] 4.4 No navegador, os três botões abrem a tela certa e `/univag` segue sem botões. Prova: capturas conferidas a olho.
