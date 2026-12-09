import { cleanup, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cartaoDe, prepararIndicadores } from '../test/indicadores'
import { abrir, comTexto } from '../test/util'

const classificacaoNaAbertura = {
  mantida: 0.8,
  porOrigem: [
    { origem: 'IA', chamados: 6, mantida: 0.6667 },
    { origem: 'ALUNO', chamados: 4, mantida: 1 },
    { origem: 'ARTIGO', chamados: 0, mantida: null },
    { origem: 'PADRAO', chamados: 0, mantida: null },
  ],
  maisCorrigidas: [{ categoria: 'Trancamento', total: 2 }],
}

const PorOrigem = 'Categoria mantida, por origem'

async function medidaDaEquipe() {
  abrir('/univag/indicadores?aba=equipe')
  const rotulo = await screen.findByText('Categoria certa na abertura', { selector: 'dt' })
  return within(rotulo.parentElement!)
}

const celulas = (tabela: HTMLElement) =>
  Array.from(tabela.querySelectorAll('tbody tr')).map((tr) => Array.from((tr as HTMLTableRowElement).cells).map((c) => c.textContent!.replace(/\s/g, '')))

describe('categoria certa na abertura', () => {
  afterEach(() => {
    cleanup()
    vi.useRealTimers()
  })

  it('mostra a porcentagem e a dica na aba Equipe', async () => {
    prepararIndicadores({}, { classificacaoNaAbertura })

    const medida = await medidaDaEquipe()

    expect(medida.getByText(/^80\s%$/)).toBeInTheDocument()
    expect(medida.getByText('Chamados do período que não precisaram mudar de categoria.')).toBeInTheDocument()
  })

  it('a quebra por origem mostra as barras e, como tabela, os mesmos valores', async () => {
    prepararIndicadores({}, { classificacaoNaAbertura })
    abrir('/univag/indicadores?aba=equipe')

    const dentro = await cartaoDe(PorOrigem)
    const regiao = screen.getByRole('region', { name: PorOrigem })

    for (const texto of ['IA · 6 chamados', '66,7\u00a0%', 'Aluno · 4 chamados', '100\u00a0%', 'Artigo · 0 chamados', 'Padrão · 0 chamados'])
      expect(dentro.getByText(comTexto(texto)), texto).toBeInTheDocument()
    expect(dentro.getAllByText('—')).toHaveLength(2)
    const larguras = [...regiao.querySelectorAll<HTMLElement>('[data-barra]')].map((b) => parseFloat(b.style.width))
    const esperadas = [66.67, 100, 0, 0]
    expect(larguras).toHaveLength(esperadas.length)
    esperadas.forEach((esperada, i) => expect(larguras[i]).toBeCloseTo(esperada, 2))
    expect(dentro.getByRole('img').getAttribute('aria-label')).toBe(
      'Gráfico de barras. Categoria mantida, por origem. IA: 66,7\u00a0% de 6 chamados. Aluno: 100\u00a0% de 4 chamados. Artigo: — de 0 chamados. Padrão: — de 0 chamados.',
    )

    await userEvent.click(dentro.getByRole('button', { name: 'Ver como tabela' }))

    const tabela = dentro.getByRole('table', { name: PorOrigem })
    expect(within(tabela).getAllByRole('columnheader').map((h) => h.textContent)).toEqual(['Origem', 'Chamados', 'Mantida'])
    expect(celulas(tabela)).toEqual([
      ['IA', '6', '66,7%'],
      ['Aluno', '4', '100%'],
      ['Artigo', '0', '—'],
      ['Padrão', '0', '—'],
    ])
    expect(dentro.queryByRole('img')).not.toBeInTheDocument()
    expect(dentro.getByRole('button', { name: 'Ver como gráfico' })).toBeInTheDocument()
  })

  it('as categorias mais corrigidas ficam num cartão com a lista', async () => {
    prepararIndicadores({}, { classificacaoNaAbertura })
    abrir('/univag/indicadores?aba=equipe')

    const dentro = await cartaoDe('Categorias mais corrigidas')

    expect(dentro.getByText('Trancamento')).toBeInTheDocument()
    expect(celulas(dentro.getByRole('table'))).toEqual([['Trancamento', '2']])
  })

  it('sem chamados no período mostra o travessão', async () => {
    prepararIndicadores({}, { classificacaoNaAbertura: { mantida: null, porOrigem: classificacaoNaAbertura.porOrigem.map((o) => ({ ...o, chamados: 0, mantida: null })), maisCorrigidas: [] } })

    const medida = await medidaDaEquipe()

    expect(medida.getByText('—')).toBeInTheDocument()
  })
})
