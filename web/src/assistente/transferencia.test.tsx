import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { abrir, api, chamado, comTexto, me, type Rota } from '../test/util'

function emConversa(rotas: Record<string, Rota> = {}, quem = me()) {
  return api({
    'GET /api/auth/me': () => [200, quem],
    'POST /api/conversas': () => [201, { conversaId: 7, resposta: { tipo: 'sem_base', texto: 'Não encontrei.' } }],
    ...rotas,
  })
}

async function transferirConversa() {
  await userEvent.type(await screen.findByLabelText('Mensagem'), 'preciso do boleto')
  await userEvent.click(screen.getByRole('button', { name: /Enviar/ }))
  await screen.findByText('Não encontrei.')
  await userEvent.click(screen.getByRole('button', { name: /Falar com atendente/ }))
  await userEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Falar com atendente' }))
}

const transferido: Rota = () => [201, { numero: 'ESC-000001', estado: 'ABERTO', setor: 'Financeiro' }]

describe('transferência', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('duplo clique em Falar com atendente transfere uma vez só', async () => {
    const chamadas = emConversa({ 'POST /api/atendimento-direto': transferido, 'GET /api/chamados/ESC-000001': () => [200, chamado()] })
    abrir('/univag/assistente')

    await userEvent.click(await screen.findByRole('button', { name: /Falar com atendente/ }))
    const dialogo = await screen.findByRole('dialog')
    await userEvent.type(within(dialogo).getByLabelText('Descreva seu pedido'), 'Quero trancar o curso')
    await userEvent.dblClick(within(dialogo).getByRole('button', { name: 'Falar com atendente' }))

    await screen.findByText(comTexto('Sua solicitação ESC-000001 foi para Financeiro'))
    expect(chamadas.filter((c) => c.url === '/api/atendimento-direto')).toHaveLength(1)
  })

  it('pede escolha da matrícula', async () => {
    const duas = me({
      matriculas: [
        { id: 1, numero: '2000567890', curso: 'ADS', semestre: 3, situacao: 'ATIVA' },
        { id: 2, numero: '2000567891', curso: 'Direito', semestre: 1, situacao: 'ATIVA' },
        { id: 3, numero: '2000567892', curso: 'Medicina', semestre: 1, situacao: 'INATIVA' },
      ],
    })
    const chamadas = emConversa({ 'POST /api/atendimento-direto': transferido, 'GET /api/chamados/ESC-000001': () => [200, chamado()] }, duas)
    abrir('/univag/assistente')

    await userEvent.click(await screen.findByRole('button', { name: /Falar com atendente/ }))
    const dialogo = await screen.findByRole('dialog')
    const opcoes = within(within(dialogo).getByLabelText('Matrícula')).getAllByRole('option').map((o) => o.textContent)
    expect(opcoes).toEqual(['Escolha a matrícula', '2000567890 — ADS', '2000567891 — Direito'])
    await userEvent.type(within(dialogo).getByLabelText('Descreva seu pedido'), 'Quero trancar o curso')
    expect(within(dialogo).getByRole('button', { name: 'Falar com atendente' })).toBeDisabled()

    await userEvent.selectOptions(within(dialogo).getByLabelText('Matrícula'), '2')
    await userEvent.click(within(dialogo).getByRole('button', { name: 'Falar com atendente' }))

    await screen.findByText(comTexto('Sua solicitação ESC-000001 foi para Financeiro'))
    expect(chamadas.find((c) => c.url === '/api/atendimento-direto')?.corpo).toEqual({ descricao: 'Quero trancar o curso', matriculaId: 2 })
  })

  it('transferido mostra protocolo e respostas', async () => {
    const chamadas = emConversa({
      'POST /api/conversas/7/transferir': transferido,
      'GET /api/chamados/ESC-000001': () => [
        200,
        chamado({
          mensagens: [
            { id: 1, tipo: 'PUBLICA', texto: 'Olá! Vou reemitir seu boleto.', autor: 'Carla', doAluno: false, criadaEm: '2026-11-02T12:10:00Z' },
            { id: 2, tipo: 'PUBLICA', texto: 'Obrigada!', autor: 'Ana', doAluno: true, criadaEm: '2026-11-02T12:11:00Z' },
          ],
        }),
      ],
    })
    abrir('/univag/assistente')

    await transferirConversa()

    expect(await screen.findByText(comTexto('Sua solicitação ESC-000001 foi para Financeiro'))).toBeInTheDocument()
    expect(await screen.findByText('Olá! Vou reemitir seu boleto.')).toBeInTheDocument()
    expect(screen.getByText('Obrigada!')).toBeInTheDocument()
    expect(screen.getByText('preciso do boleto')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Ver solicitação' })).toHaveAttribute('href', '/univag/chamados/ESC-000001')
    expect(chamadas.find((c) => c.url === '/api/conversas/7/transferir')?.corpo).toEqual({})
  })

  it('atualiza chamado a cada 15 s', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] })
    const chamadas = emConversa({ 'POST /api/conversas/7/transferir': transferido, 'GET /api/chamados/ESC-000001': () => [200, chamado()] })
    abrir('/univag/assistente')
    await transferirConversa()
    await screen.findByText(comTexto('Sua solicitação ESC-000001 foi para Financeiro'))
    const leituras = () => chamadas.filter((c) => c.metodo === 'GET' && c.url === '/api/chamados/ESC-000001').length
    await waitFor(() => expect(leituras()).toBe(1))

    await vi.advanceTimersByTimeAsync(14_900)
    expect(leituras()).toBe(1)
    await vi.advanceTimersByTimeAsync(100)
    expect(leituras()).toBe(2)
    await vi.advanceTimersByTimeAsync(15_000)
    expect(leituras()).toBe(3)
  })
})

