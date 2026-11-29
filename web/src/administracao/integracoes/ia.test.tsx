import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { abrir, api, instituicao, me, type Rota } from '../../test/util'

const admin = me({ papeis: ['ADMINISTRADOR'], matriculas: [] })
const padrao = {
  provedor: 'openai',
  chaveConfigurada: false,
  modelo: null,
  modeloEmbeddings: null,
  padraoDaPlataforma: { provedor: 'openai', modelo: 'gpt-6-luna', modeloEmbeddings: 'text-embedding-3-small' },
  modelosPermitidos: { chat: ['gemini-3.1-flash-lite', 'gemini-3.5-flash-lite', 'gemini-3.6-flash'], embeddings: ['gemini-embedding-001'] },
  trechos: 3,
  indexados: 3,
}
const google = { ...padrao, provedor: 'google', chaveConfigurada: true, modelo: 'gemini-3.6-flash', trechos: 3, indexados: 2 }
const chave = 'AIza-chave-de-teste-0001'

const rotas = (get: Rota, extra: Record<string, Rota> = {}) =>
  api({
    'GET /api/auth/me': () => [200, admin],
    'GET /api/instituicoes/univag': () => [200, instituicao()],
    'GET /api/admin/ia': get,
    'GET /api/admin/moodle': () => [200, { configurada: false, ativa: false, emissor: '', clientId: '', deploymentId: '', authUrl: '', jwksUrl: '', urlLogin: '', urlLancamento: '', urlJwks: '' }],
    'GET /api/admin/mcp': () => [200, { url: 'https://esclari.teste/api/mcp/univag', tokens: [] }],
    ...extra,
  })

const problema = (status: number, detail: string, errors?: Record<string, string[]>) => [status, { title: 'Erro', status, detail, ...(errors ? { errors } : {}) }] as [number, unknown]
const abrirIa = () => abrir('/univag/integracoes?aba=ia')

