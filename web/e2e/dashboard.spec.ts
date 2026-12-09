import { expect, test, type Page } from './teste'
import { IndicadoresDePiorCaso, IndicadoresSemConversas, simularApi, simularIndicadores, type DadosDeIndicadores } from './simulada'

test.use({ serviceWorkers: 'block' })

const NumerosChave = ['Indicador principal', 'Conversas', 'Chamados abertos agora', 'Em atraso agora', 'Chamados resolvidos']
const PrimeiraFileira = ['Chamados abertos e resolvidos por dia', 'Desfechos das conversas', 'Prazos da equipe']
const SegundaFileira = ['Chamados esperando a equipe, por idade', 'Chamados por dia e hora', 'Categorias com mais chamados']
const Graficos = [...PrimeiraFileira, ...SegundaFileira]

const Abas = [
  ['visao-geral', 'Visão geral', ['Chamados por dia e hora', 'Categorias com mais chamados']],
  ['assistente', 'Assistente', ['Conversas por dia', 'Categorias por conversas']],
  ['equipe', 'Equipe', ['Dentro da meta, por período', 'Categorias mais corrigidas']],
  ['conhecimento', 'Conhecimento', ['Artigos', 'Documentos']],
] as const

const GraficosDeSerie = '[role=img][aria-label^="Gráfico de linhas"], [role=img][aria-label^="Gráfico de colunas"]'

async function abrirPainel(page: Page, largura: number, altura: number, { dados = IndicadoresDePiorCaso, aba = 'visao-geral' }: { dados?: DadosDeIndicadores; aba?: string } = {}) {
  await page.addInitScript(() => localStorage.setItem('esclari-barra', 'aberta'))
  await page.setViewportSize({ width: largura, height: altura })
  await simularApi(page, ['ADMINISTRADOR'])
  await simularIndicadores(page, dados)
  await page.goto(`/univag/indicadores?aba=${aba}`)
  await page.getByRole('button', { name: 'Consultar' }).waitFor()
  const reconhecida = Abas.find(([chave]) => chave === aba)!
  for (const titulo of reconhecida[2]) await page.getByRole('region', { name: titulo }).waitFor()
  await page.waitForFunction(() => !document.querySelector('[data-esqueleto]'))
  await page.evaluate(() => document.fonts.ready)
  await page.waitForFunction(() => document.getAnimations().every((a) => a.playState === 'finished'))
}

const caixaDe = (page: Page, nome: string) => page.getByRole('region', { name: nome, exact: true })
const cartaoDoNumero = (page: Page, rotulo: string) => page.locator('main dt', { hasText: new RegExp(`^${rotulo}$`) }).locator('xpath=ancestor::*[@data-slot="card"][1]')

async function medidasDosCartoes(page: Page, nomes: { nome: string; localizador: ReturnType<Page['locator']> }[]) {
  const medidas: { nome: string; x: number; y: number; fim: number; direita: number }[] = []
  for (const { nome, localizador } of nomes) {
    await expect(localizador, nome).toBeVisible()
    const c = (await localizador.boundingBox())!
    medidas.push({ nome, x: Math.round(c.x), y: Math.round(c.y), fim: Math.round(c.y + c.height), direita: Math.round(c.x + c.width) })
  }
  return medidas
}

const foraDaJanela = (medidas: Awaited<ReturnType<typeof medidasDosCartoes>>, largura: number, altura: number) =>
  medidas.flatMap((m) => [
    ...(m.fim > altura ? [`${m.nome}: termina em ${m.fim} px, ${m.fim - altura} px abaixo da janela de ${altura} px`] : []),
    ...(m.y < 0 ? [`${m.nome}: começa em ${m.y} px`] : []),
    ...(m.direita > largura ? [`${m.nome}: termina em x ${m.direita} px, ${m.direita - largura} px à direita da janela`] : []),
  ])

const rolagemVertical = (page: Page) =>
  page.evaluate(() => {
    const documento = document.documentElement
    const rolantes = [...document.querySelectorAll('*')]
      .filter((e) => ['auto', 'scroll'].includes(getComputedStyle(e).overflowY) && e.scrollHeight > e.clientHeight + 1)
      .map((e) => `${e.tagName.toLowerCase()} ${e.scrollHeight}/${e.clientHeight}`)
    window.scrollTo(0, 100_000)
    const rolou = window.scrollY
    window.scrollTo(0, 0)
    return { conteudo: documento.scrollHeight, janela: window.innerHeight, excesso: documento.scrollHeight - window.innerHeight, rolou, rolantes }
  })

