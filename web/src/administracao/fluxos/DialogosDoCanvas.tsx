import { Button } from '../../ui/button'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '../../ui/dialog'
import { Atalhos } from './acoesDoCanvas'

export function ConfirmarRemocao({ aberto, cancelar, confirmar }: { aberto: boolean; cancelar: () => void; confirmar: () => void }) {
  return (
    <Dialog open={aberto} onOpenChange={(a) => !a && cancelar()}>
      <DialogContent aria-describedby={undefined}>
        <DialogHeader>
          <DialogTitle>Remover a etapa?</DialogTitle>
        </DialogHeader>
        <p>A etapa tem setor ou prazo definido. Ela sai do fluxo junto com as ligações, e as vizinhas não se religam.</p>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={cancelar}>
            Cancelar
          </Button>
          <Button type="button" onClick={confirmar}>
            Remover
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export function AtalhosDoCanvas({ aberto, fechar }: { aberto: boolean; fechar: () => void }) {
  return (
    <Dialog open={aberto} onOpenChange={(a) => !a && fechar()}>
      <DialogContent aria-describedby={undefined}>
        <DialogHeader>
          <DialogTitle>Atalhos do canvas</DialogTitle>
        </DialogHeader>
        <ul className="m-0 flex list-none flex-col gap-2 p-0">
          {Atalhos.map((a) => (
            <li key={a.descricao} className="flex items-center justify-between gap-4 text-sm">
              <span>{a.descricao}</span>
              <span className="flex shrink-0 gap-1">
                {a.teclas.map((t) => (
                  <kbd key={t} className="rounded-sm border bg-muted px-1.5 py-0.5 font-mono text-xs">
                    {t}
                  </kbd>
                ))}
              </span>
            </li>
          ))}
        </ul>
      </DialogContent>
    </Dialog>
  )
}
