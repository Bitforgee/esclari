# Design: editor de fluxos minimalista

## Context

Estado do código, lido em 07/12. A motivação está em proposal.md, seção Why.

- **Editor.** `web/src/administracao/fluxos/EdicaoDoFluxo.tsx` monta a Trilha, a `BarraDoEditor` e a `AreaDoRascunho`. A área desenha a `ListaDeCaminhos`: um `CartaoDoCaminho` por caminho, sempre aberto, com `EditorDeCondicoes` (uma `Marca` por valor) e `ListaDeEtapas` (um `fieldset` por etapa, com setas e lixeira). Embaixo vem o `Simulador`.
- **Estado.** O estado da edição é `Caminhos` (de `caminhos.ts`, só funções puras), com `editar(f)`. `useBlocker` cuida de "Sair sem salvar?" (AD-047). Ctrl/⌘+S salva.
- **Simulação.** `useSimulador` chama `POST /api/admin/fluxos/{id}/simular` com `versao` `RASCUNHO` ou `VIGENTE`. Com alteração não salva, `versaoParaSimular` devolve `null` e o botão fica desligado.
- **API.** `SimularFluxoHandler` usa `RoteamentoDeFluxo.Caminho`, `Situacao` e `Proximo`, o mesmo cálculo do roteamento real. A resposta traz `etapas`, `inicial` e `caminho {ordem, padrao}`. `SalvarRascunho.Dados()` converte o corpo em `CaminhoFluxo.Dados[]`, e `Fluxo.Validar` valida.
- **UI.** `web/src/ui/` já tem `sheet`, `popover`, `dialog`, `dropdown-menu`, `native-select` e `use-mobile`. Não tem `command`, e o pacote `cmdk` não está instalado.
- **Protótipo aprovado:** telas `min-*` de `prototipo-fluxos.html`, gerado no scratchpad da sessão de 07/12. Não está versionado. As capturas de referência entram como anexo na fase de tarefas, se o dono quiser.

## Goals / Non-Goals

**Goals:**
- Ler o fluxo inteiro sem rolar no caso típico: até 6 caminhos em uma tela de 1440×900.
- Editar um caminho por vez, com o resto da lista visível ao lado (computador) ou a um toque (celular).
- Testar sem salvar e ver o resultado na lista, com o porquê de cada caminho.
- Usar só componentes e padrões que o app já tem. Nenhuma dependência nova.

**Non-Goals:**
- Canvas, diagrama ou arrastar e soltar (AD-097 continua; o canvas vertical foi prototipado e rejeitado em 07/12).
- Mudar o diálogo "Novo fluxo" ou a aba Fluxos.
- Mudar o roteamento real, o schema, as migrations ou `PUT /rascunho`.
- Salvar sozinho (autosave): rejeitado no AD-047 porque muda quando "Publicar" liga.

## Decisions

### D1. Linha-resumo + painel lateral (padrão "lista de regras")
A lista é um `ul` com um `li` por caminho. Cada linha é um botão com nome acessível "Caminho N: <frase>", e tocar nela abre o `Sheet` (`side="right"`, 440 px). Abaixo de 768 px (`use-mobile`), o mesmo `Sheet` ocupa a tela inteira. É o padrão das regras de proteção de branch do GitHub, das regras do Stripe e do "full-screen dialog" do Material para formulário no celular.

O painel edita uma cópia local do caminho. "Concluir" aplica a cópia em `Caminhos` via `editar`. Fechar sem concluir pergunta "Descartar as alterações deste caminho?" se houver diferença. Assim, `alterado` e o bloqueio de saída continuam valendo para a página.

Alternativas rejeitadas:
- **Cartões que abrem na própria lista (acordeão).** A lista "pula" ao abrir, e no celular o formulário fica espremido.
- **Canvas vertical automático.** Prototipado. Com 8 a 10 caminhos precisa de rolagem lateral ou zoom, e a ordem da esquerda para a direita é menos óbvia que de cima para baixo.

### D2. Escolha múltipla pesquisável sem `cmdk`
É um componente `EscolhaMultipla` na fatia, feito com `Popover`: um gatilho que mostra os valores escolhidos separados por vírgula e a contagem, e por dentro um `input type="search"` e uma lista `role="listbox" aria-multiselectable="true"` de `role="option"` com `aria-selected`. Setas movem o foco, Enter e espaço marcam, Esc fecha.

A busca normaliza acentos e caixa (`normalize('NFD')` sem marcas, `toLocaleLowerCase('pt-BR')`). O mesmo componente serve a semestre, turno e modalidade. A busca só aparece com mais de 8 opções: semestre, com 12, tem busca; turno e modalidade não.

