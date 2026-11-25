# Glossário do Esclari

Termos do domínio com valor gravado no banco ou lido da configuração. Cada valor gravado é declarado
uma vez no código, num grupo de constantes de `Esclari.Api/Dados/Entidades.cs`; cada prazo é lido uma vez de
`Prazos:*` em `Esclari.Api/Prazos.cs`. Mudar um valor gravado pede migração dos dados já gravados.

## Tipos de evento do chamado (`TiposEvento`, coluna `evento_chamado.tipo`)

| Valor gravado | Grupo | Significado |
| --- | --- | --- |
| `CRIACAO` | tipo de evento | o chamado foi criado, pela transferência da conversa ou pelo atendimento direto |
| `TRANSICAO` | tipo de evento | o estado do chamado mudou (`de` e `para` guardam os estados) |
| `ATRIBUICAO` | tipo de evento | o responsável mudou (`de` e `para` guardam os nomes), inclusive quando o responsável é desativado |
| `LEMBRETE` | tipo de evento | o Sistema lembrou o aluno de responder um chamado em `AGUARDANDO_ALUNO` |
| `NOTA` | tipo de evento | um atendente escreveu uma nota interna, que o aluno não vê |
| `RESPOSTA` | tipo de evento | alguém escreveu uma mensagem pública no chamado |
| `ANEXO` | tipo de evento | um arquivo foi anexado a uma mensagem (`detalhe` guarda o nome) |
| `ENCAMINHAMENTO` | tipo de evento | o chamado foi para outro setor (`de` e `para` guardam os nomes dos setores) |
| `RECLASSIFICACAO` | tipo de evento | a categoria do chamado mudou (`de` e `para` guardam os nomes) |
| `SUBIDA` | tipo de evento | o chamado subiu à etapa seguinte do próprio fluxo, por um atendente ou pelo prazo da etapa (`de` e `para` guardam os nomes dos setores e `detalhe` o motivo ou `Sem resposta em N horas`); não conta como encaminhamento |

## Fluxos de atendimento (`Fluxo`, `VersaoFluxo`, `EtapaFluxo`)

| Termo | Grupo | Significado |
| --- | --- | --- |
| `Fluxo` | fluxo de atendimento | a cadeia de etapas de uma categoria e de uma abrangência, com versões; substitui a antiga regra por categoria. A transferência usa o fluxo publicado mais específico da categoria: curso e semestre da matrícula, depois só o curso, depois todos os cursos. Sem fluxo publicado, o chamado vai para a Triagem |
| `Abrangência` | fluxo de atendimento | o par curso e semestre de um fluxo, ambos vazios quando vale para todos os cursos; semestre só existe com curso, e não muda depois que o fluxo é criado |
| `Etapa` | fluxo de atendimento | uma posição da cadeia (de 1 a 5) com um tipo de destino, um prazo opcional em horas e a posição no canvas; a versão publicada nunca muda, e o chamado guarda a versão, a etapa e o instante em que entrou nela |
| `Subir` | fluxo de atendimento | passar o chamado à etapa seguinte do próprio fluxo, pelo botão da equipe ou pelo prazo da etapa; grava o evento `SUBIDA` e não soma em `encaminhamentos`, para o caminho previsto não contar como roteamento errado |
| `Liderança` | fluxo de atendimento | um setor com curso e semestre (`setor.curso_id` e `setor.semestre`, os dois juntos), no máximo um ativo por turma; quem é atendente dele é o líder daquela turma. O aluno só chega a ela se aceitar, e o líder (papel `LIDER`, calculado pelo setor do chamado) vê o nome, o curso, o semestre e o resumo, nunca a transcrição, o número da matrícula nem os anexos da conversa |
| `SETOR` | tipo de destino | a etapa aponta para um setor fixo e ativo da instituição; se o setor for desativado depois, a etapa não resolve |
| `COORDENACAO_CURSO` | tipo de destino | a etapa resolve para o setor de coordenação do curso da matrícula do chamado; sem coordenação a etapa não resolve |
| `LIDERANCA_SEMESTRE` | tipo de destino | a etapa resolve para a liderança do curso e do semestre da matrícula; só pode ser a primeira etapa e nunca a última, e sem liderança disponível a etapa não resolve |
## Tipos de mensagem do chamado (`TiposMensagem`, coluna `mensagem_chamado.tipo`)

| Valor gravado | Grupo | Significado |
| --- | --- | --- |
| `PUBLICA` | tipo de mensagem | mensagem que o aluno e a equipe veem |
| `NOTA` | tipo de mensagem | nota interna, só para a equipe do setor |

## Motivos de fechamento (`MotivosFechamento`, coluna `chamado.motivo_fechamento`)

| Valor gravado | Grupo | Significado |
| --- | --- | --- |
| `CONFIRMADO` | motivo de fechamento | o aluno confirmou que a resolução resolveu |
| `CANCELADO` | motivo de fechamento | o aluno cancelou o pedido antes da resolução |
| `DUPLICADO` | motivo de fechamento | a equipe marcou o chamado como repetição de outro do mesmo aluno; sai dos indicadores |
| `FECHADO_AUTOMATICAMENTE` | motivo de fechamento | o prazo de confirmação passou sem o aluno confirmar nem rejeitar |

