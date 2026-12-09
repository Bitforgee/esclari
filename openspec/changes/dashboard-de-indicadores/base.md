# Base dos testes e2e simulados

Base: `39b9d70` (código; a árvore tinha só esta pasta de change sem commit). Antes de rodar, `docker compose up -d --build` e `npm --prefix web run e2e:preparar` (instituições `demo` e `e2e` já existiam).

Comando (da tarefa 1.2), em `web/`:

```
npx playwright test $(ls e2e/*.spec.ts | grep -v -- -real)
```

## 1ª rodada, suíte inteira

Saída final: `14 failed`, `355 passed (13.7m)`. Nessa rodada eu rodava a suíte da API ao mesmo tempo, o que pode ter pesado em algum teste.

## 2ª rodada, só os 14 que falharam (`npx playwright test --last-failed`, máquina quieta)

Saída final: `13 failed`, `1 passed (5.4m)`.

Falham de forma estável na base (13):

| Arquivo | Teste |
|---|---|
| `anexos.spec.ts:64` | aluno novo envia um PDF anexo e baixa os mesmos bytes do MinIO |
| `anexos.spec.ts:128` | aluno anexa foto na conversa e a equipe baixa no chamado |
| `arranjo.spec.ts:227` | Indicadores › arranjo Indicadores (30 s) |
| `identidade.spec.ts:721` | Indicador principal em serifa de 40 px com a variação ao lado (30 s) |
| `identidade.spec.ts:744` | 3 destaques em faixa de 3 colunas sem caixa |
| `identidade.spec.ts:786` | 9 métricas em lista de rótulo e valor sem caixa |
| `identidade.spec.ts:814` | gráficos sem cartão com o título |
| `identidade.spec.ts:974` | Planilha mostra as 7 colunas numa linha |
| `identidade.spec.ts:1199` | variação abaixo do número a 360 |
| `ux.spec.ts:115` | S1 toque, campos e contraste › alvos de 44 px com ponteiro grosso a 1024 (4,0 min) |
| `ux.spec.ts:975` | S5 diálogos e administração › diálogos de formulário em tela inteira abaixo de 768: Usuários Novo |
| `ux.spec.ts:1067` | S5 › Baixar modelo baixa o CSV com o cabeçalho |
| `ux.spec.ts:1202` | S6 varreduras › no máximo 4 tamanhos de texto por tela (28 px em h1 "Instituições" a 390) |

Instável (1): `ux.spec.ts:99` (alvos de 44 px abaixo de 768 em todas as telas) falhou por tempo (4,0 min) na 1ª rodada, com a máquina ocupada, e passou em 1,9 s na 2ª.

Regra da tarefa 6.3: nenhum teste que passava aqui pode falhar depois. Os 13 estáveis e o instável não contam; os de Indicadores (`arranjo` e `identidade`) são os que a mudança substitui.
