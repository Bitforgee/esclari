import { useMutation, useQuery } from '@tanstack/react-query'
import { ArrowUp, ChevronRight, Hand, MessageCircleQuestion, ShieldAlert, SquarePen } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent, type ReactNode } from 'react'
import { Link, useLocation, useParams } from 'react-router'
import { BotaoAcao, comAvisoDeLimite, useUmClique } from '../acao'
import { api, type Matricula } from '../api'
import { Contato, SimboloDoEsclari, temContato, urlDaImagem, useAparencia, type InstituicaoPublica } from '../aparencia'
import { Estados, useChamado, type Anexo } from '../chamado'
import { errosDeCampo } from '../ErroDe'
import { plural } from '../formatos'
import { ProximoPasso } from '../chamados/Chamados'
import { imagensDe, LinkDeAnexo, type ImagemDaConversa } from '../LinkDeAnexo'
import { Literal } from '../Literal'
import { Balao } from '../Balao'
import { Links, separarLinks } from '../LinksDaResposta'
import { useSessao } from '../sessao'
import { Alert } from '../ui/alert'
import { Button } from '../ui/button'
import { Conversation, ConversationContent } from '../ui/conversation'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '../ui/dialog'
import { Label } from '../ui/label'
import { NativeSelect, NativeSelectOption } from '../ui/native-select'
import { Spinner } from '../ui/spinner'
import { Textarea } from '../ui/textarea'
import { Tooltip, TooltipContent, TooltipTrigger } from '../ui/tooltip'
import { AjudaDosAnexos, BotaoAnexar, Selos, useAnexos, type Anexos } from './Anexos'

type Tipo = 'resposta' | 'pergunta' | 'sem_base' | 'transferir' | 'fora_do_escopo'
type Mensagem = { autor: 'ALUNO' | 'ASSISTENTE'; texto: string; tipo?: Tipo; em: string; anexos?: Anexo[] }
type Resposta = { tipo: Tipo; texto: string }
type Transferencia = { numero: string; estado: string; setor: string; prazoPrimeiraRespostaHoras?: number }
type Confirmar = 'atendente' | 'encerrar'

const AvisoExterno =
  'Suas mensagens são analisadas por um serviço externo de inteligência artificial, com servidores fora do Brasil. Não escreva CPF, matrícula, telefone ou dados de saúde.'
const AvisoResposta = 'Resposta gerada por IA com base nas orientações da instituição.'
const LimiteDoAluno = 10
const AvisoLideranca =
  'Sua dúvida vai primeiro para a liderança do seu semestre, formada por estudantes da sua turma. A liderança vê seu nome, curso, semestre, um resumo da dúvida e a conversa com o assistente. Os anexos da conversa não são mostrados.'

function situacao(mensagens: Mensagem[], explicar: boolean) {
  const ultima = mensagens.at(-1)
  const noLimite = mensagens.filter((m) => m.autor === 'ALUNO').length >= LimiteDoAluno
  return { ultima: ultima?.tipo, noLimite, destaque: explicar || ultima?.tipo === 'sem_base' || noLimite }
}

function podeConfirmar(confirmar: Confirmar | undefined, conversaId: number | undefined, descricao: string, ativas: number, matriculaId: string, assuntoPendente: boolean) {
  if (confirmar === 'encerrar') return true
  const pedido = conversaId !== undefined || (descricao.trim().length > 0 && descricao.length <= 2000)
  return pedido && !assuntoPendente && (ativas <= 1 || matriculaId !== '')
}

function corpoDaMensagem(mensagem: string, arquivos: File[]) {
  if (arquivos.length === 0) return { mensagem }
  const form = new FormData()
  form.append('mensagem', mensagem)
  for (const a of arquivos) form.append('anexos', a)
  return form
}

function perguntar(conversaId: number | undefined, mensagem: string, arquivos: File[]) {
  const url = conversaId === undefined ? '/api/conversas' : `/api/conversas/${conversaId}/mensagens`
  return api<{ conversaId?: number; resposta: Resposta }>(url, corpoDaMensagem(mensagem, arquivos))
}

type Assunto = { id: number; nome: string; padrao: boolean }