Alternativa rejeitada: **adicionar `cmdk` + shadcn `command`.** É dependência nova para um único uso, e a regra de `web/src/ui/` (só ele importa bibliotecas de UI) obrigaria a passar o componente por lá.

### D3. Prazo como lista com "Personalizado…"
É um `NativeSelect` com as opções "Sem prazo", "24 h", "48 h", "72 h" e "Personalizado…". "Personalizado…" mostra um `Input` numérico de 1 a 720 ao lado. Um prazo salvo que não é 24, 48 nem 72 abre já em "Personalizado…" com o valor. A última etapa não mostra o prazo (regra que já existe).

### D4. Ações no menu "⋯" com os mesmos nomes acessíveis
O `DropdownMenu` da linha tem "Mover para cima", "Mover para baixo" e "Remover caminho". O da etapa tem "Mover etapa para cima", "Mover etapa para baixo" e "Remover etapa". Os rótulos acessíveis dos gatilhos são "Ações do caminho N" e "Ações da etapa N". O anúncio em `aria-live` ("Caminho movido para a posição N") continua.

### D5. Testar sobre a edição: versão `EDICAO` no `/simular`
O web manda `versao: "EDICAO"` e `caminhos` no mesmo formato de `PUT /rascunho`. O handler converte com o mesmo mapeamento de `SalvarRascunho.Dados()` (extraído para um método estático usado pelos dois, por ser o segundo uso), valida com `Fluxo.Validar` e monta uma `VersaoFluxo` em memória, sem `Add` no `DbContext`, para rodar o mesmo cálculo.

Com alteração na tela, o web testa sempre `EDICAO`. Sem alteração, testa `RASCUNHO` se houver rascunho, senão `VIGENTE`.

Alternativas rejeitadas:
- **Salvar o rascunho antes de testar.** É autosave disfarçado (AD-047) e liga o "Publicar" sem o gestor pedir.
- **Simular no navegador.** Duplicaria `RoteamentoDeFluxo`. Coordenação, liderança e setor ativo dependem de dados do servidor, e a spec exige "o mesmo cálculo do roteamento real".

### D6. Resultado por caminho na resposta
`RoteamentoDeFluxo` ganha uma função pura `AtributoQueFalha(CaminhoFluxo, Aluno) : string?`. Ela devolve o primeiro atributo, na ordem curso, semestre, turno, modalidade, cujo valor do aluno é nulo ou não está entre os marcados. `Casa` passa a ser `AtributoQueFalha(...) is null`, com um cálculo só.

A resposta ganha a lista `caminhos`, com um item por caminho até o que vale, inclusive. A frase ("o curso é Enfermagem", "a matrícula não tem turno") é montada no web a partir do atributo e do aluno testado, que o web já conhece. Assim a API não carrega texto de interface.

### D7. Ctrl/⌘+S não salva com o painel aberto
O painel edita uma cópia que só entra na lista no "Concluir". Salvar com ele aberto gravaria a lista sem o que está na tela e diria "Rascunho salvo.". O atalho não faz nada até o painel fechar (decisão aceita pelo usuário em 07/12/2026, depois do achado W-1 da verificação).

Alternativas rejeitadas:
- **Aplicar o painel e salvar.** Grava sem o "Concluir".
- **Avisar para concluir antes.** Pede texto novo na tela para um caso raro.

### D8. Só vale a resposta do último pedido de um diálogo ainda aberto
Cada envio do teste recebe um número. Fechar o diálogo, sair do teste ou editar um caminho avança o número, e a resposta com número antigo é descartada. Assim uma resposta atrasada não reativa o teste, não fecha o diálogo reaberto nem troca o resultado novo (decisão tomada em 07/12/2026 pela opção recomendada, a pedido do usuário, depois do achado N-2 da verificação).

Alternativa rejeitada: mostrar o resultado mesmo com o diálogo fechado. O gestor fechou para desistir, e a faixa apareceria sozinha mais tarde.

### D9. O rodapé fixo reserva o próprio espaço
Enquanto o rodapé com "Salvar rascunho" e "Publicar" está fixo, a raiz do documento guarda em `--base-ocupada` a altura da barra de abas somada à do rodapé. Os avisos (`Toaster`) sobem essa altura e o `scroll-padding-bottom` a considera, para o foco do teclado não parar atrás do rodapé. Fora dessa tela a variável não existe e nada muda.

### D10. Publicar e descartar não somem com edição feita durante o envio
Quando a resposta chega e há algo editado depois do clique (caminho concluído ou painel alterado), a volta à lista passa pelo "Sair sem salvar?" de sempre. Sem edição, sai direto, como antes (a pedido do usuário, em 07/12/2026, depois do achado S-10 da verificação).

