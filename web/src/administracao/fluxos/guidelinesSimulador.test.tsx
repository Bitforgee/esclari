import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { abrir, api, me, type Rota } from '../../test/util'
import type { Destino } from '../comum'

const admin = me({ papeis: ['ADMINISTRADOR'], matriculas: [] })
const etapa = (destino: string, setorId: number | null) => ({ destino: destino as Destino, setorId, prazoHoras: null })
const listas: Record<string, unknown[]> = {
  setores: [{ id: 2, nome: 'Financeiro', triagem: false, ativo: true }],
  categorias: [{ id: 6, nome: 'Provas', ativa: true, padrao: false }],
  cursos: [{ id: 4, nome: 'ADS', setorCoordenacaoId: 2 }],
  fluxos: [
    { id: 6, categoriaId: 6, vigente: { numero: 1, caminhos: [{ padrao: false, condicoes: [{ atributo: 'TURNO', valores: ['NOTURNO'] }], etapas: [etapa('SETOR', 2)] }, { padrao: true, condicoes: [], etapas: [etapa('SETOR', 2)] }] }, rascunho: null },
    { id: 9, categoriaId: 6, vigente: null, rascunho: null },
  ],
  'respostas-prontas': [],
}
const resultado = { etapas: [{ ordem: 1, destino: 'SETOR', setor: 'Financeiro', situacao: 'RESOLVIDA', motivo: null }], inicial: 'Financeiro', caminho: { ordem: 1, padrao: false } }

async function simulador(simular: Rota = () => [200, resultado], fluxo = 6) {
  const leituras = Object.fromEntries(Object.entries(listas).map(([k, v]) => [`GET /api/admin/${k}`, (() => [200, v]) as Rota]))
  const chamadas = api({ 'GET /api/auth/me': () => [200, admin], ...leituras, [`POST /api/admin/fluxos/${fluxo}/simular`]: simular })
  abrir('/univag/cadastros/fluxos/' + fluxo)
  const editor = within(await screen.findByRole('region', { name: 'Editar: Fluxos' }))
  return { editor, chamadas, simular: () => editor.getByRole('button', { name: /^Simul/ }) }
}

const simulacoes = (chamadas: { metodo: string; corpo: any }[]) => chamadas.filter((c) => c.metodo === 'POST')

describe('Simulador anunciado', () => {
  it('C29 o resultado aparece numa região aria-live polite que já existia antes da resposta', async () => {
    const { editor, simular } = await simulador()
    const secao = editor.getByRole('region', { name: 'Simulação' })
    const regiao = secao.querySelector('[aria-live="polite"]')
    expect(regiao).not.toBeNull()
    expect(regiao).toBeEmptyDOMElement()

    await userEvent.selectOptions(editor.getByLabelText('Curso do aluno'), '4')
    await userEvent.selectOptions(editor.getByLabelText('Semestre do aluno'), '3')
    await userEvent.click(simular())

    expect(await editor.findByText('O chamado abre em Financeiro.')).toBeInTheDocument()
    expect(secao.querySelector('[aria-live="polite"]')).toBe(regiao)
    expect(regiao).toHaveTextContent('O chamado abre em Financeiro.')
    expect(regiao).toHaveTextContent('Setor fixo: Financeiro')
  })
})

describe('Simulador sem curso e semestre', () => {
  it('C33 Simular fica habilitado e o clique mostra a dica sem chamar a API', async () => {
    const { editor, chamadas, simular } = await simulador()
    expect(simular()).toBeEnabled()
    expect(editor.queryByText('Escolha o curso e o semestre.')).not.toBeInTheDocument()

    await userEvent.click(simular())
    expect(editor.getByText('Escolha o curso e o semestre.')).toBeInTheDocument()
    expect(simulacoes(chamadas)).toHaveLength(0)

    await userEvent.selectOptions(editor.getByLabelText('Curso do aluno'), '4')
    await userEvent.click(simular())
    expect(editor.getByText('Escolha o curso e o semestre.')).toBeInTheDocument()
    expect(simulacoes(chamadas)).toHaveLength(0)
  })

  it('C33 com curso e semestre a dica some e o botão só desabilita durante a requisição', async () => {
    let liberar: (r: [number, unknown]) => void = () => {}
    const { editor, chamadas, simular } = await simulador(() => new Promise((r) => (liberar = r)))
    await userEvent.click(simular())
    await userEvent.selectOptions(editor.getByLabelText('Curso do aluno'), '4')
    await userEvent.selectOptions(editor.getByLabelText('Semestre do aluno'), '3')
    expect(editor.queryByText('Escolha o curso e o semestre.')).not.toBeInTheDocument()

    await userEvent.click(simular())
    await waitFor(() => expect(simular()).toBeDisabled())
    expect(simulacoes(chamadas)).toHaveLength(1)
    liberar([200, resultado])
    await waitFor(() => expect(simular()).toBeEnabled())
    expect(await editor.findByText('O chamado abre em Financeiro.')).toBeInTheDocument()
  })
})

describe('Simulador sem versão a simular', () => {
  it('C33 Simular fica desabilitado quando o fluxo não tem versão vigente nem rascunho e não chama a API', async () => {
    const { editor, chamadas, simular } = await simulador(undefined, 9)
    await waitFor(() => expect(simular()).toBeDisabled())
    await userEvent.selectOptions(editor.getByLabelText('Curso do aluno'), '4')
    await userEvent.selectOptions(editor.getByLabelText('Semestre do aluno'), '3')
    expect(simular()).toBeDisabled()
    await userEvent.click(simular())
    expect(simulacoes(chamadas)).toHaveLength(0)
    expect(editor.queryByText('Escolha o curso e o semestre.')).not.toBeInTheDocument()
  })

  it('C33 com versão vigente o mesmo botão volta a ficar habilitado', async () => {
    const { simular } = await simulador()
    expect(simular()).toBeEnabled()
  })
})

describe('Simulador com turno e modalidade', () => {
  it('turno e modalidade são opcionais e o resultado diz qual caminho vale', async () => {
    const { editor, chamadas, simular } = await simulador()

    await userEvent.selectOptions(editor.getByLabelText('Curso do aluno'), '4')
    await userEvent.selectOptions(editor.getByLabelText('Semestre do aluno'), '3')
    await userEvent.click(simular())
    expect(await editor.findByText('Vale o caminho 1: Se turno é Noturno')).toBeInTheDocument()
    expect(simulacoes(chamadas)[0].corpo).toEqual({ versao: 'VIGENTE', cursoId: 4, semestre: 3, turno: null, modalidade: null })

    await userEvent.selectOptions(editor.getByLabelText('Turno do aluno (opcional)'), 'Noturno')
    await userEvent.selectOptions(editor.getByLabelText('Modalidade do aluno (opcional)'), 'EAD')
    await userEvent.click(simular())
    await waitFor(() => expect(simulacoes(chamadas)).toHaveLength(2))
    expect(simulacoes(chamadas)[1].corpo).toEqual({ versao: 'VIGENTE', cursoId: 4, semestre: 3, turno: 'NOTURNO', modalidade: 'EAD' })
  })

  it('o caminho padrão aparece como Para os demais alunos', async () => {
    const { editor, simular } = await simulador(() => [200, { ...resultado, caminho: { ordem: 2, padrao: true } }])

    await userEvent.selectOptions(editor.getByLabelText('Curso do aluno'), '4')
    await userEvent.selectOptions(editor.getByLabelText('Semestre do aluno'), '3')
    await userEvent.click(simular())

    expect(await editor.findByText('Vale o caminho Para os demais alunos')).toBeInTheDocument()
  })
})
