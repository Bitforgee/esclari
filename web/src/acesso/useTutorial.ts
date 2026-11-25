import { useCallback, useEffect, useRef } from 'react'
import { toast } from 'sonner'
import { jaViu, marcarComoVisto, passosDo } from './passosDoTutorial'
import { abrirTutorial, type Tutorial } from './tutorial'

type Entrada = { usuarioId: number; itens: { caminho: string; rotulo: string }[]; emGerir: string[]; celular: boolean; pathname: string }

export const AvisoSemTutorial = 'Não foi possível abrir o tutorial. Verifique a conexão e tente de novo.'

export function useTutorial({ usuarioId, itens, emGerir, celular, pathname }: Entrada) {
  const aberto = useRef<Tutorial | undefined>(undefined)
  const navegando = useRef(false)
  const tentou = useRef(false)
  const atual = useRef({ usuarioId, itens, emGerir, celular, pathname })
  atual.current = { usuarioId, itens, emGerir, celular, pathname }

  const abrir = useCallback(async (manual: boolean) => {
    const { usuarioId: id, itens: lista, emGerir: naGerir, celular: noCelular, pathname: rota } = atual.current
    const foco = document.activeElement instanceof HTMLElement ? document.activeElement : document.getElementById('conteudo')
    aberto.current?.fechar()
    try {
      const passos = passosDo(lista, { celular: noCelular, emGerir: naGerir, noAssistente: /^\/[^/]+\/assistente\/?$/.test(rota) })
      aberto.current = await abrirTutorial(passos, () => {
        aberto.current = undefined
        if (!navegando.current) marcarComoVisto(id)
        navegando.current = false
        foco?.focus()
      })
    } catch {
      if (manual) toast.error(AvisoSemTutorial)
    }
  }, [])

  useEffect(() => {
    if (tentou.current || pathname.endsWith('/trocar-senha') || jaViu(usuarioId) !== 'novo') return
    tentou.current = true
    void abrir(false)
  }, [usuarioId, pathname, abrir])

  useEffect(
    () => () => {
      if (!aberto.current) return
      navegando.current = true
      aberto.current.fechar()
    },
    [pathname],
  )

  return useCallback(() => abrir(true), [abrir])
}
