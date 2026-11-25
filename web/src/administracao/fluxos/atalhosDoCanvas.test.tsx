import { act, cleanup, fireEvent, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it } from 'vitest'
import { abrir, api, me, type Rota } from '../../test/util'
import { Atalhos } from './acoesDoCanvas'

const admin = me({ papeis: ['ADMINISTRADOR'], matriculas: [] })
const etapa = (destino: string, setorId: number | null = null, prazoHoras: number | null = null) => ({ destino, setorId, prazoHoras, x: null, y: null })
const cinco = Array.from({ length: 5 }, () => etapa('SETOR', 2, 24))
const listas: Record<string, unknown[]> = {
  setores: [
    { id: 1, nome: 'Triagem', ativo: true },
    { id: 2, nome: 'Financeiro', ativo: true },
  ],
  categorias: [
    { id: 7, nome: 'Notas', ativa: true, padrao: false },
    { id: 9, nome: 'Boletos', ativa: true, padrao: false },
  ],
  cursos: [{ id: 4, nome: 'ADS', setorCoordenacaoId: 2 }],
  fluxos: [
    { id: 7, categoriaId: 9, cursoId: null, semestre: null, rascunho: null, vigente: { numero: 1, etapas: [etapa('SETOR', 2, 24), etapa('COORDENACAO_CURSO')] } },
    { id: 8, categoriaId: 7, cursoId: null, semestre: null, rascunho: { numero: 1, etapas: cinco }, vigente: null },
  ],
  'respostas-prontas': [],
}

function cadastros(rotas: Record<string, Rota> = {}) {
  const leituras = Object.fromEntries(Object.entries(listas).map(([k, v]) => [`GET /api/admin/${k}`, (() => [200, v]) as Rota]))
  api({ 'GET /api/auth/me': () => [200, admin], ...leituras, ...rotas })
  abrir('/univag/cadastros')
}

async function noCanvas(nome: string) {
  await userEvent.click(await screen.findByRole('tab', { name: 'Fluxos' }))
  await userEvent.click(await within(screen.getByRole('tabpanel', { name: 'Fluxos' })).findByRole('button', { name: nome }))
  const editor = within(await screen.findByRole('region', { name: 'Editar: Fluxos' }))
  await userEvent.click(editor.getByRole('tab', { name: 'Canvas' }))
  await screen.findByLabelText('Início')
}

const tecla = (key: string, alvo: Element | Window = window) => fireEvent.keyDown(alvo, { key })

describe('atalhos do canvas', () => {
  afterEach(() => cleanup())

  it('"?" e o botão Atalhos abrem a lista, com Ctrl/Cmd+S', async () => {
    cadastros()
    await noCanvas('Boletos')

    tecla('?')
    const dialogo = within(await screen.findByRole('dialog', { name: 'Atalhos do canvas' }))
    for (const atalho of Atalhos) expect(dialogo.getByText(atalho.descricao)).toBeInTheDocument()
    expect(dialogo.getByText('Salvar rascunho')).toBeInTheDocument()
    await userEvent.keyboard('{Escape}')
    await userEvent.click(screen.getByRole('button', { name: 'Atalhos' }))

    expect(await screen.findByRole('dialog', { name: 'Atalhos do canvas' })).toBeInTheDocument()
  })

  it('anuncia as teclas nos botões', async () => {
    cadastros()
    await noCanvas('Boletos')

    expect(screen.getByRole('button', { name: 'Adicionar etapa' })).toHaveAttribute('aria-keyshortcuts', 'N')
    expect(screen.getByRole('button', { name: 'Enquadrar o fluxo' })).toHaveAttribute('aria-keyshortcuts', '1')
  })

  it('"N" abre o menu de destinos, e com 5 etapas não abre', async () => {
    cadastros()
    await noCanvas('Boletos')

    tecla('n')
    expect(await screen.findByText('Para onde o chamado vai depois?')).toBeInTheDocument()
    cleanup()

    cadastros()
    await noCanvas('Notas')
    const evento = fireEvent.keyDown(window, { key: 'n' })

    expect(evento).toBe(true)
    expect(screen.queryByText('Para onde o chamado vai depois?')).not.toBeInTheDocument()
  })

  it('Delete com etapa selecionada pede a confirmação de hoje e remove', async () => {
    cadastros()
    await noCanvas('Boletos')
    const etapa1 = screen.getByLabelText('Etapa 1: Setor Financeiro (24 h)')
    act(() => etapa1.focus())
    await userEvent.keyboard('{Enter}')

    tecla('Delete')

    const dialogo = within(await screen.findByRole('dialog', { name: 'Remover a etapa?' }))
    await userEvent.click(dialogo.getByRole('button', { name: 'Remover' }))
    expect(screen.queryByLabelText('Etapa 1: Setor Financeiro (24 h)')).not.toBeInTheDocument()
  })

  it('digitar num campo não dispara atalho, e com diálogo aberto também não', async () => {
    cadastros()
    await noCanvas('Boletos')
    const etapa1 = screen.getByLabelText('Etapa 1: Setor Financeiro (24 h)')
    act(() => etapa1.focus())
    await userEvent.keyboard('{Enter}')
    const prazo = await screen.findByLabelText(/Prazo/)

    expect(fireEvent.keyDown(prazo, { key: '1' })).toBe(true)
    expect(fireEvent.keyDown(prazo, { key: 'Backspace' })).toBe(true)
    expect(fireEvent.keyDown(window, { key: '1' })).toBe(false)
    tecla('?')
    await screen.findByRole('dialog', { name: 'Atalhos do canvas' })

    expect(fireEvent.keyDown(window, { key: 'Delete' })).toBe(true)
  })

  it('Ctrl ou Cmd com a tecla não dispara (Ctrl+S segue só salvando)', async () => {
    cadastros()
    await noCanvas('Boletos')

    expect(fireEvent.keyDown(window, { key: '1', ctrlKey: true })).toBe(true)
    expect(fireEvent.keyDown(window, { key: 'n', metaKey: true })).toBe(true)
  })
})
