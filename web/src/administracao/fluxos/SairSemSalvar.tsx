import { Button } from '../../ui/button'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '../../ui/dialog'

export function SairSemSalvar({ aberto, continuar, sair }: { aberto: boolean; continuar: () => void; sair: () => void }) {
  return (
    <Dialog open={aberto} onOpenChange={(a) => !a && continuar()}>
      <DialogContent aria-describedby={undefined}>
        <DialogHeader>
          <DialogTitle>Sair sem salvar?</DialogTitle>
        </DialogHeader>
        <p className="m-0 text-sm">As alterações deste fluxo que não foram salvas como rascunho serão perdidas.</p>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={continuar}>
            Continuar editando
          </Button>
          <Button type="button" variant="destructive" onClick={sair}>
            Sair sem salvar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
