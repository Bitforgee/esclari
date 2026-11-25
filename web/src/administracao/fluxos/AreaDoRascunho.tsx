import { lazy, Component, Suspense, useMemo, type ReactNode } from 'react'
import { Carregando } from '../../Carregando'
import { Alert } from '../../ui/alert'
import type { Setor } from '../comum'
import { caminho, cadeiaValida, FraseDaCadeia, type Grafo } from './grafo'
import { ListaDeEtapas } from './ListaDeEtapas'
import type { Simulacao } from './Simulador'

export const Carga = { canvas: () => import('./Canvas') }

export type Visao = 'lista' | 'canvas'

class FalhaDoCanvas extends Component<{ fallback: ReactNode; children: ReactNode }, { falhou: boolean }> {
  state = { falhou: false }
  static getDerivedStateFromError() {
    return { falhou: true }
  }
  render() {
    return this.state.falhou ? this.props.fallback : this.props.children
  }
}

function marcasDaSimulacao(g: Grafo, simulacao?: Simulacao) {
  const marcas: Record<string, string> = {}
  if (!simulacao) return marcas
  caminho(g).forEach((no, i) => {
    const etapa = simulacao.etapas.find((e) => e.ordem === i + 1)
    if (etapa) marcas[no.id] = etapa.situacao === 'RESOLVIDA' ? 'Vai por aqui' : `Pulada: ${etapa.motivo}`
  })
  return marcas
}

export function emCanvas(visao: Visao, estreito: boolean) {
  return visao === 'canvas' && !estreito
}

export type PropsDaArea = { grafo: Grafo; setores: Setor[]; simulacao?: Simulacao; editar: (f: (g: Grafo) => Grafo) => void; visao: Visao; estreito: boolean; simulador: ReactNode }

export function AreaDoRascunho({ grafo, setores, simulacao, editar, visao, estreito, simulador }: PropsDaArea) {
  const CanvasCarregado = useMemo(() => lazy(() => Carga.canvas()), [])
  const lista = (
    <>
      <ListaDeEtapas grafo={grafo} setores={setores} editar={editar} />
      {simulador}
    </>
  )
  const canvas = (
    <FalhaDoCanvas
      fallback={
        <>
          <Alert variant="destructive">Não foi possível abrir o canvas. Use a lista.</Alert>
          {lista}
        </>
      }
    >
      <Suspense fallback={<Carregando />}>
        <CanvasCarregado grafo={grafo} setores={setores} marcas={marcasDaSimulacao(grafo, simulacao)} editar={editar} lateral={simulador} />
      </Suspense>
    </FalhaDoCanvas>
  )
  return (
    <>
      {estreito && <p className="m-0 text-sm text-muted-foreground">O canvas está disponível em telas maiores.</p>}
      {!cadeiaValida(grafo) && (
        <p role="alert" className="m-0 text-sm text-destructive">
          {FraseDaCadeia}
        </p>
      )}
      {emCanvas(visao, estreito) ? canvas : lista}
    </>
  )
}