Se o gestor escolhe "Continuar editando", o editor já não conta com rascunho no servidor: depois de publicar, "Testar" usa a versão vigente; depois de descartar, o que está na tela fica como alteração não salva.

Alternativa rejeitada: travar o editor durante o envio. Muda a tela por um caso que só aparece com rede lenta.

## Landing

Contrato de `POST /api/admin/fluxos/{id}/simular`.

**Entrada (literal):**
```json
{ "versao": "EDICAO", "cursoId": 7, "semestre": 2, "turno": null, "modalidade": "PRESENCIAL",
  "caminhos": [ { "condicoes": [ { "atributo": "CURSO", "valores": ["7", "9"] } ],
                  "etapas": [ { "destino": "COORDENACAO_CURSO", "setorId": null, "prazoHoras": 48 },
                              { "destino": "SETOR", "setorId": 3, "prazoHoras": null } ] },
                { "condicoes": [], "etapas": [ { "destino": "SETOR", "setorId": 3, "prazoHoras": null } ] } ] }
```
- `caminhos` é obrigatório só com `EDICAO`. Com `RASCUNHO` ou `VIGENTE`, é ignorado.
- Com `EDICAO` e `caminhos` inválidos: 400 com a mesma mensagem de `PUT /rascunho` e `campo = "caminhos"`.
- `versao` fora de `RASCUNHO`, `VIGENTE` e `EDICAO`: 400 "A versão deve ser RASCUNHO, VIGENTE ou EDICAO." (`campo = "versao"`).

**Saída (literal, 200):**
```json
{ "etapas": [ { "ordem": 1, "destino": "LIDERANCA_SEMESTRE", "setor": null, "situacao": "NAO_RESOLVIDA", "motivo": "Sem liderança disponível" },
              { "ordem": 2, "destino": "COORDENACAO_CURSO", "setor": "Coordenação de Enfermagem", "situacao": "RESOLVIDA", "motivo": null } ],
  "inicial": "Coordenação de Enfermagem",
  "caminho": { "ordem": 3, "padrao": false },
  "caminhos": [ { "ordem": 1, "casa": false, "falhou": "CURSO" },
                { "ordem": 2, "casa": false, "falhou": "MODALIDADE" },
                { "ordem": 3, "casa": true, "falhou": null } ] }
```
- `etapas`, `inicial` e `caminho` não mudam (quem já usa não quebra).
- `caminhos` vem em ordem e para no caminho que vale. Quando vale o padrão, o último item é `{ "ordem": N, "casa": true, "falhou": null }`, e os anteriores trazem `falhou`.

Alternativas rejeitadas:
- **Rota nova `POST /fluxos/{id}/testar`.** Duplicaria a validação do aluno e a montagem da resposta. A diferença é só a origem da versão.
- **`motivo` em texto pronto por caminho.** Põe texto de interface na API e impede o web de citar o valor do aluno com o nome do curso.
- **Devolver todos os caminhos, inclusive os de baixo do que vale.** Para os de baixo, "não avaliado" e "não casa" se confundem. A tela diz "não chega aqui" sem precisar de dado.

Nenhuma mudança de schema nem migration.

## Risks / Trade-offs

- [Os testes de tela atuais procuram `fieldset` "Caminho N" e botões soltos "Mover caminho N para cima"] → as asserções são reescritas para os novos papéis (linha, painel, menu), sem enfraquecer nenhuma. Cada cenário da spec continua com teste.
- [Cópia local no painel pode divergir se a página mudar por baixo] → só um painel aberto por vez e a lista fica inerte enquanto ele está aberto (`Sheet` modal).
- [O `NativeSelect` de prazo não mostra o valor personalizado na lista de opções] → a opção "Personalizado…" passa a exibir "Personalizado (36 h)" quando o valor está ativo.
- [`EDICAO` aceita carga arbitrária do gestor] → a mesma validação e os mesmos limites de `PUT /rascunho` (10 caminhos, 5 etapas). A rota continua restrita à gestão de cadastros.
- [Busca sem `cmdk` pode ter falhas de teclado] → testes de teclado para setas, Enter, espaço e Esc no `EscolhaMultipla`, e conferência no navegador (MCP `playwright`) antes de dizer "pronto".

## Migration Plan

Não há dados nem migration. A API e o web sobem juntos (mesmo build, `wwwroot`). Para voltar atrás, basta reverter os commits. O contrato antigo de `/simular` continua aceito.

## Open Questions

- Anexar as capturas do protótipo à change (`openspec/changes/editor-de-fluxos-minimalista/prototipo/`) ou deixar só a descrição: não muda specs nem tarefas.
