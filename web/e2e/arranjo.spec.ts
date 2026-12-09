import { expect, test, type Locator, type Page } from './teste'
import { simularApi, simularIndicadores, Telas, trocaObrigatoria } from './simulada'

test.use({ serviceWorkers: 'block' })

const Links = ['Assistente', 'Minhas solicitações', 'Fila', 'Indicadores', 'Artigos', 'Documentos', 'Usuários', 'Matrículas', 'Cadastros']
const caixa = async (l: Locator) => (await l.boundingBox())!
const assentar = (page: Page) => page.waitForFunction(() => document.getAnimations().every((a) => a.playState === 'finished'))
const Longa =
  'O boleto do semestre fica no Portal do Aluno, em Financeiro, Boletos e mensalidades. Escolha o mês, confira o valor e gere a segunda via; se o valor estiver diferente do contrato, abra uma solicitação para o financeiro conferir a rematrícula do semestre anterior. '.repeat(3)

async function conversaLonga(page: Page) {
  await simularApi(page)
  await page.route('**/api/conversas/1/mensagens', (rota) =>
    rota.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ resposta: { tipo: 'resposta', texto: Longa } }) }),
  )
}

async function enviar(page: Page, texto: string) {
  await page.getByLabel('Mensagem').fill(texto)
  await page.getByRole('button', { name: /Enviar/ }).click()
}

async function amostrarBalaoNovo(page: Page) {
  await page.evaluate(() => {
    const w = window as unknown as { amostras: { transform: string; opacity: string; quadro: number }[]; pronto: boolean }
    w.amostras = []
    w.pronto = false
    const log = document.querySelector('[role="log"]')!
    const observador = new MutationObserver(() => {
      const balao = log.querySelector('.is-user, .is-assistant') as HTMLElement | null
      if (!balao) return
      observador.disconnect()
      const inicio = performance.now()
      const quadro = () => {
        const estilo = getComputedStyle(balao)
        w.amostras.push({ transform: estilo.transform, opacity: estilo.opacity, quadro: w.amostras.length })
        if (performance.now() - inicio < 600) requestAnimationFrame(quadro)
        else w.pronto = true
      }
      requestAnimationFrame(quadro)
    })
    observador.observe(log, { childList: true, subtree: true })
  })
  await enviar(page, 'preciso do boleto')
  await page.waitForFunction(() => (window as unknown as { pronto: boolean }).pronto)
  return page.evaluate(() => (window as unknown as { amostras: { transform: string; opacity: string; quadro: number }[] }).amostras)
}

const QuadrosDoAssentamento = 3
const deslocamentoY = (transform: string) => (transform === 'none' ? 0 : Number(transform.match(/matrix\(([^)]+)\)/)![1].split(',')[5]))
const identidade = (transform: string) => transform === 'none' || transform === 'matrix(1, 0, 0, 1, 0, 0)'

test.describe('Assistente', () => {
  test.use({ viewport: { width: 360, height: 740 } })

  test('compositor visível com a conversa maior que a tela', async ({ page }) => {
    await conversaLonga(page)
    await page.goto('/univag/assistente')
    for (let n = 1; n <= 4; n++) {
      await enviar(page, `mensagem ${n}`)
      await expect(page.locator('.is-assistant')).toHaveCount(n)
    }
    expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBeGreaterThan(740)
    for (const ate of ['topo', 'fim']) {
      await page.evaluate((fim) => window.scrollTo(0, fim ? document.documentElement.scrollHeight : 0), ate === 'fim')
      const falar = await caixa(page.locator('form').filter({ has: page.getByLabel('Mensagem') }))
      const abas = await caixa(page.getByRole('navigation', { name: 'Navegação' }))
      expect(abas.y - (falar.y + falar.height), `${ate} compositor perto da barra`).toBeLessThanOrEqual(16)
      expect(abas.y - (falar.y + falar.height), `${ate} compositor acima da barra`).toBeGreaterThanOrEqual(-1)
      for (const nome of [/Enviar/, /Falar com atendente/]) {
        const c = await caixa(page.getByRole('button', { name: nome }))
        expect(c.y, `${ate} ${nome}`).toBeGreaterThanOrEqual(0)
        expect(c.y + c.height, `${ate} ${nome}`).toBeLessThanOrEqual(740)
      }
    }
  })

  test('movimento reduzido sem animação', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await simularApi(page)
    await page.goto('/univag/assistente')
    await page.getByLabel('Mensagem').waitFor()
    const amostras = await amostrarBalaoNovo(page)
    const assentadas = amostras.filter((a) => a.quadro >= QuadrosDoAssentamento)
    expect(assentadas.length).toBeGreaterThan(10)
    expect(assentadas.filter((a) => !identidade(a.transform))).toEqual([])
    expect(amostras.filter((a) => deslocamentoY(a.transform) % 8 !== 0)).toEqual([])
  })

  test('mensagem nova anima só com transform', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await simularApi(page)
    await page.goto('/univag/assistente')
    await page.getByLabel('Mensagem').waitFor()
    const amostras = await amostrarBalaoNovo(page)
    const deslocamentos = amostras.map((a) => deslocamentoY(a.transform))
    expect(deslocamentos.some((y) => y > 0 && y <= 8)).toBe(true)
    expect(deslocamentos.every((y) => y >= 0 && y <= 8)).toBe(true)
    expect(amostras.map((a) => a.opacity).filter((o) => o !== '1')).toEqual([])
  })

  test('arranjo Assistente', async ({ page }) => {
    await simularApi(page)
    await page.goto('/univag/assistente')
    await enviar(page, 'preciso do boleto do semestre')
    await page.getByText('Isso resolveu?').waitFor()

    const titulo = await caixa(page.getByRole('heading', { name: 'Assistente' }))
    const aviso = await caixa(page.getByText(/Suas mensagens são analisadas/))
    const log = await caixa(page.getByRole('log'))
    const enviarBotao = await caixa(page.getByRole('button', { name: /Enviar/ }))
    expect(aviso.y).toBeGreaterThanOrEqual(titulo.y + titulo.height - 1)
    expect(log.y).toBeGreaterThanOrEqual(aviso.y + aviso.height - 1)
    expect(enviarBotao.y).toBeGreaterThanOrEqual(log.y + log.height - 1)

    const aluno = await caixa(page.locator('.is-user').first())
    const assistente = await caixa(page.locator('.is-assistant').first())
    expect(Math.abs(aluno.x + aluno.width - (log.x + log.width)), JSON.stringify({ aluno, log })).toBeLessThanOrEqual(1)
    expect(Math.abs(assistente.x - log.x)).toBeLessThanOrEqual(1)
    expect(aluno.width).toBeLessThanOrEqual(log.width * 0.9 + 1)
    expect(assistente.width).toBeLessThanOrEqual(log.width * 0.9 + 1)

    const resolveu = await caixa(page.getByText('Isso resolveu?'))
    expect(resolveu.y).toBeGreaterThanOrEqual(assistente.y + assistente.height - 1)

    const falar = await caixa(page.getByRole('button', { name: /Falar com atendente/ }))
    const encerrar = await caixa(page.getByRole('button', { name: 'Encerrar conversa' }))
    expect(Math.max(encerrar.y + encerrar.height, falar.y + falar.height)).toBeLessThanOrEqual(enviarBotao.y + 1)
    expect(Math.max(encerrar.x - (falar.x + falar.width), falar.x - (encerrar.x + encerrar.width), encerrar.y - (falar.y + falar.height), falar.y - (encerrar.y + encerrar.height))).toBeGreaterThanOrEqual(7.5)

    await page.getByRole('button', { name: 'Encerrar conversa' }).click()
    const dialogo = page.getByRole('dialog')
    await expect(dialogo).toContainText('Encerrar a conversa?')
    const d = await caixa(dialogo)
    expect(Math.abs(d.x - 16)).toBeLessThanOrEqual(1)
    expect(Math.abs(d.width - 328)).toBeLessThanOrEqual(1)
    const confirmar = await caixa(dialogo.getByRole('button', { name: 'Encerrar conversa' }))
    const cancelar = await caixa(dialogo.getByRole('button', { name: 'Voltar à conversa' }))
    expect(confirmar.y + confirmar.height).toBeLessThanOrEqual(cancelar.y + 1)
    expect(await dialogo.locator('button').evaluateAll((bs) => bs.map((b) => b.textContent?.trim()).filter((t) => t === 'Voltar à conversa' || t === 'Encerrar conversa'))).toEqual(['Voltar à conversa', 'Encerrar conversa'])
    await dialogo.getByRole('button', { name: 'Voltar à conversa' }).click()

    await page.setViewportSize({ width: 1440, height: 740 })
    await assentar(page)
    const coluna = await caixa(page.locator('main > div > div').first())
    const main = await caixa(page.locator('main'))
    expect(coluna.width).toBeLessThanOrEqual(768)
    expect(Math.abs(coluna.x - main.x - (main.x + main.width - coluna.x - coluna.width))).toBeLessThanOrEqual(1)
  })
})

test.describe('Detalhe do chamado', () => {
  const abrirDetalhe = async (page: Page, largura: number) => {
    await page.setViewportSize({ width: largura, height: 900 })
    await simularApi(page)
    await page.goto('/univag/chamados/ESC-000123')
    await page.getByText('Resumo gerado por IA').waitFor()
    await assentar(page)
  }
  const cartaoAcoes = (page: Page) => page.locator('[data-slot=card]').filter({ has: page.getByText('Ações', { exact: true }) })

  test('detalhe em duas colunas', async ({ page }) => {
    await abrirDetalhe(page, 1440)
    const acoes = await caixa(cartaoAcoes(page))
    const titulo = await caixa(page.getByRole('heading', { level: 2 }).first())
    const resposta = await caixa(page.getByLabel('Responder'))
    expect(Math.abs(acoes.width - 320)).toBeLessThanOrEqual(1)
    expect(acoes.x).toBeGreaterThanOrEqual(Math.max(titulo.x + titulo.width, resposta.x + resposta.width) - 1)
    await expect(cartaoAcoes(page).getByRole('button', { name: 'Assumir' })).toBeVisible()
  })

  for (const largura of [360, 1280])
    test(`detalhe em uma coluna a ${largura} px`, async ({ page }) => {
      await abrirDetalhe(page, largura)
      const topos = [
        page.getByRole('heading', { level: 2 }).first(),
        page.getByRole('heading', { name: 'Conversa com o assistente' }),
        page.getByRole('heading', { name: 'Atendimento' }),
        page.getByLabel('Responder'),
        ...(largura < 1024 ? [] : [cartaoAcoes(page)]),
      ]
      const ys = []
      for (const t of topos) ys.push((await caixa(t)).y)
      for (let i = 1; i < ys.length; i++) expect(ys[i], JSON.stringify(ys)).toBeGreaterThan(ys[i - 1])
    })

  test('arranjo Detalhe do chamado', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 })
    await simularApi(page)
    await page.goto('/univag/chamados/ESC-000123')
    await page.getByText('Resumo gerado por IA').waitFor()
    await page.getByRole('button', { name: /^Conversa com o assistente/ }).click()

    const titulo = await caixa(page.getByRole('heading', { level: 1 }))
    expect(titulo.x).toBeGreaterThanOrEqual(0)
    expect(titulo.x + titulo.width).toBeLessThanOrEqual(360)

    const botoes = page.locator('main > div button')
    expect(await botoes.count()).toBeGreaterThan(0)
    for (const botao of await botoes.all()) {
      if (!(await botao.isVisible())) continue
      expect((await caixa(botao)).height, await botao.textContent() ?? '').toBeGreaterThanOrEqual(44 - 1)
    }

    const balao = page.locator('.is-assistant').filter({ hasText: 'Como emitir a segunda via do boleto do semestre' })
    const b = await caixa(balao)
    const texto = await caixa(balao.getByText('O boleto fica em:', { exact: true }))
    const fonte = await caixa(balao.locator('div.border-t'))
    expect(fonte.y).toBeGreaterThanOrEqual(texto.y + texto.height - 1)
    expect(fonte.x).toBeGreaterThanOrEqual(b.x - 1)
    expect(fonte.x + fonte.width).toBeLessThanOrEqual(b.x + b.width + 1)
    expect(fonte.y + fonte.height).toBeLessThanOrEqual(b.y + b.height + 1)

    await page.setViewportSize({ width: 1024, height: 740 })
    expect((await caixa(page.locator('main > div > div').first())).width).toBeLessThanOrEqual(768)
  })
})

