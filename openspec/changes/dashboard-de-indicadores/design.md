# Design

## Context

Motivação em `proposal.md`. O que condiciona o desenho:

- A tela é `web/src/indicadores/Indicadores.tsx` (283 linhas), com duas leituras do período (`/api/indicadores` e `/detalhe`) e duas do período anterior. Os gráficos são SVG e HTML próprios (`Figura`, `Series`, `Desfechos`, `Fila`, `Prazos`).
- `/api/indicadores` alimenta também o MCP `ver_indicadores` e não pode mudar (AD-055, AD-060). `/detalhe` só é usado pela web e aceita acréscimos.
- As duas rotas já aceitam `setorId`. Com setor, ou para atendente, tudo o que vem de conversas é `null`.
- `GET /api/chamados/filtros?escopo=` já devolve os setores visíveis: `todos` exige `chamados.ver_todos`, e `fila` exige `fila.atender`. Não é preciso rota nova para o filtro.
- A meta de prazo existe em horas (24 h e 120 h, AD-068). Não existe meta em percentual.
- `telaInicial` (`web/src/sessao.ts`) escolhe a primeira função de uma lista em que `fila.atender` vem antes de `indicadores.ver`. O Atendente também tem `indicadores.ver`, então trocar a ordem da lista o tiraria da Fila.
- Só liderança recebe 403 nos indicadores (`SoLideranca`). Isso depende dos setores vinculados, e não só das funções; a web não tem como saber.

## Goals / Non-Goals

**Goals:**
- Responder "está tudo bem?" na primeira tela, sem rolar em 1440×900.
- Cada medida aparece em uma aba só. Exceção: o percentual dentro da meta, que a aba Equipe compara com o período anterior.
- Trocar de aba sem nova consulta.

**Non-Goals:**
- Filtro cruzado entre gráficos, painel montável, exportação, tempo real.
- Otimizar `LeitorIndicadores`, que lê os chamados da instituição inteira (ver Riscos).

## Flow

1. Login, ou `GET /auth/me`, devolve `permissoes` e `soLideranca`. `telaInicial` decide o destino.
2. Indicadores lê `de`, `ate`, `setor` e `aba` da URL e dispara as quatro leituras de hoje, agora com `setorId` quando há setor.
3. A aba escolhida desenha os cartões a partir dessas leituras. Trocar de aba só muda `aba` na URL.
4. "Consultar" aplica período e setor juntos e regrava a URL, preservando `aba`.

## Landing

Só acréscimos em respostas JSON. Sem migration.

`GET /api/indicadores/detalhe`, dois campos no fim do objeto:

```json
{
  "porIdade": { "ate1Dia": 4, "de2a3Dias": 2, "de4a7Dias": 1, "maisDe7Dias": 3 },
  "porDiaEHora": [{ "diaDaSemana": 1, "hora": 8, "chamados": 12 }]
}
```

- `diaDaSemana`: 1 = segunda a 7 = domingo. `hora`: 0 a 23, no fuso da instituição. Só entram horas com chamados, em ordem de dia e hora.
- Entrada e status iguais aos de hoje: 200; 400 para período ou setor inválido; 401; 403 sem a função, setor alheio ou só liderança.
- *Alternativas rejeitadas:* campos em `/api/indicadores` (mudaria o MCP); rota nova (repetiria a mesma leitura); matriz 7×24 com zeros (168 valores quase todos vazios); blocos de 2 h já na API (prenderia o contrato ao desenho da tela).

`GET /api/auth/me`, `POST /api/auth/login` e a resposta do código de 2 etapas, um campo no fim:

```json
{ "soLideranca": false }
```

- *Alternativas rejeitadas:* tirar `indicadores.ver` de `permissoes` (mudaria menu e autorização percebida, AD-076); a web redirecionar depois do 403 (pisca uma tela de erro e esconde o motivo de quem clicou no menu); a API devolver a tela de entrada (leva navegação da web para o contrato).

## Decisions

**1. Regra do gestor por função, e não pelo tipo.** `telaInicial` devolve `indicadores` quando há `chamados.ver_todos` e `indicadores.ver`, não há `assistente.usar` e `soLideranca` é falso. Só depois olha a lista atual. Cobre tipos como "Coordenador de curso" sem expor o tipo de sistema. *Rejeitados:* só o tipo `GESTOR`; todos com `indicadores.ver` (opções descartadas pelo dono em 09/12).

**2. Abas em vez de uma página longa.** Usa `ui/tabs` na horizontal a partir de 768 px de conteúdo e `NativeSelect` "Seção" abaixo disso, como em Cadastros e Integrações. *Rejeitados:* página única com tudo; remover medidas.

**3. Cartões com `ui/card`.** Borda e fundo `--card`, raio do projeto, 12 px de espaço interno e entre cartões. Emenda o AD-037 só nesta tela: aqui o cartão separa visões independentes, que é o que faz a tela se ler como dashboard.