function useDestino(aberto: boolean, conversaId: number | undefined, ativas: Matricula[], matriculaId: string, categoriaId: number | undefined) {
  const matricula = ativas.length > 1 ? matriculaId : ''
  const consulta = new URLSearchParams({ ...(matricula && { matriculaId: matricula }), ...(categoriaId !== undefined && { categoriaId: String(categoriaId) }) }).toString()
  const { data, isError, isLoading, isPlaceholderData } = useQuery({
    queryKey: ['destino', conversaId, matricula, categoriaId],
    queryFn: () => api<{ lideranca: boolean; opcoes?: Assunto[] }>(`/api/conversas/${conversaId}/destino${consulta && `?${consulta}`}`),
    enabled: aberto && conversaId !== undefined && (ativas.length <= 1 || matriculaId !== ''),
    placeholderData: (anterior, de) => (de?.queryKey[1] === conversaId && de?.queryKey[2] === matricula ? anterior : undefined),
    retry: false,
    gcTime: 0,
  })
  const opcoes = data?.opcoes ?? []
  const assuntoPendente = isLoading || isPlaceholderData || (opcoes.length > 0 && categoriaId === undefined)
  return { lideranca: data?.lideranca === true, falhou: isError, opcoes, assuntoPendente }
}

type Envio = { mensagem: string; reenvio?: boolean }
type Efeitos = { adicionar: (novas: Mensagem[]) => void; abrirConversa: (id: number) => void; limparTexto: () => void; zerarAvaliacao: () => void; enviou: () => void }

async function enviarMensagem({ mensagem, reenvio }: Envio, arquivos: File[], conversaId: number | undefined, efeitos: Efeitos) {
  const agora = () => new Date().toISOString()
  if (arquivos.length === 0) {
    if (!reenvio) efeitos.adicionar([{ autor: 'ALUNO', texto: mensagem, em: agora() }])
    efeitos.limparTexto()
  }
  efeitos.zerarAvaliacao()
  const r = await perguntar(conversaId, mensagem, arquivos)
  if (r.conversaId) efeitos.abrirConversa(r.conversaId)
  const doAluno: Mensagem[] = arquivos.length === 0 ? [] : [{ autor: 'ALUNO', texto: mensagem, em: agora(), anexos: await anexosDaUltima((r.conversaId ?? conversaId)!) }]
  efeitos.adicionar([...doAluno, { autor: 'ASSISTENTE', texto: r.resposta.texto, tipo: r.resposta.tipo, em: agora() }])
  if (doAluno.length > 0) {
    efeitos.limparTexto()
    efeitos.enviou()
  }
}

async function anexosDaUltima(conversaId: number): Promise<Anexo[]> {
  try {
    const { mensagens } = await api<{ mensagens: { autor: string; anexos: Anexo[] }[] }>(`/api/conversas/${conversaId}`)
    return mensagens.filter((m) => m.autor === 'ALUNO').at(-1)?.anexos ?? []
  } catch {
    return []
  }
}

function transferir(conversaId: number | undefined, descricao: string, matriculaId: number | undefined, categoriaId: number | undefined) {
  return conversaId === undefined
    ? api<Transferencia>('/api/atendimento-direto', { descricao, matriculaId })
    : api<Transferencia>(`/api/conversas/${conversaId}/transferir`, { matriculaId, categoriaId })
}

function Conversa({ mensagens, fuso, digitando, foto, depois }: { mensagens: Mensagem[]; fuso: string; digitando: boolean; foto?: { src: string; alt: string }; depois: ReactNode }) {
  const galeria: ImagemDaConversa[] = imagensDe(mensagens.flatMap((m) => m.anexos ?? []), '/api/conversas/anexos')
  return (
    <Conversation className="overflow-y-visible">
      <ConversationContent className="gap-2 px-0 py-2" scrollClassName="[scrollbar-gutter:auto]!">
        {mensagens.map((m, i) => {
          const { texto, links } = m.autor === 'ASSISTENTE' ? separarLinks(m.texto) : { texto: m.texto, links: [] }
          return (
            <Balao key={i} doAluno={m.autor === 'ALUNO'} texto={texto} comLinks={m.autor === 'ASSISTENTE'} em={m.em} fuso={fuso} foto={m.autor === 'ASSISTENTE' ? foto : undefined}>
              {m.anexos?.map((a) => <LinkDeAnexo key={a.id} href={`/api/conversas/anexos/${a.id}`} nome={a.nome} tamanho={a.tamanho} tipo={a.tipo} galeria={galeria} />)}
              {links.length > 0 && <Links links={links} />}
              {m.tipo === 'resposta' && <div className="text-xs text-muted-foreground">{AvisoResposta}</div>}
            </Balao>
          )
        })}
        {digitando && (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Spinner aria-label="Digitando" />
            digitando…
          </div>
        )}
        {depois}
      </ConversationContent>
    </Conversation>
  )
}