async function barraAberta(page: Page) {
  const largura = await page.locator('[data-sidebar=sidebar]').evaluate((e) => e.getBoundingClientRect().width)
  expect(largura, 'barra lateral aberta').toBeGreaterThan(200)
}

test.describe('computador', () => {
  test('1440×900: cinco números-chave e seis gráficos inteiros na janela, sem rolagem', async ({ page }) => {
    await abrirPainel(page, 1440, 900)
    await barraAberta(page)
    const medidas = await medidasDosCartoes(page, [
      ...NumerosChave.map((nome) => ({ nome, localizador: cartaoDoNumero(page, nome) })),
      ...Graficos.map((nome) => ({ nome, localizador: caixaDe(page, nome) })),
    ])
    expect(medidas.map((m) => m.nome)).toHaveLength(11)
    expect.soft(foraDaJanela(medidas, 1440, 900), JSON.stringify(medidas)).toEqual([])
    const rolagem = await rolagemVertical(page)
    expect.soft(rolagem.excesso, `a página tem ${rolagem.conteudo} px de altura numa janela de ${rolagem.janela} px: ${JSON.stringify(rolagem)}`).toBeLessThanOrEqual(0)
    expect.soft(rolagem.rolou, 'a janela não rola').toBe(0)
    expect.soft(rolagem.rolantes, 'nenhum contêiner rola').toEqual([])
  })

  test('1280×800: cinco números-chave e a primeira fileira de gráficos inteiros na janela', async ({ page }) => {
    await abrirPainel(page, 1280, 800)
    await barraAberta(page)
    const medidas = await medidasDosCartoes(page, [
      ...NumerosChave.map((nome) => ({ nome, localizador: cartaoDoNumero(page, nome) })),
      ...PrimeiraFileira.map((nome) => ({ nome, localizador: caixaDe(page, nome) })),
    ])
    expect(medidas).toHaveLength(8)
    expect(foraDaJanela(medidas, 1280, 800), JSON.stringify(medidas)).toEqual([])
  })

  test('1440×900: o mouse no centro de cada ponto das duas séries lê o próprio dia', async ({ page }) => {
    await abrirPainel(page, 1440, 900)
    for (const [aba, titulo] of [['visao-geral', 'Chamados abertos e resolvidos por dia'], ['assistente', 'Conversas por dia']] as const) {
      if (aba !== 'visao-geral') await abrirPainel(page, 1440, 900, { aba })
      const regiao = page.getByRole('region', { name: titulo })
      const area = (await regiao.locator('[data-area]').boundingBox())!
      const leitura = regiao.locator('p[aria-live="polite"]')
      for (let i = 0; i < 15; i++) {
        await page.mouse.move(area.x + (area.width * (i + 0.5)) / 15, area.y + area.height / 2)
        await expect(leitura, `${titulo}: ponto ${i + 1}`).toHaveText(new RegExp(`^${String(i + 1).padStart(2, '0')}/11:`))
      }
    }
  })

  test('1280×800: os seis gráficos aparecem na ordem da spec, em 3 colunas', async ({ page }) => {
    await abrirPainel(page, 1280, 800)
    const medidas = await medidasDosCartoes(page, Graficos.map((nome) => ({ nome, localizador: caixaDe(page, nome) })))
    expect(new Set(medidas.slice(0, 3).map((m) => m.y)).size, 'primeira fileira').toBe(1)
    expect(new Set(medidas.slice(3).map((m) => m.y)).size, 'segunda fileira').toBe(1)
    expect(medidas.slice(0, 3).map((m) => m.x), 'colunas crescentes').toEqual([...medidas.slice(0, 3).map((m) => m.x)].sort((a, b) => a - b))
    expect(medidas[3].y, 'segunda fileira abaixo da primeira').toBeGreaterThan(medidas[0].fim - 1)
  })

  for (const [largura, altura] of [[1440, 900], [1280, 800], [1100, 800]] as const)
    test(`${largura}×${altura} sem dados de conversas: nenhuma fileira da grade tem coluna vazia`, async ({ page }) => {
      await abrirPainel(page, largura, altura, { dados: IndicadoresSemConversas })
      await expect(page.getByText('Desfechos das conversas'), 'sem o cartão de desfechos').toHaveCount(0)
      await expect(page.locator('main dt', { hasText: /^(Indicador principal|Conversas)$/ })).toHaveCount(0)
      const grade = await page.evaluate(() => {
        const painel = document.querySelector('[role=tabpanel]')!.getBoundingClientRect()
        const cartoes = [...document.querySelectorAll('[role=tabpanel] [data-slot=card]')].map((e) => {
          const c = e.getBoundingClientRect()
          return { nome: (e.querySelector('dt, h2')?.textContent ?? '').trim(), x: c.x, y: Math.round(c.y), direita: c.right }
        })
        return { esquerda: painel.left, direita: painel.right, cartoes }
      })
      expect(grade.cartoes.length, 'três números-chave e cinco gráficos').toBe(8)
      const fileiras = Map.groupBy(grade.cartoes, (c) => c.y)
      expect(fileiras.size, 'ao menos três fileiras').toBeGreaterThanOrEqual(3)
      for (const [y, fileira] of fileiras) {
        const ordenados = [...fileira].sort((a, b) => a.x - b.x)
        const rotulo = `fileira em y=${y}: ${ordenados.map((c) => c.nome).join(' | ')}`
        expect(Math.abs(ordenados[0].x - grade.esquerda), `${rotulo}: começa na borda esquerda`).toBeLessThanOrEqual(1)
        expect(Math.abs(ordenados.at(-1)!.direita - grade.direita), `${rotulo}: termina na borda direita`).toBeLessThanOrEqual(1)
        for (let i = 1; i < ordenados.length; i++) expect(ordenados[i].x - ordenados[i - 1].direita, `${rotulo}: vão entre vizinhos`).toBeLessThanOrEqual(13)
      }
    })
})

