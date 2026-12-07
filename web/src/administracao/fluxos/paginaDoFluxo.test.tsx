import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { readFileSync } from 'node:fs'
import { describe, expect, it, vi } from 'vitest'
import { abrir, api, me, type Rota, rotasDaFila } from '../../test/util'

const admin = me({ papeis: ['ADMINISTRADOR'], matriculas: [] })
const etapa = (destino: string, setorId: number | null = null, prazoHoras: number | null = null) => ({ destino, setorId, prazoHoras })
const versao = (numero: number, etapas: unknown[]) => ({ numero, caminhos: [{ padrao: true, condicoes: [], etapas }] })
const listas: Record<string, unknown[]> = {
  setores: [
    { id: 1, nome: 'Triagem', triagem: true, ativo: true },
    { id: 2, nome: 'Financeiro', triagem: false, ativo: true },
  ],
  categorias: [
    { id: 7, nome: 'Notas', ativa: true, padrao: false },
    { id: 9, nome: 'Boletos', ativa: true, padrao: false },
  ],
  cursos: [{ id: 4, nome: 'ADS', setorCoordenacaoId: 2 }],
  fluxos: [
    { id: 6, categoriaId: 7, vigente: versao(1, [etapa('SETOR', 2)]), rascunho: null },
    { id: 7, categoriaId: 9, rascunho: null, vigente: versao(2, [etapa('LIDERANCA_SEMESTRE'), etapa('COORDENACAO_CURSO', null, 48)]) },
  ],
  'respostas-prontas': [],
}

function montar(rotas: Record<string, Rota> = {}, quem = admin, sobre: Record<string, unknown[]> = {}) {
  const leituras = Object.fromEntries(Object.entries({ ...listas, ...sobre }).map(([k, v]) => [`GET /api/admin/${k}`, (() => [200, v]) as Rota]))
  const chamadas = api({ 'GET /api/auth/me': () => [200, quem], ...rotasDaFila([]), ...leituras, ...rotas })
  return chamadas
}

const editor = async () => within(await screen.findByRole('region', { name: 'Editar: Fluxos' }))
const semEditor = () => waitFor(() => expect(screen.queryByRole('region', { name: 'Editar: Fluxos' })).not.toBeInTheDocument())
const gravadas = (chamadas: { metodo: string; url: string; corpo: any }[]) => chamadas.filter((c) => c.metodo !== 'GET').map((c) => [c.metodo, c.url, c.corpo])
const trilha = () => within(screen.getByRole('navigation', { name: 'Trilha' }))
const comRascunho = [{ ...(listas.fluxos[0] as object), rascunho: versao(2, [etapa('COORDENACAO_CURSO')]) }]

type Editor = Awaited<ReturnType<typeof editor>>
const linhas = (e: Editor) => within(e.getByRole('list', { name: 'Caminhos' })).getAllByRole('listitem')
const linha = (e: Editor, n: number) => within(linhas(e)[n - 1])
const botaoDaLinha = (e: Editor, n: number) => e.getByRole('button', { name: new RegExp(`^Caminho ${n}:`) })
const semDialogo = () => waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
async function abrirPainel(e: Editor, n = 1) {
  await userEvent.click(botaoDaLinha(e, n))
  return within(await screen.findByRole('dialog', { name: `Caminho ${n}` }))
}
type Painel = Awaited<ReturnType<typeof abrirPainel>>
async function concluir(painel: Painel) {
  await userEvent.click(painel.getByRole('button', { name: 'Concluir' }))
  await semDialogo()
}
async function noMenu(escopo: Editor | Painel, nome: string, item: string) {
  await userEvent.click(escopo.getByRole('button', { name: nome }))
  await userEvent.click(await screen.findByRole('menuitem', { name: item }))
}
async function comMaisUmaEtapa(e: Editor, destino?: string) {
  const painel = await abrirPainel(e)
  await userEvent.click(painel.getByRole('button', { name: 'Adicionar etapa' }))
  if (destino) await userEvent.selectOptions(painel.getByLabelText('Destino da etapa 3'), destino)
  await concluir(painel)
}
async function escolher(painel: Painel, rotulo: string, ...valores: string[]) {
  await userEvent.click(painel.getByRole('button', { name: new RegExp(`^${rotulo}:`) }))
  const lista = within(await screen.findByRole('listbox', { name: rotulo }))
  for (const valor of valores) await userEvent.click(lista.getByRole('option', { name: valor }))
  await userEvent.keyboard('{Escape}')
  await waitFor(() => expect(screen.queryByRole('listbox')).not.toBeInTheDocument())
}

