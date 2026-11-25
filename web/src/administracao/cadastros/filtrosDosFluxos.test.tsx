import { cleanup, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it } from 'vitest'
import { abrir, api, me, type Rota } from '../../test/util'

const admin = me({ papeis: ['ADMINISTRADOR'], matriculas: [] })
const etapa = (destino: string, setorId: number | null = null) => ({ destino, setorId, prazoHoras: null, x: null, y: null })
const versao = (publicadaEm: string | null) => ({ numero: 1, publicadaEm, etapas: [etapa('SETOR', 2)] })
const listas: Record<string, unknown[]> = {
  setores: [
    { id: 1, nome: 'Triagem', ativo: true },
    { id: 2, nome: 'Financeiro', ativo: true },
  ],
  categorias: [
    { id: 7, nome: 'Notas', ativa: true, padrao: false },
    { id: 8, nome: 'Matrícula', ativa: true, padrao: false },
    { id: 9, nome: 'Boletos', ativa: true, padrao: false },
  ],
  cursos: [],
  fluxos: [
    { id: 1, categoriaId: 7, cursoId: null, semestre: null, vigente: versao('2026-11-05T15:00:00Z'), rascunho: null },
    { id: 2, categoriaId: 8, cursoId: null, semestre: null, vigente: null, rascunho: versao(null) },
    { id: 3, categoriaId: 9, cursoId: null, semestre: null, vigente: versao('2026-11-20T15:00:00Z'), rascunho: versao(null) },
    { id: 4, categoriaId: 8, cursoId: null, semestre: null, vigente: null, rascunho: null },
  ],
  'respostas-prontas': [],
}

function cadastros(extra = '', rotas: Record<string, Rota> = {}) {
  const leituras = Object.fromEntries(Object.entries(listas).map(([k, v]) => [`GET /api/admin/${k}`, (() => [200, v]) as Rota]))
  api({ 'GET /api/auth/me': () => [200, admin], ...leituras, ...rotas })
  return abrir('/univag/cadastros?aba=fluxos' + extra)
}

const painel = () => within(screen.getByRole('tabpanel', { name: 'Fluxos' }))
const nomes = () => painel().queryAllByRole('row').slice(1).map((l) => l.querySelector('button')?.textContent)
const situacao = () => painel().getByLabelText('Situação') as HTMLSelectElement
const ordem = () => painel().getByLabelText('Ordenar') as HTMLSelectElement

describe('lista de fluxos: situação, ordem e data', () => {
  afterEach(() => cleanup())

  it('mostra os dois seletores só na aba Fluxos', async () => {
    cadastros()

    await waitFor(() => expect(nomes()).toHaveLength(4))

    expect(within(situacao()).getAllByRole('option').map((o) => o.textContent)).toEqual(['Todas', 'Publicados', 'Com rascunho', 'Sem versão'])
    expect(within(ordem()).getAllByRole('option').map((o) => o.textContent)).toEqual(['Categoria (A-Z)', 'Publicados por último primeiro'])
    await userEvent.click(screen.getByRole('tab', { name: 'Setores' }))
    expect(within(screen.getByRole('tabpanel', { name: 'Setores' })).queryByLabelText('Situação')).not.toBeInTheDocument()
  })

  it('ordena por categoria por padrão', async () => {
    cadastros()

    await waitFor(() => expect(nomes()).toEqual(['Boletos', 'Matrícula', 'Matrícula', 'Notas']))
  })

  it('cada situação filtra e grava a URL', async () => {
    const montada = cadastros()
    await waitFor(() => expect(nomes()).toHaveLength(4))

    await userEvent.selectOptions(situacao(), 'Publicados')
    await waitFor(() => expect(nomes()).toEqual(['Notas']))
    expect(montada.roteador.state.location.search).toContain('situacao=publicado')
    await userEvent.selectOptions(situacao(), 'Com rascunho')
    await waitFor(() => expect(nomes()).toEqual(['Boletos', 'Matrícula']))
    await userEvent.selectOptions(situacao(), 'Sem versão')
    await waitFor(() => expect(nomes()).toEqual(['Matrícula']))
    await userEvent.selectOptions(situacao(), 'Todas')
    await waitFor(() => expect(nomes()).toHaveLength(4))
    expect(montada.roteador.state.location.search).not.toContain('situacao')
  })

  it('"Publicados por último primeiro" põe a vigente mais nova na frente e sem vigente no fim', async () => {
    const montada = cadastros()
    await waitFor(() => expect(nomes()).toHaveLength(4))

    await userEvent.selectOptions(ordem(), 'Publicados por último primeiro')

    await waitFor(() => expect(nomes()).toEqual(['Boletos', 'Notas', 'Matrícula', 'Matrícula']))
    expect(montada.roteador.state.location.search).toContain('ordem=recentes')
  })

  it('mostra "Publicado em" só nos fluxos com vigente', async () => {
    cadastros()

    await waitFor(() => expect(nomes()).toHaveLength(4))

    const linhas = painel().getAllByRole('row').slice(1)
    expect(linhas[0]).toHaveTextContent('Publicado em 20/11/2026')
    expect(linhas[1]).not.toHaveTextContent('Publicado em')
  })

  it('abrir a URL com os três valores aplica busca, situação e ordem; valores inválidos são ignorados', async () => {
    cadastros('&q=mat&situacao=rascunho&ordem=recentes')
    await waitFor(() => expect(nomes()).toEqual(['Matrícula']))
    expect(situacao()).toHaveValue('rascunho')
    expect(ordem()).toHaveValue('recentes')
    cleanup()

    cadastros('&situacao=qualquer&ordem=qualquer')
    await waitFor(() => expect(nomes()).toHaveLength(4))
    expect(situacao()).toHaveValue('')
    expect(ordem()).toHaveValue('categoria')
  })

  it('sem resultado mostra a frase e "Limpar filtros" apaga busca e situação', async () => {
    const montada = cadastros('&q=notas&situacao=rascunho')

    expect(await screen.findByText('Nenhum fluxo nesta situação')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Limpar filtros' }))

    await waitFor(() => expect(nomes()).toHaveLength(4))
    expect(montada.roteador.state.location.search).not.toMatch(/situacao|q=/)
  })

  it('voltar do editor devolve a lista com a mesma busca, situação e ordem', async () => {
    const montada = cadastros('&situacao=publicado&ordem=recentes')
    await waitFor(() => expect(nomes()).toEqual(['Notas']))

    await userEvent.click(painel().getByRole('button', { name: 'Notas' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Voltar' }))

    await waitFor(() => expect(nomes()).toEqual(['Notas']))
    expect(montada.roteador.state.location.search).toContain('situacao=publicado')
    expect(montada.roteador.state.location.search).toContain('ordem=recentes')
  })
})