**4. Bullet graph em horas.** A barra vai de 0 à mediana, uma faixa mais clara vai até o percentil 90 e um traço marca a meta. A faixa é `--grafico-1` a 35% com `--card`, abaixo de 3:1 de propósito: o valor dela está escrito logo abaixo. `contraste.test.ts` hoje fixa os tokens de `Prazos.tsx` e ganha `--card` e `--foreground`. Escala de cada linha: de 0 a 110% do maior valor entre meta e percentil 90. O percentual dentro da meta fica em texto. *Rejeitado:* medidor, que exigiria uma meta percentual que o produto não tem e ocupa mais espaço.

**5. Mapa de calor com total do período, em 7 linhas × 12 colunas.** Vinte e quatro colunas não cabem legíveis num cartão de um terço da tela nem no celular. Cinco níveis: zero em `--muted` e quatro misturas de `--grafico-1` com `--card` (45, 65, 85 e 100%), pelo quarto do valor máximo. Os percentuais saíram de 25, 50, 75 e 100 porque, no tema Escuro e no Preto, o nível 1 ficava a menos de 0,04 de luminosidade do zero (0,020 e 0,013); com 45, 65, 85 e 100 a menor diferença entre vizinhos é 0,057 no Claro, 0,051 no Escuro e 0,044 no Preto (exigência da tarefa 5.7). *Rejeitado:* média por dia da semana, mais difícil de conferir com a lista de chamados.

**6. Fila por idade conta só quem espera a equipe.** Mesma regra de `maisAntigoDias`: estados `ABERTO` e `EM_ATENDIMENTO`, em dias completos. Assim o texto e a coluna do mesmo cartão nunca se contradizem. Por isso a soma pode ser menor que "Chamados abertos agora", que inclui os que aguardam o aluno e os resolvidos. O cartão traz "O mais antigo espera há N dias" e a nota "Sem contar os que aguardam o aluno."

**7. Cálculo novo em arquivo próprio.** `Indicadores/DistribuicaoDosChamados.cs` tem as duas funções puras, chamadas por `CalculoDetalhe.Calcular`. Mantém o CA1502 abaixo de 10.

**8. Sem biblioteca de gráficos.** Continua o AD-060. Os componentes `Quadro`, `useAtivo`, `BarraEmpilhada` e `VerTabela` evoluem: leitura também com `pointermove`, e tabela no lugar do gráfico.

**9. O ranking continua em `TabelaRanking`.** Já é uma barra ordenada dentro de uma tabela acessível. `interface.test.ts` exige `useReactTable` em `Indicadores.tsx` e proíbe `indicadores/Grafico.tsx`; os dois continuam assim.

## Arranjo da Visão geral (1440×900)

`prototipo.html`, nesta pasta, mostra o arranjo com os tokens do projeto e dados fictícios. Abra no navegador; "Tema" alterna claro e escuro. Medido no Chromium no pior caso (cinco categorias, textos que quebram linha):

| Janela | Fim dos números-chave | Fim da 1ª fileira | Fim da 2ª fileira | Rolagem |
|---|---|---|---|---|
| 1440×900 | 267 px | 521 px | 783 px | nenhuma |
| 1280×800 | 307 px | 577 px | 839 px | 63 px |
| 360×780 | uma coluna | | 2.335 px | só vertical |

O protótipo orienta o arranjo. Os textos e valores que valem são os da spec.

```
[Visão geral][Assistente][Equipe][Conhecimento]   De [__] Até [__] Setor [__] (Consultar)
┌─────────┬─────────┬───────────┬───────────┬───────────┐
│Indicador│Conversas│ Abertos   │ Em atraso │ Resolvidos│  números-chave
│principal│         │ agora     │ agora     │           │
├─────────┴──────┬──┴───────────┴──┬────────┴───────────┤
│ Abertos ×      │ Desfechos das   │ Prazos da equipe   │
│ resolvidos     │ conversas       │ (marca na meta)    │
├────────────────┼─────────────────┼────────────────────┤
│ Esperando a    │ Chamados por    │ Categorias com     │
│ equipe, idade  │ dia e hora      │ mais chamados      │
└────────────────┴─────────────────┴────────────────────┘
```

- Abas e filtros dividem a mesma linha quando cabem; senão, as abas ficam em cima.
- 3 colunas a partir de 896 px de conteúdo, 2 a partir de 768 px e 1 abaixo disso.
- Sem dados de conversas, "Abertos × resolvidos" ocupa duas colunas e a grade fecha sem buraco.
- A área de linhas e colunas tem 160 px de altura até 896 px de conteúdo. Acima disso, tem 96 px (era 112 px no protótipo; ver "Densidade medida" abaixo).
- Acima de 896 px de conteúdo, a 1ª coluna das duas fileiras de gráficos é 1,25 vez mais larga que as outras (`1.25fr 1fr 1fr`), para que o título longo e o botão "Ver como tabela" caibam na mesma linha.
- O número do "Indicador principal" continua em Source Serif 4 de 40 px (AD-034). Os outros têm 24 px.

