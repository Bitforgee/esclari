import { comUnidade, porcentagem } from '../formatos'
import { Quadro } from './Figura'
import type { Detalhe, Prazos, Tempos } from './tipos'
import { DeAnterior, textoDaVariacao } from './Variacao'

type Medicao = { rotulo: string; meta: number; mediana: number | null; p90: number | null; atual: number | null; anterior: number | null }

export const CoresDosPrazos = { anterior: 'var(--grafico-2)', atual: 'var(--grafico-1)', faixa: 'color-mix(in oklab, var(--grafico-1) 35%, var(--card))', meta: 'var(--foreground)' }

const pct = (v: number | null) => (v === null ? '—' : porcentagem(v))
const dentro = (v: number | null) => (v === null ? '—' : `${porcentagem(v)} dentro da meta`)

export const escalaDoBullet = (meta: number, p90: number | null) => Math.max(meta, p90 ?? 0) * 1.1
const posicao = (valor: number, escala: number) => `${(valor / escala) * 100}%`

function medicoes(p: Prazos, t: Tempos, anterior?: Prazos): Medicao[] {
  return [
    { rotulo: 'Primeira resposta', meta: p.primeiraRespostaMetaHoras, mediana: t.primeiraRespostaMedianaHoras, p90: t.primeiraRespostaP90Horas, atual: p.primeiraRespostaNoPrazo, anterior: anterior?.primeiraRespostaNoPrazo ?? null },
    { rotulo: 'Resolução', meta: p.resolucaoMetaHoras, mediana: t.resolucaoMedianaHoras, p90: t.resolucaoP90Horas, atual: p.resolucaoNoPrazo, anterior: anterior?.resolucaoNoPrazo ?? null },
  ]
}

function Bullet({ m }: { m: Medicao }) {
  const escala = escalaDoBullet(m.meta, m.p90)
  return (
    <div className="flex flex-col gap-1" data-prazo={m.rotulo}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-2 text-sm">
        <span>{m.rotulo}</span>
        <b className="font-semibold tabular-nums">{dentro(m.atual)}</b>
      </div>
      <div aria-hidden="true" className="relative h-5 rounded-xs bg-muted">
        {m.p90 !== null && <i data-faixa="" className="absolute inset-y-0 left-0 rounded-xs" style={{ width: posicao(m.p90, escala), background: CoresDosPrazos.faixa }} />}
        {m.mediana !== null && <i data-mediana="" className="absolute inset-y-1 left-0 rounded-xs" style={{ width: posicao(m.mediana, escala), background: CoresDosPrazos.atual }} />}
        <i data-meta="" className="absolute -inset-y-0.5 w-0.5" style={{ left: posicao(m.meta, escala), background: CoresDosPrazos.meta }} />
      </div>
      <p className="m-0 flex flex-wrap gap-x-3 text-sm text-muted-foreground">
        {m.mediana !== null && <span>{`mediana ${comUnidade(m.mediana, 'h')}`}</span>}
        {m.p90 !== null && <span>{`9 em 10 em até ${comUnidade(m.p90, 'h')}`}</span>}
        <span>{`meta ${comUnidade(m.meta, 'h')}`}</span>
      </p>
    </div>
  )
}

export function PrazosDaEquipe({ detalhe, className }: { detalhe: Detalhe; className?: string }) {
  const lista = medicoes(detalhe.prazos, detalhe.tempos)
  const titulo = 'Prazos da equipe'
  const horas = (v: number | null) => (v === null ? 'sem dados' : comUnidade(v, 'h'))
  const resumo = `Gráfico de barras com meta. ${titulo}. ${lista.map((m) => `${m.rotulo}: ${dentro(m.atual)}, mediana ${horas(m.mediana)}, 9 em 10 em até ${horas(m.p90)}, meta ${comUnidade(m.meta, 'h')}`).join('. ')}.`
  const tabela = {
    colunas: ['Medida', 'Dentro da meta', 'Mediana', '9 em 10 em até', 'Meta'],
    linhas: lista.map((m) => [m.rotulo, pct(m.atual), horas(m.mediana), horas(m.p90), comUnidade(m.meta, 'h')]),
  }
  return (
    <Quadro titulo={titulo} destaque="O traço marca a meta. A faixa clara vai até 9 em cada 10 chamados." resumo={resumo} tabela={tabela} className={className}>
      <div className="flex flex-col gap-4">
        {lista.map((m) => (
          <Bullet key={m.rotulo} m={m} />
        ))}
      </div>
    </Quadro>
  )
}

function Barra({ rotulo, valor, cor }: { rotulo: string; valor: number | null; cor: string }) {
  return (
    <div className="flex items-center gap-2 text-xs">
      <span className="w-28 shrink-0 text-muted-foreground">{rotulo}</span>
      <div className="h-3 min-w-0 flex-1">
        <div data-barra="" className="h-3 rounded-xs" style={{ width: `${(valor ?? 0) * 100}%`, background: cor }} />
      </div>
      <span className="w-16 shrink-0 text-end tabular-nums">{pct(valor)}</span>
    </div>
  )
}

export function DentroDaMeta({ detalhe, anterior, className }: { detalhe: Detalhe; anterior?: Detalhe; className?: string }) {
  const lista = medicoes(detalhe.prazos, detalhe.tempos, anterior?.prazos)
  const titulo = 'Dentro da meta, por período'
  const resumo = `Gráfico de barras. ${titulo}. ${lista.map((m) => `${m.rotulo}: período anterior ${pct(m.anterior)}, este período ${pct(m.atual)}`).join('. ')}.`
  const tabela = { colunas: ['Medida', 'Meta', 'Período anterior', 'Este período'], linhas: lista.map((m) => [m.rotulo, comUnidade(m.meta, 'h'), pct(m.anterior), pct(m.atual)]) }
  return (
    <Quadro titulo={titulo} resumo={resumo} tabela={tabela} className={className}>
      <div className="flex flex-col gap-3">
        {lista.map((m) => (
          <div key={m.rotulo} className="flex flex-col gap-1">
            <div className="flex flex-wrap items-baseline gap-x-3 text-sm">
              <span>{m.rotulo}</span>
              {m.atual !== null && m.anterior !== null && <DeAnterior texto={textoDaVariacao(m.atual, m.anterior, 'subir')} />}
            </div>
            <Barra rotulo="Período anterior" valor={m.anterior} cor={CoresDosPrazos.anterior} />
            <Barra rotulo="Este período" valor={m.atual} cor={CoresDosPrazos.atual} />
          </div>
        ))}
      </div>
    </Quadro>
  )
}
