import type { Passo } from './passosDoTutorial'

export type Tutorial = { fechar: () => void }

const alvoDo = (p: Passo) => (p.alvo ? `[data-tutorial="${p.alvo}"]` : undefined)

export async function abrirTutorial(passos: Passo[], aoFechar: () => void): Promise<Tutorial | undefined> {
  const [{ driver }] = await Promise.all([import('driver.js'), import('driver.js/dist/driver.css')])
  const visiveis = passos.filter((p) => !p.alvo || document.querySelector(alvoDo(p)!))
  if (visiveis.length === 0) return undefined
  let fechado = false
  const encerrar = () => {
    if (fechado) return
    fechado = true
    aoFechar()
    instancia.destroy()
  }
  const instancia = driver({
    steps: visiveis.map((p) => ({ element: alvoDo(p), popover: { title: p.titulo, description: p.texto } })),
    showProgress: true,
    progressText: '{{current}} de {{total}}',
    nextBtnText: 'Próximo',
    prevBtnText: 'Anterior',
    doneBtnText: 'Concluir',
    showButtons: ['previous', 'next', 'close'],
    allowKeyboardControl: true,
    animate: !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches,
    overlayOpacity: 0.7,
    popoverClass: 'tutorial-esclari',
    onPopoverRender: (popover) => {
      popover.closeButton.setAttribute('aria-label', 'Fechar tutorial')
      setTimeout(() => popover.nextButton.focus(), 0)
      if (popover.footerButtons.querySelector('[data-pular]')) return
      const pular = document.createElement('button')
      pular.type = 'button'
      pular.textContent = 'Pular tutorial'
      pular.className = 'driver-popover-footer-btn'
      pular.dataset.pular = 'true'
      pular.addEventListener('click', encerrar)
      popover.footerButtons.prepend(pular)
    },
    onDestroyStarted: () => encerrar(),
  })
  instancia.drive()
  return { fechar: encerrar }
}