### Densidade medida (tarefa 6.1)

A implementação com a API simulada no pior caso passou de 1.008 px de altura em 1440×900 (108 px a mais que a janela). O dono do projeto escolheu compactar a densidade em vez de afrouxar o critério. Ajustes, sem mudar conteúdo nem texto de spec:

- cartões de número com `py-2` (eram `p-3`), botão "Ver chamados em atraso" em `text-xs` e de uma linha;
- linhas do ranking de `py-1`, barra de 4 px, cabeçalho de 32 px;
- legenda de "Prazos da equipe" em `text-xs` e dica encurtada para "O traço marca a meta. A faixa vai até 9 em 10.";
- mapa de calor com células de 12 px e vãos de 4 px; `figure` dos gráficos com vão de 4 px;
- gráficos de linhas e colunas com 96 px acima de 896 px de conteúdo.

Resultado medido (Chromium, `web/e2e/dashboard.spec.ts`): números-chave 152 px, 1ª fileira 266 px, 2ª fileira 261 px, página com 874 px de conteúdo em 1440×900.

## Impact

| Área | Arquivos |
|---|---|
| API, indicadores | `CalculoDetalhe.cs`, `DistribuicaoDosChamados.cs` (novo) |
| API, acesso | `Eu.cs`, `Login.cs`, `CodigoDeEntrada.cs` |
| Web, entrada | `sessao.ts`, `api.ts` (`Me`), chamadas de `telaInicial` em `Acesso.tsx`, `Autenticado.tsx` e `Gerir.tsx` |
| Web, painel | `indicadores/*`, `index.css` (tons do mapa de calor) |
| Simulações | `web/src/test/util.tsx`, `web/e2e/simulada.ts` |

## Relations

- `Acesso` passa a usar `SoLideranca`, que já é compartilhado na raiz da API (`EquipeDeSetor.cs`). Nenhum par novo entre fatias.
- A web de Indicadores passa a ler `/api/chamados/filtros`, rota existente de `Chamados`.

## Referências

Pesquisa de 09/12. Cada linha diz o que foi aproveitado.

- [Microsoft Learn, dicas de design de dashboards do Power BI](https://learn.microsoft.com/en-us/power-bi/create-reports/service-dashboards-design-tips): uma tela sem rolagem, o mais importante no canto superior esquerdo, cartões para números-chave; evitar 3D e preferir barras a pizza, rosca e medidor.
- [FT Visual Vocabulary](https://github.com/Financial-Times/chart-doctor/blob/main/visual-vocabulary/README.md): linha para série no tempo, barra ordenada para ranking, coluna sempre a partir de zero, mapa de calor para padrão entre duas categorias, com a ressalva de que mostra mal diferenças finas (daí o pico em texto e a tabela).
- [Metabase, Support Overview](https://www.metabase.com/dashboards/support-overview): criados × resolvidos, fila por idade, mediana e percentil 90 em vez de média.
- [Geckoboard, dashboards de helpdesk](https://www.geckoboard.com/dashboard-examples/support/helpdesk-dashboard/): SLA e chamados que estouraram o prazo em destaque para o gestor.
- [Klipfolio, painel de suporte](https://www.klipfolio.com/dashboards/saas/support-dashboard): volume por dia para planejar a escala.
- Vistas só no resumo da busca, sem leitura da página: [Freshdesk, volume por dia e hora](https://support.freshdesk.com/support/solutions/articles/240744-ticket-volume-trends-report), [Bruin, fila por idade](https://getbruin.com/use-cases/dashboards/ticket-backlog-aging-report/) e [Wikipedia, bullet graph](https://en.wikipedia.org/wiki/Bullet_graph).

## Risks / Trade-offs

- [Todo login de gestor passa a fazer 4 leituras que carregam os chamados da instituição inteira] → nenhuma leitura a mais por aba, e as do período anterior continuam sem bloquear a tela. Se pesar em produção, a otimização de `LeitorIndicadores` vira outra change.
- [Períodos curtos têm mais de um dia da semana que de outro, e o total do mapa favorece esses dias] → o cartão diz "no período"; a tabela mostra os números.
- [Só 1440×900 cabe inteiro; em 1280×800 a segunda fileira exige rolagem] → os números-chave e a primeira fileira, que respondem "está tudo bem?", ficam sempre visíveis.
- [Muitos testes fixam a tela atual] → trocar a asserção antiga pela do requisito novo, nunca apagar sem substituta. A tarefa 1.2 registra antes o que já falha na base.
- [Testes com `ADMINISTRADOR` simulado não têm `fila.atender` e não pegariam o gestor real] → a tarefa 3.1 usa as 11 funções reais.

## Migration Plan

Sem migration. A API sobe com campos aditivos antes ou junto da web. Reverter é voltar os commits.
