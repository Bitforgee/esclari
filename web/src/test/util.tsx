import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { expect, vi } from 'vitest'
import { App } from '../App'
import type { Me } from '../api'
import type { Chamado } from '../chamado'

export type Rota = (corpo: any) => [number, unknown] | Promise<[number, unknown]>
export type Chamada = { metodo: string; url: string; corpo: any }

export const detalheVazio = {
  granularidade: 'dia',
  pontos: [{ inicio: '2026-11-01', conversas: 0, chamadosAbertos: 0, chamadosResolvidos: 0 }],
  desfechos: { resolvidas: 0, transferidas: 0, abandonadas: 0, encerradas: 0, semDesfecho: 0 },
  chamadosPorEstado: { ABERTO: 0, EM_ATENDIMENTO: 0, AGUARDANDO_ALUNO: 0, RESOLVIDO: 0 },
  maisAntigoDias: null,
  tempos: { primeiraRespostaMedianaHoras: null, primeiraRespostaP90Horas: null, resolucaoMedianaHoras: null, resolucaoP90Horas: null },
  prazos: { primeiraRespostaMetaHoras: 24, resolucaoMetaHoras: 120, primeiraRespostaNoPrazo: null, resolucaoNoPrazo: null, emAtrasoAgora: 0, maisAntigoEmAtrasoDias: null },
  porIdade: { ate1Dia: 0, de2a3Dias: 0, de4a7Dias: 0, maisDe7Dias: 0 },
  porDiaEHora: [],
}

export const validadeVazia = { artigos: { vigentes: 0, venceEm30Dias: 0, vencidos: 0 }, documentos: { vigentes: 0, venceEm30Dias: 0, vencidos: 0 } }

const FuncoesDoPapel: Record<string, string[]> = {
  ALUNO: ['assistente.usar'],
  ATENDENTE: ['fila.atender', 'indicadores.ver', 'mcp.usar'],
  ADMINISTRADOR: ['chamados.ver_todos', 'indicadores.ver', 'conhecimento.gerenciar', 'cadastros.gerenciar', 'usuarios.gerenciar', 'matriculas.importar', 'tipos.gerenciar', 'aparencia.gerenciar', 'integracoes.gerenciar', 'mcp.usar'],
}
const NomeDoPapel: [string, string][] = [
  ['ADMINISTRADOR', 'Gestor'],
  ['ATENDENTE', 'Atendente'],
  ['ALUNO', 'Aluno'],
]

export const tiposPadrao = {
  tipos: [
    { id: 3, nome: 'Aluno', sistema: 'ALUNO', funcoes: ['assistente.usar'], usuarios: 0 },
    { id: 1, nome: 'Gestor', sistema: 'GESTOR', funcoes: FuncoesDoPapel.ADMINISTRADOR, usuarios: 0 },
    { id: 2, nome: 'Atendente', sistema: 'ATENDENTE', funcoes: FuncoesDoPapel.ATENDENTE, usuarios: 0 },
  ],
  catalogo: [],
}

const previaPadrao = (metodo: string, url: string): Rota | undefined => {
  if (metodo !== 'GET') return undefined
  if (url === '/api/admin/tipos') return () => [200, tiposPadrao]
  if (/^\/api\/conversas\/\d+\/destino/.test(url)) return () => [200, { lideranca: false }]
  if (url.startsWith('/api/chamados/filtros?')) return () => [200, { setores: [], categorias: [] }]
  if (url === '/api/conhecimento/validade') return () => [200, validadeVazia]
  return url.startsWith('/api/indicadores/detalhe?') ? () => [200, detalheVazio] : undefined
}

export const FILA = '/api/chamados/busca?escopo=fila'

export const comoPagina = (rota: Rota): Rota => async (corpo) => {
  const [status, json] = await rota(corpo)
  return [status, Array.isArray(json) ? { itens: json, total: json.length, pagina: 1, porPagina: 50 } : json]
}

export const rotaDaLista = (escopo: string, rota: Rota): Record<string, Rota> => (escopo === 'fila' ? { [`GET ${FILA}`]: comoPagina(rota) } : { [`GET /api/chamados?escopo=${escopo}`]: rota })

export function rotasDaFila<T>(itens: T[], base = FILA): Record<string, Rota> {
  const paginas = Math.max(1, Math.ceil(itens.length / 50))
  return Object.fromEntries(
    Array.from({ length: paginas }, (_, i) => [`GET ${base}${i > 0 ? `&pagina=${i + 1}` : ''}`, () => [200, { itens: itens.slice(i * 50, i * 50 + 50), total: itens.length, pagina: i + 1, porPagina: 50 }]]),
  )
}

