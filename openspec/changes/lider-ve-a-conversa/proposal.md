# Líder de semestre vê a conversa do aluno

> **Status: aprovado pelo dono em 09/12/2026** ("o lider de semestre pode ver sim as conversas pois ele tem que ter o contexto [...] corrija isso e atualize na produção"). AD-103.

## Why

O líder de semestre recebe o chamado só com um resumo e atende sem o contexto da conversa com o assistente.

## What Changes

- Quando a liderança abre um chamado do seu setor, o sistema deve mostrar a conversa do aluno com o assistente (autor, texto e hora).
- Quando o pedido do aluno vai para a liderança, o sistema deve avisar, antes do envio, que a liderança vê a conversa.
- Quando a liderança abre o chamado, o sistema não deve mostrar número de matrícula, fontes citadas nem anexos da conversa (como hoje).

## Dimensões

- **Privacidade:** o aviso ao aluno muda no mesmo deploy. Chamados já abertos na liderança também passam a mostrar a conversa.
- **Contrato:** `GET /api/chamados/{numero}` não muda de formato; `transcricao` deixa de vir vazia para o papel `LIDER`. O MCP `ver_chamado` acompanha.
- **Migration:** nenhuma.

## Celular

Nenhum componente novo: usa a seção "Conversa com o assistente" que a equipe já vê.

## Impacto nos testes

`DetalheChamadoTests.Montar_consultas_por_cenario`: o limite de consultas do papel `LIDER` sobe em 1 (3 para 4 sem fluxo, 5 para 6 com fluxo), porque a leitura da conversa é uma consulta a mais. Fica igual ao do atendente sem citações.
