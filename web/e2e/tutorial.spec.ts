import { mkdirSync } from 'node:fs'
import { expect, test, type Page } from './teste'
import { simularApi } from './simulada'

test.use({ serviceWorkers: 'block' })

const Tamanhos = [
  { nome: 'celular 360x780', largura: 360, altura: 780, toque: true },
  { nome: 'celular deitado 844x390', largura: 844, altura: 390, toque: true },
  { nome: 'desktop 1280x800', largura: 1280, altura: 800, toque: false },
]

const pasta = process.env.E2E_PRINTS
const imprimir = async (page: Page, nome: string) => {
  if (!pasta) return
  mkdirSync(pasta, { recursive: true })
  await page.screenshot({ path: `${pasta}/${nome.replace(/ /g, '-')}.png` })
}

const balao = (page: Page) => page.locator('.driver-popover')

async function abrirTutorial(page: Page, largura: number, altura: number) {
  await page.setViewportSize({ width: largura, height: altura })
  await simularApi(page)
  await page.goto('/univag/conta')
  await page.getByRole('button', { name: /^Tutorial/ }).click()
  await expect(balao(page)).toBeVisible()
  await page.waitForTimeout(600)
}

const medir = (page: Page) =>
  page.evaluate(() => {
    const caixa = (e: Element | null) => {
      const b = e?.getBoundingClientRect()
      return b ? { esquerda: b.left, topo: b.top, direita: b.right, base: b.bottom, largura: b.width, altura: b.height } : null
    }
    const p = document.querySelector('.driver-popover')!
    const titulo = p.querySelector('.driver-popover-title')!
    const visivel = (e: Element) => (e as HTMLElement).offsetParent !== null && getComputedStyle(e).display !== 'none'
    const botoes = [...p.querySelectorAll('button')].filter(visivel).map((b) => ({ texto: b.textContent!.trim(), ...caixa(b)! }))
    const proximo = p.querySelector('.driver-popover-next-btn')!
    const estilo = getComputedStyle(proximo)
    return {
      janela: { largura: innerWidth, altura: innerHeight },
      rolagemHorizontal: document.documentElement.scrollWidth - innerWidth,
      balao: caixa(p)!,
      textoDoTitulo: titulo.textContent,
      tituloDireitaUtil: titulo.getBoundingClientRect().right - parseFloat(getComputedStyle(titulo).paddingRight),
      fechar: caixa(p.querySelector('.driver-popover-close-btn'))!,
      anteriorVisivel: visivel(p.querySelector('.driver-popover-prev-btn')!),
      botoes,
      proximoCor: estilo.color,
      proximoFundo: estilo.backgroundColor,
      progresso: p.querySelector('.tutorial-progresso-texto')?.textContent ?? null,
    }
  })

for (const t of Tamanhos) {
  test.describe(t.nome, () => {
    test.use({ hasTouch: t.toque, isMobile: t.toque })

    test('o balão cabe, os alvos de toque têm 44 px e o contador anda de um em um', async ({ page }, info) => {
      await abrirTutorial(page, t.largura, t.altura)
      await expect(page.locator('.tutorial-progresso-texto')).toHaveText(/^Passo 1 de \d+$/)
      const total = Number((await page.locator('.tutorial-progresso-texto').innerText()).match(/de (\d+)/)![1])

      for (let i = 1; i <= total; i++) {
        await expect(page.locator('.tutorial-progresso-texto')).toHaveText(`Passo ${i} de ${total}`)
        await page.waitForTimeout(400)
        const m = await medir(page)
        const rotulo = `passo ${i}: ${m.textoDoTitulo}`
        expect(m.rolagemHorizontal, rotulo).toBeLessThanOrEqual(0)
        expect(m.balao.esquerda, rotulo).toBeGreaterThanOrEqual(0)
        expect(m.balao.direita, rotulo).toBeLessThanOrEqual(m.janela.largura)
        expect(m.balao.topo, rotulo).toBeGreaterThanOrEqual(0)
        expect(m.balao.base, rotulo).toBeLessThanOrEqual(m.janela.altura)
        for (const b of m.botoes) expect(b.altura, `${rotulo}, botão ${b.texto}`).toBeGreaterThanOrEqual(44)
        expect(m.tituloDireitaUtil, rotulo).toBeLessThanOrEqual(m.fechar.esquerda)
        expect(m.anteriorVisivel, rotulo).toBe(i > 1)
        expect(m.proximoCor, rotulo).not.toBe(m.proximoFundo)
        expect(m.botoes.map((b) => b.texto), rotulo).toContain('Pular tutorial')
        if (i === 1) await imprimir(page, `${t.nome}-passo-1`)
        if (i === 1) await info.attach(`${t.nome}-passo-1`, { body: await page.screenshot(), contentType: 'image/png' })
        if (i === total) {
          await info.attach(`${t.nome}-ultimo-passo`, { body: await page.screenshot(), contentType: 'image/png' })
          await balao(page).getByRole('button', { name: 'Concluir' }).click()
        } else {
          await balao(page).getByRole('button', { name: 'Próximo' }).click()
        }
      }
      await expect(balao(page)).toHaveCount(0)
    })

    test('no tema escuro o texto e o botão principal continuam legíveis', async ({ page }, info) => {
      await page.emulateMedia({ colorScheme: 'dark' })
      await page.addInitScript(() => localStorage.setItem('theme', 'dark'))
      await abrirTutorial(page, t.largura, t.altura)
      await page.evaluate(() => document.documentElement.classList.add('dark'))
      const m = await medir(page)
      expect(m.proximoCor).not.toBe(m.proximoFundo)
      await imprimir(page, `${t.nome}-escuro`)
      await info.attach(`${t.nome}-escuro`, { body: await page.screenshot(), contentType: 'image/png' })
    })
  })
}