## Prazos do atendimento (`Prazos`, chaves `Prazos:*`)

| Termo | Chave | Padrão | Significado |
| --- | --- | --- | --- |
| prazo de abandono | `Prazos:AbandonoMinutos` | 30 min | conversa com o assistente sem mensagem nova por esse tempo vira `ABANDONADA` |
| prazo de confirmação | `Prazos:ConfirmacaoDias` | 7 dias | chamado `RESOLVIDO` há esse tempo fecha sozinho com `FECHADO_AUTOMATICAMENTE` |
| prazo de rejeição | `Prazos:ConfirmacaoDias` | 7 dias | o aluno pode rejeitar a resolução até esse tempo depois dela; é o mesmo valor do prazo de confirmação, para o aluno poder rejeitar enquanto o chamado não fecha |
| prazo de lembrete | `Prazos:LembreteAguardandoDias` | 3 dias | chamado em `AGUARDANDO_ALUNO` há esse tempo gera um lembrete por e-mail, uma vez |
| prazo de resolver aguardando | `Prazos:ResolverAguardandoDias` | 7 dias | chamado em `AGUARDANDO_ALUNO` há esse tempo é resolvido pelo Sistema por falta de resposta |
| meta de primeira resposta | `Prazos:PrimeiraRespostaHoras` | 24 h | horas corridas, desde a abertura, para a primeira mensagem pública da equipe; de 1 a 8760 (AD-068) |
| meta de resolução | `Prazos:ResolucaoHoras` | 120 h | horas corridas, desde a abertura e sem contar o tempo em `AGUARDANDO_ALUNO`, para resolver o chamado; de 1 a 8760 e nunca menor que a meta de primeira resposta (AD-068) |
| `atraso` | calculado, nunca gravado | - | estado lido de um chamado `ABERTO` ou `EM_ATENDIMENTO` que passou de uma meta: `PRIMEIRA_RESPOSTA` (prevalece) ou `RESOLUCAO`; regra em `Dados/Chamados/AtrasoDoChamado.cs`. Não é o `PrazoHoras` da etapa, que só faz o chamado subir |

## Arquivos (`Armazenamento`, chaves `Armazenamento:*`)

| Termo | Chave | Significado |
| --- | --- | --- |
| `Armazenamento` | `Armazenamento:Endpoint`, `Chave`, `Segredo`, `Bucket` | o único código que fala com o MinIO (`Esclari.Api/Armazenamento.cs`): grava os bytes de anexos e PDFs sob chave nova `{instituicaoId}/{anexos ou documentos}/{guid}`, lê pela chave da linha e nunca apaga; o banco guarda só chave, hash SHA-256 e tamanho |
| `AnexoConversa` | `anexo_conversa` | o arquivo (PDF, JPG ou PNG, até 10 MB, até 3 por conversa) que o aluno anexou a uma mensagem da conversa com o assistente; vive em `{instituicaoId}/anexos-conversa/{guid}`, é lido pela IA só como contexto (nunca como fonte) e a equipe o recebe na transcrição do chamado transferido. O `Anexo` continua sendo só o do chamado |

## Tempo real (`/api/tempo-real`)

| Termo | Chave | Significado |
| --- | --- | --- |
| `sinal de mudança` | `ChamadoMudou(numero)`, `FilaMudou()` | aviso sem dado de que um chamado mudou: o hub `TempoRealHub` o manda depois do commit (`AvisarMudanca`) ao grupo `chamado:{instituicaoId}:{numero}` e às filas `fila:{instituicaoId}:{setorId}`; a tela relê pelo `GET` de sempre. O polling de 15 s do `useChamado` segue como rede de segurança (15 s sem conexão, 60 s com ela) |

## Avisos no aparelho (Web Push, chaves `Push:*`)

| Termo | Chave | Significado |
| --- | --- | --- |
| `SubscricaoPush` | `Push:ChavePublica`, `ChavePrivada`, `Assunto` | inscrição de um navegador de um usuário para receber avisos; o `endpoint` é único no banco inteiro e um novo `POST` do mesmo endpoint a move para quem ativou por último |
| `PushSaida` | `Push:*` | aviso a enviar a uma `SubscricaoPush`, com tentativas e próxima tentativa como o `EmailSaida`; o texto não é guardado, o agendador monta o JSON a partir do número do chamado |
| `Aparência` | `instituicao.nome_curto`, `cor`, `login_*`, `assistente_*`, `contato_*` | o que a instituição personaliza: cor (contraste 4,5:1 com o branco), textos do login, nome e perguntas do assistente, contato do atendimento e as imagens; todo campo é opcional e nulo é o padrão do Esclari; vive em `Esclari.Api/Instituicoes/` |
| `ImagemInstituicao` | `Armazenamento:*` | uma imagem da instituição por `tipo` (`logo`, `icone`, `login`, `assistente`), no máximo uma por tipo; trocar sobe a `versao` e grava objeto novo, remover só apaga a linha e o objeto fica no bucket |

