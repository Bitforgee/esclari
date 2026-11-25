import { useEffect, useRef, type ReactNode } from 'react'
import type { Blocker } from 'react-router'
import { BotaoAcao } from './acao'
import { Button } from './ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from './ui/dialog'

export function Confirmar({ aberto, fechar, titulo, botao, voltar, destrutivo, confirmar, pendente = false, children }: {
  aberto: boolean; fechar: () => void; titulo: string; botao: string; voltar?: string; destrutivo?: boolean; confirmar: () => void; pendente?: boolean; children: ReactNode
}) {
  const usado = useRef(false)
  useEffect(() => {
    usado.current = false
  }, [aberto, pendente])
  const confirmarUmaVez = () => {
    if (usado.current) return
    usado.current = true
    setTimeout(() => { usado.current = false }, 600)
    confirmar()
  }
  return (
    <Dialog open={aberto} onOpenChange={(a) => !a && fechar()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{titulo}</DialogTitle>
          <DialogDescription>{children}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={fechar}>
            {voltar ?? (destrutivo ? 'Voltar' : 'Cancelar')}
          </Button>
          <BotaoAcao pendente={pendente} variant={destrutivo ? 'destructive' : 'default'} onClick={confirmarUmaVez}>
            {botao}
          </BotaoAcao>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export function ConfirmarSaida({ bloqueio, titulo, botao, children }: { bloqueio: Blocker; titulo: string; botao: string; children: ReactNode }) {
  return (
    <Confirmar aberto={bloqueio.state === 'blocked'} fechar={() => bloqueio.reset?.()} titulo={titulo} botao={botao} voltar="Continuar editando" destrutivo confirmar={() => bloqueio.proceed?.()}>
      {children}
    </Confirmar>
  )
}
