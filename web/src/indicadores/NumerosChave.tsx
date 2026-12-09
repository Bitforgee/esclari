import { TriangleAlert } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link, useParams } from 'react-router'
import { numero, plural, porcentagem } from '../formatos'
import { useSessao } from '../sessao'
import { Button } from '../ui/button'
import { Skeleton } from '../ui/skeleton'
import { totalAbertoAgora } from './Fila'
import type { Contexto, Detalhe } from './tipos'
import { Medida, Taxas, variacaoDaTaxa } from './Variacao'

const pct = (v: number | null) => (v === null ? '—' : porcentagem(v))
const diferenca = (anterior?: number | null) => (anterior == null ? undefined : `Período anterior: ${numero(anterior)}`)

function EmAtraso({ d, setor }: { d: Detalhe; setor: number | null }) {
  const { slug } = useParams()
  const { me } = useSessao()
  const p = d.prazos
  if (p.emAtrasoAgora === 0) return <Medida rotulo="Em atraso agora" valor="0" nota="Nenhum chamado em atraso" />
  const lista = me.permissoes.includes('chamados.ver_todos') ? 'chamados' : 'fila'
  return (
    <Medida rotulo="Em atraso agora" valor={numero(p.emAtrasoAgora)} alerta={<TriangleAlert aria-hidden="true" className="size-5 shrink-0 self-center text-destructive" />}
      nota={p.maisAntigoEmAtrasoDias === null ? undefined : `O mais antigo está atrasado há ${plural(p.maisAntigoEmAtrasoDias, 'dia', 'dias')}`}>
      <Button asChild variant="outline" size="sm" className="h-auto min-h-8 whitespace-normal px-2 py-1 text-start text-xs max-md:h-auto max-md:min-h-11 pointer-coarse:h-auto pointer-coarse:min-h-11">
        <Link to={`/${slug}/${lista}?atraso=true${setor === null ? '' : `&setor=${setor}`}`}>Ver chamados em atraso</Link>
      </Button>
    </Medida>
  )
}

function DoDetalhe({ c, children }: { c: Contexto; children: (d: Detalhe) => ReactNode }) {
  if (c.detalhe.data) return children(c.detalhe.data)
  return c.detalhe.error ? null : <Skeleton data-esqueleto="" className="h-24 w-full" />
}

export function NumerosChave({ c, soAgora }: { c: Contexto; soAgora?: boolean }) {
  const { dados, anterior } = c
  const comConversas = dados.conversas !== null && !soAgora
  const variacao = variacaoDaTaxa(Taxas[0], dados, anterior)
  const comDados = anterior && !anterior.semDados ? anterior : undefined
  return (
    <dl className={`m-0 grid gap-3 ${comConversas ? 'grid-cols-2 @4xl/main:grid-cols-[1.5fr_repeat(4,minmax(0,1fr))]' : 'grid-cols-1 @3xl/main:grid-cols-3'}`}>
      {comConversas && (
        <>
          <Medida grande className="col-span-full @4xl/main:col-span-1" rotulo="Indicador principal" valor={pct(dados.indicadorPrincipal)} variacao={variacao}
            nota="Resolvidas sem reabertura, sobre as conversas com desfecho." />
          <Medida rotulo="Conversas" valor={numero(dados.conversas ?? 0)} nota={diferenca(comDados?.conversas) ?? 'Conversas com o assistente no período.'} />
        </>
      )}
      <DoDetalhe c={c}>{(d) => <Medida rotulo="Chamados abertos agora" valor={numero(totalAbertoAgora(d))} nota="Em todos os estados, menos fechado" />}</DoDetalhe>
      <DoDetalhe c={c}>{(d) => <EmAtraso d={d} setor={c.setor} />}</DoDetalhe>
      {!soAgora && <Medida rotulo="Chamados resolvidos" valor={numero(dados.chamadosResolvidos)} nota={diferenca(comDados?.chamadosResolvidos) ?? 'Chamados resolvidos no período.'} />}
    </dl>
  )
}
