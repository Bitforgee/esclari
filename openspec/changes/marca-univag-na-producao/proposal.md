# Marca da Univag na produção

> **Status: aprovada pelo dono em 09/12/2026** (apply do ensaio local e "pode conectar em produção para criar"). Nenhum código, migration ou deploy. A gravação em produção ainda depende do domínio e dos dados do gestor (decisão 5) e segue as regras de `AGENTS.md` (Limites): sem SQL direto e sem editar arquivo no servidor.

## Why

A Esclari será apresentada hoje (09/12/2026) na feira de projeto integrador, e a Univag em produção ainda aparece com a cara padrão do produto. O AD-032 já entrega a personalização por instituição (nome curto, cor, logo, ícone do app, foto e textos do login, assistente, contato), então o que falta é **configurar a Univag com a identidade real dela**, com dados que só existem fora do repositório (arquivos de imagem e valores de marca).

O que levantei no site público `univag.com.br` (leitura de HTML, CSS e imagens, 09/12/2026):

- Cores do CSS: azul-marinho `#0d004c` (topo, rodapé, títulos; 44 usos), ciano `#0097d0` (destaques e hover; 51 usos), `#00aeef`, `#291975`. O ícone oficial do app (favicon e `web-app-manifest-512x512.png`) usa outro marinho, `#0f2b52`.
- Logo: o wordmark UNIVAG numa elipse. O arquivo do site (`/imagens/logo.png`, 200×61) é **branco sobre transparente**, feito para o topo escuro. O `favicon.svg` embute o mesmo wordmark em 1366×640.
- Fonte do site: Inter. Contato: CAE (Central de Atendimento ao Estudante) em `(65) 3688-6101`, seg a sex 07h–22h e sáb 08h–12h; a página principal lista outros números (`(65) 3388-5700`, `0800 646 1210`).

## What Changes

- **Cor de ação `#0d004c`** (contraste 18,73:1 contra branco; o servidor recusa abaixo de 4,5:1). O ciano `#0097d0` fica de fora: 3,31:1, e o produto tem uma cor só.
- **Logo em um tom só, `#0d004c`**, gerado do PNG 1366×640 do favicon oficial. Esse PNG é opaco (branco sobre `#0f2b52`), então o alfa sai de desmisturar o fundo chapado, o RGB vira `#0d004c` e o resultado é recortado ao desenho (1084×342, com 10 px de respiro): na tela inteira o desenho ocupava metade da altura e o e-mail limita o logo a 40 px. Motivo: o logo branco do site some no tema claro (a "placa" do `usePlaca` só existe no tema escuro) e no cabeçalho do e-mail (fundo branco, faixa de 4 px na cor da marca).
- **Ícone do app** = `web-app-manifest-512x512.png` do site, sem alteração (512×512, quadrado, passa a regra do servidor). **Foto do assistente** = o mesmo ícone (sem foto de pessoa de banco de imagem).
- **Foto do login**: uma foto da Univag de uma página pública de `univag.com.br`, com pelo menos 1200 px nativos, escolhida e conferida na tela (o dono pediu para procurar uma boa). As imagens das nove páginas de "Conheça o campus" medem no máximo 920 px e não servem; se nenhuma outra passar, o login fica sem foto (a tela já funciona assim). Nada é ampliado.
- **Textos**: nome curto "UNIVAG"; título do login "Central de Atendimento ao Estudante"; frase, 3 itens, nome e boas-vindas do assistente, 4 perguntas sugeridas, horário e telefone de contato (valores em `tasks.md`). E-mail de contato fica vazio (não achei um público).
- **Ensaio local antes de produção**, com uma instituição de teste, e **estado anterior da Univag guardado** para reverter.
- Arquivos de marca ficam em `web/apresentacao/dados/marca-univag/` (ignorada pelo git; o repositório é público e o logo é da Univag).
- Sem migration, sem contrato de API novo, sem mudança de tela, sem redeploy.

## Capabilities

### New Capabilities

- `aparencia-da-instituicao`: como a identidade configurada de uma instituição (cor, logo, ícone, nome curto) aparece no login, no app e no manifest, e os limites de cor e ícone. Documenta o comportamento que o AD-032 já construiu e que não tinha spec.

### Modified Capabilities

Nenhuma.

## Impact