const trancamento = { id: 7, nome: 'Trancamento', padrao: false }
const financeiro = { id: 8, nome: 'Financeiro', padrao: false }
const semAssunto = { id: 1, nome: 'Não classificado', padrao: true }
const destino = 'GET /api/conversas/7/destino'
const emDuvida: Record<string, Rota> = {
  [destino]: () => [200, { lideranca: false, opcoes: [trancamento, financeiro, semAssunto] }],
  [`${destino}?categoriaId=7`]: () => [200, { lideranca: false, opcoes: [trancamento, financeiro, semAssunto] }],
  [`${destino}?categoriaId=8`]: () => [200, { lideranca: true, opcoes: [trancamento, financeiro, semAssunto] }],
  [`${destino}?categoriaId=1`]: () => [200, { lideranca: false, opcoes: [trancamento, financeiro, semAssunto] }],
}

async function abrirDialogo() {
  await userEvent.type(await screen.findByLabelText('Mensagem'), 'preciso do boleto')
  await userEvent.click(screen.getByRole('button', { name: /Enviar/ }))
  await screen.findByText('Não encontrei.')
  await userEvent.click(screen.getByRole('button', { name: /Falar com atendente/ }))
  return within(await screen.findByRole('dialog'))
}

describe('confirmação do assunto', () => {
  it('com opções pergunta o assunto sem nenhuma marcada e com o botão desativado', async () => {
    emConversa(emDuvida)
    abrir('/univag/assistente')
    const dialogo = await abrirDialogo()

    const grupo = within(await dialogo.findByRole('group', { name: 'Sobre o que é seu pedido?' }))
    const radios = grupo.getAllByRole('radio')
    expect(radios.map((r) => r.closest('label')!.textContent)).toEqual(['Trancamento', 'Financeiro', 'Outro assunto'])
    radios.forEach((r) => expect(r).not.toBeChecked())
    expect(dialogo.queryByText('Não classificado')).not.toBeInTheDocument()
    expect(dialogo.getByRole('button', { name: 'Falar com atendente' })).toBeDisabled()
  })

  it('a escolha refaz o destino, troca o rótulo e vai no pedido', async () => {
    const chamadas = emConversa({ ...emDuvida, 'POST /api/conversas/7/transferir': transferido, 'GET /api/chamados/ESC-000001': () => [200, chamado()] })
    abrir('/univag/assistente')
    const dialogo = await abrirDialogo()

    await userEvent.click(await dialogo.findByText('Financeiro'))

    const enviar = await dialogo.findByRole('button', { name: 'Enviar à liderança' })
    expect(chamadas.some((c) => c.url === '/api/conversas/7/destino?categoriaId=8')).toBe(true)
    expect(dialogo.getByRole('radio', { name: 'Financeiro' })).toBeChecked()
    await waitFor(() => expect(enviar).toBeEnabled())
    await userEvent.click(enviar)

    await screen.findByText(comTexto('Sua solicitação ESC-000001 foi para Financeiro'))
    expect(chamadas.find((c) => c.url === '/api/conversas/7/transferir')?.corpo).toEqual({ categoriaId: 8 })
  })

  it('400 no assunto recarrega as opções e mostra a mensagem', async () => {
    let opcoes = [trancamento, financeiro, semAssunto]
    const recusa = 'Escolha o assunto do seu pedido.'
    const chamadas = emConversa({
      ...emDuvida,
      [destino]: () => [200, { lideranca: false, opcoes }],
      'POST /api/conversas/7/transferir': () => {
        opcoes = [trancamento, semAssunto]
        return [400, { detail: recusa, errors: { categoriaId: [recusa] } }]
      },
    })
    abrir('/univag/assistente')
    let dialogo = await abrirDialogo()
    await userEvent.click(await dialogo.findByText('Financeiro'))
    const enviar = await dialogo.findByRole('button', { name: 'Enviar à liderança' })
    await waitFor(() => expect(enviar).toBeEnabled())

    await userEvent.click(enviar)

    dialogo = within(await screen.findByRole('dialog'))
    expect(await dialogo.findByText(recusa)).toBeInTheDocument()
    await waitFor(() => expect(dialogo.queryByRole('radio', { name: 'Financeiro' })).not.toBeInTheDocument())
    expect(dialogo.getByRole('radio', { name: 'Trancamento' })).not.toBeChecked()
    expect(dialogo.getByRole('button', { name: 'Falar com atendente' })).toBeDisabled()
    expect(chamadas.filter((c) => c.url === '/api/conversas/7/destino').length).toBeGreaterThanOrEqual(2)
  })

  it('sem opções o diálogo é o de hoje', async () => {
    emConversa({ [destino]: () => [200, { lideranca: false, opcoes: [] }] })
    abrir('/univag/assistente')
    const dialogo = await abrirDialogo()

    await waitFor(() => expect(dialogo.getByRole('button', { name: 'Falar com atendente' })).toBeEnabled())
    expect(dialogo.queryByRole('radio')).not.toBeInTheDocument()
    expect(dialogo.queryByText('Sobre o que é seu pedido?')).not.toBeInTheDocument()
    expect(dialogo.getByText('Sua conversa será enviada a um atendente da instituição, que responde por aqui.')).toBeInTheDocument()
  })
})
