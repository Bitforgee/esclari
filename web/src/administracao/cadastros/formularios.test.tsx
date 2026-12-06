import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { afterEach, describe, expect, it } from 'vitest'
import { abrir, api, me } from '../../test/util'
import type { Aba, Listas } from '../LinhasDosCadastros'
import { CamposDaAba, type Ficha } from './FormulariosDeCadastro'

const dados: Listas = {
  setores: [
    { id: 1, nome: 'Triagem', ativo: true, cursoId: null, semestre: null },
    { id: 2, nome: 'Financeiro', ativo: true, cursoId: null, semestre: null },
  ],
  categorias: [{ id: 7, nome: 'Notas', ativa: true, padrao: false }],
  cursos: [{ id: 4, nome: 'ADS', setorCoordenacaoId: 2 }],
  fluxos: [],
  prontas: [],
} as unknown as Listas

function Formulario({ aba, inicial, erros = {} }: { aba: Aba; inicial: Ficha; erros?: Record<string, string> }) {
  const [editando, setEditando] = useState<Ficha | undefined>(inicial)
  const Campos = CamposDaAba[aba]
  return (
    <>
      <Campos editando={editando!} setEditando={setEditando} dados={dados} erros={erros} />
      <output data-testid="ficha">{JSON.stringify(editando)}</output>
    </>
  )
}

const ficha = () => JSON.parse(screen.getByTestId('ficha').textContent!)
const opcoes = (rotulo: string) => Array.from((screen.getByLabelText(rotulo) as HTMLSelectElement).options).map((o) => o.textContent)

describe('formulários de cadastro, cada um sozinho', () => {
  afterEach(() => cleanup())

  it('setor: nome e ativo; a liderança abre curso e semestre', async () => {
    render(<Formulario aba="setores" inicial={{ nome: '', ativo: true, lideranca: false, cursoId: '', semestre: '' }} />)

    await userEvent.type(screen.getByLabelText('Nome'), 'Secretaria')
    expect(screen.getByRole('checkbox', { name: 'Ativo' })).toBeChecked()
    expect(screen.queryByLabelText('Curso')).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('checkbox', { name: 'Liderança de semestre' }))

    expect(opcoes('Curso')).toEqual(['Escolha o curso', 'ADS'])
    expect(opcoes('Semestre')).toHaveLength(13)
    expect(ficha()).toMatchObject({ nome: 'Secretaria', lideranca: true })
  })

  it('setor existente com liderança mostra só a turma, sem marcar de novo', () => {
    render(<Formulario aba="setores" inicial={{ id: 5, nome: 'Líderes', ativo: true, cursoId: 4, semestre: 3 }} />)

    expect(screen.getByText('Liderança de semestre: ADS, 3º semestre')).toBeInTheDocument()
    expect(screen.queryByRole('checkbox', { name: 'Liderança de semestre' })).not.toBeInTheDocument()
  })

  it('categoria: nome e ativa', async () => {
    render(<Formulario aba="categorias" inicial={{ nome: '', ativa: true }} />)

    await userEvent.type(screen.getByLabelText('Nome'), 'Estágio')
    await userEvent.click(screen.getByRole('checkbox', { name: 'Ativa' }))

    expect(ficha()).toEqual({ nome: 'Estágio', ativa: false })
  })

  it('categoria: a descrição tem contador até 300', async () => {
    render(<Formulario aba="categorias" inicial={{ nome: '', ativa: true, descricao: '', exemplos: '' }} />)
    const descricao = screen.getByLabelText('Descrição (opcional)')

    expect(descricao.tagName).toBe('TEXTAREA')
    expect(descricao).toHaveAttribute('maxlength', '300')
    expect(screen.getByText('0/300')).toBeInTheDocument()
    await userEvent.type(descricao, 'Boletos')
    expect(screen.getByText('7/300')).toBeInTheDocument()
    expect(screen.getByLabelText('Exemplos de pedidos').tagName).toBe('TEXTAREA')
  })

  it('categoria: 2 exemplos e uma linha em branco enviam exemplos com 2 itens', async () => {
    const chamadas = api({
      'GET /api/auth/me': () => [200, me({ papeis: ['ADMINISTRADOR'], matriculas: [] })],
      ...Object.fromEntries(['setores', 'categorias', 'cursos', 'fluxos', 'respostas-prontas'].map((r) => [`GET /api/admin/${r}`, () => [200, []] as [number, unknown]])),
      'POST /api/admin/categorias': () => [201, {}],
    })
    abrir('/univag/cadastros?aba=categorias')
    await userEvent.click(await screen.findByRole('button', { name: 'Nova categoria' }))
    const d = within(await screen.findByRole('dialog'))

    await userEvent.type(d.getByLabelText('Nome'), 'Trancamento')
    await userEvent.type(d.getByLabelText('Descrição (opcional)'), 'Trancar o curso')
    await userEvent.type(d.getByLabelText('Exemplos de pedidos'), 'quero trancar o curso{Enter}   {Enter}como destranco minha matrícula')
    await userEvent.click(d.getByRole('button', { name: 'Salvar categoria' }))

    await waitFor(() =>
      expect(chamadas.filter((c) => c.metodo === 'POST').map((c) => c.corpo)).toEqual([
        { nome: 'Trancamento', ativa: true, descricao: 'Trancar o curso', exemplos: ['quero trancar o curso', 'como destranco minha matrícula'] },
      ]),
    )
  })

  it('curso: setor de coordenação sem liderança e a opção "Sem coordenação"', () => {
    render(<Formulario aba="cursos" inicial={{ nome: '', setorCoordenacaoId: '' }} />)

    expect(opcoes('Setor de coordenação')).toEqual(['Sem coordenação (segue o fluxo de Não classificado)', 'Triagem', 'Financeiro'])
  })

  it('fluxo: só pede a categoria, sem abrangência', () => {
    render(<Formulario aba="fluxos" inicial={{ categoriaId: '' }} />)

    expect(screen.queryByLabelText('Abrangência')).not.toBeInTheDocument()
    expect(screen.queryByLabelText('Curso')).not.toBeInTheDocument()
    expect(screen.queryByLabelText('Semestre')).not.toBeInTheDocument()
    expect(opcoes('Categoria')).toEqual(['Escolha a categoria', 'Notas'])
  })

  it('resposta pronta: setor, título e texto', async () => {
    render(<Formulario aba="prontas" inicial={{ setorId: '', titulo: '', texto: '' }} />)

    await userEvent.selectOptions(screen.getByLabelText('Setor'), 'Financeiro')
    await userEvent.type(screen.getByLabelText('Título'), 'Boleto')
    await userEvent.type(screen.getByLabelText('Texto'), 'Segue o boleto.')

    expect(ficha()).toEqual({ setorId: '2', titulo: 'Boleto', texto: 'Segue o boleto.' })
  })

  it('mostra o erro de cada campo e marca como inválido', () => {
    render(<Formulario aba="prontas" inicial={{ setorId: '', titulo: '', texto: '' }} erros={{ titulo: 'Informe o título.' }} />)

    expect(screen.getByText('Informe o título.')).toBeInTheDocument()
    expect(screen.getByLabelText('Título')).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByLabelText('Texto')).toHaveAttribute('aria-invalid', 'false')
  })
})
