import { expect, test, type Locator, type Page } from './teste'
import { simularApi } from './simulada'

test.use({ serviceWorkers: 'block', hasTouch: true, isMobile: true })

const moodleVazio = {
  configurada: false, ativa: false, emissor: '', clientId: '', deploymentId: '', authUrl: '', jwksUrl: '',
  urlLogin: 'http://localhost:8080/api/moodle/univag/login', urlLancamento: 'http://localhost:8080/api/moodle/univag/lancamento', urlJwks: 'http://localhost:8080/api/moodle/univag/jwks',
}
const ia = {
  provedor: 'openai', chaveConfigurada: false, modelo: null, modeloEmbeddings: null,
  padraoDaPlataforma: { provedor: 'openai', modelo: 'gpt-6-luna', modeloEmbeddings: 'text-embedding-3-small' },
  modelosPermitidos: { chat: ['gemini-3.1-flash-lite', 'gemini-3.5-flash-lite', 'gemini-3.6-flash'], embeddings: ['gemini-embedding-001'] },
  trechos: 3, indexados: 3,
}

async function abrir(page: Page, largura: number, altura: number) {
  await page.setViewportSize({ width: largura, height: altura })
  await simularApi(page, ['ADMINISTRADOR'])
  await page.route('**/api/admin/moodle', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(moodleVazio) }))
  await page.route('**/api/admin/mcp', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ url: 'http://localhost:8080/api/mcp/univag', tokens: [] }) }))
  await page.route('**/api/admin/ia', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(r.request().method() === 'PUT' ? { ...ia, provedor: 'google', chaveConfigurada: true, indexados: 0 } : ia) }))
  await page.goto('/univag/integracoes?aba=ia')
  await page.getByRole('radio', { name: 'Google (Gemini)' }).waitFor()
}

const semRolagemHorizontal = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)
const alturaDe = async (l: Locator) => (await l.boundingBox())!.height

async function ativarGoogle(page: Page) {
  await page.getByRole('radio', { name: 'Google (Gemini)' }).check()
  await expect(page.getByLabel('Chave de API do Google')).toBeVisible()
}

for (const [largura, altura, nome] of [
  [360, 780, 'em pé 360×780'],
  [844, 390, 'deitado 844×390'],
] as const) {
  test(`aba IA ${nome}: sem rolagem horizontal, Salvar alcançável e alvos de 44 px`, async ({ page }) => {
    await abrir(page, largura, altura)
    await ativarGoogle(page)
    expect(await semRolagemHorizontal(page)).toBe(true)

    const salvar = page.getByRole('button', { name: 'Salvar' })
    await salvar.scrollIntoViewIfNeeded()
    const b = (await salvar.boundingBox())!
    expect(b.y).toBeGreaterThanOrEqual(0)
    expect(b.y + b.height).toBeLessThanOrEqual(altura)
    expect(b.height).toBeGreaterThanOrEqual(44)
    if (largura < 480) {
      const util = (await page.getByLabel('Chave de API do Google').boundingBox())!
      expect(b.width).toBeGreaterThanOrEqual(util.width)
      const modelo = (await page.getByLabel('Modelo do chat').boundingBox())!
      expect(modelo.width).toBeGreaterThanOrEqual(util.width)
    }

    const alvos = [
      page.getByRole('radio', { name: 'OpenAI (padrão da plataforma)' }).locator('xpath=ancestor::label'),
      page.getByRole('radio', { name: 'Google (Gemini)' }).locator('xpath=ancestor::label'),
      page.getByLabel('Chave de API do Google'),
      page.getByRole('button', { name: 'Mostrar a chave' }),
      page.getByLabel('Modelo do chat'),
      page.getByLabel('Modelo da busca (embeddings)'),
    ]
    for (const alvo of alvos) {
      await alvo.scrollIntoViewIfNeeded()
      expect(await alturaDe(alvo)).toBeGreaterThanOrEqual(44)
    }
    const mostrar = (await page.getByRole('button', { name: 'Mostrar a chave' }).boundingBox())!
    expect(mostrar.width).toBeGreaterThanOrEqual(44)
    expect(await semRolagemHorizontal(page)).toBe(true)
  })
}

test('aba IA com teclado aberto 360×400: a chave continua visível e o Salvar alcançável', async ({ page }) => {
  await abrir(page, 360, 400)
  await ativarGoogle(page)
  const campo = page.getByLabel('Chave de API do Google')
  await campo.focus()
  await campo.fill('AIza-chave-de-teste')
  await campo.scrollIntoViewIfNeeded()
  const c = (await campo.boundingBox())!
  expect(c.y).toBeGreaterThanOrEqual(0)
  expect(c.y + c.height).toBeLessThanOrEqual(400)
  const salvar = page.getByRole('button', { name: 'Salvar' })
  await salvar.scrollIntoViewIfNeeded()
  const b = (await salvar.boundingBox())!
  expect(b.y).toBeGreaterThanOrEqual(0)
  expect(b.y + b.height).toBeLessThanOrEqual(400)
  expect(await semRolagemHorizontal(page)).toBe(true)
})

test('aba IA 360×780: a confirmação cabe na tela e salvar mostra o progresso', async ({ page }) => {
  await abrir(page, 360, 780)
  await ativarGoogle(page)
  await page.getByLabel('Chave de API do Google').fill('AIza-chave-de-teste')
  await page.getByRole('button', { name: 'Salvar' }).click()
  const dialogo = page.getByRole('dialog', { name: 'Salvar Google (Gemini)?' })
  await expect(dialogo).toBeVisible()
  expect(await dialogo.evaluate((e) => e.scrollWidth <= e.clientWidth)).toBe(true)
  for (const botao of await dialogo.getByRole('button').all()) expect(await alturaDe(botao)).toBeGreaterThanOrEqual(44)
  await dialogo.getByRole('button', { name: 'Salvar' }).click()
  await expect(page.getByText(/^0 de 3 trechos indexados/)).toBeVisible()
  expect(await semRolagemHorizontal(page)).toBe(true)
})
