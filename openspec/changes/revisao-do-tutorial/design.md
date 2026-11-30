# Design: revisão do tutorial

## Context

Estado atual (lido em 30/11): `passosDoTutorial.ts` monta os passos (`passosDo`), `tutorial.ts` abre o driver.js 1.11.0 com `showProgress` e `progressText: '{{current}} de {{total}}'`, `useTutorial.ts` decide quando abrir, `index.css` (bloco `.tutorial-esclari`) pinta o balão. Ver `proposal.md` para o defeito e as três causas prováveis. Regras herdadas: AD-087 (driver.js, chave `esclari-tutorial-1-{id}`), AD-088/celular primeiro, tokens de `index.css` sem valor visual novo (AGENTS.md: "decisão de UI nova precisa de referência pesquisada registrada").

## Pesquisa de UI/UX (30/11/2026)

Fontes lidas: [Appcues, product tours](https://www.appcues.com/blog/product-tours-when-to-use-which-ui-pattern), [NN/g, mobile app onboarding](https://www.nngroup.com/articles/mobile-app-onboarding/), [NN/g, tutoriais em apps](https://www.nngroup.com/articles/onboarding-tutorials/), [Apple HIG, Onboarding](https://developer.apple.com/design/human-interface-guidelines/onboarding.md), [Android, onboarding](https://developer.android.com/design/ui/mobile/guides/patterns/onboarding), [Material, onboarding](https://m2.material.io/design/communication/onboarding.html), [Fluent 2, onboarding](https://fluent2.microsoft.design/onboarding/). Várias são blogs de fornecedores; o que vale é onde concordam:

| Achado | Onde entra |
| --- | --- |
| Tour curto (3 a 5 passos) e texto de 1-2 frases, cerca de 140 caracteres | AC 10 e limite do teste. Os 3 a 5 passos não cabem no gestor (até 16); mantemos um passo por item, mas Gerir vira um e o "Pular" fica em todos (decisão 6) |
| Contador visível "1/4" e barra já parcialmente preenchida | "Passo n de N" mais barra fina (AC 12b) |
| Mostrar o benefício primeiro, não a interface (Material, Fluent) | textos começam pelo verbo/benefício (AC 12d); boas-vindas dizem "o que você ganha" |
| Pular claro e persistente; quem pulou não vê de novo, e dá para achar depois (Android, Apple) | "Pular tutorial" em todos os passos; já vale a chave e o "Tutorial" em Conta (AD-087) |
| Instrução perto do que ela explica (Apple) | destaque do alvo, já é o driver.js; passos da conversa só no Assistente |
| NN/g: tutoriais empurrados são intrusivos e quase não melhoram o desempenho; ensinar uma ação, não a tela inteira | texto diz a primeira ação, não lista tudo; tour curto, nunca bloqueia (Esc, X, Pular) |

Esses achados mudaram o plano em três pontos: barra de progresso, benefício primeiro nos textos e "Pular" em todos os passos.

## Goals / Non-Goals

**Goals:** balão que não quebra nos três tamanhos; contador que sempre bate com o que aparece; textos úteis e curtos.

**Non-Goals:** trocar a biblioteca, mudar a chave ou o gatilho de abertura, ilustrações, tour por outras telas.

## Decisions

1. **Contador próprio, `showProgress: false`.** O texto "Passo n de N" é gerado por nós em `onPopoverRender` a partir da lista de passos cujo alvo existe **agora** (n = posição do passo atual entre os presentes; N = total dos presentes). Assim o contador usa a mesma regra de "existe no DOM" que o driver usa para pular, e deixa de depender de `steps.length`. Alternativa rejeitada: `progressText` do driver, que conta `steps.length` e salta quando ele pula um passo. Alternativa rejeitada: refiltrar e recriar o driver a cada passo (perde foco e animação).
2. **Gerir vira um passo.** `passosDo` agrupa, no celular, todos os itens de `emGerir` em um passo `menu-gerir` cujo texto lista os rótulos ("Aqui ficam Usuários, Tipos, ..."). Um alvo, um número. Alternativa rejeitada: manter um passo por item mas pular o destaque repetido (esconde a funcionalidade de cada item, e o contador continuaria andando sem o destaque mudar).
3. **Rodapé em três linhas, só CSS + um nó.** Linha 1: barra e "Passo n de N" (`flex-basis: 100%`). Linha 2: "Anterior" e "Próximo" (`flex: 1` cada, `min-height: 44px`). Linha 3: "Pular tutorial" como botão de texto (`all: unset`, sublinhado, 44 px de área). O botão fechar (X) continua, e o título ganha `padding-right: 2.75rem` para não ficar sob ele. `max-width: min(22rem, calc(100vw - 2rem))` e `max-height: calc(100dvh - 2rem)` com `overflow-y: auto` só no corpo, para 844×390. Alternativa rejeitada: tirar o X (Esc e Pular bastam): o X é o que quem toca espera, e o AD-087 o cita.
4. **Textos** por regra: título = rótulo; frase 1 diz o que a tela faz; frase 2 (opcional) diz a primeira ação; segunda pessoa, verbo no imperativo, sem "aqui você pode". Tabela abaixo. Teste de unidade valida ≤140 caracteres e ≤2 frases em todos.
5. **Chave e versão iguais** (`esclari-tutorial-1-{id}`): o dono confirmou que ninguém viu o tutorial antigo, então não há quem precise rever.
6. **Barra de progresso** de 4 px sobre o texto "Passo n de N", largura `n/N` (pesquisa acima), com `role="progressbar"`, `aria-valuenow`/`aria-valuemax`. Alternativa rejeitada: pontos (N de 16 não cabem em 360 px).

### Textos

| Passo | Título | Texto |
| --- | --- | --- |
| boas-vindas | Bem-vindo ao Esclari | Em {N} passos você vê onde fica cada coisa. Use Próximo ou as setas do teclado, e pule quando quiser. |
| assistente | Assistente | Pergunte aqui. O assistente responde só com o que a instituição publicou. |
| solicitacoes | Minhas solicitações | Veja o andamento dos seus atendimentos e responda quando a equipe pedir mais informações. |
| fila | Fila | Os chamados do seu setor chegam aqui. Abra um, toque em Assumir e responda; se não for seu, use Encaminhar. |
| chamados | Chamados | Consulte todos os chamados da instituição, com busca e filtros. |
| indicadores | Indicadores | Acompanhe quanto o assistente resolve, quanto chega e se a equipe responde no prazo. |
| artigos | Artigos | Mantenha aqui os artigos que o assistente usa como fonte das respostas. |
| documentos | Documentos | Envie os PDFs da instituição que o assistente também usa como fonte. |
| usuarios | Usuários | Cadastre a equipe e escolha o tipo de cada pessoa. |
| tipos | Tipos | Veja os tipos de usuário e as funções que cada um libera. |
| matriculas | Matrículas | Importe as matrículas dos alunos por planilha CSV. |
| cadastros | Cadastros | Defina setores, categorias, cursos, respostas prontas e os fluxos que levam cada chamado ao setor certo. |
| aparencia | Aparência | Ajuste nome, cor e logotipo da instituição no Esclari. |
| integracoes | Integrações | Conecte o Moodle e outros sistemas. |
| Gerir (celular) | Gerir | Aqui ficam {rótulos dos itens liberados, separados por vírgula}. |
| mensagem | Escreva sua pergunta | Digite aqui e aperte Enter para enviar. Shift+Enter pula uma linha. |
| anexar | Anexar arquivo | Envie uma foto ou PDF de até 10 MB junto com a pergunta. |
| atendente | Falar com atendente | Prefere uma pessoa? Peça a qualquer momento para falar com a equipe. |
| nova-conversa | Nova conversa | Comece outra conversa quando quiser. A atual não poderá ser retomada aqui. |
| pronto | Pronto | Para rever este tutorial, abra Conta › Tutorial. |

Os rótulos dos itens vêm de `itensDo`, não são digitados de novo.

## Flow

1. `useTutorial` (exists) chama `abrirTutorial(passos, aoFechar)` (exists) -> carrega driver.js (AD-087)
2. `abrirTutorial` filtra passos por alvo presente, calcula N, abre `drive()` com `showProgress: false`
3. a cada passo, `onPopoverRender` escreve "Passo n de N" (n, N recalculados pelos alvos presentes), põe "Pular tutorial" na linha 3 e foca "Próximo"
4. fechar por X, Pular, Esc, Concluir ou navegação: como no AD-087

## Impact

Só `web/src/acesso/passosDoTutorial.ts`, `web/src/acesso/tutorial.ts`, `web/src/index.css` e os testes de `web/src/acesso/`. Nada em `Autenticado.tsx`, `Assistente.tsx` ou `Anexos.tsx` (os `data-tutorial` ficam). Sem teste de arquitetura afetado (`estrutura.test.ts`).

## Relations

None - nenhuma entidade nem dado gravado.

## Surface

None - nenhuma rota, entrada ou saída de API muda; só o web.

## Landing

None - sem schema, contrato de API ou migration. A chave de `localStorage` fica igual (`esclari-tutorial-1-{id}`, AD-087). Nenhuma decisão difícil de desfazer: textos, CSS e contagem mudam por refatoração. O `AD-095` registra só a regra de contagem própria (decisão 1) e o texto-limite (140 caracteres, 2 frases), para o próximo texto novo não voltar a estourar.

## Risks / Trade-offs

- [Seletor de classe do driver.js muda numa atualização] → versão fixa 1.11.0 (AD-087); um teste de CSS-hook confere que as classes usadas existem no balão renderizado.
- [Boas-vindas com N diferente do total real se um alvo sumir antes da abertura] → N é calculado depois do filtro de alvos presentes, no mesmo instante em que o driver abre.
- [Texto de 140 caracteres ainda longo em 360 px] → conferido a olho em 360×780 (tarefa 3.2), com screenshot na verificação.