test.describe('Indicadores', () => {
  const NumerosChave = ['Indicador principal', 'Conversas', 'Chamados abertos agora', 'Em atraso agora', 'Chamados resolvidos']
  const Graficos = ['Chamados abertos e resolvidos por dia', 'Desfechos das conversas', 'Prazos da equipe', 'Chamados esperando a equipe, por idade', 'Chamados por dia e hora', 'Categorias com mais chamados']
  const mesmaLinha = (a: { y: number }, b: { y: number }) => Math.abs(a.y - b.y) <= 4

  test('arranjo Indicadores', async ({ page }) => {
    await simularApi(page)
    await simularIndicadores(page)
    await page.setViewportSize({ width: 360, height: 740 })
    await page.goto('/univag/indicadores')
    await page.getByText('Indicador principal').waitFor()
    const campos = async () => ({
      de: await caixa(page.getByLabel('De', { exact: true })),
      ate: await caixa(page.getByLabel('Até', { exact: true })),
      setor: await caixa(page.getByLabel('Setor', { exact: true })),
      consultar: await caixa(page.getByRole('button', { name: 'Consultar' })),
    })
    let c = await campos()
    expect(mesmaLinha(c.de, c.ate)).toBe(true)
    await expect(page.getByRole('button', { name: 'Escolher período no calendário' })).toHaveCount(0)
    expect(c.setor.y).toBeGreaterThanOrEqual(c.de.y + c.de.height - 1)
    expect(c.consultar.y).toBeGreaterThanOrEqual(c.setor.y + c.setor.height - 1)

    const cartao = (rotulo: string) => page.locator('main dt', { hasText: new RegExp(`^${rotulo}$`) }).locator('xpath=ancestor::*[@data-slot="card"][1]')
    const regiao = (titulo: string) => page.getByRole('region', { name: titulo, exact: true })
    const estilo = (l: Locator, propriedade: string) => l.evaluate((e, p) => getComputedStyle(e).getPropertyValue(p), propriedade)
    const colunas = async (alvos: Locator[]) => new Set((await Promise.all(alvos.map(caixa))).map((b) => Math.round(b.x))).size
    for (const [largura, dasMedidas, dosGraficos] of [[360, 2, 1], [1100, 2, 2], [1280, 5, 3], [1440, 5, 3]]) {
      await page.setViewportSize({ width: largura, height: 740 })
      await assentar(page)
      expect(await colunas(NumerosChave.map(cartao)), `${largura} px: colunas dos números-chave`).toBe(dasMedidas)
      expect(await colunas(Graficos.map(regiao)), `${largura} px: colunas dos gráficos`).toBe(dosGraficos)
      const topos = await Promise.all(Graficos.map(async (g) => (await caixa(regiao(g))).y))
      expect(topos.slice(1).every((y, i) => y >= topos[i] - 1), `${largura} px: ordem de leitura dos gráficos`).toBe(true)
      if (dosGraficos === 1) {
        const caixas = await Promise.all(Graficos.map((g) => caixa(regiao(g))))
        for (const [i, b] of caixas.slice(1).entries()) expect(b.y, `${largura} px: ${Graficos[i + 1]} abaixo de ${Graficos[i]}`).toBeGreaterThanOrEqual(caixas[i].y + caixas[i].height - 1)
      }
    }

    const numero = page.getByRole('main').getByText(/^71,2\s%$/)
    expect(parseFloat(await estilo(numero, 'font-size'))).toBe(40)
    expect(await estilo(numero, 'font-variant-numeric')).toContain('tabular-nums')
    for (const r of NumerosChave.slice(1)) {
      const valor = cartao(r).locator('dd > span').first()
      expect(parseFloat(await estilo(valor, 'font-size')), r).toBe(24)
      expect(await estilo(valor, 'font-variant-numeric'), r).toContain('tabular-nums')
      expect(parseFloat(await estilo(cartao(r).locator('dt'), 'font-size')), r).toBe(14)
    }

    for (const [aba, titulo] of [['visao-geral', 'Categorias com mais chamados'], ['assistente', 'Categorias por conversas']]) {
      await page.goto(`/univag/indicadores?aba=${aba}`)
      const bloco = regiao(titulo)
      await expect(bloco.getByRole('table')).toHaveCount(1)
      await expect(bloco.locator('.recharts-responsive-container')).toHaveCount(0)
      await expect(bloco.getByRole('button', { name: /Ver (como )?tabela/ })).toHaveCount(0)
      const [categoria, barra] = [await caixa(bloco.locator('tbody td').first()), await caixa(bloco.locator('[data-barra]').first())]
      expect(barra.height).toBeGreaterThan(0)
      expect(barra.y + barra.height).toBeLessThanOrEqual(categoria.y + categoria.height + 1)
    }

    await page.goto('/univag/indicadores')
    await page.getByText('Indicador principal').waitFor()
    await page.setViewportSize({ width: 1280, height: 740 })
    await assentar(page)
    c = await campos()
    for (const outro of [c.ate, c.setor, c.consultar]) expect(mesmaLinha(c.de, outro), JSON.stringify(c)).toBe(true)
  })
})

test.describe('listas de chamados', () => {
  test('arranjo listas de chamados', async ({ page }) => {
    await simularApi(page)
    for (const caminho of ['/univag/solicitacoes', '/univag/fila']) {
      await page.setViewportSize({ width: 360, height: 740 })
      await page.goto(caminho)
      const linha = page.getByRole('main').getByRole('listitem').filter({ hasText: 'ESC-000123' })
      await linha.waitFor()
      const conteudo = await caixa(page.locator('main > div > div').first())
      expect(await page.getByRole('main').getByRole('table').count(), caminho).toBe(0)
      const l = await caixa(linha)
      expect(conteudo.width - l.width, caminho).toBeLessThanOrEqual(2 + 1)
      expect(conteudo.width - l.width, caminho).toBeGreaterThanOrEqual(0)
      for (const alvo of [linha.getByRole('link', { name: 'ESC-000123' }), linha.getByText(/^Preciso da segunda via/).first(), linha.locator('[data-slot=badge]')]) {
        const a = await caixa(alvo)
        expect(a.y, caminho).toBeGreaterThanOrEqual(l.y - 1)
        expect(a.y + a.height, caminho).toBeLessThanOrEqual(l.y + l.height + 1)
      }

      await page.setViewportSize({ width: 1280, height: 740 })
      await assentar(page)
      expect((await caixa(page.locator('main > div > div').first())).width, caminho).toBeGreaterThan(768)
    }
  })
})

test.describe('acesso', () => {
  test('arranjo telas de acesso', async ({ page }) => {
    await simularApi(page)
    const largura = () => page.evaluate(() => document.documentElement.clientWidth)

    await page.setViewportSize({ width: 360, height: 740 })
    await page.goto('/')
    await page.getByLabel('Sua instituição').waitFor()
    expect(await largura(), 'raiz').toBeLessThanOrEqual(360)

    for (const caminho of ['/univag', '/univag/primeiro-acesso', '/univag/definir-senha?token=t']) {
      await page.setViewportSize({ width: 360, height: 740 })
      await page.goto(caminho)
      const bloco = page.locator('h1').locator('xpath=../..')
      await bloco.waitFor()
      const c = await caixa(bloco)
      expect(Math.abs(c.x - 24), caminho).toBeLessThanOrEqual(1)
      expect(Math.abs(c.width - 312), caminho).toBeLessThanOrEqual(1)

      await page.setViewportSize({ width: 1024, height: 740 })
      const g = await caixa(bloco)
      expect(Math.abs(g.x - 312), caminho).toBeLessThanOrEqual(1)
      expect(Math.abs(g.width - 400), caminho).toBeLessThanOrEqual(1)
    }

    await page.setViewportSize({ width: 360, height: 740 })
    await page.goto('/univag')
    const entrar = await caixa(page.getByRole('button', { name: 'Entrar' }))
    const cpf = await caixa(page.getByLabel('CPF'))
    expect(Math.abs(entrar.width - cpf.width)).toBeLessThanOrEqual(1)
    const link = await caixa(page.getByRole('link', { name: 'Primeiro acesso ou esqueci minha senha' }))
    const bloco = await caixa(page.locator('h1').locator('xpath=../..'))
    expect(link.y).toBeGreaterThanOrEqual(entrar.y + entrar.height - 1)
    expect(Math.abs(link.x - bloco.x)).toBeLessThanOrEqual(1)

    await page.setViewportSize({ width: 1024, height: 740 })
    await page.goto('/univag/trocar-senha')
    await page.getByRole('heading', { name: 'Trocar senha' }).waitFor()
    expect((await caixa(page.locator('main > div > div').first())).width).toBeLessThanOrEqual(384)
  })

  for (const caminho of ['/univag', '/univag/primeiro-acesso', '/univag/definir-senha?token=t', '/'])
    test(`telas de acesso centralizadas ${caminho}`, async ({ page }) => {
      await simularApi(page)
      for (const largura of [360, 1280]) {
        await page.setViewportSize({ width: largura, height: 740 })
        await page.goto(caminho)
        const rotulo = `${caminho} a ${largura}`
        if (caminho === '/') {
          const titulo = page.getByRole('heading', { name: 'Esclari' })
          await titulo.waitFor()
          const cartao = titulo.locator('xpath=..')
          const c = await caixa(cartao)
          expect(c.width, rotulo).toBeLessThanOrEqual(384)
          expect(Math.abs(c.x + c.width / 2 - largura / 2), rotulo).toBeLessThanOrEqual(1)
          continue
        }
        const bloco = page.locator('h1').locator('xpath=../..')
        await bloco.waitFor()
        const b = await caixa(bloco)
        expect(b.width, rotulo).toBeLessThanOrEqual(401)
        expect(Math.abs(b.x + b.width / 2 - largura / 2), rotulo).toBeLessThanOrEqual(1)
        expect(await page.locator('[data-slot=card]').count(), rotulo).toBe(0)
      }
    })
})

