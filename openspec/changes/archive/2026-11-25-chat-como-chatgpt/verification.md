# chat-como-chatgpt verification

**Verdict**: FAIL
**Profile**: ui
**Diff range**: 552bc05..7d24b32 (provas rodadas no HEAD 1ef9ad5)
**Round**: 1 - full
**Verifier**: independent sub-agent (author != verifier)

Achado de formato: o `checks.md` não segue o formato da skill (sem `Profile:`, sem `## Coverage`, sem `## Swept`, checks numa tabela). Os checks aprovados não foram editados; foram verificados como estão. O perfil `ui` foi declarado aqui porque a feature tem tela, e a Coverage abaixo foi recalculada a partir do plano.

## Binding sources

| Source | Opened | Contradiction | Uncovered |
| --- | --- | --- | --- |
| `plan.md` Criteria AC 1-41 | yes - `.specs/features/chat-como-chatgpt/plan.md` | AC 16 e a Assumption "placeholder" pedem o literal "Pergunte sobre a sua instituição"; o código tem "Pergunte sobre a sua instituição…" (`web/src/assistente/Assistente.tsx:314`, afirmado em `web/src/assistente/textos.test.tsx:81`). O desvio está declarado no `checks.md` mas nenhum AD registra a decisão do dono | AC 12 e AC 20 não estão em nenhum check |
| `plan.md` Landing door 2 | yes | o formato literal diz `web/src/atalhos.ts`; o código e o C12 usam `web/src/atalhos.tsx` (o arquivo exporta o diálogo em JSX). Desvio pequeno, mas é o literal de uma one-way door | - |
| `plan.md` Landing doors 1, 3, 4 | yes | none | door 4: `rounded-3xl`, `Plus` à esquerda, `size-11`, 8 px de folga sem asserção; door 3: tela cheia abaixo de 768 px e 44 px sem asserção |
| guideline C15 de placeholders | yes - `web/src/guidelinesCampos.test.tsx:253-258` (`expect(placeholder).toMatch(/…$/)`) | contradiz o AC 16 do plano; o build seguiu o C15. Precisa de decisão do dono: mudar o plano (AD) ou mudar o C15 do assistente | - |
| AD-083 e AD-045 (`.specs/STATE.md:90`, `:51`) | yes | none - AD-083 substitui a caixa do AD-045 e mantém os botões de ação na linha de cima | - |
| `AGENTS.md` (44 px de toque, celular primeiro) | yes | none | alvos de 44 px e as linhas de celular só têm prova e2e, que não existe |

## Checks

