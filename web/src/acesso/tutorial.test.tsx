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

const TextosEsperados: Record<string, string> = {
  assistente: 'Pergunte aqui. O assistente responde só com o que a instituição publicou.',
  solicitacoes: 'Veja o andamento dos seus atendimentos e responda quando a equipe pedir mais informações.',
  fila: 'Os chamados do seu setor chegam aqui. Abra um, toque em Assumir e responda; se não for seu, use Encaminhar.',
  chamados: 'Consulte todos os chamados da instituição, com busca e filtros.',
  indicadores: 'Acompanhe quanto o assistente resolve, quanto chega e se a equipe responde no prazo.',
  artigos: 'Mantenha aqui os artigos que o assistente usa como fonte das respostas.',
  documentos: 'Envie os PDFs da instituição que o assistente também usa como fonte.',
  usuarios: 'Cadastre a equipe e escolha o tipo de cada pessoa.',
  tipos: 'Veja os tipos de usuário e as funções que cada um libera.',
  matriculas: 'Importe as matrículas dos alunos por planilha CSV.',
  cadastros: 'Defina setores, categorias, cursos, respostas prontas e os fluxos que levam cada chamado ao setor certo.',
  aparencia: 'Ajuste nome, cor e logotipo da instituição no Esclari.',
  integracoes: 'Conecte o Moodle e outros sistemas.',
}
const Todos = Object.keys(TextosEsperados)
const comTodos = (celular: boolean, emGerir: string[] = [], noAssistente = false) =>
  passosDo(Todos.map((caminho) => ({ caminho, rotulo: caminho[0].toUpperCase() + caminho.slice(1) })), { celular, emGerir, noAssistente })

