import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { abrir, api, me } from '../test/util'

const Aviso = 'Versão de apresentação, no ar provisoriamente. Você entra como instrutor e visualizador do projeto: os dados são fictícios e nenhum e-mail é enviado.'
const Botoes = ['Entrar como aluno', 'Entrar como líder de semestre', 'Entrar como gestor']

const gestor = ['chamados.ver_todos', 'indicadores.ver', 'usuarios.gerenciar']

describe('acesso de demonstração', () => {
  it.each([
    ['Entrar como aluno', 'aluno', ['assistente.usar'], 'assistente'],
    ['Entrar como líder de semestre', 'lider', ['assistente.usar', 'fila.atender'], 'assistente'],
    ['Entrar como gestor', 'gestor', gestor, 'indicadores'],
  ])('%s envia o perfil e abre a tela inicial', async (rotulo, perfil, permissoes, tela) => {
    const chamadas = api({
      'GET /api/instituicoes/apresentacao': () => [200, { nome: 'Univag', demonstracao: true }],
      'POST /api/auth/demonstracao': () => [200, { permissoes, deveTrocarSenha: false, soLideranca: false }],
      'GET /api/auth/me': () => [200, me({ permissoes })],
    })
    const { roteador } = abrir('/apresentacao')
    expect(await screen.findByText(Aviso)).toBeInTheDocument()
    for (const b of Botoes) expect(screen.getByRole('button', { name: b })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: rotulo }))
    await waitFor(() => expect(roteador.state.location.pathname).toMatch(new RegExp(`^/apresentacao/${tela}`)))
    expect(chamadas.filter((c) => c.metodo === 'POST' && c.url === '/api/auth/demonstracao').map((c) => c.corpo)).toEqual([{ instituicao: 'apresentacao', perfil }])
  })

  it.each([[{ demonstracao: false }], [{}]])('instituição comum não mostra aviso nem botões', async (extra) => {
    api({ 'GET /api/instituicoes/univag': () => [200, { nome: 'Univag', ...extra }] })
    abrir('/univag')
    expect(await screen.findByLabelText('CPF')).toBeInTheDocument()
    expect(screen.queryByText(Aviso)).not.toBeInTheDocument()
    for (const b of Botoes) expect(screen.queryByRole('button', { name: b })).not.toBeInTheDocument()
  })

  it('falha do servidor aparece na tela', async () => {
    api({
      'GET /api/instituicoes/apresentacao': () => [200, { nome: 'Univag', demonstracao: true }],
      'POST /api/auth/demonstracao': () => [404, { status: 404, detail: 'Acesso de demonstração indisponível.' }],
    })
    abrir('/apresentacao')
    await userEvent.click(await screen.findByRole('button', { name: 'Entrar como aluno' }))
    expect(await screen.findByText('Acesso de demonstração indisponível.')).toBeInTheDocument()
  })
})