type Culpado = string

async function varrerCelular(page: Page) {
  return page.evaluate(
    ([seriesGraficos]) => {
      const conteudo = document.querySelector('[class*="container/main"]')!
      const visivel = (e: Element) => {
        const r = e.getBoundingClientRect()
        return e.checkVisibility() && r.width > 0 && r.height > 0
      }
      const nome = (e: Element) => `${e.tagName.toLowerCase()}${e.getAttribute('aria-label') ? `[${e.getAttribute('aria-label')!.slice(0, 40)}]` : ''}${(e.textContent ?? '').trim() ? ` "${(e.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 40)}"` : ''}`
      const documento = document.documentElement
      const principal = document.querySelector('main')!
      const cortados: Culpado[] = []
      for (const e of conteudo.querySelectorAll('*')) {
        if (e instanceof SVGElement || !visivel(e)) continue
        const estilo = getComputedStyle(e)
        const corta = ['hidden', 'clip', 'auto', 'scroll'].includes(estilo.overflowX)
        if (estilo.textOverflow === 'ellipsis') cortados.push(`reticências: ${nome(e)}`)
        if (corta && e.scrollWidth > e.clientWidth + 1 && e.clientWidth > 0) cortados.push(`${estilo.overflowX} ${e.scrollWidth}>${e.clientWidth}: ${nome(e)}`)
        if (estilo.getPropertyValue('-webkit-line-clamp') !== 'none' && estilo.getPropertyValue('-webkit-line-clamp') !== '') cortados.push(`line-clamp: ${nome(e)}`)
        const texto = [...e.childNodes].some((n) => n.nodeType === Node.TEXT_NODE && (n.textContent ?? '').trim() !== '')
        if (texto) {
          const faixa = document.createRange()
          faixa.selectNodeContents(e)
          const t = faixa.getBoundingClientRect()
          const cartao = e.closest('[data-slot=card]')?.getBoundingClientRect()
          if (cartao && (t.right > cartao.right + 1 || t.left < cartao.left - 1)) cortados.push(`texto fora do cartão (${Math.round(t.right)} > ${Math.round(cartao.right)}): ${nome(e)}`)
          if (t.right > documento.clientWidth + 1) cortados.push(`texto fora da janela (${Math.round(t.right)} > ${documento.clientWidth}): ${nome(e)}`)
        }
      }
      const series = [...conteudo.querySelectorAll(seriesGraficos)].filter(visivel).map((e) => ({ nome: nome(e), altura: Math.round(e.getBoundingClientRect().height) }))
      const areas = [...conteudo.querySelectorAll('figure svg[preserveAspectRatio]')].filter(visivel).map((e) => ({ nome: nome(e.closest('[role=img]') ?? e), altura: Math.round(e.getBoundingClientRect().height) }))
      const alvos = [...conteudo.querySelectorAll('button, a, select, input, [role=tab]')]
        .filter(visivel)
        .map((e) => ({ nome: nome(e), altura: Math.round(e.getBoundingClientRect().height * 10) / 10 }))
      return {
        janela: documento.scrollWidth - documento.clientWidth,
        principal: principal.scrollWidth - principal.clientWidth,
        conteudo: conteudo.scrollWidth - conteudo.clientWidth,
        cortados: [...new Set(cortados)],
        series,
        areas,
        alvos,
        abasVisiveis: [...conteudo.querySelectorAll('[role=tab]')].filter(visivel).length,
        toqueGrosso: matchMedia('(pointer: coarse)').matches,
      }
    },
    [GraficosDeSerie] as const,
  )
}

