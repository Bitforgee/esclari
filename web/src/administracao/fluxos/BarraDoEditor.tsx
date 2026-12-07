import { Ellipsis } from 'lucide-react'
import { useLayoutEffect, useRef, type ReactNode, type RefObject } from 'react'
import { BotaoAcao } from '../../acao'
import { Badge } from '../../ui/badge'
import { Button } from '../../ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '../../ui/dropdown-menu'
import { Celular, useConsulta } from '../../ui/use-mobile'
import { BotaoTestar, type EstadoDoSimulador } from './Simulador'

function MaisAcoes({ podeDescartar, descartar }: { podeDescartar: boolean; descartar: () => void }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="outline" size="icon" aria-label="Mais">
          <Ellipsis aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem className="pointer-coarse:min-h-11" variant="destructive" disabled={!podeDescartar} onSelect={descartar}>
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

const NoRodape = 'fixed inset-x-0 bottom-[var(--barra,0px)] z-20 flex justify-end gap-2 border-t bg-background p-2 [&>*]:flex-1'

function useEspacoDoRodape(rodape: RefObject<HTMLDivElement | null>, fixo: boolean) {
  useLayoutEffect(() => {
    if (!fixo) return
    const raiz = document.documentElement.style
    raiz.setProperty('--base-ocupada', `calc(var(--barra, 0px) + ${rodape.current!.offsetHeight}px)`)
    raiz.setProperty('scroll-padding-bottom', 'calc(var(--base-ocupada) + 1rem)')
    return () => {
      raiz.removeProperty('--base-ocupada')
      raiz.removeProperty('scroll-padding-bottom')
    }
  }, [rodape, fixo])
}

export function BarraDoEditor(p: PropsDoTopo) {
  const celular = useConsulta(Celular)
  const rodape = useRef<HTMLDivElement>(null)
  useEspacoDoRodape(rodape, celular)
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button type="button" variant="outline" className="min-h-11" onClick={p.voltar}>
        Voltar
      </Button>
      <Badge variant={p.alterado ? 'default' : 'secondary'}>{p.estado}</Badge>
      <div className="ms-auto flex flex-wrap items-center gap-2">
        <BotaoTestar s={p.simulador} />
        <div ref={rodape} className={celular ? NoRodape : 'flex gap-2'}>
          <BotaoAcao type="submit" variant="outline" pendente={p.salvando} disabled={!p.valida}>
            Salvar rascunho
          </BotaoAcao>
          {p.publicar}
        </div>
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
