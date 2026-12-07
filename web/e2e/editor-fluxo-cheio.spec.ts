import { mkdirSync } from 'node:fs'
import { expect, test, type Locator, type Page } from './teste'
import { simularApi } from './simulada'

test.use({ serviceWorkers: 'block' })

const pasta = process.env.E2E_CAPTURAS ?? 'test-results/editor-fluxo-cheio'
const json = (corpo: unknown) => ({ status: 200, contentType: 'application/json', body: JSON.stringify(corpo) })
const assentar = (page: Page) => page.waitForFunction(() => document.getAnimations().every((a) => a.playState === 'finished'))
const cursoLongo = 'Tecnologia em Análise e Desenvolvimento de Sistemas para Internet'
const cursos = [cursoLongo, 'Administração', 'Arquitetura e Urbanismo', 'Biomedicina', 'Ciências Contábeis', 'Direito', 'Enfermagem', 'Engenharia de Controle e Automação', 'Farmácia', 'Medicina Veterinária'].map((nome, i) => ({ id: i + 1, nome, setorCoordenacaoId: null }))
const setor = 'Coordenação de Atendimento Financeiro, Cobrança e Renegociação de Mensalidades'
const valores = (atributo: string, ...lista: string[]) => ({ atributo, valores: lista })
const etapas = [
  { destino: 'SETOR', setorId: 1, prazoHoras: 36 },
  { destino: 'COORDENACAO_CURSO', setorId: null, prazoHoras: null },
]
const fluxo = {
  id: 7,
  categoriaId: 1,
  rascunho: null,
  vigente: {
    numero: 2,
    caminhos: [
      {
        padrao: false,
        condicoes: [
          valores('CURSO', '1', '2', '3', '4', '5', '6'),
          valores('SEMESTRE', ...Array.from({ length: 12 }, (_, i) => String(i + 1))),
          valores('TURNO', 'MATUTINO', 'VESPERTINO', 'NOTURNO', 'INTEGRAL'),
          valores('MODALIDADE', 'PRESENCIAL', 'SEMIPRESENCIAL', 'EAD'),
        ],
        etapas,
      },
      { padrao: true, condicoes: [], etapas },
    ],
  },
}
const resultado = {
  etapas: [{ ordem: 1, destino: 'SETOR', setor, situacao: 'RESOLVIDA', motivo: null }],
  inicial: setor,
  caminho: { ordem: 2, padrao: true },
  caminhos: [
    { ordem: 1, casa: false, falhou: 'CURSO' },
    { ordem: 2, casa: true, falhou: null },
  ],
}

async function abrir(page: Page, largura: number, altura: number) {
  await page.setViewportSize({ width: largura, height: altura })
  await simularApi(page)
  await page.route('**/api/admin/fluxos', (r) => r.fulfill(json([fluxo])))
  await page.route('**/api/admin/fluxos/7/simular', (r) => r.fulfill(json(resultado)))
  await page.route('**/api/admin/categorias', (r) => r.fulfill(json([{ id: 1, nome: 'Financeiro > Boletos e mensalidades', ativa: true, padrao: false }])))
  await page.route('**/api/admin/cursos', (r) => r.fulfill(json(cursos)))
  await page.route('**/api/admin/setores', (r) => r.fulfill(json([{ id: 1, nome: setor, triagem: false, ativo: true }])))
  await page.goto('/univag/cadastros/fluxos/7')
  const editor = page.getByRole('region', { name: 'Editar: Fluxos' })
  await editor.getByRole('list', { name: 'Caminhos' }).waitFor()
  await assentar(page)
  return editor
}