test.describe('celular', () => {
  test.use({ hasTouch: true })

  for (const [largura, altura] of [[360, 780], [844, 390]] as const)
    for (const [chave, nome, titulos] of Abas)
      test(`${largura}×${altura}, aba ${nome}: sem rolagem horizontal, sem texto cortado, gráficos de 160 px e alvos de 44 px`, async ({ page }) => {
        await abrirPainel(page, largura, altura, { aba: chave })
        const m = await varrerCelular(page)
        expect(m.toqueGrosso, 'ponteiro grosso').toBe(true)
        if (largura === 360) {
          expect(m.abasVisiveis, 'as abas viram a lista "Seção"').toBe(0)
          await expect(page.getByLabel('Seção')).toBeVisible()
        } else {
          expect(m.abasVisiveis, 'abas na horizontal com 768 px de conteúdo').toBe(4)
          await expect(page.getByLabel('Seção')).toBeHidden()
        }
        expect.soft(m.janela, 'rolagem horizontal na janela').toBeLessThanOrEqual(0)
        expect.soft(m.principal, 'rolagem horizontal em main').toBeLessThanOrEqual(0)
        expect.soft(m.conteudo, 'rolagem horizontal no conteúdo').toBeLessThanOrEqual(0)
        expect.soft(m.cortados, 'texto cortado').toEqual([])
        const esperadas = chave === 'visao-geral' ? 2 : chave === 'assistente' ? 1 : 0
        expect.soft(m.series.length, `gráficos de linhas e colunas na aba ${nome}`).toBe(esperadas)
        expect.soft(m.series.filter((s) => s.altura < 160).map((s) => `${s.nome}: ${s.altura} px`), 'gráficos abaixo de 160 px').toEqual([])
        expect.soft(m.areas.filter((s) => s.altura < 160).map((s) => `${s.nome}: ${s.altura} px`), 'áreas de desenho abaixo de 160 px').toEqual([])
        expect.soft(m.alvos.length, 'há alvos de toque na aba').toBeGreaterThan(0)
        expect.soft(m.alvos.filter((a) => a.altura < 43.9).map((a) => `${a.nome}: ${a.altura} px`), `alvos de toque abaixo de 44 px a ${largura}×${altura}`).toEqual([])
        for (const titulo of titulos) await expect(page.getByRole('region', { name: titulo })).toBeVisible()
      })

  test('360×780: a lista "Seção" troca de aba e a URL ganha aba=', async ({ page }) => {
    await abrirPainel(page, 360, 780)
    const secao = page.getByLabel('Seção')
    await expect(secao.locator('option')).toHaveText(Abas.map(([, nome]) => nome))
    for (const [chave, nome, titulos] of Abas.slice(1)) {
      await secao.selectOption({ label: nome })
      await expect(page).toHaveURL(new RegExp(`aba=${chave}(&|$)`))
      for (const titulo of titulos) await expect(page.getByRole('region', { name: titulo })).toBeVisible()
    }
    await secao.selectOption({ label: 'Visão geral' })
    await expect(page).toHaveURL(/aba=visao-geral(&|$)/)
    await expect(page.getByRole('region', { name: 'Chamados por dia e hora' })).toBeVisible()
  })
})