## Base de conhecimento (`Artigo`)

| Termo | Coluna | Significado |
| --- | --- | --- |
| origem do artigo | `artigo.origem_chamado_id` | o chamado cuja resposta virou o rascunho do artigo; no máximo um artigo por chamado, só leitura depois de criado e nula nos artigos criados pelo administrador; a lista de artigos mostra "Origem: ESC-NNNNNN" (AD-070) |

## Papéis (`Papeis`, coluna `usuario_papel.papel`)

| Valor gravado | Grupo | Significado |
| --- | --- | --- |
| `equipe inicial` | conceito | administradores e atendentes que o operador cria pelo console numa instituição, sempre por convite e sem senha; nunca alunos |
| `parâmetro` | conceito | um dos sete prazos (`Prazos`) com padrão global e valor próprio opcional por instituição, ajustado pelo operador na aba "Parâmetros" do console; vazio herda o padrão |
| `prontidão` | conceito | quatro itens calculados na leitura (administrador com senha, atendente num setor, categoria com regra, artigo ativo) que dizem se a instituição já pode atender; com algum pendente, a situação é `CONFIGURANDO` |
| `Operador da plataforma` | conta | quem na equipe do Esclari gerencia as instituições; conta própria (tabela `operador_plataforma`), separada de qualquer instituição, com e-mail, senha e código do aplicativo autenticador; entra em `/plataforma` e é criada só por `dotnet api.dll plataforma operador --email <e-mail> --nome <nome>` |

## Ação do e-mail (colunas `email_saida.acao_rotulo` e `email_saida.acao_url`)

Rótulo e endereço do único botão de um e-mail (`AcaoDoEmail`). Anulável junto com `email_saida.titulo`: sem eles o e-mail sai no mesmo molde, sem título e sem botão. O `corpo` continua sendo o texto puro completo e a fonte do HTML.

## Instituição lembrada (chave `localStorage['esclari-instituicao']`)

É o slug da última instituição cujos dados públicos carregaram neste aparelho. Mora só no navegador, grava em `GET /api/instituicoes/{slug}` com `200`, apaga com `404` do mesmo slug ou ao tocar em "Trocar de instituição". Com ela, `/` (a `Raiz`) vai direto para `/{slug}`; sem ela, a `Raiz` é a escolha da instituição (busca por nome em `GET /api/instituicoes?busca=`).

## Verificação em 2 etapas (colunas `usuario.totp_segredo`, `usuario.totp_ultimo_passo`)

Código de 6 dígitos de um aplicativo autenticador (TOTP), pedido depois da senha no login, na troca de senha e na criação de senha por link. É opcional por usuário e fica ativa quando `totp_segredo` não é nulo. O segredo é guardado protegido (`IDataProtector` de propósito `acesso.totp`) e `totp_ultimo_passo` impede o mesmo código de valer duas vezes. Fora do escopo: login pelo Moodle LTI.

## Código de recuperação (tabela `codigo_recuperacao`)

Um dos 10 códigos de uso único (`xxxx-xxxx`) gerados ao ativar a verificação em 2 etapas e mostrados uma só vez. Vale no lugar do código do aplicativo. Guardado só como hash SHA-256 do código sem hífen e em minúsculas; `usado_em` marca o uso.

## Versão da sessão (coluna `usuario.versao_sessao`)

Número copiado para a claim `versao` do cookie `esclari.auth`. Quando muda (troca de senha, desativar ou redefinir o 2FA), todas as sessões abertas do usuário caem com `401`. A sessão também cai com 1 h sem uso e 8 h depois do login (claim `inicio`).

## Situação do fluxo (filtro `?situacao=` da aba Fluxos)

Agrupa os fluxos da lista em `publicado` (tem versão vigente e não tem rascunho), `rascunho` (tem rascunho, com ou sem vigente) e `sem-versao` (nem vigente nem rascunho). Deriva de `estadoDoFluxo`, que continua dando o selo da linha. A ordem da lista vem de `?ordem=categoria|recentes`; valor fora da lista vale como ausente. `GET /api/admin/fluxos` traz `publicadaEm` em cada versão (`null` no rascunho).

## Tutorial (chave `localStorage['esclari-tutorial-1-{id do usuário}']`)

Sequência de passos que destaca os itens de menu liberados pelo tipo do usuário e, na tela do Assistente, o campo de mensagem, "Anexar arquivo" e "Falar com atendente". Abre sozinho enquanto a chave não existe (e fora de `trocar-senha`), e de novo por "Tutorial" no menu da conta e na tela Conta. A chave guarda `visto` ao concluir, pular ou apertar Esc; navegar com o tutorial aberto fecha sem guardar. Mora só no navegador, e o `1` é a versão dos passos. Biblioteca: `driver.js` 1.11.0, carregada por `import()` em `acesso/tutorial.ts`.