const naMesmaLinha = (a: { y: number }, b: { y: number }) => Math.abs(a.y - b.y) <= 4

test.describe('conhecimento', () => {
  test('arranjo Artigos e Documentos', async ({ page }) => {
    await simularApi(page)
    for (const [caminho, titulo, botao, ajuda] of [
      ['/univag/artigos', 'Artigos', /Novo/, /^Orientações internas/],
      ['/univag/documentos', 'Documentos', /Novo documento/, /^PDFs da instituição/],
    ] as const) {
      await page.setViewportSize({ width: 360, height: 740 })
      await page.goto(caminho)
      await page.getByRole('main').getByRole('listitem').first().waitFor()
      await expect(page.getByRole('heading', { level: 1, name: titulo }), caminho).toBeVisible()
      let texto = await caixa(page.getByText(ajuda))
      let novo = await caixa(page.getByRole('button', { name: botao }))
      expect(novo.x + novo.width, caminho).toBeGreaterThanOrEqual(360 - 16 - 1)
      expect(novo.y, caminho).toBeGreaterThanOrEqual(texto.y + texto.height - 1)

      await page.setViewportSize({ width: 1280, height: 740 })
      await assentar(page)
      texto = await caixa(page.getByText(ajuda))
      novo = await caixa(page.getByRole('button', { name: botao }))
      expect(naMesmaLinha({ y: texto.y + texto.height / 2 }, { y: novo.y + novo.height / 2 }), caminho).toBe(true)
      expect(novo.x, caminho).toBeGreaterThan(texto.x + texto.width - 1)
    }

    await page.setViewportSize({ width: 360, height: 740 })
    await page.goto('/univag/artigos')
    await page.getByRole('button', { name: /Novo/ }).click()
    const dialogo = page.getByRole('dialog')
    await dialogo.waitFor()
    const de = await caixa(page.getByLabel('Válido de (opcional)'))
    const ate = await caixa(page.getByLabel('Válido até (opcional)'))
    const calendario = await caixa(page.getByRole('button', { name: 'Escolher validade no calendário' }))
    expect(naMesmaLinha(de, ate)).toBe(true)
    expect(calendario.y).toBeGreaterThanOrEqual(Math.max(de.y + de.height, ate.y + ate.height) - 1)
    const resposta = page.getByRole('textbox', { name: 'Resposta' })
    const alturaDaLinha = await resposta.evaluate((e) => parseFloat(getComputedStyle(e).lineHeight))
    expect((await caixa(resposta)).height).toBeGreaterThanOrEqual(6 * alturaDaLinha - 1)

    await page.setViewportSize({ width: 1024, height: 740 })
    await expect.poll(async () => Math.abs(((await dialogo.boundingBox())?.width ?? 0) - 512)).toBeLessThanOrEqual(1)
  })
})

test.describe('administração', () => {
  test('arranjo administração', async ({ page }) => {
    await simularApi(page)
    await page.setViewportSize({ width: 360, height: 740 })
    await page.goto('/univag/usuarios')
    await page.getByText('Carla Regina de Souza Albuquerque').waitFor()
    const novo = await caixa(page.getByRole('button', { name: /Novo/ }))
    expect(novo.x + novo.width).toBeGreaterThanOrEqual(360 - 16 - 1)

    await page.goto('/univag/matriculas')
    const importar = page.getByRole('button', { name: 'Importar' })
    await importar.waitFor()
    const conteudo = async () => (await caixa(page.locator('main > div > div').first())).width
    expect(Math.abs((await caixa(importar)).width - ((await conteudo()) - 34))).toBeLessThanOrEqual(1)
    await page.setViewportSize({ width: 1024, height: 740 })
    expect((await caixa(importar)).width).toBeLessThan(await conteudo() - 34)

    await page.setViewportSize({ width: 360, height: 740 })
    await page.goto('/univag/cadastros')
    const tabela = page.getByRole('tabpanel').getByRole('list')
    await tabela.waitFor()
    expect((await conteudo()) - (await caixa(tabela)).width).toBeLessThanOrEqual(2 + 1)
    expect((await conteudo()) - (await caixa(tabela)).width).toBeGreaterThanOrEqual(0)
  })
})

test.describe('arranjo restante', () => {
  test.use({ viewport: { width: 360, height: 740 } })
  const direita = (c: { x: number; width: number }) => c.x + c.width
  const abaixo = (a: { y: number; height: number }, b: { y: number }) => b.y >= a.y + a.height - 1

  test('raiz com a marca centralizada', async ({ page }) => {
    await page.goto('/')
    const c = await caixa(page.getByRole('heading', { name: 'Esclari' }).getByRole('img', { name: 'Esclari' }))
    expect(Math.abs(c.x + c.width / 2 - 180)).toBeLessThanOrEqual(1)
  })

  test('Login: campos empilhados e o erro abaixo do formulário', async ({ page }) => {
    await simularApi(page)
    await page.route('**/api/auth/login', (r) => r.fulfill({ status: 401, contentType: 'application/json', body: JSON.stringify({ status: 401, detail: 'CPF ou senha inválidos.' }) }))
    await page.goto('/univag')
    await page.getByLabel('CPF').fill('12345678909')
    await page.getByLabel('Senha', { exact: true }).fill('senha-errada')
    await page.getByRole('button', { name: 'Entrar' }).click()
    const erro = await caixa(page.getByRole('alert'))
    const cpf = await caixa(page.getByLabel('CPF'))
    const senha = await caixa(page.getByLabel('Senha', { exact: true }))
    const entrar = await caixa(page.getByRole('button', { name: 'Entrar' }))
    expect(abaixo(cpf, senha)).toBe(true)
    expect(abaixo(senha, entrar)).toBe(true)
    expect(abaixo(entrar, erro)).toBe(true)
  })

  test('Assistente: data pequena à direita, campo que cresce e erro abaixo do compositor', async ({ page }) => {
    await simularApi(page)
    await page.goto('/univag/assistente')
    const campo = page.getByLabel('Mensagem')
    const linha = await campo.evaluate((e) => parseFloat(getComputedStyle(e).lineHeight))
    expect(await campo.evaluate((e) => (e as HTMLTextAreaElement).rows)).toBe(1)
    const vazio = (await caixa(campo)).height
    await campo.fill('1\n2\n3\n4')
    expect((await caixa(campo)).height).toBeGreaterThanOrEqual(vazio + 2 * linha - 1)
    await campo.fill('')

    await enviar(page, 'preciso do boleto do semestre')
    const balao = page.locator('.is-assistant').first()
    await balao.waitFor()
    const data = balao.getByText(/^\d{2}\/\d{2}\/\d{4} \d{2}:\d{2}$/)
    const b = await caixa(balao)
    const d = await caixa(data)
    expect(await data.evaluate((e) => parseFloat(getComputedStyle(e).fontSize))).toBeLessThan(16)
    expect(await data.evaluate((e) => getComputedStyle(e).textAlign)).toBe('end')
    expect(direita(d)).toBeGreaterThan(direita(b) - 16)
    expect(d.y).toBeGreaterThanOrEqual(b.y + b.height / 2)

    await page.route('**/api/conversas/1/mensagens', (r) => r.fulfill({ status: 500, contentType: 'application/json', body: JSON.stringify({ status: 500, detail: 'Falha no serviço.' }) }))
    await enviar(page, 'outra pergunta')
    const erro = await caixa(page.getByRole('alert'))
    expect(abaixo(await caixa(page.locator('.is-user').last()), erro)).toBe(true)
    expect(abaixo(erro, await caixa(page.getByRole('button', { name: /Enviar/ })))).toBe(true)
  })

  test('Detalhe: cartão da equipe antes da conversa e ações que quebram em linhas', async ({ page }) => {
    await simularApi(page)
    await page.goto('/univag/chamados/ESC-000123')
    await page.getByText('Resumo gerado por IA').waitFor()
    await page.getByRole('button', { name: /^Conversa com o assistente/ }).click()
    const equipe = page.getByText('Resumo gerado por IA', { exact: true }).locator('..')
    expect(await equipe.count()).toBe(1)
    const conversa = await caixa(page.locator('.is-user').first())
    expect(abaixo(await caixa(equipe), conversa)).toBe(true)

    await page.getByRole('button', { name: 'Mais', exact: true }).click()
    const acoes = page.getByRole('dialog').locator('div.flex-wrap').filter({ has: page.getByRole('button', { name: 'Encaminhar' }) })
    expect(await acoes.evaluate((e) => getComputedStyle(e).flexWrap)).toBe('wrap')
    const ys = new Set<number>()
    for (const b of await acoes.getByRole('button').all()) ys.add(Math.round((await caixa(b)).y))
    for (const b of await acoes.getByRole('button').all()) expect(direita(await caixa(b))).toBeLessThanOrEqual(360)
    await page.setViewportSize({ width: 300, height: 740 })
    ys.clear()
    for (const b of await acoes.getByRole('button').all()) ys.add(Math.round((await caixa(b)).y))
    expect(ys.size, 'as ações quebram em mais de uma linha').toBeGreaterThan(1)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(300)
  })

  test('botões pequenos em linha em Artigos, Documentos e Usuários', async ({ page }) => {
    await simularApi(page)
    for (const [caminho, linha, nome] of [
      ['/univag/artigos', 'Como emitir', 'Como emitir a segunda via do boleto do semestre com o valor corrigido'],
      ['/univag/documentos', 'Regulamento do estágio', 'Regulamento do estágio supervisionado obrigatório dos cursos de graduação'],
      ['/univag/usuarios', 'Carla Regina', 'Carla Regina de Souza Albuquerque'],
    ] as const) {
      await page.goto(caminho)
      const item = page.getByRole('listitem').filter({ hasText: linha })
      await item.waitFor()
      const botoes = await item.getByRole('button').all()
      expect(botoes.length, caminho).toBe(1)
      await expect(botoes[0], caminho).toHaveAccessibleName(`Ações de ${nome}`)
      const b = await caixa(botoes[0])
      expect(Math.abs(b.height - 44), caminho).toBeLessThanOrEqual(1)
      expect(direita(b), caminho).toBeLessThanOrEqual(360)
    }
  })

  test('diálogos a 360 px com margem de 16 px', async ({ page }) => {
    await simularApi(page)
    for (const [caminho, botao] of [['/univag/artigos', /Novo/], ['/univag/documentos', /Novo documento/], ['/univag/usuarios', /Novo/]] as const) {
      await page.goto(caminho)
      await page.getByRole('button', { name: botao }).click()
      const dialogo = page.getByRole('dialog')
      await expect.poll(async () => (await dialogo.boundingBox())?.width ?? 0, caminho).toBe(360)
      expect(Math.abs((await caixa(dialogo)).x), caminho).toBeLessThanOrEqual(1)
    }
  })

  test('Matrículas: cabeçalho mono que quebra, resultado em Alert e erros em tabela que quebra o motivo', async ({ page }) => {
    await simularApi(page)
    await page.goto('/univag/matriculas')
    const codigo = page.locator('code')
    await codigo.waitFor()
    expect(await codigo.evaluate((e) => getComputedStyle(e).fontFamily)).toMatch(/mono/i)
    const linha = await codigo.evaluate((e) => parseFloat(getComputedStyle(e).lineHeight))
    const cod = await caixa(codigo)
    expect(cod.height).toBeGreaterThan(linha * 1.5)
    expect(direita(cod)).toBeLessThanOrEqual(360)

    const arquivo = { name: 'matriculas.csv', mimeType: 'text/csv', buffer: Buffer.from('cpf;nome') }
    const importar = async () => {
      await page.locator('input[type=file]').setInputFiles(arquivo)
      await page.getByRole('button', { name: 'Importar' }).click()
      await page.getByRole('dialog').getByRole('button', { name: 'Importar' }).click()
    }
    await page.route('**/api/admin/matriculas/importacao', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ criados: 3, atualizados: 2 }) }))
    await importar()
    const resultado = page.getByRole('alert').filter({ hasText: 'Importação concluída' })
    await resultado.waitFor()
    expect(await resultado.evaluate((e) => e.className)).not.toMatch(/destructive/)
    expect(abaixo(await caixa(page.getByRole('button', { name: 'Importar' })), await caixa(resultado))).toBe(true)

    const motivo = 'O CPF informado nesta linha não confere com nenhum aluno cadastrado na instituição e por isso a linha foi recusada'
    await page.route('**/api/admin/matriculas/importacao', (r) =>
      r.fulfill({ status: 400, contentType: 'application/json', body: JSON.stringify({ status: 400, detail: 'Há erros no arquivo.', erros: [{ linha: 2, motivo }] }) }),
    )
    await importar()
    const celula = page.getByText(motivo, { exact: true })
    await celula.waitFor()
    expect(await page.getByRole('main').getByRole('table').count()).toBe(0)
    const c = await caixa(celula)
    expect(direita(c)).toBeLessThanOrEqual(360)
    expect(c.height).toBeGreaterThan((await celula.evaluate((e) => parseFloat(getComputedStyle(e).lineHeight))) * 1.5)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360)
  })

  test('Cadastros: detalhe pequeno embaixo do nome', async ({ page }) => {
    await simularApi(page)
    await page.route('**/api/admin/setores', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify([{ id: 1, nome: 'Secretaria', triagem: true, ativo: true }]) }))
    await page.goto('/univag/cadastros')
    const linha = page.getByRole('tabpanel').getByRole('listitem').first()
    await linha.waitFor()
    const nome = linha.getByRole('button', { name: 'Secretaria' })
    const detalhe = linha.locator('div.text-xs')
    expect(abaixo(await caixa(nome), await caixa(detalhe))).toBe(true)
    expect(await detalhe.evaluate((e) => parseFloat(getComputedStyle(e).fontSize))).toBeLessThan(await nome.evaluate((e) => parseFloat(getComputedStyle(e).fontSize)))
  })
})

