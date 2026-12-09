import { expect, test, type Locator, type Page } from './teste'
import { buttonVariants } from '../src/ui/button'
import { chamadoSimulado, simularApi, Telas } from './simulada'

test.use({ serviceWorkers: 'block' })

const caixa = async (l: Locator) => (await l.boundingBox())!
async function abrirTela(page: Page, nome: string) {
  const [, caminho, esperar] = Telas.find(([n]) => n === nome)!
  await page.goto(caminho)
  await esperar(page)
}
const altura = async (l: Locator) => (await caixa(l.first())).height
const Listas = ['Fila', 'Minhas solicitações', 'Artigos', 'Documentos', 'Usuários', 'Cadastros']

test.describe('S1 celular', () => {
  test('alerta sem ícone em uma linha', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await simularApi(page)
    await abrirTela(page, 'Matrículas')
    const alerta = page.locator('[data-slot=alert]', { hasText: 'Há erros no arquivo.' })
    const medidas = await alerta.evaluate((a) => {
      const estilo = getComputedStyle(a)
      const texto = document.createRange()
      texto.selectNodeContents(a)
      const conteudo = a.clientWidth - parseFloat(estilo.paddingLeft) - parseFloat(estilo.paddingRight)
      return { altura: texto.getBoundingClientRect().height, linha: parseFloat(estilo.lineHeight), coluna: parseFloat(estilo.gridTemplateColumns), conteudo }
    })
    expect(medidas.altura).toBeLessThanOrEqual(medidas.linha * 1.5)
    expect(Math.abs(medidas.coluna - medidas.conteudo)).toBeLessThanOrEqual(1)
  })

  test('alvos de toque de 44 px abaixo de 768', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await simularApi(page)
    const nomes = ['default', 'sm', 'lg', 'xs', 'icon', 'icon-xs', 'icon-sm', 'icon-lg'] as const
    const medidos: Record<string, number> = {}
    await abrirTela(page, 'Artigos')
    medidos.default = await altura(page.getByRole('button', { name: 'Novo' }))
    await abrirTela(page, 'Assistente')
    medidos.enviar = await altura(page.getByRole('button', { name: 'Enviar' }))
    medidos.sm = await altura(page.locator('[data-slot=button][data-size=sm]'))
    medidos['icon-sm'] = await altura(page.getByRole('button', { name: 'Anexar arquivo' }))
    await page.locator('input[type=file]').setInputFiles({ name: 'foto.png', mimeType: 'image/png', buffer: Buffer.from('x') })
    medidos['icon-xs'] = await altura(page.getByRole('button', { name: 'Remover foto.png' }))
    await abrirTela(page, 'Usuários')
    medidos.icon = await altura(page.getByRole('button', { name: /^Ações de/ }))
    await abrirTela(page, 'Assistente')
    for (const tamanho of nomes.filter((n) => !(n in medidos))) {
      await page.evaluate(([id, classe]) => document.body.insertAdjacentHTML('beforeend', `<button id="${id}" class="${classe}">x</button>`), [`t-${tamanho}`, buttonVariants({ size: tamanho })])
      medidos[tamanho] = await altura(page.locator(`#t-${tamanho}`))
    }
    for (const tamanho of [...nomes, 'enviar']) expect(medidos[tamanho], `Button ${tamanho}`).toBeGreaterThanOrEqual(44)
    await abrirTela(page, 'Login')
    expect(await altura(page.getByLabel('CPF'))).toBeGreaterThanOrEqual(44)
    await abrirTela(page, 'Cadastros')
    expect(await altura(page.getByLabel('Cadastro'))).toBeGreaterThanOrEqual(44)
    await abrirTela(page, 'Usuários')
    expect(await altura(page.getByRole('button', { name: /^Ações de/ }))).toBeGreaterThanOrEqual(44)
    await page.setViewportSize({ width: 1024, height: 800 })
    await abrirTela(page, 'Artigos')
    expect(await altura(page.getByRole('button', { name: 'Novo' }))).toBe(36)
  })

  test('Indicadores sem texto cortado na Visão geral e no Assistente', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await simularApi(page, undefined, true)
    const abas = [
      ['visao-geral', 'Resolvidas sem reabertura, sobre as conversas com desfecho', 'Acadêmico'],
      ['assistente', 'Resolvidas pelo assistente, sobre as conversas com desfecho', 'Financeiro'],
    ] as const
    for (const [aba, nota, categoria] of abas) {
      await page.goto(`/univag/indicadores?aba=${aba}`)
      await page.locator('tbody td:first-child', { hasText: categoria }).first().waitFor()
      await page.getByRole('img', { name: /Gráfico de (linhas|colunas)/ }).first().waitFor()
      const { varridos, cortados } = await page.evaluate(() => {
        const todos = [...document.querySelectorAll('[class*="container/main"] *')]
        return {
          varridos: todos.length,
          cortados: todos
            .filter((e) => getComputedStyle(e).textOverflow === 'ellipsis' || (!(e instanceof SVGElement) && e.clientWidth > 0 && e.scrollWidth > e.clientWidth))
            .map((e) => e.outerHTML.slice(0, 80)),
        }
      })
      expect(varridos, `${aba}: elementos varridos`).toBeGreaterThan(0)
      expect(cortados, aba).toEqual([])
      await expect(page.getByText(nota)).toBeVisible()
    }
    const rotulo = page.locator('tbody td:first-child', { hasText: 'Financeiro' })
    expect((await rotulo.textContent())!.replace(/\s/g, '')).toBe('Financeiro>Boletosemensalidades2026')
  })

  for (const [largura, altura] of [[360, 780], [844, 390]]) {
    test(`Indicadores claros em ${largura}×${altura}: sem rolagem horizontal, sem texto cortado e gráficos de 160 px`, async ({ page }) => {
      await page.setViewportSize({ width: largura, height: altura })
      await simularApi(page, undefined, true)
      await abrirTela(page, 'Indicadores')
      await page.getByRole('img', { name: /Gráfico de colunas/ }).first().waitFor()
      const medir = () =>
        page.evaluate(() => ({
          rolagem: document.documentElement.scrollWidth - window.innerWidth,
          linhas: [...document.querySelectorAll('figure svg[preserveAspectRatio]')].map((s) => Math.round(s.getBoundingClientRect().height)),
          colunas: [...document.querySelectorAll('[role=img][aria-label^="Gráfico de colunas"]')].map((s) => Math.round(s.getBoundingClientRect().height)),
          barras: [...document.querySelectorAll('[data-segmento]')].length,
          cortados: [...document.querySelectorAll('[class*="container/main"] *')]
            .filter((e) => !(e instanceof SVGElement) && getComputedStyle(e).textOverflow === 'ellipsis')
            .map((e) => e.outerHTML.slice(0, 80)),
        }))
      const geral = await medir()
      expect(geral.rolagem).toBeLessThanOrEqual(0)
      expect(geral.linhas.length, 'gráfico de linhas na Visão geral').toBe(1)
      expect(geral.colunas.length, 'colunas da fila por idade na Visão geral').toBe(1)
      for (const h of [...geral.linhas, ...geral.colunas]) expect(h).toBeGreaterThanOrEqual(160)
      expect(geral.barras).toBeGreaterThan(0)
      expect(geral.cortados).toEqual([])
      await expect(page.getByRole('region', { name: 'Chamados esperando a equipe, por idade' }).getByText('O mais antigo espera há 17 dias')).toBeVisible()

      await page.goto('/univag/indicadores?aba=assistente')
      await page.getByRole('region', { name: 'Conversas por dia' }).waitFor()
      const assistente = await medir()
      expect(assistente.rolagem).toBeLessThanOrEqual(0)
      expect(assistente.linhas.length, 'colunas de conversas por dia no Assistente').toBe(1)
      for (const h of assistente.linhas) expect(h).toBeGreaterThanOrEqual(160)
      expect(assistente.cortados).toEqual([])
    })
  }
  test('Cadastros: seletor no topo e o botão de criar logo abaixo, na primeira tela', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await simularApi(page)
    await abrirTela(page, 'Cadastros')
    const seletor = await caixa(page.getByLabel('Cadastro'))
    const novo = await caixa(page.getByRole('button', { name: /^Nov[oa] / }))
    expect(novo.y).toBeGreaterThan(seletor.y)
    expect(novo.y - (seletor.y + seletor.height)).toBeLessThanOrEqual(120)
    expect(novo.y + novo.height).toBeLessThanOrEqual(844)
    expect(novo.height).toBeGreaterThanOrEqual(36)
  })
})