describe('aba IA', () => {
  it('sem configuração mostra o padrão da plataforma e nenhum campo de chave', async () => {
    rotas(() => [200, padrao])
    abrirIa()

    expect(await screen.findByRole('radio', { name: 'OpenAI (padrão da plataforma)' })).toBeChecked()
    expect(screen.getByRole('heading', { name: 'IA', level: 2 })).toBeInTheDocument()
    expect(screen.getByText('Padrão da plataforma: gpt-6-luna no chat e text-embedding-3-small na busca.')).toBeInTheDocument()
    expect(screen.queryByLabelText('Chave de API do Google')).not.toBeInTheDocument()
    expect(screen.getByText('3 de 3 trechos indexados')).toBeInTheDocument()
  })

  it('escolher o Google mostra avisos de LGPD e custo, a chave oculta e os modelos', async () => {
    rotas(() => [200, padrao])
    abrirIa()
    await userEvent.click(await screen.findByRole('radio', { name: 'Google (Gemini)' }))

    expect(screen.getByText(/LGPD/)).toBeInTheDocument()
    expect(screen.getByText(/US\$ 0,15 por 1 milhão de tokens/)).toBeInTheDocument()
    expect(screen.getByLabelText('Chave de API do Google')).toHaveAttribute('type', 'password')
    const chat = screen.getByLabelText('Modelo do chat')
    expect(within(chat).getAllByRole('option').map((o) => o.textContent)).toEqual(['Padrão (gemini-3.1-flash-lite)', 'gemini-3.5-flash-lite', 'gemini-3.6-flash'])
    expect(within(screen.getByLabelText('Modelo da busca (embeddings)')).getAllByRole('option').map((o) => o.textContent)).toEqual(['Padrão (gemini-embedding-001)'])
  })

  it('mostrar e ocultar a chave troca o tipo do campo', async () => {
    rotas(() => [200, padrao])
    abrirIa()
    await userEvent.click(await screen.findByRole('radio', { name: 'Google (Gemini)' }))
    const campo = screen.getByLabelText('Chave de API do Google')

    await userEvent.click(screen.getByRole('button', { name: 'Mostrar a chave' }))
    expect(campo).toHaveAttribute('type', 'text')
    await userEvent.click(screen.getByRole('button', { name: 'Ocultar a chave' }))
    expect(campo).toHaveAttribute('type', 'password')
  })

  it('salvar pede confirmação e só então envia a chave e o modelo', async () => {
    const chamadas = rotas(() => [200, padrao], { 'PUT /api/admin/ia': () => [200, google] })
    abrirIa()
    await userEvent.click(await screen.findByRole('radio', { name: 'Google (Gemini)' }))
    await userEvent.type(screen.getByLabelText('Chave de API do Google'), chave)
    await userEvent.selectOptions(screen.getByLabelText('Modelo do chat'), 'gemini-3.6-flash')

    await userEvent.click(screen.getByRole('button', { name: 'Salvar' }))
    const dialogo = await screen.findByRole('dialog', { name: 'Salvar Google (Gemini)?' })
    expect(within(dialogo).getByText(/serão indexados de novo com o Google/)).toBeInTheDocument()
    expect(chamadas.filter((c) => c.metodo === 'PUT')).toEqual([])

    await userEvent.click(within(dialogo).getByRole('button', { name: 'Salvar' }))
    await waitFor(() => expect(chamadas.filter((c) => c.metodo === 'PUT')).toHaveLength(1))
    expect(chamadas.find((c) => c.metodo === 'PUT')).toMatchObject({ url: '/api/admin/ia', corpo: { provedor: 'google', chave, modelo: 'gemini-3.6-flash' } })
    expect(await screen.findByText('Google ativo', { selector: '[data-slot="badge"]' })).toBeInTheDocument()
    expect(screen.getByText(/^2 de 3 trechos indexados/)).toBeInTheDocument()
  })

  it('cancelar a confirmação não envia nada', async () => {
    const chamadas = rotas(() => [200, padrao], { 'PUT /api/admin/ia': () => [200, google] })
    abrirIa()
    await userEvent.click(await screen.findByRole('radio', { name: 'Google (Gemini)' }))
    await userEvent.type(screen.getByLabelText('Chave de API do Google'), chave)
    await userEvent.click(screen.getByRole('button', { name: 'Salvar' }))

    await userEvent.click(await screen.findByRole('button', { name: 'Cancelar' }))

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(chamadas.filter((c) => c.metodo === 'PUT')).toEqual([])
  })

  it('chave recusada pelo Google (422) mostra a mensagem e mantém o formulário', async () => {
    rotas(() => [200, padrao], { 'PUT /api/admin/ia': () => problema(422, 'O Google recusou a chave.') })
    abrirIa()
    await userEvent.click(await screen.findByRole('radio', { name: 'Google (Gemini)' }))
    await userEvent.type(screen.getByLabelText('Chave de API do Google'), chave)
    await userEvent.click(screen.getByRole('button', { name: 'Salvar' }))
    await userEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Salvar' }))

    expect(await screen.findByText('O Google recusou a chave.')).toBeInTheDocument()
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(screen.getByLabelText('Chave de API do Google')).toHaveValue(chave)
    expect(screen.getByRole('radio', { name: 'Google (Gemini)' })).toBeChecked()
  })

  it('erro de campo (400) aparece junto da chave', async () => {
    rotas(() => [200, padrao], { 'PUT /api/admin/ia': () => problema(400, 'A chave não pode ficar vazia.', { chave: ['A chave não pode ficar vazia.'] }) })
    abrirIa()
    await userEvent.click(await screen.findByRole('radio', { name: 'Google (Gemini)' }))
    await userEvent.click(screen.getByRole('button', { name: 'Salvar' }))
    await userEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Salvar' }))

    const campo = await screen.findByLabelText('Chave de API do Google')
    await waitFor(() => expect(campo).toHaveAttribute('aria-invalid', 'true'))
    expect(screen.getByText('A chave não pode ficar vazia.')).toBeInTheDocument()
  })

  it('com o Google ativo a chave guardada não aparece e voltar ao padrão envia só o provedor', async () => {
    const chamadas = rotas(() => [200, google], { 'PUT /api/admin/ia': () => [200, padrao] })
    abrirIa()

    const campo = await screen.findByLabelText('Chave de API do Google')
    expect(campo).toHaveValue('')
    expect(screen.getByText(/Há uma chave guardada/)).toBeInTheDocument()
    expect(screen.getByLabelText('Modelo do chat')).toHaveValue('gemini-3.6-flash')

    await userEvent.click(screen.getByRole('radio', { name: 'OpenAI (padrão da plataforma)' }))
    await userEvent.click(screen.getByRole('button', { name: 'Salvar' }))
    await userEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Salvar' }))

    await waitFor(() => expect(chamadas.filter((c) => c.metodo === 'PUT')).toHaveLength(1))
    expect(chamadas.find((c) => c.metodo === 'PUT')?.corpo).toEqual({ provedor: 'openai' })
  })

  it('progresso da reindexação enquanto faltam trechos', async () => {
    rotas(() => [200, google])
    abrirIa()

    expect(await screen.findByText('2 de 3 trechos indexados. Até terminar, o assistente só encontra o que já foi indexado.')).toBeInTheDocument()
  })

  it('trocar só o modelo não promete reindexação', async () => {
    rotas(() => [200, google], { 'PUT /api/admin/ia': () => [200, google] })
    abrirIa()
    await userEvent.selectOptions(await screen.findByLabelText('Modelo do chat'), 'gemini-3.5-flash-lite')
    await userEvent.click(screen.getByRole('button', { name: 'Salvar' }))

    const dialogo = await screen.findByRole('dialog')
    expect(within(dialogo).getByText('Os modelos escolhidos passam a valer na próxima mensagem dos alunos.')).toBeInTheDocument()
  })
})
