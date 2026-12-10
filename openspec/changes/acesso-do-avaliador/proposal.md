# Acesso do avaliador com um clique

> **Status: aprovada pelo dono em 09/12/2026**, com "ok" para publicar depois da verificação.

## Why

O professor que avalia o projeto precisa ver o produto como aluno, líder de semestre e gestor sem digitar CPF e senha. É provisório: vale até o fim da avaliação e tem de sair sem deixar resto.

O acesso **não pode ser na instituição `univag`**: ela já tem pessoas reais, e `GET /api/admin/usuarios` devolve o CPF completo. Um botão público de gestor ali entregaria CPF, nome e e-mail dessas pessoas a qualquer visitante, além da aparência e das integrações.

## What Changes

- Instituição separada `apresentacao`, só com dados fictícios, com a marca e o fluxo aluno > líder > coordenação iguais aos da Univag. Endereço do professor: `https://esclari.com.br/apresentacao`.
- Três botões na tela de login dessa instituição: "Entrar como aluno", "Entrar como líder de semestre", "Entrar como gestor". O formulário de CPF e senha continua abaixo.
- Aviso acima dos botões: "Versão de apresentação, no ar provisoriamente. Você entra como instrutor e visualizador do projeto: os dados são fictícios e nenhum e-mail é enviado."
- Os três usuários têm e-mail de teste em domínio reservado (`@avaliador.invalid`), que não existe e não recebe nada.
- O login das demais instituições não muda.

## Critérios de aceite

1. Quando a tela de login abre numa instituição de demonstração, o sistema deve mostrar o aviso e os três botões.
2. Quando a tela de login abre em qualquer outra instituição, o sistema não deve mostrar o aviso nem os botões.
3. Quando o visitante clica num botão, o sistema deve abrir a sessão do usuário daquele perfil e levar à tela inicial dele (aluno e líder: Assistente; gestor: Indicadores).
4. Quando o pedido cita uma instituição que não é de demonstração, o sistema deve responder 404 e não criar sessão.
5. Quando o perfil é desconhecido, o sistema deve responder 400; quando o usuário do perfil não existe ou está inativo, 404.
6. Quando um e-mail é gerado numa instituição de demonstração, o sistema não deve enviá-lo.

## Capabilities

### New Capabilities

- `acesso-de-demonstracao`: entrada sem senha, por perfil, restrita às instituições listadas na configuração.

### Modified Capabilities

Nenhuma.

## Dimensões

- **Autorização:** a lista fica em `appsettings.json` (`Demonstracao:Instituicoes`), fora do alcance das telas. Qualquer pessoa com o endereço entra, inclusive como gestor da `apresentacao`; por isso só há dados fictícios lá.
- **Validação e limites:** a rota usa o limite `auth` (5 por minuto por IP), o mesmo do login.
- **Falha parcial:** se um visitante desativar um dos perfis, o botão dele responde 404 e a tela mostra o erro; o dono reativa pela conta de outro gestor.
- **Dependência externa:** o assistente usa a chave de IA da plataforma, com o limite já existente de 10 mensagens por minuto por usuário.
- **Ciclo de vida:** para encerrar, reverter o commit, publicar e desativar a instituição no console da plataforma.
- **Duplicatas, concorrência, transições de estado:** n/a, a rota só lê e abre sessão.
- **Migration:** nenhuma.

## Celular

- **360×780 e 844×390:** botões em coluna, largura total, altura mínima de 44 px, sem rolagem horizontal.
- **Teclado aberto:** n/a, os botões não abrem teclado.
