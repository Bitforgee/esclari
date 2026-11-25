import type { Edge, EdgeChange, MarkerType, Node, NodeChange } from '@xyflow/react'
import { rotuloDaEtapa, type Destino, type Setor } from '../comum'
import { comoEtapa, desligar, Inicio, MaximoDeEtapas, mudar, nosInvalidos, ordenados, posicaoPadrao, type Grafo, type No } from './grafo'
import type { DadosDaLigacao } from './LigacaoComMais'
import type { DadosDaEtapa } from './NosDoCanvas'

export function desenhar(g: Grafo, setores: Setor[], marcas: Record<string, string>, pedirRemocao: (id: string) => void): Node[] {
  const invalidos = nosInvalidos(g)
  const inicio: Node = { id: Inicio, type: 'inicio', position: { x: 0, y: posicaoPadrao(0).y }, data: {}, draggable: false, deletable: false, ariaLabel: 'Início' }
  const etapas = ordenados(g).map<Node>((n, i) => {
    const rotulo = rotuloDaEtapa(comoEtapa(n), setores)
    const padrao = posicaoPadrao(i)
    const titulo = rotuloDaEtapa({ ...comoEtapa(n), prazoHoras: null }, setores)
    const dados: DadosDaEtapa = { titulo, prazo: n.prazoHoras === '' ? null : Number(n.prazoHoras), destino: n.destino, posicao: i + 1, marca: marcas[n.id], invalido: invalidos.has(n.id), remover: () => pedirRemocao(n.id) }
    return { id: n.id, type: 'etapa', position: { x: n.x ?? padrao.x, y: n.y ?? padrao.y }, data: dados, deletable: false, ariaLabel: `Etapa ${i + 1}: ${rotulo}` }
  })
  return [inicio, ...etapas]
}

export function ligacoesComoArestas(g: Grafo, setores: Setor[], inserir: (de: string, para: string, destino: Destino) => void): Edge[] {
  const rotulo = (id: string) => {
    const no = g.nos.find((n) => n.id === id)
    return no ? rotuloDaEtapa(comoEtapa(no), setores) : 'Início'
  }
  const cheia = g.nos.length >= MaximoDeEtapas
  return g.ligacoes.map((l) => ({
    id: `${l.de}>${l.para}`,
    source: l.de,
    target: l.para,
    type: 'ligacao',
    data: { entre: `entre ${rotulo(l.de)} e ${rotulo(l.para)}`, cheia, inserir: (destino: Destino) => inserir(l.de, l.para, destino) } satisfies DadosDaLigacao,
    markerEnd: { type: 'arrowclosed' as MarkerType, color: 'currentColor' },
    ariaLabel: `Ligação de ${rotulo(l.de)} para ${rotulo(l.para)}`,
  }))
}

export function precisaConfirmar(n: No) {
  return n.setorId !== '' || n.prazoHoras !== ''
}

export function preservarMedidas(anteriores: Node[], desenhados: Node[]): Node[] {
  return desenhados.map((d) => {
    const a = anteriores.find((x) => x.id === d.id)
    return { ...d, measured: a?.measured, selected: a?.selected }
  })
}

function ficouSolto(m: NodeChange) {
  return m.type === 'position' && m.dragging === false
}

export function nosSoltos(mudancas: NodeChange[], nos: Node[]) {
  return mudancas.filter(ficouSolto).map((m) => nos.find((n) => n.id === (m as { id: string }).id)!)
}

export function gravarPosicoes(g: Grafo, prontas: Node[]) {
  return prontas.reduce((acc, n) => mudar(acc, n.id, { x: Math.round(n.position.x), y: Math.round(n.position.y) }), g)
}

function desligarRemovida(m: EdgeChange, editar: (f: (g: Grafo) => Grafo) => void) {
  if (m.type === 'remove') editar((g) => desligar(g, ...(m.id.split('>') as [string, string])))
}

export function etapaSelecionada(grafo: Grafo, nodes: Node[]) {
  const id = nodes.find((n) => n.selected && n.id !== Inicio)?.id
  return grafo.nos.find((n) => n.id === id)
}

export function desligarRemovidas(mudancas: EdgeChange[], editar: (f: (g: Grafo) => Grafo) => void) {
  for (const m of mudancas) desligarRemovida(m, editar)
}
