# Fluxo aluno > líder de semestre > coordenação de TI

> **Status: rascunho, aguardando "aprovado" do dono.** Nenhum código, migration ou deploy. Nada é gravado em produção sem o "ok" explícito do dono (AGENTS.md, Limites).

## Why

Para a apresentação, o dono quer ver o caminho completo de um chamado na Univag: o aluno pede ajuda, o **líder do semestre** responde primeiro e, se não resolver, o chamado **sobe para a coordenação dos cursos de TI**. O produto já tem tudo isso (AD-041, AD-042, AD-076: destinos `LIDERANCA_SEMESTRE` e `COORDENACAO_CURSO`, tipo "Líder de semestre", fluxo por categoria com caminho padrão). O que falta é **configurar a instituição**: o setor de liderança do 4º semestre, a coordenação, as quatro pessoas e o fluxo.

O pedido também fala em "fluxo padrão". No produto, todo fluxo termina num **caminho sem condição ("os demais alunos")**. Decidido com o dono: os alunos de TI seguem líder > coordenação; **quem não é de TI cai nesse caminho padrão**, que vai para o setor **Triagem** (existe em toda instituição, AD-033).

## What Changes

- **Só dados, pelas rotas e telas do produto.** Sem migration, sem contrato de API novo, sem tela nova, sem deploy.
- **Ensaio local primeiro**, numa instituição de teste `ti-ensaio` com **pessoas fictícias**; só depois a Univag em produção, com os dados reais que o dono informar na hora (nenhum dado inventado em produção).
- Estrutura (ensaio e produção usam a mesma tabela):

| Item | Valor |
|---|---|
| Curso | `TAD` (Tecnologia em Análise e Desenvolvimento de Sistemas). Em produção, usar o curso que já existe com o nome exato dele |
| Setor de coordenação | "Coordenação TAD", ligado ao curso TAD como coordenação |
| Setor de liderança | "Líderes TAD 4º semestre" (`cursoId` = TAD, `semestre` = 4) |
| Tipo novo | "Líder de semestre": `assistente.usar`, `fila.atender`, `indicadores.ver`, `mcp.usar` (as mesmas funções do AD-076) |
| Aluno 1 e aluno 2 | tipo `ALUNO`, matrícula no TAD, 4º semestre, situação `ATIVA` |
| Líder | aluno do TAD, 4º semestre, com o tipo "Líder de semestre" e vínculo ao setor "Líderes TAD 4º semestre" |
| Coordenador | tipo `ATENDENTE`, vínculo ao setor "Coordenação TAD" |
| Categorias com o caminho de TI | as acadêmicas: "Faltas, justificativas e atestados", "Provas, notas e lista de chamada", "Plano de estudos e trancamento", "Atividades complementares", "Estágio e TCC", "Demandas para professores". **A confirmar com o dono** contra a lista real da Univag antes da produção |
| Caminho 1 (condição `CURSO` = TAD) | etapa 1 `LIDERANCA_SEMESTRE` com prazo de 48 h, etapa 2 `COORDENACAO_CURSO` |
| Caminho padrão (sem condição) | etapa única `SETOR` = "Triagem" |

- Alunos de TAD em semestre **sem** liderança (ex.: 3º) pulam a liderança e vão direto à coordenação (`RoteamentoDeFluxo.Proximo` ignora etapa sem destino resolvido). É o comportamento desejado.
- Categorias financeiras (boletos, bolsas) ficam fora: não passam pelo líder.

## Capabilities

### New Capabilities

Nenhuma.

### Modified Capabilities

Nenhuma. Comportamento já especificado e testado (`FluxoRoteamentoTests`, `LiderancaDestinoTests`, `LiderDeSemestreTests`).

## Impact

| Onde | O que |
|---|---|
| Código do repositório | nenhum (`git diff --name-only <base>..HEAD -- . ':!openspec'` vazio) |
| Dados (ensaio) | instituição `ti-ensaio` no compose local: 1 curso, 2 setores, 1 tipo, 4 usuários, até 6 fluxos publicados |
| Dados (produção) | Univag: os mesmos itens que ainda não existirem, pelas rotas `/api/admin/*` como gestor. **Só após o "ok" explícito do dono** |
| Dados pessoais | CPF, nome, e-mail e matrícula reais **nunca** entram no repositório, nesta change nem em logs: as tarefas falam em "aluno 1", "líder", "coordenador". O repositório é público |
| Fora de escopo | caminho de TI por turno ou modalidade; segundo curso de TI (se existir, entra como mais um valor da condição `CURSO` e como mais um curso apontando para a mesma coordenação); fluxo padrão automático em instituição nova (seria código e migration) |

