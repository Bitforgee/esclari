import { screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cartaoDe, prepararIndicadores } from '../test/indicadores'
import { abrir } from '../test/util'

const Titulo = 'Chamados esperando a equipe, por idade'
const porIdade = { ate1Dia: 41, de2a3Dias: 96, de4a7Dias: 62, maisDe7Dias: 22 }

describe('chamados esperando a equipe, por idade', () => {
  afterEach(() => vi.useRealTimers())

  it('mostra as quatro faixas com o valor escrito, o mais antigo e a nota', async () => {
    prepararIndicadores({ porIdade, maisAntigoDias: 9 })
    abrir('/univag/indicadores')

    const cartao = await cartaoDe(Titulo)

    for (const [rotulo, valor] of [['até 1 dia', '41'], ['2 a 3 dias', '96'], ['4 a 7 dias', '62'], ['mais de 7 dias', '22']]) {
      const coluna = cartao.getByText(rotulo).parentElement as HTMLElement
      expect(within(coluna).getByText(valor)).toBeInTheDocument()
    }
    expect(cartao.getAllByText(/^(até 1 dia|2 a 3 dias|4 a 7 dias|mais de 7 dias)$/).map((e) => e.textContent)).toEqual(['até 1 dia', '2 a 3 dias', '4 a 7 dias', 'mais de 7 dias'])
    expect(cartao.getByText('O mais antigo espera há 9 dias')).toBeInTheDocument()
    expect(cartao.getByText('Sem contar os que aguardam o aluno.')).toBeInTheDocument()
    expect(cartao.getByRole('img').getAttribute('aria-label')).toMatch(/^Gráfico de colunas\./)
  })

  it('a altura das colunas acompanha o valor', async () => {
    prepararIndicadores({ porIdade, maisAntigoDias: 9 })
    abrir('/univag/indicadores')
    await cartaoDe(Titulo)

    const alturas = [...document.querySelectorAll('[data-coluna]')].map((c) => parseFloat((c as HTMLElement).style.height))
    expect(alturas[1]).toBeGreaterThan(alturas[0])
    expect(alturas[0]).toBeGreaterThan(alturas[3])
    expect(alturas[1] / alturas[0]).toBeCloseTo(96 / 41, 2)
  })

  it('o mais antigo no singular', async () => {
    prepararIndicadores({ porIdade: { ...porIdade, maisDe7Dias: 0 }, maisAntigoDias: 1 })
    abrir('/univag/indicadores')

    expect((await cartaoDe(Titulo)).getByText('O mais antigo espera há 1 dia')).toBeInTheDocument()
  })

  it('tudo zero mostra a frase no lugar das colunas', async () => {
    prepararIndicadores({ porIdade: { ate1Dia: 0, de2a3Dias: 0, de4a7Dias: 0, maisDe7Dias: 0 }, maisAntigoDias: null })
    abrir('/univag/indicadores')

    const cartao = await cartaoDe(Titulo)
    expect(cartao.getByText('Nenhum chamado esperando a equipe.')).toBeInTheDocument()
    expect(cartao.queryByRole('img')).not.toBeInTheDocument()
    expect(screen.queryByText('até 1 dia')).not.toBeInTheDocument()
  })

  it('ver como tabela lista as faixas e volta ao gráfico', async () => {
    const { default: userEvent } = await import('@testing-library/user-event')
    prepararIndicadores({ porIdade, maisAntigoDias: 9 })
    abrir('/univag/indicadores')
    const cartao = await cartaoDe(Titulo)

    await userEvent.click(cartao.getByRole('button', { name: 'Ver como tabela' }))

    const linhas = cartao.getAllByRole('row').map((l) => within(l).queryAllByRole('cell').map((c) => c.textContent))
    expect(linhas.slice(1)).toEqual([['até 1 dia', '41'], ['2 a 3 dias', '96'], ['4 a 7 dias', '62'], ['mais de 7 dias', '22']])
    expect(cartao.queryByRole('img')).not.toBeInTheDocument()
    await userEvent.click(cartao.getByRole('button', { name: 'Ver como gráfico' }))
    expect(cartao.getByRole('img')).toBeInTheDocument()
  })
})
