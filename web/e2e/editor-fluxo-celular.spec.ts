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

async function abrirPainel(page: Page, editor: Locator, n = 1) {
  await editor.getByRole('button', { name: new RegExp(`^Caminho ${n}:`) }).tap()
  const painel = page.getByRole('dialog', { name: `Caminho ${n}` })
  await painel.waitFor()
  await page.waitForFunction(() => document.getAnimations().every((a) => a.playState === 'finished'))
  return painel
}

const pequenos = async (alvos: Locator) => {
  const medidas: { nome: string; largura: number; altura: number }[] = []
  for (const a of await alvos.all()) {
    if (!(await a.isVisible())) continue
    const c = (await a.boundingBox())!
    if (c.width < 43.9 || c.height < 43.9) medidas.push({ nome: (await a.getAttribute('aria-label')) ?? ((await a.textContent()) ?? '').trim(), largura: c.width, altura: c.height })
  }
  return medidas
}

const dentroDaTela = async (alvo: Locator, largura: number, altura: number) => {
  const c = (await alvo.boundingBox())!
  return c.x >= 0 && c.y >= 0 && c.x + c.width <= largura + 0.5 && c.y + c.height <= altura + 0.5
}

for (const [largura, altura, rotulo] of [
  [360, 780, 'celular 360x780'],
  [844, 390, 'celular deitado 844x390'],
] as const) {
  test(`${rotulo}: sem rolagem lateral, alvos de 44 px e Salvar e Publicar no rodapé`, async ({ page }) => {
    const editor = await abrir(page, largura, altura)

    expect(await page.evaluate(() => [document.documentElement.scrollWidth <= window.innerWidth, document.documentElement.scrollWidth, window.innerWidth]), `${rotulo}: scrollWidth e innerWidth`).toEqual([true, expect.any(Number), largura])
    const baixos = (await alturas(editor.getByRole('button'))).filter((m) => m.altura < 43.9)
    expect(baixos, `${rotulo}: botões abaixo de 44 px`).toEqual([])
    expect(await pequenos(editor.getByRole('link')), `${rotulo}: links abaixo de 44 px`).toEqual([])
    const barra = editor.getByRole('button', { name: 'Voltar' }).locator('xpath=..')
    expect(await barra.evaluate((e) => getComputedStyle(e).position), `${rotulo}: a barra do topo não é fixa`).toBe('static')
    const rodape = editor.getByRole('button', { name: 'Salvar rascunho' }).locator('xpath=..')
    expect(await rodape.evaluate((e) => getComputedStyle(e).position), `${rotulo}: o rodapé é fixo`).toBe('fixed')
    for (const nome of ['Salvar rascunho', 'Publicar']) {
      const botao = editor.getByRole('button', { name: nome })
      expect(await dentroDaTela(botao, largura, altura), `${rotulo}: ${nome} na tela`).toBe(true)
      const descoberto = await botao.evaluate((e) => {
        const r = e.getBoundingClientRect()
        return e.parentElement!.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))
      })
      expect(descoberto, `${rotulo}: nada cobre ${nome}`).toBe(true)
    }
    const linhas = editor.getByRole('list', { name: 'Caminhos' }).getByRole('listitem')
    await expect(linhas).toHaveCount(3)
    for (const l of await linhas.all()) expect((await l.boundingBox())!.height, `${rotulo}: altura da linha`).toBeGreaterThanOrEqual(63.9)
    const adicionar = editor.getByRole('button', { name: 'Adicionar caminho' })
    await adicionar.evaluate((e) => {
      for (let n = e.parentElement; n; n = n.parentElement) n.scrollTop = n.scrollHeight
    })
    expect((await adicionar.boundingBox())!.y + (await adicionar.boundingBox())!.height, `${rotulo}: o rodapé não cobre o fim da lista`).toBeLessThanOrEqual((await rodape.boundingBox())!.y + 0.5)
    mkdirSync(pasta, { recursive: true })
    await page.screenshot({ path: `${pasta}/${largura}x${altura}.png` })
  })

  test(`${rotulo}: o diálogo de teste cabe na tela, com Fechar e Testar de 44 px`, async ({ page }) => {
    const editor = await abrir(page, largura, altura)

    await editor.getByRole('button', { name: 'Testar', exact: true }).tap()
    const dialogo = page.getByRole('dialog', { name: 'Testar um aluno' })
    await dialogo.waitFor()
    await page.waitForFunction(() => document.getAnimations().every((a) => a.playState === 'finished'))

    expect(await dentroDaTela(dialogo, largura, altura), `${rotulo}: diálogo na tela`).toBe(true)
    expect(await dentroDaTela(dialogo.getByRole('button', { name: 'Fechar' }), largura, altura), `${rotulo}: Fechar visível`).toBe(true)
    expect(await pequenos(dialogo.locator('button, select')), `${rotulo}: alvos abaixo de 44 px`).toEqual([])
    mkdirSync(pasta, { recursive: true })
    await page.screenshot({ path: `${pasta}/${largura}x${altura}-teste.png` })
    const testar = dialogo.getByRole('button', { name: 'Testar' })
    await testar.scrollIntoViewIfNeeded()
    expect(await dentroDaTela(testar, largura, altura), `${rotulo}: Testar alcançável`).toBe(true)
  })

  test(`${rotulo}: o painel ocupa a tela inteira com Concluir visível e alvos de 44 px`, async ({ page }) => {
    const editor = await abrir(page, largura, altura)

    const painel = await abrirPainel(page, editor)

    const p = (await painel.boundingBox())!
    expect([Math.round(p.x), Math.round(p.y), Math.round(p.width), Math.round(p.height)], `${rotulo}: tela inteira`).toEqual([0, 0, largura, altura])
    expect(await dentroDaTela(painel.getByRole('button', { name: 'Concluir' }), largura, altura), `${rotulo}: Concluir visível`).toBe(true)
    expect(await pequenos(painel.locator('button, select, input')), `${rotulo}: alvos abaixo de 44 px`).toEqual([])
    expect(await painel.evaluate((e) => [...e.querySelectorAll('*')].every((n) => n.getBoundingClientRect().right <= window.innerWidth + 0.5)), `${rotulo}: nada passa da largura`).toBe(true)
    mkdirSync(pasta, { recursive: true })
    await page.screenshot({ path: `${pasta}/${largura}x${altura}-painel.png` })
    await painel.getByRole('button', { name: /^Curso:/ }).tap()
    expect(await pequenos(page.getByRole('option')), `${rotulo}: opções abaixo de 44 px`).toEqual([])
  })
}

