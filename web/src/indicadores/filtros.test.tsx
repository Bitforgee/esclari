import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { chamadasDeIndicadores, principalBase, prepararIndicadores, semCarregar } from '../test/indicadores'
import { abrir, detalheVazio } from '../test/util'

const Setores = [
  { id: 1, nome: 'Triagem' },
  { id: 2, nome: 'Financeiro' },
]
const Periodo = 'de=2026-11-01&ate=2026-11-15'
const Anterior = 'de=2026-10-17&ate=2026-10-31'
const doSetor = (consulta: string, id: number) => `${consulta}&setorId=${id}`
const semConversas = { ...principalBase, conversas: null, indicadorPrincipal: null, alunosAtivos: null, taxaAutoatendimento: null, taxaEscalonamento: null, taxaAbandono: null, taxaPerguntasSemArtigo: null }
const rotasDoSetor = (id: number) => ({
  [`GET /api/indicadores?${doSetor(Periodo, id)}`]: () => [200, semConversas] as [number, unknown],
  [`GET /api/indicadores?${doSetor(Anterior, id)}`]: () => [200, semConversas] as [number, unknown],
  [`GET /api/indicadores/detalhe?${doSetor(Periodo, id)}`]: () => [200, detalheVazio] as [number, unknown],
  [`GET /api/indicadores/detalhe?${doSetor(Anterior, id)}`]: () => [200, detalheVazio] as [number, unknown],
})
const urlsDeIndicadores = (chamadas: { url: string }[]) => chamadasDeIndicadores(chamadas).map((c) => c.url)

describe('filtro por setor', () => {
  afterEach(() => vi.useRealTimers())

  it('o campo Setor mostra Todos os setores e os setores de quem o gestor pode ver', async () => {
    const chamadas = prepararIndicadores({}, {}, { setores: Setores })
    abrir('/univag/indicadores')

    const campo = await screen.findByLabelText('Setor')
    expect(within(campo).getAllByRole('option').map((o) => o.textContent)).toEqual(['Todos os setores', 'Triagem', 'Financeiro'])
    expect(chamadas.map((c) => c.url)).toContain('/api/chamados/filtros?escopo=todos')
  })

  it('o atendente pede os setores da própria fila', async () => {
    const chamadas = prepararIndicadores({}, {}, { papeis: ['ATENDENTE'], setores: Setores })
    abrir('/univag/indicadores')

    await screen.findByLabelText('Setor')
    expect(chamadas.map((c) => c.url)).toContain('/api/chamados/filtros?escopo=fila')
    expect(chamadas.map((c) => c.url)).not.toContain('/api/chamados/filtros?escopo=todos')
  })

  it.each([
    ['um setor só', { setores: [Setores[0]] }],
    ['a lista falha', { rotas: { 'GET /api/chamados/filtros?escopo=todos': () => [500, { title: 'Erro', status: 500, detail: 'Falha.' }] as [number, unknown] } }],
  ])('o campo some quando há %s e o restante do painel funciona', async (_, opcoes) => {
    prepararIndicadores({}, {}, opcoes)
    abrir('/univag/indicadores')

    expect(await screen.findByText('Indicador principal', { selector: 'dt' })).toBeInTheDocument()
    expect(screen.queryByLabelText('Setor')).not.toBeInTheDocument()
  })

  it('escolher não consulta; Consultar gera as quatro leituras com setorId e põe setor na URL, mantendo a aba', async () => {
    const chamadas = prepararIndicadores({}, {}, { setores: Setores, rotas: rotasDoSetor(2) })
    const { roteador } = abrir('/univag/indicadores?aba=equipe')
    await screen.findByLabelText('Setor')
    await semCarregar()
    const antes = urlsDeIndicadores(chamadas).length

    await userEvent.selectOptions(screen.getByLabelText('Setor'), 'Financeiro')
    expect(urlsDeIndicadores(chamadas)).toHaveLength(antes)
    await userEvent.click(screen.getByRole('button', { name: 'Consultar' }))

    await waitFor(() => expect(urlsDeIndicadores(chamadas)).toEqual(expect.arrayContaining([
      `/api/indicadores?${doSetor(Periodo, 2)}`,
      `/api/indicadores/detalhe?${doSetor(Periodo, 2)}`,
      `/api/indicadores?${doSetor(Anterior, 2)}`,
      `/api/indicadores/detalhe?${doSetor(Anterior, 2)}`,
    ])))
    const busca = new URLSearchParams(roteador.state.location.search)
    expect([busca.get('setor'), busca.get('aba'), busca.get('de'), busca.get('ate')]).toEqual(['2', 'equipe', '2026-11-01', '2026-11-15'])
  })

  it('setor da URL vale na primeira leitura e escolher "Todos os setores" tira o setor da URL', async () => {
    const chamadas = prepararIndicadores({}, {}, { setores: Setores, rotas: rotasDoSetor(2) })
    const { roteador } = abrir('/univag/indicadores?setor=2')

    await screen.findByLabelText('Setor')
    await waitFor(() => expect(urlsDeIndicadores(chamadas)).toContain(`/api/indicadores?${doSetor(Periodo, 2)}`))
    expect(screen.getByLabelText('Setor')).toHaveValue('2')
    await userEvent.selectOptions(screen.getByLabelText('Setor'), 'Todos os setores')
    await userEvent.click(screen.getByRole('button', { name: 'Consultar' }))

    await waitFor(() => expect(new URLSearchParams(roteador.state.location.search).has('setor')).toBe(false))
  })

  it('setor inválido na URL é ignorado', async () => {
    const chamadas = prepararIndicadores({}, {}, { setores: Setores })
    abrir('/univag/indicadores?setor=abc')

    await screen.findByText('Indicador principal', { selector: 'dt' })
    expect(urlsDeIndicadores(chamadas).filter((u) => u.includes('setorId'))).toEqual([])
    expect(screen.getByLabelText('Setor')).toHaveValue('')
  })

  it('setor inexistente mostra a mensagem da API', async () => {
    prepararIndicadores({}, {}, {
      setores: Setores,
      rotas: { [`GET /api/indicadores?${doSetor(Periodo, 999)}`]: () => [400, { title: 'Dado inválido', status: 400, detail: 'Setor inexistente.' }] },
    })
    abrir('/univag/indicadores?setor=999')

    expect(await screen.findByText('Setor inexistente.')).toBeInTheDocument()
  })
})