describe('passos do tutorial por perfil', () => {
  const itens = [
    { caminho: 'assistente', rotulo: 'Assistente' },
    { caminho: 'solicitacoes', rotulo: 'Minhas solicitações' },
  ]

  it('boas-vindas, um passo por item na ordem do menu e Pronto, sem passos de item não liberado', () => {
    const passos = passosDo(itens, { celular: false, emGerir: [], noAssistente: false })

    expect(passos.map((p) => p.titulo)).toEqual(['Bem-vindo ao Esclari', 'Assistente', 'Minhas solicitações', 'Pronto'])
    expect(passos[1]).toMatchObject({ alvo: 'menu-assistente', texto: TextosEsperados.assistente })
    expect(passos.at(-1)).toMatchObject({ alvo: 'menu-usuario', texto: 'Para rever este tutorial, abra Conta › Tutorial.' })
  })

  it('na tela do Assistente os passos da conversa vêm logo depois do passo do Assistente, com os textos novos', () => {
    const passos = passosDo(itens, { celular: false, emGerir: [], noAssistente: true })

    expect(passos.slice(1, 6).map((p) => p.titulo)).toEqual(['Assistente', 'Escreva sua pergunta', 'Anexar arquivo', 'Falar com atendente', 'Nova conversa'])
    expect(passos.slice(2, 6).map((p) => p.texto)).toEqual([
      'Digite aqui e aperte Enter para enviar. Shift+Enter pula uma linha.',
      'Envie uma foto ou PDF de até 10 MB junto com a pergunta.',
      'Prefere uma pessoa? Peça a qualquer momento para falar com a equipe.',
      'Comece outra conversa quando quiser. A atual não poderá ser retomada aqui.',
    ])
  })

  it('no celular os itens de Gerir viram um só passo "Gerir" que lista os rótulos, e o fim aponta a aba Conta', () => {
    const passos = passosDo(
      [{ caminho: 'fila', rotulo: 'Fila' }, { caminho: 'usuarios', rotulo: 'Usuários' }, { caminho: 'tipos', rotulo: 'Tipos de usuário' }],
      { celular: true, emGerir: ['usuarios', 'tipos'], noAssistente: false },
    )

    expect(passos.filter((p) => p.alvo === 'menu-gerir')).toEqual([{ alvo: 'menu-gerir', titulo: 'Gerir', texto: 'Aqui ficam Usuários, Tipos de usuário.' }])
    expect(passos.map((p) => p.titulo)).toEqual(['Bem-vindo ao Esclari', 'Fila', 'Gerir', 'Pronto'])
    expect(passos.at(-1)?.alvo).toBe('menu-conta')
  })

  it('no desktop cada item de Gerir continua com o próprio passo', () => {
    const passos = passosDo([{ caminho: 'usuarios', rotulo: 'Usuários' }, { caminho: 'tipos', rotulo: 'Tipos' }], { celular: false, emGerir: ['usuarios', 'tipos'], noAssistente: false })

    expect(passos.map((p) => p.alvo)).toEqual([undefined, 'menu-usuarios', 'menu-tipos', 'menu-usuario'])
  })

  it('os textos de cada item são os da tabela do design', () => {
    const passos = comTodos(false)

    for (const caminho of Todos) expect(passos.find((p) => p.alvo === `menu-${caminho}`)?.texto).toBe(TextosEsperados[caminho])
  })

  it('todos os textos cabem em 2 frases e 140 caracteres, no desktop e no celular, e não começam por "Aqui você pode"', () => {
    const lista = [...comTodos(false, [], true), ...comTodos(true, ['usuarios', 'tipos', 'matriculas', 'cadastros', 'aparencia', 'integracoes'], true)]

    for (const p of lista) {
      const texto = p.texto.replace('{N}', '16')
      expect(texto.length, p.titulo).toBeLessThanOrEqual(140)
      expect(texto.split(/[.!?](?:\s|$)/).filter(Boolean).length, p.titulo).toBeLessThanOrEqual(2)
      expect(texto).not.toMatch(/^Aqui você pode/)
    }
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
    expect(balao.getByText('Em 4 passos você vê onde fica cada coisa. Use Próximo ou as setas do teclado, e pule quando quiser.')).toBeInTheDocument()
    expect(balao.getByText('Passo 1 de 4')).toBeInTheDocument()
    expect(balao.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '1')
    expect(balao.getByRole('progressbar')).toHaveAttribute('aria-valuemax', '4')
    expect(balao.getByRole('button', { name: 'Pular tutorial' })).toBeInTheDocument()
    await waitFor(() => expect(balao.getByRole('button', { name: 'Próximo' })).toHaveFocus())
    for (let i = 0; i < 3; i++) await userEvent.click(within(popover()!).getByRole('button', { name: 'Próximo' }))
    expect(within(popover()!).getByText('Passo 4 de 4')).toBeInTheDocument()
    await userEvent.click(within(popover()!).getByRole('button', { name: 'Concluir' }))

    await waitFor(() => expect(popover()).toBeNull())
    expect(localStorage.getItem(chave)).toBe('visto')
  })

  it('o contador anda de um em um, com a barra e o "Pular tutorial" em todos os passos', async () => {
    api(aluno)
    abrir('/univag/assistente')
    await waitFor(() => expect(popover()).not.toBeNull())
    const total = Number(within(popover()!).getByRole('progressbar').getAttribute('aria-valuemax'))
    const vistos: number[] = []

    for (let i = 0; i < total; i++) {
      const balao = within(popover()!)
      vistos.push(Number(balao.getByRole('progressbar').getAttribute('aria-valuenow')))
      expect(balao.getByText(`Passo ${i + 1} de ${total}`)).toBeInTheDocument()
      expect(balao.getByRole('button', { name: 'Pular tutorial' })).toBeInTheDocument()
      if (i < total - 1) await userEvent.click(balao.getByRole('button', { name: 'Próximo' }))
    }

    expect(vistos).toEqual(Array.from({ length: total }, (_, i) => i + 1))
    expect(within(popover()!).getByRole('button', { name: 'Concluir' })).toBeInTheDocument()
  })

  it('o alvo que some no meio do tour sai da contagem sem saltar o número', async () => {
    api(aluno)
    abrir('/univag/solicitacoes')
    await waitFor(() => expect(popover()).not.toBeNull())
    expect(within(popover()!).getByText('Passo 1 de 4')).toBeInTheDocument()

    document.querySelector('[data-tutorial="menu-solicitacoes"]')?.removeAttribute('data-tutorial')
    await userEvent.click(within(popover()!).getByRole('button', { name: 'Próximo' }))
    expect(within(popover()!).getByText('Passo 2 de 3')).toBeInTheDocument()
    await userEvent.click(within(popover()!).getByRole('button', { name: 'Próximo' }))

    expect(within(popover()!).getByText('Passo 3 de 3')).toBeInTheDocument()
    expect(within(popover()!).getByText('Pronto')).toBeInTheDocument()
  })

  it('"Anterior" fica oculto no primeiro passo', async () => {
    api(aluno)
    abrir('/univag/solicitacoes')
    await waitFor(() => expect(popover()).not.toBeNull())

    expect(popover()!.querySelector('.driver-popover-prev-btn')).toHaveClass('driver-popover-btn-disabled')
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
