import { expect, test, type Locator, type Page } from './teste'
import { simularApi } from './simulada'

test.use({ serviceWorkers: 'block' })

const categoria = 'Financeiro > Boletos e mensalidades'
const etapa = (destino: string, prazoHoras: number | null = null) => ({ destino, setorId: null, prazoHoras })
const json = (corpo: unknown) => ({ status: 200, contentType: 'application/json', body: JSON.stringify(corpo) })
const caixa = async (l: Locator) => (await l.boundingBox())!
const assentar = (page: Page) => page.waitForFunction(() => document.getAnimations().every((a) => a.playState === 'finished'))

async function preparar(page: Page, largura: number, altura = 900) {
  await page.setViewportSize({ width: largura, height: altura })
  await simularApi(page)
  await page.route('**/api/admin/fluxos', (r) =>
    r.fulfill(json([{ id: 7, categoriaId: 1, rascunho: null, vigente: { numero: 2, caminhos: [{ padrao: true, condicoes: [], etapas: [etapa('LIDERANCA_SEMESTRE', 48), etapa('COORDENACAO_CURSO')] }] } }])),
  )
  await page.route('**/api/admin/categorias', (r) => r.fulfill(json([{ id: 1, nome: categoria, ativa: true, padrao: false }])))
}

const editor = (page: Page) => page.getByRole('region', { name: 'Editar: Fluxos' })

async function abrirEditor(page: Page, largura: number, altura = 900) {
  await preparar(page, largura, altura)
  await page.goto('/univag/cadastros/fluxos/7')
  await editor(page).waitFor()
  await assentar(page)
}

