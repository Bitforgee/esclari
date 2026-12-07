import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { abrir, api, me, type Rota } from '../../test/util'
import type { Destino } from '../comum'

const admin = me({ papeis: ['ADMINISTRADOR'], matriculas: [] })
const etapa = (destino: string, setorId: number | null = null, prazoHoras: number | null = null) => ({ destino: destino as Destino, setorId, prazoHoras })
const versao = (numero: number, etapas: unknown[]) => ({ numero, caminhos: [{ padrao: true, condicoes: [], etapas }] })
const listas: Record<string, unknown[]> = {
  setores: [
    { id: 1, nome: 'Triagem', triagem: true, ativo: true },
    { id: 2, nome: 'Financeiro', triagem: false, ativo: true },
  ],
  categorias: [
    { id: 6, nome: 'Provas', ativa: true, padrao: false },
    { id: 7, nome: 'Notas', ativa: true, padrao: false },
    { id: 9, nome: 'Boletos', ativa: true, padrao: false },
  ],
  cursos: [{ id: 4, nome: 'ADS', setorCoordenacaoId: 2 }],
  fluxos: [
    { id: 6, categoriaId: 6, vigente: versao(1, [etapa('SETOR', 2)]), rascunho: versao(2, [etapa('COORDENACAO_CURSO')]) },
    { id: 7, categoriaId: 9, rascunho: null, vigente: versao(1, [etapa('LIDERANCA_SEMESTRE'), etapa('COORDENACAO_CURSO', null, 48)]) },
    { id: 10, categoriaId: 9, vigente: null, rascunho: versao(1, [etapa('SETOR', 2), etapa('COORDENACAO_CURSO', null, 48), etapa('LIDERANCA_SEMESTRE')]) },
    { id: 8, categoriaId: 7, vigente: null, rascunho: versao(1, [etapa('SETOR', 2, 24), etapa('COORDENACAO_CURSO')]) },
  ],
  'respostas-prontas': [],
}

function montar(rotas: Record<string, Rota> = {}) {
  const leituras = Object.fromEntries(Object.entries(listas).map(([k, v]) => [`GET /api/admin/${k}`, (() => [200, v]) as Rota]))
  return api({ 'GET /api/auth/me': () => [200, admin], ...leituras, ...rotas })
}

const gravadas = (chamadas: { metodo: string; url: string; corpo: any }[]) => chamadas.filter((c) => c.metodo !== 'GET').map((c) => [c.metodo, c.url])
const editor = async () => within(await screen.findByRole('region', { name: 'Editar: Fluxos' }))
async function abrirPainel() {
  await userEvent.click((await editor()).getByRole('button', { name: /^Caminho 1:/ }))
  return within(await screen.findByRole('dialog', { name: 'Caminho 1' }))
}

describe('descartar rascunho do fluxo', () => {
  it('C19 abre Confirmar e só chama o DELETE depois do botão Descartar rascunho', async () => {
    const chamadas = montar({ 'DELETE /api/admin/fluxos/6/rascunho': () => [204, undefined] })
    abrir('/univag/cadastros/fluxos/6')
    const e = await editor()
    await userEvent.click(e.getByRole('button', { name: 'Mais' }))
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Descartar rascunho' }))

    const dialogo = within(await screen.findByRole('dialog'))
    expect(dialogo.getByRole('button', { name: 'Descartar rascunho' })).toBeInTheDocument()
    expect(gravadas(chamadas)).toEqual([])

    await userEvent.click(dialogo.getByRole('button', { name: 'Descartar rascunho' }))
    await waitFor(() => expect(gravadas(chamadas)).toEqual([['DELETE', '/api/admin/fluxos/6/rascunho']]))
  })

  it('C19 recusar a confirmação não chama o DELETE e mantém o editor', async () => {
    const chamadas = montar({ 'DELETE /api/admin/fluxos/6/rascunho': () => [204, undefined] })
    abrir('/univag/cadastros/fluxos/6')
    const e = await editor()
    await userEvent.click(e.getByRole('button', { name: 'Mais' }))
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Descartar rascunho' }))
    await userEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Voltar' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(gravadas(chamadas)).toEqual([])
    expect(screen.getByRole('region', { name: 'Editar: Fluxos' })).toBeInTheDocument()
  })
})

describe('remover etapa na lista', () => {
  it('C20 remove direto, sem confirmação, e renumera as etapas', async () => {
    montar()
    abrir('/univag/cadastros/fluxos/10')
    const painel = await abrirPainel()

    await userEvent.click(painel.getByRole('button', { name: 'Ações da etapa 2' }))
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Remover etapa' }))

    await waitFor(() => expect(screen.queryByRole('menu')).not.toBeInTheDocument())
    expect(screen.getAllByRole('dialog')).toHaveLength(1)
    expect(painel.getByLabelText('Destino da etapa 2')).toHaveValue('LIDERANCA_SEMESTRE')
    expect(painel.queryByLabelText('Destino da etapa 3')).not.toBeInTheDocument()
  })

  it('C20 a única etapa do caminho não se remove', async () => {
    montar()
    abrir('/univag/cadastros/fluxos/6')
    const painel = await abrirPainel()
    await userEvent.click(painel.getByRole('button', { name: 'Ações da etapa 1' }))

    expect(await screen.findByRole('menuitem', { name: 'Remover etapa' })).toHaveAttribute('aria-disabled', 'true')
  })
})

describe('placeholder do prazo da etapa', () => {
  it('C15 a lista de etapas dá um exemplo que termina em reticências', async () => {
    montar()
    abrir('/univag/cadastros/fluxos/10')
    const painel = await abrirPainel()
    await userEvent.selectOptions(painel.getByLabelText('Prazo da etapa 1'), 'Personalizado…')
    const prazo = painel.getByLabelText('Prazo da etapa 1 (horas)')
    expect(prazo.getAttribute('placeholder')).toMatch(/^Ex\.: .+…$/)
  })
})
