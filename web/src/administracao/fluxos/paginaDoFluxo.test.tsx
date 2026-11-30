import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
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

describe('editor de fluxo na casca', () => {
  it('abre na casca sem diálogo', async () => {
    montar()
    abrir('/univag/cadastros')
    await userEvent.click(await screen.findByRole('tab', { name: 'Fluxos' }))
    await userEvent.click(await within(screen.getByRole('tabpanel', { name: 'Fluxos' })).findByRole('button', { name: 'Boletos' }))

    const e = await editor()
    expect(e.getByLabelText('Destino da etapa 1')).toHaveValue('LIDERANCA_SEMESTRE')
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
    const e = await editor()
    expect(e.getByLabelText('Destino da etapa 1')).toHaveValue('LIDERANCA_SEMESTRE')
    expect(e.getByLabelText('Destino da etapa 2')).toHaveValue('COORDENACAO_CURSO')
    expect(e.queryByLabelText('Destino da etapa 3')).not.toBeInTheDocument()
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
    await userEvent.click(e.getByRole('button', { name: 'Adicionar etapa' }))
    expect(e.getByText('Alterações não salvas')).toBeInTheDocument()
    await userEvent.selectOptions(e.getByLabelText('Destino da etapa 3'), 'Coordenação do curso')
    await userEvent.click(e.getByRole('button', { name: 'Salvar rascunho' }))
    expect(await screen.findByText('Rascunho salvo.')).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Editar: Fluxos' })).toBeInTheDocument()
    expect(e.getByText('Rascunho salvo')).toBeInTheDocument()
  })

  it('sair sem salvar', async () => {
    montar()
    abrir('/univag/cadastros/fluxos/7')
    const e = await editor()
    await userEvent.click(e.getByRole('button', { name: 'Adicionar etapa' }))

    for (const saida of [() => trilha().getByRole('link', { name: 'Fluxos' }), () => trilha().getByRole('link', { name: 'Cadastros' }), () => e.getByRole('button', { name: 'Voltar' })]) {
      await userEvent.click(saida())
      const d = within(await screen.findByRole('dialog', { name: 'Sair sem salvar?' }))
      await userEvent.click(d.getByRole('button', { name: 'Continuar editando' }))
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
      expect(screen.getByRole('region', { name: 'Editar: Fluxos' })).toBeInTheDocument()
      expect(e.getByLabelText('Destino da etapa 3')).toBeInTheDocument()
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
    await userEvent.click(e.getByRole('button', { name: 'Adicionar etapa' }))
    await userEvent.selectOptions(e.getByLabelText('Destino da etapa 3'), 'Coordenação do curso')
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
    await userEvent.click(e.getByRole('button', { name: 'Adicionar etapa' }))
    expect(fechar()).toBe(true)
  })

  it('barra lateral com alterações', async () => {
    montar({ 'GET /api/admin/usuarios': () => [200, []] })
    abrir('/univag/cadastros/fluxos/7')
    const e = await editor()
    await userEvent.click(e.getByRole('button', { name: 'Adicionar etapa' }))
    const doMenu = () => screen.getAllByRole('link', { name: 'Usuários' }).find((l) => l.closest('[data-sidebar=sidebar]'))!

    await userEvent.click(doMenu())
    const d = within(await screen.findByRole('dialog', { name: 'Sair sem salvar?' }))
    await userEvent.click(d.getByRole('button', { name: 'Continuar editando' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(e.getByLabelText('Destino da etapa 3')).toBeInTheDocument()

    await userEvent.click(doMenu())
    await userEvent.click(within(await screen.findByRole('dialog', { name: 'Sair sem salvar?' })).getByRole('button', { name: 'Sair sem salvar' }))
    await semEditor()
    expect(await screen.findByRole('heading', { level: 1, name: 'Usuários' })).toBeInTheDocument()
  })

  it('descartar depois de editar sai sem perguntar', async () => {
    const chamadas = montar({ 'DELETE /api/admin/fluxos/6/rascunho': () => [204, undefined] }, admin, { fluxos: comRascunho })
    abrir('/univag/cadastros/fluxos/6')
    const e = await editor()
    await userEvent.click(e.getByRole('button', { name: 'Adicionar etapa' }))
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
    await userEvent.click(e.getByRole('button', { name: 'Adicionar etapa' }))
    await userEvent.selectOptions(e.getByLabelText('Destino da etapa 3'), 'Coordenação do curso')

    expect(fireEvent.keyDown(document.body, { key: 's', ctrlKey: true })).toBe(false)
    await waitFor(() => expect(gravadas(chamadas)).toEqual([['PUT', '/api/admin/fluxos/7/rascunho', { caminhos: [{ condicoes: [], etapas: [etapa('LIDERANCA_SEMESTRE'), etapa('COORDENACAO_CURSO', null, 48), etapa('COORDENACAO_CURSO')] }] }]]))
    expect(fireEvent.keyDown(document.body, { key: 'S', metaKey: true })).toBe(false)
    expect(gravadas(chamadas)).toHaveLength(1)
    solta()
    expect(await screen.findByText('Rascunho salvo.')).toBeInTheDocument()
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
    for (const nome of ['Voltar', 'Simular', 'Salvar rascunho', 'Publicar', 'Mais']) expect(e.getByRole('button', { name: nome })).toBeInTheDocument()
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
const tresCaminhos = comCaminhos([
  caminho([condicao('CURSO', '4'), condicao('TURNO', 'NOTURNO')], [etapa('SETOR', 2, 24), etapa('COORDENACAO_CURSO')]),
  caminho([condicao('SEMESTRE', '3', '4')], [etapa('LIDERANCA_SEMESTRE'), etapa('COORDENACAO_CURSO')]),
  caminho([], [etapa('SETOR', 2)], true),
])
const cursos = [
  { id: 4, nome: 'ADS', setorCoordenacaoId: 2 },
  { id: 5, nome: 'Direito', setorCoordenacaoId: null },
]
const abrirOito = async (fluxo: object = tresCaminhos) => {
  const chamadas = montar({ 'PUT /api/admin/fluxos/8/rascunho': () => [200, versao(2, [])] }, admin, { fluxos: [fluxo], cursos })
  abrir('/univag/cadastros/fluxos/8')
  const e = await editor()
  return { chamadas, e, caminho: (n: number) => within(e.getByRole('group', { name: `Caminho ${n}` })) }
}

describe('editor de caminhos', () => {
  it('mostra os cartões numerados com a frase das condições e o padrão por último', async () => {
    const { e, caminho } = await abrirOito()

    expect(caminho(1).getByText('Se curso é ADS e turno é Noturno')).toBeInTheDocument()
    expect(caminho(2).getByText('Se semestre é 3º ou 4º')).toBeInTheDocument()
    expect(caminho(3).getByText('Para os demais alunos')).toBeInTheDocument()
    expect(e.queryByRole('button', { name: 'Mover caminho 3 para cima' })).not.toBeInTheDocument()
    expect(e.queryByRole('button', { name: 'Remover caminho 3' })).not.toBeInTheDocument()
    expect(e.getAllByRole('button', { name: /^Remover caminho/ }).map((b) => b.getAttribute('aria-label'))).toEqual(['Remover caminho 1', 'Remover caminho 2'])
    expect(e.queryByText(/canvas/i)).not.toBeInTheDocument()
  })

  it('adicionar caminho entra antes do padrão e some com 10 caminhos, dizendo o motivo', async () => {
    const { e, caminho } = await abrirOito()
    await userEvent.click(e.getByRole('button', { name: 'Adicionar caminho' }))

    expect(e.getAllByRole('group', { name: /^Caminho \d+$/ })).toHaveLength(4)
    expect(caminho(4).getByText('Para os demais alunos')).toBeInTheDocument()
    expect(caminho(3).queryByText('Para os demais alunos')).not.toBeInTheDocument()
  })

  it('com 10 caminhos o botão fica desativado com o motivo', async () => {
    const nove = Array.from({ length: 9 }, (_, i) => caminho([condicao('SEMESTRE', String(i + 1))], [etapa('SETOR', 2)]))
    const { e } = await abrirOito(comCaminhos([...nove, caminho([], [etapa('SETOR', 2)], true)]))

    expect(e.getByRole('button', { name: 'Adicionar caminho' })).toBeDisabled()
    expect(e.getByText('O fluxo já tem 10 caminhos, o máximo permitido.')).toBeInTheDocument()
  })

  it('mover o caminho 2 para cima troca a ordem e anuncia a posição', async () => {
    const { e, caminho } = await abrirOito()

    await userEvent.click(e.getByRole('button', { name: 'Mover caminho 2 para cima' }))

    expect(e.getByRole('status')).toHaveTextContent('Caminho movido para a posição 1')
    expect(caminho(1).getByText('Se semestre é 3º ou 4º')).toBeInTheDocument()
    expect(caminho(2).getByText('Se curso é ADS e turno é Noturno')).toBeInTheDocument()
    expect(e.getByRole('button', { name: 'Mover caminho 1 para cima' })).toBeDisabled()
  })

  it('adicionar condição oferece só atributos livres, com os valores em caixas marcáveis', async () => {
    const { e, chamadas, caminho } = await abrirOito()
    await userEvent.click(e.getByRole('button', { name: 'Adicionar caminho' }))
    const novo = caminho(3)
    expect(novo.getByRole('alert')).toHaveTextContent('Adicione ao menos uma condição.')
    expect(e.getByRole('button', { name: 'Salvar rascunho' })).toBeDisabled()

    await userEvent.click(novo.getByRole('button', { name: 'Adicionar condição' }))
    expect(within(novo.getByLabelText('Atributo da nova condição')).getAllByRole('option').map((o) => o.textContent)).toEqual(['Semestre', 'Turno', 'Modalidade'])
    expect(novo.getAllByRole('checkbox').map((c) => c.closest('label')?.textContent)).toEqual(['ADS', 'Direito'])
    expect(novo.getByRole('alert')).toHaveTextContent('Marque ao menos um valor em curso.')
    expect(e.getByRole('button', { name: 'Salvar rascunho' })).toBeDisabled()
    expect(fireEvent.keyDown(document.body, { key: 's', ctrlKey: true })).toBe(false)
    expect(chamadas.filter((c) => c.metodo === 'PUT')).toHaveLength(0)

    await userEvent.click(novo.getByRole('checkbox', { name: 'ADS' }))
    expect(novo.queryByRole('alert')).not.toBeInTheDocument()
    await userEvent.selectOptions(novo.getByLabelText('Atributo da nova condição'), 'Semestre')
    await userEvent.click(novo.getByRole('button', { name: 'Adicionar condição' }))
    expect(within(novo.getByRole('group', { name: 'Semestre' })).getAllByRole('checkbox')).toHaveLength(12)
    await userEvent.click(within(novo.getByRole('group', { name: 'Semestre' })).getByRole('checkbox', { name: '2º semestre' }))
    await userEvent.selectOptions(novo.getByLabelText('Atributo da nova condição'), 'Turno')
    await userEvent.click(novo.getByRole('button', { name: 'Adicionar condição' }))
    expect(within(novo.getByRole('group', { name: 'Turno' })).getAllByRole('checkbox')).toHaveLength(4)
    await userEvent.click(novo.getByRole('button', { name: 'Remover condição de turno' }))
    await userEvent.selectOptions(novo.getByLabelText('Atributo da nova condição'), 'Modalidade')
    await userEvent.click(novo.getByRole('button', { name: 'Adicionar condição' }))
    expect(within(novo.getByRole('group', { name: 'Modalidade' })).getAllByRole('checkbox')).toHaveLength(3)
    await userEvent.click(novo.getByRole('button', { name: 'Remover condição de modalidade' }))

    await userEvent.click(e.getByRole('button', { name: 'Salvar rascunho' }))
    await waitFor(() => expect(gravadas(chamadas).at(-1)?.[2].caminhos[2]).toEqual({ condicoes: [condicao('CURSO', '4'), condicao('SEMESTRE', '2')], etapas: [etapa('SETOR', null, null)] }))
    expect(gravadas(chamadas).at(-1)?.[2].caminhos.map((c: { condicoes: unknown[] }) => c.condicoes.length)).toEqual([2, 1, 2, 0])
  })

  it('cada etapa diz quando é pulada e a última mostra Fim do caminho, sem prazo', async () => {
    const { caminho } = await abrirOito()
    const primeiro = caminho(1)

    expect(primeiro.getAllByText('Pulada se o setor estiver inativo')).toHaveLength(1)
    expect(primeiro.getAllByText('Pulada se o curso não tiver coordenação')).toHaveLength(1)
    expect(caminho(2).getByText('Pulada se a turma não tiver liderança ou se for atendimento direto')).toBeInTheDocument()
    expect(primeiro.getAllByText('Fim do caminho')).toHaveLength(1)
    expect(primeiro.getByLabelText('Prazo da etapa 1 (horas)')).toHaveValue(24)
    expect(primeiro.queryByLabelText('Prazo da etapa 2 (horas)')).not.toBeInTheDocument()
  })

  it('caminho com as mesmas condições avisa que nunca será usado, sem bloquear', async () => {
    const igual = comCaminhos([
      caminho([condicao('SEMESTRE', '3', '4')], [etapa('SETOR', 2)]),
      caminho([condicao('TURNO', 'NOTURNO')], [etapa('SETOR', 2)]),
      caminho([condicao('SEMESTRE', '4', '3')], [etapa('SETOR', 2)]),
      caminho([], [etapa('SETOR', 2)], true),
    ])
    const { e, caminho: c } = await abrirOito(igual)

    expect(c(3).getByText('Este caminho nunca será usado: o caminho 1 tem as mesmas condições')).toBeInTheDocument()
    expect(c(1).queryByText(/nunca será usado/)).not.toBeInTheDocument()
    expect(c(2).queryByText(/nunca será usado/)).not.toBeInTheDocument()
    await userEvent.selectOptions(c(3).getByLabelText('Destino da etapa 1'), 'Coordenação do curso')
    expect(e.getByRole('button', { name: 'Salvar rascunho' })).toBeEnabled()
  })

  it('condição de turno ou modalidade avisa que matrícula sem o dado fica de fora', async () => {
    const { caminho: c } = await abrirOito(comCaminhos([
      caminho([condicao('TURNO', 'NOTURNO')], [etapa('SETOR', 2)]),
      caminho([condicao('MODALIDADE', 'EAD')], [etapa('SETOR', 2)]),
      caminho([condicao('CURSO', '4')], [etapa('SETOR', 2)]),
      caminho([], [etapa('SETOR', 2)], true),
    ]))

    expect(c(1).getByText('Matrículas sem turno não entram neste caminho')).toBeInTheDocument()
    expect(c(2).getByText('Matrículas sem modalidade não entram neste caminho')).toBeInTheDocument()
    expect(c(3).queryByText(/Matrículas sem/)).not.toBeInTheDocument()
    expect(c(4).queryByText(/Matrículas sem/)).not.toBeInTheDocument()
  })

  it('salvar envia as condições e zera o prazo da última etapa', async () => {
    const { e, chamadas, caminho } = await abrirOito()
    await userEvent.type(caminho(1).getByLabelText('Prazo da etapa 1 (horas)'), '0')
    await userEvent.click(caminho(1).getByRole('button', { name: 'Remover etapa 2' }))
    await userEvent.click(caminho(1).getByRole('button', { name: 'Adicionar etapa' }))

    await userEvent.click(e.getByRole('button', { name: 'Salvar rascunho' }))

    await waitFor(() => expect(gravadas(chamadas)).toHaveLength(1))
    expect(gravadas(chamadas)[0][2].caminhos[0]).toEqual({ condicoes: [condicao('CURSO', '4'), condicao('TURNO', 'NOTURNO')], etapas: [etapa('SETOR', 2, 240), etapa('SETOR', null, null)] })
    expect(gravadas(chamadas)[0][2].caminhos[2]).toEqual({ condicoes: [], etapas: [etapa('SETOR', 2)] })
  })
})
