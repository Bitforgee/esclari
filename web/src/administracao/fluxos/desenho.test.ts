import type { EdgeChange, Node, NodeChange } from '@xyflow/react'
import { describe, expect, it } from 'vitest'
import type { Setor } from '../comum'
import { desenhar, desligarRemovidas, etapaSelecionada, gravarPosicoes, ligacoesComoArestas, nosSoltos, precisaConfirmar, preservarMedidas } from './desenho'
import { Inicio, novoNo, type Grafo } from './grafo'

const setores = [{ id: 2, nome: 'Financeiro', ativo: true }] as unknown as Setor[]
const no = (id: string, parcial = {}) => ({ ...novoNo('SETOR'), id, ...parcial })
const grafo: Grafo = { nos: [no('a', { setorId: '2', prazoHoras: '24' }), no('b', { destino: 'COORDENACAO_CURSO' })], ligacoes: [{ de: Inicio, para: 'a' }, { de: 'a', para: 'b' }] }

describe('desenho do canvas, sem montar o React Flow', () => {
  it('desenhar põe o Início e uma etapa por nó, com rótulo e posição padrão', () => {
    const nos = desenhar(grafo, setores, { a: 'Vai por aqui' }, () => {})

    expect(nos.map((n) => n.id)).toEqual([Inicio, 'a', 'b'])
    expect(nos[1]).toMatchObject({ type: 'etapa', ariaLabel: 'Etapa 1: Setor Financeiro (24 h)', data: { marca: 'Vai por aqui', posicao: 1, prazo: 24 } })
    expect(nos[2].data).toMatchObject({ prazo: null, posicao: 2 })
    expect(nos[0]).toMatchObject({ type: 'inicio', draggable: false })
  })

  it('desenhar respeita a posição gravada e marca o nó inválido', () => {
    const [, etapa] = desenhar({ nos: [no('a', { x: 10, y: 20 })], ligacoes: [] }, setores, {}, () => {})

    expect(etapa.position).toEqual({ x: 10, y: 20 })
    expect(etapa.data.invalido).toBe(true)
  })

  it('ligações viram arestas com rótulo e ordem do grafo', () => {
    const arestas = ligacoesComoArestas(grafo, setores, () => {})

    expect(arestas.map((a) => [a.id, a.source, a.target])).toEqual([[`${Inicio}>a`, Inicio, 'a'], ['a>b', 'a', 'b']])
    expect(arestas[1].ariaLabel).toBe('Ligação de Setor Financeiro (24 h) para Coordenação do curso')
    expect(arestas[0].data).toMatchObject({ cheia: false })
  })

  it('preservarMedidas copia medida e seleção dos nós anteriores', () => {
    const anteriores = [{ id: 'a', position: { x: 0, y: 0 }, data: {}, measured: { width: 192, height: 64 }, selected: true }] as Node[]
    const novos = [{ id: 'a', position: { x: 5, y: 5 }, data: {} }, { id: 'b', position: { x: 9, y: 9 }, data: {} }] as Node[]

    const r = preservarMedidas(anteriores, novos)

    expect(r[0]).toMatchObject({ measured: { width: 192, height: 64 }, selected: true, position: { x: 5, y: 5 } })
    expect(r[1].measured).toBeUndefined()
  })

  it('nosSoltos só pega quem terminou de arrastar e gravarPosicoes arredonda', () => {
    const nos = [{ id: 'a', position: { x: 10.6, y: 20.2 }, data: {} }, { id: 'b', position: { x: 1, y: 1 }, data: {} }] as Node[]
    const mudancas = [{ type: 'position', id: 'a', dragging: false }, { type: 'position', id: 'b', dragging: true }, { type: 'select', id: 'b', selected: true }] as NodeChange[]

    const soltos = nosSoltos(mudancas, nos)
    const g = gravarPosicoes(grafo, soltos)

    expect(soltos.map((n) => n.id)).toEqual(['a'])
    expect(g.nos[0]).toMatchObject({ x: 11, y: 20 })
    expect(g.nos[1].x).toBeNull()
  })

  it('etapaSelecionada ignora o Início e devolve o nó do grafo', () => {
    const nodes = [{ id: Inicio, selected: true }, { id: 'b', selected: true }] as Node[]

    expect(etapaSelecionada(grafo, nodes)?.id).toBe('b')
    expect(etapaSelecionada(grafo, [{ id: Inicio, selected: true }] as Node[])).toBeUndefined()
  })

  it('desligarRemovidas desfaz só as arestas removidas', () => {
    let atual = grafo
    const editar = (f: (g: Grafo) => Grafo) => (atual = f(atual))

    desligarRemovidas([{ type: 'remove', id: 'a>b' }, { type: 'select', id: 'x', selected: true }] as EdgeChange[], editar)

    expect(atual.ligacoes).toEqual([{ de: Inicio, para: 'a' }])
  })

  it('só pede confirmação para etapa com setor ou prazo', () => {
    expect(precisaConfirmar(no('a', { setorId: '2' }))).toBe(true)
    expect(precisaConfirmar(no('a', { prazoHoras: '8' }))).toBe(true)
    expect(precisaConfirmar(no('a'))).toBe(false)
  })
})
