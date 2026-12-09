import { screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { principalBase, prepararIndicadores, semCarregar } from '../test/indicadores'
import { abrir, detalheVazio } from '../test/util'
import type { Prazos } from './tipos'

const Principal = 'GET /api/indicadores?de=2026-11-01&ate=2026-11-15'
const Anterior = 'GET /api/indicadores?de=2026-10-17&ate=2026-10-31'
const desfechos = { resolvidas: 80, transferidas: 25, abandonadas: 10, encerradas: 0, semDesfecho: 5 }
const prazos = (p: Partial<Prazos>) => ({ prazos: { ...detalheVazio.prazos, ...p } })
const semConversas = { conversas: null, indicadorPrincipal: null, alunosAtivos: null, taxaAutoatendimento: null, taxaEscalonamento: null, taxaAbandono: null, taxaPerguntasSemArtigo: null }

const medidas = () => [...(document.querySelector('dl') as HTMLElement).querySelectorAll('dt')].map((d) => d.textContent)
const medida = (rotulo: string) => screen.getByText(rotulo, { selector: 'dt' }).parentElement as HTMLElement

describe('números-chave da Visão geral', () => {
  afterEach(() => vi.useRealTimers())

  it('os cinco cartões vêm na ordem da spec', async () => {
    prepararIndicadores({ desfechos })
    abrir('/univag/indicadores')

    await screen.findByText('Indicador principal', { selector: 'dt' })
    expect(medidas()).toEqual(['Indicador principal', 'Conversas', 'Chamados abertos agora', 'Em atraso agora', 'Chamados resolvidos'])
  })

  it('o indicador principal mostra 71,2 %, a variação contra o período anterior e a nota em uma frase', async () => {
    prepararIndicadores({ desfechos }, { indicadorPrincipal: 0.712 }, { rotas: { [Anterior]: () => [200, { ...principalBase, indicadorPrincipal: 0.67 }] } })
    abrir('/univag/indicadores')

    const cartao = within(await screen.findByText('Indicador principal', { selector: 'dt' }).then((d) => d.parentElement as HTMLElement))
    expect(await cartao.findByText('71,2 %')).toBeInTheDocument()
    expect(await cartao.findByText('▲ 4,2 pts · melhor')).toBeInTheDocument()
    expect(cartao.getByText('Resolvidas sem reabertura, sobre as conversas com desfecho.')).toBeInTheDocument()
  })

  it('conversas e chamados resolvidos trazem o número e o período anterior', async () => {
    prepararIndicadores({}, { conversas: 50, chamadosResolvidos: 20 }, { rotas: { [Anterior]: () => [200, { ...principalBase, conversas: 40, chamadosResolvidos: 25 }] } })
    abrir('/univag/indicadores')

    await screen.findByText('Indicador principal', { selector: 'dt' })
    expect(within(medida('Conversas')).getByText('50')).toBeInTheDocument()
    expect(await within(medida('Conversas')).findByText('Período anterior: 40')).toBeInTheDocument()
    expect(within(medida('Chamados resolvidos')).getByText('20')).toBeInTheDocument()
    expect(await within(medida('Chamados resolvidos')).findByText('Período anterior: 25')).toBeInTheDocument()
  })

  it('conversas e chamados resolvidos têm nota mesmo quando o período anterior não tem dados', async () => {
    prepararIndicadores({}, { conversas: 50, chamadosResolvidos: 20 })
    abrir('/univag/indicadores')

    await screen.findByText('Indicador principal', { selector: 'dt' })
    expect(within(medida('Conversas')).getByText('Conversas com o assistente no período.')).toBeInTheDocument()
    expect(within(medida('Chamados resolvidos')).getByText('Chamados resolvidos no período.')).toBeInTheDocument()
  })

  it('chamados abertos agora soma os estados do detalhe', async () => {
    prepararIndicadores({ chamadosPorEstado: { ABERTO: 2, EM_ATENDIMENTO: 1, AGUARDANDO_ALUNO: 1, RESOLVIDO: 0 } })
    abrir('/univag/indicadores')

    await screen.findByText('Indicador principal', { selector: 'dt' })
    await waitFor(() => expect(within(medida('Chamados abertos agora')).getByText('4')).toBeInTheDocument())
  })

  it.each([
    ['com filtro de setor', ['ADMINISTRADOR']],
    ['para o atendente', ['ATENDENTE']],
  ])('sem dados de conversas %s só aparecem três cartões', async (_, papeis) => {
    prepararIndicadores({}, semConversas, { papeis })
    abrir('/univag/indicadores')

    await screen.findByText('Chamados resolvidos', { selector: 'dt' })
    await semCarregar()
    expect(medidas()).toEqual(['Chamados abertos agora', 'Em atraso agora', 'Chamados resolvidos'])
  })
})

describe('em atraso agora', () => {
  afterEach(() => vi.useRealTimers())

  it('com 3 chamados mostra o ícone, o mais antigo e o link para a lista de atraso', async () => {
    prepararIndicadores(prazos({ emAtrasoAgora: 3, maisAntigoEmAtrasoDias: 5 }))
    abrir('/univag/indicadores')

    await screen.findByText('Indicador principal', { selector: 'dt' })
    await waitFor(() => expect(within(medida('Em atraso agora')).getByText('3')).toBeInTheDocument())
    const cartao = within(medida('Em atraso agora'))
    expect(cartao.getByText('O mais antigo está atrasado há 5 dias')).toBeInTheDocument()
    expect(cartao.getByRole('link', { name: 'Ver chamados em atraso' })).toHaveAttribute('href', '/univag/chamados?atraso=true')
    expect(medida('Em atraso agora').querySelector('svg[aria-hidden="true"]')).toBeInTheDocument()
    expect(cartao.queryByText('Nenhum chamado em atraso')).not.toBeInTheDocument()
  })

  it('o link leva o setor escolhido', async () => {
    prepararIndicadores(prazos({ emAtrasoAgora: 3, maisAntigoEmAtrasoDias: 5 }), semConversas, {
      setores: [{ id: 1, nome: 'Triagem' }, { id: 2, nome: 'Financeiro' }],
      rotas: {
        'GET /api/indicadores?de=2026-11-01&ate=2026-11-15&setorId=2': () => [200, { ...principalBase, ...semConversas }],
        'GET /api/indicadores/detalhe?de=2026-11-01&ate=2026-11-15&setorId=2': () => [200, { ...detalheVazio, ...prazos({ emAtrasoAgora: 3, maisAntigoEmAtrasoDias: 5 }) }],
      },
    })
    abrir('/univag/indicadores?setor=2')

    const link = await screen.findByRole('link', { name: 'Ver chamados em atraso' })
    expect(link).toHaveAttribute('href', '/univag/chamados?atraso=true&setor=2')
  })

  it('o atendente vai para a fila', async () => {
    prepararIndicadores(prazos({ emAtrasoAgora: 3, maisAntigoEmAtrasoDias: 5 }), semConversas, { papeis: ['ATENDENTE'] })
    abrir('/univag/indicadores')

    expect(await screen.findByRole('link', { name: 'Ver chamados em atraso' })).toHaveAttribute('href', '/univag/fila?atraso=true')
  })

  it('com 0 mostra "Nenhum chamado em atraso", sem ícone e sem link', async () => {
    prepararIndicadores(prazos({ emAtrasoAgora: 0, maisAntigoEmAtrasoDias: null }))
    abrir('/univag/indicadores')

    await screen.findByText('Indicador principal', { selector: 'dt' })
    await waitFor(() => expect(within(medida('Em atraso agora')).getByText('Nenhum chamado em atraso')).toBeInTheDocument())
    expect(within(medida('Em atraso agora')).getByText('0')).toBeInTheDocument()
    expect(within(medida('Em atraso agora')).queryByRole('link')).not.toBeInTheDocument()
    expect(medida('Em atraso agora').querySelector('svg')).not.toBeInTheDocument()
  })
})
