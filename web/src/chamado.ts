import { HubConnectionState } from '@microsoft/signalr'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from './api'
import { useChamadoAberto, useEstadoDaConexao } from './tempo-real'

export type Fonte = { tipo: 'ARTIGO' | 'DOCUMENTO'; versaoArtigoId: number | null; versaoDocumentoId: number | null; titulo: string; numero: number; trechos: string[]; atualizado: boolean }
export type Anexo = { id: number; nome: string; tipo: string; tamanho: number }
export type MensagemChamado = { id: number; tipo: 'PUBLICA' | 'NOTA'; texto: string; autor: string; doAluno: boolean; criadaEm: string; anexos?: Anexo[] }
export type Evento = { tipo: string; ator: string; doAluno: boolean; de: string | null; para: string | null; detalhe: string | null; criadoEm: string }

export type DoFluxo = { versao: number; caminho: { ordem: number; total: number }; etapa: number; total: number; destino: string }

export type Chamado = {
  numero: string
  titulo: string
  estado: string
  motivoFechamento: string | null
  numeroOriginal?: string | null
  setorId?: number
  setor: string
  categoria: string
  responsavel: string | null
  criadoEm: string
  resolvidoEm: string | null
  matricula: { numero: string | null; curso: string; semestre: number }
  solicitante: string | null
  resumo: string | null
  origemCategoria: string | null
  transcricao: { autor: string; texto: string; criadaEm: string; fontes?: Fonte[] | null; anexos?: Anexo[] }[]
  mensagens: MensagemChamado[]
  eventos: Evento[] | null
  acoes: string[]
  setores?: { id: number; nome: string }[] | null
  categorias?: { id: number; nome: string }[] | null
  fluxo?: DoFluxo | null
  prazoPrimeiraRespostaEm?: string | null
  artigoDaResposta?: 'PODE_CRIAR' | 'CRIADO'
}

export const Estados: Record<string, string> = {
  ABERTO: 'Aberto',
  EM_ATENDIMENTO: 'Em atendimento',
  AGUARDANDO_ALUNO: 'Aguardando aluno',
  RESOLVIDO: 'Resolvido',
  FECHADO: 'Fechado',
}

const estado = (v: string | null) => (v === null ? '—' : (Estados[v] ?? v))
function atribuicao(e: Evento) {
  if (!e.para) return `${e.ator} tirou ${e.de} da responsabilidade`
  if (e.para !== e.ator) return `${e.ator} atribuiu a ${e.para}`
  return e.de ? `${e.ator} assumiu a solicitação no lugar de ${e.de}` : `${e.ator} assumiu a solicitação`
}
const semAutor = (e: Evento) => e.tipo === 'SUBIDA' && e.ator === 'Sistema'
function subida(e: Evento) {
  if (!semAutor(e)) return `${e.ator} subiu o chamado de ${e.de} para ${e.para}`
  return `O chamado subiu de ${e.de} para ${e.para}.${e.detalhe ? ' ' + e.detalhe : ''}`
}
const Frases: Record<string, (e: Evento) => string> = {
  CRIACAO: (e) => `${e.ator} abriu a solicitação`,
  TRANSICAO: (e) => `${e.ator} mudou o estado de ${estado(e.de)} para ${estado(e.para)}`,
  ATRIBUICAO: atribuicao,
  LEMBRETE: (e) => `${e.ator} enviou um lembrete ao aluno`,
  NOTA: (e) => `${e.ator} escreveu uma nota interna`,
  RESPOSTA: (e) => `${e.ator} respondeu ${e.doAluno ? 'à equipe' : 'ao aluno'}`,
  ANEXO: (e) => `${e.ator} anexou um arquivo`,
  ENCAMINHAMENTO: (e) => `${e.ator} encaminhou de ${e.de} para ${e.para}`,
  RECLASSIFICACAO: (e) => `${e.ator} mudou a categoria de ${e.de} para ${e.para}`,
  SUBIDA: subida,
}

export function frase(e: Evento) {
  const texto = Frases[e.tipo]?.(e) ?? `${e.ator} · ${e.tipo}`
  return e.detalhe && !semAutor(e) ? `${texto} · ${e.detalhe}` : texto
}

export const IntervaloAtualizacao = 15_000
export const IntervaloComConexao = 60_000

export function useChamado(numero?: string) {
  const cliente = useQueryClient()
  const chave = ['chamado', numero]
  const conexao = useEstadoDaConexao()
  useChamadoAberto(numero)
  const { data, error, refetch } = useQuery({
    queryKey: chave,
    queryFn: () => api<Chamado>(`/api/chamados/${numero}`),
    enabled: !!numero,
    refetchInterval: conexao === HubConnectionState.Connected ? IntervaloComConexao : IntervaloAtualizacao,
    refetchIntervalInBackground: true,
  })
  return {
    chamado: data,
    erro: error ?? undefined,
    carregar: async () => void (await refetch()),
    setChamado: (c: Chamado) => cliente.setQueryData(chave, c),
  }
}
