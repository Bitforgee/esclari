import { useId, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react'
import { numero, porcentagem } from '../formatos'
import { Button } from '../ui/button'
import { Card } from '../ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../ui/table'

export const diaMes = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`

export type Segmento = { nome: string; valor: number; tom: 1 | 2 | 3 | 4 }

export type TabelaDoGrafico = { colunas: string[]; linhas: string[][] }

const tom = (n: number) => `var(--grafico-${n})`

export function Cartao({ titulo, acao, className = '', children }: { titulo: string; acao?: ReactNode; className?: string; children: ReactNode }) {
  const id = useId()
  return (
    <Card role="region" aria-labelledby={id} className={`min-w-0 gap-2 p-3 ${className}`}>
      <div className="flex flex-wrap items-start justify-between gap-x-2 gap-y-1">
        <h2 id={id} className="m-0 text-sm font-semibold">
          {titulo}
        </h2>
        {acao}
      </div>
      {children}
    </Card>
  )
}

const SetasHorizontais: Record<string, number> = { ArrowRight: 1, ArrowLeft: -1 }

export function useAtivo(quantos: number, inicial: number, mover?: (atual: number, tecla: string) => number | undefined) {
  const [ativo, setAtivo] = useState<number | null>(null)
  const ir = (i: number) => setAtivo(Math.min(quantos - 1, Math.max(0, i)))
  const proximo = mover ?? ((atual: number, tecla: string) => (tecla in SetasHorizontais ? atual + SetasHorizontais[tecla] : undefined))
  const lerPonteiro = (e: PointerEvent<HTMLElement>) => {
    const caixa = (e.currentTarget.querySelector('[data-area]') ?? e.currentTarget).getBoundingClientRect()
    if (caixa.width > 0) ir(Math.floor(((e.clientX - caixa.left) / caixa.width) * quantos))
  }
  const foco = {
    tabIndex: 0,
    onFocus: () => setAtivo((a) => a ?? inicial),
    onBlur: () => setAtivo(null),
    onKeyDown: (e: KeyboardEvent) => {
      const alvo = proximo(ativo ?? inicial, e.key)
      if (alvo === undefined) return
      e.preventDefault()
      ir(alvo)
    },
    onPointerDown: lerPonteiro,
    onPointerMove: lerPonteiro,
    onPointerLeave: (e: PointerEvent<HTMLElement>) => {
      if (e.pointerType !== 'touch') setAtivo(null)
    },
  }
  return { ativo, foco, definir: ir }
}

export type Foco = Partial<ReturnType<typeof useAtivo>['foco']>

export function TabelaDoQuadro({ tabela, titulo }: { tabela: TabelaDoGrafico; titulo: string }) {
  return (
    <Table aria-label={titulo}>
      <TableHeader>
        <TableRow>
          {tabela.colunas.map((c) => (
            <TableHead key={c}>{c}</TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {tabela.linhas.map((linha) => (
          <TableRow key={linha.join('|')}>
            {linha.map((celula, i) => (
              <TableCell key={tabela.colunas[i]} className="tabular-nums">
                {celula}
              </TableCell>
            ))}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}

export function Quadro({ titulo, resumo, destaque, leitura, tabela, foco, className, children }: {
  titulo: string
  resumo: string
  destaque?: ReactNode
  leitura?: string
  tabela?: TabelaDoGrafico
  foco?: Foco
  className?: string
  children: ReactNode
}) {
  const [comoTabela, setComoTabela] = useState(false)
  const idDoTitulo = useId()
  const grafico = (
    <div role="img" aria-label={resumo}>
      {children}
    </div>
  )
  const botao = tabela && (
    <Button type="button" variant="outline" size="xs" className="shrink-0" aria-describedby={idDoTitulo} onClick={() => setComoTabela(!comoTabela)}>
      {comoTabela ? 'Ver como gráfico' : 'Ver como tabela'}
    </Button>
  )
  return (
    <Cartao titulo={titulo} acao={botao} className={className}>
      <span id={idDoTitulo} hidden>
        {titulo}
      </span>
      {destaque && <div className="flex flex-col text-sm text-muted-foreground">{destaque}</div>}
      {comoTabela && tabela ? (
        <TabelaDoQuadro tabela={tabela} titulo={titulo} />
      ) : (
        <figure className="m-0 flex min-w-0 flex-col gap-1">
          {foco ? (
            <div role="group" aria-label={`${titulo}. Use as setas para ver cada valor.`} className="rounded-sm" {...foco}>
              {grafico}
            </div>
          ) : (
            grafico
          )}
          {leitura !== undefined && (
            <p aria-live="polite" className="m-0 min-h-5 text-sm tabular-nums">
              {leitura}
            </p>
          )}
        </figure>
      )}
    </Cartao>
  )
}

export function BarraEmpilhada({ titulo, resumo, segmentos, base, destaque, className }: { titulo: string; resumo: string; segmentos: Segmento[]; base: number; destaque?: ReactNode; className?: string }) {
  const parte = (v: number) => (base > 0 ? v / base : 0)
  const tabela = { colunas: ['Item', 'Quantidade', 'Percentual'], linhas: segmentos.map((s) => [s.nome, numero(s.valor), porcentagem(parte(s.valor))]) }
  return (
    <Quadro titulo={titulo} resumo={resumo} destaque={destaque} tabela={tabela} className={className}>
      <div className="flex flex-col gap-3">
        <div className="flex h-6 gap-0.5 overflow-hidden rounded-xs bg-background">
          {segmentos
            .filter((s) => s.valor > 0)
            .map((s) => (
              <div key={s.nome} data-segmento={s.nome} style={{ width: `${parte(s.valor) * 100}%`, background: tom(s.tom) }} />
            ))}
        </div>
        <ul role="list" className="m-0 flex list-none flex-col gap-1 p-0 text-sm">
          {segmentos.map((s) => (
            <li key={s.nome} className="flex items-center gap-2">
              <span aria-hidden="true" className="size-3 shrink-0 rounded-xs" style={{ background: tom(s.tom) }} />
              <span>{`${s.nome} · ${numero(s.valor)} · ${porcentagem(parte(s.valor))}`}</span>
            </li>
          ))}
        </ul>
      </div>
    </Quadro>
  )
}
