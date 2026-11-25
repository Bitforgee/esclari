import { act, cleanup, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { abrir, api, me } from '../test/util'
import { chaveDoTutorial, jaViu, marcarComoVisto, passosDo } from './passosDoTutorial'
import type { abrirTutorial as AbrirTutorial } from './tutorial'

const gancho = vi.hoisted(() => ({ impl: undefined as unknown as typeof AbrirTutorial }))

vi.mock('./tutorial', async (original) => {
  const real = await original<typeof import('./tutorial')>()
  gancho.impl = real.abrirTutorial
  return { abrirTutorial: (...a: Parameters<typeof AbrirTutorial>) => gancho.impl(...a) }
})

const usuario = me()
const chave = chaveDoTutorial(usuario.id)
const aluno = { 'GET /api/auth/me': () => [200, usuario] as [number, unknown] }

describe('passos do tutorial por perfil', () => {
  const itens = [
    { caminho: 'assistente', rotulo: 'Assistente' },
    { caminho: 'solicitacoes', rotulo: 'Minhas solicitações' },
  ]

  it('boas-vindas, um passo por item na ordem do menu e Pronto, sem passos de item não liberado', () => {
    const passos = passosDo(itens, { celular: false, emGerir: [], noAssistente: false })

    expect(passos.map((p) => p.titulo)).toEqual(['Bem-vindo ao Esclari', 'Assistente', 'Minhas solicitações', 'Pronto'])
    expect(passos[1]).toMatchObject({ alvo: 'menu-assistente', texto: 'Tire suas dúvidas aqui. O assistente responde com as orientações publicadas pela instituição.' })
    expect(passos.at(-1)).toMatchObject({ alvo: 'menu-usuario', texto: 'Você pode rever este tutorial quando quiser em Conta › Tutorial.' })
  })

  it('na tela do Assistente os três passos da conversa vêm logo depois do passo do Assistente', () => {
    const passos = passosDo(itens, { celular: false, emGerir: [], noAssistente: true })

    expect(passos.slice(1, 6).map((p) => p.titulo)).toEqual(['Assistente', 'Escreva sua pergunta', 'Anexar arquivo', 'Falar com atendente', 'Nova conversa'])
    expect(passos.find((p) => p.titulo === 'Anexar arquivo')?.texto).toBe('Envie uma foto ou um PDF de até 10 MB junto com a pergunta.')
  })

  it('no celular o item que mora em Gerir aponta a aba Gerir, com o prefixo, e o fim aponta a aba Conta', () => {
    const passos = passosDo([{ caminho: 'fila', rotulo: 'Fila' }, { caminho: 'usuarios', rotulo: 'Usuários' }], { celular: true, emGerir: ['usuarios'], noAssistente: false })

    expect(passos[1]).toMatchObject({ alvo: 'menu-fila', texto: expect.not.stringContaining('Em Gerir') })
    expect(passos[2]).toMatchObject({ alvo: 'menu-gerir', texto: 'Em Gerir: Cadastre as pessoas da equipe e defina o tipo de cada uma.' })
    expect(passos.at(-1)?.alvo).toBe('menu-conta')
  })

  it('todos os itens do menu têm texto', () => {
    const todos = ['assistente', 'solicitacoes', 'fila', 'chamados', 'indicadores', 'artigos', 'documentos', 'usuarios', 'tipos', 'matriculas', 'cadastros', 'aparencia', 'integracoes']
    const passos = passosDo(todos.map((caminho) => ({ caminho, rotulo: caminho })), { celular: false, emGerir: [], noAssistente: false })

    expect(passos).toHaveLength(todos.length + 2)
    expect(passos.every((p) => p.texto.length > 10)).toBe(true)
  })

  it('a chave leva a versão dos passos e o id do usuário', () => {
    expect(chaveDoTutorial(7)).toBe('esclari-tutorial-1-7')
    expect(jaViu(7)).toBe('novo')
    marcarComoVisto(7)
    expect(jaViu(7)).toBe('visto')
    localStorage.clear()
  })
})

describe('tutorial na casca', () => {
  beforeEach(() => {
    localStorage.clear()
    Element.prototype.scrollIntoView = vi.fn()
  })
  afterEach(() => {
    document.querySelector('.driver-popover')?.remove()
    cleanup()
    localStorage.clear()
  })

  const popover = () => document.querySelector<HTMLElement>('.driver-popover')

  it('abre sozinho no primeiro acesso, com progresso e botões, e guarda ao concluir', async () => {
    api(aluno)
    abrir('/univag/solicitacoes')

    await waitFor(() => expect(popover()).not.toBeNull())
    const balao = within(popover()!)
    expect(balao.getByText('Bem-vindo ao Esclari')).toBeInTheDocument()
    expect(balao.getByText('Vamos mostrar em poucos passos onde fica cada coisa. Use Próximo, ou as setas do teclado, para avançar.')).toBeInTheDocument()
    expect(balao.getByText('1 de 4')).toBeInTheDocument()
    expect(balao.getByRole('button', { name: 'Pular tutorial' })).toBeInTheDocument()
    await waitFor(() => expect(balao.getByRole('button', { name: 'Próximo' })).toHaveFocus())
    for (let i = 0; i < 3; i++) await userEvent.click(within(popover()!).getByRole('button', { name: 'Próximo' }))
    expect(within(popover()!).getByText('4 de 4')).toBeInTheDocument()
    await userEvent.click(within(popover()!).getByRole('button', { name: 'Concluir' }))

    await waitFor(() => expect(popover()).toBeNull())
    expect(localStorage.getItem(chave)).toBe('visto')
  })

  it('"Pular tutorial" e Esc fecham e guardam', async () => {
    api(aluno)
    abrir('/univag/solicitacoes')
    await waitFor(() => expect(popover()).not.toBeNull())

    await userEvent.click(within(popover()!).getByRole('button', { name: 'Pular tutorial' }))

    await waitFor(() => expect(popover()).toBeNull())
    expect(localStorage.getItem(chave)).toBe('visto')
    cleanup()
    localStorage.clear()

    api(aluno)
    abrir('/univag/solicitacoes')
    await waitFor(() => expect(popover()).not.toBeNull())
    await userEvent.keyboard('{Escape}')

    await waitFor(() => expect(popover()).toBeNull())
    expect(localStorage.getItem(chave)).toBe('visto')
  })

  it('com a chave não abre sozinho, e "Tutorial" na Conta abre no primeiro passo', async () => {
    localStorage.setItem(chave, 'visto')
    api(aluno)
    abrir('/univag/conta')
    await screen.findAllByText('Ana')
    await new Promise((r) => setTimeout(r, 50))
    expect(popover()).toBeNull()

    await userEvent.click(await screen.findByRole('button', { name: /^Tutorial/ }))

    await waitFor(() => expect(popover()).not.toBeNull())
    expect(within(popover()!).getByText('Bem-vindo ao Esclari')).toBeInTheDocument()
  })

  it('não abre em trocar-senha', async () => {
    api({ 'GET /api/auth/me': () => [200, { ...usuario, deveTrocarSenha: true }] })
    abrir('/univag/trocar-senha')
    await screen.findByLabelText('Senha atual')

    await new Promise((r) => setTimeout(r, 50))

    expect(popover()).toBeNull()
    expect(localStorage.getItem(chave)).toBeNull()
  })

  it('na tela do Assistente mostra os passos da conversa; em outra tela não', async () => {
    api(aluno)
    abrir('/univag/assistente')
    await waitFor(() => expect(popover()).not.toBeNull())
    for (let i = 0; i < 2; i++) await userEvent.click(within(popover()!).getByRole('button', { name: 'Próximo' }))

    expect(within(popover()!).getByText('Escreva sua pergunta')).toBeInTheDocument()
  })

  it('navegar com o tutorial aberto fecha sem guardar', async () => {
    api(aluno)
    const montada = abrir('/univag/solicitacoes')
    await waitFor(() => expect(popover()).not.toBeNull())

    await act(async () => {
      await montada.roteador.navigate('/univag/conta')
    })

    await waitFor(() => expect(popover()).toBeNull())
    expect(localStorage.getItem(chave)).toBeNull()
  })

  it('localStorage que lança não abre sozinho, mas "Tutorial" continua abrindo', async () => {
    const getItem = Storage.prototype.getItem
    const setItem = Storage.prototype.setItem
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(function (this: Storage, k: string) {
      if (k.startsWith('esclari-tutorial')) throw new Error('bloqueado')
      return getItem.call(this, k)
    })
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, k: string, v: string) {
      if (k.startsWith('esclari-tutorial')) throw new Error('bloqueado')
      setItem.call(this, k, v)
    })
    api(aluno)
    abrir('/univag/conta')
    await screen.findAllByText('Ana')
    await new Promise((r) => setTimeout(r, 50))
    expect(popover()).toBeNull()

    await userEvent.click(await screen.findByRole('button', { name: /^Tutorial/ }))

    await waitFor(() => expect(popover()).not.toBeNull())
    vi.restoreAllMocks()
  })

  it('falha ao carregar o driver.js: nada sozinho e aviso ao abrir por "Tutorial"', async () => {
    const original = gancho.impl
    gancho.impl = () => Promise.reject(new Error('chunk'))
    api(aluno)
    abrir('/univag/conta')
    await screen.findAllByText('Ana')
    await new Promise((r) => setTimeout(r, 50))
    expect(popover()).toBeNull()

    await userEvent.click(await screen.findByRole('button', { name: /^Tutorial/ }))

    expect(await screen.findByText('Não foi possível abrir o tutorial. Verifique a conexão e tente de novo.')).toBeInTheDocument()
    gancho.impl = original
  })
})

describe('driver.js fora do chunk de entrada', () => {
  const fontes = import.meta.glob('/src/**/*.{ts,tsx}', { query: '?raw', import: 'default', eager: true }) as Record<string, string>

  it('só tutorial.ts cita driver.js, e por import() dinâmico', () => {
    const citam = Object.entries(fontes).filter(([c, t]) => !c.endsWith('.test.tsx') && !c.endsWith('.d.ts') && t.includes('driver.js')).map(([c]) => c)

    expect(citam).toEqual(['/src/acesso/tutorial.ts'])
    expect(fontes['/src/acesso/tutorial.ts']).not.toMatch(/^import .* from 'driver\.js/m)
    expect(fontes['/src/acesso/tutorial.ts']).toContain("import('driver.js')")
  })
})
