import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { abrir, api, me, type Rota } from '../../test/util'
import type { Destino } from '../comum'

const admin = me({ papeis: ['ADMINISTRADOR'], matriculas: [] })
const etapa = (destino: string, setorId: number | null = null, prazoHoras: number | null = null) => ({ destino: destino as Destino, setorId, prazoHoras })
const condicao = (atributo: string, ...valores: string[]) => ({ atributo, valores })
const caminho = (condicoes: unknown[], etapas: unknown[], padrao = false) => ({ padrao, condicoes, etapas })
const demais = caminho([], [etapa('SETOR', 2)], true)
const noturno = { numero: 1, caminhos: [caminho([condicao('TURNO', 'NOTURNO')], [etapa('SETOR', 2)]), demais] }
const quatro = {
  numero: 2,
  caminhos: [
    caminho([condicao('CURSO', '4')], [etapa('SETOR', 2)]),
    caminho([condicao('MODALIDADE', 'EAD')], [etapa('SETOR', 2)]),
    caminho([condicao('SEMESTRE', '2')], [etapa('LIDERANCA_SEMESTRE', null, 24), etapa('COORDENACAO_CURSO', null, 48), etapa('SETOR', 2)]),
    demais,
  ],
}
const listas: Record<string, unknown[]> = {
  setores: [{ id: 2, nome: 'Financeiro', triagem: false, ativo: true }],
  categorias: [{ id: 6, nome: 'Provas', ativa: true, padrao: false }],
  cursos: [
    { id: 4, nome: 'Direito', setorCoordenacaoId: null },
    { id: 5, nome: 'Enfermagem', setorCoordenacaoId: 3 },
  ],
  fluxos: [
    { id: 6, categoriaId: 6, vigente: noturno, rascunho: null },
    { id: 8, categoriaId: 6, vigente: noturno, rascunho: quatro },
    { id: 9, categoriaId: 6, vigente: null, rascunho: null },
  ],
  'respostas-prontas': [],
}

const resolvida = (ordem: number, destino: string, setor: string) => ({ ordem, destino, setor, situacao: 'RESOLVIDA', motivo: null })
const pulada = (ordem: number, destino: string, motivo: string) => ({ ordem, destino, setor: null, situacao: 'NAO_RESOLVIDA', motivo })
const avaliado = (ordem: number, falhou: string | null) => ({ ordem, casa: falhou === null, falhou })
const noPrimeiro = { etapas: [resolvida(1, 'SETOR', 'Financeiro')], inicial: 'Financeiro', caminho: { ordem: 1, padrao: false }, caminhos: [avaliado(1, null)] }
const noTerceiro = {
  etapas: [pulada(1, 'LIDERANCA_SEMESTRE', 'Sem liderança disponível'), resolvida(2, 'COORDENACAO_CURSO', 'Coordenação de Enfermagem'), resolvida(3, 'SETOR', 'Financeiro')],
  inicial: 'Coordenação de Enfermagem',
  caminho: { ordem: 3, padrao: false },
  caminhos: [avaliado(1, 'CURSO'), avaliado(2, 'MODALIDADE'), avaliado(3, null)],
}

type Aluno = { curso: string; semestre: string; turno?: string; modalidade?: string }
const aluno: Aluno = { curso: 'Enfermagem', semestre: '2º semestre', modalidade: 'Presencial' }

async function tela(simular: Rota = () => [200, noPrimeiro], fluxo = 6) {
  const leituras = Object.fromEntries(Object.entries(listas).map(([k, v]) => [`GET /api/admin/${k}`, (() => [200, v]) as Rota]))
  const chamadas = api({ 'GET /api/auth/me': () => [200, admin], ...leituras, [`POST /api/admin/fluxos/${fluxo}/simular`]: simular, [`PUT /api/admin/fluxos/${fluxo}/rascunho`]: () => [200, quatro] })
  abrir('/univag/cadastros/fluxos/' + fluxo)
  const editor = within(await screen.findByRole('region', { name: 'Editar: Fluxos' }))
  return { editor, chamadas }
}

type Editor = Awaited<ReturnType<typeof tela>>['editor']
const botao = (editor: Editor) => editor.getByRole('button', { name: 'Testar' })
const linha = (editor: Editor, n: number) => within(within(editor.getByRole('list', { name: 'Caminhos' })).getAllByRole('listitem')[n - 1])
const posts = (chamadas: { metodo: string; corpo: any }[]) => chamadas.filter((c) => c.metodo === 'POST')
const dialogo = async () => within(await screen.findByRole('dialog', { name: 'Testar um aluno' }))
const semDialogo = () => waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())

