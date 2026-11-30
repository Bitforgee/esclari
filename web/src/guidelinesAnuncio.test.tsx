import { cleanup, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { abrir, api, chamado, instituicao, me, type Rota, FILA } from './test/util'

const admin = me({ papeis: ['ADMINISTRADOR'], matriculas: [] })
const atendente = me({ papeis: ['ATENDENTE'], matriculas: [] })
const eterna: Rota = () => new Promise(() => {})
const moodle = { configurada: true, ativa: true, emissor: 'https://ava.teste', clientId: 'c1', deploymentId: '7', authUrl: 'https://ava.teste/auth', jwksUrl: 'https://ava.teste/certs', urlLogin: 'https://esclari.teste/login', urlLancamento: 'https://esclari.teste/lancamento', urlJwks: 'https://esclari.teste/jwks' }

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

describe('rótulo pendente do BotaoAcao', () => {
  it('C27 Salvar vira Salvando… com aria-busy no Moodle', async () => {
    api({ 'GET /api/auth/me': () => [200, admin], 'GET /api/admin/moodle': () => [200, moodle], 'PUT /api/admin/moodle': eterna })
    abrir('/univag/integracoes')
    const salvar = await screen.findByRole('button', { name: 'Salvar' })
    expect(salvar).not.toHaveAttribute('aria-busy')
    await userEvent.click(salvar)
    const pendente = await screen.findByRole('button', { name: 'Salvando…' })
    expect(pendente).toHaveAttribute('aria-busy', 'true')
    expect(pendente).toBeDisabled()
  })

  it('C27 Enviar vira Enviando… com aria-busy na resposta do chamado', async () => {
    api({
      'GET /api/auth/me': () => [200, atendente],
      'GET /api/chamados/ESC-000001': () => [200, chamado({ setorId: 5 } as object)],
      'GET /api/respostas-prontas?setorId=5': () => [200, []],
      'POST /api/chamados/ESC-000001/mensagens': eterna,
    })
    abrir('/univag/chamados/ESC-000001')
    await userEvent.type(await screen.findByLabelText('Responder'), 'Já resolvemos.')
    await userEvent.click(screen.getByRole('button', { name: 'Enviar' }))
    const pendente = await screen.findByRole('button', { name: 'Enviando…' })
    expect(pendente).toHaveAttribute('aria-busy', 'true')
  })

  it('C27 Consultar vira Consultando… com aria-busy nos indicadores', async () => {
    api({ 'GET /api/auth/me': () => [200, admin] })
    abrir('/univag/indicadores')
    const pendente = await screen.findByRole('button', { name: 'Consultando…' })
    expect(pendente).toHaveAttribute('aria-busy', 'true')
    expect(pendente).toBeDisabled()
  })
})

describe('carregamentos anunciados', () => {
  const anuncia = async () => {
    const estado = await screen.findByRole('status', { name: 'Carregando' })
    expect(estado).toHaveTextContent('Carregando…')
    return estado
  }

  it('C28 Autenticado', async () => {
    api({ 'GET /api/auth/me': eterna })
    abrir('/univag/conta')
    await anuncia()
  })

  it('C28 Acesso', async () => {
    api({ 'GET /api/instituicoes/univag': eterna })
    abrir('/univag')
    await anuncia()
  })

  it('C28 Chamados', async () => {
    api({ 'GET /api/auth/me': () => [200, atendente], [`GET ${FILA}`]: eterna })
    abrir('/univag/fila')
    await anuncia()
  })

  it('C28 ChamadoDetalhe', async () => {
    api({ 'GET /api/auth/me': () => [200, me()], 'GET /api/chamados/ESC-000001': eterna })
    abrir('/univag/chamados/ESC-000001')
    await anuncia()
  })

  it('C28 Tabela', async () => {
    api({ 'GET /api/auth/me': () => [200, admin], 'GET /api/admin/usuarios': eterna, 'GET /api/admin/setores': () => [200, []] })
    abrir('/univag/usuarios')
    const estado = await anuncia()
    expect(within(estado).queryAllByRole('row')).toHaveLength(0)
  })

  it('C28 AbaIntegracao', async () => {
    api({ 'GET /api/auth/me': () => [200, admin], 'GET /api/admin/moodle': eterna })
    abrir('/univag/integracoes')
    await anuncia()
  })

  it('C28 Aparencia', async () => {
    api({ 'GET /api/auth/me': () => [200, admin], 'GET /api/instituicoes/univag': () => [200, instituicao()], 'GET /api/admin/aparencia': eterna })
    abrir('/univag/aparencia')
    await anuncia()
  })

  it('C28 EdicaoDoFluxo enquanto o fluxo carrega', async () => {
    api({
      'GET /api/auth/me': () => [200, admin],
      'GET /api/admin/setores': eterna,
      'GET /api/admin/categorias': eterna,
      'GET /api/admin/cursos': eterna,
      'GET /api/admin/fluxos': eterna,
    })
    abrir('/univag/cadastros/fluxos/8')
    await anuncia()
  })
})
