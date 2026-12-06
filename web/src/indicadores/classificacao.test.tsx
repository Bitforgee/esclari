import { cleanup, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { prepararIndicadores, secaoDe } from '../test/indicadores'
import { abrir } from '../test/util'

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

async function cartao() {
  abrir('/univag/indicadores')
  const secao = await secaoDe('Qualidade do atendimento')
  const rotulo = await secao.findByText('Categoria certa na abertura')
  return { secao, medida: within(rotulo.parentElement!) }
}

const celulas = (tabela: HTMLElement) =>
  Array.from(tabela.querySelectorAll('tbody tr')).map((tr) => Array.from((tr as HTMLTableRowElement).cells).map((c) => c.textContent!.replace(/\s/g, '')))

describe('categoria certa na abertura', () => {
  afterEach(() => {
    cleanup()
    vi.useRealTimers()
  })

  it('mostra a porcentagem, a dica, a quebra por origem e as mais corrigidas', async () => {
    prepararIndicadores({}, { classificacaoNaAbertura })

    const { secao, medida } = await cartao()

    expect(medida.getByText(/^80\s%$/)).toBeInTheDocument()
    expect(medida.getByText('Chamados do período que não precisaram mudar de categoria.')).toBeInTheDocument()
    expect(celulas(secao.getByRole('table', { name: 'Por origem' }))).toEqual([
      ['IA', '6', '66,7%'],
      ['Aluno', '4', '100%'],
      ['Artigo', '0', '—'],
      ['Padrão', '0', '—'],
    ])
    expect(secao.getByRole('heading', { name: 'Mais corrigidas' })).toBeInTheDocument()
    expect(secao.getByText('Trancamento')).toBeInTheDocument()
  })

  it('sem chamados no período mostra o travessão', async () => {
    prepararIndicadores({}, { classificacaoNaAbertura: { mantida: null, porOrigem: classificacaoNaAbertura.porOrigem.map((o) => ({ ...o, chamados: 0, mantida: null })), maisCorrigidas: [] } })

    const { medida } = await cartao()

    expect(medida.getByText('—')).toBeInTheDocument()
  })
})