async function preencher(d: Awaited<ReturnType<typeof dialogo>>, a: Aluno) {
  await userEvent.selectOptions(d.getByLabelText('Curso do aluno'), a.curso)
  await userEvent.selectOptions(d.getByLabelText('Semestre do aluno'), a.semestre)
  if (a.turno) await userEvent.selectOptions(d.getByLabelText('Turno do aluno (opcional)'), a.turno)
  if (a.modalidade) await userEvent.selectOptions(d.getByLabelText('Modalidade do aluno (opcional)'), a.modalidade)
}

async function testar(editor: Editor, a: Aluno = aluno) {
  await userEvent.click(botao(editor))
  const d = await dialogo()
  await preencher(d, a)
  await userEvent.click(d.getByRole('button', { name: 'Testar' }))
  await semDialogo()
}

async function mudarCaminho(editor: Editor, n: number) {
  await userEvent.click(editor.getByRole('button', { name: new RegExp(`^Caminho ${n}:`) }))
  const painel = within(await screen.findByRole('dialog', { name: `Caminho ${n}` }))
  await userEvent.selectOptions(painel.getByLabelText('Destino da etapa 1'), 'Coordenação do curso')
  await userEvent.click(painel.getByRole('button', { name: 'Concluir' }))
  await semDialogo()
}

const corpo = { cursoId: 5, semestre: 2, turno: null, modalidade: 'PRESENCIAL' }