type Seguimento = { ultima?: Tipo; desfecho: string | null; explicar: boolean; transferir: () => void }

function Seguimento({ ultima, desfecho, explicar, transferir, pendente }: Seguimento & { pendente: boolean }) {
  return (
    <>
      {explicar && desfecho !== 'TRANSFERIDA' && <p className="my-2">Quer explicar melhor ou falar com um atendente?</p>}
      {ultima === 'transferir' && !desfecho && (
        <BotaoAcao pendente={pendente} className="my-2" onClick={transferir}>
          Confirmar transferência
        </BotaoAcao>
      )}
    </>
  )
}

const avaliavel = (ultima: Tipo | undefined, avaliada: boolean | undefined, desfecho: string | null, erro: Error | null) => ultima === 'resposta' && !avaliada && !desfecho && !erro

function Avaliacao({ avaliar, pendente }: { avaliar: (resolveu: boolean) => void; pendente: boolean }) {
  return (
    <div className="flex items-center gap-2">
      <span>Isso resolveu?</span>
      <Button size="sm" variant="outline" onClick={() => avaliar(true)} disabled={pendente}>
        Sim
      </Button>
      <Button size="sm" variant="outline" onClick={() => avaliar(false)} disabled={pendente}>
        Não
      </Button>
    </div>
  )
}

const fotoDoAssistente = (slug: string | undefined, ap: InstituicaoPublica) =>
  slug && ap.imagens.assistente ? { src: urlDaImagem(slug, 'assistente', ap.imagens.assistente), alt: ap.assistente.nome ?? 'Assistente' } : undefined

const FraseBase = 'Respostas com base nas normas da instituição.'
const PerguntasPadrao = ['Como emito o boleto do semestre?', 'Posso abonar falta com atestado?']
const EmAberto = ['ABERTO', 'EM_ATENDIMENTO', 'AGUARDANDO_ALUNO']

function SolicitacaoEmAberto() {
  const { slug } = useParams()
  const { data } = useQuery({ queryKey: ['/api/chamados?escopo=meus'], queryFn: () => api<{ numero: string; estado: string; criadoEm: string }[]>('/api/chamados?escopo=meus') })
  const c = data?.filter((x) => EmAberto.includes(x.estado)).sort((a, b) => b.criadoEm.localeCompare(a.criadoEm))[0]
  if (!c) return null
  return (
    <Link to={`/${slug}/chamados/${c.numero}`} className="flex flex-col gap-0.5 border-l-2 border-primary py-1 ps-3 text-foreground no-underline hover:bg-accent">
      <span className="font-medium">Sua solicitação <Literal>{c.numero}</Literal> · {Estados[c.estado]}</span>
      <span className="text-sm text-muted-foreground">{ProximoPasso[c.estado]}</span>
    </Link>
  )
}

function Perguntas({ perguntas, perguntar, pendente }: { perguntas: string[]; perguntar: (p: string) => void; pendente: boolean }) {
  return (
    <ul className="m-0 flex w-full list-none flex-col p-0">
      {perguntas.map((p) => (
        <li key={p}>
          <button type="button" disabled={pendente} onClick={() => perguntar(p)} data-foco="dentro" className="flex min-h-12 w-full items-center gap-3 rounded-xs border-b px-2 py-2 text-start text-base hover:bg-accent focus-visible:bg-accent focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50">
            <MessageCircleQuestion aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" />
            <span className="flex-1">{p}</span>
            <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
          </button>
        </li>
      ))}
    </ul>
  )
}