describe('editor de fluxo na casca', () => {
  it('abre na casca sem diálogo', async () => {
    montar()
    abrir('/univag/cadastros')
    await userEvent.click(await screen.findByRole('tab', { name: 'Fluxos' }))
    await userEvent.click(await within(screen.getByRole('tabpanel', { name: 'Fluxos' })).findByRole('button', { name: 'Boletos' }))

    const e = await editor()
    expect(botaoDaLinha(e, 1)).toHaveTextContent('Liderança da turma → Coordenação do curso')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getAllByRole('navigation').length).toBeGreaterThanOrEqual(2)
    expect(document.querySelector('[data-sidebar=sidebar]')).not.toBeNull()
  })

  it('trilha do editor', async () => {
    montar()
    abrir('/univag/cadastros/fluxos/7')
    await editor()
    const t = trilha()
    expect(t.getByRole('link', { name: 'Cadastros' })).toHaveAttribute('href', '/univag/cadastros')
    expect(t.getByRole('link', { name: 'Fluxos' })).toHaveAttribute('href', '/univag/cadastros?aba=fluxos')
    const atual = t.getByText('Boletos')
    expect(atual).toHaveAttribute('aria-current', 'page')
  })

  it('abre direto pelo endereço', async () => {
    montar()
    abrir('/univag/cadastros/fluxos/7')
    const painel = await abrirPainel(await editor())
    expect(painel.getByLabelText('Destino da etapa 1')).toHaveValue('LIDERANCA_SEMESTRE')
    expect(painel.getByLabelText('Destino da etapa 2')).toHaveValue('COORDENACAO_CURSO')
    expect(painel.queryByLabelText('Destino da etapa 3')).not.toBeInTheDocument()
  })

  it('fluxo inexistente', async () => {
    montar()
    abrir('/univag/cadastros/fluxos/999')
    expect(await screen.findByText('Fluxo não encontrado.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Voltar aos fluxos' })).toHaveAttribute('href', '/univag/cadastros?aba=fluxos')
    expect(screen.queryByRole('region', { name: 'Editar: Fluxos' })).not.toBeInTheDocument()
  })

  it('menu ativo e título', async () => {
    montar()
    abrir('/univag/cadastros/fluxos/7')
    await editor()
    const doMenu = screen.getAllByRole('link', { name: 'Cadastros' }).find((l) => l.closest('[data-sidebar=sidebar]'))!
    expect(doMenu).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Cadastros')
  })

  it('avisos ao voltar à lista', async () => {
    const chamadas = montar({ 'POST /api/admin/fluxos/6/publicar': () => [201, {}], 'DELETE /api/admin/fluxos/6/rascunho': () => [204, undefined] }, admin, { fluxos: comRascunho })
    abrir('/univag/cadastros/fluxos/6')
    const e = await editor()
    await userEvent.click(e.getByRole('button', { name: 'Publicar' }))
    expect(await screen.findByText('Fluxo publicado.')).toBeInTheDocument()
    await semEditor()
    expect(await screen.findByRole('tab', { name: 'Fluxos', selected: true })).toBeInTheDocument()
    expect(gravadas(chamadas)).toEqual([['POST', '/api/admin/fluxos/6/publicar', {}]])
  })

  it('avisos ao descartar', async () => {
    const chamadas = montar({ 'DELETE /api/admin/fluxos/6/rascunho': () => [204, undefined] }, admin, { fluxos: comRascunho })
    abrir('/univag/cadastros/fluxos/6')
    const e = await editor()
    await userEvent.click(e.getByRole('button', { name: 'Mais' }))
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Descartar rascunho' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Descartar rascunho' }))
    expect(await screen.findByText('Rascunho descartado.')).toBeInTheDocument()
    await semEditor()
    expect(await screen.findByRole('tab', { name: 'Fluxos', selected: true })).toBeInTheDocument()
    expect(gravadas(chamadas)).toEqual([['DELETE', '/api/admin/fluxos/6/rascunho', undefined]])
  })
  it('salvar fica no editor', async () => {
    montar({ 'PUT /api/admin/fluxos/7/rascunho': () => [200, versao(3, [])] })
    abrir('/univag/cadastros/fluxos/7')
    const e = await editor()
    await comMaisUmaEtapa(e, 'Coordenação do curso')
    expect(e.getByText('Alterações não salvas')).toBeInTheDocument()
    await userEvent.click(e.getByRole('button', { name: 'Salvar rascunho' }))
    expect(await screen.findByText('Rascunho salvo.')).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Editar: Fluxos' })).toBeInTheDocument()
    expect(e.getByText('Rascunho salvo')).toBeInTheDocument()
  })

  it('sair sem salvar', async () => {
    montar()
    abrir('/univag/cadastros/fluxos/7')
    const e = await editor()
    await comMaisUmaEtapa(e)

    for (const saida of [() => trilha().getByRole('link', { name: 'Fluxos' }), () => trilha().getByRole('link', { name: 'Cadastros' }), () => e.getByRole('button', { name: 'Voltar' })]) {
      await userEvent.click(saida())
      const d = within(await screen.findByRole('dialog', { name: 'Sair sem salvar?' }))
      await userEvent.click(d.getByRole('button', { name: 'Continuar editando' }))
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
      expect(screen.getByRole('region', { name: 'Editar: Fluxos' })).toBeInTheDocument()
      expect(botaoDaLinha(e, 1)).toHaveTextContent('Liderança da turma → Coordenação do curso · 48 h → Escolha o setor')
    }

    await userEvent.click(e.getByRole('button', { name: 'Voltar' }))
    await userEvent.click(within(await screen.findByRole('dialog', { name: 'Sair sem salvar?' })).getByRole('button', { name: 'Sair sem salvar' }))
    await semEditor()
    expect(await screen.findByRole('tab', { name: 'Fluxos', selected: true })).toBeInTheDocument()
  })

  it('sair sem alterações', async () => {
    montar({ 'PUT /api/admin/fluxos/7/rascunho': () => [200, versao(3, [])] })
    abrir('/univag/cadastros/fluxos/7')
    let e = await editor()
    await userEvent.click(trilha().getByRole('link', { name: 'Fluxos' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    await semEditor()
    expect(await screen.findByRole('tab', { name: 'Fluxos', selected: true })).toBeInTheDocument()

    await userEvent.click(await within(screen.getByRole('tabpanel', { name: 'Fluxos' })).findByRole('button', { name: 'Boletos' }))
    e = await editor()
    await comMaisUmaEtapa(e, 'Coordenação do curso')
    await userEvent.click(e.getByRole('button', { name: 'Salvar rascunho' }))
    await screen.findByText('Rascunho salvo.')
    await userEvent.click(e.getByRole('button', { name: 'Voltar' }))
    expect(screen.queryByRole('dialog', { name: 'Sair sem salvar?' })).not.toBeInTheDocument()
    await semEditor()
  })

  it('fechar a aba com alterações', async () => {
    montar()
    abrir('/univag/cadastros/fluxos/7')
    const e = await editor()
    const fechar = () => {
      const ev = new Event('beforeunload', { cancelable: true })
      window.dispatchEvent(ev)
      return ev.defaultPrevented
    }
    expect(fechar()).toBe(false)
    await comMaisUmaEtapa(e)
    expect(fechar()).toBe(true)
  })

  it('fechar a aba com o painel aberto e alterado', async () => {
    montar()
    abrir('/univag/cadastros/fluxos/7')
    const e = await editor()
    const fechar = () => {
      const ev = new Event('beforeunload', { cancelable: true })
      window.dispatchEvent(ev)
      return ev.defaultPrevented
    }
    const painel = await abrirPainel(e)
    expect(fechar()).toBe(false)
    await userEvent.click(painel.getByRole('button', { name: 'Adicionar etapa' }))
    expect(fechar()).toBe(true)
  })

  it('barra lateral com alterações', async () => {
    montar({ 'GET /api/admin/usuarios': () => [200, []] })
    abrir('/univag/cadastros/fluxos/7')
    const e = await editor()
    await comMaisUmaEtapa(e)
    const doMenu = () => screen.getAllByRole('link', { name: 'Usuários' }).find((l) => l.closest('[data-sidebar=sidebar]'))!

    await userEvent.click(doMenu())
    const d = within(await screen.findByRole('dialog', { name: 'Sair sem salvar?' }))
    await userEvent.click(d.getByRole('button', { name: 'Continuar editando' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(botaoDaLinha(e, 1)).toHaveTextContent('→ Escolha o setor')

    await userEvent.click(doMenu())
    await userEvent.click(within(await screen.findByRole('dialog', { name: 'Sair sem salvar?' })).getByRole('button', { name: 'Sair sem salvar' }))
    await semEditor()
    expect(await screen.findByRole('heading', { level: 1, name: 'Usuários' })).toBeInTheDocument()
  })

  it('descartar depois de editar sai sem perguntar', async () => {
    const chamadas = montar({ 'DELETE /api/admin/fluxos/6/rascunho': () => [204, undefined] }, admin, { fluxos: comRascunho })
    abrir('/univag/cadastros/fluxos/6')
    const e = await editor()
    await comMaisUmaEtapa(e)
    expect(e.getByText('Alterações não salvas')).toBeInTheDocument()
    await userEvent.click(e.getByRole('button', { name: 'Mais' }))
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Descartar rascunho' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Descartar rascunho' }))
    expect(await screen.findByText('Rascunho descartado.')).toBeInTheDocument()
    await semEditor()
    expect(screen.queryByRole('dialog', { name: 'Sair sem salvar?' })).not.toBeInTheDocument()
    expect(gravadas(chamadas)).toEqual([['DELETE', '/api/admin/fluxos/6/rascunho', undefined]])
  })
  it('Ctrl+S salva o rascunho', async () => {
    let solta: () => void = () => undefined
    const chamadas = montar({ 'PUT /api/admin/fluxos/7/rascunho': () => new Promise((r) => (solta = () => r([200, versao(3, [])]))) })
    abrir('/univag/cadastros/fluxos/7')
    const e = await editor()
    await comMaisUmaEtapa(e, 'Coordenação do curso')

    expect(fireEvent.keyDown(document.body, { key: 's', ctrlKey: true })).toBe(false)
    await waitFor(() => expect(gravadas(chamadas)).toEqual([['PUT', '/api/admin/fluxos/7/rascunho', { caminhos: [{ condicoes: [], etapas: [etapa('LIDERANCA_SEMESTRE'), etapa('COORDENACAO_CURSO', null, 48), etapa('COORDENACAO_CURSO')] }] }]]))
    expect(fireEvent.keyDown(document.body, { key: 'S', metaKey: true })).toBe(false)
    expect(gravadas(chamadas)).toHaveLength(1)
    solta()
    expect(await screen.findByText('Rascunho salvo.')).toBeInTheDocument()
  })

  it('Atalho com o painel aberto', async () => {
    const chamadas = montar({ 'PUT /api/admin/fluxos/7/rascunho': () => [200, versao(3, [])] })
    abrir('/univag/cadastros/fluxos/7')
    const e = await editor()
    const painel = await abrirPainel(e)
    await userEvent.selectOptions(painel.getByLabelText('Destino da etapa 1'), 'Coordenação do curso')

    expect(fireEvent.keyDown(document.body, { key: 's', ctrlKey: true })).toBe(false)
    expect(fireEvent.keyDown(document.body, { key: 'S', metaKey: true })).toBe(false)
    await new Promise((r) => setTimeout(r, 50))
    expect(gravadas(chamadas)).toEqual([])
    expect(screen.queryByText('Rascunho salvo.')).not.toBeInTheDocument()

    await concluir(painel)
    fireEvent.keyDown(document.body, { key: 's', ctrlKey: true })
    await waitFor(() => expect(gravadas(chamadas)).toEqual([['PUT', '/api/admin/fluxos/7/rascunho', { caminhos: [{ condicoes: [], etapas: [etapa('COORDENACAO_CURSO'), etapa('COORDENACAO_CURSO')] }] }]]))
  })

  it('Voltar do navegador com só o painel alterado pergunta e mantém o painel', async () => {
    montar()
    const { roteador } = abrir('/univag/cadastros?aba=fluxos')
    await userEvent.click(await within(await screen.findByRole('tabpanel', { name: 'Fluxos' })).findByRole('button', { name: 'Boletos' }))
    const painel = await abrirPainel(await editor())
    await userEvent.click(painel.getByRole('button', { name: 'Adicionar etapa' }))

    await act(async () => void (await roteador.navigate(-1)))

    const pergunta = within(await screen.findByRole('dialog', { name: 'Sair sem salvar?' }))
    await userEvent.click(pergunta.getByRole('button', { name: 'Continuar editando' }))
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Sair sem salvar?' })).not.toBeInTheDocument())
    expect(screen.getByRole('dialog', { name: 'Caminho 1' })).toBeInTheDocument()
    expect(painel.getByLabelText('Destino da etapa 3')).toBeInTheDocument()
  })

  it('uma edição feita enquanto salva continua não salva', async () => {
    let solta: () => void = () => undefined
    const chamadas = montar({
      'PUT /api/admin/fluxos/7/rascunho': () => new Promise((r) => (solta = () => r([200, versao(3, [])]))),
      'POST /api/admin/fluxos/7/simular': () => [400, { title: 'Recusado no teste' }],
    })
    abrir('/univag/cadastros/fluxos/7')
    const e = await editor()
    await comMaisUmaEtapa(e, 'Coordenação do curso')
    await userEvent.click(e.getByRole('button', { name: 'Salvar rascunho' }))
    const painel = await abrirPainel(e)
    await userEvent.selectOptions(painel.getByLabelText('Destino da etapa 1'), 'Coordenação do curso')
    await concluir(painel)

    await act(async () => solta())

    expect(await screen.findByText('Rascunho salvo.')).toBeInTheDocument()
    expect(e.getByText('Alterações não salvas')).toBeInTheDocument()
    expect(e.getByRole('button', { name: 'Publicar' })).toBeDisabled()

    await userEvent.click(e.getByRole('button', { name: 'Testar' }))
    const teste = within(await screen.findByRole('dialog', { name: 'Testar um aluno' }))
    await userEvent.selectOptions(teste.getByLabelText('Curso do aluno'), 'ADS')
    await userEvent.selectOptions(teste.getByLabelText('Semestre do aluno'), '2º semestre')
    await userEvent.click(teste.getByRole('button', { name: 'Testar' }))
    await waitFor(() => expect(chamadas.filter((c) => c.metodo === 'POST')).toHaveLength(1))
    const enviado = chamadas.find((c) => c.metodo === 'POST')!.corpo
    expect(enviado.versao).toBe('EDICAO')
    expect(enviado.caminhos[0].etapas[0].destino).toBe('COORDENACAO_CURSO')
    await userEvent.keyboard('{Escape}')
    await semDialogo()

    await userEvent.click(e.getByRole('button', { name: 'Voltar' }))
    expect(await screen.findByRole('dialog', { name: 'Sair sem salvar?' })).toBeInTheDocument()
  })

  it.each([
    ['publica', 'conclui um caminho'],
    ['publica', 'altera o painel'],
    ['descarta', 'conclui um caminho'],
    ['descarta', 'altera o painel'],
  ])('enquanto %s, quem %s é perguntado antes de sair', async (acao, edicao) => {
    let solta: () => void = () => undefined
    let doServidor: unknown[] = comRascunho
    const depoisDe = { publica: { ...(listas.fluxos[0] as object), vigente: versao(2, [etapa('COORDENACAO_CURSO')]) }, descarta: listas.fluxos[0] }
    const adiada: Rota = () => new Promise((r) => (solta = () => {
      doServidor = [depoisDe[acao as keyof typeof depoisDe]]
      r([200, {}])
    }))
    const chamadas = montar({
      'GET /api/admin/fluxos': () => [200, doServidor],
      'POST /api/admin/fluxos/6/publicar': adiada,
      'DELETE /api/admin/fluxos/6/rascunho': adiada,
      'POST /api/admin/fluxos/6/simular': () => [400, { title: 'Recusado no teste' }],
    })
    abrir('/univag/cadastros/fluxos/6')
    const e = await editor()
    if (acao === 'publica') await userEvent.click(e.getByRole('button', { name: 'Publicar' }))
    else {
      await noMenu(e, 'Mais', 'Descartar rascunho')
      await userEvent.click(await screen.findByRole('button', { name: 'Descartar rascunho' }))
      await semDialogo()
    }
    if (edicao === 'conclui um caminho') await comMaisUmaEtapa(e)
    else await userEvent.click((await abrirPainel(e)).getByRole('button', { name: 'Adicionar etapa' }))

    await act(async () => solta())

    const pergunta = within(await screen.findByRole('dialog', { name: 'Sair sem salvar?' }))
    await userEvent.click(pergunta.getByRole('button', { name: 'Continuar editando' }))
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Sair sem salvar?' })).not.toBeInTheDocument())
    if (edicao === 'conclui um caminho') expect(e.getByText('Alterações não salvas')).toBeInTheDocument()
    else {
      expect(screen.getByRole('dialog', { name: 'Caminho 1' })).toBeInTheDocument()
      await userEvent.keyboard('{Escape}')
      await userEvent.click((await dialogoDeDescarte()).getByRole('button', { name: 'Descartar' }))
      await semDialogo()
    }

    expect(e.queryByText('Rascunho salvo')).not.toBeInTheDocument()
    expect(e.getByRole('button', { name: 'Publicar' })).toBeDisabled()
    await userEvent.click(e.getByRole('button', { name: 'Testar' }))
    const teste = within(await screen.findByRole('dialog', { name: 'Testar um aluno' }))
    await userEvent.selectOptions(teste.getByLabelText('Curso do aluno'), 'ADS')
    await userEvent.selectOptions(teste.getByLabelText('Semestre do aluno'), '2º semestre')
    await userEvent.click(teste.getByRole('button', { name: 'Testar' }))
    const versaoTestada = () => chamadas.find((c) => c.url.endsWith('/simular'))?.corpo.versao
    const esperada = acao === 'publica' && edicao === 'altera o painel' ? 'VIGENTE' : 'EDICAO'
    await waitFor(() => expect(versaoTestada()).toBe(esperada))
  })

  it('outras teclas não salvam', async () => {
    const chamadas = montar({ 'PUT /api/admin/fluxos/7/rascunho': () => [200, versao(3, [])] })
    abrir('/univag/cadastros/fluxos/7')
    await editor()
    expect(fireEvent.keyDown(document.body, { key: 'a', ctrlKey: true })).toBe(true)
    expect(fireEvent.keyDown(document.body, { key: 's' })).toBe(true)
    expect(fireEvent.keyDown(document.body, { key: 'z', metaKey: true })).toBe(true)
    await new Promise((r) => setTimeout(r, 50))
    expect(gravadas(chamadas)).toEqual([])
  })
  it('roteador de dados', () => {
    const principal = readFileSync('src/main.tsx', 'utf8')
    const util = readFileSync('src/test/util.tsx', 'utf8')
    expect(principal.match(/createBrowserRouter\(/g)).toHaveLength(1)
    expect(principal.match(/<RouterProvider /g)).toHaveLength(1)
    expect(principal).not.toMatch(/<BrowserRouter/)
    expect(util).toMatch(/createMemoryRouter\(/)
    expect(util).not.toMatch(/<MemoryRouter/)
  })
  it('barra do editor', async () => {
    montar()
    abrir('/univag/cadastros/fluxos/7')
    const e = await editor()
    expect(e.getByText('Publicado v2')).toBeInTheDocument()
    for (const nome of ['Voltar', 'Testar', 'Salvar rascunho', 'Publicar', 'Mais']) expect(e.getByRole('button', { name: nome })).toBeInTheDocument()
    expect(e.queryByRole('tab')).not.toBeInTheDocument()
    expect(e.queryByRole('button', { name: 'Cancelar' })).not.toBeInTheDocument()
    await userEvent.click(e.getByRole('button', { name: 'Mais' }))
    expect(await screen.findByRole('menuitem', { name: 'Descartar rascunho' })).toBeInTheDocument()
  })

  it('endereço do editor', async () => {
    montar()
    abrir('/univag/cadastros/fluxos/abc')
    expect(await screen.findByText('Fluxo não encontrado.')).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Editar: Fluxos' })).not.toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Cadastros')
    const app = readFileSync('src/App.tsx', 'utf8')
    expect(app.match(/path="cadastros\/fluxos\/:id"/g)).toHaveLength(1)
  })

  it('sem o papel de administrador', async () => {
    montar({}, me({ papeis: ['ATENDENTE'], matriculas: [] }))
    abrir('/univag/cadastros/fluxos/7')
    expect(await screen.findByRole('heading', { level: 1, name: 'Fila' })).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Editar: Fluxos' })).not.toBeInTheDocument()
  })
})

const condicao = (atributo: string, ...valores: string[]) => ({ atributo, valores })
const caminho = (condicoes: unknown[], etapas: unknown[], padrao = false) => ({ padrao, condicoes, etapas })
const comCaminhos = (caminhos: unknown[]) => ({ id: 8, categoriaId: 7, vigente: null, rascunho: { numero: 1, caminhos } })
const demais = caminho([], [etapa('SETOR', 2)], true)
const tresCaminhos = comCaminhos([
  caminho([condicao('CURSO', '4'), condicao('TURNO', 'NOTURNO')], [etapa('SETOR', 2, 24), etapa('COORDENACAO_CURSO')]),
  caminho([condicao('SEMESTRE', '3', '4')], [etapa('LIDERANCA_SEMESTRE'), etapa('COORDENACAO_CURSO')]),
  demais,
])
const cursos = [
  { id: 4, nome: 'ADS', setorCoordenacaoId: 2 },
  { id: 5, nome: 'Direito', setorCoordenacaoId: null },
]
const muitosCursos = [...cursos, ...['Enfermagem', 'Farmácia', 'Medicina', 'Nutrição', 'Odontologia', 'Psicologia', 'Veterinária'].map((nome, i) => ({ id: 20 + i, nome, setorCoordenacaoId: null }))]
const abrirOito = async (fluxo: object = tresCaminhos, comCursos: object[] = cursos) => {
  const chamadas = montar({ 'PUT /api/admin/fluxos/8/rascunho': () => [200, versao(2, [])] }, admin, { fluxos: [fluxo], cursos: comCursos })
  abrir('/univag/cadastros/fluxos/8')
  const e = await editor()
  return { chamadas, e }
}
const nomesDosCaminhos = (e: Editor) => e.getAllByRole('button', { name: /^Caminho \d+:/ }).map((b) => b.getAttribute('aria-label'))
const salvarE = async (e: Editor, chamadas: { metodo: string; url: string; corpo: any }[]) => {
  await userEvent.click(e.getByRole('button', { name: 'Salvar rascunho' }))
  await waitFor(() => expect(gravadas(chamadas)).toHaveLength(1))
  return gravadas(chamadas)[0][2].caminhos
}
const opcoesDe = (select: HTMLElement) => within(select).getAllByRole('option').map((o) => o.textContent)
const dialogoDeDescarte = async () => within(await screen.findByRole('dialog', { name: 'Descartar as alterações deste caminho?' }))

describe('lista de caminhos', () => {
  it('mostra a explicação da ordem e uma linha por caminho, com o padrão por último', async () => {
    const { e } = await abrirOito()

    expect(e.getByText('Cada chamado entra no primeiro caminho que combinar com a matrícula do aluno, de cima para baixo.')).toBeInTheDocument()
    expect(linhas(e)).toHaveLength(3)
    expect(nomesDosCaminhos(e)).toEqual(['Caminho 1: Se curso é ADS e turno é Noturno', 'Caminho 2: Se semestre é 3º ou 4º', 'Caminho 3: Para os demais alunos'])
    expect(linha(e, 3).getByText('Padrão')).toBeInTheDocument()
    expect(linha(e, 1).queryByText('Padrão')).not.toBeInTheDocument()
    expect(botaoDaLinha(e, 2)).toHaveTextContent('Liderança da turma → Coordenação do curso')
    expect(e.queryByRole('group', { name: /^Caminho/ })).not.toBeInTheDocument()
    expect(e.queryByText(/canvas/i)).not.toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('Frase das condições', async () => {
    const { e } = await abrirOito(comCaminhos([caminho([condicao('TURNO', 'NOTURNO'), condicao('CURSO', '5')], [etapa('SETOR', 2)]), demais]))

    expect(linha(e, 1).getByText('Se curso é Direito e turno é Noturno')).toBeInTheDocument()
  })

  it('Cadeia na linha', async () => {
    const { e } = await abrirOito(comCaminhos([caminho([condicao('CURSO', '5')], [etapa('COORDENACAO_CURSO', null, 48), etapa('SETOR', 2)]), demais]))

    expect(linha(e, 1).getByText('Coordenação do curso · 48 h → Financeiro')).toBeInTheDocument()
    expect(botaoDaLinha(e, 1)).toHaveAccessibleDescription('Coordenação do curso · 48 h → Financeiro')
  })

  it('Mover caminho', async () => {
    const { e } = await abrirOito()

    await userEvent.click(e.getByRole('button', { name: 'Ações do caminho 2' }))
    expect(screen.getAllByRole('menuitem').map((m) => m.textContent)).toEqual(['Mover para cima', 'Mover para baixo', 'Remover caminho'])
    expect(screen.getByRole('menuitem', { name: 'Mover para baixo' })).toHaveAttribute('aria-disabled', 'true')
    await userEvent.click(screen.getByRole('menuitem', { name: 'Mover para cima' }))

    expect(e.getByRole('status')).toHaveTextContent('Caminho movido para a posição 1')
    expect(e.getByRole('status')).toHaveAttribute('aria-live', 'polite')
    expect(nomesDosCaminhos(e).slice(0, 2)).toEqual(['Caminho 1: Se semestre é 3º ou 4º', 'Caminho 2: Se curso é ADS e turno é Noturno'])
    expect(e.getByText('Alterações não salvas')).toBeInTheDocument()
    await userEvent.click(e.getByRole('button', { name: 'Ações do caminho 1' }))
    expect(screen.getByRole('menuitem', { name: 'Mover para cima' })).toHaveAttribute('aria-disabled', 'true')
  })

  it('mover para baixo e remover pelo menu; o caminho padrão não tem menu', async () => {
    const { e } = await abrirOito()
    expect(e.getAllByRole('button', { name: /^Ações do caminho/ }).map((b) => b.getAttribute('aria-label'))).toEqual(['Ações do caminho 1', 'Ações do caminho 2'])

    await noMenu(e, 'Ações do caminho 1', 'Mover para baixo')
    expect(e.getByRole('status')).toHaveTextContent('Caminho movido para a posição 2')
    await noMenu(e, 'Ações do caminho 2', 'Remover caminho')

    expect(nomesDosCaminhos(e)).toEqual(['Caminho 1: Se semestre é 3º ou 4º', 'Caminho 2: Para os demais alunos'])
  })

  it('adicionar caminho entra antes do padrão', async () => {
    const { e } = await abrirOito()

    await userEvent.click(e.getByRole('button', { name: 'Adicionar caminho' }))

    expect(nomesDosCaminhos(e).slice(2)).toEqual(['Caminho 3: Sem condição ainda', 'Caminho 4: Para os demais alunos'])
    expect(linha(e, 3).getByRole('alert')).toHaveTextContent('Adicione ao menos uma condição.')
    expect(e.getByRole('button', { name: 'Salvar rascunho' })).toBeDisabled()
  })

  it('com 10 caminhos o botão fica desativado com o motivo', async () => {
    const nove = Array.from({ length: 9 }, (_, i) => caminho([condicao('SEMESTRE', String(i + 1))], [etapa('SETOR', 2)]))
    const { e } = await abrirOito(comCaminhos([...nove, demais]))

    expect(e.getByRole('button', { name: 'Adicionar caminho' })).toBeDisabled()
    expect(e.getByText('O fluxo já tem 10 caminhos, o máximo permitido.')).toBeInTheDocument()
  })

  it('Caminho que nunca será usado', async () => {
    const { e } = await abrirOito(comCaminhos([
      caminho([condicao('SEMESTRE', '3', '4')], [etapa('SETOR', 2)]),
      caminho([condicao('TURNO', 'NOTURNO')], [etapa('SETOR', 2)]),
      caminho([condicao('SEMESTRE', '4', '3')], [etapa('SETOR', 2)]),
      demais,
    ]))

    expect(linha(e, 3).getByText('Este caminho nunca será usado: o caminho 1 tem as mesmas condições')).toBeInTheDocument()
    expect(linha(e, 1).queryByText(/nunca será usado/)).not.toBeInTheDocument()
    expect(linha(e, 2).queryByText(/nunca será usado/)).not.toBeInTheDocument()
    const painel = await abrirPainel(e, 3)
    await userEvent.selectOptions(painel.getByLabelText('Destino da etapa 1'), 'Coordenação do curso')
    await concluir(painel)
    expect(e.getByRole('button', { name: 'Salvar rascunho' })).toBeEnabled()
  })

  it('Aviso de atributo vazio', async () => {
    const { e } = await abrirOito(comCaminhos([
      caminho([condicao('TURNO', 'NOTURNO')], [etapa('SETOR', 2)]),
      caminho([condicao('MODALIDADE', 'EAD')], [etapa('SETOR', 2)]),
      caminho([condicao('CURSO', '4')], [etapa('SETOR', 2)]),
      demais,
    ]))

    expect(linha(e, 1).getByText('Matrículas sem turno não entram neste caminho')).toBeInTheDocument()
    expect(linha(e, 2).getByText('Matrículas sem modalidade não entram neste caminho')).toBeInTheDocument()
    expect(linha(e, 3).queryByText(/Matrículas sem/)).not.toBeInTheDocument()
    expect(linha(e, 4).queryByText(/Matrículas sem/)).not.toBeInTheDocument()
  })
})

describe('painel do caminho', () => {
  it('Abrir o caminho', async () => {
    const { e } = await abrirOito()

    const painel = await abrirPainel(e, 2)

    expect(painel.getByRole('group', { name: 'Quem entra' })).toBeInTheDocument()
    expect(painel.getByRole('group', { name: 'Etapas' })).toBeInTheDocument()
    expect(painel.getByRole('button', { name: 'Concluir' })).toBeEnabled()
    expect(painel.getByRole('button', { name: 'Remover caminho' })).toBeInTheDocument()
    expect(screen.getByRole('dialog', { name: 'Caminho 2' }).className).not.toMatch(/(^| )w-full( |$)/)
  })

  it('o caminho padrão não tem condição nem Remover caminho', async () => {
    const { e } = await abrirOito()

    const painel = await abrirPainel(e, 3)

    expect(painel.getByText('Quem não entrar em nenhum caminho acima.')).toBeInTheDocument()
    expect(painel.queryByRole('button', { name: 'Adicionar condição' })).not.toBeInTheDocument()
    expect(painel.queryByRole('button', { name: 'Remover caminho' })).not.toBeInTheDocument()
    expect(painel.getByRole('group', { name: 'Etapas' })).toBeInTheDocument()
  })

  it('Concluir aplica, fechar pergunta', async () => {
    const { e } = await abrirOito(comCaminhos([caminho([condicao('TURNO', 'NOTURNO')], [etapa('SETOR', 2)]), caminho([condicao('CURSO', '5')], [etapa('SETOR', 2)]), demais]), muitosCursos)
    const painel = await abrirPainel(e, 2)
    await escolher(painel, 'Curso', 'Farmácia')

    await userEvent.click(painel.getByRole('button', { name: 'Fechar' }))
    let pergunta = await dialogoDeDescarte()
    await userEvent.click(pergunta.getByRole('button', { name: 'Continuar editando' }))
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Descartar as alterações deste caminho?' })).not.toBeInTheDocument())
    expect(screen.getByRole('dialog', { name: 'Caminho 2' })).toBeInTheDocument()
    expect(painel.getByRole('button', { name: /^Curso:/ })).toHaveTextContent('Direito, Farmácia')

    await userEvent.keyboard('{Escape}')
    pergunta = await dialogoDeDescarte()
    await userEvent.click(pergunta.getByRole('button', { name: 'Descartar' }))
    await semDialogo()

    expect(botaoDaLinha(e, 2)).toHaveAttribute('aria-label', 'Caminho 2: Se curso é Direito')
    expect(e.queryByText('Alterações não salvas')).not.toBeInTheDocument()
  })

  it('Concluir aplica as alterações e deixa o estado Alterações não salvas', async () => {
    const { e } = await abrirOito(comCaminhos([caminho([condicao('CURSO', '5')], [etapa('SETOR', 2)]), demais]), muitosCursos)
    const painel = await abrirPainel(e, 1)
    await escolher(painel, 'Curso', 'Farmácia')
    expect(screen.queryByText('Alterações não salvas')).not.toBeInTheDocument()

    await concluir(painel)

    expect(botaoDaLinha(e, 1)).toHaveAttribute('aria-label', 'Caminho 1: Se curso é Direito ou Farmácia')
    expect(e.getByText('Alterações não salvas')).toBeInTheDocument()
    await waitFor(() => expect(botaoDaLinha(e, 1)).toHaveFocus())
  })

  it('sem alteração, fechar e Concluir não perguntam nem mudam o estado', async () => {
    const { e } = await abrirOito()

    await userEvent.click((await abrirPainel(e, 2)).getByRole('button', { name: 'Fechar' }))
    await semDialogo()
    await concluir(await abrirPainel(e, 1))

    expect(e.getByText('Rascunho salvo')).toBeInTheDocument()
    expect(e.queryByText('Alterações não salvas')).not.toBeInTheDocument()
  })

  it('remover pelo menu da linha leva o foco à linha que ocupa o lugar', async () => {
    const { e } = await abrirOito()

    await noMenu(e, 'Ações do caminho 1', 'Remover caminho')

    await waitFor(() => expect(botaoDaLinha(e, 1)).toHaveFocus())
  })

  it('remover pelo painel leva o foco à linha que ocupa o lugar', async () => {
    const { e } = await abrirOito()

    await userEvent.click((await abrirPainel(e, 2)).getByRole('button', { name: 'Remover caminho' }))
    await semDialogo()

    await waitFor(() => expect(botaoDaLinha(e, 2)).toHaveFocus())
  })

  it('desmarcar e marcar de novo o mesmo valor não conta como alteração', async () => {
    const { e } = await abrirOito()
    const painel = await abrirPainel(e, 2)
    await escolher(painel, 'Semestre', '3º semestre')
    await escolher(painel, 'Semestre', '3º semestre')

    await userEvent.click(painel.getByRole('button', { name: 'Fechar' }))

    await semDialogo()
    expect(e.queryByText('Alterações não salvas')).not.toBeInTheDocument()
  })

  it('Remover caminho tira a linha e fecha o painel', async () => {
    const { e } = await abrirOito()
    const painel = await abrirPainel(e, 1)

    await userEvent.click(painel.getByRole('button', { name: 'Remover caminho' }))
    await semDialogo()

    expect(nomesDosCaminhos(e)).toEqual(['Caminho 1: Se semestre é 3º ou 4º', 'Caminho 2: Para os demais alunos'])
    expect(e.getByText('Alterações não salvas')).toBeInTheDocument()
  })

  it('Busca de curso sem acento', async () => {
    const { e } = await abrirOito(comCaminhos([caminho([condicao('CURSO', '5')], [etapa('SETOR', 2)]), demais]), muitosCursos)
    const painel = await abrirPainel(e, 1)
    await userEvent.click(painel.getByRole('button', { name: /^Curso:/ }))

    await userEvent.type(await screen.findByRole('searchbox', { name: 'Buscar curso' }), 'farm')

    expect(within(screen.getByRole('listbox', { name: 'Curso' })).getAllByRole('option').map((o) => o.textContent)).toEqual(['Farmácia'])
  })

  it('adicionar condição oferece só atributos livres, com os valores em escolha múltipla', async () => {
    const { e, chamadas } = await abrirOito()
    await userEvent.click(e.getByRole('button', { name: 'Adicionar caminho' }))
    expect(e.getByRole('button', { name: 'Salvar rascunho' })).toBeDisabled()
    const painel = await abrirPainel(e, 3)
    expect(painel.getByRole('alert')).toHaveTextContent('Adicione ao menos uma condição.')
    const livres = async () => {
      await userEvent.click(painel.getByRole('button', { name: 'Adicionar condição' }))
      return (await screen.findAllByRole('menuitem')).map((m) => m.textContent)
    }
    const valoresDe = async (rotulo: string) => {
      await userEvent.click(painel.getByRole('button', { name: new RegExp(`^${rotulo}:`) }))
      const nomes = within(await screen.findByRole('listbox', { name: rotulo })).getAllByRole('option').map((o) => o.textContent)
      await userEvent.keyboard('{Escape}')
      await waitFor(() => expect(screen.queryByRole('listbox')).not.toBeInTheDocument())
      return nomes
    }

    expect(await livres()).toEqual(['Curso', 'Semestre', 'Turno', 'Modalidade'])
    await userEvent.click(screen.getByRole('menuitem', { name: 'Curso' }))
    expect(painel.getByRole('alert')).toHaveTextContent('Marque ao menos um valor em curso.')
    expect(await valoresDe('Curso')).toEqual(['ADS', 'Direito'])
    await escolher(painel, 'Curso', 'ADS')
    expect(painel.queryByRole('alert')).not.toBeInTheDocument()

    expect(await livres()).toEqual(['Semestre', 'Turno', 'Modalidade'])
    await userEvent.click(screen.getByRole('menuitem', { name: 'Semestre' }))
    expect(await valoresDe('Semestre')).toHaveLength(12)
    await escolher(painel, 'Semestre', '2º semestre')
    await noMenu(painel, 'Adicionar condição', 'Turno')
    expect(await valoresDe('Turno')).toHaveLength(4)
    await userEvent.click(painel.getByRole('button', { name: 'Remover condição de turno' }))
    await noMenu(painel, 'Adicionar condição', 'Modalidade')
    expect(await valoresDe('Modalidade')).toHaveLength(3)
    await userEvent.click(painel.getByRole('button', { name: 'Remover condição de modalidade' }))
    await concluir(painel)

    const enviados = await salvarE(e, chamadas)
    expect(enviados[2]).toEqual({ condicoes: [condicao('CURSO', '4'), condicao('SEMESTRE', '2')], etapas: [etapa('SETOR', null, null)] })
    expect(enviados.map((c: { condicoes: unknown[] }) => c.condicoes.length)).toEqual([2, 1, 2, 0])
  })

  it('com caminho sem valor, Ctrl+S não envia', async () => {
    const { e, chamadas } = await abrirOito()
    await userEvent.click(e.getByRole('button', { name: 'Adicionar caminho' }))

    expect(fireEvent.keyDown(document.body, { key: 's', ctrlKey: true })).toBe(false)

    expect(chamadas.filter((c) => c.metodo === 'PUT')).toHaveLength(0)
  })

  it('cada etapa diz quando é pulada e a última mostra Fim do caminho, sem prazo', async () => {
    const { e } = await abrirOito()
    const painel = await abrirPainel(e, 1)

    expect(painel.getAllByText('Pulada se o setor estiver inativo')).toHaveLength(1)
    expect(painel.getAllByText('Pulada se o curso não tiver coordenação')).toHaveLength(1)
    expect(painel.getAllByText('Fim do caminho')).toHaveLength(1)
    expect(painel.getByLabelText('Prazo da etapa 1')).toHaveValue('24')
    expect(opcoesDe(painel.getByLabelText('Prazo da etapa 1'))).toEqual(['Sem prazo', '24 h', '48 h', '72 h', 'Personalizado…'])
    expect(painel.queryByLabelText('Prazo da etapa 1 (horas)')).not.toBeInTheDocument()
    expect(painel.queryByLabelText('Prazo da etapa 2')).not.toBeInTheDocument()
    await concluir(painel)

    expect((await abrirPainel(e, 2)).getByText('Pulada se a turma não tiver liderança ou se for atendimento direto')).toBeInTheDocument()
  })

  it('o menu da etapa move e remove', async () => {
    const { e, chamadas } = await abrirOito()
    const painel = await abrirPainel(e, 1)
    await userEvent.click(painel.getByRole('button', { name: 'Ações da etapa 1' }))
    expect(screen.getAllByRole('menuitem').map((m) => m.textContent)).toEqual(['Mover etapa para cima', 'Mover etapa para baixo', 'Remover etapa'])
    expect(screen.getByRole('menuitem', { name: 'Mover etapa para cima' })).toHaveAttribute('aria-disabled', 'true')
    await userEvent.click(screen.getByRole('menuitem', { name: 'Mover etapa para baixo' }))
    expect(painel.getByLabelText('Destino da etapa 1')).toHaveValue('COORDENACAO_CURSO')
    expect(painel.getByLabelText('Destino da etapa 2')).toHaveValue('SETOR')
    await noMenu(painel, 'Ações da etapa 2', 'Mover etapa para cima')
    expect(painel.getByLabelText('Destino da etapa 1')).toHaveValue('SETOR')
    await noMenu(painel, 'Ações da etapa 1', 'Remover etapa')
    expect(painel.queryByLabelText('Destino da etapa 2')).not.toBeInTheDocument()
    await userEvent.click(painel.getByRole('button', { name: 'Ações da etapa 1' }))
    expect(screen.getByRole('menuitem', { name: 'Remover etapa' })).toHaveAttribute('aria-disabled', 'true')
    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('menu')).not.toBeInTheDocument())
    await concluir(painel)

    expect((await salvarE(e, chamadas))[0].etapas).toEqual([etapa('COORDENACAO_CURSO')])
  })

  it('com 5 etapas Adicionar etapa fica desligado', async () => {
    const { e } = await abrirOito()
    const painel = await abrirPainel(e, 1)
    for (let i = 0; i < 3; i++) await userEvent.click(painel.getByRole('button', { name: 'Adicionar etapa' }))

    expect(painel.getByRole('button', { name: 'Adicionar etapa' })).toBeDisabled()
  })

  it('Prazo personalizado', async () => {
    const { e, chamadas } = await abrirOito()
    let painel = await abrirPainel(e, 1)
    await userEvent.selectOptions(painel.getByLabelText('Prazo da etapa 1'), 'Personalizado…')
    const horas = painel.getByLabelText('Prazo da etapa 1 (horas)')
    expect(horas).toHaveValue(24)
    await userEvent.clear(horas)
    await userEvent.type(horas, '36')
    await concluir(painel)
    expect(botaoDaLinha(e, 1)).toHaveTextContent('Financeiro · 36 h → Coordenação do curso')
    expect((await salvarE(e, chamadas))[0].etapas[0]).toEqual(etapa('SETOR', 2, 36))

    painel = await abrirPainel(e, 1)
    expect(within(painel.getByLabelText('Prazo da etapa 1')).getByRole('option', { selected: true })).toHaveTextContent('Personalizado (36 h)')
    expect(painel.getByLabelText('Prazo da etapa 1 (horas)')).toHaveValue(36)
  })

  it('um prazo salvo fora da lista abre como Personalizado', async () => {
    const { e } = await abrirOito(comCaminhos([caminho([condicao('TURNO', 'NOTURNO')], [etapa('SETOR', 2, 36), etapa('COORDENACAO_CURSO')]), demais]))

    const painel = await abrirPainel(e, 1)

    expect(within(painel.getByLabelText('Prazo da etapa 1')).getByRole('option', { selected: true })).toHaveTextContent('Personalizado (36 h)')
    expect(painel.getByLabelText('Prazo da etapa 1 (horas)')).toHaveValue(36)
  })

  it('Prazo fora do limite', async () => {
    const { e } = await abrirOito()
    const painel = await abrirPainel(e, 1)
    await userEvent.selectOptions(painel.getByLabelText('Prazo da etapa 1'), 'Personalizado…')
    const horas = painel.getByLabelText('Prazo da etapa 1 (horas)')
    await userEvent.clear(horas)
    await userEvent.type(horas, '721')

    expect(painel.getByRole('alert')).toHaveTextContent('O prazo vai de 1 a 720 horas.')
    expect(horas).toHaveAttribute('aria-invalid', 'true')
    expect(horas).toHaveAccessibleDescription('O prazo vai de 1 a 720 horas.')
    expect(painel.getByRole('button', { name: 'Concluir' })).toBeDisabled()
    await userEvent.clear(horas)
    expect(painel.getByRole('button', { name: 'Concluir' })).toBeDisabled()
    await userEvent.type(horas, '720')
    expect(painel.queryByRole('alert')).not.toBeInTheDocument()
    expect(painel.getByRole('button', { name: 'Concluir' })).toBeEnabled()
  })

  it('escolher Sem prazo tira o prazo', async () => {
    const { e, chamadas } = await abrirOito()
    const painel = await abrirPainel(e, 1)
    await userEvent.selectOptions(painel.getByLabelText('Prazo da etapa 1'), 'Sem prazo')
    await concluir(painel)

    expect((await salvarE(e, chamadas))[0].etapas[0]).toEqual(etapa('SETOR', 2, null))
  })

  it('salvar envia as condições e zera o prazo da última etapa', async () => {
    const { e, chamadas } = await abrirOito()
    const painel = await abrirPainel(e, 1)
    await userEvent.selectOptions(painel.getByLabelText('Prazo da etapa 1'), 'Personalizado…')
    await userEvent.type(painel.getByLabelText('Prazo da etapa 1 (horas)'), '0')
    await noMenu(painel, 'Ações da etapa 2', 'Remover etapa')
    await userEvent.click(painel.getByRole('button', { name: 'Adicionar etapa' }))
    await concluir(painel)

    const enviados = await salvarE(e, chamadas)

    expect(enviados[0]).toEqual({ condicoes: [condicao('CURSO', '4'), condicao('TURNO', 'NOTURNO')], etapas: [etapa('SETOR', 2, 240), etapa('SETOR', null, null)] })
    expect(enviados[2]).toEqual({ condicoes: [], etapas: [etapa('SETOR', 2)] })
  })

  it('Celular', async () => {
    vi.stubGlobal('matchMedia', (media: string) => ({ media, matches: media.startsWith('(max-width: 767px)'), addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }))
    const { e } = await abrirOito()

    expect(e.getByRole('button', { name: 'Salvar rascunho' }).parentElement?.className).toMatch(/(^| )fixed( |$)/)
    const painel = await abrirPainel(e, 1)

    const folha = screen.getByRole('dialog', { name: 'Caminho 1' })
    expect(folha.className).toMatch(/(^| )w-full( |$)/)
    expect(folha.className).toMatch(/(^| )max-w-none( |$)/)
    expect(painel.getByRole('button', { name: 'Concluir' }).className).toMatch(/max-md:h-11/)
  })
})
