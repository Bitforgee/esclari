## Valores da marca (ensaio e produção)

Todos dentro dos limites da proposta. O ensaio (seção 2) e a produção (seção 4) usam exatamente esta tabela.

| Campo | Valor |
|---|---|
| `nomeCurto` | UNIVAG |
| `cor` | #0d004c |
| `login.titulo` | Central de Atendimento ao Estudante |
| `login.frase` | Tire dúvidas sobre matrícula, boletos, documentos e calendário com o assistente da UNIVAG ou fale com a equipe. |
| `login.itens` | Respostas baseadas nas fontes publicadas pela UNIVAG · Fale com um atendente a qualquer momento · Acompanhe seu chamado pelo número de protocolo |
| `assistente.nome` | Assistente UNIVAG |
| `assistente.boasVindas` | Olá! Sou o assistente da UNIVAG. Respondo com base nas informações publicadas pela instituição e, se precisar, você pode falar com um atendente a qualquer momento. |
| `assistente.perguntas` | Como emitir a segunda via do boleto? · Como solicitar uma declaração de matrícula? · Quais são os prazos da rematrícula? · Como acesso o AVA e o e-mail institucional? |
| `contato.horario` | Segunda a sexta, 7h às 22h; sábado, 8h às 12h |
| `contato.telefone` | (65) 3688-6101 |
| `contato.email` | (vazio) |

## 1. Arquivos de marca (locais, fora do git)

Pasta de trabalho: `web/apresentacao/dados/marca-univag/` (ignorada pelo `.gitignore`). Origem: arquivos públicos de `univag.com.br`, baixados uma vez. Nenhum vai para commit.

- [x] 1.1 `logo-univag.png` existe, com largura ≥ 1000 px, ≤ 1 MB, canal alfa, e todo pixel com alfa > 0 tem RGB `(13, 0, 76)` (`#0d004c`); pelo menos 40% dos pixels são transparentes. É o wordmark UNIVAG do PNG 1366×640 embutido no `favicon.svg` do site, que é opaco (branco sobre `#0f2b52`): o alfa sai de desmisturar o fundo chapado, o RGB vira `(13, 0, 76)` e o PNG é recortado ao desenho com 10 px de respiro (1084×342). Prova: `python -I -c "from PIL import Image; im=Image.open('web/apresentacao/dados/marca-univag/logo-univag.png').convert('RGBA'); p=list(im.getdata()); assert im.width>=1000; assert all(c[:3]==(13,0,76) for c in p if c[3]>0); assert sum(c[3]==0 for c in p)/len(p)>=0.4"` sai com 0, e `os.path.getsize` ≤ 1048576.
- [x] 1.2 `icone-univag.png` é o `web-app-manifest-512x512.png` do site, sem alteração: 512×512, quadrado, ≤ 1 MB. Prova: `python -I -c "from PIL import Image; im=Image.open('web/apresentacao/dados/marca-univag/icone-univag.png'); assert im.size==(512,512)"` sai com 0.
- [x] 1.3 `login-univag.jpg` é uma foto da Univag tirada de uma página pública de `univag.com.br` (qualquer página, não só "Conheça o campus"), com ≤ 3 MB e largura nativa ≥ 1200 px, sem ampliar, conferida a olho como foto da instituição. As imagens das nove páginas de "Conheça o campus" medem no máximo 920 px e não servem. Se nenhuma passar, o arquivo não existe e a tarefa 4.2 não envia o tipo `login`. Prova: `python -I -c "from PIL import Image; import os; p='web/apresentacao/dados/marca-univag/login-univag.jpg'; im=Image.open(p); assert im.width>=1200 and os.path.getsize(p)<=3*1048576"` sai com 0 (ou o arquivo ausente está registrado na descrição do commit de fechamento).
- [x] 1.4 Nada disso entra no repositório. Prova: `git check-ignore web/apresentacao/dados/marca-univag/logo-univag.png` sai com 0 e `git ls-files web/apresentacao/dados` não imprime nada.

## 2. Ensaio local, instituição de teste

Uma instituição `univag-ensaio` no compose local (`docker compose up -d postgres mailpit minio`, API em `http://localhost:5226`), criada pelo CLI `instituicao criar --slug univag-ensaio ... --admin-cpf <cpf fictício> --admin-email <e-mail fictício>` (README, "Primeira instituição"); o gestor cria a senha pelo link que chega ao Mailpit. Nunca a `demo` nem a `e2e`, e nenhum CPF ou nome real (LGPD).

