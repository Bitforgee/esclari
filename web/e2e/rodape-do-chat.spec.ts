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

test('C4 sem mensagens a 360x780 a página abre no topo com o título inteiro', async ({ page }) => {
  await abrir(page, 360, 780)
  await page.getByRole('link', { name: /Sua solicitação/ }).waitFor()
  await page.waitForTimeout(300)
  expect(await page.evaluate(() => window.scrollY)).toBe(0)
  const titulo = await caixa(page.getByRole('heading', { name: /^Atendimento ao estudante/ }))
  expect(titulo.y).toBeGreaterThanOrEqual(0)
  expect(titulo.y + titulo.height).toBeLessThanOrEqual(780)
})
