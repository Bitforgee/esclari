import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { prepararIndicadores, principalBase, semCarregar } from '../test/indicadores'
import { abrir, detalheVazio } from '../test/util'

const Detalhe = 'GET /api/indicadores/detalhe?de=2026-11-01&ate=2026-11-15'
const Ranking = { porConversas: null, porChamados: [{ categoria: 'Boleto', total: 3 }] }
const Pendente = () => new Promise<[number, unknown]>(() => {})
const Falha = (): [number, unknown] => [500, { status: 500, detail: 'Falha.' }]
const titulos = ['Chamados abertos e resolvidos por dia', 'Desfechos das conversas', 'Prazos da equipe', 'Chamados por dia e hora', 'Categorias com mais chamados']

describe('estados da tela', () => {
  afterEach(() => vi.useRealTimers())

  it('mostra esqueletos no lugar dos cartões enquanto carrega', async () => {
    prepararIndicadores({}, {}, { rotas: { 'GET /api/indicadores?de=2026-11-01&ate=2026-11-15': Pendente } })
    abrir('/univag/indicadores')

    await vi.waitFor(() => expect(document.querySelectorAll('[data-esqueleto]').length).toBeGreaterThan(0))
    expect(screen.getByRole('status', { name: 'Carregando' })).toBeInTheDocument()
    expect(screen.queryByText('Indicador principal', { selector: 'dt' })).not.toBeInTheDocument()
  })

  it('com o detalhe carregando, os números do período aparecem e os gráficos são esqueletos', async () => {
    prepararIndicadores({}, { principaisCategorias: Ranking }, { rotas: { [Detalhe]: Pendente } })
    abrir('/univag/indicadores')

    expect(await screen.findByText('Indicador principal', { selector: 'dt' })).toBeInTheDocument()
    expect(document.querySelectorAll('[data-esqueleto]').length).toBeGreaterThan(0)
    for (const titulo of ['Chamados abertos e resolvidos por dia', 'Prazos da equipe']) expect(screen.queryByRole('region', { name: titulo }), titulo).not.toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Categorias com mais chamados' })).toBeInTheDocument()
  })

  it('com 500 só no detalhe mostra um único alerta e mantém o indicador principal e o ranking', async () => {
    prepararIndicadores({}, { principaisCategorias: Ranking }, { rotas: { [Detalhe]: Falha } })
    abrir('/univag/indicadores')

    await waitFor(() => expect(screen.getAllByRole('alert')).toHaveLength(1))
    const alerta = screen.getByRole('alert')
    expect(alerta).toHaveTextContent('Não foi possível carregar os gráficos. Verifique sua conexão.')
    expect(within(alerta.parentElement as HTMLElement).getByRole('button', { name: 'Tentar de novo' })).toBeInTheDocument()
    expect(screen.getByText('Indicador principal', { selector: 'dt' })).toBeInTheDocument()
    expect(within(screen.getByRole('region', { name: 'Categorias com mais chamados' })).getByText('Boleto')).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Prazos da equipe' })).not.toBeInTheDocument()
  })

  it('Tentar de novo busca o detalhe outra vez e traz os gráficos', async () => {
    let vez = 0
    prepararIndicadores({}, {}, { rotas: { [Detalhe]: () => (vez++ === 0 ? Falha() : [200, detalheVazio]) } })
    abrir('/univag/indicadores')

    await userEvent.click(await screen.findByRole('button', { name: 'Tentar de novo' }))

    expect(await screen.findByRole('region', { name: 'Prazos da equipe' })).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('com semDados mostra a frase e só a situação de agora', async () => {
    prepararIndicadores({ chamadosPorEstado: { ABERTO: 3, EM_ATENDIMENTO: 1, AGUARDANDO_ALUNO: 0, RESOLVIDO: 0 }, porIdade: { ate1Dia: 1, de2a3Dias: 2, de4a7Dias: 1, maisDe7Dias: 0 }, maisAntigoDias: 6, prazos: { ...detalheVazio.prazos, emAtrasoAgora: 2, maisAntigoEmAtrasoDias: 4 } }, { semDados: true })
    abrir('/univag/indicadores')

    expect(await screen.findByText('Sem atendimentos neste período.')).toBeInTheDocument()
    await semCarregar()
    expect(await screen.findByRole('region', { name: 'Chamados esperando a equipe, por idade' })).toBeInTheDocument()
    expect([...(document.querySelector('dl') as HTMLElement).querySelectorAll('dt')].map((d) => d.textContent)).toEqual(['Chamados abertos agora', 'Em atraso agora'])
    expect(within(screen.getByText('Chamados abertos agora', { selector: 'dt' }).parentElement as HTMLElement).getByText('4')).toBeInTheDocument()
    expect(within(screen.getByText('Em atraso agora', { selector: 'dt' }).parentElement as HTMLElement).getByText('2')).toBeInTheDocument()
    for (const titulo of titulos) expect(screen.queryByRole('region', { name: titulo }), titulo).not.toBeInTheDocument()
    expect(screen.queryByText('Autoatendimento')).not.toBeInTheDocument()
    expect(screen.queryByText('Indicador principal')).not.toBeInTheDocument()
  })

  it.each(['assistente', 'equipe'])('com semDados a aba %s mostra só a frase', async (aba) => {
    prepararIndicadores({}, { semDados: true })
    abrir(`/univag/indicadores?aba=${aba}`)

    expect(await screen.findByText('Sem atendimentos neste período.')).toBeInTheDocument()
    expect(screen.queryByText('Autoatendimento')).not.toBeInTheDocument()
    expect(screen.queryByText('Roteamento correto')).not.toBeInTheDocument()
  })

  it('na aba Assistente, com setor escolhido e sem atendimentos, vale o aviso do setor', async () => {
    prepararIndicadores({}, {}, {
      setores: [{ id: 1, nome: 'Triagem' }, { id: 2, nome: 'Financeiro' }],
      rotas: {
        'GET /api/indicadores?de=2026-11-01&ate=2026-11-15&setorId=2': () => [200, { ...principalBase, semDados: true }],
        'GET /api/indicadores/detalhe?de=2026-11-01&ate=2026-11-15&setorId=2': () => [200, detalheVazio],
      },
    })
    abrir('/univag/indicadores?aba=assistente&setor=2')

    expect(await screen.findByText('As conversas com o assistente não têm setor. Escolha "Todos os setores" para ver esta seção.')).toBeInTheDocument()
    expect(screen.queryByText('Sem atendimentos neste período.')).not.toBeInTheDocument()
  })

  it('erro em /api/indicadores mostra o aviso com Tentar de novo e nenhum cartão', async () => {
    prepararIndicadores({}, {}, { rotas: { 'GET /api/indicadores?de=2026-11-01&ate=2026-11-15': Falha } })
    abrir('/univag/indicadores')

    expect(await screen.findByText(/Não foi possível carregar os indicadores/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Tentar de novo' })).toBeInTheDocument()
    expect(screen.queryByText('Indicador principal', { selector: 'dt' })).not.toBeInTheDocument()
  })
})