export function api(rotas: Record<string, Rota>) {
  const chamadas: Chamada[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init?: RequestInit) => {
      const metodo = init?.method ?? 'GET'
      const corpo = init?.body instanceof FormData ? Object.fromEntries(init.body) : init?.body ? JSON.parse(String(init.body)) : undefined
      chamadas.push({ metodo, url, corpo })
      const rota = rotas[`${metodo} ${url}`] ?? previaPadrao(metodo, url)
      const [status, json] = rota ? await rota(corpo) : [404, { title: 'Não encontrado', status: 404, detail: 'Recurso não encontrado.' }]
      return new Response(json === undefined ? null : JSON.stringify(json), {
        status,
        headers: { 'Content-Type': status >= 400 ? 'application/problem+json' : 'application/json' },
      })
    }),
  )
  return chamadas
}

export function abrirComRoteador(caminho: string) {
  const roteador = createMemoryRouter([{ path: '*', element: <App /> }], { initialEntries: [caminho] })
  return { roteador, ...render(<RouterProvider router={roteador} />) }
}

export const abrir = abrirComRoteador

export const comTexto = (esperado: string) => (_: string, el: Element | null) => !!el && el.textContent === esperado && ![...el.children].some((f) => f.textContent === esperado)

export function me({ papeis = ['ALUNO'], ...parcial }: Partial<Me> & { papeis?: string[] } = {}): Me {
  return {
    id: 1,
    nome: 'Ana',
    cpfMascarado: '***.456.789-**',
    tipo: { id: 1, nome: NomeDoPapel.find(([p]) => papeis.includes(p))![1] },
    permissoes: [...new Set(papeis.flatMap((p) => FuncoesDoPapel[p]))].sort(),
    deveTrocarSenha: false,
    soLideranca: false,
    instituicao: { slug: 'univag', nome: 'Univag', fuso: 'America/Cuiaba' },
    matriculas: [{ id: 1, numero: '2000567890', curso: 'ADS', semestre: 3, situacao: 'ATIVA' }],
    ...parcial,
  }
}

export function instituicao(parcial: Record<string, unknown> = {}) {
  return {
    nome: 'Univag',
    nomeCurto: null,
    cor: null,
    login: { titulo: null, frase: null, itens: [] },
    assistente: { nome: null, boasVindas: null, perguntas: [] },
    contato: { horario: null, telefone: null, email: null },
    imagens: { logo: null, icone: null, login: null, assistente: null },
    ...parcial,
  }
}

export function chamado(parcial: Partial<Chamado> = {}): Chamado {
  return {
    numero: 'ESC-000001',
    titulo: 'preciso do boleto',
    estado: 'EM_ATENDIMENTO',
    motivoFechamento: null,
    setor: 'Financeiro',
    categoria: 'Boleto',
    responsavel: 'Carla',
    criadoEm: '2026-11-02T12:00:00Z',
    resolvidoEm: null,
    matricula: { numero: '2000567890', curso: 'ADS', semestre: 3 },
    solicitante: null,
    resumo: null,
    origemCategoria: null,
    transcricao: [
      { autor: 'ALUNO', texto: 'preciso do boleto', criadaEm: '2026-11-02T12:00:00Z' },
      { autor: 'ASSISTENTE', texto: 'O boleto fica no portal.', criadaEm: '2026-11-02T12:00:05Z' },
    ],
    mensagens: [],
    eventos: null,
    acoes: ['responder', 'cancelar'],
    ...parcial,
  }
}

export async function escolher(nome: string, item: string) {
  await userEvent.click(await screen.findByRole('button', { name: `Ações de ${nome}` }))
  await userEvent.click(await screen.findByRole('menuitem', { name: item }))
}

export async function acoesDe(nome: string) {
  const botao = screen.queryByRole('button', { name: `Ações de ${nome}` })
  if (!botao) return []
  await userEvent.click(botao)
  const itens = (await screen.findAllByRole('menuitem')).map((i) => `${i.textContent}${i.getAttribute('data-variant') === 'destructive' ? '!' : ''}`)
  await userEvent.keyboard('{Escape}')
  return itens
}

export const cabecalhos = (tabela = screen.getByRole('table')) => within(tabela).getAllByRole('columnheader').map((h) => h.textContent)

export function esperaLinhaVazia(texto: string, colunas: number, tabela = screen.getByRole('table')) {
  const corpo = within(tabela).getAllByRole('row').slice(1)
  expect(corpo).toHaveLength(1)
  const celulas = within(corpo[0]).getAllByRole('cell')
  expect(celulas).toHaveLength(1)
  expect(celulas[0]).toHaveAttribute('colspan', String(colunas))
  expect(celulas[0]).toHaveTextContent(texto)
}