## Dimensões

- **Validação e limites:** o produto recusa fluxo sem caminho padrão, liderança que não seja a primeira etapa, prazo fora de 1 a 720 h e semestre fora de 1 a 12 (`Fluxo.Validar`); as tarefas usam valores dentro disso.
- **Falha parcial:** cada recurso é criado por uma rota e conferido por `GET` antes do próximo; se um passo falhar, repete-se só ele. Rotas de criação recusam duplicata (nome de setor, tipo e e-mail), então repetir é seguro.
- **Duplicatas:** categoria que já tem fluxo (`409`) é editada pelo rascunho (`PUT /fluxos/{id}/rascunho`) e publicada de novo, em vez de criada. CSV com matrícula existente atualiza em vez de duplicar.
- **Autorização:** tudo como gestor da instituição (`cadastros.gerenciar`, `usuarios.gerenciar`, `tipos.gerenciar`, `matriculas.importar`). Sem SQL, sem editar arquivo no servidor (AGENTS.md).
- **Concorrência:** n/a, uma pessoa aplica.
- **Ciclo de vida dos dados:** a tarefa 2.1 guarda o estado anterior da Univag (fluxos, setores, cursos, tipos) antes de qualquer gravação; a 2.6 prova a reversão no ensaio. Não existe rota para apagar ou despublicar fluxo: reverter é salvar um rascunho com os caminhos de `antes.json` e publicar de novo (nova versão), e desativar os setores e usuários criados. Fluxo criado do zero numa categoria que não tinha nenhum não tem "antes" e fica com o caminho padrão para a Triagem.
- **Dependência externa:** o ensaio e a simulação não chamam IA nem enviam e-mail real (Mailpit local). O ponta a ponta com o assistente (tarefa 2.5) usa a IA real da Univag e é feito pelo dono.
- **Transições de estado:** fluxo nasce rascunho, é publicado e vira versão vigente imutável (AD-041); a simulação roda sobre a versão vigente.
- **Observabilidade:** o simulador (`POST /api/admin/fluxos/{id}/simular`) é a prova de roteamento, sem abrir chamado; nada novo para logar. Respostas com CPF não são coladas em log nem em conversa.

## Aplicação em produção (09/12/2026)

Aplicada na Univag pelas rotas `/api/admin/*`, na sessão de gestor aberta pelo dono no Chrome, a pedido dele ("pode rodar direto em produção, estou sem tempo"). O ensaio local (`ti-ensaio`, pessoas fictícias) rodou antes, duas vezes, e a segunda não duplicou nada. Diferenças em relação ao texto acima, por causa do estado real da Univag (sem cursos, sem setores e sem fluxos; 10 categorias; 1 usuário gestor):

- **Categorias:** as 6 da proposta eram da carga de exemplo e não existem na Univag. O fluxo foi aplicado às **10 categorias ativas** da Univag, para o caminho valer qualquer que seja a classificação do assistente. Reduzir é republicar o fluxo das categorias que não devem passar pelo líder (ex.: Financeiro).
- **Setores e curso criados:** "Triagem" (não existia), "Coordenação TAD", "Líderes TAD 4º semestre" (curso e semestre 4) e o curso "Análise e Desenvolvimento de Sistemas", com a coordenação apontada.
- **Tipos:** usados os que o dono já tinha na Univag, sem alterar: "Líder de semestre" (`assistente.usar`, `fila.atender`) e "Coordenador de curso".
- **Pessoas:** 2 alunos e 1 líder pela importação de matrículas (curso de TI, 4º semestre, `ATIVA`); o líder passou ao tipo "Líder de semestre" com o setor de liderança; o coordenador foi criado com o tipo "Coordenador de curso" e o setor de coordenação, sem matrícula. Nenhum dado pessoal real entrou no repositório.
- **Estado anterior:** cursos, setores e fluxos vazios; 5 tipos; 10 categorias; 1 usuário (o gestor). Reverter é salvar rascunho e publicar sem o caminho de TI; não há rota para apagar fluxo.
- **Pendente:** verificação independente (tarefa 3.1) e o ponta a ponta com o assistente real (2.5), feito pelo dono.
