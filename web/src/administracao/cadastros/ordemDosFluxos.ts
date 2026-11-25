import type { Categoria, Fluxo } from '../comum'

export type Situacao = 'publicado' | 'rascunho' | 'sem-versao'
export type Ordem = 'categoria' | 'recentes'

export const Situacoes: [Situacao, string][] = [
  ['publicado', 'Publicados'],
  ['rascunho', 'Com rascunho'],
  ['sem-versao', 'Sem versão'],
]

export const Ordens: [Ordem, string][] = [
  ['categoria', 'Categoria (A-Z)'],
  ['recentes', 'Publicados por último primeiro'],
]

export const situacaoDoFluxo = (f: Pick<Fluxo, 'vigente' | 'rascunho'>): Situacao => (f.rascunho ? 'rascunho' : f.vigente ? 'publicado' : 'sem-versao')

export const lerSituacao = (valor: string | null) => Situacoes.find(([v]) => v === valor)?.[0]

export const lerOrdem = (valor: string | null): Ordem => Ordens.find(([v]) => v === valor)?.[0] ?? 'categoria'

const pesoDaAbrangencia = (f: Fluxo) => (f.cursoId === null ? 0 : f.semestre === null ? 1 : 2)

const nomeDaCategoria = (categorias: Categoria[], id: number) => categorias.find((c) => c.id === id)?.nome ?? ''

const porCategoria = (categorias: Categoria[]) => (a: Fluxo, b: Fluxo) =>
  nomeDaCategoria(categorias, a.categoriaId).localeCompare(nomeDaCategoria(categorias, b.categoriaId), 'pt-BR') || pesoDaAbrangencia(a) - pesoDaAbrangencia(b)

const publicadaEm = (f: Fluxo) => (f.vigente?.publicadaEm ? Date.parse(f.vigente.publicadaEm) : null)

export function ordenarFluxos(fluxos: Fluxo[], ordem: Ordem, categorias: Categoria[]): Fluxo[] {
  const base = porCategoria(categorias)
  if (ordem === 'categoria') return [...fluxos].sort(base)
  return [...fluxos].sort((a, b) => {
    const [x, y] = [publicadaEm(a), publicadaEm(b)]
    if (x !== null && y !== null) return y - x || base(a, b)
    if (x !== null) return -1
    if (y !== null) return 1
    return base(a, b)
  })
}

export const filtrarFluxos = (fluxos: Fluxo[], situacao?: Situacao) => (situacao ? fluxos.filter((f) => situacaoDoFluxo(f) === situacao) : fluxos)