| Check | Claim | Proof run | Evidence | Result |
| --- | --- | --- | --- | --- |
| C1 | "Nova conversa" só aparece com mensagens | `npm --prefix web test -- src/assistente/novaConversa ...` exit 0 (89 passed, 9 files) | `web/src/assistente/novaConversa.test.tsx:30` `expect(botoes()).toHaveLength(0)` e `:34` `toHaveLength(1)` | PASS |
| C2 | encerrada mostra o botão abaixo do aviso e recomeça sem diálogo e sem gravação | idem | `novaConversa.test.tsx:71` `toHaveLength(2)`, `:77` sem dialog, `:78` nenhuma chamada nova além de GET. Variante "cartão de solicitação transferida" (AC 3) sem teste | PASS |
| C3 | diálogo, "Voltar à conversa" mantém, confirmar volta às boas-vindas, foca e reabre `POST /api/conversas` | idem | `novaConversa.test.tsx:42-47` (título, texto, mantém a mensagem), `:57-60` (boas-vindas, campo vazio, foco), `:62` URLs `['/api/conversas', '/api/conversas']`. AC 10 (3 anexos liberados de novo) sem asserção | PASS |
| C4 | resposta de envio pendente não aparece na conversa nova | idem | `novaConversa.test.tsx:110-111`; falha F1 morta | PASS |
| C5 | "Assistente" no menu recomeça a terminada e mantém a em andamento | idem | `novaConversa.test.tsx:88` (mantém) e `:95` (boas-vindas) | PASS |
| C6 | caixa `rounded-3xl`, "+" à esquerda, seta redonda "Enviar" com `Spinner` pendente, placeholder novo | idem (`icones`, `compositor`, `textos`) | só a seta e o placeholder têm asserção: `web/src/assistente/icones.test.tsx:11` `toHaveClass('lucide-arrow-up')`, `textos.test.tsx:81`. `rounded-3xl`, `Plus`, forma redonda e `Spinner` não têm asserção em nenhum teste (`rg` vazio); `compositor.test.tsx` não mudou no diff. Falha F3 (Spinner removido) sobreviveu | FAIL |
| C7 | "Falar com atendente" e "Encerrar conversa" continuam acima da caixa | idem (`assistente.test`) | `web/src/assistente/assistente.test.tsx:110` `toEqual(['Nova conversa', 'Falar com atendente', 'Encerrar conversa'])`. Prova a presença e a ordem; a posição acima da caixa só por leitura (`Assistente.tsx:290-297`, a linha vem antes do `form`) | PASS |
| C8 | cartão de foto com miniatura, cartão de PDF com ícone, nome e tipo, "Remover {nome}", URL liberada | idem (`anexos`, `novaConversa`) | miniatura `novaConversa.test.tsx:233`, revoke `:235`, nome `anexos.test.tsx:54`, tipo "PDF" `:55`, "Remover" `:56-57`. Ícone `FileText` do cartão sem asserção; AC 22 (miniatura quebrada vira ícone `Image`) e revoke ao enviar/desmontar sem teste | FAIL |
| C9 | visualizador com "n de total", setas, Baixar com `download`, Esc devolve o foco; PDF link; miniatura quebrada vira link; chat e detalhe do chamado | idem (`novaConversa`, `anexos`, `chamado.test`) | `novaConversa.test.tsx:199-212`, `:220`; PDF segue link `anexos.test.tsx:101`; transcrição `web/src/chamados/chamado.test.tsx:120`. Falha F2 morta. Mensagens da linha do tempo do chamado (`Conversa.tsx` `Mensagem`, rota `/api/anexos`) sem teste | PASS |
| C10 | Ctrl+Shift+O leva ao assistente e abre o diálogo; `/` foca fora de campo, é texto dentro | idem | `novaConversa.test.tsx:120`, `:130`, `:140-143` | PASS |
| C11 | Ctrl+/ lista conforme permissões; ⌘ no Mac; Ctrl+B e Ctrl+S não mudam | idem; `git diff --stat 552bc05..7d24b32` | lista `novaConversa.test.tsx:157-159`, gestor `:173-174`; `ui/sidebar.tsx` e `EdicaoDoFluxo.tsx` fora do diff (testes já existentes: `acesso/acesso.test.tsx:509`, `administracao/fluxos/paginaDoFluxo.test.tsx:223`). A troca por ⌘ (`atalhos.tsx:19-21`) não tem asserção em nenhum teste | FAIL |
| C12 | tabela única `Atalhos` em `web/src/atalhos.tsx` | idem; `estrutura.test` | `web/src/atalhos.tsx:8` (única tabela), lida em `:45`; `web/src/test/estrutura.test.ts:9` registra o arquivo. Extensão diverge do Landing (`.ts`), ver Binding sources | PASS |
| C13 | celular 360×780, 360×420, 844×390, visualizador em tela cheia, alvos de 44 px | e2e Playwright, não rodado (orquestrador roda a suíte) | nenhum teste e2e existe: `rg "Nova conversa|Ver imagem|Atalhos de teclado" web/e2e` vazio | FAIL |

E2E antigos que afirmam o compositor anterior (não rodados aqui; listados no Impact e no `checks.md`, sem atualização no diff): `web/e2e/chat.spec.ts:36` "bordas alinhadas", `web/e2e/chat.spec.ts:60` "selos dentro da caixa", `web/e2e/ux.spec.ts:674`, `web/e2e/arranjo.spec.ts:57` e `:478`, `web/e2e/ajustes.spec.ts:90`, `web/e2e/casca.spec.ts:495`, `web/e2e/identidade.spec.ts:604`, `web/e2e/guidelines.spec.ts:179`. O resultado da rodada do orquestrador decide.

## Coverage