test.describe('editor de fluxo na casca', () => {
  test('endereço do editor', async ({ page }) => {
    await preparar(page, 1440)
    await page.goto('/univag/cadastros')
    await page.getByRole('tab', { name: 'Fluxos' }).click()
    await page.getByRole('tabpanel', { name: 'Fluxos' }).getByRole('button', { name: categoria }).click()
    await editor(page).waitFor()
    expect(new URL(page.url()).pathname).toBe('/univag/cadastros/fluxos/7')
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(page.locator('[data-sidebar=sidebar]').first()).toBeVisible()
  })

  test('recarregar mantém o editor', async ({ page }) => {
    await abrirEditor(page, 1440)
    await page.reload()
    await editor(page).waitFor()
    await expect(editor(page).getByLabel('Destino da etapa 1')).toHaveValue('LIDERANCA_SEMESTRE')
    await expect(editor(page).getByLabel('Destino da etapa 2')).toHaveValue('COORDENACAO_CURSO')
  })

  test('voltar do navegador', async ({ page }) => {
    await preparar(page, 1440)
    await page.goto('/univag/cadastros')
    await page.getByRole('tab', { name: 'Fluxos' }).click()
    await page.getByRole('tabpanel', { name: 'Fluxos' }).getByRole('button', { name: categoria }).click()
    await editor(page).waitFor()
    await page.goBack()
    await expect(editor(page)).toHaveCount(0)
    await expect(page.getByRole('tab', { name: 'Fluxos' })).toHaveAttribute('aria-selected', 'true')
    const url = new URL(page.url())
    expect(url.pathname + url.search).toBe('/univag/cadastros?aba=fluxos')
  })

  test('voltar do navegador com alterações', async ({ page }) => {
    await preparar(page, 1440)
    await page.goto('/univag/cadastros')
    await page.getByRole('tab', { name: 'Fluxos' }).click()
    await page.getByRole('tabpanel', { name: 'Fluxos' }).getByRole('button', { name: categoria }).click()
    await editor(page).waitFor()
    await editor(page).getByRole('button', { name: 'Adicionar etapa' }).click()
    await page.goBack()
    const d = page.getByRole('dialog', { name: 'Sair sem salvar?' })
    await expect(d).toBeVisible()
    await d.getByRole('button', { name: 'Continuar editando' }).click()
    await expect(d).toHaveCount(0)
    expect(new URL(page.url()).pathname).toBe('/univag/cadastros/fluxos/7')
    await expect(editor(page).getByLabel('Destino da etapa 3')).toBeVisible()

    await page.goBack()
    await page.getByRole('dialog', { name: 'Sair sem salvar?' }).getByRole('button', { name: 'Sair sem salvar' }).click()
    await expect(editor(page)).toHaveCount(0)
    await page.getByRole('tabpanel', { name: 'Fluxos' }).getByRole('button', { name: categoria }).click()
    await editor(page).waitFor()
    await page.goBack()
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(editor(page)).toHaveCount(0)
  })

  test('Ctrl+S com caminho inválido', async ({ page }) => {
    await abrirEditor(page, 1440)
    let gravacoes = 0
    await page.route('**/api/admin/fluxos/7/rascunho', (r) => {
      gravacoes++
      return r.fulfill(json({ numero: 3, caminhos: [] }))
    })
    const atalho = () => page.evaluate(() => {
      const ev = new KeyboardEvent('keydown', { key: 's', ctrlKey: true, bubbles: true, cancelable: true })
      document.body.dispatchEvent(ev)
      return ev.defaultPrevented
    })
    expect(await atalho()).toBe(true)
    await expect.poll(() => gravacoes).toBe(1)

    await editor(page).getByRole('button', { name: 'Adicionar caminho' }).click()
    await expect(editor(page).getByRole('alert').filter({ hasText: 'Adicione ao menos uma condição.' })).toBeVisible()
    await expect(editor(page).getByRole('button', { name: 'Salvar rascunho' })).toBeDisabled()
    expect(await atalho(), 'a janela não salva a página').toBe(true)
    await page.waitForTimeout(300)
    expect(gravacoes, 'nada é enviado com o caminho inválido').toBe(1)
  })

  test('barra em uma linha', async ({ page }) => {
    await abrirEditor(page, 1440)
    const e = editor(page)
    const controles = [e.getByRole('button', { name: 'Voltar' }), e.getByText('Publicado v2'), e.getByRole('button', { name: 'Simular' }), e.getByRole('button', { name: 'Salvar rascunho' }), e.getByRole('button', { name: 'Publicar' }), e.getByRole('button', { name: 'Mais' })]
    const centros: number[] = []
    for (const c of controles) {
      const b = await caixa(c)
      centros.push(b.y + b.height / 2)
    }
    expect(Math.max(...centros) - Math.min(...centros), JSON.stringify(centros)).toBeLessThanOrEqual(2)
    const xs: number[] = []
    for (const c of controles) xs.push((await caixa(c)).x)
    expect(xs, JSON.stringify(xs)).toEqual([...xs].sort((a, b) => a - b))
    await expect(e.getByRole('button', { name: 'Cancelar' })).toHaveCount(0)
  })

  test('lista na largura de leitura', async ({ page }) => {
    await abrirEditor(page, 1440)
    const e = editor(page)
    const simulacao = await caixa(e.getByRole('region', { name: 'Simulação' }))
    const ultima = await caixa(e.getByLabel('Destino da etapa 2'))
    const raiz = await caixa(e)
    expect(simulacao.x + simulacao.width - raiz.x).toBeLessThanOrEqual(768 + 1)
    expect(simulacao.y).toBeGreaterThanOrEqual(ultima.y + ultima.height - 1)
  })
})

test.describe('editor de fluxo no celular', () => {
  test('celular em página', async ({ page }) => {
    await abrirEditor(page, 390, 844)
    const e = editor(page)
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(e.getByText(/canvas/i)).toHaveCount(0)
    await expect(e.getByRole('tab')).toHaveCount(0)
    const ultima = await caixa(e.getByLabel('Destino da etapa 2'))
    expect((await caixa(e.getByRole('region', { name: 'Simulação' }))).y).toBeGreaterThanOrEqual(ultima.y + ultima.height - 1)
    for (const nome of ['Voltar', 'Simular', 'Salvar rascunho', 'Publicar', 'Mais']) expect((await caixa(e.getByRole('button', { name: nome }))).height, nome).toBeGreaterThanOrEqual(43.9)
  })

  test('celular sem rolagem lateral', async ({ page }) => {
    await abrirEditor(page, 390, 844)
    expect(await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth])).toEqual([390, 390])
    const e = editor(page)
    const topos = new Set<number>()
    for (const nome of ['Voltar', 'Simular', 'Salvar rascunho', 'Publicar', 'Mais']) topos.add(Math.round((await caixa(e.getByRole('button', { name: nome }))).y))
    expect(topos.size, 'a barra quebra em mais de uma linha').toBeGreaterThan(1)
  })
})
