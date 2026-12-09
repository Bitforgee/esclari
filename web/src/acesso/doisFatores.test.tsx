import { cleanup, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { abrir, api, instituicao, me, type Rota } from '../test/util'

const doInstituicao = { 'GET /api/instituicoes/univag': () => [200, instituicao()] as [number, unknown] }
const Expirou = { status: 401, detail: 'Sua entrada expirou. Entre de novo.' }
const Invalido = { status: 401, detail: 'Código inválido.' }
const Uri = 'otpauth://totp/Esclari:***.456.789-**?secret=JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP&issuer=Esclari'
const Codigos = ['abcd-1234', 'efgh-5678', 'ijkl-9012', 'mnop-3456', 'qrst-7890', 'uvwx-1234', 'yzab-5678', 'cdef-9012', 'ghij-3456', 'klmn-7890']

function toque(ativo: boolean) {
  vi.stubGlobal('matchMedia', (media: string) => ({ media, matches: ativo && media === '(pointer: coarse)', onchange: null, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, dispatchEvent: () => false }))
}

async function ateACaixaDoCodigo() {
  abrir('/univag')
  await userEvent.type(await screen.findByLabelText('CPF'), '123.456.789-09')
  await userEvent.type(screen.getByLabelText('Senha'), 'senha-boa-123')
  await userEvent.click(screen.getByRole('button', { name: 'Entrar' }))
  return screen.findByLabelText('Código de 6 dígitos')
}

const login = (extra: Record<string, Rota> = {}) =>
  api({
    ...doInstituicao,
    'POST /api/auth/login': () => [200, { etapa: 'CODIGO' }],
    'GET /api/auth/me': () => [200, me()],
    ...extra,
  })

describe('login com verificação em 2 etapas', () => {
  afterEach(() => cleanup())

  it('troca o formulário pelo campo do código, envia sozinho aos 6 dígitos e entra', async () => {
    const chamadas = login({ 'POST /api/auth/codigo': () => [200, { permissoes: ['assistente.usar'], deveTrocarSenha: false }] })
    const campo = await ateACaixaDoCodigo()
    expect(screen.queryByLabelText('CPF')).not.toBeInTheDocument()
    expect(campo).toHaveAttribute('inputmode', 'numeric')
    expect(campo).toHaveAttribute('autocomplete', 'one-time-code')

    await userEvent.type(campo, '123456')

    await vi.waitFor(() => expect(chamadas.filter((c) => c.url === '/api/auth/codigo').map((c) => c.corpo)).toEqual([{ codigo: '123456' }]))
  })

  it.each([
    ['o gestor abre Indicadores', false, 'Indicadores'],
    ['o gestor que só lidera setores abre Chamados', true, 'Chamados'],
  ])('depois do código, %s', async (_, soLideranca, tela) => {
    const gestor = me({ papeis: ['ADMINISTRADOR'], matriculas: [] })
    login({
      'GET /api/auth/me': () => [200, gestor],
      'POST /api/auth/codigo': () => [200, { permissoes: gestor.permissoes, deveTrocarSenha: false, soLideranca }],
    })
    const campo = await ateACaixaDoCodigo()

    await userEvent.type(campo, '123456')

    expect(await screen.findByRole('heading', { level: 1, name: tela })).toBeInTheDocument()
  })

  it('código de recuperação troca o campo por um de texto', async () => {
    const chamadas = login({ 'POST /api/auth/codigo': () => [200, { permissoes: ['assistente.usar'], deveTrocarSenha: false }] })
    await ateACaixaDoCodigo()

    await userEvent.click(screen.getByRole('button', { name: 'Usar um código de recuperação' }))
    await userEvent.type(screen.getByLabelText('Código de recuperação'), 'abcd-1234')
    await userEvent.click(screen.getByRole('button', { name: 'Entrar' }))

    await vi.waitFor(() => expect(chamadas.filter((c) => c.url === '/api/auth/codigo').map((c) => c.corpo)).toEqual([{ codigo: 'abcd-1234' }]))
  })

  it('401 "Código inválido." mostra o erro e limpa o campo', async () => {
    login({ 'POST /api/auth/codigo': () => [401, Invalido] })
    const campo = await ateACaixaDoCodigo()

    await userEvent.type(campo, '000000')

    expect(await screen.findByText('Código inválido.')).toBeInTheDocument()
    expect(screen.getByLabelText('Código de 6 dígitos')).toHaveValue('')
  })

  it('entrada vencida volta ao formulário com o aviso', async () => {
    login({ 'POST /api/auth/codigo': () => [401, Expirou] })
    const campo = await ateACaixaDoCodigo()

    await userEvent.type(campo, '123456')

    expect(await screen.findByLabelText('CPF')).toBeInTheDocument()
    expect(screen.getByText('Sua entrada expirou. Entre de novo.')).toBeInTheDocument()
  })
})

describe('Conta e ativação', () => {
  afterEach(() => cleanup())

  it('Conta mostra Ativada ou Desativada', async () => {
    for (const [doisFatores, texto] of [[false, 'Desativada'], [true, 'Ativada']] as const) {
      api({ ...doInstituicao, 'GET /api/auth/me': () => [200, { ...me(), doisFatores }] })
      const montada = abrir('/univag/conta')
      const link = await screen.findByRole('link', { name: /^Verificação em 2 etapas/ })
      expect(link).toHaveTextContent(texto)
      expect(link).toHaveAttribute('href', '/univag/verificacao')
      montada.unmount()
    }
  })

  it('ativa: QR, chave em grupos, senha e código; depois mostra os 10 códigos e só sai por Já guardei', async () => {
    toque(true)
    const chamadas = api({
      ...doInstituicao,
      'GET /api/auth/me': () => [200, me()],
      'POST /api/auth/2fa/segredo': () => [200, { segredo: 'JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP', uri: Uri }],
      'POST /api/auth/2fa': () => [200, { codigosDeRecuperacao: Codigos }],
    })
    abrir('/univag/verificacao')

    expect(await screen.findByLabelText('Chave do aplicativo')).toHaveTextContent('JBSW Y3DP EHPK 3PXP JBSW Y3DP EHPK 3PXP')
    expect(screen.getByRole('link', { name: 'Abrir no aplicativo' })).toHaveAttribute('href', Uri)
    await userEvent.type(screen.getByLabelText('Senha'), 'senha-boa-123')
    await userEvent.type(screen.getByLabelText('Código de 6 dígitos'), '123456')
    await userEvent.click(screen.getByRole('button', { name: 'Ativar verificação' }))

    expect(await screen.findByText('Guarde estes códigos. Cada um entra uma vez se você perder o celular. Eles não aparecem de novo.')).toBeInTheDocument()
    expect(within(screen.getByRole('main')).getAllByRole('listitem').map((li) => li.textContent)).toEqual(Codigos)
    expect(screen.getByRole('button', { name: 'Copiar' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Baixar .txt' })).toBeInTheDocument()
    expect(chamadas.filter((c) => c.url === '/api/auth/2fa').map((c) => c.corpo)).toEqual([{ senha: 'senha-boa-123', segredo: 'JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP', codigo: '123456' }])

    await userEvent.click(screen.getByRole('button', { name: 'Já guardei' }))

    expect(await screen.findByRole('link', { name: /^Verificação em 2 etapas/ })).toHaveTextContent('Ativada')
  })

  it('sem toque não mostra "Abrir no aplicativo" e erros de senha e código aparecem nos campos', async () => {
    toque(false)
    api({
      ...doInstituicao,
      'GET /api/auth/me': () => [200, me()],
      'POST /api/auth/2fa/segredo': () => [200, { segredo: 'JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP', uri: Uri }],
      'POST /api/auth/2fa': () => [400, { status: 400, detail: 'A senha está incorreta.', errors: { senha: ['A senha está incorreta.'] } }],
    })
    abrir('/univag/verificacao')

    await screen.findByLabelText('Chave do aplicativo')
    expect(screen.queryByRole('link', { name: 'Abrir no aplicativo' })).not.toBeInTheDocument()
    await userEvent.type(screen.getByLabelText('Senha'), 'errada-errada')
    await userEvent.type(screen.getByLabelText('Código de 6 dígitos'), '123456')
    await userEvent.click(screen.getByRole('button', { name: 'Ativar verificação' }))

    expect(await screen.findByText('A senha está incorreta.')).toBeInTheDocument()
    expect(screen.getByLabelText('Senha')).toHaveAttribute('aria-invalid', 'true')
  })

  it('desativa com senha e código', async () => {
    const chamadas = api({
      ...doInstituicao,
      'GET /api/auth/me': () => [200, { ...me(), doisFatores: true }],
      'DELETE /api/auth/2fa': () => [204, undefined],
    })
    abrir('/univag/verificacao')

    await userEvent.type(await screen.findByLabelText('Senha'), 'senha-boa-123')
    await userEvent.type(screen.getByLabelText('Código do aplicativo ou de recuperação'), 'abcd-1234')
    await userEvent.click(screen.getByRole('button', { name: 'Desativar verificação' }))

    expect(await screen.findByRole('link', { name: /^Verificação em 2 etapas/ })).toHaveTextContent('Desativada')
    expect(chamadas.filter((c) => c.metodo === 'DELETE').map((c) => c.corpo)).toEqual([{ senha: 'senha-boa-123', codigo: 'abcd-1234' }])
  })
})

describe('senha com o segundo fator', () => {
  afterEach(() => cleanup())

  it('Trocar senha pede o código do aplicativo só para quem tem 2FA e envia junto', async () => {
    const chamadas = api({
      ...doInstituicao,
      'GET /api/auth/me': () => [200, { ...me(), doisFatores: true }],
      'POST /api/auth/senha': () => [204, undefined],
    })
    abrir('/univag/trocar-senha')

    await userEvent.type(await screen.findByLabelText('Senha atual'), 'senha-boa-123')
    await userEvent.type(screen.getByLabelText('Nova senha'), 'nova-senha-boa-1')
    await userEvent.type(screen.getByLabelText('Código do aplicativo'), '123456')
    await userEvent.click(screen.getByRole('button', { name: 'Salvar nova senha' }))

    await vi.waitFor(() => expect(chamadas.filter((c) => c.url === '/api/auth/senha').map((c) => c.corpo)).toEqual([{ senhaAtual: 'senha-boa-123', novaSenha: 'nova-senha-boa-1', codigo: '123456' }]))
  })

  it('Trocar senha sem 2FA não tem o campo', async () => {
    api({ ...doInstituicao, 'GET /api/auth/me': () => [200, me()] })
    abrir('/univag/trocar-senha')

    await screen.findByLabelText('Senha atual')

    expect(screen.queryByLabelText('Código do aplicativo')).not.toBeInTheDocument()
  })

  it('Criar senha mostra o campo quando o servidor pede o código e mantém a nova senha', async () => {
    api({
      'POST /api/auth/definir-senha': () => [400, { status: 400, detail: 'Informe o código do aplicativo.', errors: { codigo: ['Informe o código do aplicativo.'] } }],
    })
    abrir('/univag/definir-senha?token=abc')
    expect(screen.queryByLabelText('Código do aplicativo')).not.toBeInTheDocument()

    await userEvent.type(screen.getByLabelText('Nova senha'), 'nova-senha-boa-1')
    await userEvent.click(screen.getByRole('button', { name: 'Salvar senha' }))

    expect(await screen.findByLabelText('Código do aplicativo')).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getAllByText('Informe o código do aplicativo.')).toHaveLength(1)
    expect(screen.getByLabelText('Nova senha')).toHaveValue('nova-senha-boa-1')
  })
})
