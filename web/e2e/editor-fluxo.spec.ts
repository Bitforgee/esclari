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
const lista = (page: Page) => editor(page).getByRole('list', { name: 'Caminhos' })
const linha = (page: Page, n: number) => editor(page).getByRole('button', { name: new RegExp(`^Caminho ${n}:`) })

async function abrirPainel(page: Page, n = 1) {
  await linha(page, n).click()
  const painel = page.getByRole('dialog', { name: `Caminho ${n}` })
  await painel.waitFor()
  await assentar(page)
  return painel
}

async function comMaisUmaEtapa(page: Page) {
  const painel = await abrirPainel(page)
  await painel.getByRole('button', { name: 'Adicionar etapa' }).click()
  await painel.getByRole('button', { name: 'Concluir' }).click()
  await expect(painel).toHaveCount(0)
}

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
    await expect(linha(page, 1)).toContainText('Liderança da turma · 48 h → Coordenação do curso')
    const painel = await abrirPainel(page)
    await expect(painel.getByLabel('Destino da etapa 1')).toHaveValue('LIDERANCA_SEMESTRE')
    await expect(painel.getByLabel('Destino da etapa 2')).toHaveValue('COORDENACAO_CURSO')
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
    await comMaisUmaEtapa(page)
    await page.goBack()
    const d = page.getByRole('dialog', { name: 'Sair sem salvar?' })
    await expect(d).toBeVisible()
    await d.getByRole('button', { name: 'Continuar editando' }).click()
    await expect(d).toHaveCount(0)
    expect(new URL(page.url()).pathname).toBe('/univag/cadastros/fluxos/7')
    await expect(linha(page, 1)).toContainText('→ Escolha o setor')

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
    const controles = [e.getByRole('button', { name: 'Voltar' }), e.getByText('Publicado v2'), e.getByRole('button', { name: 'Testar' }), e.getByRole('button', { name: 'Salvar rascunho' }), e.getByRole('button', { name: 'Publicar' }), e.getByRole('button', { name: 'Mais', exact: true })]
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
    const caminhos = await caixa(lista(page))
    const raiz = await caixa(editor(page))
    expect(caminhos.x + caminhos.width - raiz.x).toBeLessThanOrEqual(768 + 1)
    expect((await caixa(editor(page).getByRole('button', { name: 'Adicionar caminho' }))).y).toBeGreaterThanOrEqual(caminhos.y + caminhos.height - 1)
    expect((await caixa(linha(page, 1).locator('xpath=ancestor::li'))).height).toBeGreaterThanOrEqual(63.9)
  })

  test('o painel abre à direita e a lista continua visível', async ({ page }) => {
    await abrirEditor(page, 1440)
    const painel = await abrirPainel(page)
    const p = await caixa(painel)
    expect(Math.round(p.width)).toBe(440)
    expect(Math.round(p.x + p.width)).toBe(1440)
    await expect(painel.getByRole('group', { name: 'Quem entra' })).toBeVisible()
    await expect(painel.getByRole('group', { name: 'Etapas' })).toBeVisible()
    const l = await caixa(page.getByRole('list', { name: 'Caminhos', includeHidden: true }))
    expect(p.x - l.x, 'quase toda a lista fica visível ao lado do painel').toBeGreaterThanOrEqual(l.width * 0.9)
  })

  test('com teclado físico em janela estreita o foco não fica atrás do rodapé', async ({ page }) => {
    await preparar(page, 700, 600)
    const doTurno = { padrao: false, condicoes: [{ atributo: 'TURNO', valores: ['NOTURNO'] }], etapas: [etapa('COORDENACAO_CURSO')] }
    const caminhos = [...Array.from({ length: 9 }, () => doTurno), { padrao: true, condicoes: [], etapas: [etapa('COORDENACAO_CURSO')] }]
    await page.route('**/api/admin/fluxos', (r) => r.fulfill(json([{ id: 7, categoriaId: 1, rascunho: null, vigente: { numero: 2, caminhos } }])))
    await page.goto('/univag/cadastros/fluxos/7')
    await expect(lista(page).getByRole('listitem')).toHaveCount(10)
    await assentar(page)
    const rodape = await caixa(editor(page).getByRole('button', { name: 'Salvar rascunho' }).locator('xpath=..'))

    await editor(page).getByRole('button', { name: 'Voltar' }).focus()
    const cobertos = new Set<string>()
    const linhas = new Set<string>()
    for (let i = 0; i < 40; i++) {
      await page.keyboard.press('Tab')
      const foco = await page.evaluate(() => {
        const e = document.activeElement!
        return { nome: e.getAttribute('aria-label') ?? '', naLista: !!e.closest('ol, ul'), fim: e.getBoundingClientRect().bottom }
      })
      if (!foco.naLista || !/caminho/i.test(foco.nome)) continue
      if (/^Caminho \d+:/.test(foco.nome)) linhas.add(foco.nome.split(':')[0])
      if (foco.fim > rodape.y + 0.5) cobertos.add(`${foco.nome.split(':')[0]} (${Math.round(foco.fim)} > ${Math.round(rodape.y)})`)
    }

    expect(linhas.size, 'o Tab passou por todas as linhas').toBe(10)
    expect([...cobertos]).toEqual([])
  })

  test('testar sem salvar mostra o resultado na lista', async ({ page }) => {
    await abrirEditor(page, 1440)
    await page.route('**/api/admin/cursos', (r) => r.fulfill(json([{ id: 1, nome: 'ADS', setorCoordenacaoId: null }])))
    await page.reload()
    await editor(page).waitFor()
    let corpo: { versao?: string; caminhos?: unknown[] } = {}
    await page.route('**/api/admin/fluxos/7/simular', (r) => {
      corpo = r.request().postDataJSON()
      return r.fulfill(
        json({
          etapas: [{ ordem: 1, destino: 'LIDERANCA_SEMESTRE', setor: null, situacao: 'NAO_RESOLVIDA', motivo: 'Sem liderança disponível' }],
          inicial: 'Triagem',
          caminho: { ordem: 1, padrao: true },
          caminhos: [{ ordem: 1, casa: true, falhou: null }],
        }),
      )
    })
    await comMaisUmaEtapa(page)

    await editor(page).getByRole('button', { name: 'Testar' }).click()
    const d = page.getByRole('dialog', { name: 'Testar um aluno' })
    await d.getByLabel('Curso do aluno').selectOption({ label: 'ADS' })
    await d.getByLabel('Semestre do aluno').selectOption({ label: '2º semestre' })
    await d.getByRole('button', { name: 'Testar' }).click()

    await expect(d).toHaveCount(0)
    expect(corpo.versao).toBe('EDICAO')
    expect(corpo.caminhos).toHaveLength(1)
    await expect(editor(page).getByText('Testando: ADS, 2º semestre, sem turno, sem modalidade')).toBeVisible()
    await expect(editor(page).getByText('Este aluno entra aqui')).toBeVisible()
    await expect(editor(page).locator('s')).toHaveText('Liderança da turma')
    await expect(editor(page).getByText('Alterações não salvas')).toBeVisible()
    await editor(page).getByRole('button', { name: 'Sair do teste' }).click()
    await expect(editor(page).getByText('Este aluno entra aqui')).toHaveCount(0)
    await expect(editor(page).getByRole('button', { name: 'Testar' })).toBeFocused()
  })

  test('em janela estreita, adicionar caminho pelo teclado não deixa o botão atrás do rodapé', async ({ page }) => {
    await abrirEditor(page, 700, 600)
    const adicionar = editor(page).getByRole('button', { name: 'Adicionar caminho' })
    const rodape = editor(page).getByRole('button', { name: 'Salvar rascunho' }).locator('xpath=..')
    await adicionar.focus()

    for (let i = 1; i <= 4; i++) {
      await page.keyboard.press('Enter')
      await expect(linha(page, i + 1)).toHaveCount(1)
      await assentar(page)
      const [botao, fixo] = [await caixa(adicionar), await caixa(rodape)]
      expect(botao.y, `adição ${i}: botão na janela`).toBeGreaterThanOrEqual(0)
      expect(botao.y + botao.height, `adição ${i}: botão acima do rodapé`).toBeLessThanOrEqual(fixo.y + 0.5)
      await expect(adicionar).toBeFocused()
    }
  })

  test('remover um caminho, pelo menu ou pelo painel, leva o foco à linha que ocupa o lugar', async ({ page }) => {
    await abrirEditor(page, 1440)
    const adicionar = editor(page).getByRole('button', { name: 'Adicionar caminho' })

    await adicionar.click()
    await editor(page).getByRole('button', { name: 'Ações do caminho 1' }).click()
    await page.getByRole('menuitem', { name: 'Remover caminho' }).click()
    await expect(linha(page, 1)).toBeFocused()

    await adicionar.click()
    const painel = await abrirPainel(page)
    await painel.getByRole('button', { name: 'Remover caminho' }).click()
    await expect(painel).toHaveCount(0)
    await assentar(page)
    await expect(linha(page, 1)).toBeFocused()
  })
})

test.describe('editor de fluxo no celular', () => {
  test('celular em página', async ({ page }) => {
    await abrirEditor(page, 390, 844)
    const e = editor(page)
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(e.getByText(/canvas/i)).toHaveCount(0)
    await expect(e.getByRole('tab')).toHaveCount(0)
    await expect(linha(page, 1)).toBeVisible()
    for (const nome of ['Voltar', 'Testar', 'Salvar rascunho', 'Publicar', 'Mais']) expect((await caixa(e.getByRole('button', { name: nome, exact: true }))).height, nome).toBeGreaterThanOrEqual(43.9)
  })

  test('celular sem rolagem lateral', async ({ page }) => {
    await abrirEditor(page, 390, 844)
    expect(await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth])).toEqual([390, 390])
    const e = editor(page)
    const topos = new Set<number>()
    for (const nome of ['Voltar', 'Testar', 'Salvar rascunho', 'Publicar', 'Mais']) topos.add(Math.round((await caixa(e.getByRole('button', { name: nome, exact: true }))).y))
    expect(topos.size, 'a barra quebra em mais de uma linha').toBeGreaterThan(1)
  })
})
