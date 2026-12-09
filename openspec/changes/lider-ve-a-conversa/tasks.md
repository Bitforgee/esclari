## 1. Comportamento

- [ ] 1.1 O líder recebe em `transcricao` as mensagens do aluno e do assistente só com `autor`, `texto` e `criadaEm`, e não recebe o número de matrícula. Prova: `dotnet test Esclari.Api.Tests --filter "FullyQualifiedName~Detalhe_do_lider_com_transcricao_sem_fontes_anexos_nem_matricula"`.
- [ ] 1.2 O anexo da conversa segue `404` para o líder e o nome dele não aparece na `transcricao`. Prova: `dotnet test Esclari.Api.Tests --filter "FullyQualifiedName~Anexo_da_conversa_404_para_o_lider"`.
- [ ] 1.3 A tela do líder mostra "Conversa com o assistente" e, aberta, o texto das mensagens. Prova: `npm --prefix web test -- src/chamados/chamado.test.tsx`.
- [ ] 1.4 O aviso ao aluno diz "A liderança vê seu nome, curso, semestre, um resumo da dúvida e a conversa com o assistente. Os anexos da conversa não são mostrados.". Prova: `npm --prefix web test -- src/assistente/lideranca.test.tsx`.

## 2. Fechamento

- [ ] 2.1 Build, tipos e suítes completas passam. Prova: `dotnet build Esclari.slnx`, `dotnet test Esclari.Api.Tests`, `npx tsc --noEmit` e `npm --prefix web test` saem com 0.
- [ ] 2.2 A produção serve a versão nova. Prova: `https://esclari.com.br` responde `200` e o JavaScript servido contém o aviso da 1.4.
- [ ] 2.3 Verificação independente em `verification.md` com PASS em todas as tarefas.
