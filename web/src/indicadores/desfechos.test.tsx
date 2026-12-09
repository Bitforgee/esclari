import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { abrir, detalheVazio } from '../test/util'
import { cartaoDe, prepararIndicadores, semCarregar } from '../test/indicadores'
import type { Desfechos } from './tipos'

const Titulo = 'Desfechos das conversas'
const desfechos = (extra: Partial<Desfechos> = {}): Desfechos => ({ resolvidas: 80, transferidas: 25, abandonadas: 10, encerradas: 0, semDesfecho: 5, ...extra })
const abrirTela = (d: Desfechos | null, principal: object = {}) => {
  prepararIndicadores({ desfechos: d }, principal)
  return abrir('/univag/indicadores')
}
const cartao = async (d: Desfechos | null) => {
  abrirTela(d)
  const dentro = await cartaoDe(Titulo)
  return { dentro, regiao: screen.getByRole('region', { name: Titulo }) }
}

describe('desfechos do assistente', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('barra com rotulo direto', async () => {
    const { dentro } = await cartao(desfechos())

    const itens = dentro.getAllByRole('listitem').map((i) => i.textContent)
    expect(itens).toEqual([
      'Resolvida pelo assistente · 80 · 69,6 %',
      'Transferida a um atendente · 25 · 21,7 %',
      'Abandonada · 10 · 8,7 %',
      'Encerrada pelo aluno · 0 · 0 %',
    ])
    expect(dentro.getByRole('img').getAttribute('aria-label')).toContain('Resolvida pelo assistente: 80')
  })

  it('denominador', async () => {
    const { unmount } = abrirTela(desfechos())
    const dentro = await cartaoDe(Titulo)
    expect(dentro.getByText('de 115 conversas com desfecho · 5 ainda sem desfecho')).toBeInTheDocument()
    const larguras = [...screen.getByRole('region', { name: Titulo }).querySelectorAll<HTMLElement>('[data-segmento]')].map((x) => parseFloat(x.style.width))
    expect(larguras).toHaveLength(3)
    expect(larguras.reduce((a, b) => a + b, 0)).toBeCloseTo(100, 5)
    unmount()

    const { dentro: sem } = await cartao(desfechos({ semDesfecho: 0 }))
    expect(sem.getByText('de 115 conversas com desfecho')).toBeInTheDocument()
    expect(sem.queryByText(/ainda sem desfecho/)).not.toBeInTheDocument()
  })

  it('amostra pequena', async () => {
    const { unmount } = abrirTela(desfechos({ resolvidas: 5, transferidas: 2, abandonadas: 2, encerradas: 0 }))
    const pequena = await cartaoDe(Titulo)
    expect(pequena.getByText(/Amostra pequena: menos de 10 conversas/)).toBeInTheDocument()
    unmount()

    const { dentro } = await cartao(desfechos({ resolvidas: 5, transferidas: 2, abandonadas: 2, encerradas: 1 }))
    expect(dentro.queryByText(/Amostra pequena/)).not.toBeInTheDocument()
  })

  it('ver como tabela troca a barra pela tabela e o botão vira Ver como gráfico', async () => {
    const { dentro } = await cartao(desfechos())
    const resumo = dentro.getByRole('img').getAttribute('aria-label')
    expect(resumo).toContain('Total 115.')
    expect(dentro.queryByRole('table')).not.toBeInTheDocument()

    expect(dentro.getByRole('button', { name: 'Ver como tabela' })).toHaveAccessibleDescription(Titulo)
    await userEvent.click(dentro.getByRole('button', { name: 'Ver como tabela' }))

    const tabela = dentro.getByRole('table', { name: Titulo })
    expect(within(tabela).getAllByRole('columnheader').map((h) => h.textContent)).toEqual(['Item', 'Quantidade', 'Percentual'])
    const linhas = within(tabela).getAllByRole('row').slice(1).map((l) => within(l).getAllByRole('cell').map((c) => c.textContent))
    expect(linhas).toEqual([
      ['Resolvida pelo assistente', '80', '69,6 %'],
      ['Transferida a um atendente', '25', '21,7 %'],
      ['Abandonada', '10', '8,7 %'],
      ['Encerrada pelo aluno', '0', '0 %'],
    ])
    expect(dentro.queryByRole('img')).not.toBeInTheDocument()
    expect(dentro.queryByRole('button', { name: 'Ver como tabela' })).not.toBeInTheDocument()

    await userEvent.click(dentro.getByRole('button', { name: 'Ver como gráfico' }))

    expect(dentro.queryByRole('table')).not.toBeInTheDocument()
    expect(dentro.getByRole('img').getAttribute('aria-label')).toBe(resumo)
    expect(dentro.getByRole('button', { name: 'Ver como tabela' })).toBeInTheDocument()
  })

  it('sem desfechos no detalhe o cartão não aparece', async () => {
    abrirTela(null)
    await screen.findByRole('region', { name: 'Chamados abertos e resolvidos por dia' })
    await semCarregar()

    expect(screen.queryByRole('region', { name: Titulo })).not.toBeInTheDocument()
    expect(screen.queryByText(/sem filtro de setor/)).not.toBeInTheDocument()
  })

  it('sem dados de conversas o cartão não aparece e os outros gráficos continuam', async () => {
    abrirTela(desfechos(), { conversas: null, alunosAtivos: null, taxaAutoatendimento: null })
    await screen.findByRole('region', { name: 'Chamados abertos e resolvidos por dia' })
    await semCarregar()

    expect(screen.queryByRole('region', { name: Titulo })).not.toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Prazos da equipe' })).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Chamados por dia e hora' })).toBeInTheDocument()
    expect(screen.queryByText('Indicador principal')).not.toBeInTheDocument()
  })

  it('separador de 2 px', async () => {
    const { regiao } = await cartao(desfechos())

    const segmentos = [...regiao.querySelectorAll<HTMLElement>('[data-segmento]')]
    const barra = segmentos[0].parentElement!
    expect(barra).toHaveClass('gap-0.5', 'bg-background')
    expect([...barra.children].map((x) => (x as HTMLElement).style.background)).toEqual(['var(--grafico-1)', 'var(--grafico-2)', 'var(--grafico-3)'])
    expect(detalheVazio.desfechos.semDesfecho).toBe(0)
  })
})