for (const [largura, altura] of [
  [360, 780],
  [667, 375],
] as const) {
  test(`${largura}x${altura}: o aviso de rascunho salvo não cobre o rodapé`, async ({ page }) => {
    const editor = await abrir(page, largura, altura)
    await page.route('**/api/admin/fluxos/7/rascunho', (r) => r.fulfill(json({ numero: 3, caminhos: [] })))

    await editor.getByRole('button', { name: 'Salvar rascunho' }).tap()
    const aviso = page.locator('[data-sonner-toast]').filter({ hasText: 'Rascunho salvo.' })
    await aviso.waitFor()
    await page.waitForFunction(() => document.getAnimations().every((a) => a.playState === 'finished'))

    const rodape = (await editor.getByRole('button', { name: 'Salvar rascunho' }).locator('xpath=..').boundingBox())!
    const caixa = (await aviso.boundingBox())!
    expect(caixa.y + caixa.height, `${largura}x${altura}: fim do aviso e começo do rodapé`).toBeLessThanOrEqual(rodape.y + 0.5)
    expect(caixa.y, `${largura}x${altura}: aviso na tela`).toBeGreaterThanOrEqual(0)
  })
}

test('sair do editor desfaz o espaço reservado para o rodapé', async ({ page }) => {
  const editor = await abrir(page, 360, 780)
  const reservado = () => page.evaluate(() => ['--base-ocupada', 'scroll-padding-bottom'].map((p) => document.documentElement.style.getPropertyValue(p) !== ''))
  expect(await reservado()).toEqual([true, true])

  await editor.getByRole('button', { name: 'Voltar' }).tap()
  await expect(editor).toHaveCount(0)

  expect(await reservado()).toEqual([false, false])
})

test('teclado aberto 360x400: o campo de prazo fica visível e nenhum rodapé fixo o cobre', async ({ page }) => {
  const editor = await abrir(page, 360, 780)
  await page.setViewportSize({ width: 360, height: 400 })
  const painel = await abrirPainel(page, editor)
  await painel.getByLabel('Prazo da etapa 1').selectOption({ label: 'Personalizado…' })
  const prazo = painel.getByLabel('Prazo da etapa 1 (horas)')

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