| Onde | O que |
|---|---|
| Código do repositório | nenhum (`git diff --name-only <base>..HEAD -- . ':!openspec'` vazio) |
| Dados | produção: linha da Univag em `instituicao` e 3 ou 4 linhas em `imagem_instituicao` (`login` só se houver foto), pelas rotas do produto (`PUT /api/admin/aparencia`, `POST /api/admin/aparencia/imagens/{tipo}`) ou pela tela Aparência, e, se faltar, 1 usuário gestor criado pelo console da plataforma (`POST /api/plataforma/instituicoes/univag/equipe`) |
| Fora de escopo | **segunda cor** (ciano de destaque): pede coluna nova e tela (migration); **fonte Inter**: contradiz o AD-034 (Public Sans para todos); **imagem da página inicial `/`** e a marca do console da plataforma, que são do Esclari; **domínio próprio** |

## Decisões do dono (09/12/2026)

1. **Cor da marca:** `#0d004c` (a que o site usa em topo, rodapé e títulos). Decidida.
2. **Telefone do contato:** `(65) 3688-6101` (CAE). **Ainda a confirmar** antes da 4.2: as duas páginas do site divergem (`(65) 3388-5700` é a central da página inicial).
3. **Logo em um tom (`#0d004c`):** decidido. O site só publica a versão branca. Se a Univag tiver o arquivo colorido, ele substitui o gerado sem mudar nenhuma tarefa.
4. **Foto do login:** o dono pediu para procurar uma foto boa. Conteúdo público da Univag, sem licença escrita; fonte e regra na seção "What Changes".
5. **Acesso à produção:** o dono passou o SSH de root do servidor (a senha fica só na conversa, nunca em arquivo, log ou commit) e escolheu usá-lo também para criar o gestor. O SSH serve a (a) **ler** o domínio e a configuração e (b) **rodar o CLI da API** para dar acesso ao console da plataforma (`plataforma operador --email --nome` ou `--redefinir-senha`). O gestor da Univag é criado pelo console da plataforma, com CPF, nome e e-mail que o dono informar (nenhum dado inventado em produção). A marca entra pela tela Aparência ou pelas rotas `/api/admin/aparencia`, como esse gestor. O **domínio** é `esclari.com.br` (lido nos rótulos do Traefik do servidor em 09/12/2026, só leitura). Faltam os **dados do gestor** (ou o login de um gestor que já exista); sem eles a 4.0 não roda.

## Dimensões

- **Validação e limites:** coberta por "Cor mínima de contraste" e "Ícone do app" (spec); nome curto ≤12, título ≤60, frase ≤160, 3 itens ≤80, 4 perguntas ≤100, horário ≤120, telefone ≤30, logo/ícone/assistente ≤1 MB, login ≤3 MB; tarefas 1.x e 2.x usam valores dentro desses limites.
- **Falha parcial:** tarefa 4.2 confere os quatro campos e as quatro imagens depois de aplicar; se uma imagem falhar, o `GET` mostra `imagens.<tipo>` nulo e a tarefa repete só ela.
- **Duplicatas:** n/a - reenviar uma imagem substitui a versão (unicidade por instituição e tipo, AD-032).
- **Autorização:** só quem tem `aparencia.gerenciar` altera a marca, e a grava pelas rotas do produto. O SSH de root autorizado pelo dono em 09/12/2026 só lê configuração e roda o CLI da API para dar acesso (decisão 5); acesso direto ao banco, SQL e edição de arquivo no servidor continuam fora. A 5.2 troca a senha de root depois da conferência.
- **Concorrência:** n/a - uma pessoa aplica; o `PUT` é a última gravação que vale.
- **Ciclo de vida dos dados:** tarefa 3.1 guarda o JSON anterior da Univag e a 3.5 prova a reversão no ensaio (`PUT` com o JSON anterior e `DELETE` das imagens que não existiam).
- **Dependência externa:** o site da Univag é só fonte dos arquivos, baixados uma vez para a pasta local; o app não depende dele em tempo de execução.
- **Transições de estado:** n/a - instituição já `ATIVA`.
- **Observabilidade:** o `GET /api/instituicoes/univag` e o manifest são a prova; nada novo para logar.

## Celular

- **celular 360×780:** o login mostra o logo `#0d004c` inteiro (`max-w-full`), com a foto, se houver, em faixa de 160 px no topo; o cabeçalho do gestor mostra só o ícone do app (24 px), e o logo aparece na barra lateral a partir de 844 px (tarefa 3.3). Nenhuma tela tem rolagem horizontal.
- **celular deitado 844×390:** login sem a coluna da foto (aparece só a partir de 1024 px) e sem rolagem horizontal (tarefa 3.3).
- **teclado aberto:** n/a - nenhuma tela de entrada de dados nova; os formulários do login seguem como estão.
- **toque:** n/a - nenhum controle novo ou alterado.
