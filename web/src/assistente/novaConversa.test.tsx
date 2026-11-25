import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { abrir, api, me, type Rota } from '../test/util'

const responde: Rota = () => [201, { conversaId: 7, resposta: { tipo: 'pergunta', texto: 'É do semestre atual?' } }]
const encerra: Rota = () => [200, { desfecho: 'ENCERRADA_PELO_ALUNO' }]

function assistente(rotas: Record<string, Rota> = {}, papeis = ['ALUNO']) {
  const chamadas = api({ 'GET /api/auth/me': () => [200, me({ papeis })], ...rotas })
  abrir('/univag/assistente')
  return chamadas
}

async function enviar(texto = 'preciso do boleto') {
  await userEvent.type(await screen.findByLabelText('Mensagem'), texto)
  await userEvent.click(screen.getByRole('button', { name: 'Enviar' }))
  await screen.findByText('É do semestre atual?')
}

const botoes = () => screen.queryAllByRole('button', { name: 'Nova conversa' })
const tecla = (init: KeyboardEventInit) => fireEvent.keyDown(window, init)

describe('nova conversa', () => {
  afterEach(() => cleanup())

  it('o botão só aparece com mensagens', async () => {
    assistente({ 'POST /api/conversas': responde })
    await screen.findByLabelText('Mensagem')
    expect(botoes()).toHaveLength(0)

    await enviar()

    expect(botoes()).toHaveLength(1)
  })

  it('conversa em andamento pede confirmação; "Voltar à conversa" mantém tudo', async () => {
    assistente({ 'POST /api/conversas': responde })
    await enviar()

    await userEvent.click(botoes()[0])
    const dialogo = within(await screen.findByRole('dialog', { name: 'Começar uma nova conversa?' }))
    expect(dialogo.getByText('A conversa atual não poderá ser retomada aqui.')).toBeInTheDocument()
    await userEvent.click(dialogo.getByRole('button', { name: 'Voltar à conversa' }))

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(screen.getByText('É do semestre atual?')).toBeInTheDocument()
  })

  it('confirmar volta às boas-vindas e o próximo envio abre outra conversa', async () => {
    const chamadas = assistente({ 'POST /api/conversas': responde })
    await enviar()

    await userEvent.click(botoes()[0])
    await userEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Nova conversa' }))

    expect(await screen.findByText('Atendimento ao estudante · Univag')).toBeInTheDocument()
    expect(screen.queryByText('É do semestre atual?')).not.toBeInTheDocument()
    expect(screen.getByLabelText('Mensagem')).toHaveValue('')
    await waitFor(() => expect(screen.getByLabelText('Mensagem')).toHaveFocus())
    await enviar('outra dúvida')
    expect(chamadas.filter((c) => c.metodo === 'POST').map((c) => c.url)).toEqual(['/api/conversas', '/api/conversas'])
  })

  it('conversa encerrada mostra o botão abaixo do aviso e recomeça sem diálogo nem chamada', async () => {
    const chamadas = assistente({ 'POST /api/conversas': responde, 'POST /api/conversas/7/encerrar': encerra })
    await enviar()
    await userEvent.click(screen.getByRole('button', { name: 'Encerrar conversa' }))
    await userEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Encerrar conversa' }))
    await screen.findByText('Conversa encerrada.')
    expect(botoes()).toHaveLength(2)
    const antes = chamadas.filter((c) => c.metodo !== 'GET').length

    await userEvent.click(botoes()[1])

    expect(await screen.findByText('Atendimento ao estudante · Univag')).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(chamadas.filter((c) => c.metodo !== 'GET')).toHaveLength(antes)
    expect(screen.getByLabelText('Mensagem')).toBeInTheDocument()
  })

  it('"Assistente" no menu recomeça uma conversa terminada e mantém a em andamento', async () => {
    assistente({ 'POST /api/conversas': responde, 'POST /api/conversas/7/encerrar': encerra })
    await enviar()
    const menu = () => screen.getAllByRole('link', { name: 'Assistente' })[0]

    await userEvent.click(menu())
    expect(screen.getByText('É do semestre atual?')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Encerrar conversa' }))
    await userEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Encerrar conversa' }))
    await screen.findByText('Conversa encerrada.')
    await userEvent.click(menu())

    expect(await screen.findByText('Atendimento ao estudante · Univag')).toBeInTheDocument()
  })

  it('resposta de um envio pendente não aparece na conversa nova', async () => {
    let liberar: (v: [number, unknown]) => void = () => {}
    assistente({ 'POST /api/conversas': () => new Promise<[number, unknown]>((r) => (liberar = r)) })
    await userEvent.type(await screen.findByLabelText('Mensagem'), 'preciso do boleto')
    await userEvent.click(screen.getByRole('button', { name: 'Enviar' }))
    await screen.findByText('digitando…')
    await userEvent.click(botoes()[0])

    tecla({ key: 'x' })
    liberar([201, { conversaId: 7, resposta: { tipo: 'pergunta', texto: 'É do semestre atual?' } }])

    await new Promise((r) => setTimeout(r, 30))
    expect(screen.queryByText('É do semestre atual?')).not.toBeInTheDocument()
    expect(screen.queryByText('digitando…')).not.toBeInTheDocument()
  })

  it('Ctrl+Shift+O na tela do assistente com conversa em andamento abre o diálogo', async () => {
    assistente({ 'POST /api/conversas': responde })
    await enviar()

    tecla({ key: 'O', ctrlKey: true, shiftKey: true })

    expect(await screen.findByRole('dialog', { name: 'Começar uma nova conversa?' })).toBeInTheDocument()
  })

  it('Ctrl+Shift+O de outra tela leva ao assistente', async () => {
    api({ 'GET /api/auth/me': () => [200, me()], 'GET /api/instituicoes/univag': () => [200, { nome: 'Univag' }] })
    abrir('/univag/conta')
    await screen.findAllByText('Ana')

    tecla({ key: 'o', ctrlKey: true, shiftKey: true })

    expect(await screen.findByLabelText('Mensagem')).toBeInTheDocument()
  })

  it('"/" fora de campo foca a mensagem sem escrever a barra; dentro de campo é texto', async () => {
    assistente()
    const campo = await screen.findByLabelText('Mensagem')
    expect(campo).not.toHaveFocus()

    await userEvent.keyboard('/')

    expect(campo).toHaveFocus()
    expect(campo).toHaveValue('')
    await userEvent.keyboard('a/b')
    expect(campo).toHaveValue('a/b')
  })
})

describe('atalhos de teclado', () => {
  afterEach(() => cleanup())

  it('Ctrl+/ mostra a lista conforme as permissões e Esc fecha', async () => {
    assistente()
    await screen.findByLabelText('Mensagem')

    tecla({ key: '/', ctrlKey: true })

    const dialogo = within(await screen.findByRole('dialog', { name: 'Atalhos de teclado' }))
    expect(dialogo.getAllByRole('listitem').map((li) => li.querySelector('span')?.textContent)).toEqual([
      'Enviar a mensagem', 'Nova linha na mensagem', 'Nova conversa', 'Ir para o campo de mensagem', 'Fechar a janela ou o visualizador', 'Mostrar os atalhos de teclado', 'Abrir ou fechar o menu lateral',
    ])
    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })

  it('o gestor vê Ctrl+S e não vê os atalhos do chat', async () => {
    api({ 'GET /api/auth/me': () => [200, me({ papeis: ['ADMINISTRADOR'], matriculas: [] })] })
    abrir('/univag/conta')
    await screen.findAllByText('Ana')

    tecla({ key: '/', ctrlKey: true })

    const dialogo = within(await screen.findByRole('dialog', { name: 'Atalhos de teclado' }))
    const itens = dialogo.getAllByRole('listitem').map((li) => li.querySelector('span')?.textContent)
    expect(itens).toContain('Salvar o fluxo, no editor de fluxos')
    expect(itens).not.toContain('Nova conversa')
  })
})

describe('fotos na conversa', () => {
  afterEach(() => cleanup())

  const duas = [{ id: 41, nome: 'boleto.png', tipo: 'image/png', tamanho: 2048 }, { id: 42, nome: 'extrato.jpg', tipo: 'image/jpeg', tamanho: 4096 }]

  async function comFotos() {
    assistente({
      'POST /api/conversas': responde,
      'GET /api/conversas/7': () => [200, { mensagens: [{ autor: 'ALUNO', texto: 'x', anexos: duas }, { autor: 'ASSISTENTE', anexos: [] }] }],
    })
    await userEvent.type(await screen.findByLabelText('Mensagem'), 'veja')
    await userEvent.upload(document.querySelector<HTMLInputElement>('input[type="file"]')!, [new File(['a'], 'boleto.png', { type: 'image/png' }), new File(['b'], 'extrato.jpg', { type: 'image/jpeg' })])
    await userEvent.click(screen.getByRole('button', { name: 'Enviar' }))
    return screen.findByRole('button', { name: 'Ver imagem boleto.png' })
  }

  it('abre no visualizador, anda com as setas sem passar das pontas e devolve o foco ao fechar', async () => {
    const miniatura = await comFotos()

    await userEvent.click(miniatura)
    const dialogo = within(await screen.findByRole('dialog'))
    expect(dialogo.getByText('1 de 2')).toBeInTheDocument()
    expect(dialogo.getByRole('img', { name: 'boleto.png' })).toHaveAttribute('src', '/api/conversas/anexos/41')
    expect(dialogo.getByRole('link', { name: 'Baixar' })).toHaveAttribute('download', 'boleto.png')
    expect(dialogo.getByRole('button', { name: 'Imagem anterior' })).toBeDisabled()

    fireEvent.keyDown(window, { key: 'ArrowRight' })
    expect(await dialogo.findByText('2 de 2')).toBeInTheDocument()
    fireEvent.keyDown(window, { key: 'ArrowRight' })
    expect(dialogo.getByText('2 de 2')).toBeInTheDocument()
    expect(dialogo.getByRole('button', { name: 'Próxima imagem' })).toBeDisabled()
    await userEvent.keyboard('{Escape}')

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    await waitFor(() => expect(screen.getByRole('button', { name: 'Ver imagem boleto.png' })).toHaveFocus())
  })

  it('miniatura que não carrega vira o link de hoje', async () => {
    const miniatura = await comFotos()

    fireEvent.error(within(miniatura).getByRole('img'))

    expect(await screen.findByRole('link', { name: 'boleto.png' })).toHaveAttribute('href', '/api/conversas/anexos/41')
  })

  it('cartão de foto mostra a miniatura e libera a URL ao remover', async () => {
    const criar = vi.fn(() => 'blob:foto')
    const revogar = vi.fn()
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: criar, revokeObjectURL: revogar }))
    assistente()
    await screen.findByLabelText('Mensagem')

    await userEvent.upload(document.querySelector<HTMLInputElement>('input[type="file"]')!, new File(['a'], 'boleto.png', { type: 'image/png' }))

    const lista = within(screen.getByRole('list', { name: 'Arquivos escolhidos' }))
    expect(await lista.findByRole('img', { name: 'boleto.png' })).toHaveAttribute('src', 'blob:foto')
    await userEvent.click(screen.getByRole('button', { name: 'Remover boleto.png' }))
    expect(revogar).toHaveBeenCalledWith('blob:foto')
  })
})
