import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cartaoDe, prepararIndicadores } from '../test/indicadores'
import { abrir, detalheVazio } from '../test/util'
import type { Prazos, Tempos } from './tipos'

const Anterior = 'GET /api/indicadores/detalhe?de=2026-10-17&ate=2026-10-31'
const prazos = (p: Partial<Prazos>, t: Partial<Tempos> = {}) => ({ prazos: { ...detalheVazio.prazos, ...p }, tempos: { ...detalheVazio.tempos, ...t } })
const anterior = (p: Partial<Prazos>) => ({ [Anterior]: () => [200, { ...detalheVazio, ...prazos(p) }] as [number, unknown] })
const largura = (el: Element | null) => parseFloat((el as HTMLElement).style.width)
const esquerda = (el: Element | null) => parseFloat((el as HTMLElement).style.left)

describe('prazos da equipe', () => {
  afterEach(() => vi.useRealTimers())

  it('meta 24, mediana 3,5, p90 28,25 e 0,8234 no prazo escrevem os números e põem as marcas na escala de 31,075 h', async () => {
    prepararIndicadores(prazos({ primeiraRespostaNoPrazo: 0.8234 }, { primeiraRespostaMedianaHoras: 3.5, primeiraRespostaP90Horas: 28.25 }))
    abrir('/univag/indicadores')

    const cartao = await cartaoDe('Prazos da equipe')
    const primeira = document.querySelector('[data-prazo="Primeira resposta"]') as HTMLElement

    expect(within(primeira).getByText('82,3 % dentro da meta')).toBeInTheDocument()
    expect(within(primeira).getByText('mediana 3,5 h')).toBeInTheDocument()
    expect(within(primeira).getByText('9 em 10 em até 28,25 h')).toBeInTheDocument()
    expect(within(primeira).getByText('meta 24 h')).toBeInTheDocument()
    expect(largura(primeira.querySelector('[data-mediana]'))).toBeCloseTo(11.3, 1)
    expect(esquerda(primeira.querySelector('[data-meta]'))).toBeCloseTo(77.2, 1)
    expect(largura(primeira.querySelector('[data-faixa]'))).toBeCloseTo(90.9, 1)
    expect(cartao.getByRole('img').getAttribute('aria-label')).toMatch(/^Gráfico de barras com meta\./)
  })

  it('sem p90 a escala vai até 1,1 da meta e a faixa e a mediana ficam de fora', async () => {
    prepararIndicadores(prazos({ primeiraRespostaNoPrazo: 0.5 }))
    abrir('/univag/indicadores')
    await cartaoDe('Prazos da equipe')

    const primeira = document.querySelector('[data-prazo="Primeira resposta"]') as HTMLElement
    expect(primeira.querySelector('[data-faixa]')).toBeNull()
    expect(primeira.querySelector('[data-mediana]')).toBeNull()
    expect(esquerda(primeira.querySelector('[data-meta]'))).toBeCloseTo(100 / 1.1, 1)
    expect(within(primeira).queryByText(/^mediana/)).not.toBeInTheDocument()
    expect(within(primeira).getByText('meta 24 h')).toBeInTheDocument()
  })

  it('percentual nulo mostra o travessão', async () => {
    prepararIndicadores(prazos({ primeiraRespostaNoPrazo: null, resolucaoNoPrazo: 0.74 }))
    abrir('/univag/indicadores')
    await cartaoDe('Prazos da equipe')

    const primeira = document.querySelector('[data-prazo="Primeira resposta"]') as HTMLElement
    const resolucao = document.querySelector('[data-prazo="Resolução"]') as HTMLElement
    expect(within(primeira).getByText('—')).toBeInTheDocument()
    expect(within(primeira).queryByText(/dentro da meta/)).not.toBeInTheDocument()
    expect(within(resolucao).getByText('74 % dentro da meta')).toBeInTheDocument()
  })

  it('ver como tabela troca o gráfico pela tabela e volta', async () => {
    prepararIndicadores(prazos({ primeiraRespostaNoPrazo: 0.8234, resolucaoNoPrazo: null }, { primeiraRespostaMedianaHoras: 3.5, primeiraRespostaP90Horas: 28.25 }))
    abrir('/univag/indicadores')
    const cartao = await cartaoDe('Prazos da equipe')

    await userEvent.click(cartao.getByRole('button', { name: 'Ver como tabela' }))

    const linhas = cartao.getAllByRole('row').map((r) => [...r.querySelectorAll('th, td')].map((c) => c.textContent))
    expect(linhas).toEqual([
      ['Medida', 'Dentro da meta', 'Mediana', '9 em 10 em até', 'Meta'],
      ['Primeira resposta', '82,3 %', '3,5 h', '28,25 h', '24 h'],
      ['Resolução', '—', 'sem dados', 'sem dados', '120 h'],
    ])
    expect(cartao.queryByRole('img')).not.toBeInTheDocument()
    await userEvent.click(cartao.getByRole('button', { name: 'Ver como gráfico' }))
    expect(cartao.getByRole('img')).toBeInTheDocument()
  })
})