test.describe('redesign institucional', () => {
  test('tema Preto com fundo preto', async ({ page }) => {
    await simularApi(page)
    await page.addInitScript(() => localStorage.setItem('esclari-tema', 'black'))
    await page.goto('/univag/fila')
    await page.getByText('ESC-000123').waitFor()
    expect(await page.evaluate(() => [...document.documentElement.classList].sort())).toEqual(['black', 'dark'])
    const pixel = await page.evaluate(() => {
      const ctx = document.createElement('canvas').getContext('2d')!
      ctx.fillStyle = getComputedStyle(document.body).backgroundColor
      ctx.fillRect(0, 0, 1, 1)
      return [...ctx.getImageData(0, 0, 1, 1).data]
    })
    expect(pixel).toEqual([0, 0, 0, 255])
  })

  async function quebras(page: Page, trecho: string) {
    const conteudo = page.locator('[role="log"] .whitespace-pre-wrap').filter({ hasText: trecho }).first()
    return conteudo.evaluate((el) => {
      const antes: string[] = []
      const andar = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
      let anterior: { topo: number; ch: string } | null = null
      while (andar.nextNode()) {
        const no = andar.currentNode as Text
        for (let i = 0; i < no.length; i++) {
          const r = document.createRange()
          r.setStart(no, i)
          r.setEnd(no, i + 1)
          const ret = [...r.getClientRects()].find((x) => x.width > 0)
          if (!ret) continue
          if (anterior && ret.top > anterior.topo + 2) antes.push(anterior.ch)
          anterior = { topo: ret.top, ch: no.data[i] }
        }
      }
      return { antes, texto: el.textContent }
    })
  }

  test('link longo quebra só nos separadores', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 })
    await simularApi(page)
    const Link = 'https://portal.univag.edu.br/financeiro/boletos/segunda-via?matricula=2000567890&semestre=2026-2'
    await page.goto('/univag/assistente')
    await enviar(page, Link)
    await page.getByText('Isso resolveu?').waitFor()
    const { antes, texto } = await quebras(page, 'matricula=')
    expect(texto).toBe(Link)
    expect(antes.length, 'o link ocupa mais de uma linha a 360 px').toBeGreaterThan(0)
    for (const ch of antes) expect([' ', '/', '?', '&', '=', '#', '-'], `quebra depois de "${ch}"`).toContain(ch)
  })

  test('palavra longa sem separador fica no balão', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 })
    await simularApi(page)
    await page.goto('/univag/assistente')
    await enviar(page, 'a'.repeat(80))
    await page.getByText('Isso resolveu?').waitFor()
    const balao = page.locator('.is-user').first()
    const c = await caixa(balao)
    expect(c.x + c.width).toBeLessThanOrEqual(360)
    const conteudo = await caixa(balao.locator('.whitespace-pre-wrap'))
    expect(conteudo.x + conteudo.width).toBeLessThanOrEqual(c.x + c.width + 0.5)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360)
  })

  test('rótulo do gráfico em até 2 linhas sem reticências', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 })
    await simularApi(page)
    for (const [aba, categoria] of [['visao-geral', 'Acadêmico > Notas e frequência'], ['assistente', 'Financeiro > Boletos e mensalidades']]) {
      await page.goto(`/univag/indicadores?aba=${aba}`)
      const celula = page.getByRole('tabpanel').locator('tbody td:first-child').first()
      await celula.waitFor()
      await expect(page.locator('.recharts-yAxis-tick-labels')).toHaveCount(0)
      await expect(celula).toContainText(categoria)
      expect(await celula.evaluate((e) => [e.scrollWidth <= e.clientWidth, getComputedStyle(e).textOverflow]), aba).toEqual([true, 'clip'])
    }
  })

  test('superfícies de Visual', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 })
    await simularApi(page)
    await page.goto('/univag/chamados/ESC-000123')
    await page.getByText('Resumo gerado por IA').waitFor()
    await page.getByRole('button', { name: /^Conversa com o assistente/ }).click()
    expect(await page.locator('.is-user .whitespace-pre-wrap').first().evaluate((e) => getComputedStyle(e).lineHeight), 'leading-relaxed').toBe('26px')
    await page.getByRole('button', { name: 'Tema' }).click()
    const popover = page.locator('[data-slot=popover-content]')
    await popover.waitFor()
    expect(await popover.evaluate((e) => getComputedStyle(e).boxShadow), 'popover com sombra').not.toBe('none')
    await page.keyboard.press('Escape')
    await page.getByRole('button', { name: 'Encaminhar' }).click()
    const dialogo = page.getByRole('dialog')
    await dialogo.waitFor()
    expect(await dialogo.evaluate((e) => getComputedStyle(e).boxShadow), 'diálogo com sombra').not.toBe('none')
  })

  test('cartões sem sombra', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 })
    await simularApi(page)
    await page.goto('/univag/chamados/ESC-000123')
    await page.getByText('Resumo gerado por IA').waitFor()
    const acoes = page.locator('[data-slot=card]').filter({ has: page.getByText('Ações', { exact: true }) })
    await expect(acoes).toHaveCount(1)
    expect(await acoes.evaluate((e) => getComputedStyle(e).boxShadow)).toBe('none')
  })
})


const Conteiner = '[data-slot=sidebar-container]'

