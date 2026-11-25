import { cleanup, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it } from 'vitest'
import { abrir, api, me } from '../test/util'

const MEUS = '/api/chamados?escopo=meus'
const item = (n: number, titulo: string, estado: string) => ({ numero: `ESC-${String(n).padStart(6, '0')}`, titulo, estado, criadoEm: '2026-11-02T12:00:00Z' })

const lista = [
  item(123, 'Emissão do Boleto', 'ABERTO'),
  item(124, 'Declaração de matrícula', 'EM_ATENDIMENTO'),
  item(125, 'Segunda via do boleto', 'AGUARDANDO_ALUNO'),
  item(126, 'Estágio supervisionado', 'RESOLVIDO'),
  item(127, 'Boleto de março', 'FECHADO'),
]

function tela(itens: unknown[] = lista, busca = '') {
  const chamadas = api({ 'GET /api/auth/me': () => [200, me()], [`GET ${MEUS}`]: () => [200, itens] })
  const montada = abrir('/univag/solicitacoes' + busca)
  return { chamadas, ...montada }
}

const numeros = () => within(screen.getByRole('main')).queryAllByRole('row').map((l) => l.textContent?.match(/ESC-\d{6}/)?.[0]).filter(Boolean)
const campo = () => screen.findByRole('searchbox', { name: 'Buscar por número ou título' })
const situacao = () => screen.getByLabelText('Situação')

describe('busca em Minhas solicitações', () => {
  afterEach(() => cleanup())

  it('mostra campo e seletor com as quatro opções', async () => {
    tela()

    await campo()

    const opcoes = within(situacao()).getAllByRole('option').map((o) => o.textContent)
    expect(opcoes).toEqual(['Todas', 'Em andamento', 'Aguardando você', 'Encerradas'])
    expect(await campo()).toHaveAttribute('placeholder', 'Buscar por número ou título')
  })

  it('sem solicitações só mostra o vazio de hoje, sem campo nem seletor', async () => {
    tela([])

    expect(await screen.findByText('Nenhuma solicitação')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Falar com o assistente' })).toBeInTheDocument()
    expect(screen.queryByRole('searchbox')).not.toBeInTheDocument()
    expect(screen.queryByLabelText('Situação')).not.toBeInTheDocument()
  })

  it('filtra por título sem maiúsculas nem acentos e por número, sem chamar a API de novo', async () => {
    const { chamadas } = tela()
    await userEvent.type(await campo(), 'BOLETO')

    await waitFor(() => expect(numeros()).toEqual(['ESC-000123', 'ESC-000125', 'ESC-000127']))
    await userEvent.clear(await campo())
    await userEvent.type(await campo(), 'declaracao de matricula')
    await waitFor(() => expect(numeros()).toEqual(['ESC-000124']))
    await userEvent.clear(await campo())
    await userEvent.type(await campo(), '  000126  ')
    await waitFor(() => expect(numeros()).toEqual(['ESC-000126']))

    expect(chamadas.filter((c) => c.url === MEUS)).toHaveLength(1)
  })

  it('a situação agrupa estados e combina com o texto', async () => {
    tela()
    await campo()

    await userEvent.selectOptions(situacao(), 'Em andamento')
    await waitFor(() => expect(numeros()).toEqual(['ESC-000123', 'ESC-000124']))
    await userEvent.selectOptions(situacao(), 'Aguardando você')
    await waitFor(() => expect(numeros()).toEqual(['ESC-000125']))
    await userEvent.selectOptions(situacao(), 'Encerradas')
    await waitFor(() => expect(numeros()).toEqual(['ESC-000126', 'ESC-000127']))
    await userEvent.type(await campo(), 'boleto')

    await waitFor(() => expect(numeros()).toEqual(['ESC-000127']))
  })

  it('sem resultado mostra a frase e "Limpar busca" volta a tudo', async () => {
    tela()
    await userEvent.type(await campo(), 'inexistente')
    await userEvent.selectOptions(situacao(), 'Encerradas')

    expect(await screen.findByText('Nenhuma solicitação encontrada.')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Limpar busca' }))

    await waitFor(() => expect(numeros()).toHaveLength(5))
    expect(await campo()).toHaveValue('')
    expect(situacao()).toHaveValue('')
  })

  it('o filtro vive na URL: abrir com ?q e ?situacao aplica, e valor inválido vira Todas', async () => {
    tela(lista, '?q=boleto&situacao=encerradas')

    await waitFor(() => expect(numeros()).toEqual(['ESC-000127']))
    expect(await campo()).toHaveValue('boleto')
    expect(situacao()).toHaveValue('encerradas')
    cleanup()

    tela(lista, '?situacao=qualquer')
    await waitFor(() => expect(numeros()).toHaveLength(5))
    expect(situacao()).toHaveValue('')
  })

  it('o filtro volta ao primeiro lote de 50 quando muda', async () => {
    const muitas = Array.from({ length: 120 }, (_, i) => item(i + 1, i % 2 ? 'Boleto' : 'Outro', 'ABERTO'))
    tela(muitas)
    await userEvent.click(await screen.findByRole('button', { name: 'Mostrar mais 50' }))
    await waitFor(() => expect(numeros()).toHaveLength(100))

    await userEvent.type(await campo(), 'boleto')

    await waitFor(() => expect(numeros()).toHaveLength(50))
    expect(screen.getByRole('button', { name: 'Mostrar mais 50' })).toBeInTheDocument()
  })
})
