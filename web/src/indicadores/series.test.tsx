import { act, fireEvent, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { abrir } from '../test/util'
import { cartaoDe, prepararIndicadores, semCarregar } from '../test/indicadores'
import type { Detalhe, Ponto } from './tipos'

const pontos: Ponto[] = [
  { inicio: '2026-11-10', conversas: 2, chamadosAbertos: 3, chamadosResolvidos: 1 },
  { inicio: '2026-11-11', conversas: 12, chamadosAbertos: 1, chamadosResolvidos: 4 },
  { inicio: '2026-11-12', conversas: 5, chamadosAbertos: 2, chamadosResolvidos: 2 },
]
const inicioDoMes: Ponto[] = [
  { inicio: '2026-11-01', conversas: 4, chamadosAbertos: 1, chamadosResolvidos: 0 },
  { inicio: '2026-11-02', conversas: 6, chamadosAbertos: 2, chamadosResolvidos: 1 },
  { inicio: '2026-11-03', conversas: 3, chamadosAbertos: 0, chamadosResolvidos: 3 },
]
const Abertos = 'Chamados abertos e resolvidos por dia'
const Conversas = 'Conversas por dia'

type Opcoes = { extra?: Partial<Detalhe>; busca?: string; principal?: object }
const cartao = async (nome: string, { extra = {}, busca = '', principal = {} }: Opcoes = {}) => {
  prepararIndicadores({ pontos, granularidade: 'dia', ...extra }, principal)
  abrir(`/univag/indicadores${busca}`)
  const dentro = await cartaoDe(nome)
  await semCarregar()
  return { dentro, regiao: screen.getByRole('region', { name: nome }) }
}
const doAssistente = (nome: string, opcoes: Opcoes = {}) => cartao(nome, { ...opcoes, busca: '?aba=assistente' })
const retangulo = (left: number, width: number) => ({ left, width, top: 0, right: left + width, bottom: 100, height: 100, x: left, y: 0, toJSON: () => ({}) })
const caixa = (alvo: HTMLElement) => {
  alvo.getBoundingClientRect = () => retangulo(70, 330)
  const area = alvo.querySelector<SVGElement>('[data-area]')!
  area.getBoundingClientRect = () => retangulo(100, 300)
}
const leituraDe = (regiao: HTMLElement) => regiao.querySelector<HTMLElement>('p[aria-live="polite"]')!

describe('séries', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('colunas de conversas', async () => {
    const { dentro, regiao } = await doAssistente(Conversas)

    expect(regiao.querySelectorAll('[data-coluna]')).toHaveLength(3)
    expect(dentro.getByText('Maior volume: 12 em 11/11')).toBeInTheDocument()
    expect(dentro.getByText('12', { selector: 'span' })).toBeInTheDocument()
    expect(dentro.getByText('0', { selector: 'span' })).toBeInTheDocument()
    const alturas = [...regiao.querySelectorAll('[data-coluna]')].map((c) => Number(c.getAttribute('height')))
    expect(alturas).toEqual([(2 / 12) * 100, 100, (5 / 12) * 100])
    expect(dentro.getByRole('img').getAttribute('aria-label')).toBe('Gráfico de colunas. Conversas por dia, de 10/11 a 12/11. Total 19. Pico de 12 em 11/11.')
  })

  it('a Visão geral não traz as colunas de conversas', async () => {
    const { dentro } = await cartao(Abertos)

    expect(dentro.getByRole('img').getAttribute('aria-label')).toMatch(/^Gráfico de linhas\./)
    expect(screen.queryByRole('region', { name: Conversas })).not.toBeInTheDocument()
  })

  it('colunas sem conversas lidas não aparecem', async () => {
    prepararIndicadores({ pontos: pontos.map((p) => ({ ...p, conversas: null })), granularidade: 'dia' })
    abrir('/univag/indicadores?aba=assistente')

    await screen.findByText('Autoatendimento', { selector: 'dt' })
    await semCarregar()

    expect(screen.queryByRole('region', { name: Conversas })).not.toBeInTheDocument()
    expect(screen.queryByText(Conversas)).not.toBeInTheDocument()
    expect(screen.getByText('Alunos ativos', { selector: 'dt' })).toBeInTheDocument()
  })

  it('duas linhas', async () => {
    const { dentro, regiao } = await cartao(Abertos)

    const [resolvidos, abertos] = [regiao.querySelector('[data-linha=resolvidos]')!, regiao.querySelector('[data-linha=abertos]')!]
    expect(resolvidos.getAttribute('stroke-dasharray')).toBeNull()
    expect(abertos.getAttribute('stroke-dasharray')).toBe('6 4')
    expect(dentro.getByText('Abertos · 2')).toBeInTheDocument()
    expect(dentro.getByText('Resolvidos · 2')).toBeInTheDocument()
  })

  it('duas linhas por semana', async () => {
    const { dentro } = await cartao('Chamados abertos e resolvidos por semana', { extra: { granularidade: 'semana' } })

    expect(dentro.getByRole('img').getAttribute('aria-label')).toContain('Chamados abertos e resolvidos por semana')
  })

  it('colunas por semana', async () => {
    const { dentro } = await doAssistente('Conversas por semana', { extra: { granularidade: 'semana' } })

    expect(dentro.getByRole('img').getAttribute('aria-label')).toContain('Conversas por semana')
  })

  it('ver como tabela troca o gráfico pela tabela e o botão vira Ver como gráfico', async () => {
    const { dentro, regiao } = await cartao(Abertos)
    expect(dentro.queryByRole('table')).not.toBeInTheDocument()
    const resumo = dentro.getByRole('img').getAttribute('aria-label')
    expect(resumo).toContain('Total 6 abertos e 7 resolvidos')

    expect(dentro.getByRole('button', { name: 'Ver como tabela' })).toHaveAccessibleDescription(Abertos)
    await userEvent.click(dentro.getByRole('button', { name: 'Ver como tabela' }))

    const tabela = dentro.getByRole('table', { name: Abertos })
    expect(within(tabela).getAllByRole('columnheader').map((h) => h.textContent)).toEqual(['Dia', 'Abertos', 'Resolvidos'])
    expect(within(tabela).getAllByRole('row').slice(1).map((l) => within(l).getAllByRole('cell').map((c) => c.textContent))).toEqual([
      ['10/11', '3', '1'],
      ['11/11', '1', '4'],
      ['12/11', '2', '2'],
    ])
    expect(dentro.queryByRole('img')).not.toBeInTheDocument()
    expect(dentro.queryByRole('button', { name: 'Ver como tabela' })).not.toBeInTheDocument()
    expect(screen.getByRole('region', { name: Abertos })).toBe(regiao)

    await userEvent.click(dentro.getByRole('button', { name: 'Ver como gráfico' }))

    expect(dentro.queryByRole('table')).not.toBeInTheDocument()
    expect(dentro.getByRole('img').getAttribute('aria-label')).toBe(resumo)
    expect(dentro.getByRole('button', { name: 'Ver como tabela' })).toBeInTheDocument()
  })

  it('tabela das colunas e alvo de toque de 44 px', async () => {
    const { dentro } = await doAssistente(Conversas)

    const botao = dentro.getByRole('button', { name: 'Ver como tabela' })
    expect(botao).toHaveClass('max-md:h-11', 'pointer-coarse:h-11')
    await userEvent.click(botao)

    const tabela = dentro.getByRole('table', { name: Conversas })
    expect(within(tabela).getAllByRole('columnheader').map((h) => h.textContent)).toEqual(['Dia', 'Conversas'])
    expect(within(tabela).getAllByRole('row').slice(1).map((l) => within(l).getAllByRole('cell').map((c) => c.textContent))).toEqual([
      ['10/11', '2'],
      ['11/11', '12'],
      ['12/11', '5'],
    ])
    expect(dentro.getByRole('button', { name: 'Ver como gráfico' })).toHaveClass('max-md:h-11', 'pointer-coarse:h-11')
  })

  it('setas leem o valor do ponto', async () => {
    const { dentro, regiao } = await doAssistente(Conversas)
    const grupo = dentro.getByRole('group', { name: /Conversas por dia/ })
    const leitura = leituraDe(regiao)

    expect(screen.queryByText(/^\d\d\/\d\d: /)).not.toBeInTheDocument()
    act(() => grupo.focus())
    expect(await dentro.findByText('11/11: 12 conversas')).toBeInTheDocument()
    await userEvent.keyboard('{ArrowLeft}')
    expect(await dentro.findByText('10/11: 2 conversas')).toBeInTheDocument()
    await userEvent.keyboard('{ArrowLeft}')
    expect(dentro.getByText('10/11: 2 conversas')).toBeInTheDocument()
    await userEvent.keyboard('{ArrowRight}{ArrowRight}{ArrowRight}')
    expect(leitura).toHaveTextContent('12/11: 5 conversas')
    expect(leitura).toHaveClass('text-sm')
    expect(leitura).toHaveAttribute('aria-live', 'polite')
  })

  it('setas leem os dois valores do ponto nas duas linhas', async () => {
    const { dentro } = await cartao('Chamados abertos e resolvidos por semana', { extra: { granularidade: 'semana' } })

    act(() => dentro.getByRole('group', { name: /Chamados abertos e resolvidos/ }).focus())

    expect(await dentro.findByText('semana de 10/11: 3 abertos, 1 resolvido')).toBeInTheDocument()
    await userEvent.keyboard('{ArrowRight}')
    expect(await dentro.findByText('semana de 11/11: 1 aberto, 4 resolvidos')).toBeInTheDocument()
  })

  it('mouse sobre o dia lê os abertos e os resolvidos e a leitura some quando o ponteiro sai', async () => {
    const { dentro, regiao } = await cartao(Abertos, { extra: { pontos: inicioDoMes } })
    const grupo = dentro.getByRole('group', { name: /Chamados abertos e resolvidos por dia/ })
    const leitura = leituraDe(regiao)
    caixa(grupo)
    expect(leitura).toBeEmptyDOMElement()

    fireEvent.pointerMove(grupo, { clientX: 250 })

    expect(leitura.textContent).toBe('02/11: 2 abertos, 1 resolvido')
    fireEvent.pointerMove(grupo, { clientX: 120 })
    expect(leitura.textContent).toBe('01/11: 1 aberto, 0 resolvidos')
    fireEvent.pointerLeave(grupo)
    expect(leitura).toBeEmptyDOMElement()
  })

  it('o mouse no centro de cada ponto lê o próprio ponto, mesmo com a coluna do eixo dentro do grupo', async () => {
    const quinze: Ponto[] = Array.from({ length: 15 }, (_, i) => ({ inicio: `2026-11-${String(i + 1).padStart(2, '0')}`, conversas: 1, chamadosAbertos: i + 1, chamadosResolvidos: 0 }))
    const { dentro, regiao } = await cartao(Abertos, { extra: { pontos: quinze } })
    const grupo = dentro.getByRole('group', { name: /Chamados abertos e resolvidos por dia/ })
    const leitura = leituraDe(regiao)
    caixa(grupo)

    for (const i of [0, 1, 6, 7, 14]) {
      fireEvent.pointerMove(grupo, { clientX: 100 + (300 / 15) * (i + 0.5) })
      expect(leitura.textContent, `ponto ${i}`).toMatch(new RegExp(`^${String(i + 1).padStart(2, '0')}/11:`))
    }
  })

  it('mouse sobre a coluna lê as conversas do dia e a leitura some quando o ponteiro sai', async () => {
    const { dentro, regiao } = await doAssistente(Conversas, { extra: { pontos: inicioDoMes } })
    const grupo = dentro.getByRole('group', { name: /Conversas por dia/ })
    const leitura = leituraDe(regiao)
    caixa(grupo)

    fireEvent.pointerMove(grupo, { clientX: 390 })

    expect(leitura.textContent).toBe('03/11: 3 conversas')
    fireEvent.pointerLeave(grupo)
    expect(leitura).toBeEmptyDOMElement()
  })

  it('toque no gráfico escolhe o ponto pela posição', async () => {
    const { dentro } = await doAssistente(Conversas)
    const grupo = dentro.getByRole('group', { name: /Conversas por dia/ })
    caixa(grupo)

    fireEvent.pointerDown(grupo, { clientX: 130 })
    expect(await dentro.findByText('10/11: 2 conversas')).toBeInTheDocument()
    fireEvent.pointerDown(grupo, { clientX: 390 })
    expect(await dentro.findByText('12/11: 5 conversas')).toBeInTheDocument()
  })

  it('toque nas duas linhas escolhe o dia pela posição', async () => {
    const { dentro } = await cartao(Abertos, { extra: { pontos: inicioDoMes } })
    const grupo = dentro.getByRole('group', { name: /Chamados abertos e resolvidos por dia/ })
    caixa(grupo)

    fireEvent.pointerDown(grupo, { clientX: 390 })

    expect(await dentro.findByText('03/11: 0 abertos, 3 resolvidos')).toBeInTheDocument()
  })

  it('o par de gráficos da aba Assistente fica em duas colunas a partir de um main de 768 px', async () => {
    const { regiao } = await doAssistente(Conversas, { principal: { principaisCategorias: { porConversas: [{ categoria: 'Boleto', total: 5 }], porChamados: null } } })

    const grade = regiao.parentElement!
    expect(grade).toHaveClass('grid-cols-1', '@3xl/main:grid-cols-2')
    expect(within(grade).getAllByRole('region').map((r) => within(r).getByRole('heading').textContent)).toEqual([Conversas, 'Categorias por conversas'])
  })

  it('os gráficos da Visão geral ficam em uma coluna no celular e em três a partir de um main de 896 px', async () => {
    const { regiao } = await cartao(Abertos)

    expect(regiao.parentElement).toHaveClass('grid-cols-1', '@4xl/main:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)_minmax(0,1fr)]')
  })

  it('as medidas da Visão geral ficam em duas colunas e, a partir de um main de 896 px, numa fileira de cinco', async () => {
    await cartao(Abertos)

    const grade = screen.getByText('Chamados resolvidos', { selector: 'dt' }).closest('dl')!
    expect(grade).toHaveClass('grid', 'grid-cols-2')
    expect(grade.className).toMatch(/@4xl\/main:grid-cols-\[1\.5fr_repeat\(4,minmax\(0,1fr\)\)\]/)
    expect(within(grade).getAllByRole('term').map((t) => t.textContent)).toEqual(['Indicador principal', 'Conversas', 'Chamados abertos agora', 'Em atraso agora', 'Chamados resolvidos'])
  })

  it.each([
    ['assistente', ['Autoatendimento', 'Escalonamento', 'Abandono', 'Perguntas sem artigo', 'Alunos ativos']],
    ['equipe', ['Roteamento correto', 'Reabertura']],
  ])('as medidas da aba %s ficam numa fileira que quebra linha conforme a largura', async (aba, termos) => {
    prepararIndicadores({ pontos, granularidade: 'dia' }, { classificacaoNaAbertura: { mantida: 0.8, porOrigem: [], maisCorrigidas: [] } })
    abrir(`/univag/indicadores?aba=${aba}`)

    const grade = (await screen.findByText(termos[0], { selector: 'dt' })).closest('dl')!

    expect(grade).toHaveClass('flex', 'flex-wrap')
    const esperados = aba === 'equipe' ? [...termos, 'Categoria certa na abertura'] : termos
    expect(within(grade).getAllByRole('term').map((t) => t.textContent)).toEqual(esperados)
  })
})
