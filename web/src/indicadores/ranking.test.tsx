import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cartaoDe, prepararIndicadores, principalBase, semCarregar } from '../test/indicadores'
import { abrir } from '../test/util'
import { Ranking } from './Indicadores'

afterEach(() => {
  vi.useRealTimers()
})

describe('ranking', () => {
  it('ranking com total e barra proporcional', () => {
    const categorias = ['Financeiro > Boletos e mensalidades em atraso', 'Acadêmico > Notas', 'Secretaria > Declarações', 'Biblioteca']
    render(<Ranking titulo="Categorias por conversas" linhas={categorias.map((categoria, i) => ({ categoria, total: [50, 25, 5, 0][i] }))} />)
    const linhas = within(screen.getByRole('table')).getAllByRole('row').slice(1)
    expect(linhas).toHaveLength(4)
    expect(linhas.map((l) => within(l).getAllByRole('cell').map((c) => c.textContent))).toEqual([
      [categorias[0], '50'],
      [categorias[1], '25'],
      [categorias[2], '5'],
      [categorias[3], '0'],
    ])
    const barras = linhas.map((l) => l.querySelectorAll('[data-barra]'))
    expect(barras.map((b) => b.length)).toEqual([1, 1, 1, 1])
    expect(barras.map((b) => (b[0] as HTMLElement).style.width)).toEqual(['100%', '50%', '10%', '0%'])
  })

  it('barras com valor escrito', () => {
    render(<Ranking titulo="Categorias por chamados" linhas={[{ categoria: 'Boleto', total: 8 }, { categoria: 'Matrícula', total: 2 }]} />)

    const linhas = within(screen.getByRole('table')).getAllByRole('row').slice(1)
    expect(linhas.map((l) => within(l).getAllByRole('cell').map((c) => c.textContent))).toEqual([['Boleto', '8'], ['Matrícula', '2']])
    expect(linhas.map((l) => (l.querySelector('[data-barra]') as HTMLElement).style.width)).toEqual(['100%', '25%'])
    expect(linhas[0].querySelector('[data-barra]')).toHaveClass('bg-grafico-1')
    expect(screen.getByRole('region', { name: 'Categorias por chamados' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 2, name: 'Categorias por chamados' })).toBeInTheDocument()
  })

  it('ranking vazio mostra traço e nenhuma barra', () => {
    render(<Ranking titulo="Categorias por conversas" linhas={[]} />)

    expect(screen.getByText('—')).toBeInTheDocument()
    expect(document.querySelectorAll('[data-barra]')).toHaveLength(0)
  })

  it('ranking vazio e ausente', async () => {
    prepararIndicadores({}, { ...principalBase, principaisCategorias: { porConversas: [], porChamados: null } })
    abrir('/univag/indicadores')
    await cartaoDe('Prazos da equipe')
    await semCarregar()
    expect(screen.queryByRole('region', { name: 'Categorias com mais chamados' })).not.toBeInTheDocument()

    await userEvent.click(screen.getByRole('tab', { name: 'Assistente' }))
    const secao = await cartaoDe('Categorias por conversas')
    expect(secao.getByText('—')).toBeInTheDocument()
    expect(document.querySelectorAll('[data-barra]')).toHaveLength(0)
  })
})
