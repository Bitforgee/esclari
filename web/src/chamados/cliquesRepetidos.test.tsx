import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import type { Chamado } from '../chamado'
import { Confirmar } from '../Confirmar'
import { abrir, api, chamado, me } from '../test/util'

const atendente = me({ papeis: ['ATENDENTE'], matriculas: [] })
const daEquipe = (parcial: Partial<Chamado> = {}) => chamado({ solicitante: 'Ana', eventos: [], setores: [{ id: 5, nome: 'Financeiro' }], categorias: [{ id: 3, nome: 'Boleto' }], responsavel: null, ...parcial })

describe('um clique, um pedido', () => {
  it('Confirmar chama confirmar uma vez no duplo clique', async () => {
    const confirmar = vi.fn()
    render(<Confirmar aberto fechar={() => {}} titulo="Apagar?" botao="Apagar" confirmar={confirmar}>texto</Confirmar>)

    await userEvent.dblClick(screen.getByRole('button', { name: 'Apagar' }))

    expect(confirmar).toHaveBeenCalledTimes(1)
  })

  it('Confirmar pendente fica desabilitado e ocupado', () => {
    render(<Confirmar aberto fechar={() => {}} titulo="Apagar?" botao="Apagar" pendente confirmar={() => {}}>texto</Confirmar>)

    const botao = screen.getByRole('button', { name: /Apagando/ })
    expect(botao).toBeDisabled()
    expect(botao).toHaveAttribute('aria-busy', 'true')
  })

  it('duplo clique em Assumir manda um POST só', async () => {
    const chamadas = api({
      'GET /api/auth/me': () => [200, atendente],
      'GET /api/chamados/ESC-000001': () => [200, daEquipe({ acoes: ['assumir'] })],
      'POST /api/chamados/ESC-000001/assumir': async () => {
        await new Promise((r) => setTimeout(r, 50))
        return [200, daEquipe({ acoes: [], responsavel: 'Eu' })]
      },
    })
    abrir('/univag/chamados/ESC-000001')
    await userEvent.click((await screen.findAllByRole('button', { name: 'Assumir' }))[0])

    await userEvent.dblClick(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Assumir chamado' }))

    await screen.findByText(/Bruno|Eu/, undefined, { timeout: 2000 }).catch(() => undefined)
    expect(chamadas.filter((c) => c.metodo === 'POST')).toHaveLength(1)
  })

  it('o 429 mostra o aviso e libera o botão', async () => {
    api({
      'GET /api/auth/me': () => [200, atendente],
      'GET /api/chamados/ESC-000001': () => [200, daEquipe({ acoes: ['assumir'] })],
      'POST /api/chamados/ESC-000001/assumir': () => [429, { status: 429, detail: 'Muitas tentativas.' }],
    })
    abrir('/univag/chamados/ESC-000001')
    await userEvent.click((await screen.findAllByRole('button', { name: 'Assumir' }))[0])
    await userEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Assumir chamado' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Muitas ações seguidas. Aguarde um minuto e tente de novo.')
    expect(screen.getAllByRole('button', { name: 'Assumir' })[0]).toBeEnabled()
  })
})
