import { cleanup, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it } from 'vitest'
import { abrir, acoesDe, api, escolher, me, type Rota } from '../test/util'

const admin = me({ papeis: ['ADMINISTRADOR'], matriculas: [] })
const categorias = [{ id: 3, nome: 'Estágio', ativa: true }]
const artigo = (links: string[], extra: Record<string, unknown> = {}) => ({
  id: 1, estado: 'ATIVO', indexacao: null, categoriaId: 3, categoria: 'Estágio', visivelDe: null, visivelAte: null,
  versao: { id: 10, numero: 1, titulo: 'Estágio obrigatório', perguntas: ['quantas horas?'], resposta: 'São 300 horas.', links }, ...extra,
})
const gravadas = (chamadas: { metodo: string; url: string; corpo: any }[]) => chamadas.filter((c) => c.metodo !== 'GET').map((c) => [c.metodo, c.url, c.corpo])
const pdf = () => new File(['%PDF-1.4'], 'regulamento.pdf', { type: 'application/pdf' })

function tela(itens: unknown[], rotas: Record<string, Rota> = {}) {
  const chamadas = api({
    'GET /api/auth/me': () => [200, admin],
    'GET /api/admin/artigos': () => [200, itens],
    'GET /api/admin/categorias': () => [200, categorias],
    'GET /api/admin/documentos': () => [200, [{ id: 42, titulo: 'Regulamento de estágio' }, { id: 43, titulo: 'Calendário' }]],
    ...rotas,
  })
  abrir('/univag/artigos')
  return chamadas
}