function BoasVindas({ ap, foto, perguntar, pendente }: { ap: InstituicaoPublica; foto?: { src: string; alt: string }; perguntar: (p: string) => void; pendente: boolean }) {
  const perguntas = ap.assistente.perguntas.length ? ap.assistente.perguntas : PerguntasPadrao
  return (
    <section className="my-6 flex flex-col items-start gap-3">
      <h2 className="m-0 font-heading text-2xl font-semibold tracking-tight">{`Atendimento ao estudante · ${ap.nomeCurto ?? ap.nome}`}</h2>
      <p className="m-0 text-muted-foreground">{ap.assistente.boasVindas ?? FraseBase}</p>
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <img src={foto?.src ?? SimboloDoEsclari} alt="" width={32} height={32} className="size-8 shrink-0 rounded-full object-cover" />
        <span>{ap.assistente.nome ? `${ap.assistente.nome}, assistente virtual` : 'Assistente virtual'}</span>
      </div>
      <SolicitacaoEmAberto />
      <Perguntas perguntas={perguntas} perguntar={perguntar} pendente={pendente} />
    </section>
  )
}

function PrazoDaEquipe({ horas }: { horas?: number }) {
  if (!horas) return null
  return <p className="m-0 text-sm font-medium">{`A equipe responde em até ${plural(horas, 'hora', 'horas')}`}</p>
}

function Transferido({ transferido, fuso, contato }: { transferido: Transferencia; fuso: string; contato: InstituicaoPublica['contato'] }) {
  const { slug } = useParams()
  const { chamado } = useChamado(transferido.numero)
  return (
    <>
      <section className="my-2 flex flex-col gap-2 rounded-md border p-4">
        <h2 className="m-0 text-base font-semibold">Sua solicitação <Literal>{transferido.numero}</Literal> foi para {transferido.setor}</h2>
        <PrazoDaEquipe horas={transferido.prazoPrimeiraRespostaHoras} />
        <p className="m-0 text-sm">A resposta chega em Solicitações e no seu e-mail.</p>
        {temContato(contato) && (
          <section className="flex flex-col gap-1">
            <h3 className="m-0 text-sm font-semibold">Contato do atendimento</h3>
            <Contato contato={contato} />
          </section>
        )}
        <Button asChild className="self-start">
          <Link to={`/${slug}/chamados/${transferido.numero}`}>Ver solicitação</Link>
        </Button>
      </section>
      <div className="my-2 flex flex-col gap-2">
        {chamado?.mensagens
          .filter((m) => m.tipo === 'PUBLICA')
          .map((m) => (
            <Balao key={m.id} doAluno={m.doAluno} autor={m.doAluno ? undefined : m.autor} texto={m.texto} em={m.criadaEm} fuso={fuso} />
          ))}
      </div>
    </>
  )
}

function enviarComEnter(e: KeyboardEvent<HTMLTextAreaElement>, vazio: boolean) {
  if (e.key !== 'Enter' || e.shiftKey || e.nativeEvent.isComposing) return
  e.preventDefault()
  if (!vazio) e.currentTarget.form?.requestSubmit()
}

type EntradaProps = {
  noLimite: boolean
  texto: string
  setTexto: (t: string) => void
  enviar: (e: FormEvent) => void
  pendente: boolean
  destaque: boolean
  emConversa: boolean
  confirmar: (qual: Confirmar) => void
  anexos: Anexos
}