describe('diálogo Testar', () => {
  it('C33 Testar fica habilitado e, sem curso e semestre, mostra a dica sem chamar a API', async () => {
    const { editor, chamadas } = await tela()
    expect(botao(editor)).toBeEnabled()
    await userEvent.click(botao(editor))
    const d = await dialogo()
    expect(d.queryByText('Escolha o curso e o semestre.')).not.toBeInTheDocument()

    await userEvent.click(d.getByRole('button', { name: 'Testar' }))
    expect(d.getByText('Escolha o curso e o semestre.')).toBeInTheDocument()
    await userEvent.selectOptions(d.getByLabelText('Curso do aluno'), 'Enfermagem')
    await userEvent.click(d.getByRole('button', { name: 'Testar' }))
    expect(d.getByText('Escolha o curso e o semestre.')).toBeInTheDocument()
    expect(posts(chamadas)).toHaveLength(0)
  })

  it('C33 com curso e semestre a dica some e o botão só desabilita durante a requisição', async () => {
    let liberar: (r: [number, unknown]) => void = () => {}
    const { editor, chamadas } = await tela(() => new Promise((r) => (liberar = r)))
    await userEvent.click(botao(editor))
    const d = await dialogo()
    await userEvent.click(d.getByRole('button', { name: 'Testar' }))
    await preencher(d, aluno)
    expect(d.queryByText('Escolha o curso e o semestre.')).not.toBeInTheDocument()
    const enviar = () => d.getByRole('button', { name: /^Test(ar|ando…)$/ })

    await userEvent.click(enviar())
    await waitFor(() => expect(enviar()).toBeDisabled())
    expect(posts(chamadas)).toHaveLength(1)
    liberar([200, noPrimeiro])
    await semDialogo()
    expect(botao(editor)).toBeEnabled()
    expect(linha(editor, 1).getByText('Este aluno entra aqui')).toBeInTheDocument()
  })

  it('C33 Testar fica desabilitado quando o fluxo não tem versão vigente nem rascunho e não chama a API', async () => {
    const { editor, chamadas } = await tela(undefined, 9)

    await waitFor(() => expect(botao(editor)).toBeDisabled())
    await userEvent.click(botao(editor))

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(posts(chamadas)).toHaveLength(0)
  })

  it('C33 com versão vigente o mesmo botão volta a ficar habilitado', async () => {
    const { editor } = await tela()

    expect(botao(editor)).toBeEnabled()
  })

  it('sem alterações e sem rascunho testa a versão vigente, com turno e modalidade opcionais', async () => {
    const { editor, chamadas } = await tela()

    await testar(editor, { curso: 'Enfermagem', semestre: '3º semestre' })
    expect(posts(chamadas)[0].corpo).toEqual({ versao: 'VIGENTE', cursoId: 5, semestre: 3, turno: null, modalidade: null })

    await testar(editor, { curso: 'Enfermagem', semestre: '3º semestre', turno: 'Noturno', modalidade: 'EAD' })
    expect(posts(chamadas)[1].corpo).toEqual({ versao: 'VIGENTE', cursoId: 5, semestre: 3, turno: 'NOTURNO', modalidade: 'EAD' })
  })

  it('sem alterações e com rascunho testa o rascunho', async () => {
    const { editor, chamadas } = await tela(() => [200, noTerceiro], 8)

    await testar(editor)

    expect(posts(chamadas)[0].corpo).toEqual({ versao: 'RASCUNHO', ...corpo })
  })

  it('com alterações não salvas testa a edição, com os caminhos da tela, e o estado não muda', async () => {
    const { editor, chamadas } = await tela()
    await mudarCaminho(editor, 1)

    await testar(editor)

    expect(posts(chamadas)[0].corpo).toEqual({
      versao: 'EDICAO',
      ...corpo,
      caminhos: [
        { condicoes: [condicao('TURNO', 'NOTURNO')], etapas: [etapa('COORDENACAO_CURSO')] },
        { condicoes: [], etapas: [etapa('SETOR', 2)] },
      ],
    })
    expect(editor.getByText('Alterações não salvas')).toBeInTheDocument()
    expect(chamadas.filter((c) => c.metodo === 'PUT')).toHaveLength(0)
  })

  it('depois de salvar testa o rascunho', async () => {
    const { editor, chamadas } = await tela()
    await mudarCaminho(editor, 1)
    await userEvent.click(editor.getByRole('button', { name: 'Salvar rascunho' }))
    await screen.findByText('Rascunho salvo.')

    await testar(editor)

    expect(posts(chamadas)[0].corpo).toEqual({ versao: 'RASCUNHO', ...corpo })
  })

  it('um erro da API aparece no diálogo e não muda a lista', async () => {
    let tentativa = 0
    const { editor, chamadas } = await tela(() => (++tentativa === 1 ? [200, noPrimeiro] : [400, { status: 400, detail: 'Escolha um setor ativo da instituição.' }]))
    await testar(editor)
    const antes = editor.getByRole('list', { name: 'Caminhos' }).textContent
    await userEvent.click(editor.getByRole('button', { name: 'Alterar' }))
    const d = await dialogo()

    await userEvent.click(d.getByRole('button', { name: 'Testar' }))

    expect(await d.findByRole('alert')).toHaveTextContent('Escolha um setor ativo da instituição.')
    await userEvent.keyboard('{Escape}')
    await semDialogo()
    expect(editor.getByRole('list', { name: 'Caminhos' }).textContent).toBe(antes)
    expect(chamadas.filter((c) => c.metodo !== 'GET').map((c) => c.metodo)).toEqual(['POST', 'POST'])
  })

  it('Sair do teste devolve o foco ao botão Testar', async () => {
    const { editor } = await tela()
    await testar(editor)

    await userEvent.click(editor.getByRole('button', { name: 'Sair do teste' }))

    expect(botao(editor)).toHaveFocus()
  })
})