- [x] 2.1 Depois de aplicar à `univag-ensaio` os valores da seção 4 (pela tela Aparência ou pelas duas rotas), `curl -s http://localhost:5226/api/instituicoes/univag-ensaio` devolve `cor` "#0d004c", `nomeCurto` "UNIVAG", `login.titulo` "Central de Atendimento ao Estudante", `contato.telefone` "(65) 3688-6101" e `imagens.logo`, `imagens.icone`, `imagens.assistente` inteiros ≥ 1 (e `imagens.login` ≥ 1 se existir o arquivo da 1.3). Prova: `curl -s http://localhost:5226/api/instituicoes/univag-ensaio | python -I -c "import json,sys; d=json.load(sys.stdin); assert d['cor']=='#0d004c' and d['nomeCurto']=='UNIVAG' and all(d['imagens'][k] for k in ('logo','icone','assistente'))"` sai com 0.
- [x] 2.2 `curl -s http://localhost:5226/api/instituicoes/univag-ensaio/manifest.webmanifest` traz `short_name` "UNIVAG", `theme_color` "#0d004c" e dois ícones com `src` começando em `/api/instituicoes/univag-ensaio/imagens/icone?v=`. Prova: o `python -I` equivalente da 2.1 sai com 0.
- [x] 2.3 A cor `#0097d0` é recusada: `PUT /api/admin/aparencia` (como gestor da `univag-ensaio`, com o cookie de `POST /api/auth/login`) com `cor` "#0097d0" responde 400 com o detalhe "Escolha uma cor mais escura: o texto branco precisa de contraste 4,5:1 sobre ela.", e o `GET` seguinte ainda devolve "#0d004c". O envio do `logo-univag.png` (1084×342) no tipo `icone` responde 400 com "O ícone deve ser um PNG ou JPEG quadrado de pelo menos 512 px." e `imagens.icone` não muda. Prova: dois `curl -s -o /dev/null -w "%{http_code}"` imprimem `400` e `400`, seguidos do `GET` com `cor` "#0d004c".
- [x] 2.4 O e-mail de convite ou de redefinição de senha da `univag-ensaio`, aberto no Mailpit (`http://localhost:8025`), tem o logo UNIVAG em azul-marinho sobre fundo branco e a faixa de 4 px em `#0d004c`. Prova: `curl -s http://localhost:8025/api/v1/messages` lista a mensagem; o HTML dela contém `cid:logo` e `background-color:#0d004c`; captura da mensagem em `web/apresentacao/saida/marca-univag/email.png`, conferida a olho.

## 3. Estado anterior e telas (ensaio)

- [x] 3.1 O estado anterior da Univag em produção fica guardado antes de qualquer gravação: `antes.json` com o `GET /api/instituicoes/univag` completo (inclui as versões das imagens). Prova: `python -I -c "import json; d=json.load(open('web/apresentacao/dados/marca-univag/antes.json')); assert 'imagens' in d and d['nome']"` sai com 0; o arquivo está ignorado pelo git.
- [x] 3.2 No ensaio, o login de `http://localhost:5226/univag-ensaio` mostra o logo UNIVAG visível no tema claro **e** no escuro (no escuro, sobre a placa branca), o botão primário em `#0d004c` no tema claro (no escuro o produto clareia o botão para dar contraste, e `--marca` continua `#0d004c`) e o título da aba com "UNIVAG". Prova: capturas do Playwright em `web/apresentacao/saida/marca-univag/login-claro.png` e `login-escuro.png`, conferidas a olho (o logo não pode estar invisível, cortado nem borrado); `getComputedStyle(document.documentElement).getPropertyValue('--marca')` é `#0d004c` e `document.title` contém "UNIVAG".
- [x] 3.3 Em 360×780, 844×390 e 1280×800, nos temas claro e escuro, o login e a tela inicial do gestor não têm rolagem horizontal; o logo aparece inteiro no login nas 6 combinações e na barra lateral do gestor em 844×390 e 1280×800; em 360×780 o cabeçalho do gestor mostra o ícone do app inteiro (a barra inferior não tem logo). Prova: Playwright em 6 combinações com `document.documentElement.scrollWidth <= window.innerWidth`, imagens do logo carregadas e dentro da tela, e capturas em `web/apresentacao/saida/marca-univag/`, conferidas a olho.
- [x] 3.4 O assistente da `univag-ensaio` (tela do aluno) mostra o nome "Assistente UNIVAG", a foto (o ícone), as boas-vindas e as 4 perguntas sugeridas. A 4ª pergunta fica sob a barra fixa até a tela rolar cerca de 102 px, então a captura é a da tela rolada até o fim. Prova: captura `assistente.png` em 360×780, rolada até o fim, conferida a olho, com as 4 perguntas e sem texto cortado.
- [x] 3.5 A reversão funciona e está escrita. Na `univag-ensaio`, depois das capturas da 3.2 a 3.4, um `PUT /api/admin/aparencia` com todos os campos nulos e listas vazias, seguido de `DELETE /api/admin/aparencia/imagens/{tipo}` para os 4 tipos (o de `login` responde 404 se o tipo nunca foi enviado), deixa o `GET` com `cor` nula, `nomeCurto` nulo e as 4 `imagens` nulas. Prova: `curl -s http://localhost:5226/api/instituicoes/univag-ensaio | python -I -c "import json,sys; d=json.load(sys.stdin); assert d['cor'] is None and d['nomeCurto'] is None and not any(d['imagens'].values())"` sai com 0. Os comandos de reversão ficam na descrição do commit de fechamento; nenhuma reversão roda em produção sem pedido do dono (em produção, voltar ao `antes.json` da 3.1).