test.describe('S2 celular', () => {
  test('listas viram cartões abaixo de 768', async ({ page }) => {
    await simularApi(page)
    for (const nome of Listas) {
      await page.setViewportSize({ width: 390, height: 844 })
      await abrirTela(page, nome)
      const principal = page.getByRole('main')
      expect(await principal.locator('table:visible').count(), nome).toBe(0)
      const cartoes = principal.getByRole('listitem')
      expect(await cartoes.count(), nome).toBeGreaterThan(0)
      if (nome === 'Fila' || nome === 'Minhas solicitações') {
        expect(await cartoes.locator('[data-slot=badge]').count(), `${nome}: 1 selo por linha`).toBe(await cartoes.count())
        const s = await caixa(cartoes.first().locator('[data-slot=badge]'))
        const assunto = await caixa(cartoes.first().getByRole('link'))
        expect(s.y, `${nome}: selo abaixo do assunto`).toBeGreaterThanOrEqual(assunto.y + assunto.height - 1)
      }
      await page.setViewportSize({ width: 1024, height: 800 })
      await abrirTela(page, nome)
      expect(await page.getByRole('main').locator('table:visible').count(), `${nome} a 1024`).toBeGreaterThan(0)
    }
  })

  test('Ações do chamado no rodapé abaixo de 1024', async ({ page }) => {
    await simularApi(page)
    await page.setViewportSize({ width: 1024, height: 800 })
    await abrirTela(page, 'Detalhe do chamado')
    expect(await page.getByRole('button', { name: 'Mais', exact: true }).count()).toBe(0)
    const nomesNoCartao = await page.locator('[data-slot=card]', { has: page.getByText('Ações', { exact: true }) }).getByRole('button').allInnerTexts()
    expect(nomesNoCartao.length).toBeGreaterThan(0)
    for (const largura of [390, 1023]) {
      await page.setViewportSize({ width: largura, height: 800 })
      await abrirTela(page, 'Detalhe do chamado')
      const botao = page.getByRole('button', { name: 'Mais', exact: true })
      const estilo = await botao.evaluate((b) => ({ posicao: getComputedStyle(b.parentElement!).position, fundo: getComputedStyle(b.parentElement!).bottom }))
      expect(estilo, `${largura} px`).toEqual({ posicao: 'fixed', fundo: '0px' })
      expect(await altura(botao)).toBeGreaterThanOrEqual(44)
      await botao.click()
      const folha = page.getByRole('dialog')
      await expect(folha).toBeVisible()
      const f = await caixa(folha)
      expect(f.y + f.height, 'vem de baixo').toBeCloseTo(800, 0)
      expect((await folha.getByRole('button').allInnerTexts()).filter((t) => t !== 'Fechar' && t !== ''), `${largura} px`).toEqual(nomesNoCartao)
    }
  })

  test('ação no Sheet fecha e atualiza', async ({ page }) => {
    await simularApi(page)
    let resolvido = false
    const json = (estado: string) => ({ status: 200, contentType: 'application/json', body: JSON.stringify(chamadoSimulado(estado)) })
    await page.route('**/api/chamados/ESC-000123', (rota) => rota.fulfill(json(resolvido ? 'RESOLVIDO' : 'ABERTO')))
    await page.route('**/api/chamados/ESC-000123/resolver', (rota) => {
      resolvido = true
      return rota.fulfill(json('RESOLVIDO'))
    })
    await page.setViewportSize({ width: 390, height: 844 })
    await abrirTela(page, 'Detalhe do chamado')
    const selo = page.getByRole('main').locator('[data-slot=badge]').first()
    await expect(selo).toHaveText('Aberto')
    await page.getByRole('button', { name: 'Mais', exact: true }).click()
    await page.getByRole('dialog').getByLabel('Resolução').fill('Boleto reemitido.')
    await page.getByRole('dialog').getByRole('button', { name: 'Resolver' }).click()
    await page.getByRole('dialog', { name: 'Resolver o chamado?' }).getByRole('button', { name: 'Resolver chamado' }).click()
    await expect(page.getByRole('dialog')).toBeHidden()
    await expect(selo).toHaveText('Resolvido')
  })

  test('sem rolagem horizontal a 360', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 })
    await simularApi(page, undefined, true)
    for (const nome of [...Listas, 'Detalhe do chamado']) {
      await abrirTela(page, nome)
      expect(await page.evaluate(() => document.documentElement.scrollWidth), nome).toBeLessThanOrEqual(360)
    }
  })
})