function Entrada({ noLimite, texto, setTexto, enviar, pendente, destaque, emConversa, confirmar, anexos }: EntradaProps) {
  const vazio = pendente || !texto.trim()
  const atendente = (
    <Button type="button" size="sm" variant={destaque ? 'default' : 'outline'} data-tutorial="atendente" onClick={() => confirmar('atendente')}>
      <Hand aria-hidden="true" className="max-[379px]:hidden" />
      Falar com atendente
    </Button>
  )
  const encerrar = emConversa && (
    <Button type="button" size="sm" variant="outline" onClick={() => confirmar('encerrar')}>
      Encerrar conversa
    </Button>
  )
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-2">
        {atendente}
        {encerrar}
      </div>
      {!noLimite && (
        <form onSubmit={enviar} className="flex flex-col gap-1">
          <div data-testid="compositor" className="flex flex-col overflow-hidden rounded-3xl border border-input bg-background focus-within:border-ring">
            <Selos anexos={anexos} />
            <Label htmlFor="mensagem" className="sr-only">
              Mensagem
            </Label>
            <div className="flex items-end gap-2 p-2">
              <BotaoAnexar anexos={anexos} />
              <Textarea
                id="mensagem"
                data-tutorial="mensagem"
                name="mensagem"
                autoComplete="off"
                rows={1}
                maxLength={1000}
                value={texto}
                onChange={(e) => setTexto(e.target.value)}
                onKeyDown={(e) => enviarComEnter(e, vazio)}
                placeholder="Pergunte à instituição…"
                className="max-h-[min(30dvh,calc(4lh_+_1.25rem))] min-h-11 flex-1 resize-none overflow-y-auto border-0 px-1 py-2.5"
              />
              <Button type="submit" size="icon" className="size-11 shrink-0 rounded-full" aria-label="Enviar" aria-disabled={vazio} disabled={vazio}>
                {pendente ? <Spinner /> : <ArrowUp aria-hidden="true" />}
              </Button>
            </div>
          </div>
          {(anexos.foco || anexos.escolhidos.length > 0) && <p className="m-0 px-3 text-xs text-muted-foreground">{AjudaDosAnexos}</p>}
        </form>
      )}
    </div>
  )
}

type ModalProps = {
  confirmar?: Confirmar
  lideranca: boolean
  falhou: boolean
  opcoes: Assunto[]
  categoriaId?: number
  setCategoriaId: (id: number) => void
  recusa: string
  fechar: () => void
  emConversa: boolean
  descricao: string
  setDescricao: (d: string) => void
  ativas: Matricula[]
  matriculaId: string
  setMatriculaId: (id: string) => void
  pronto: boolean
  confirmarAcao: () => void
}

const TextoPadrao = 'Sua conversa será enviada a um atendente da instituição, que responde por aqui.'
const TextoSemPrevia = 'Não foi possível confirmar para onde sua dúvida vai. Feche esta janela e tente de novo.'

function textoDoDestino(lideranca: boolean, falhou: boolean) {
  if (falhou) return TextoSemPrevia
  return lideranca ? AvisoLideranca : TextoPadrao
}

function EscolhaDoAssunto({ opcoes, categoriaId, setCategoriaId }: Pick<ModalProps, 'opcoes' | 'categoriaId' | 'setCategoriaId'>) {
  if (opcoes.length === 0) return null
  return (
    <fieldset className="m-0 flex min-w-0 flex-col border-0 p-0">
      <legend className="mb-1 p-0 text-sm font-medium">Sobre o que é seu pedido?</legend>
      {opcoes.map((o) => (
        <Label key={o.id} className="min-h-11 cursor-pointer gap-3 leading-snug">
          <input type="radio" name="assunto" className="size-5 shrink-0 accent-primary" checked={categoriaId === o.id} onChange={() => setCategoriaId(o.id)} />
          <span className="min-w-0 [overflow-wrap:anywhere]">{o.padrao ? 'Outro assunto' : o.nome}</span>
        </Label>
      ))}
    </fieldset>
  )
}

function PedidoAoAtendente({ opcoes, categoriaId, setCategoriaId, recusa, emConversa, lideranca, falhou, descricao, setDescricao, ativas, matriculaId, setMatriculaId }: Omit<ModalProps, 'confirmar' | 'fechar' | 'pronto' | 'confirmarAcao'>) {
  return (
    <div className="flex flex-col gap-3">
      <p>{textoDoDestino(lideranca, falhou)}</p>
      {recusa && <Alert variant="destructive">{recusa}</Alert>}
      <EscolhaDoAssunto opcoes={opcoes} categoriaId={categoriaId} setCategoriaId={setCategoriaId} />
      {!emConversa && (
        <div className="flex flex-col gap-2">
          <Label htmlFor="descricao">Descreva seu pedido</Label>
          <Textarea id="descricao" name="descricao" autoComplete="off" rows={3} maxLength={2000} value={descricao} onChange={(e) => setDescricao(e.target.value)} />
        </div>
      )}
      {ativas.length > 1 && (
        <div className="flex flex-col gap-2">
          <Label htmlFor="matricula">Matrícula</Label>
          <NativeSelect id="matricula" value={matriculaId} onChange={(e) => setMatriculaId(e.target.value)}>
            <NativeSelectOption value="">Escolha a matrícula</NativeSelectOption>
            {ativas.map((m) => (
              <NativeSelectOption key={m.id} value={m.id} translate="no">{`${m.numero} — ${m.curso}`}</NativeSelectOption>
            ))}
          </NativeSelect>
        </div>
      )}
    </div>
  )
}

