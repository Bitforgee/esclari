import type { ReactNode } from 'react'
import { decimalFixo, porcentagem } from '../formatos'
import { Card } from '../ui/card'
import type { Contexto } from './tipos'
import type { Indicadores } from './tipos'

export const MinimoDeCasos = 10

type Taxa = { rotulo: string; chave: keyof Indicadores; melhorSe: 'subir' | 'descer'; casos: 'conversas' | 'chamadosResolvidos' }

export const Taxas: Taxa[] = [
  { rotulo: 'Indicador principal', chave: 'indicadorPrincipal', melhorSe: 'subir', casos: 'conversas' },
  { rotulo: 'Autoatendimento', chave: 'taxaAutoatendimento', melhorSe: 'subir', casos: 'conversas' },
  { rotulo: 'Escalonamento', chave: 'taxaEscalonamento', melhorSe: 'descer', casos: 'conversas' },
  { rotulo: 'Abandono', chave: 'taxaAbandono', melhorSe: 'descer', casos: 'conversas' },
  { rotulo: 'Perguntas sem artigo', chave: 'taxaPerguntasSemArtigo', melhorSe: 'descer', casos: 'conversas' },
  { rotulo: 'Roteamento correto', chave: 'roteamentoCorreto', melhorSe: 'subir', casos: 'chamadosResolvidos' },
  { rotulo: 'Reabertura', chave: 'taxaReabertura', melhorSe: 'descer', casos: 'chamadosResolvidos' },
]

export function textoDaVariacao(atual: number, anterior: number, melhorSe: Taxa['melhorSe']) {
  const pontos = Math.round((atual - anterior) * 1000) / 10
  if (pontos === 0) return 'sem variação'
  const melhor = pontos > 0 === (melhorSe === 'subir')
  return `${pontos > 0 ? '▲' : '▼'} ${decimalFixo(Math.abs(pontos))} ${Math.abs(pontos) < 2 ? 'pt' : 'pts'} · ${melhor ? 'melhor' : 'pior'}`
}

export function variacaoDaTaxa(taxa: Taxa, atual: Indicadores, anterior?: Indicadores) {
  if (!anterior || anterior.semDados || atual.semDados) return undefined
  const [a, b] = [atual[taxa.chave], anterior[taxa.chave]] as (number | null)[]
  const casos = Math.min(atual[taxa.casos] ?? 0, anterior[taxa.casos] ?? 0)
  return a === null || b === null || casos < MinimoDeCasos ? undefined : textoDaVariacao(a, b, taxa.melhorSe)
}

export const DeAnterior = ({ texto }: { texto: string }) => (
  <span className="text-sm font-medium tabular-nums">
    {texto} <span className="font-normal text-muted-foreground">vs. período anterior</span>
  </span>
)

export function Medida({ rotulo, valor, variacao, nota, grande, alerta, className = '', children }: { rotulo: string; valor: string; variacao?: string; nota?: string; grande?: boolean; alerta?: ReactNode; className?: string; children?: ReactNode }) {
  return (
    <Card className={`min-w-0 gap-0.5 px-3 py-2 ${className}`}>
      <dt className="text-sm text-muted-foreground">{rotulo}</dt>
      <dd className="m-0 flex flex-wrap items-baseline gap-x-4">
        {alerta}
        <span className={grande ? 'font-heading text-[40px] leading-tight font-semibold tabular-nums' : 'text-2xl font-semibold tracking-tight tabular-nums'}>{valor}</span>
        {variacao && <DeAnterior texto={variacao} />}
      </dd>
      {nota && <dd className="m-0 text-sm text-muted-foreground">{nota}</dd>}
      {children && <dd className="m-0 text-sm">{children}</dd>}
    </Card>
  )
}

const Notas: Record<string, string> = {
  Autoatendimento: 'Resolvidas pelo assistente, sobre as conversas com desfecho.',
  Escalonamento: 'Transferidas a um atendente, sobre as conversas com desfecho.',
  Abandono: 'Conversas abandonadas, sobre as conversas com desfecho.',
  'Perguntas sem artigo': 'Conversas em que o assistente não achou fonte publicada.',
  'Roteamento correto': 'Resolvidos sem encaminhamento entre setores.',
  Reabertura: 'Resolvidos que o aluno reabriu.',
}

export function CartaoDaTaxa({ rotulo, c }: { rotulo: string; c: Pick<Contexto, 'dados' | 'anterior'> }) {
  const taxa = Taxas.find((t) => t.rotulo === rotulo)!
  const valor = c.dados[taxa.chave] as number | null
  return <Medida rotulo={rotulo} valor={valor === null ? '—' : porcentagem(valor)} variacao={variacaoDaTaxa(taxa, c.dados, c.anterior)} nota={Notas[rotulo]} />
}
