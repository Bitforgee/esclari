import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { abrir, comTexto } from '../test/util'
import { cartaoDe, prepararIndicadores, semCarregar } from '../test/indicadores'
import type { Detalhe } from './tipos'

const Prazos = 'Prazos da equipe'
const PorEstado = 'Chamados abertos por estado'
const PorIdade = 'Chamados esperando a equipe, por idade'

const cartao = async (nome: string, extra: Partial<Detalhe> = {}, busca = '') => {
  prepararIndicadores(extra)
  const { unmount } = abrir(`/univag/indicadores${busca}`)
  const dentro = await cartaoDe(nome)
  await semCarregar()
  return { dentro, regiao: screen.getByRole('region', { name: nome }), unmount }
}
const prazos = (extra: Partial<Detalhe> = {}) => cartao(Prazos, extra)
const porEstado = (extra: Partial<Detalhe> = {}) => cartao(PorEstado, extra, '?aba=equipe')
const porIdade = (extra: Partial<Detalhe> = {}) => cartao(PorIdade, extra)
const Zerada = { ABERTO: 0, EM_ATENDIMENTO: 0, AGUARDANDO_ALUNO: 0, RESOLVIDO: 0 }
const SemFila = { ate1Dia: 0, de2a3Dias: 0, de4a7Dias: 0, maisDe7Dias: 0 }
const medida = (regiao: HTMLElement, rotulo: string) => within(regiao.querySelector<HTMLElement>(`[data-prazo="${rotulo}"]`)!)

describe('fila e tempos', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('mediana e p90 ficam no cartão Prazos da equipe, cada uma no seu prazo', async () => {
    const { dentro, regiao } = await prazos({ tempos: { primeiraRespostaMedianaHoras: 2.5, primeiraRespostaP90Horas: 10, resolucaoMedianaHoras: 20, resolucaoP90Horas: 70 } })

    const primeira = medida(regiao, 'Primeira resposta')
    expect(primeira.getByText(comTexto('mediana 2,5 h'))).toBeInTheDocument()
    expect(primeira.getByText(comTexto('9 em 10 em até 10 h'))).toBeInTheDocument()
    expect(primeira.getByText(comTexto('meta 24 h'))).toBeInTheDocument()
    const resolucao = medida(regiao, 'Resolução')
    expect(resolucao.getByText(comTexto('mediana 20 h'))).toBeInTheDocument()
    expect(resolucao.getByText(comTexto('9 em 10 em até 70 h'))).toBeInTheDocument()
    expect(resolucao.getByText(comTexto('meta 120 h'))).toBeInTheDocument()
    expect(dentro.queryByText(/média/i)).not.toBeInTheDocument()
  })

  it('tempos sem chamados mostram traço e nenhuma frase de p90', async () => {
    const { dentro, regiao } = await prazos()

    expect(dentro.getAllByText('—')).toHaveLength(2)
    expect(dentro.queryByText(/9 em 10 em até/)).not.toBeInTheDocument()
    expect(dentro.queryByText(/mediana/)).not.toBeInTheDocument()
    expect(medida(regiao, 'Primeira resposta').getByText(comTexto('meta 24 h'))).toBeInTheDocument()
    expect(medida(regiao, 'Resolução').getByText(comTexto('meta 120 h'))).toBeInTheDocument()
  })

  it('fila por estado fica na aba Equipe', async () => {
    const { dentro } = await porEstado({ chamadosPorEstado: { ABERTO: 3, EM_ATENDIMENTO: 6, AGUARDANDO_ALUNO: 2, RESOLVIDO: 4 }, maisAntigoDias: 9 })

    const barra = dentro.getByRole('img', { name: /^Barra empilhada/ })
    expect(dentro.getAllByRole('listitem').map((i) => i.textContent)).toEqual([
      'Aberto · 3 · 20 %',
      'Em atendimento · 6 · 40 %',
      'Aguardando aluno · 2 · 13,3 %',
      'Resolvido · 4 · 26,7 %',
    ])
    expect(dentro.getByText('Chamados abertos agora: 15')).toBeInTheDocument()
    expect(barra.getAttribute('aria-label')).toContain('Em atendimento: 6. Aguardando aluno: 2. Resolvido: 4. Total 15.')
  })

  it('fila por estado como tabela', async () => {
    const { dentro } = await porEstado({ chamadosPorEstado: { ABERTO: 3, EM_ATENDIMENTO: 6, AGUARDANDO_ALUNO: 2, RESOLVIDO: 4 }, maisAntigoDias: 9 })

    expect(dentro.getByRole('button', { name: 'Ver como tabela' })).toHaveAccessibleDescription(PorEstado)
    await userEvent.click(dentro.getByRole('button', { name: 'Ver como tabela' }))

    const tabela = dentro.getByRole('table', { name: PorEstado })
    expect(within(tabela).getAllByRole('columnheader').map((h) => h.textContent)).toEqual(['Item', 'Quantidade', 'Percentual'])
    expect(within(tabela).getAllByRole('row').slice(1).map((l) => within(l).getAllByRole('cell').map((c) => c.textContent))).toEqual([
      ['Aberto', '3', '20 %'],
      ['Em atendimento', '6', '40 %'],
      ['Aguardando aluno', '2', '13,3 %'],
      ['Resolvido', '4', '26,7 %'],
    ])
    expect(dentro.queryByRole('img')).not.toBeInTheDocument()
    expect(dentro.getByRole('button', { name: 'Ver como gráfico' })).toBeInTheDocument()
  })

  it('o mais antigo no singular e sem ele', async () => {
    const { dentro: um, unmount } = await porIdade({ chamadosPorEstado: { ...Zerada, ABERTO: 1 }, porIdade: { ...SemFila, ate1Dia: 1 }, maisAntigoDias: 1 })
    expect(um.getByText('O mais antigo espera há 1 dia')).toBeInTheDocument()
    unmount()

    const { dentro: varios, unmount: desmontar } = await porIdade({ chamadosPorEstado: { ...Zerada, ABERTO: 1 }, porIdade: { ...SemFila, maisDe7Dias: 1 }, maisAntigoDias: 9 })
    expect(varios.getByText('O mais antigo espera há 9 dias')).toBeInTheDocument()
    desmontar()

    const { dentro: sem } = await porIdade({ chamadosPorEstado: { ...Zerada, AGUARDANDO_ALUNO: 1 }, maisAntigoDias: null })
    expect(sem.queryByText(/O mais antigo/)).not.toBeInTheDocument()
    expect(sem.getByText('Nenhum chamado esperando a equipe.')).toBeInTheDocument()
  })

  it('nenhum chamado aberto', async () => {
    const { dentro } = await porEstado()

    expect(dentro.getByText('Nenhum chamado aberto agora.')).toBeInTheDocument()
    expect(dentro.queryByRole('img', { name: /^Barra empilhada/ })).not.toBeInTheDocument()
  })
})
