import type { Passo } from './passosDoTutorial'

export type Tutorial = { fechar: () => void }

const alvoDo = (p: Passo) => (p.alvo ? `[data-tutorial="${p.alvo}"]` : undefined)
const presente = (p: Passo) => !p.alvo || document.querySelector(alvoDo(p)!) !== null

export function posicao(passos: Passo[], atual: Passo): { n: number; total: number } {
  const presentes = passos.filter((p) => p === atual || presente(p))
  return { n: presentes.indexOf(atual) + 1, total: presentes.length }
}

function pintarProgresso(popover: { description: HTMLElement; footer: HTMLElement }, n: number, total: number) {
  let bloco = popover.footer.querySelector<HTMLElement>('[data-progresso]')
  if (!bloco) {
    bloco = document.createElement('div')
    bloco.dataset.progresso = 'true'
    bloco.className = 'tutorial-progresso'
    bloco.innerHTML = '<span class="tutorial-progresso-texto"></span><span class="tutorial-progresso-barra" role="progressbar" aria-label="Progresso do tutorial"><span></span></span>'
    popover.footer.prepend(bloco)
  }
  bloco.querySelector('.tutorial-progresso-texto')!.textContent = `Passo ${n} de ${total}`
  const barra = bloco.querySelector<HTMLElement>('.tutorial-progresso-barra')!
  barra.setAttribute('aria-valuemin', '1')
  barra.setAttribute('aria-valuenow', String(n))
  barra.setAttribute('aria-valuemax', String(total))
  barra.firstElementChild!.setAttribute('style', `width:${(n / total) * 100}%`)
}

export async function abrirTutorial(passos: Passo[], aoFechar: () => void): Promise<Tutorial | undefined> {
  const [{ driver }] = await Promise.all([import('driver.js'), import('driver.js/dist/driver.css')])
  const visiveis = passos.filter(presente).map((p) => ({ ...p, texto: p.texto.replace('{N}', String(passos.filter(presente).length)) }))
  if (visiveis.length === 0) return undefined
  let fechado = false
  const irPara = (d: { moveTo: (i: number) => void; moveNext: () => void; movePrevious: () => void }, de: number, sentido: 1 | -1) => {
    let i = de + sentido
    while (visiveis[i] && !presente(visiveis[i])) i += sentido
    if (visiveis[i]) d.moveTo(i)
    else if (sentido === 1) d.moveNext()
  }
  const encerrar = () => {
    if (fechado) return
    fechado = true
    aoFechar()
    instancia.destroy()
  }
  const instancia = driver({
    steps: visiveis.map((p) => ({ element: alvoDo(p), popover: { title: p.titulo, description: p.texto } })),
    showProgress: false,
    nextBtnText: 'Próximo',
    prevBtnText: 'Anterior',
    doneBtnText: 'Concluir',
    showButtons: ['previous', 'next', 'close'],
    allowKeyboardControl: true,
    animate: !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches,
    overlayOpacity: 0.7,
    popoverClass: 'tutorial-esclari',
    onNextClick: (_el, _step, { driver: d, state }) => irPara(d, state.activeIndex ?? 0, 1),
    onPrevClick: (_el, _step, { driver: d, state }) => irPara(d, state.activeIndex ?? 0, -1),
    onPopoverRender: (popover, { state }) => {
      popover.closeButton.setAttribute('aria-label', 'Fechar tutorial')
      const atual = visiveis[state.activeIndex ?? 0]
      const { n, total } = posicao(visiveis, atual)
      pintarProgresso({ description: popover.description, footer: popover.footer }, n, total)
      setTimeout(() => popover.nextButton.focus(), 0)
      if (popover.footer.querySelector('[data-pular]')) return
      const pular = document.createElement('button')
      pular.type = 'button'
      pular.textContent = 'Pular tutorial'
      pular.className = 'tutorial-pular'
      pular.dataset.pular = 'true'
      pular.addEventListener('click', encerrar)
      popover.footer.append(pular)
    },
    onDestroyStarted: () => encerrar(),
  })
  instancia.drive()
  return { fechar: encerrar }
}
