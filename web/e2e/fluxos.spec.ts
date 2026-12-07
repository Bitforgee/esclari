import { expect, test, type Locator, type Page } from './teste'
import { simularApi } from './simulada'

const etapa = (destino: string, prazoHoras: number | null = null) => ({ destino, setorId: null, prazoHoras })
const padrao = (...etapas: object[]) => ({ padrao: true, condicoes: [], etapas })
const categoria = { id: 1, nome: 'Financeiro > Boletos e mensalidades', ativa: true, padrao: false }

async function fluxos(page: Page, rascunho: object | null) {
  await simularApi(page)
  await page.route('**/api/admin/fluxos', (rota) =>
    rota.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify([{ id: 6, categoriaId: 1, vigente: null, rascunho }]) }),
  )
  await page.route('**/api/admin/categorias', (rota) => rota.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify([categoria]) }))
}

async function abrirEditor(page: Page) {
  await page.goto('/univag/cadastros')
  await page.waitForSelector('[role=tab], select[aria-label=Cadastro]', { state: 'attached' })
  const aba = page.getByRole('tab', { name: 'Fluxos' })
  if (await aba.isVisible()) await aba.click()
  else await page.getByLabel('Cadastro').selectOption('fluxos')
  await page.getByRole('tabpanel', { name: 'Fluxos' }).getByRole('button', { name: categoria.nome }).click()
  return page.getByRole('region', { name: 'Editar: Fluxos' })
}

const linha = (editor: Locator, n: number) => editor.getByRole('list', { name: 'Caminhos' }).getByRole('listitem').nth(n - 1)

async function abrirPainel(page: Page, editor: Locator, n: number) {
  await editor.getByRole('button', { name: new RegExp(`^Caminho ${n}:`) }).click()
  return page.getByRole('dialog', { name: `Caminho ${n}` })
}

test.describe('caminhos dos fluxos', () => {
  test('adicionar um caminho de turno, marcar o valor e ver a frase', async ({ page }) => {
    await fluxos(page, { numero: 1, caminhos: [padrao(etapa('COORDENACAO_CURSO'))] })
    const editor = await abrirEditor(page)
    await expect(linha(editor, 1).getByText('Para os demais alunos')).toBeVisible()

    await editor.getByRole('button', { name: 'Adicionar caminho' }).click()
    await expect(linha(editor, 1).getByRole('alert')).toHaveText('Adicione ao menos uma condição.')
    await expect(editor.getByRole('button', { name: 'Salvar rascunho' })).toBeDisabled()
    const painel = await abrirPainel(page, editor, 1)
    await painel.getByRole('button', { name: 'Adicionar condição' }).click()
    await page.getByRole('menuitem', { name: 'Turno' }).click()
    await expect(painel.getByRole('alert')).toHaveText('Marque ao menos um valor em turno.')
    await painel.getByRole('button', { name: /^Turno:/ }).click()
    await page.getByRole('option', { name: 'Noturno' }).click()
    await page.keyboard.press('Escape')
    await painel.getByRole('button', { name: 'Concluir' }).click()

    await expect(linha(editor, 1).getByText('Se turno é Noturno')).toBeVisible()
    await expect(linha(editor, 1).getByText('Matrículas sem turno não entram neste caminho')).toBeVisible()
    await expect(editor.getByRole('button', { name: 'Salvar rascunho' })).toBeEnabled()
    await expect(linha(editor, 2).getByText('Para os demais alunos')).toBeVisible()
  })

  test('mover caminho pelo menu anuncia a posição e o padrão fica fixo', async ({ page }) => {
    const doTurno = { padrao: false, condicoes: [{ atributo: 'TURNO', valores: ['NOTURNO'] }], etapas: [etapa('COORDENACAO_CURSO')] }
    const doSemestre = { padrao: false, condicoes: [{ atributo: 'SEMESTRE', valores: ['3'] }], etapas: [etapa('COORDENACAO_CURSO')] }
    await fluxos(page, { numero: 1, caminhos: [doTurno, doSemestre, padrao(etapa('COORDENACAO_CURSO'))] })
    const editor = await abrirEditor(page)

    await editor.getByRole('button', { name: 'Ações do caminho 2' }).click()
    await page.getByRole('menuitem', { name: 'Mover para cima' }).click()

    await expect(editor.getByRole('status')).toHaveText('Caminho movido para a posição 1')
    await expect(linha(editor, 1).getByText('Se semestre é 3º')).toBeVisible()
    await expect(editor.getByRole('button', { name: 'Ações do caminho 3' })).toHaveCount(0)
  })

  for (const largura of [767, 768, 1440]) {
    test(`o mesmo editor em lista a ${largura} px, sem canvas nem alternador`, async ({ page }) => {
      await fluxos(page, { numero: 1, caminhos: [padrao(etapa('COORDENACAO_CURSO'))] })
      await page.setViewportSize({ width: largura, height: 900 })
      const editor = await abrirEditor(page)

      await expect(linha(editor, 1).getByText('Coordenação do curso')).toBeVisible()
      await expect(editor.getByRole('tab')).toHaveCount(0)
      await expect(editor.getByText(/canvas/i)).toHaveCount(0)
      await expect(page.locator('.react-flow')).toHaveCount(0)
    })
  }

  test('arranjo da barra de ações: Testar e Publicar na mesma barra a 1440x900', async ({ page }) => {
    await fluxos(page, { numero: 1, caminhos: [padrao(etapa('LIDERANCA_SEMESTRE'), etapa('COORDENACAO_CURSO'))] })
    await page.setViewportSize({ width: 1440, height: 900 })
    const editor = await abrirEditor(page)

    const caixas: Record<string, { x: number; y: number; width: number; height: number }> = {}
    for (const nome of ['Testar', 'Publicar', 'Salvar rascunho', 'Voltar']) caixas[nome] = (await editor.getByRole('button', { name: nome, exact: true }).boundingBox())!
    expect(Math.abs(caixas['Testar'].y - caixas['Publicar'].y)).toBeLessThanOrEqual(1)
    expect(Math.abs(caixas['Testar'].height - caixas['Publicar'].height)).toBeLessThanOrEqual(1)
    for (const [nome, c] of Object.entries(caixas)) {
      expect(c.x, nome).toBeGreaterThanOrEqual(0)
      expect(c.y, nome).toBeGreaterThanOrEqual(0)
      expect(c.x + c.width, nome).toBeLessThanOrEqual(1440)
      expect(c.y + c.height, nome).toBeLessThanOrEqual(900)
    }
  })
})