test.describe('mobile-m0 celular', () => {
  test('caixas de marcação: a linha inteira é o rótulo de 44 px', async ({ page }) => {
    for (const largura of [390, 360]) {
      await page.setViewportSize({ width: largura, height: 780 })
      await simularApi(page)
      await abrirTela(page, 'Detalhe do chamado')
      for (const nome of ['Nota interna', 'Aguardando aluno']) {
        const linha = page.locator('label', { hasText: nome })
        const medida = await caixa(linha)
        expect(medida.height, nome + ' a ' + largura).toBeGreaterThanOrEqual(44)
        await linha.getByText(nome, { exact: true }).click()
        await expect(page.getByLabel(nome)).toBeChecked()
        await linha.getByText(nome, { exact: true }).click()
      }
    }
  })

  test('itens de menu de 44 px e Desativar depois do separador', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await simularApi(page, undefined, true)
    await abrirTela(page, 'Usuários')
    await page.getByRole('button', { name: /^Ações de Bruno/ }).click()
    const itens = page.getByRole('menuitem')
    for (const item of await itens.all()) expect((await caixa(item)).height).toBeGreaterThanOrEqual(44)
    const desativar = await caixa(page.getByRole('menuitem', { name: 'Desativar' }))
    const separador = await caixa(page.getByRole('separator'))
    expect(separador.y + separador.height).toBeLessThanOrEqual(desativar.y + 1)
  })

  test('botão depois da senha criada tem 44 px e leva ao login', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await simularApi(page)
    await page.route('**/api/auth/definir-senha', (rota) => rota.fulfill({ status: 204 }))
    await abrirTela(page, 'Criar senha')
    await page.getByLabel('Nova senha').fill('senha-boa-123')
    await page.getByRole('button', { name: 'Salvar senha' }).click()
    const entrar = page.getByRole('link', { name: 'Entrar' })
    expect((await caixa(entrar)).height).toBeGreaterThanOrEqual(44)
    await entrar.click()
    await expect(page).toHaveURL(/\/univag$/)
  })
})
