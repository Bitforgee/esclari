import { Check, ChevronsUpDown } from 'lucide-react'
import { useRef, useState, type KeyboardEvent } from 'react'
import { Button } from '../../ui/button'
import { Input } from '../../ui/input'
import { Popover, PopoverContent, PopoverTrigger } from '../../ui/popover'

const OpcoesSemBusca = 8
const semAcento = (texto: string) => texto.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('pt-BR')

const Destinos: Record<string, (atual: number, ultima: number) => number> = {
  ArrowDown: (atual, ultima) => Math.min(atual + 1, ultima),
  ArrowUp: (atual) => atual - 1,
  Home: () => 0,
  End: (_, ultima) => ultima,
}

type PropsDaLista = { rotulo: string; opcoes: [string, string][]; valores: string[]; alternar: (valor: string) => void }

function Lista({ rotulo, opcoes, valores, alternar }: PropsDaLista) {
  const [busca, setBusca] = useState('')
  const [ativa, setAtiva] = useState(0)
  const campo = useRef<HTMLInputElement>(null)
  const lista = useRef<HTMLUListElement>(null)
  const comBusca = opcoes.length > OpcoesSemBusca
  const visiveis = opcoes.filter(([, nome]) => semAcento(nome).includes(semAcento(busca.trim())))
  const focar = (indice: number) => {
    if (indice < 0) return campo.current?.focus()
    setAtiva(indice)
    ;(lista.current?.children[indice] as HTMLElement | undefined)?.focus()
  }
  const naOpcao = (e: KeyboardEvent, indice: number, valor: string) => {
    const destino = Destinos[e.key]
    if (!destino && e.key !== 'Enter' && e.key !== ' ') return
    e.preventDefault()
    if (destino) focar(destino(indice, visiveis.length - 1))
    else alternar(valor)
  }
  const naBusca = (e: KeyboardEvent) => {
    if (e.key !== 'ArrowDown') return
    e.preventDefault()
    focar(0)
  }
  return (
    <>
      {comBusca && (
        <Input ref={campo} className="shrink-0" type="search" autoComplete="off" aria-label={`Buscar ${rotulo.toLowerCase()}`} placeholder="Buscar…" value={busca} onKeyDown={naBusca} onChange={(e) => { setBusca(e.target.value); setAtiva(0) }} />
      )}
      <ul ref={lista} role="listbox" aria-multiselectable="true" aria-label={rotulo} className="m-0 max-h-56 min-h-0 list-none overflow-y-auto overscroll-contain p-0">
        {visiveis.map(([valor, nome], i) => {
          const marcada = valores.includes(valor)
          return (
            <li
              key={valor}
              role="option"
              aria-selected={marcada}
              tabIndex={i === ativa ? 0 : -1}
              onClick={() => { setAtiva(i); alternar(valor) }}
              onKeyDown={(e) => naOpcao(e, i, valor)}
              className="flex min-h-11 cursor-pointer items-center gap-2 rounded-sm px-2 text-sm outline-none hover:bg-accent focus-visible:bg-accent focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
            >
              <Check aria-hidden="true" className={`size-4 shrink-0 ${marcada ? '' : 'invisible'}`} />
              {nome}
            </li>
          )
        })}
      </ul>
      {visiveis.length === 0 && <p className="m-0 px-2 py-2 text-sm text-muted-foreground">Nada encontrado.</p>}
    </>
  )
}

type Props = { rotulo: string; opcoes: [string, string][]; valores: string[]; mudar: (valores: string[]) => void; nomeDe?: (valor: string) => string }

export function EscolhaMultipla({ rotulo, opcoes, valores, mudar, nomeDe }: Props) {
  const nome = nomeDe ?? ((valor: string) => opcoes.find(([v]) => v === valor)?.[1] ?? valor)
  const alternar = (valor: string) => mudar(valores.includes(valor) ? valores.filter((v) => v !== valor) : [...valores, valor])
  return (
    <Popover modal>
      <PopoverTrigger asChild>
        <Button type="button" variant="outline" className="w-full justify-between font-normal">
          <span className="sr-only">{`${rotulo}: `}</span>
          <span className="min-w-0 flex-1 truncate text-left">{valores.length === 0 ? 'Escolher…' : valores.map(nome).join(', ')}</span>
          {valores.length > 0 && <span className="text-xs text-muted-foreground">{valores.length}</span>}
          <ChevronsUpDown aria-hidden="true" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" collisionPadding={8} aria-label={`Escolher ${rotulo.toLowerCase()}`} className="flex max-h-(--radix-popover-content-available-height) w-(--radix-popover-trigger-width) min-w-56 flex-col gap-2 p-2">
        <Lista rotulo={rotulo} opcoes={opcoes} valores={valores} alternar={alternar} />
      </PopoverContent>
    </Popover>
  )
}