| Set (size) | Recomputed from | Member -> proof | Unproven |
| --- | --- | --- | --- |
| S1 nova conversa, AC 1-10 (10) | plan Criteria S1 | AC 2, 5, 6, 7, 8, 9 -> C1, C3, C4, C5; AC 4 -> C2 (sem asserção de foco no caminho da encerrada) | AC 1 (dica "Nova conversa (Ctrl+Shift+O)"), AC 3 (cartão transferida), AC 10 (3 anexos liberados) |
| S2 compositor, AC 11-16 (6) | plan Criteria S2 + Landing door 4 | AC 13 -> `conversa.test.tsx:176` (disabled); AC 15 -> C7; AC 16 -> C6 (com reticências) | AC 11 (`rounded-3xl`, `Plus`, 44 px), AC 12 (8 px de folga, em nenhum check), AC 14 (`Spinner`, F3 sobreviveu) |
| S3 cartões, AC 17-22 (6) | plan Criteria S3 | AC 17 (miniatura), AC 19 (rótulo), AC 21 (remover) -> C8 | AC 18 (ícone e medidas), AC 19 (24/44 px), AC 20 (linha única, em nenhum check), AC 21 (envio e desmontagem), AC 22 |
| S4 visualizador, AC 23-30 (8) | plan Criteria S4 + Landing door 3 | AC 24-29 -> C9; AC 23 (botão e `alt`) -> `anexos.test.tsx:103` | AC 23 (160 px, `loading="lazy"`), AC 30 nas mensagens da linha do tempo do chamado |
| S5 atalhos, AC 31-36 (6) | plan Criteria S5 + Landing door 2 | AC 31-34 -> C10, C11; AC 36 -> C11 (fora do diff) | AC 35 (⌘ no Mac) |
| S6 celular, AC 37-41 (5) | plan Criteria S6 + Observable | - | AC 37, 38, 39, 40, 41 (nenhum teste e2e) |

## Test policy rows

| Row | Files it classifies | Required proof | Expectation met |
| --- | --- | --- | --- |
| Decide, na tela (estado da conversa) | `web/src/assistente/Assistente.tsx` | teste de componente por AC | yes - C1-C5, F1 morta |
| Decide, na tela (visualizador e miniatura) | `web/src/LinkDeAnexo.tsx`, `web/src/chamados/Conversa.tsx` | teste de componente nos três lugares de uso | no - linha do tempo do chamado sem teste |
| Decide, global (atalhos) | `web/src/atalhos.tsx`, `web/src/Autenticado.tsx` | teste de componente por tecla e por plataforma | no - ⌘ no Mac sem teste |
| Arranjo e medidas (celular primeiro) | compositor, cartões, visualizador | e2e Playwright em 360×780, 360×420, 844×390 | no - nenhum e2e |

## Faults injected

| Mutation | Location | Killed |
| --- | --- | --- |
| `if (g === geracao.current) f(...a)` -> `f(...a)` (resposta antiga entra na conversa nova) | `web/src/assistente/Assistente.tsx:504` | yes - `novaConversa.test.tsx` "resposta de um envio pendente..." |
| `Math.min(galeria.length - 1, n + 1)` -> `n + 1` (seta passa da última imagem) | `web/src/LinkDeAnexo.tsx:30` | yes - `novaConversa.test.tsx` "abre no visualizador..." |
| `{pendente ? <Spinner /> : <ArrowUp />}` -> sempre `<ArrowUp />` | `web/src/assistente/Assistente.tsx:318` | no - 50 testes de `novaConversa`, `icones`, `compositor`, `textos`, `conversa`, `assistente.test` passaram |

## Gate

`npm --prefix web test -- src/assistente/novaConversa src/assistente/icones src/assistente/compositor src/assistente/textos src/assistente/assistente.test src/assistente/anexos src/chamados/chamado.test src/test/estrutura src/guidelinesCampos` - 89 passed, 0 failed (9 files). E2E não rodado nesta verificação.

## Lições (para quem tem a skill registrar)

- Check que junta várias propriedades visuais numa linha (C6) passa no runner mesmo sem asserção para metade delas; cada classe ou ícone prometido precisa da sua asserção, senão a mutação sobrevive (F3).
- Desvio de literal aprovado (placeholder) resolvido pelo autor no `checks.md` sem AD fica como contradição com a fonte binding.
