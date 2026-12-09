import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { chamadasDeIndicadores, prepararIndicadores, semCarregar } from '../test/indicadores'
import { abrir } from '../test/util'

const nomesDasAbas = () => screen.getAllByRole('tab').map((a) => a.textContent)

describe('abas de Indicadores', () => {
  afterEach(() => vi.useRealTimers())

  it('o gestor vê as quatro abas na ordem, com Visão geral escolhida', async () => {
    prepararIndicadores()
    abrir('/univag/indicadores')

    await screen.findByRole('tablist')
    expect(nomesDasAbas()).toEqual(['Visão geral', 'Assistente', 'Equipe', 'Conhecimento'])
    expect(screen.getByRole('tab', { name: 'Visão geral' })).toHaveAttribute('aria-selected', 'true')
  })

  it('o atendente vê só Visão geral e Equipe', async () => {
    prepararIndicadores({}, {}, { papeis: ['ATENDENTE'] })
    abrir('/univag/indicadores')

    await screen.findByRole('tablist')
    expect(nomesDasAbas()).toEqual(['Visão geral', 'Equipe'])
  })

  it('trocar de aba muda aba na URL e não consulta de novo', async () => {
    const chamadas = prepararIndicadores()
    const { roteador } = abrir('/univag/indicadores')
    await screen.findByText('Indicador principal')
    await semCarregar()
    const antes = chamadasDeIndicadores(chamadas).length
    expect(antes).toBeGreaterThan(0)

    await userEvent.click(screen.getByRole('tab', { name: 'Equipe' }))

    await waitFor(() => expect(new URLSearchParams(roteador.state.location.search).get('aba')).toBe('equipe'))
    expect(screen.getByRole('tab', { name: 'Equipe' })).toHaveAttribute('aria-selected', 'true')
    await userEvent.click(screen.getByRole('tab', { name: 'Visão geral' }))
    await userEvent.click(screen.getByRole('tab', { name: 'Assistente' }))
    expect(chamadasDeIndicadores(chamadas)).toHaveLength(antes)
  })

  it.each([
    ['?aba=xyz', ['ADMINISTRADOR']],
    ['?aba=conhecimento', ['ATENDENTE']],
    ['?aba=assistente', ['ATENDENTE']],
  ])('endereço %s para %j abre Visão geral', async (busca, papeis) => {
    prepararIndicadores({}, {}, { papeis })
    abrir(`/univag/indicadores${busca}`)

    await screen.findByRole('tablist')
    expect(screen.getByRole('tab', { name: 'Visão geral' })).toHaveAttribute('aria-selected', 'true')
  })

  it('o endereço com aba=equipe abre Equipe', async () => {
    prepararIndicadores()
    abrir('/univag/indicadores?aba=equipe')

    expect(await screen.findByRole('tab', { name: 'Equipe' })).toHaveAttribute('aria-selected', 'true')
  })

  it('em tela estreita a lista Seção tem as mesmas opções e troca de aba', async () => {
    prepararIndicadores()
    const { roteador } = abrir('/univag/indicadores')

    const secao = await screen.findByLabelText('Seção')
    expect(within(secao).getAllByRole('option').map((o) => o.textContent)).toEqual(['Visão geral', 'Assistente', 'Equipe', 'Conhecimento'])
    await userEvent.selectOptions(secao, 'Equipe')

    await waitFor(() => expect(new URLSearchParams(roteador.state.location.search).get('aba')).toBe('equipe'))
    expect(screen.getByRole('tab', { name: 'Equipe' })).toHaveAttribute('aria-selected', 'true')
  })
})