const estouros = (raiz: Locator) =>
  raiz.evaluate((e) => {
    const limite = e.getBoundingClientRect()
    const esquerda = Math.max(limite.left, 0)
    const direita = Math.min(limite.right, window.innerWidth)
    const todos = [e, ...e.querySelectorAll('*')]
    const noRodapeFixo = (n: Element) => {
      for (let p: Element | null = n; p && p !== e; p = p.parentElement) if (getComputedStyle(p).position === 'fixed') return true
      return false
    }
    const fora = todos.filter((n) => {
      const r = n.getBoundingClientRect()
      const [de, ate] = noRodapeFixo(n) ? [0, window.innerWidth] : [esquerda, direita]
      return r.width > 1 && (r.left < de - 0.5 || r.right > ate + 0.5)
    })
    const rolando = todos.filter((n) => /auto|scroll/.test(getComputedStyle(n).overflowX + getComputedStyle(n).overflowY) && n.scrollWidth > n.clientWidth + 1)
    return [...fora, ...rolando].map((n) => `${n.tagName} ${n.getAttribute('class') ?? ''}`.slice(0, 90))
  })

async function conferir(page: Page, largura: number, altura: number, toque: boolean) {
  const editor = await abrir(page, largura, altura)
  const medida = `${largura}x${altura}`
  mkdirSync(pasta, { recursive: true })
  expect(await estouros(editor), `${medida}: lista`).toEqual([])

  await editor.getByRole('button', { name: /^Caminho 1:/ }).click()
  const painel = page.getByRole('dialog', { name: 'Caminho 1' })
  await painel.waitFor()
  await assentar(page)
  expect(await estouros(painel), `${medida}: painel`).toEqual([])
  await page.screenshot({ path: `${pasta}/painel-cheio-${medida}.png` })
  const gatilho = painel.getByRole('button', { name: /^Curso:/ })
  await expect(gatilho.getByText('6', { exact: true })).toBeInViewport({ ratio: 1 })
  const remover = painel.getByRole('button', { name: 'Remover condição de curso' })
  await expect(remover).toBeInViewport({ ratio: 1 })
  if (toque) expect(Math.round((await remover.boundingBox())!.width), `${medida}: Remover condição`).toBeGreaterThanOrEqual(44)
  await gatilho.click()
  const opcoes = page.getByRole('listbox', { name: 'Curso' })
  await opcoes.waitFor()
  await assentar(page)
  const caixa = (await opcoes.boundingBox())!
  expect(caixa.x, `${medida}: opções`).toBeGreaterThanOrEqual(0)
  expect(caixa.x + caixa.width, `${medida}: opções`).toBeLessThanOrEqual(largura)
  await page.keyboard.press('Escape')
  await painel.getByRole('button', { name: 'Concluir' }).click()
  await expect(painel).toHaveCount(0)

  await editor.getByRole('button', { name: 'Testar', exact: true }).click()
  const dialogo = page.getByRole('dialog', { name: 'Testar um aluno' })
  await dialogo.getByLabel('Curso do aluno').selectOption({ label: 'Engenharia de Controle e Automação' })
  await dialogo.getByLabel('Semestre do aluno').selectOption({ label: '12º semestre' })
  await dialogo.getByLabel('Modalidade do aluno (opcional)').selectOption({ label: 'Semipresencial' })
  await assentar(page)
  expect(await estouros(dialogo), `${medida}: diálogo de teste`).toEqual([])
  await dialogo.getByRole('button', { name: 'Testar' }).click()
  await expect(editor.getByText('Este aluno entra aqui')).toBeVisible()
  expect(await estouros(editor), `${medida}: resultado na lista`).toEqual([])
  await page.screenshot({ path: `${pasta}/teste-cheio-${medida}.png` })
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), `${medida}: página`).toBe(true)
}

test('1440x900: nomes longos e muitos valores não alargam lista, painel, diálogo nem resultado', async ({ page }) => {
  await conferir(page, 1440, 900, false)
})

test.describe('no toque', () => {
  test.use({ hasTouch: true, isMobile: true })

  for (const [largura, altura] of [
    [360, 780],
    [844, 390],
    [667, 375],
  ] as const) {
    test(`${largura}x${altura}: nomes longos e muitos valores não alargam lista, painel, diálogo nem resultado`, async ({ page }) => {
      await conferir(page, largura, altura, true)
    })
  }
})