test.describe('painel', () => {
  const largura = async (page: Page) => Math.round((await caixa(page.locator(Conteiner))).width)
  const recolhida = (page: Page) => page.addInitScript(() => localStorage.setItem('esclari-barra', 'recolhida'))

  test('painel barra aberta', async ({ page }) => {
    await simularApi(page)
    for (const w of [768, 1024, 1280, 1440]) {
      await page.setViewportSize({ width: w, height: 800 })
      await page.goto('/univag/fila')
      const barra = page.locator(Conteiner)
      await expect(barra.getByTestId('instituicao'), `${w} px`).toBeVisible()
      const b = await caixa(barra)
      expect(Math.abs(b.x), `${w} px: x`).toBeLessThanOrEqual(1)
      expect(Math.abs(b.width - 256), `${w} px: largura`).toBeLessThanOrEqual(1)
      expect(Math.abs(b.height - 800), `${w} px: altura da janela`).toBeLessThanOrEqual(1)
      const marca = await caixa(barra.getByText('Esclari', { exact: true }))
      const instituicao = await caixa(barra.getByTestId('instituicao'))
      const primeiroGrupo = await caixa(barra.getByText('Atendimento', { exact: true }))
      expect(marca.y + marca.height, `${w} px: marca acima do 1º grupo`).toBeLessThanOrEqual(primeiroGrupo.y + 1)
      expect(instituicao.y + instituicao.height, `${w} px: instituição acima do 1º grupo`).toBeLessThanOrEqual(primeiroGrupo.y + 1)
      const usuario = await caixa(barra.getByRole('button', { name: /Ana/ }))
      const recolher = await caixa(barra.getByRole('button', { name: 'Alternar barra lateral' }))
      expect(b.y + b.height - (recolher.y + recolher.height), `${w} px: botão de recolher no fim`).toBeLessThanOrEqual(16)
      expect(usuario.y + usuario.height, `${w} px: botão do usuário acima do de recolher`).toBeLessThanOrEqual(recolher.y + 1)
      expect(usuario.y, `${w} px: botão do usuário abaixo dos links`).toBeGreaterThan((await caixa(barra.getByRole('link', { name: 'Cadastros' }))).y)
      expect(Math.abs((await caixa(page.locator('main'))).x - 256), `${w} px: main`).toBeLessThanOrEqual(1)
    }
  })

  test('painel recolher e expandir', async ({ page }) => {
    await simularApi(page)
    await page.setViewportSize({ width: 1280, height: 800 })
    await page.goto('/univag/fila')
    const alternar = page.getByRole('button', { name: 'Alternar barra lateral' })
    const inicioDoMain = async () => Math.round((await caixa(page.locator('main'))).x)
    await alternar.click()
    await expect.poll(() => largura(page)).toBe(48)
    await expect.poll(inicioDoMain).toBe(48)
    expect(await page.evaluate(() => localStorage.getItem('esclari-barra'))).toBe('recolhida')
    await alternar.click()
    await expect.poll(() => largura(page)).toBe(256)
    await expect.poll(inicioDoMain).toBe(256)
    expect(await page.evaluate(() => localStorage.getItem('esclari-barra'))).toBe('aberta')
  })

  test('painel barra recolhida', async ({ page }) => {
    await simularApi(page)
    await recolhida(page)
    await page.setViewportSize({ width: 1280, height: 800 })
    await page.goto('/univag/fila')
    const barra = page.locator(Conteiner)
    await expect.poll(() => largura(page)).toBe(48)
    for (const rotulo of Links) {
      const link = barra.getByRole('link', { name: rotulo })
      await expect(link, rotulo).toBeVisible()
      await expect(link.locator('svg'), `ícone de ${rotulo}`).toBeVisible()
      expect(await link.locator('span').evaluate((e) => e.getBoundingClientRect().width), `rótulo de ${rotulo}`).toBeLessThanOrEqual(1)
    }
    for (const nome of ['Atendimento', 'Conhecimento', 'Administração']) expect((await caixa(barra.getByText(nome, { exact: true }))).width, `título ${nome}`).toBeLessThanOrEqual(1)
    expect((await caixa(barra.getByTestId('instituicao'))).width, 'instituição').toBeLessThanOrEqual(1)
    expect((await caixa(barra.getByText('Esclari', { exact: true }))).width, 'Esclari').toBeLessThanOrEqual(1)
    await barra.getByRole('link', { name: 'Usuários' }).hover()
    await expect(page.getByRole('tooltip'), 'dica ao passar o mouse').toHaveText('Usuários')
    await barra.getByRole('link', { name: 'Artigos' }).focus()
    await expect(page.getByRole('tooltip'), 'dica ao focar').toHaveText('Artigos')
  })

  test('painel no celular', async ({ page }) => {
    await simularApi(page)
    for (const w of [360, 390, 767]) {
      await page.setViewportSize({ width: w, height: 740 })
      await page.goto('/univag/indicadores')
      await page.getByRole('heading', { level: 1, name: 'Indicadores' }).waitFor()
      await expect(page.getByRole('button', { name: 'Alternar barra lateral' }), `${w} px: sem botão de menu`).toHaveCount(0)
      await expect(page.locator('[data-sidebar=sidebar]'), `${w} px: sem barra lateral`).toHaveCount(0)
      const abas = page.getByRole('navigation', { name: 'Navegação' })
      await expect(abas.getByRole('link'), `${w} px: abas`).toHaveText(['Assistente', 'Solicitações', 'Fila', 'Gerir', 'Conta'])
      await abas.getByRole('link', { name: 'Fila' }).click()
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('Fila')
    }
  })

  test('gaveta do painel na troca de senha obrigatória', async ({ page }) => {
    await simularApi(page)
    await trocaObrigatoria(page, ['ALUNO', 'ATENDENTE', 'ADMINISTRADOR'])
    for (const w of [360, 390, 767]) {
      await page.setViewportSize({ width: w, height: 740 })
      await page.goto('/univag/trocar-senha')
      await page.getByRole('heading', { level: 1, name: 'Trocar senha' }).waitFor()
      await expect(page.getByRole('link', { name: 'Fila' }), `${w} px: sem barra fixa`).toBeHidden()
      await page.getByRole('button', { name: 'Alternar barra lateral' }).click()
      const painel = page.getByRole('dialog', { name: 'Menu' })
      await painel.waitFor()
      await expect.poll(async () => Math.abs((await caixa(painel)).x), `${w} px: x`).toBeLessThanOrEqual(1)
      await expect.poll(async () => Math.abs((await caixa(painel)).width - Math.min(288, w)), `${w} px: largura`).toBeLessThanOrEqual(1)
      await expect(painel.getByTestId('instituicao')).toBeVisible()
      await expect(painel.getByRole('group')).toHaveCount(3)
      for (const rotulo of Links) await expect(painel.getByRole('link', { name: rotulo }), `${w} px: ${rotulo}`).toBeVisible()
      await expect(painel.getByRole('button', { name: /Ana/ })).toBeVisible()
      const camada = page.locator('[data-slot=sheet-overlay]')
      await expect(camada, `${w} px: camada`).toBeVisible()
      const o = await caixa(camada)
      expect([o.x, o.y, o.width, o.height], `${w} px: camada cobre a janela`).toEqual([0, 0, w, 740])
      expect(await camada.evaluate((e) => Number(getComputedStyle(e).backgroundColor.match(/[\d.]+/g)![3] ?? 1)), `${w} px: alfa`).toBeGreaterThan(0)
      await painel.getByRole('link', { name: 'Fila' }).click()
      await expect(page.getByRole('dialog'), `${w} px: painel fechado`).toHaveCount(0)
      await expect(page.getByRole('heading', { level: 1 }), `${w} px: troca obrigatória`).toHaveText('Trocar senha')
    }
  })
  test('painel cabeçalho', async ({ page }) => {
    await simularApi(page)
    for (const w of [360, 1280]) {
      await page.setViewportSize({ width: w, height: 500 })
      await page.goto('/univag/chamados/ESC-000123')
      await page.getByText('Resumo gerado por IA').waitFor()
      const cabecalho = page.locator('main > header')
      expect(Math.abs((await caixa(cabecalho)).height - 49), `${w} px: altura`).toBeLessThanOrEqual(1)
      await page.evaluate(() => window.scrollTo(0, 400))
      expect(await page.evaluate(() => window.scrollY), `${w} px: a página rolou`).toBe(400)
      const c = await caixa(cabecalho)
      expect(Math.abs(c.y), `${w} px: fixo no topo`).toBeLessThanOrEqual(1)
      const h1 = cabecalho.getByRole('heading', { level: 1 })
      const t = await caixa(h1)
      await expect(cabecalho.locator('[data-orientation=vertical]'), `${w} px: sem separador`).toHaveCount(0)
      await expect(cabecalho.getByRole('button', { name: 'Tema' }), `${w} px: sem Tema`).toHaveCount(0)
      await expect(cabecalho.getByRole('button', { name: 'Alternar barra lateral' }), `${w} px: sem botão de menu`).toHaveCount(0)
      const voltar = cabecalho.getByRole('button', { name: 'Voltar' })
      await expect(voltar, `${w} px: Voltar`).toHaveCount(w < 768 ? 1 : 0)
      if (w < 768) expect((await caixa(voltar)).x + (await caixa(voltar)).width, `${w} px: Voltar antes do h1`).toBeLessThanOrEqual(t.x + 1)
      expect(await h1.evaluate((e) => [getComputedStyle(e).fontSize, getComputedStyle(e).fontWeight]), `${w} px: h1`).toEqual(['16px', '500'])
    }
  })

  test('Trocar senha até 384 px', async ({ page }) => {
    await simularApi(page)
    for (const w of [360, 1280]) {
      await page.setViewportSize({ width: w, height: 800 })
      await page.goto('/univag/trocar-senha')
      await page.getByRole('heading', { level: 1, name: 'Trocar senha' }).waitFor()
      const cartao = await caixa(page.locator('main > div > div').first())
      expect(cartao.width, `${w} px`).toBeLessThanOrEqual(384)
      const bloco = await caixa(page.locator('main > div').first())
      expect(Math.abs(cartao.x + cartao.width / 2 - (bloco.x + bloco.width / 2)), `${w} px: centro do cartão`).toBeLessThanOrEqual(1)
    }
  })

  test('botão do usuário', async ({ page }) => {
    await simularApi(page)
    await page.setViewportSize({ width: 1280, height: 800 })
    await page.goto('/univag/fila')
    const botao = page.locator(Conteiner).getByRole('button', { name: /Ana/ })
    await botao.waitFor()
    const b = await caixa(botao)
    await expect(botao.getByText('A', { exact: true })).toHaveCount(0)
    await expect(botao.locator('svg.lucide-chevrons-up-down')).toHaveCount(0)
    const nome = botao.getByText('Ana', { exact: true })
    const papel = botao.getByText('Gestor', { exact: true })
    const [n, p] = [await caixa(nome), await caixa(papel)]
    expect(p.y, 'papel abaixo do nome').toBeGreaterThanOrEqual(n.y + n.height - 1)
    for (const t of [nome, papel]) expect(await t.evaluate((e) => getComputedStyle(e).textOverflow)).toBe('ellipsis')
    expect(n.x + n.width).toBeLessThanOrEqual(b.x + b.width + 1)
  })

  test('menu do usuário abre ao lado', async ({ page }) => {
    await simularApi(page)
    const conferir = async (botao: Locator, lado: 'direita' | 'acima') => {
      const b = await caixa(botao)
      await botao.click()
      const menu = page.getByRole('menu')
      await menu.waitFor()
      await assentar(page)
      const m = await caixa(menu)
      if (lado === 'direita') expect(m.x, 'à direita do botão').toBeGreaterThanOrEqual(b.x + b.width - 1)
      else expect(m.y + m.height, 'acima do botão').toBeLessThanOrEqual(b.y + 1)
      const itens = await menu.locator('> *').evaluateAll((es) => es.map((e) => [e.getAttribute('role'), e.textContent]))
      expect(itens).toEqual([[null, 'AnaGestor'], ['separator', ''], ['menuitem', 'Tutorial'], ['menuitem', 'Sair']])
      const nome = await caixa(menu.getByText('Ana', { exact: true }))
      expect((await caixa(menu.getByText('Gestor', { exact: true }))).y, 'papel abaixo do nome').toBeGreaterThanOrEqual(nome.y + nome.height - 1)
      await expect(menu.getByRole('menuitem', { name: 'Sair' }).locator('svg.lucide-log-out')).toBeVisible()
      await page.keyboard.press('Escape')
    }
    await page.setViewportSize({ width: 1280, height: 800 })
    await page.goto('/univag/fila')
    await conferir(page.locator(Conteiner).getByRole('button', { name: /Ana/ }), 'direita')

    await trocaObrigatoria(page, ['ALUNO', 'ATENDENTE', 'ADMINISTRADOR'])
    await page.setViewportSize({ width: 360, height: 740 })
    await page.goto('/univag/trocar-senha')
    await page.getByRole('button', { name: 'Alternar barra lateral' }).click()
    await conferir(page.getByRole('dialog', { name: 'Menu' }).getByRole('button', { name: /Ana/ }), 'acima')
  })

  test('barra com fundo, borda e instituição', async ({ page }) => {
    await simularApi(page)
    await page.setViewportSize({ width: 1280, height: 800 })
    await page.goto('/univag/fila')
    const barra = page.locator(Conteiner)
    const instituicao = barra.getByTestId('instituicao')
    await instituicao.waitFor()
    const token = await page.evaluate(() => {
      const sonda = document.createElement('div')
      sonda.style.backgroundColor = 'var(--sidebar)'
      document.body.append(sonda)
      return getComputedStyle(sonda).backgroundColor
    })
    expect(await barra.locator('[data-slot=sidebar-inner]').evaluate((e) => getComputedStyle(e).backgroundColor), 'fundo').toBe(token)
    expect(await barra.evaluate((e) => getComputedStyle(e).borderRightWidth), 'borda direita').toBe('1px')
    const [b, i] = [await caixa(barra), await caixa(instituicao)]
    const linha = parseFloat(await instituicao.evaluate((e) => getComputedStyle(e).lineHeight))
    expect(i.height, 'até 2 linhas').toBeLessThanOrEqual(2 * linha + 1)
    expect(i.height, 'quebra em 2 linhas').toBeGreaterThan(linha + 1)
    expect(i.x + i.width, 'dentro da barra').toBeLessThanOrEqual(b.x + b.width)
  })

  test('quebras medidas dos dois lados', async ({ page }) => {
    await simularApi(page)
    const padding = (l: Locator) => l.evaluate((e) => getComputedStyle(e).paddingLeft)
    for (const [w, esperado] of [[768, '16px'], [1024, '24px']] as const) {
      await page.setViewportSize({ width: w, height: 800 })
      await page.goto('/univag/fila')
      expect(await padding(page.locator('main > header > div')), `cabeçalho a ${w} px`).toBe(esperado)
    }
    for (const [w, esperado] of [[360, '24px'], [768, '40px']] as const) {
      await page.setViewportSize({ width: w, height: 800 })
      await page.goto('/univag')
      const coluna = page.locator('h1').locator('xpath=../../..')
      await coluna.waitFor()
      expect(await padding(coluna), `acesso a ${w} px`).toBe(esperado)
    }
    for (const w of [360, 1328, 1440]) {
      await page.setViewportSize({ width: w, height: 800 })
      await page.goto('/univag/indicadores?aba=assistente')
      const rotulo = page.getByRole('main').getByText('Autoatendimento', { exact: true })
      await rotulo.waitFor()
      expect((await caixa(rotulo.locator('xpath=ancestor::div[1]'))).width, `cartão a ${w}`).toBeGreaterThanOrEqual(w === 360 ? 150 : 176)
      expect(await rotulo.locator('xpath=following-sibling::dd[1]/span[1]').evaluate((e) => getComputedStyle(e).fontSize), `valor a ${w} px`).toBe('24px')
    }
  })

  test('alertas de Indicadores', async ({ page }) => {
    await simularApi(page)
    for (const [corpo, status] of [[{ semDados: true, principaisCategorias: { porConversas: [], porChamados: [] } }, 200], [{ status: 500, detail: 'Falha ao consultar.' }, 500]] as const)
      for (const w of [360, 1280]) {
        await page.route('**/api/indicadores*', (r) => r.fulfill({ status, contentType: 'application/json', body: JSON.stringify(corpo) }))
        await page.setViewportSize({ width: w, height: 800 })
        await page.goto('/univag/indicadores')
        const alerta = status === 200 ? page.getByRole('main').getByText('Sem atendimentos neste período.').locator('xpath=..') : page.getByRole('main').getByRole('alert')
        await alerta.waitFor()
        const rotulo = `${status} a ${w} px`
        const [a, f, bloco] = [await caixa(alerta), await caixa(page.locator('main form')), await caixa(page.locator('main > div > div').first())]
        expect(a.y, `${rotulo}: abaixo da linha de ferramentas`).toBeGreaterThanOrEqual(f.y + f.height - 1)
        expect(Math.abs(a.width - bloco.width), `${rotulo}: largura do bloco`).toBeLessThanOrEqual(1)
      }
  })

  test('movimento reduzido na barra lateral', async ({ page }) => {
    await simularApi(page)
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.setViewportSize({ width: 1280, height: 800 })
    await page.goto('/univag/fila')
    expect(await page.locator(Conteiner).evaluate((e) => parseFloat(getComputedStyle(e).transitionDuration))).toBeCloseTo(0.00001, 6)
    await page.getByRole('button', { name: 'Alternar barra lateral' }).click()
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))
    expect(await largura(page)).toBe(48)
  })

  test('sem rolagem horizontal', async ({ page }) => {
    test.setTimeout(300_000)
    await simularApi(page, undefined, true)
    const publicas = ['Login', 'Raiz', 'Primeiro acesso', 'Criar senha']
    for (const [nome, caminho, preparar] of Telas) {
      for (const w of [360, 390, 768, 1024, 1280, 1440]) {
        const estados = publicas.includes(nome) || w < 768 ? ['aberta'] : ['aberta', 'recolhida']
        for (const estado of estados) {
          await page.setViewportSize({ width: w, height: 800 })
          await page.goto('/univag')
          await page.evaluate((v) => localStorage.setItem('esclari-barra', v), estado)
          await page.goto(caminho)
          await preparar(page)
          const [rolagem, janela] = await page.evaluate(() => [document.documentElement.scrollWidth, innerWidth])
          expect(rolagem, `${nome} a ${w} px (${estado})`).toBeLessThanOrEqual(janela)
        }
      }
    }
  })

  test('colunas pela largura do main', async ({ page }) => {
    await simularApi(page)
    await page.setViewportSize({ width: 900, height: 800 })
    await page.goto('/univag/fila')
    await page.getByText('ESC-000123').waitFor()
    expect(await page.locator('main > div').evaluate((e) => [getComputedStyle(e).containerType, getComputedStyle(e).containerName])).toEqual(['inline-size', 'main'])
    await expect(page.getByRole('columnheader')).toHaveText(['Número', 'Título', 'Estado'])
    await page.evaluate(() => localStorage.setItem('esclari-barra', 'recolhida'))
    await page.goto('/univag/fila')
    await page.getByText('ESC-000123').waitFor()
    await expect(page.getByRole('columnheader')).toHaveText(['Número', 'Título', 'Categoria', 'Responsável', 'Aberto', 'Estado'])
  })

  test('colunas largas somem no estreito', async ({ page }) => {
    await simularApi(page)
    await page.route('**/api/admin/setores', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify([{ id: 1, nome: 'Secretaria', ativo: false }]) }))
    const Telas5: [string, string, string[], string][] = [
      ['/univag/fila', 'ESC-000123', ['Categoria', 'Responsável', 'Aberto'], 'Financeiro > Boletos e mensalidades'],
      ['/univag/usuarios', 'Carla Regina de Souza Albuquerque', ['CPF', 'E-mail', 'Tipo'], '123.456.789-09 · carla.regina.albuquerque@univag.edu.br · Gestor'],
      ['/univag/artigos', 'Como emitir a segunda via', ['Categoria', 'Versão', 'Validade'], 'Financeiro > Boletos e mensalidades · versão 12'],
      ['/univag/documentos', 'Regulamento do estágio', ['Categoria', 'Versão', 'Arquivo'], 'Financeiro > Boletos e mensalidades · versão 3 · 42 páginas · regulamento-do-estagio-supervisionado-obrigatorio-2026.pdf'],
      ['/univag/cadastros', 'Secretaria', ['Detalhe'], 'Inativo'],
    ]
    for (const [caminho, espera, largos, linha] of Telas5) {
      await page.setViewportSize({ width: 360, height: 800 })
      await page.goto(caminho)
      await page.getByText(espera).first().waitFor()
      const cabecalhos = page.getByRole('columnheader')
      for (const l of largos) await expect(cabecalhos.filter({ hasText: l }), `${caminho} a 360 px: ${l}`).toHaveCount(0)
      const detalhe = page.getByRole('main').getByRole('listitem').locator('div.text-xs').first()
      await expect(detalhe, caminho).toContainText(linha)
      if (caminho === '/univag/fila') await expect(detalhe).toContainText('Carla Regina de Souza')
      expect(await detalhe.evaluate((e) => getComputedStyle(e).fontSize), caminho).toBe('12px')

      await page.setViewportSize({ width: 1280, height: 800 })
      await assentar(page)
      for (const l of largos) await expect(cabecalhos.filter({ hasText: l }), `${caminho} a 1280 px: ${l}`).toHaveCount(1)
      const fundos = await page.evaluate(() => {
        const sonda = document.createElement('div')
        sonda.style.background = 'var(--muted)'
        document.body.append(sonda)
        const muted = getComputedStyle(sonda).backgroundColor
        sonda.remove()
        return [getComputedStyle(document.querySelector('thead')!).backgroundColor, muted]
      })
      expect(fundos[1], `${caminho}: controle`).not.toBe('rgba(0, 0, 0, 0)')
      expect(fundos[0], caminho).toBe('rgba(0, 0, 0, 0)')
      await expect(page.locator('tbody div.text-xs').first(), caminho).toBeHidden()
    }
  })

  test('linha da lista abre o chamado', async ({ page }) => {
    await simularApi(page)
    for (const caminho of ['/univag/fila', '/univag/solicitacoes']) {
      await page.setViewportSize({ width: 1280, height: 800 })
      await page.goto(caminho)
      const linha = page.getByRole('row').filter({ hasText: 'ESC-000123' })
      await linha.waitFor()
      await linha.locator('[data-slot=badge]').click()
      await expect(page, caminho).toHaveURL(/\/univag\/chamados\/ESC-000123$/)
      await page.goto(caminho)
      await linha.waitFor()
      let focado = false
      for (let i = 0; i < 40 && !focado; i++) {
        await page.keyboard.press('Tab')
        focado = await page.evaluate(() => document.activeElement?.tagName === 'A' && document.activeElement.textContent === 'ESC-000123')
      }
      expect(focado, caminho).toBe(true)
    }
  })

  test('Cadastros com select no estreito', async ({ page }) => {
    await simularApi(page)
    await page.route('**/api/admin/cursos', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify([{ id: 4, nome: 'Direito', setorCoordenacaoId: null }]) }))
    await page.setViewportSize({ width: 360, height: 800 })
    await page.goto('/univag/cadastros')
    const abas = page.getByRole('tablist')
    const select = page.getByRole('combobox', { name: 'Cadastro' })
    await select.waitFor()
    await expect(abas).toBeHidden()
    expect(await select.locator('option').allTextContents()).toEqual(['Setores', 'Categorias', 'Cursos', 'Fluxos', 'Respostas prontas'])
    await select.selectOption({ label: 'Cursos' })
    await expect(page.getByRole('tabpanel').getByRole('button', { name: 'Direito' })).toBeVisible()

    await page.setViewportSize({ width: 1440, height: 800 })
    await assentar(page)
    await expect(abas).toBeVisible()
    await expect(select).toBeHidden()
    const a = await caixa(abas)
    const novo = await caixa(page.getByRole('button', { name: /^Novo / }))
    expect(novo.x, 'Novo à direita das abas').toBeGreaterThanOrEqual(a.x + a.width - 1)
  })

  test('recuos do conteúdo', async ({ page }) => {
    await simularApi(page)
    for (const [w, barraRecolhida, lado, topo] of [[360, false, 16, 16], [768, true, 16, 24], [1280, false, 24, 24]] as const) {
      await page.setViewportSize({ width: w, height: 800 })
      await page.goto('/univag')
      await page.evaluate((v) => localStorage.setItem('esclari-barra', v), barraRecolhida ? 'recolhida' : 'aberta')
      await page.goto('/univag/fila')
      await page.getByText('ESC-000123').waitFor()
      const main = await caixa(page.locator('main'))
      const cabecalho = await caixa(page.locator('main > header'))
      const bloco = await caixa(page.locator('main > div > div').first())
      expect(Math.abs(bloco.x - (main.x + lado)), `${w} px: recuo esquerdo`).toBeLessThanOrEqual(1)
      expect(Math.abs(bloco.y - (cabecalho.y + cabecalho.height + topo)), `${w} px: distância ao cabeçalho`).toBeLessThanOrEqual(1)
    }
  })

  test('lista vazia centralizada', async ({ page }) => {
    await simularApi(page)
    await page.route((url) => url.pathname === '/api/chamados/busca' && url.search.includes('escopo=fila'), (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ itens: [], total: 0, pagina: 1, porPagina: 50 }) }))
    for (const w of [360, 1280]) {
      await page.setViewportSize({ width: w, height: 800 })
      await page.goto('/univag/fila')
      const celula = page.locator('[data-slot=table-cell]', { hasText: 'Nenhum chamado na fila dos seus setores.' })
      await celula.waitFor()
      expect(await celula.evaluate((e) => getComputedStyle(e).textAlign), `${w} px: alinhamento`).toBe('center')
      const [c, titulo, desenho] = [await caixa(celula), await caixa(celula.getByText('Fila em dia')), await caixa(celula.locator('svg.lucide'))]
      expect(Math.abs(titulo.x + titulo.width / 2 - (c.x + c.width / 2)), `${w} px: título centrado`).toBeLessThanOrEqual(1)
      expect(Math.abs(desenho.x + desenho.width / 2 - (c.x + c.width / 2)), `${w} px: ícone centrado`).toBeLessThanOrEqual(1)
      expect(desenho.y + desenho.height, `${w} px: ícone acima do título`).toBeLessThanOrEqual(titulo.y + 1)
    }
  })

  test.describe('cabeçalho medido', () => {
    test.use({ serviceWorkers: 'allow' })

    test('cabeçalho: borda, título numa linha e botões de 36 px', async ({ page }) => {
      await simularApi(page)
      await page.route('**/api/push/chave', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ chavePublica: 'BAEC' }) }))
      for (const w of [360, 1280]) {
        await page.setViewportSize({ width: w, height: 800 })
        await page.goto('/univag/fila')
        const cabecalho = page.locator('main > header')
        const avisos = cabecalho.getByRole('button', { name: 'Ativar avisos neste aparelho' })
        await avisos.waitFor()
        expect(await cabecalho.evaluate((e) => getComputedStyle(e).borderBottomWidth), `${w} px: borda inferior`).toBe('1px')
        const h1 = cabecalho.getByRole('heading', { level: 1 })
        expect(await h1.evaluate((e) => [getComputedStyle(e).whiteSpace, getComputedStyle(e).textOverflow]), `${w} px: h1`).toEqual(['nowrap', 'ellipsis'])
        await h1.evaluate((e) => (e.textContent = 'Um título de tela muito mais longo do que cabe ao lado dos botões do cabeçalho, para forçar o corte'))
        await expect(cabecalho.getByRole('button', { name: 'Tema' }), `${w} px: sem Tema`).toHaveCount(0)
        const [t, h] = [await caixa(avisos), await caixa(h1)]
        expect(h.x + h.width, `${w} px: título longo não passa dos Avisos`).toBeLessThanOrEqual(t.x + 1)
        expect(h.height, `${w} px: título numa linha`).toBeLessThanOrEqual(24)
        const botoes: [string, Locator][] = [['Avisos', avisos]]
        await expect(cabecalho.getByRole('button', { name: 'Alternar barra lateral' }), `${w} px: sem botão de menu`).toHaveCount(0)
        for (const [nome, botao] of botoes) {
          const b = await caixa(botao)
          const lado = w < 768 ? 44 : 36
          expect([Math.abs(b.width - lado) <= 1, Math.abs(b.height - lado) <= 1], `${w} px: ${nome} ${lado} x ${lado}`).toEqual([true, true])
        }
      }
    })
  })

  test('grupos rolam e iniciais na barra recolhida', async ({ page }) => {
    await simularApi(page)
    await page.setViewportSize({ width: 1280, height: 600 })
    await page.goto('/univag/fila')
    const barra = page.locator(Conteiner)
    const grupos = barra.locator('[data-slot=sidebar-content]')
    const usuario = barra.getByRole('button', { name: /Ana/ })
    await usuario.waitFor()
    expect(await grupos.evaluate((e) => [getComputedStyle(e).overflowY, e.scrollHeight > e.clientHeight]), 'grupos rolam').toEqual(['auto', true])
    const u = await caixa(usuario)
    expect(u.y + u.height, 'botão do usuário dentro da janela').toBeLessThanOrEqual(600 + 1)
    expect(u.y, 'botão do usuário embaixo').toBeGreaterThan(300)

    await recolhida(page)
    await page.goto('/univag/fila')
    await expect.poll(() => largura(page)).toBe(48)
    const iniciais = await caixa(barra.getByText('A', { exact: true }))
    expect([Math.abs(iniciais.width - 32) <= 1, Math.abs(iniciais.height - 32) <= 1], 'quadrado de 32 x 32').toEqual([true, true])
    expect(iniciais.x, 'iniciais dentro da barra').toBeGreaterThanOrEqual(-1)
    expect(iniciais.x + iniciais.width, 'iniciais dentro da barra').toBeLessThanOrEqual(49)
  })

  test('valores de tipo e bordas', async ({ page }) => {
    await simularApi(page, undefined, true)
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto('/univag/indicadores')
    await page.getByText('Indicador principal').waitFor()
    const mudo = await page.evaluate(() => {
      const p = document.createElement('i')
      p.style.color = 'var(--muted-foreground)'
      document.body.append(p)
      return getComputedStyle(p).color
    })
    const estilo = (l: Locator) =>
      l.evaluate((e) => {
        const c = getComputedStyle(e)
        return { tam: c.fontSize, peso: c.fontWeight, cor: c.color, num: c.fontVariantNumeric, quebra: c.whiteSpace, grampo: c.getPropertyValue('-webkit-line-clamp') }
      })
    const rodapes = [
      ['visao-geral', /^Resolvidas sem reabertura, sobre as conversas com desfecho\.$/, 2],
      ['assistente', /^Transferidas a um atendente, sobre as conversas com desfecho\.$/, 3],
      ['assistente', /^Resolvidas pelo assistente, sobre as conversas com desfecho\.$/, 3],
      ['equipe', /^Resolvidos que o aluno reabriu\.$/, 3],
    ] as const
    for (const [aba, texto, linhas] of rodapes) {
      await page.goto(`/univag/indicadores?aba=${aba}`)
      const l = page.getByText(texto)
      await l.waitFor()
      const e = await estilo(l)
      expect([e.tam, e.cor], `rodapé ${texto}`).toEqual(['14px', mudo])
      expect(e.grampo === '1' || e.quebra === 'nowrap', `rodapé ${texto} sem corte`).toBe(false)
      expect(await l.evaluate((n) => [n.scrollHeight <= n.clientHeight + 1, n.scrollWidth <= n.clientWidth + 1]), `rodapé ${texto} inteiro`).toEqual([true, true])
      expect((await caixa(l)).height, `rodapé ${texto} renderiza em até ${linhas} linhas`).toBeLessThanOrEqual(linhas * 20 + 8)
    }
    await page.goto('/univag/indicadores?aba=assistente')
    expect((await estilo(page.getByText('Autoatendimento', { exact: true }).locator('xpath=following-sibling::dd[1]/span[1]'))).peso, 'valor do destaque').toBe('600')
    const compacto = page.getByText('Alunos ativos', { exact: true }).locator('..')
    const [rotulo, valor] = [await estilo(compacto.locator('> dt')), await estilo(compacto.locator('> dd > span').first())]
    expect(rotulo.tam, 'rótulo do compacto').toBe('14px')
    expect(valor.peso, 'valor do compacto').toBe('600')
    expect(valor.num, 'valor do compacto').toContain('tabular-nums')

    await page.goto('/univag/fila')
    await page.getByText('ESC-000123').waitFor()
    const cabecalho = await estilo(page.getByRole('columnheader', { name: 'Número' }))
    expect([cabecalho.tam, cabecalho.peso], 'cabeçalho da tabela').toEqual(['14px', '600'])
    const caixaTabela = page.locator('[data-slot=table-container]').locator('..')
    expect(await caixaTabela.evaluate((e) => { const c = getComputedStyle(e); return [c.borderTopWidth, c.borderLeftWidth, c.borderTopLeftRadius] }), 'caixa da tabela').toEqual(['0px', '0px', '0px'])
    expect(await page.locator('tbody tr').first().evaluate((e) => getComputedStyle(e).borderBottomWidth), 'borda entre linhas').toBe('1px')
  })

  test('texto das linhas de 14 px', async ({ page }) => {
    await simularApi(page)
    for (const w of [360, 1440]) {
      await page.setViewportSize({ width: w, height: 900 })
      await page.goto('/univag/fila')
      const celula = w < 768 ? page.getByRole('main').getByRole('listitem').first().getByText(/^Preciso/) : page.locator('[data-slot=table-cell]').first()
      await celula.waitFor()
      expect(await celula.evaluate((e) => getComputedStyle(e).fontSize), `${w} px: célula do corpo`).toBe('14px')
    }
  })

  test('ícones centralizados na barra recolhida', async ({ page }) => {
    await simularApi(page)
    await recolhida(page)
    await page.setViewportSize({ width: 1280, height: 800 })
    await page.goto('/univag/fila')
    const barra = page.locator(Conteiner)
    await expect.poll(() => largura(page)).toBe(48)
    const centro = async (l: Locator) => { const c = await caixa(l); return c.x + c.width / 2 }
    for (const rotulo of Links) expect(Math.abs((await centro(barra.getByRole('link', { name: rotulo }).locator('svg'))) - 24), `ícone de ${rotulo}`).toBeLessThanOrEqual(1)
    expect(Math.abs((await centro(barra.getByText('A', { exact: true }))) - 24), 'iniciais').toBeLessThanOrEqual(1)
  })
})