describe('resultado do teste na lista', () => {
  it('a resposta que chega depois de uma edição é descartada', async () => {
    let responder: () => void = () => undefined
    const { editor, chamadas } = await tela(() => new Promise((r) => (responder = () => r([200, noPrimeiro]))))
    await userEvent.click(botao(editor))
    const d = await dialogo()
    await preencher(d, aluno)
    await userEvent.click(d.getByRole('button', { name: 'Testar' }))
    await waitFor(() => expect(posts(chamadas)).toHaveLength(1))
    await userEvent.keyboard('{Escape}')
    await semDialogo()
    await mudarCaminho(editor, 1)

    await act(async () => {
      responder()
      await new Promise((r) => setTimeout(r, 50))
    })

    expect(editor.queryByText(/^Testando:/)).not.toBeInTheDocument()
    expect(editor.queryByText('Este aluno entra aqui')).not.toBeInTheDocument()
  })

  const retidas = async (...respostas: unknown[]) => {
    const responder: (() => void)[] = []
    let n = 0
    const montada = await tela(() => {
      const resposta = respostas[n++]
      return new Promise((r) => responder.push(() => r([200, resposta])))
    })
    return { ...montada, responder }
  }
  const chegar = (responder: () => void) =>
    act(async () => {
      responder()
      await new Promise((r) => setTimeout(r, 50))
    })
  const enviar = async (editor: Editor, a: Aluno = aluno) => {
    await userEvent.click(botao(editor))
    const d = await dialogo()
    await preencher(d, a)
    await userEvent.click(d.getByRole('button', { name: 'Testar' }))
  }
  const fechar = async () => {
    await userEvent.keyboard('{Escape}')
    await semDialogo()
  }
  const outro: Aluno = { curso: 'Direito', semestre: '3º semestre' }

  it('Fechar o diálogo durante o envio', async () => {
    const { editor, responder } = await retidas(noPrimeiro)
    await enviar(editor)
    await fechar()

    await chegar(responder[0])

    expect(editor.queryByText(/^Testando:/)).not.toBeInTheDocument()
    expect(editor.queryByText('Este aluno entra aqui')).not.toBeInTheDocument()
  })

  it('depois de Sair do teste a resposta atrasada não traz a faixa de volta', async () => {
    const { editor, responder } = await retidas(noPrimeiro, noPrimeiro)
    await enviar(editor)
    await chegar(responder[0])
    await userEvent.click(editor.getByRole('button', { name: 'Alterar' }))
    await userEvent.click((await dialogo()).getByRole('button', { name: 'Testar' }))
    await fechar()
    await userEvent.click(editor.getByRole('button', { name: 'Sair do teste' }))

    await chegar(responder[1])

    expect(editor.queryByText(/^Testando:/)).not.toBeInTheDocument()
  })

  it('a resposta antiga não fecha o diálogo reaberto', async () => {
    const { editor, responder } = await retidas(noPrimeiro)
    await enviar(editor)
    await fechar()
    await userEvent.click(botao(editor))
    await dialogo()

    await chegar(responder[0])

    expect(screen.getByRole('dialog', { name: 'Testar um aluno' })).toBeInTheDocument()
    expect(editor.queryByText(/^Testando:/)).not.toBeInTheDocument()
  })

  it('com respostas fora de ordem vale o pedido mais novo', async () => {
    const { editor, responder } = await retidas(noTerceiro, noPrimeiro)
    await enviar(editor)
    await fechar()
    await enviar(editor, outro)

    await chegar(responder[1])
    await chegar(responder[0])

    expect(editor.getByText(/^Testando: Direito, 3º semestre/)).toBeInTheDocument()
    expect(editor.queryByText(/^Testando: Enfermagem/)).not.toBeInTheDocument()
  })

  it.each([
    ['mover', async (editor: Editor) => {
      await userEvent.click(editor.getByRole('button', { name: 'Ações do caminho 2' }))
      await userEvent.click(await screen.findByRole('menuitem', { name: 'Mover para cima' }))
    }],
    ['remover', async (editor: Editor) => {
      await userEvent.click(editor.getByRole('button', { name: 'Ações do caminho 2' }))
      await userEvent.click(await screen.findByRole('menuitem', { name: 'Remover caminho' }))
    }],
    ['adicionar', async (editor: Editor) => userEvent.click(editor.getByRole('button', { name: 'Adicionar caminho' }))],
  ])('%s um caminho encerra o teste', async (_, mexer) => {
    const { editor } = await tela(() => [200, noTerceiro], 8)
    await testar(editor)
    expect(editor.getByText(/^Testando:/)).toBeInTheDocument()

    await mexer(editor)

    await waitFor(() => expect(editor.queryByText(/^Testando:/)).not.toBeInTheDocument())
    expect(editor.queryByText('Este aluno entra aqui')).not.toBeInTheDocument()
  })

  it('fechar o diálogo devolve o foco a quem abriu', async () => {
    const { editor } = await tela()
    await userEvent.click(botao(editor))
    await dialogo()
    await userEvent.keyboard('{Escape}')
    await semDialogo()
    await waitFor(() => expect(botao(editor)).toHaveFocus())

    await testar(editor)
    await waitFor(() => expect(botao(editor)).toHaveFocus())

    const alterar = editor.getByRole('button', { name: 'Alterar' })
    await userEvent.click(alterar)
    await dialogo()
    await userEvent.keyboard('{Escape}')
    await semDialogo()
    await waitFor(() => expect(alterar).toHaveFocus())
  })

  it('Simular aluno noturno', async () => {
    const { editor } = await tela()

    await testar(editor, { curso: 'Direito', semestre: '3º semestre', turno: 'Noturno' })

    expect(linha(editor, 1).getByText('Este aluno entra aqui')).toBeInTheDocument()
    expect(linha(editor, 1).getByRole('button', { name: /^Caminho 1:/ })).toHaveAccessibleDescription('Financeiro')
    expect(linha(editor, 1).getByText('O chamado abre em Financeiro.')).toBeInTheDocument()
    expect(linha(editor, 2).getByText('Não chega aqui')).toBeInTheDocument()
    expect(linha(editor, 2).queryByText('Este aluno entra aqui')).not.toBeInTheDocument()
  })

  it('Testar sem salvar', async () => {
    const { editor, chamadas } = await tela(() => [200, { ...noPrimeiro, caminho: { ordem: 2, padrao: false }, caminhos: [avaliado(1, 'CURSO'), avaliado(2, null)] }], 8)
    await userEvent.click(editor.getByRole('button', { name: /^Caminho 2:/ }))
    const painel = within(await screen.findByRole('dialog', { name: 'Caminho 2' }))
    await userEvent.click(painel.getByRole('button', { name: /^Modalidade:/ }))
    const opcoes = within(await screen.findByRole('listbox', { name: 'Modalidade' }))
    await userEvent.click(opcoes.getByRole('option', { name: 'Semipresencial' }))
    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('listbox')).not.toBeInTheDocument())
    await userEvent.click(painel.getByRole('button', { name: 'Concluir' }))
    await semDialogo()

    await testar(editor, { curso: 'Enfermagem', semestre: '2º semestre', modalidade: 'EAD' })

    expect(linha(editor, 2).getByText('Este aluno entra aqui')).toBeInTheDocument()
    expect(editor.getByText('Alterações não salvas')).toBeInTheDocument()
    expect(posts(chamadas)[0].corpo.versao).toBe('EDICAO')
    expect(posts(chamadas)[0].corpo.caminhos[1].condicoes).toEqual([condicao('MODALIDADE', 'EAD', 'SEMIPRESENCIAL')])
    expect(chamadas.filter((c) => c.metodo === 'PUT')).toHaveLength(0)
  })

  it('Por que não combinou', async () => {
    const { editor } = await tela(() => [200, noTerceiro], 8)

    await testar(editor)

    expect(linha(editor, 1).getByText('Não combina: o curso é Enfermagem')).toBeInTheDocument()
    expect(linha(editor, 2).getByText('Não combina: a modalidade é Presencial')).toBeInTheDocument()
    expect(linha(editor, 3).getByText('Este aluno entra aqui')).toBeInTheDocument()
    expect(linha(editor, 4).getByText('Não chega aqui')).toBeInTheDocument()
  })

  it('Atributo vazio no teste', async () => {
    const { editor } = await tela(() => [200, { ...noPrimeiro, caminho: { ordem: 2, padrao: true }, caminhos: [avaliado(1, 'TURNO'), avaliado(2, null)] }])

    await testar(editor)

    expect(linha(editor, 1).getByText('Não combina: a matrícula não tem turno')).toBeInTheDocument()
    expect(linha(editor, 2).getByText('Este aluno entra aqui')).toBeInTheDocument()
  })

  it('o caminho padrão aparece como Para os demais alunos', async () => {
    const { editor } = await tela(() => [200, { ...noPrimeiro, caminho: { ordem: 2, padrao: true }, caminhos: [avaliado(1, 'TURNO'), avaliado(2, null)] }])

    await testar(editor)

    expect(linha(editor, 2).getByRole('button', { name: 'Caminho 2: Para os demais alunos' })).toBeInTheDocument()
    expect(linha(editor, 2).getByText('Este aluno entra aqui')).toBeInTheDocument()
    expect(editor.getByTestId('faixa-do-teste')).toHaveTextContent('Vale o caminho 2. O chamado abre em Financeiro.')
  })

  it.each([
    ['SEMESTRE', aluno, 'Não combina: o semestre é 2º'],
    ['TURNO', { ...aluno, turno: 'Matutino' }, 'Não combina: o turno é Matutino'],
    ['MODALIDADE', { curso: 'Enfermagem', semestre: '2º semestre' }, 'Não combina: a matrícula não tem modalidade'],
  ])('falha em %s é dita com o valor do aluno', async (falhou, quem, frase) => {
    const { editor } = await tela(() => [200, { ...noPrimeiro, caminho: { ordem: 2, padrao: true }, caminhos: [avaliado(1, falhou), avaliado(2, null)] }])

    await testar(editor, quem)

    expect(linha(editor, 1).getByText(frase)).toBeInTheDocument()
  })

  it('Etapa pulada no teste', async () => {
    const { editor } = await tela(() => [200, noTerceiro], 8)

    await testar(editor)

    const terceira = linha(editor, 3)
    const riscada = terceira.getByText('Liderança da turma')
    expect(riscada.tagName).toBe('S')
    expect(terceira.getByText('Pulada: sem liderança disponível')).toBeInTheDocument()
    expect(terceira.getByText('O chamado abre em Coordenação de Enfermagem.')).toBeInTheDocument()
    expect(terceira.getByRole('button', { name: /^Caminho 3:/ })).toHaveTextContent('Liderança da turma · 24 h → Coordenação do curso · 48 h → Financeiro')
    expect(terceira.getAllByText(/^Pulada: /)).toHaveLength(1)
  })

  it('C29 a faixa diz o aluno testado, oferece Alterar e Sair do teste, e é anunciada numa região que já existia', async () => {
    const { editor } = await tela(() => [200, noTerceiro], 8)
    const regiao = editor.getByTestId('faixa-do-teste')
    expect(regiao).toHaveAttribute('aria-live', 'polite')
    expect(regiao).toBeEmptyDOMElement()

    await testar(editor)

    expect(editor.getByTestId('faixa-do-teste')).toBe(regiao)
    expect(within(regiao).getByText('Testando: Enfermagem, 2º semestre, sem turno, presencial')).toBeInTheDocument()
    expect(regiao).toHaveTextContent('Vale o caminho 3. O chamado abre em Coordenação de Enfermagem.')
    await userEvent.click(within(regiao).getByRole('button', { name: 'Alterar' }))
    const d = await dialogo()
    expect(d.getByLabelText('Curso do aluno')).toHaveValue('5')
    expect(d.getByLabelText('Semestre do aluno')).toHaveValue('2')
    expect(d.getByLabelText('Modalidade do aluno (opcional)')).toHaveValue('PRESENCIAL')
    await userEvent.keyboard('{Escape}')
    await semDialogo()

    await userEvent.click(within(regiao).getByRole('button', { name: 'Sair do teste' }))
    expect(regiao).toBeEmptyDOMElement()
    expect(editor.queryByText('Este aluno entra aqui')).not.toBeInTheDocument()
    expect(editor.queryByText(/^Não combina/)).not.toBeInTheDocument()
    expect(editor.queryByText(/^Pulada: /)).not.toBeInTheDocument()
  })

  it('a faixa diz o turno e a modalidade EAD', async () => {
    const { editor } = await tela()

    await testar(editor, { curso: 'Direito', semestre: '1º semestre', turno: 'Noturno', modalidade: 'EAD' })

    expect(editor.getByText('Testando: Direito, 1º semestre, noturno, EAD')).toBeInTheDocument()
  })

  it('Editar encerra o teste', async () => {
    const { editor } = await tela(() => [200, noTerceiro], 8)
    await testar(editor)
    expect(editor.getByText('Este aluno entra aqui')).toBeInTheDocument()

    await mudarCaminho(editor, 1)

    expect(editor.getByTestId('faixa-do-teste')).toBeEmptyDOMElement()
    expect(editor.queryByText('Este aluno entra aqui')).not.toBeInTheDocument()
    expect(editor.queryByText(/^Não combina/)).not.toBeInTheDocument()
  })

  it('abrir e concluir um caminho sem mudar nada mantém o teste', async () => {
    const { editor } = await tela(() => [200, noTerceiro], 8)
    await testar(editor)

    await userEvent.click(editor.getByRole('button', { name: /^Caminho 1:/ }))
    await userEvent.click(within(await screen.findByRole('dialog', { name: 'Caminho 1' })).getByRole('button', { name: 'Concluir' }))
    await semDialogo()

    expect(editor.getByText('Este aluno entra aqui')).toBeInTheDocument()
  })
})