describe('dentro da meta, por período', () => {
  afterEach(() => vi.useRealTimers())

  it('mostra a variação contra o período anterior, melhor e pior', async () => {
    prepararIndicadores(prazos({ primeiraRespostaNoPrazo: 0.82, resolucaoNoPrazo: 0.5 }), {}, { rotas: anterior({ primeiraRespostaNoPrazo: 0.75, resolucaoNoPrazo: 0.6 }) })
    abrir('/univag/indicadores?aba=equipe')

    const cartao = await cartaoDe('Dentro da meta, por período')

    expect(await cartao.findByText('▲ 7,0 pts · melhor')).toBeInTheDocument()
    expect(cartao.getByText('▼ 10,0 pts · pior')).toBeInTheDocument()
    expect(cartao.getAllByText('Este período')).toHaveLength(2)
  })

  it('sem número no período anterior não mostra variação e a barra anterior fica com o travessão', async () => {
    prepararIndicadores(prazos({ primeiraRespostaNoPrazo: 0.82, resolucaoNoPrazo: 0.74 }), {}, { rotas: anterior({ primeiraRespostaNoPrazo: 0.75, resolucaoNoPrazo: null }) })
    abrir('/univag/indicadores?aba=equipe')
    const cartao = await cartaoDe('Dentro da meta, por período')
    await cartao.findByText('▲ 7,0 pts · melhor')

    expect(cartao.getAllByText(/pts/)).toHaveLength(1)
    expect(cartao.getAllByText('—')).toHaveLength(1)
  })

  it('ver como tabela lista a meta e os dois períodos', async () => {
    prepararIndicadores(prazos({ primeiraRespostaNoPrazo: 0.82, resolucaoNoPrazo: 0.74 }), {}, { rotas: anterior({ primeiraRespostaNoPrazo: 0.75, resolucaoNoPrazo: null }) })
    abrir('/univag/indicadores?aba=equipe')
    const cartao = await cartaoDe('Dentro da meta, por período')
    await cartao.findByText('▲ 7,0 pts · melhor')

    await userEvent.click(cartao.getByRole('button', { name: 'Ver como tabela' }))

    const linhas = cartao.getAllByRole('row').map((r) => [...r.querySelectorAll('th, td')].map((c) => c.textContent))
    expect(linhas).toEqual([
      ['Medida', 'Meta', 'Período anterior', 'Este período'],
      ['Primeira resposta', '24 h', '75 %', '82 %'],
      ['Resolução', '120 h', '—', '74 %'],
    ])
    expect(screen.getByRole('region', { name: 'Dentro da meta, por período' })).toContainElement(cartao.getByRole('button', { name: 'Ver como gráfico' }))
  })
})