## 4. Produção, só com o "ok" explícito do dono

O dono deu o "ok" em 09/12/2026 ("pode conectar em produção para criar") e passou o SSH de root do servidor; a senha fica só na conversa, nunca em arquivo, log ou commit. O SSH serve a **ler** o domínio e a configuração e a **rodar o CLI da API** (`plataforma operador ...`) para dar acesso ao console da plataforma; nunca SQL direto nem edição de arquivo no servidor. O gestor da Univag é criado pelo console da plataforma (`POST /api/plataforma/instituicoes/univag/equipe`) com CPF, nome e e-mail que o dono informar, e a marca entra pela tela Aparência ou pelas rotas `/api/admin/aparencia`, como esse gestor. A 3.1 guarda o estado anterior antes de qualquer gravação. O domínio é `esclari.com.br` (lido no Traefik do servidor); faltam os dados do gestor ou o login de um gestor que já exista.

- [x] 4.0 Existe um gestor da Univag em produção com `aparencia.gerenciar` e o login dele devolve 200. Se o dono já tiver um gestor, nada é criado; se não, o gestor é criado como descrito acima. Prova: `curl -s -X POST https://<domínio>/api/auth/login -H 'Content-Type: application/json' -d '{"instituicao":"univag","cpf":"<cpf>","senha":"<senha>"}'` responde 200 e o corpo traz `aparencia.gerenciar` em `permissoes` (CPF e senha só no ambiente, nunca no arquivo).

- [x] 4.1 As 4 perguntas sugeridas têm resposta na base publicada da Univag em produção: para cada uma há um artigo publicado cujo título ou texto trata do assunto; as que não tiverem são trocadas por perguntas que tenham, antes de gravar. Prova: lista dos artigos publicados da Univag (tela Conhecimento ou `GET` de artigos) colada na descrição do commit de fechamento, com o artigo de cada pergunta.
- [x] 4.2 Depois de aplicar os valores da tabela e enviar os arquivos (`logo`, `icone`, `assistente` = `icone-univag.png`, e `login` se existir), `curl -s https://<domínio>/api/instituicoes/univag` devolve os mesmos valores da 2.1 e do manifest da 2.2, e nenhum outro campo da instituição (`nome`, `slug`) mudou em relação ao `antes.json`. Prova: o `python -I` da 2.1 contra `https://<domínio>/api/instituicoes/univag` sai com 0 e um segundo script compara `nome` com o do `antes.json`.
- [ ] 4.3 No navegador real, `https://<domínio>/univag` mostra o logo UNIVAG, o botão em `#0d004c`, o título da aba "UNIVAG" e o favicon do ícone novo; o login do gestor e a tela do aluno abrem sem erro no console. Prova: capturas em `web/apresentacao/saida/marca-univag/producao-*.png` em 360×780 e 1280×800, conferidas a olho, e `read_console_messages` sem erro.

## 5. Fechamento

- [x] 5.1 Nenhum arquivo do repositório fora de `openspec/` mudou e nenhum arquivo de marca foi commitado. Prova: `git diff --name-only <base>..HEAD -- . ':!openspec'` não imprime nada e `git ls-files | grep -i "univag.*\.\(png\|jpg\|svg\)"` não imprime nada.
- [ ] 5.2 Depois da conferência, o dono troca a senha de root do servidor (ela foi colada em conversa). Prova: o dono confirma por escrito na descrição do commit de fechamento; o agente não executa essa troca.

## Workflow follow-up

- Verify independente (`spec-reviewer`) roda as provas das seções 1 a 3 e, depois do "ok", a 4.2 e a 5.1; injeta uma falha à mão por área (cor `#0097d0` no ensaio, ícone retangular, `logo` branco no tema claro) e escreve PASS/FAIL em `verification.md`.
- Archive depois do PASS, com sync de `aparencia-da-instituicao` em `openspec/specs/`.