const rotulosDaConfirmacao = (encerrar: boolean, lideranca: boolean) => ['Voltar à conversa', encerrar ? 'Encerrar conversa' : lideranca ? 'Enviar à liderança' : 'Falar com atendente']

function Confirmacao({ confirmar, fechar, pronto, confirmarAcao, ...pedido }: ModalProps) {
  const encerrar = confirmar === 'encerrar'
  const aLideranca = !encerrar && pedido.lideranca
  const [recusar, aceitar] = rotulosDaConfirmacao(encerrar, aLideranca)
  return (
    <Dialog open={!!confirmar} onOpenChange={fechar}>
      <DialogContent aria-describedby={undefined}>
        <DialogHeader>
          <DialogTitle>{encerrar ? 'Encerrar a conversa?' : 'Falar com um atendente?'}</DialogTitle>
        </DialogHeader>
        {encerrar ? <p>A conversa será encerrada.</p> : <PedidoAoAtendente {...pedido} />}
        <DialogFooter>
          <Button variant="outline" onClick={fechar}>
            {recusar}
          </Button>
          <Button onClick={confirmarAcao} disabled={!pronto || (!encerrar && pedido.falhou)}>
            {aceitar}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function BotaoNovaConversa({ aoClicar }: { aoClicar: () => void }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button type="button" variant="outline" size="sm" className="h-11 self-start" data-tutorial="nova-conversa" onClick={aoClicar}>
          <SquarePen aria-hidden="true" />
          Nova conversa
        </Button>
      </TooltipTrigger>
      <TooltipContent>Nova conversa (Ctrl+Shift+O)</TooltipContent>
    </Tooltip>
  )
}

function ConfirmarNovaConversa({ aberto, fechar, confirmar }: { aberto: boolean; fechar: () => void; confirmar: () => void }) {
  return (
    <Dialog open={aberto} onOpenChange={(a) => !a && fechar()}>
      <DialogContent aria-describedby={undefined}>
        <DialogHeader>
          <DialogTitle>Começar uma nova conversa?</DialogTitle>
        </DialogHeader>
        <p>A conversa atual não poderá ser retomada aqui.</p>
        <DialogFooter>
          <Button variant="outline" onClick={fechar}>
            Voltar à conversa
          </Button>
          <Button onClick={confirmar}>Nova conversa</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function useAtalhoDaBarra() {
  useEffect(() => {
    const tecla = (e: globalThis.KeyboardEvent) => {
      if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey || document.querySelector('[role="dialog"]')) return
      const el = document.activeElement
      if (el instanceof HTMLElement && (el.matches('input, textarea, select') || el.isContentEditable)) return
      const campo = document.getElementById('mensagem')
      if (!campo) return
      e.preventDefault()
      campo.focus()
    }
    window.addEventListener('keydown', tecla)
    return () => window.removeEventListener('keydown', tecla)
  }, [])
}

function useFimDaConversa(quantas: number, pendente: boolean, erro: Error | null, arquivos: number) {
  useEffect(() => {
    const pagina = document.scrollingElement
    if (pagina && quantas > 0) pagina.scrollTop = pagina.scrollHeight
  }, [quantas, pendente, erro, arquivos])
}

function Encerrada({ desfecho }: { desfecho: string }) {
  return <Alert>{desfecho === 'RESOLVIDA_AUTOATENDIMENTO' ? 'Que bom que resolveu! Conversa encerrada.' : 'Conversa encerrada.'}</Alert>
}

function Erro({ erro }: { erro: Error | null }) {
  return erro && (
    <Alert variant="destructive" className="mt-3">
      {erro.message}
    </Alert>
  )
}

function FalhaDoEnvio({ erro, reenviar, pendente }: { erro: Error; reenviar: () => void; pendente: boolean }) {
  return (
    <Alert variant="destructive">
      <span>{erro.message}</span>
      <BotaoAcao type="button" pendente={pendente} size="sm" variant="outline" className="mt-2 justify-self-start" onClick={reenviar}>
        Reenviar
      </BotaoAcao>
    </Alert>
  )
}

export { separarLinks }

export function Assistente() {
  const { me } = useSessao()
  const { slug } = useParams()
  const ap = useAparencia(slug, me.instituicao.nome)
  const foto = fotoDoAssistente(slug, ap)
  const fuso = me.instituicao.fuso
  const ativas = me.matriculas.filter((m) => m.situacao === 'ATIVA')
  const [matriculaId, setMatriculaId] = useState('')
  const [descricao, setDescricao] = useState('')
  const [transferido, setTransferido] = useState<Transferencia>()
  const [conversaId, setConversaId] = useState<number>()
  const [mensagens, setMensagens] = useState<Mensagem[]>([])
  const [texto, setTexto] = useState('')
  const [desfecho, setDesfecho] = useState<string | null>(null)
  const [avaliada, setAvaliada] = useState<boolean>()
  const [explicar, setExplicar] = useState(false)
  const [confirmar, setConfirmar] = useState<Confirmar>()
  const [categoriaId, setCategoriaId] = useState<number>()
  const [recusa, setRecusa] = useState('')
  const [nova, setNova] = useState(false)
  const geracao = useRef(0)
  const local = useLocation()
  const primeiraVez = useRef(true)
  const { lideranca, falhou, opcoes, assuntoPendente } = useDestino(confirmar === 'atendente', conversaId, ativas, matriculaId, categoriaId)
  const anexos = useAnexos()
  const envio = useMutation({
    mutationFn: (pedido: Envio) => {
      const g = geracao.current
      const viva = <A extends unknown[]>(f: (...a: A) => void) => (...a: A) => {
        if (g === geracao.current) f(...a)
      }
      return enviarMensagem(pedido, anexos.escolhidos, conversaId, {
        adicionar: viva((novas: Mensagem[]) => setMensagens((m) => [...m, ...novas])),
        abrirConversa: viva(setConversaId),
        limparTexto: viva(() => setTexto('')),
        zerarAvaliacao: viva(() => {
          setAvaliada(false)
          setExplicar(false)
        }),
        enviou: viva(anexos.enviou),
      })
    },
  })
  const acao = useMutation({ mutationFn: (passo: () => Promise<void>) => passo().catch(comAvisoDeLimite) })
  const mandar = useUmClique(envio.mutate)
  const fazer = useUmClique(acao.mutate)
  const { ultima, noLimite, destaque } = situacao(mensagens, explicar)
  const emConversa = conversaId !== undefined
  const terminada = !!desfecho || !!transferido
  const andamento = emConversa && !terminada
  useAtalhoDaBarra()
  useFimDaConversa(mensagens.length, envio.isPending, envio.error, anexos.escolhidos.length)

  function reiniciar() {
    geracao.current += 1
    envio.reset()
    acao.reset()
    setConversaId(undefined)
    setMensagens([])
    setTexto('')
    setDesfecho(null)
    setAvaliada(undefined)
    setExplicar(false)
    setTransferido(undefined)
    setConfirmar(undefined)
    setDescricao('')
    setMatriculaId('')
    anexos.reiniciar()
    requestAnimationFrame(() => document.getElementById('mensagem')?.focus())
  }

  const pedirNova = () => (andamento ? setNova(true) : reiniciar())

  useEffect(() => {
    if (primeiraVez.current) {
      primeiraVez.current = false
      return
    }
    const pediu = (local.state as { nova?: number } | null)?.nova
    if (!andamento) {
      if (mensagens.length > 0 || terminada) reiniciar()
    } else if (pediu) setNova(true)
  }, [local.key])

  function enviar(e: FormEvent) {
    e.preventDefault()
    mandar({ mensagem: texto })
  }

  function avaliar(resolveu: boolean) {
    fazer(async () => {
      const r = await api<{ desfecho: string | null }>(`/api/conversas/${conversaId}/avaliacao`, { resolveu })
      setAvaliada(true)
      setDesfecho(r.desfecho)
      setExplicar(!resolveu)
    })
  }

  function confirmarAcao() {
    const qual = confirmar
    setConfirmar(undefined)
    fazer(async () => {
      if (qual === 'encerrar') setDesfecho((await api<{ desfecho: string }>(`/api/conversas/${conversaId}/encerrar`, {})).desfecho)
      else await pedirAtendente()
    })
  }

  async function pedirAtendente() {
    try {
      setTransferido(await transferir(conversaId, descricao, ativas.length > 1 ? Number(matriculaId) : undefined, categoriaId))
      setDesfecho('TRANSFERIDA')
    } catch (erro) {
      const motivo = errosDeCampo(erro).categoriaId
      if (!motivo) throw erro
      setCategoriaId(undefined)
      setRecusa(motivo)
      setConfirmar('atendente')
    }
  }

  function abrir(qual: Confirmar) {
    if (qual === 'atendente') setDescricao(texto)
    setCategoriaId(undefined)
    setRecusa('')
    setConfirmar(qual)
  }

  return (
    <div className="mx-auto -mb-4 flex min-h-[calc(100svh-49px-1rem-var(--barra,0px))] w-full max-w-3xl flex-col md:-mb-6 md:min-h-[calc(100svh-49px-1.5rem)]">
      <p className="my-2 flex gap-2 text-xs text-muted-foreground">
        <ShieldAlert aria-hidden="true" className="size-3.5 shrink-0" />
        {AvisoExterno}
      </p>
      {mensagens.length > 0 && <BotaoNovaConversa aoClicar={pedirNova} />}
      {mensagens.length === 0 && <BoasVindas ap={ap} foto={foto} perguntar={(p) => mandar({ mensagem: p })} pendente={envio.isPending} />}
      <Conversa
        mensagens={mensagens}
        fuso={fuso}
        digitando={envio.isPending}
        foto={foto}
        depois={
          <>
            {envio.error && <FalhaDoEnvio erro={envio.error} reenviar={() => mandar({ ...envio.variables!, reenvio: true })} pendente={envio.isPending} />}
            {avaliavel(ultima, avaliada, desfecho, envio.error) && <Avaliacao avaliar={avaliar} pendente={acao.isPending} />}
          </>
        }
      />
      <Seguimento ultima={ultima} desfecho={desfecho} explicar={explicar} transferir={() => abrir('atendente')} pendente={acao.isPending} />
      {transferido ? (
        <>
          <Transferido transferido={transferido} fuso={fuso} contato={ap.contato} />
          <BotaoNovaConversa aoClicar={pedirNova} />
        </>
      ) : desfecho ? (
        <>
          <Encerrada desfecho={desfecho} />
          <div className="mt-2">
            <BotaoNovaConversa aoClicar={pedirNova} />
          </div>
        </>
      ) : (
        <div className="sticky bottom-[var(--barra,0px)] z-10 mt-auto bg-background pt-2 pb-1.5">
          <Entrada noLimite={noLimite} texto={texto} setTexto={setTexto} enviar={enviar} pendente={envio.isPending} destaque={destaque} emConversa={emConversa} confirmar={abrir} anexos={anexos} />
        </div>
      )}
      <Erro erro={acao.error} />
      <ConfirmarNovaConversa
        aberto={nova}
        fechar={() => setNova(false)}
        confirmar={() => {
          setNova(false)
          reiniciar()
        }}
      />
      <Confirmacao
        confirmar={confirmar}
        lideranca={lideranca}
        falhou={falhou}
        opcoes={opcoes}
        categoriaId={categoriaId}
        setCategoriaId={setCategoriaId}
        recusa={recusa}
        fechar={() => setConfirmar(undefined)}
        emConversa={emConversa}
        descricao={descricao}
        setDescricao={setDescricao}
        ativas={ativas}
        matriculaId={matriculaId}
        setMatriculaId={setMatriculaId}
        pronto={podeConfirmar(confirmar, conversaId, descricao, ativas.length, matriculaId, assuntoPendente)}
        confirmarAcao={confirmarAcao}
      />
    </div>
  )
}
