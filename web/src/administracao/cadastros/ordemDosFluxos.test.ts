import { describe, expect, it } from 'vitest'
import type { Categoria, Fluxo, VersaoDoFluxo } from '../comum'
import { filtrarFluxos, lerOrdem, lerSituacao, ordenarFluxos, situacaoDoFluxo } from './ordemDosFluxos'

const categorias: Categoria[] = [
  { id: 1, nome: 'Matrícula', ativa: true, padrao: false },
  { id: 2, nome: 'Boletos', ativa: true, padrao: false },
  { id: 3, nome: 'Ética', ativa: true, padrao: false },
]
const versao = (publicadaEm: string | null): VersaoDoFluxo => ({ numero: 1, publicadaEm, etapas: [] })
const fluxo = (id: number, categoriaId: number, extra: Partial<Fluxo> = {}): Fluxo => ({ id, categoriaId, cursoId: null, semestre: null, vigente: null, rascunho: null, ...extra })
const ids = (fluxos: Fluxo[]) => fluxos.map((f) => f.id)

describe('situação do fluxo', () => {
  it.each([
    ['publicado', fluxo(1, 1, { vigente: versao('2026-11-01T10:00:00Z') })],
    ['rascunho', fluxo(1, 1, { rascunho: versao(null) })],
    ['rascunho', fluxo(1, 1, { vigente: versao('2026-11-01T10:00:00Z'), rascunho: versao(null) })],
    ['sem-versao', fluxo(1, 1)],
  ] as const)('%s', (esperada, f) => expect(situacaoDoFluxo(f)).toBe(esperada))

  it('filtra por situação e sem situação devolve tudo', () => {
    const todos = [fluxo(1, 1, { vigente: versao('2026-11-01T10:00:00Z') }), fluxo(2, 1, { rascunho: versao(null) }), fluxo(3, 1)]

    expect(ids(filtrarFluxos(todos, 'publicado'))).toEqual([1])
    expect(ids(filtrarFluxos(todos, 'rascunho'))).toEqual([2])
    expect(ids(filtrarFluxos(todos, 'sem-versao'))).toEqual([3])
    expect(ids(filtrarFluxos(todos))).toEqual([1, 2, 3])
  })

  it('valor fora da lista na URL vira ausente e ordem padrão', () => {
    expect(lerSituacao('publicado')).toBe('publicado')
    expect(lerSituacao('qualquer')).toBeUndefined()
    expect(lerSituacao(null)).toBeUndefined()
    expect(lerOrdem('recentes')).toBe('recentes')
    expect(lerOrdem('qualquer')).toBe('categoria')
    expect(lerOrdem(null)).toBe('categoria')
  })
})

describe('ordenar fluxos', () => {
  it('por categoria em pt-BR e, no empate, por abrangência: todos, curso, semestre', () => {
    const lista = [
      fluxo(1, 3),
      fluxo(2, 1, { cursoId: 4, semestre: 3 }),
      fluxo(3, 1),
      fluxo(4, 1, { cursoId: 4 }),
      fluxo(5, 2),
    ]

    expect(ids(ordenarFluxos(lista, 'categoria', categorias))).toEqual([5, 1, 3, 4, 2])
  })

  it('não muda a lista de entrada', () => {
    const lista = [fluxo(1, 3), fluxo(2, 2)]

    ordenarFluxos(lista, 'categoria', categorias)

    expect(ids(lista)).toEqual([1, 2])
  })

  it('recentes: vigente mais nova primeiro e sem vigente no fim, por categoria', () => {
    const lista = [
      fluxo(1, 1, { vigente: versao('2026-11-01T10:00:00Z') }),
      fluxo(2, 2),
      fluxo(3, 3, { vigente: versao('2026-11-20T10:00:00Z') }),
      fluxo(4, 1, { rascunho: versao(null) }),
      fluxo(5, 2, { vigente: versao('2026-11-10T10:00:00Z') }),
    ]

    expect(ids(ordenarFluxos(lista, 'recentes', categorias))).toEqual([3, 5, 1, 2, 4])
  })
})
