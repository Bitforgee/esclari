import { BotaoAcao } from '../../acao'
import type { ReactNode } from 'react'
import { Badge } from '../../ui/badge'
import { Button } from '../../ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '../../ui/dropdown-menu'
import { BotaoSimular, type EstadoDoSimulador } from './Simulador'

function MaisAcoes({ podeDescartar, descartar }: { podeDescartar: boolean; descartar: () => void }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="outline">
          Mais
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem variant="destructive" disabled={!podeDescartar} onSelect={descartar}>
          Descartar rascunho
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

type PropsDoTopo = {
  estado: string
  alterado: boolean
  simulador: EstadoDoSimulador
  voltar: () => void
  salvando: boolean
  valida: boolean
  publicar: ReactNode
  podeDescartar: boolean
  descartar: () => void
}

export function BarraDoEditor(p: PropsDoTopo) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button type="button" variant="outline" className="min-h-11" onClick={p.voltar}>
        Voltar
      </Button>
      <Badge variant={p.alterado ? 'default' : 'secondary'}>{p.estado}</Badge>
      <div className="ms-auto flex flex-wrap items-center gap-2">
        <BotaoSimular s={p.simulador} />
        <BotaoAcao type="submit" variant="outline" pendente={p.salvando} disabled={!p.valida}>
          Salvar rascunho
        </BotaoAcao>
        {p.publicar}
        <MaisAcoes podeDescartar={p.podeDescartar} descartar={p.descartar} />
      </div>
    </div>
  )
}

export function PublicarBotao({ salvo, valida, pendente, publicar }: { salvo: boolean; valida: boolean; pendente: boolean; publicar: () => void }) {
  return (
    <BotaoAcao type="button" pendente={false} disabled={!salvo || !valida || pendente} onClick={publicar}>
      Publicar
    </BotaoAcao>
  )
}
