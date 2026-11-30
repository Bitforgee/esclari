import { mkdirSync } from 'node:fs'
import { expect, test, type Locator, type Page } from './teste'
import { simularApi } from './simulada'

test.use({ serviceWorkers: 'block', hasTouch: true, isMobile: true })

const pasta = process.env.E2E_CAPTURAS ?? 'test-results/editor-fluxo-celular'
const categoria = 'Financeiro > Boletos e mensalidades'
const etapa = (destino: string, setorId: number | null = null, prazoHoras: number | null = null) => ({ destino, setorId, prazoHoras })
const json = (corpo: unknown) => ({ status: 200, contentType: 'application/json', body: JSON.stringify(corpo) })
const fluxo = {
  id: 7,
  categoriaId: 1,
  rascunho: null,
  vigente: {
    numero: 2,
    caminhos: [
      { padrao: false, condicoes: [{ atributo: 'CURSO', valores: ['1'] }, { atributo: 'TURNO', valores: ['NOTURNO'] }], etapas: [etapa('SETOR', 1, 24), etapa('COORDENACAO_CURSO')] },
      { padrao: false, condicoes: [{ atributo: 'SEMESTRE', valores: ['3', '4'] }], etapas: [etapa('LIDERANCA_SEMESTRE', null, 48), etapa('COORDENACAO_CURSO')] },
      { padrao: true, condicoes: [], etapas: [etapa('SETOR', 1)] },
    ],
  },
}

async function abrir(page: Page, largura: number, altura: number) {
  await page.setViewportSize({ width: largura, height: altura })
  await simularApi(page)
  await page.route('**/api/admin/fluxos', (r) => r.fulfill(json([fluxo])))
  await page.route('**/api/admin/categorias', (r) => r.fulfill(json([{ id: 1, nome: categoria, ativa: true, padrao: false }])))
  await page.route('**/api/admin/cursos', (r) => r.fulfill(json([{ id: 1, nome: 'ADS', setorCoordenacaoId: null }])))
  await page.goto('/univag/cadastros/fluxos/7')
  const editor = page.getByRole('region', { name: 'Editar: Fluxos' })
  await editor.waitFor()
  await page.waitForFunction(() => document.getAnimations().every((a) => a.playState === 'finished'))
  return editor
}

const alturas = async (botoes: Locator) => {
  const medidas: { nome: string; altura: number }[] = []
  for (const b of await botoes.all()) {
    if (!(await b.isVisible())) continue
    medidas.push({ nome: (await b.getAttribute('aria-label')) ?? ((await b.textContent()) ?? '').trim(), altura: (await b.boundingBox())!.height })
  }
  return medidas
}

for (const [largura, altura, rotulo] of [
  [360, 780, 'celular 360x780'],
  [844, 390, 'celular deitado 844x390'],
] as const) {
  test(`${rotulo}: sem rolagem lateral, botões de 44 px e barra fora da lista`, async ({ page }) => {
    const editor = await abrir(page, largura, altura)

    expect(await page.evaluate(() => [document.documentElement.scrollWidth <= window.innerWidth, document.documentElement.scrollWidth, window.innerWidth]), `${rotulo}: scrollWidth e innerWidth`).toEqual([true, expect.any(Number), largura])
    const baixos = (await alturas(editor.getByRole('button'))).filter((m) => m.altura < 43.9)
    expect(baixos, `${rotulo}: botões abaixo de 44 px`).toEqual([])
    const barra = editor.getByRole('button', { name: 'Voltar' }).locator('xpath=..')
    expect(await barra.evaluate((e) => getComputedStyle(e).position), `${rotulo}: a barra não é fixa`).toBe('static')
    const simulador = editor.getByRole('region', { name: 'Simulação' })
    const ultimoCartao = editor.getByRole('group', { name: 'Caminho 3' })
    expect((await simulador.boundingBox())!.y, `${rotulo}: o Simulador fica abaixo da lista`).toBeGreaterThanOrEqual((await ultimoCartao.boundingBox())!.y + (await ultimoCartao.boundingBox())!.height - 1)
    mkdirSync(pasta, { recursive: true })
    await page.screenshot({ path: `${pasta}/${largura}x${altura}.png`, fullPage: true })
  })
}

test('teclado aberto 360x400: o campo de prazo fica visível e nenhum rodapé fixo o cobre', async ({ page }) => {
  const editor = await abrir(page, 360, 780)
  await page.setViewportSize({ width: 360, height: 400 })
  const prazo = editor.getByRole('group', { name: 'Caminho 1' }).getByLabel('Prazo da etapa 1 (horas)')

  await prazo.focus()
  await prazo.scrollIntoViewIfNeeded()

  const caixa = (await prazo.boundingBox())!
  expect(caixa.y).toBeGreaterThanOrEqual(0)
  expect(caixa.y + caixa.height).toBeLessThanOrEqual(400)
  const quemCobre = await prazo.evaluate((e) => {
    const r = e.getBoundingClientRect()
    const no = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)
    return no === e || e.contains(no)
  })
  expect(quemCobre, 'o campo recebe o toque no centro').toBe(true)
  const fixos = await page.evaluate(() => [...document.querySelectorAll('*')].filter((n) => getComputedStyle(n).position === 'fixed' && n.getBoundingClientRect().bottom >= window.innerHeight - 1 && n.getBoundingClientRect().height > 0).map((n) => n.tagName + '.' + n.className))
  for (const f of fixos) expect(f, `rodapé fixo ${f} não pode cobrir o campo`).not.toMatch(/toast|sonner/i)
  mkdirSync(pasta, { recursive: true })
  await page.screenshot({ path: `${pasta}/360x400-prazo.png` })
})
