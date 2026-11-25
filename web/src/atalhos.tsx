import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router'
import type { Me } from './api'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from './ui/dialog'

type Atalho = { teclas: string[]; descricao: string; permissao?: string }

export const Atalhos: Atalho[] = [
  { teclas: ['Enter'], descricao: 'Enviar a mensagem', permissao: 'assistente.usar' },
  { teclas: ['Shift', 'Enter'], descricao: 'Nova linha na mensagem', permissao: 'assistente.usar' },
  { teclas: ['Ctrl', 'Shift', 'O'], descricao: 'Nova conversa', permissao: 'assistente.usar' },
  { teclas: ['/'], descricao: 'Ir para o campo de mensagem', permissao: 'assistente.usar' },
  { teclas: ['Esc'], descricao: 'Fechar a janela ou o visualizador', permissao: 'assistente.usar' },
  { teclas: ['Ctrl', '/'], descricao: 'Mostrar os atalhos de teclado' },
  { teclas: ['Ctrl', 'B'], descricao: 'Abrir ou fechar o menu lateral' },
  { teclas: ['Ctrl', 'S'], descricao: 'Salvar o fluxo, no editor de fluxos', permissao: 'cadastros.gerenciar' },
]

const plataforma = () => (navigator as Navigator & { userAgentData?: { platform?: string } }).userAgentData?.platform ?? navigator.platform ?? ''
export const ehMac = () => /mac/i.test(plataforma())
const rotulo = (tecla: string) => (tecla === 'Ctrl' && ehMac() ? '⌘' : tecla)

export function useAtalhosGlobais(me: Me, slug?: string) {
  const [aberto, setAberto] = useState(false)
  const navegar = useNavigate()
  const aluno = me.permissoes.includes('assistente.usar')
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey) return
      if (e.key === '/' && !e.shiftKey) {
        e.preventDefault()
        setAberto(true)
      } else if (aluno && e.shiftKey && e.key.toLowerCase() === 'o') {
        e.preventDefault()
        navegar(`/${slug}/assistente`, { state: { nova: Date.now() } })
      }
    }
    window.addEventListener('keydown', tecla)
    return () => window.removeEventListener('keydown', tecla)
  }, [aluno, navegar, slug])
  return { aberto, fechar: () => setAberto(false) }
}

export function DialogoDeAtalhos({ aberto, fechar, permissoes }: { aberto: boolean; fechar: () => void; permissoes: string[] }) {
  const itens = Atalhos.filter((a) => !a.permissao || permissoes.includes(a.permissao))
  return (
    <Dialog open={aberto} onOpenChange={(a) => !a && fechar()}>
      <DialogContent aria-describedby={undefined}>
        <DialogHeader>
          <DialogTitle>Atalhos de teclado</DialogTitle>
        </DialogHeader>
        <ul className="m-0 flex list-none flex-col gap-2 p-0">
          {itens.map((a) => (
            <li key={a.descricao} className="flex items-center justify-between gap-4 text-sm">
              <span>{a.descricao}</span>
              <span className="flex shrink-0 gap-1">
                {a.teclas.map((t) => (
                  <kbd key={t} className="rounded-sm border bg-muted px-1.5 py-0.5 font-mono text-xs">
                    {rotulo(t)}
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
