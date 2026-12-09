import { Estados } from '../chamado'
import { numero } from '../formatos'
import { BarraEmpilhada, Cartao } from './Figura'
import type { Detalhe } from './tipos'

const Tons = { ABERTO: 3, EM_ATENDIMENTO: 1, AGUARDANDO_ALUNO: 2, RESOLVIDO: 4 } as const

export const totalAbertoAgora = (d: Detalhe) => Object.values(d.chamadosPorEstado).reduce((soma, v) => soma + v, 0)

export function FilaPorEstado({ detalhe, className }: { detalhe: Detalhe; className?: string }) {
  const segmentos = (Object.keys(Tons) as (keyof typeof Tons)[]).map((e) => ({ nome: Estados[e], valor: detalhe.chamadosPorEstado[e] ?? 0, tom: Tons[e] }))
  const total = totalAbertoAgora(detalhe)
  const titulo = 'Chamados abertos por estado'
  if (total === 0)
    return (
      <Cartao titulo={titulo} className={className}>
        <p className="m-0 text-sm text-muted-foreground">Nenhum chamado aberto agora.</p>
      </Cartao>
    )
  const resumo = `Barra empilhada dos chamados abertos agora, por estado. ${segmentos.map((s) => `${s.nome}: ${s.valor}`).join('. ')}. Total ${total}.`
  return <BarraEmpilhada titulo={titulo} destaque={`Chamados abertos agora: ${numero(total)}`} resumo={resumo} segmentos={segmentos} base={total} className={className} />
}
