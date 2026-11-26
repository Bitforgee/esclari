import { expect, test, type Locator, type Page } from './teste'
import { simularApi } from './simulada'

test.use({ serviceWorkers: 'block' })

const caixa = async (l: Locator) => (await l.boundingBox())!
const rodape = (page: Page) => page.getByTestId('compositor').locator('xpath=ancestor::div[contains(@class,"sticky")]')

async function abrir(page: Page, largura: number, altura: number) {
  await page.setViewportSize({ width: largura, height: altura })
  await simularApi(page, ['ALUNO'])
  await page.goto('/univag/assistente')
  await page.getByLabel('Mensagem').waitFor()
}

async function enviar(page: Page, texto: string) {
  await page.getByLabel('Mensagem').fill(texto)
  await page.getByRole('button', { name: 'Enviar' }).click()
}

const larguraDaMao = (page: Page) => page.getByRole('button', { name: 'Falar com atendente' }).locator('svg').evaluate((e) => e.getBoundingClientRect().width)

test('C1 a 360x780 com a conversa em andamento os dois botões ficam numa fileira e a mão some', async ({ page }) => {
  await abrir(page, 360, 780)
  await enviar(page, 'preciso do boleto do semestre')
  await page.locator('.is-assistant').first().waitFor()
  const atendente = await caixa(page.getByRole('button', { name: 'Falar com atendente' }))
  const encerrar = await caixa(page.getByRole('button', { name: 'Encerrar conversa' }))
  expect(Math.abs(atendente.y - encerrar.y)).toBeLessThanOrEqual(1)
  expect(await larguraDaMao(page)).toBe(0)
})

test('C1 a 390x844 a mão aparece com 16 px', async ({ page }) => {
  await abrir(page, 390, 844)
  expect(await larguraDaMao(page)).toBe(16)
})

test('C2 o placeholder é Pergunte à instituição… e o campo vazio mede 44 px a 360x780', async ({ page }) => {
  await abrir(page, 360, 780)
  const campo = page.getByLabel('Mensagem')
  await expect(campo).toHaveAttribute('placeholder', 'Pergunte à instituição…')
  expect(Math.abs((await caixa(campo)).height - 44)).toBeLessThanOrEqual(1)
})

test('C3 a 360x740 a resposta e o aviso de erro ficam acima do rodapé', async ({ page }) => {
  await abrir(page, 360, 740)
  await enviar(page, 'preciso do boleto do semestre')
  await page.getByText('Isso resolveu?').waitFor()
  await expect
    .poll(async () => (await caixa(page.locator('.is-assistant').last())).y + (await caixa(page.locator('.is-assistant').last())).height - (await caixa(rodape(page))).y)
    .toBeLessThanOrEqual(1)

  await page.route('**/api/conversas/1/mensagens', (r) => r.fulfill({ status: 500, contentType: 'application/json', body: JSON.stringify({ status: 500, detail: 'Falha no serviço.' }) }))
  await enviar(page, 'outra pergunta')
  const aviso = page.getByRole('alert').filter({ hasText: 'Falha no serviço.' })
  await aviso.waitFor()
  await expect.poll(async () => (await caixa(aviso)).y + (await caixa(aviso)).height - (await caixa(rodape(page))).y).toBeLessThanOrEqual(1)
})

test('C3 a 360x740 o indicador de digitação de um envio com foto fica acima do rodapé', async ({ page }) => {
  await abrir(page, 360, 740)
  await page.route('**/api/conversas', (r) =>
    r.fulfill({ status: 201, contentType: 'application/json', body: JSON.stringify({ conversaId: 1, resposta: { tipo: 'pergunta', texto: 'De qual semestre é o boleto? Se puder, envie uma foto dele.' } }) }),
  )
  await page.route('**/api/conversas/1/mensagens', (r) =>
    r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ resposta: { tipo: 'pergunta', texto: 'Pode enviar uma foto do boleto?' } }) }),
  )
  await enviar(page, 'preciso do boleto')
  await page.getByText('De qual semestre é o boleto?').waitFor()
  for (const n of [1, 2]) {
    await enviar(page, `é do semestre ${n}`)
    await expect(page.getByText('Pode enviar uma foto do boleto?')).toHaveCount(n)
  }
  await expect(page.getByText('Isso resolveu?')).toHaveCount(0)
  expect(await page.evaluate(() => document.documentElement.scrollHeight > innerHeight)).toBe(true)
  let liberar = () => {}
  const retido = new Promise<void>((r) => (liberar = r))
  await page.route('**/api/conversas/1/mensagens', async (r) => {
    await retido
    await r.fallback()
  })
  await page.locator('input[type="file"]').setInputFiles({ name: 'boleto.png', mimeType: 'image/png', buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64') })
  await expect(page.getByRole('button', { name: 'Remover boleto.png' })).toBeVisible()
  await enviar(page, 'segue a foto do boleto')
  const digitando = page.getByLabel('Digitando')
  await digitando.waitFor()
  await expect.poll(async () => (await caixa(digitando)).y + (await caixa(digitando)).height - (await caixa(rodape(page))).y).toBeLessThanOrEqual(1)
  liberar()
})

for (const [largura, altura] of [
  [360, 780],
  [844, 390],
] as const)
  test(`C4 sem mensagens a ${largura}x${altura} a página abre no topo com o título inteiro`, async ({ page }) => {
    await abrir(page, largura, altura)
    await page.getByRole('link', { name: /Sua solicitação/ }).waitFor()
    await page.waitForTimeout(300)
    expect(await page.evaluate(() => window.scrollY)).toBe(0)
    const titulo = await caixa(page.getByRole('heading', { name: /^Atendimento ao estudante/ }))
    expect(titulo.y).toBeGreaterThanOrEqual(0)
    expect(titulo.y + titulo.height).toBeLessThanOrEqual(altura)
  })
