import { useEffect, useRef } from 'react'
import { acaoDaTecla, emCampoDeTexto, type AcaoDoCanvas } from './acoesDoCanvas'

const aberto = () => !!document.querySelector('[role="dialog"], [role="menu"], [role="alertdialog"]')

export function useAtalhosDoCanvas({ cheia, selecionada, executar }: { cheia: boolean; selecionada: boolean; executar: (acao: AcaoDoCanvas) => void }) {
  const atual = useRef({ cheia, selecionada, executar })
  atual.current = { cheia, selecionada, executar }
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      const { cheia: c, selecionada: s, executar: fazer } = atual.current
      const acao = acaoDaTecla(e, { emCampo: emCampoDeTexto(e.target), bloqueado: aberto(), cheia: c, selecionada: s })
      if (!acao) return
      e.preventDefault()
      fazer(acao)
    }
    window.addEventListener('keydown', tecla)
    return () => window.removeEventListener('keydown', tecla)
  }, [])
}
