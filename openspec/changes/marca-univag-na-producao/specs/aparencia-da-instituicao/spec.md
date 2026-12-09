# Spec Delta

## ADDED Requirements

### Requirement: Identidade da instituição nas telas
Quando a instituição tem logo, cor e nome curto configurados, o sistema SHALL mostrar o logo (com o nome da instituição como texto alternativo) no login e na barra lateral, usar a cor como cor de ação e da barra do navegador e usar o nome curto no título da aba. Sem o logo, o login e a barra mostram o nome da instituição em texto. Os dados saem de `GET /api/instituicoes/{slug}`, anônimo, e as imagens são servidas em URL versionada.

#### Scenario: Instituição configurada
- **WHEN** a instituição `univag` tem `cor` "#0d004c", `nomeCurto` "UNIVAG" e a imagem `logo`
- **THEN** `GET /api/instituicoes/univag` devolve esses valores e a versão do logo, o login de `/univag` mostra a imagem do logo com o texto alternativo igual ao nome da instituição, e o título da aba traz "UNIVAG" no lugar de "Esclari"

#### Scenario: Sem logo
- **WHEN** a instituição não tem imagem `logo`
- **THEN** o login e a barra lateral mostram o nome da instituição em texto

#### Scenario: Celular em pé
- **WHEN** o gestor abre uma tela da instituição em 360×780 com o ícone configurado
- **THEN** o cabeçalho mostra o ícone da instituição inteiro (24 px), o logo aparece só no login, e a barra lateral com o logo aparece a partir de 844 px, sem rolagem horizontal

### Requirement: App instalável com a marca da instituição
Quando a instituição tem ícone configurado, o sistema SHALL usá-lo como favicon e como ícone de tela inicial do iPhone, e SHALL publicar em `GET /api/instituicoes/{slug}/manifest.webmanifest` um manifest com o nome curto, a cor e o ícone da instituição. Sem o ícone, o manifest e a aba usam o ícone padrão do produto.

#### Scenario: Manifest da instituição
- **WHEN** alguém pede `GET /api/instituicoes/univag/manifest.webmanifest` e a instituição tem cor "#0d004c", nome curto "UNIVAG" e ícone
- **THEN** o manifest traz `short_name` "UNIVAG", `theme_color` "#0d004c" e os ícones apontando para `/api/instituicoes/univag/imagens/icone?v=<versão>`

#### Scenario: Sem ícone
- **WHEN** a instituição não tem imagem `icone`
- **THEN** o manifest traz os ícones padrão do produto (`/icons/icon-192.png` e `/icons/icon-512.png`)

### Requirement: Cor mínima de contraste
O sistema SHALL aceitar como cor da instituição apenas um valor `#rrggbb` com contraste de pelo menos 4,5:1 contra o branco, porque o texto dos botões de ação é branco. Uma cor fora do formato ou abaixo desse contraste é recusada com erro de validação no campo `cor`, e a instituição mantém a cor que tinha.

#### Scenario: Marinho aceito
- **WHEN** o gestor salva a aparência com `cor` "#0d004c" (contraste 18,73:1)
- **THEN** o servidor responde 200 e a aparência passa a ter essa cor

#### Scenario: Ciano recusado
- **WHEN** o gestor salva a aparência com `cor` "#0097d0" (contraste 3,31:1)
- **THEN** o servidor responde 400 com o detalhe "Escolha uma cor mais escura: o texto branco precisa de contraste 4,5:1 sobre ela." e a cor anterior continua gravada

### Requirement: Ícone do app quadrado e grande
O sistema SHALL aceitar como ícone do app da instituição só um PNG ou JPEG quadrado com pelo menos 512 px de lado e até 1 MB. Outro formato, outro tamanho ou imagem não quadrada é recusado com a mensagem "O ícone deve ser um PNG ou JPEG quadrado de pelo menos 512 px." e o ícone anterior continua valendo.

#### Scenario: Ícone de 512 px
- **WHEN** o gestor envia, em `POST /api/admin/aparencia/imagens/icone`, um PNG de 512×512 px com 20 KB
- **THEN** o servidor responde 200 com o tipo `icone` e a versão nova

#### Scenario: Logo retangular enviado como ícone
- **WHEN** o gestor envia como `icone` um PNG de 1084×342 px
- **THEN** o servidor responde 400 com a mensagem do ícone e `imagens.icone` não muda
