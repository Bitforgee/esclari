# E2E depois da mudança (tarefa 6.3)

Container reconstruído com `docker compose up -d --build` no commit `589e6bf`. Comando da tarefa 1.2, com 4 workers para ganhar tempo (a base usou 1):

```
cd web && npx playwright test $(ls e2e/*.spec.ts | grep -v -- -real) --workers=4
```

## 1ª rodada, suíte inteira

`378 passed`, `8 failed` em 5,6 min.

| Falha | Base | Situação |
|---|---|---|
| `anexos.spec.ts:64` | estável na base | igual |
| `anexos.spec.ts:128` | estável na base | igual |
| `identidade.spec.ts:965` (Planilha, 7 colunas; era :974) | estável na base | igual |
| `ux.spec.ts:975` | estável na base | igual |
| `ux.spec.ts:1067` | estável na base | igual |
| `ux.spec.ts:1202` (h1 "Instituições" de 28 px a 390) | estável na base | igual, mesma mensagem; a varredura de Indicadores agora passa |
| `plataforma.spec.ts:36` › Raiz | **passava** | regressão do `simulada.ts` (ver abaixo) |
| `arranjo.spec.ts:990` › sem rolagem horizontal (5 min) | **passava** | instável: passou sozinho; mesma causa do item acima |

## Regressão achada e corrigida

O passo "Raiz" de `Telas` em `e2e/simulada.ts` tinha ganhado `await p.getByRole('button', { name: 'Entrar' }).waitFor()`. Em `plataforma.spec.ts` não há sessão e o botão nunca aparece, então o teste estourava os 30 s. O passo agora usa `p.addInitScript(() => localStorage.removeItem('esclari-instituicao'))` antes do `goto('/')`: remove a corrida em que o app regravava a chave depois de ela ser limpa, e não depende de nenhum botão.

## Rodada depois da correção

Os 8 specs que usam `Telas` ou `varrer` (`arranjo`, `casca`, `celular`, `dashboard`, `identidade`, `interface-marca`, `plataforma`, `ux`), 4 workers: `230 passed`, `4 failed`. As 4 são `identidade.spec.ts:965`, `ux.spec.ts:975`, `ux.spec.ts:1067` e `ux.spec.ts:1202`, todas estáveis na base.

## Comparação com `base.md`

Dos 13 que falhavam de forma estável na base:
- passam agora (substituídos ou corrigidos pela mudança): `arranjo:227`, `identidade` 721, 744, 786, 814 e 1199, `ux:115`;
- continuam falhando, sem relação com Indicadores: `anexos` ×2, `identidade` Planilha, `ux:975`, `ux:1067`, `ux:1202`.

Nenhum teste que passava na base falha agora.

## Rodada final (commit `f4ae30f`, container reconstruído)

Mesmo comando, 4 workers: `381 passed`, `6 failed` em 1,6 min. As 6 são exatamente as estáveis da base: `anexos:64`, `anexos:128`, `identidade:965`, `ux:975`, `ux:1067`, `ux:1202`. Nenhuma instável (`arranjo:990` passou). Entrou `dashboard.spec` › "o mouse no centro de cada ponto das duas séries lê o próprio dia" (a falha D1 da verificação), que fica vermelho sem a correção (`01/11` lido como `02/11`).