describe('PDF anexado ao artigo', () => {
  afterEach(() => cleanup())

  it('mostra o PDF fora do campo de links, com o título, e remove só o vínculo', async () => {
    const chamadas = tela([artigo(['https://univag.edu.br/estagio', 'documento:42'])], { 'PUT /api/admin/artigos/1': () => [200, {}] })
    await escolher('Estágio obrigatório', 'Editar')
    const d = within(await screen.findByRole('dialog'))

    expect(d.getByLabelText(/^Links/)).toHaveValue('https://univag.edu.br/estagio')
    expect(await d.findByText('PDF · Regulamento de estágio')).toBeInTheDocument()
    await userEvent.click(d.getByRole('button', { name: 'Remover PDF Regulamento de estágio' }))
    expect(d.queryByText(/^PDF ·/)).not.toBeInTheDocument()
    await userEvent.click(d.getByRole('button', { name: 'Salvar artigo' }))

    await waitFor(() => expect(gravadas(chamadas).map((c) => (c[2] as { links: string[] }).links)).toEqual([['https://univag.edu.br/estagio']]))
    expect(gravadas(chamadas).map((c) => c[0])).toEqual(['PUT'])
  })

  it('anexa: envia título, categoria e arquivo, mostra o item e salva com documento:{id} depois dos links', async () => {
    const chamadas = tela([artigo(['https://univag.edu.br/estagio'])], {
      'POST /api/admin/documentos': () => [201, { id: 77, titulo: 'Estágio obrigatório' }],
      'PUT /api/admin/artigos/1': () => [200, {}],
    })
    await escolher('Estágio obrigatório', 'Editar')
    const d = within(await screen.findByRole('dialog'))
    const campo = d.getByLabelText('Arquivo PDF do artigo') as HTMLInputElement
    expect(campo).toHaveAttribute('accept', '.pdf,application/pdf')

    await userEvent.upload(campo, pdf())

    expect(await d.findByText('PDF · Estágio obrigatório')).toBeInTheDocument()
    const envio = chamadas.find((c) => c.metodo === 'POST' && c.url === '/api/admin/documentos')!.corpo
    expect([envio.titulo, envio.categoriaId, envio.arquivo.name]).toEqual(['Estágio obrigatório', '3', 'regulamento.pdf'])
    await userEvent.click(d.getByRole('button', { name: 'Salvar artigo' }))
    await waitFor(() => expect(gravadas(chamadas).filter((c) => c[0] === 'PUT').map((c) => (c[2] as { links: string[] }).links)).toEqual([['https://univag.edu.br/estagio', 'documento:77']]))
  })

  it('durante o envio mostra "Enviando PDF…" e desabilita Anexar e Salvar', async () => {
    let liberar: (v: [number, unknown]) => void = () => {}
    tela([artigo([])], { 'POST /api/admin/documentos': () => new Promise<[number, unknown]>((r) => (liberar = r)) })
    await escolher('Estágio obrigatório', 'Editar')
    const d = within(await screen.findByRole('dialog'))

    await userEvent.upload(d.getByLabelText('Arquivo PDF do artigo'), pdf())

    expect(await d.findByText('Enviando PDF…')).toBeInTheDocument()
    expect(d.getByRole('button', { name: 'Anexar PDF' })).toBeDisabled()
    expect(d.getByRole('button', { name: 'Salvar artigo' })).toBeDisabled()
    liberar([201, { id: 5, titulo: 'x' }])
    await waitFor(() => expect(d.queryByText('Enviando PDF…')).not.toBeInTheDocument())
    expect(d.getByRole('button', { name: 'Anexar PDF' })).toBeEnabled()
  })

  it('sem título ou categoria não envia e avisa', async () => {
    const chamadas = tela([artigo([])])
    await userEvent.click(await screen.findByRole('button', { name: 'Novo artigo' }))
    const d = within(await screen.findByRole('dialog'))

    await userEvent.upload(d.getByLabelText('Arquivo PDF do artigo'), pdf())

    expect(await d.findByText('Preencha o título e a categoria antes de anexar o PDF.')).toBeInTheDocument()
    expect(chamadas.filter((c) => c.metodo === 'POST')).toEqual([])
  })

  it('400 do documento mostra a mensagem do campo e não acrescenta o item', async () => {
    tela([artigo([])], { 'POST /api/admin/documentos': () => [400, { status: 400, detail: 'O PDF não tem texto.', errors: { arquivo: ['O PDF não tem texto pesquisável.'] } }] })
    await escolher('Estágio obrigatório', 'Editar')
    const d = within(await screen.findByRole('dialog'))

    await userEvent.upload(d.getByLabelText('Arquivo PDF do artigo'), pdf())

    expect(await d.findByText('O PDF não tem texto pesquisável.')).toBeInTheDocument()
    expect(d.queryByText(/^PDF ·/)).not.toBeInTheDocument()
  })

  it('link de terceiros no editor avisa para trocar por PDF anexado', async () => {
    tela([artigo(['https://dropbox.com/s/x.pdf', 'https://univag.edu.br/estagio'])])
    await escolher('Estágio obrigatório', 'Editar')
    const d = within(await screen.findByRole('dialog'))

    expect(d.getByText('Troque https://dropbox.com/s/x.pdf por um PDF anexado; links de arquivo fora do Esclari não são mais aceitos ao salvar.')).toBeInTheDocument()
    expect(d.queryByText(/Troque https:\/\/univag/)).not.toBeInTheDocument()
  })

  it('a lista mostra o selo "Link de arquivo externo" só no artigo marcado', async () => {
    tela([artigo([], { arquivoExterno: true }), artigo([], { id: 2, versao: { id: 20, numero: 1, titulo: 'Limpo', perguntas: ['x?'], resposta: 'r', links: [] }, arquivoExterno: false })])

    const marcado = (await screen.findByText('Estágio obrigatório')).closest('tr') as HTMLElement
    const limpo = (await screen.findByText('Limpo')).closest('tr') as HTMLElement

    expect(within(marcado).getByText('Link de arquivo externo')).toBeInTheDocument()
    expect(within(limpo).queryByText('Link de arquivo externo')).not.toBeInTheDocument()
    expect(await acoesDe('Limpo')).toContain('Editar')
  })
})
