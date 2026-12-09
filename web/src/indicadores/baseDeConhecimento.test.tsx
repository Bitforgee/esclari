import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { prepararIndicadores } from '../test/indicadores'
import { abrir, validadeVazia, type Rota } from '../test/util'

const Aviso = 'Situação de hoje. O período e o setor não mudam esta seção.'
const Validade = '/api/conhecimento/validade'

function servir(validade: Rota, papeis = ['ADMINISTRADOR'], opcoes: { setores?: { id: number; nome: string }[] } = {}) {
  return prepararIndicadores({}, {}, { papeis, ...opcoes, rotas: { [`GET ${Validade}`]: validade } })
}

const resumo = { artigos: { vigentes: 8, venceEm30Dias: 2, vencidos: 1 }, documentos: { vigentes: 4, venceEm30Dias: 0, vencidos: 0 } }

const painel = async () => within(await screen.findByRole('tabpanel'))

async function numeros() {
  const aba = await painel()
  const medida = async (rotulo: string) => (await aba.findByText(rotulo, { selector: 'dt' })).parentElement!
  const valor = async (rotulo: string) => (await medida(rotulo)).querySelector('dd > span')?.textContent
  return { aba, medida, valor }
}

describe('base de conhecimento no painel', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('aba Conhecimento com o aviso, os totais e os links', async () => {
    servir(() => [200, resumo])
    abrir('/univag/indicadores?aba=conhecimento')

    const { aba, medida, valor } = await numeros()
    expect(aba.getByText(Aviso)).toBeInTheDocument()
    expect(await valor('Vigentes')).toBe('12')
    expect(await valor('Vencem em 30 dias')).toBe('2')
    expect(await valor('Vencidos')).toBe('1')
    expect(await medida('Vigentes')).toHaveTextContent('12')
    expect(await medida('Vigentes')).toHaveTextContent('8 artigos e 4 documentos')
    expect(await medida('Vencem em 30 dias')).toHaveTextContent('2')
    expect(await medida('Vencidos')).toHaveTextContent('1')
    expect(await medida('Vencidos')).toHaveTextContent('1 artigo e 0 documentos')
    expect(aba.getByRole('link', { name: 'Ver vencidos' })).toHaveAttribute('href', '/univag/artigos?validade=vencidos')
    expect(aba.getByRole('link', { name: 'Ver documentos vencidos' })).toHaveAttribute('href', '/univag/documentos?validade=vencidos')
  })

  it('uma barra 100% para artigos e outra para documentos', async () => {
    servir(() => [200, resumo])
    abrir('/univag/indicadores?aba=conhecimento')

    const { aba } = await numeros()

    const artigos = within(await screen.findByRole('region', { name: 'Artigos' }))
    expect(artigos.getByText('Total: 11')).toBeInTheDocument()
    expect(artigos.getAllByRole('listitem').map((i) => i.textContent)).toEqual([
      'Vigentes · 8 · 72,7 %',
      'Vencem em 30 dias · 2 · 18,2 %',
      'Vencidos · 1 · 9,1 %',
    ])
    expect(artigos.getByRole('img').getAttribute('aria-label')).toBe('Barra empilhada de artigos por validade. Vigentes: 8. Vencem em 30 dias: 2. Vencidos: 1. Total 11.')
    const documentos = within(aba.getByRole('region', { name: 'Documentos' }))
    expect(documentos.getByText('Total: 4')).toBeInTheDocument()
    expect(documentos.getAllByRole('listitem').map((i) => i.textContent)).toEqual([
      'Vigentes · 4 · 100 %',
      'Vencem em 30 dias · 0 · 0 %',
      'Vencidos · 0 · 0 %',
    ])
    expect(documentos.getByRole('img').getAttribute('aria-label')).toBe('Barra empilhada de documentos por validade. Vigentes: 4. Vencem em 30 dias: 0. Vencidos: 0. Total 4.')
    for (const nome of ['Artigos', 'Documentos']) {
      const larguras = [...screen.getByRole('region', { name: nome }).querySelectorAll<HTMLElement>('[data-segmento]')].map((s) => parseFloat(s.style.width))
      expect(larguras.reduce((a, b) => a + b, 0), nome).toBeCloseTo(100, 5)
    }
  })

  it('o período e o setor não mudam os números nem o pedido da validade', async () => {
    const chamadas = servir(() => [200, resumo], ['ADMINISTRADOR'], { setores: [{ id: 1, nome: 'Triagem' }, { id: 2, nome: 'Financeiro' }] })
    abrir('/univag/indicadores?aba=conhecimento&de=2026-11-01&ate=2026-11-10&setor=2')

    const { aba, valor } = await numeros()

    expect(aba.getByText(Aviso)).toBeInTheDocument()
    expect(await valor('Vigentes')).toBe('12')
    expect(await valor('Vencem em 30 dias')).toBe('2')
    expect(await valor('Vencidos')).toBe('1')
    const pedidos = chamadas.filter((c) => c.url.includes('conhecimento')).map((c) => c.url)
    expect(pedidos.length).toBeGreaterThan(0)
    expect(pedidos.every((u) => u === Validade)).toBe(true)
  })

  it('a Visão geral não traz a base de conhecimento nem consulta a validade', async () => {
    const chamadas = servir(() => [200, resumo])
    abrir('/univag/indicadores')

    await screen.findByText('Indicador principal', { selector: 'dt' })

    expect(screen.queryByText(Aviso)).not.toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Artigos' })).not.toBeInTheDocument()
    expect(chamadas.map((c) => c.url)).not.toContain(Validade)
  })

  it('quem não gerencia o conhecimento não vê a aba e cai na Visão geral', async () => {
    const chamadas = servir(() => [200, resumo], ['ATENDENTE'])
    abrir('/univag/indicadores?aba=conhecimento')

    await screen.findByRole('tablist')

    expect(screen.queryByRole('tab', { name: 'Conhecimento' })).not.toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Visão geral' })).toHaveAttribute('aria-selected', 'true')
    expect(screen.queryByText(Aviso)).not.toBeInTheDocument()
    expect(chamadas.map((c) => c.url)).not.toContain(Validade)
  })

  it('vazio', async () => {
    servir(() => [200, validadeVazia])
    abrir('/univag/indicadores?aba=conhecimento')

    const aba = await painel()

    expect(await aba.findByText('Nenhum conteúdo publicado ainda')).toBeInTheDocument()
    expect(aba.getByText(Aviso)).toBeInTheDocument()
    expect(aba.queryByRole('region')).toBeNull()
    expect(aba.queryByText('Vigentes')).toBeNull()
    expect(aba.queryByRole('link')).toBeNull()
    expect(screen.getByRole('tabpanel')).not.toHaveTextContent(/\d/)
  })

  it('erro sem esconder o painel', async () => {
    let falhar = true
    servir(() => (falhar ? [500, { title: 'Erro', status: 500, detail: 'Erro interno.' }] : [200, resumo]))
    abrir('/univag/indicadores?aba=conhecimento')

    const aba = await painel()
    expect(await aba.findByText(/Não foi possível carregar a validade da base de conhecimento/)).toBeInTheDocument()
    expect(screen.getByRole('tablist')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Consultar' })).toBeInTheDocument()

    falhar = false
    await userEvent.click(aba.getByRole('button', { name: 'Tentar de novo' }))
    expect(await aba.findByText('Vigentes', { selector: 'dt' })).toBeInTheDocument()
  })

  it('o erro da validade não atrapalha as outras abas', async () => {
    servir(() => [500, { title: 'Erro', status: 500, detail: 'Erro interno.' }])
    abrir('/univag/indicadores?aba=conhecimento')
    await within(await screen.findByRole('tabpanel')).findByText(/Não foi possível carregar a validade da base de conhecimento/)

    await userEvent.click(screen.getByRole('tab', { name: 'Visão geral' }))

    expect(await screen.findByText('Indicador principal', { selector: 'dt' })).toBeInTheDocument()
    expect(screen.queryByText(/Não foi possível carregar a validade/)).not.toBeInTheDocument()
  })

  it('carregando', async () => {
    let responder!: () => void
    servir(() => new Promise((r) => (responder = () => r([200, resumo]))))
    abrir('/univag/indicadores?aba=conhecimento')

    const aba = await painel()
    const status = await aba.findByRole('status', { name: 'Carregando' })
    expect(status.querySelectorAll('[data-slot="skeleton"]')).toHaveLength(3)
    expect(aba.queryByText('Vigentes')).toBeNull()
    expect(screen.getByRole('tabpanel')).not.toHaveTextContent(/\d/)

    responder()
    expect(await aba.findByText('Vigentes', { selector: 'dt' })).toBeInTheDocument()
    expect(aba.queryByRole('status')).toBeNull()
  })
})
