# Marca da Univag na produção

> **Status: aguardando aprovação** do dono. Nenhum código, migration ou deploy. A parte de produção só roda com o "ok" explícito de um humano (`AGENTS.md`, Limites).

## Why

A Esclari será apresentada hoje (09/12/2026) na feira de projeto integrador, e a Univag em produção ainda aparece com a cara padrão do produto. O AD-032 já entrega a personalização por instituição (nome curto, cor, logo, ícone do app, foto e textos do login, assistente, contato), então o que falta é **configurar a Univag com a identidade real dela**, com dados que só existem fora do repositório (arquivos de imagem e valores de marca).

O que levantei no site público `univag.com.br` (leitura de HTML, CSS e imagens, 09/12/2026):

- Cores do CSS: azul-marinho `#0d004c` (topo, rodapé, títulos; 44 usos), ciano `#0097d0` (destaques e hover; 51 usos), `#00aeef`, `#291975`. O ícone oficial do app (favicon e `web-app-manifest-512x512.png`) usa outro marinho, `#0f2b52`.
- Logo: o wordmark UNIVAG numa elipse. O arquivo do site (`/imagens/logo.png`, 200×61) é **branco sobre transparente**, feito para o topo escuro. O `favicon.svg` embute o mesmo wordmark em 1366×640.
- Fonte do site: Inter. Contato: CAE (Central de Atendimento ao Estudante) em `(65) 3688-6101`, seg a sex 07h–22h e sáb 08h–12h; a página principal lista outros números (`(65) 3388-5700`, `0800 646 1210`).

## What Changes

- **Cor de ação `#0d004c`** (contraste 18,73:1 contra branco; o servidor recusa abaixo de 4,5:1). O ciano `#0097d0` fica de fora: 3,31:1, e o produto tem uma cor só.
- **Logo em um tom só, `#0d004c`**, gerado do PNG 1366×640 do favicon oficial trocando só o RGB e mantendo o alfa. Motivo: o logo branco do site some no tema claro (a "placa" do `usePlaca` só existe no tema escuro) e no cabeçalho do e-mail (fundo branco, faixa de 4 px na cor da marca).
- **Ícone do app** = `web-app-manifest-512x512.png` do site, sem alteração (512×512, quadrado, passa a regra do servidor). **Foto do assistente** = o mesmo ícone (sem foto de pessoa de banco de imagem).
- **Foto do login**: uma imagem do campus da página "Conheça o campus" do site, escolhida e conferida na tela; se nenhuma servir, o login fica sem foto (a tela já funciona assim).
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
| Dados | produção: linha da Univag em `instituicao` e 4 linhas em `imagem_instituicao`, só pelas rotas do produto (`PUT /api/instituicoes/univag/aparencia`, `POST .../aparencia/imagens/{tipo}`) ou pela tela Aparência |
| Fora de escopo | **segunda cor** (ciano de destaque): pede coluna nova e tela (migration); **fonte Inter**: contradiz o AD-034 (Public Sans para todos); **imagem da página inicial `/`** e a marca do console da plataforma, que são do Esclari; **domínio próprio** |

## Perguntas em aberto (padrão assumido)

1. **Qual marinho é a cor da marca?** `#0d004c` (site) ou `#0f2b52` (ícone do app)? **Assumo `#0d004c`**, a cor que o site usa em topo, rodapé e títulos. Alternativa: `#0f2b52`, que casa com o ícone, mas aparece só no favicon.
2. **Qual telefone no contato?** O servidor aceita um número (≤30 caracteres). **Assumo `(65) 3688-6101`** (CAE, o serviço que o app substitui, e o horário vem da mesma página). Alternativa: `(65) 3388-5700` (central na página inicial). **Confirmar antes de produção**: as duas páginas divergem.
3. **Logo em um tom (`#0d004c`) ou em duas cores?** O site só publica a versão branca; uma versão colorida oficial não foi encontrada. **Assumo uma cor só.** Se a Univag tiver o arquivo colorido (SVG/PNG), ele substitui o gerado sem mudar nenhuma tarefa.
4. **Foto do login**: usar imagem do site da própria Univag numa demonstração para a Univag? **Assumo que sim**, e o dono confirma ao aprovar; é conteúdo público dela, mas não tenho licença escrita.
5. **Quem entra como gestor da Univag na produção** (permissão `aparencia.gerenciar`) e **qual o domínio de produção**? O IP responde só por nome (HTTPS pelo IP devolve 404). **Bloqueia a aplicação em produção**, não o ensaio. Padrão: o dono informa o domínio e o login do gestor; sem gestor, o convite vem do console da plataforma.

## Dimensões

- **Validação e limites:** coberta por "Cor mínima de contraste" e "Ícone do app" (spec); nome curto ≤12, título ≤60, frase ≤160, 3 itens ≤80, 4 perguntas ≤100, horário ≤120, telefone ≤30, logo/ícone/assistente ≤1 MB, login ≤3 MB; tarefas 1.x e 2.x usam valores dentro desses limites.
- **Falha parcial:** tarefa 4.2 confere os quatro campos e as quatro imagens depois de aplicar; se uma imagem falhar, o `GET` mostra `imagens.<tipo>` nulo e a tarefa repete só ela.
- **Duplicatas:** n/a - reenviar uma imagem substitui a versão (unicidade por instituição e tipo, AD-032).
- **Autorização:** só quem tem `aparencia.gerenciar` altera; ninguém usa a senha de root nem acesso direto ao banco para isso (pergunta 5).
- **Concorrência:** n/a - uma pessoa aplica; o `PUT` é a última gravação que vale.
- **Ciclo de vida dos dados:** tarefa 3.1 guarda o JSON anterior da Univag e a 3.5 prova a reversão no ensaio (`PUT` com o JSON anterior e `DELETE` das imagens que não existiam).
- **Dependência externa:** o site da Univag é só fonte dos arquivos, baixados uma vez para a pasta local; o app não depende dele em tempo de execução.
- **Transições de estado:** n/a - instituição já `ATIVA`.
- **Observabilidade:** o `GET /api/instituicoes/univag` e o manifest são a prova; nada novo para logar.

## Celular

- **celular 360×780:** login com logo `#0d004c` visível sem corte (`max-w-full`), foto do login em faixa de 160 px no topo; Barra e menu com o logo, sem rolagem horizontal (tarefa 3.3).
- **celular deitado 844×390:** login sem a coluna da foto (aparece só a partir de 1024 px) e sem rolagem horizontal (tarefa 3.3).
- **teclado aberto:** n/a - nenhuma tela de entrada de dados nova; os formulários do login seguem como estão.
- **toque:** n/a - nenhum controle novo ou alterado.
