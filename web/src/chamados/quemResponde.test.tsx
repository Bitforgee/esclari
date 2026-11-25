import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import type { Chamado } from '../chamado'
import { abrir, api, chamado, me } from '../test/util'

const atendente = me({ papeis: ['ATENDENTE'], matriculas: [] })

function daEquipe(parcial: Partial<Chamado> = {}): Chamado {
  return chamado({ solicitante: 'Ana', eventos: [], setores: [{ id: 5, nome: 'Financeiro' }], categorias: [{ id: 3, nome: 'Boleto' }], responsavel: 'Bruno', estado: 'EM_ATENDIMENTO', ...parcial })
}

function detalhe(c: Chamado, rotas = {}) {
  const chamadas = api({ 'GET /api/auth/me': () => [200, atendente], 'GET /api/chamados/ESC-000001': () => [200, c], ...rotas })
  abrir('/univag/chamados/ESC-000001')
  return chamadas
}

describe('quem responde o chamado', () => {
  it('sem responder mostra o aviso, o Assumir e o formulário só de nota', async () => {
    detalhe(daEquipe({ acoes: ['nota', 'assumir'] }))

    expect(await screen.findByText('Assuma o chamado para responder.')).toBeInTheDocument()
    expect(screen.getByLabelText('Nota interna')).toBeInTheDocument()
    expect(screen.queryByLabelText('Aguardando aluno')).not.toBeInTheDocument()
    expect(screen.queryByText(/Anexos \(PDF/)).not.toBeInTheDocument()
    expect(screen.queryByRole('combobox', { name: 'Resposta pronta' })).not.toBeInTheDocument()
  })

  it('a nota sai como NOTA', async () => {
    const chamadas = detalhe(daEquipe({ acoes: ['nota', 'assumir'] }), { 'POST /api/chamados/ESC-000001/mensagens': () => [201, daEquipe({ acoes: ['nota', 'assumir'] })] })
    await userEvent.type(await screen.findByLabelText('Nota interna'), 'Combinei com o setor.')
    await userEvent.click(screen.getByRole('button', { name: 'Enviar' }))

    const envio = chamadas.find((c) => c.metodo === 'POST')!
    expect(envio.corpo.tipo).toBe('NOTA')
  })

  it('assumir recarrega e mostra o formulário completo', async () => {
    detalhe(daEquipe({ acoes: ['nota', 'assumir'] }), {
      'POST /api/chamados/ESC-000001/assumir': () => [200, daEquipe({ acoes: ['responder', 'nota', 'resolver'], responsavel: 'Eu' })],
    })
    await userEvent.click((await screen.findAllByRole('button', { name: 'Assumir' }))[0])
    await userEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Assumir chamado' }))

    expect(await screen.findByLabelText('Aguardando aluno')).toBeInTheDocument()
    expect(screen.queryByText('Assuma o chamado para responder.')).not.toBeInTheDocument()
  })

  it('com responder o formulário é o completo e sem aviso', async () => {
    detalhe(daEquipe({ acoes: ['responder', 'nota', 'assumir'] }))

    expect(await screen.findByLabelText('Aguardando aluno')).toBeInTheDocument()
    expect(screen.queryByText('Assuma o chamado para responder.')).not.toBeInTheDocument()
  })

  it('o 403 mostra o detail', async () => {
    detalhe(daEquipe({ acoes: ['responder', 'nota'] }), { 'POST /api/chamados/ESC-000001/mensagens': () => [403, { title: 'Proibido', detail: 'Assuma o chamado para responder.' }] })
    await userEvent.type(await screen.findByLabelText('Responder'), 'Oi')
    await userEvent.click(screen.getByRole('button', { name: 'Enviar' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Assuma o chamado para responder.')
  })
})