const Entradas = ['/univag', '/univag/primeiro-acesso', '/univag/definir-senha?token=t']
const NomeSimulado = 'Centro Universitário de Várzea Grande'

test.describe('entrada institucional', () => {
  const ir = async (page: Page, caminho: string, w: number, h = 800) => {
    await simularApi(page)
    await page.setViewportSize({ width: w, height: h })
    await page.goto(caminho)
    await page.locator('h1').waitFor()
  }
  const bloco = (page: Page) => page.locator('h1').locator('xpath=../..')
  const campo = (l: Locator) => l.locator('xpath=ancestor::div[./label][1]')
  const coluna = (page: Page) => page.locator('h1').locator('xpath=../../..')
  const marca = (page: Page) => page.locator('h1').locator('xpath=preceding-sibling::*[1]')
  const perto = (a: number, b: number, rotulo: string, tol = 1) => expect(Math.abs(a - b), `${rotulo}: ${a} contra ${b}`).toBeLessThanOrEqual(tol)
  const estilo = (l: Locator, ...props: string[]) => l.evaluate((e, ps) => ps.map((p) => getComputedStyle(e).getPropertyValue(p)), props)
  const cor = (page: Page, token: string) =>
    page.evaluate((t) => {
      const p = document.createElement('i')
      p.style.color = `var(${t})`
      document.body.append(p)
      return getComputedStyle(p).color
    }, token)

  test('recuo da coluna de entrada', async ({ page }) => {
    for (const caminho of Entradas)
      for (const [w, esperado] of [[360, '24px'], [767, '24px'], [768, '40px'], [1280, '40px']] as const) {
        await ir(page, caminho, w)
        expect(await estilo(coluna(page), 'padding-top', 'padding-right', 'padding-bottom', 'padding-left'), `${caminho} a ${w}`).toEqual([esperado, esperado, esperado, esperado])
      }
  })

  test('linha da marca na entrada', async ({ page }) => {
    for (const caminho of Entradas)
      for (const [w, recuo] of [[360, 24], [767, 24], [768, 40], [1280, 40]] as const) {
        await ir(page, caminho, w)
        const r = `${caminho} a ${w}`
        const sigla = marca(page).locator('img[src="/marca/logo-horizontal.svg"][alt="Esclari"]')
        await expect(sigla, `${r}: logo do Esclari sem logo própria`).toHaveCount(1)
        const o = await caixa(sigla)
        expect(o.width, `${r}: logo desenhada`).toBeGreaterThan(0)
        expect(await marca(page).locator('span').count(), `${r}: sem iniciais`).toBe(0)
        expect(await sigla.locator('xpath=ancestor-or-self::a | ancestor-or-self::button').count(), `${r}: sem link nem botão`).toBe(0)
        perto(o.x, (await caixa(bloco(page))).x, `${r}: x da linha`)
        expect(recuo, `${r}: recuo`).toBeGreaterThan(0)
      }
  })

  test('bloco do formulário por largura', async ({ page }) => {
    for (const caminho of Entradas)
      for (const [w, largura, x] of [[360, 312, 24], [390, 342, 24], [768, 400, 184], [1024, 400, 312], [1280, 400, 440], [1440, 400, 520]] as const) {
        await ir(page, caminho, w)
        const b = await caixa(bloco(page))
        perto(b.width, largura, `${caminho} a ${w}: largura`)
        perto(b.x, x, `${caminho} a ${w}: x`)
      }
  })

  test('cabeçalho do Login', async ({ page }) => {
    for (const w of [360, 1280]) {
      await ir(page, '/univag', w)
      const r = `Login a ${w}`
      expect(await page.locator('h1').count(), `${r}: um só h1`).toBe(1)
      expect(await page.locator('h1').textContent(), `${r}: nome`).toBe(NomeSimulado)
      expect(await estilo(page.locator('h1'), 'font-size', 'font-weight', 'text-align'), `${r}: h1`).toEqual(['28px', '600', 'start'])
      const frase = page.getByText('Entre com seu CPF e sua senha.', { exact: true })
      expect(await estilo(frase, 'font-size', 'color'), `${r}: frase`).toEqual(['14px', await cor(page, '--muted-foreground')])
      const [h, f, cpf] = [await caixa(page.locator('h1')), await caixa(frase), await caixa(campo(page.getByLabel('CPF')))]
      expect(f.y, `${r}: frase depois do nome`).toBeGreaterThanOrEqual(h.y + h.height)
      perto(cpf.y, f.y + f.height + 16, `${r}: CPF logo depois da frase`)
    }
  })

  test('cabeçalho de Primeiro acesso e Criar senha', async ({ page }) => {
    for (const w of [360, 1280]) {
      await ir(page, '/univag', w)
      const estiloLogin = await estilo(page.locator('h1'), 'font-size', 'font-weight', 'text-align')
      for (const [caminho, primeiro, botao] of [['/univag/primeiro-acesso', 'CPF', 'Enviar link'], ['/univag/definir-senha?token=t', 'Nova senha', 'Salvar senha']] as const) {
        await ir(page, caminho, w)
        const r = `${caminho} a ${w}`
        const h1 = page.locator('h1')
        expect(await estilo(h1, 'font-size', 'font-weight', 'text-align'), `${r}: h1`).toEqual(estiloLogin)
        const titulo = page.getByRole('heading', { name: caminho.includes('primeiro') ? 'Primeiro acesso' : 'Criar senha' })
        const [t, primeiroCampo, b, blocoCaixa] = [await caixa(titulo), await caixa(campo(page.getByLabel(primeiro))), await caixa(page.getByRole('button', { name: botao })), await caixa(bloco(page))]
        expect(primeiroCampo.y, `${r}: primeiro campo depois do título`).toBeGreaterThanOrEqual(t.y + t.height)
        expect(await titulo.locator('xpath=following-sibling::*[1]//label').count(), `${r}: nada entre o título e o campo`).toBe(1)
        perto(b.width, (await caixa(page.getByLabel(primeiro))).width, `${r}: botão`)
        if (caminho.includes('primeiro')) {
          const voltar = await caixa(page.getByRole('link', { name: 'Voltar para o login' }))
          perto(voltar.x, blocoCaixa.x, `${r}: voltar à esquerda`)
          await page.getByLabel('CPF').fill('12345678909')
          await page.route('**/api/auth/primeiro-acesso', (rota) => rota.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ mensagem: 'Link enviado.' }) }))
          await page.getByRole('button', { name: botao }).click()
          const alerta = await caixa(page.getByRole('alert').filter({ hasText: 'Link enviado.' }))
          const t2 = await caixa(titulo)
          perto(alerta.y, t2.y + t2.height + 32, `${r}: alerta de sucesso`)
        }
      }
    }
  })

  test('formulário do Login: espaços, erro e teclado', async ({ page }) => {
    for (const w of [360, 1280]) {
      await ir(page, '/univag', w)
      const r = `Login a ${w}`
      const [cpf, senha, entrar, link, b] = [page.getByLabel('CPF'), page.getByLabel('Senha', { exact: true }), page.getByRole('button', { name: 'Entrar' }), page.getByRole('link', { name: 'Primeiro acesso ou esqueci minha senha' }), bloco(page)]
      const [c, s, e, l, bb] = [await caixa(campo(cpf)), await caixa(campo(senha)), await caixa(entrar), await caixa(link), await caixa(b)]
      perto(s.y, c.y + c.height + 24, `${r}: Senha`)
      perto(e.y, s.y + s.height + 24, `${r}: Entrar`)
      perto(e.width, (await caixa(cpf)).width, `${r}: largura de Entrar`)
      expect(l.y, `${r}: link abaixo`).toBeGreaterThanOrEqual(e.y + e.height - 1)
      perto(l.x, bb.x, `${r}: link à esquerda`)
      await cpf.focus()
      for (const alvo of [senha, page.getByRole('button', { name: 'Mostrar senha' }), entrar, link]) {
        await page.keyboard.press('Tab')
        await expect(alvo, `${r}: Tab`).toBeFocused()
      }
      await page.route('**/api/auth/login', (rota) => rota.fulfill({ status: 401, contentType: 'application/json', body: JSON.stringify({ status: 401, detail: 'CPF ou senha inválidos.' }) }))
      await cpf.fill('12345678909')
      await senha.fill('errada')
      await entrar.click()
      const erro = await caixa(page.getByRole('alert'))
      const e2 = await caixa(entrar)
      const l2 = await caixa(link)
      expect(erro.y, `${r}: erro abaixo de Entrar`).toBeGreaterThanOrEqual(e2.y + e2.height - 1)
      expect(l2.y, `${r}: link abaixo do erro`).toBeGreaterThanOrEqual(erro.y + erro.height - 1)
    }
  })

  test('carregando e instituição não encontrada no centro', async ({ page }) => {
    for (const w of [360, 1280]) {
      await page.setViewportSize({ width: w, height: 800 })
      await page.route('**/api/instituicoes/univag', () => {})
      await page.goto('/univag')
      const spinner = page.getByRole('status')
      await spinner.waitFor()
      const s = await caixa(spinner)
      expect(await estilo(spinner, 'width', 'height'), `${w}: tamanho do Spinner`).toEqual(['32px', '32px'])
      perto(s.x + s.width / 2, w / 2, `${w}: centro x do Spinner`)
      perto(s.y + s.height / 2, 400, `${w}: centro y do Spinner`)
      expect(await page.locator('h1, h2').count(), `${w}: sem h1 nem painel carregando`).toBe(0)
      await page.unrouteAll()

      await page.route('**/api/instituicoes/univag', (rota) => rota.fulfill({ status: 404, contentType: 'application/json', body: JSON.stringify({ status: 404, detail: 'Instituição não encontrada.' }) }))
      await page.goto('/univag')
      const alerta = page.getByRole('alert').filter({ hasText: 'Instituição não encontrada.' })
      await alerta.waitFor()
      const a = await caixa(alerta)
      perto(a.x + a.width / 2, w / 2, `${w}: centro x do Alert`)
      expect(await page.locator('h1, h2').count(), `${w}: sem h1 nem painel no erro`).toBe(0)
      await page.unrouteAll()
    }
  })

  test('alerta de sucesso de Criar senha', async ({ page }) => {
    for (const w of [360, 1280]) {
      await ir(page, '/univag/definir-senha?token=t', w)
      await page.route('**/api/auth/definir-senha', (rota) => rota.fulfill({ status: 204 }))
      await page.getByLabel('Nova senha').fill('senha-nova-123')
      await page.getByRole('button', { name: 'Salvar senha' }).click()
      const alerta = await caixa(page.getByRole('alert').filter({ hasText: 'Senha criada.' }))
      const t = await caixa(page.getByRole('heading', { name: 'Criar senha' }))
      perto(alerta.y, t.y + t.height + 32, `${w}: alerta de sucesso`)
      await page.unrouteAll()
    }
  })

  test('instituição não encontrada no centro vertical', async ({ page }) => {
    for (const w of [360, 1280]) {
      await page.setViewportSize({ width: w, height: 800 })
      await page.route('**/api/instituicoes/univag', (rota) => rota.fulfill({ status: 404, contentType: 'application/json', body: JSON.stringify({ status: 404, detail: 'Instituição não encontrada.' }) }))
      await page.goto('/univag')
      const alerta = page.getByRole('alert').filter({ hasText: 'Instituição não encontrada.' })
      await alerta.waitFor()
      const a = await caixa(alerta)
      perto(a.y + a.height / 2, 400, `${w}: centro y do Alert`)
      await page.unrouteAll()
    }
  })

  test('frase do Login à esquerda', async ({ page }) => {
    for (const w of [360, 1280]) {
      await ir(page, '/univag', w)
      const frase = page.getByText('Entre com seu CPF e sua senha.', { exact: true })
      expect(await estilo(frase, 'text-align'), `${w}: text-align`).toEqual(['start'])
      const [f, b] = [await caixa(frase), await caixa(bloco(page))]
      perto(f.x, b.x, `${w}: frase à esquerda`)
    }
  })
})
