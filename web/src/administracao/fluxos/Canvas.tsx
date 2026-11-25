import '@xyflow/react/dist/style.css'
import { applyNodeChanges, Background, BackgroundVariant, ControlButton, Controls, getViewportForBounds, Panel, ReactFlow, ReactFlowProvider, useReactFlow, useStore, type Connection, type EdgeChange, type Node, type NodeChange } from '@xyflow/react'
import { Keyboard, LayoutGrid, Maximize } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState, type DragEvent, type ReactNode } from 'react'
import { Button } from '../../ui/button'
import { BotaoDeAdicionar, BotaoFlutuante, TipoArrastado } from './AdicionarEtapa'
import { Destinos, type Destino, type Setor } from '../comum'
import { Tokens, TextosDoCanvas } from './apresentacaoDoCanvas'
import { desenhar, desligarRemovidas, etapaSelecionada, gravarPosicoes, ligacoesComoArestas, nosSoltos, precisaConfirmar, preservarMedidas } from './desenho'
import { AtalhosDoCanvas, ConfirmarRemocao } from './DialogosDoCanvas'
import { acrescentar, caminho, inserirEntre, ligar, limites, MaximoDeEtapas, mudar, novoNo, organizar, podeLigar, posicaoDoProximo, remover, type Grafo, type No } from './grafo'
import { TiposDeLigacao } from './LigacaoComMais'
import { TiposDeNo } from './NosDoCanvas'
import { PainelDoNo } from './PainelDoNo'
import { useAtalhosDoCanvas } from './useAtalhosDoCanvas'

export type CanvasProps = {
  grafo: Grafo
  setores: Setor[]
  marcas: Record<string, string>
  editar: (f: (g: Grafo) => Grafo) => void
  lateral?: ReactNode
}

function useEstavel<A extends unknown[]>(f: (...a: A) => void) {
  const ref = useRef(f)
  ref.current = f
  return useCallback((...a: A) => ref.current(...a), [])
}

function destinoArrastado(e: DragEvent) {
  return Destinos.find(([d]) => d === e.dataTransfer.getData(TipoArrastado))?.[0]
}

type Adicionar = (destino: Destino) => void

export function AdicionarNoProximo({ grafo, cheia, adicionar }: { grafo: Grafo; cheia: boolean; adicionar: Adicionar }) {
  const proximo = posicaoDoProximo(grafo)
  return cheia ? null : <BotaoDeAdicionar x={proximo.x} y={proximo.y} vazio={grafo.nos.length === 0} adicionar={adicionar} />
}

function Lateral({ atual, setores, lateral, mudarAtual, remover, fechar }: { atual: No | undefined; setores: Setor[]; lateral: ReactNode; mudarAtual: (p: Partial<No>) => void; remover: () => void; fechar: () => void }) {
  return atual ? <PainelDoNo no={atual} setores={setores} mudar={mudarAtual} remover={remover} fechar={fechar} /> : lateral
}

function AreaVazia({ vazio }: { vazio: boolean }) {
  return vazio ? <p className="pointer-events-none absolute inset-x-0 bottom-4 m-0 px-4 text-center text-sm">Arraste um destino para começar.</p> : null
}

function Corpo({ grafo, setores, marcas, editar, lateral }: CanvasProps) {
  const { screenToFlowPosition, setViewport, zoomIn, zoomOut, zoomTo } = useReactFlow()
  const [atalhos, setAtalhos] = useState(false)
  const largura = useStore((s) => s.width)
  const altura = useStore((s) => s.height)
  const [removendo, setRemovendo] = useState<string>()
  const tirar = (id: string) => editar((g) => remover(g, id, false))
  const pedirRemocao = useEstavel((id: string) => {
    const n = grafo.nos.find((x) => x.id === id)
    if (n) precisaConfirmar(n) ? setRemovendo(id) : tirar(id)
  })
  const inserir = useEstavel((de: string, para: string, destino: Destino) => editar((g) => inserirEntre(g, de, para, novoNo(destino))))
  const desenhados = useMemo(() => desenhar(grafo, setores, marcas, pedirRemocao), [grafo, setores, marcas, pedirRemocao])
  const arestas = useMemo(() => ligacoesComoArestas(grafo, setores, inserir), [grafo, setores, inserir])
  const ref = useRef<Node[]>([])
  const reenquadrar = useRef(false)
  const [nodes, setNodes] = useState<Node[]>([])
  const cheia = caminho(grafo).length >= MaximoDeEtapas
  const enquadrar = useCallback(() => {
    if (largura > 0) setViewport(getViewportForBounds(limites(grafo, !cheia), largura, altura, 0.4, 1, 0.2))
  }, [setViewport, largura, altura, grafo, cheia])
  const atual = etapaSelecionada(grafo, nodes)
  useAtalhosDoCanvas({
    cheia,
    selecionada: !!atual,
    executar: (acao) => {
      if (acao === 'adicionar') document.querySelector<HTMLElement>('[aria-keyshortcuts="N"]')?.click()
      else if (acao === 'remover') pedirRemocao(atual!.id)
      else if (acao === 'enquadrar') enquadrar()
      else if (acao === 'zoomNormal') void zoomTo(1)
      else if (acao === 'aproximar') void zoomIn()
      else if (acao === 'afastar') void zoomOut()
      else setAtalhos(true)
    },
  })

  useEffect(() => {
    ref.current = preservarMedidas(ref.current, desenhados)
    setNodes(ref.current)
    if (reenquadrar.current) {
      reenquadrar.current = false
      setTimeout(enquadrar, 60)
    }
  }, [desenhados, enquadrar])

  const comPainel = !!atual
  useEffect(() => {
    const t = setTimeout(enquadrar, 80)
    return () => clearTimeout(t)
  }, [comPainel, largura])

  function aoMudarNos(mudancas: NodeChange[]) {
    ref.current = applyNodeChanges(mudancas, ref.current)
    setNodes(ref.current)
    const prontas = nosSoltos(mudancas, ref.current)
    if (prontas.length > 0) editar((g) => gravarPosicoes(g, prontas))
  }

  const aoMudarArestas = (mudancas: EdgeChange[]) => {
    desligarRemovidas(mudancas, editar)
  }
  const aoLigar = (c: Connection) => editar((g) => ligar(g, c.source, c.target))
  const adicionar = (destino: Destino) => {
    reenquadrar.current = true
    editar((g) => {
      const p = posicaoDoProximo(g)
      return acrescentar(g, novoNo(destino, p.x, p.y), true)
    })
  }
  const arrumar = () => {
    reenquadrar.current = true
    editar(organizar)
  }

  function aoLargar(e: DragEvent) {
    e.preventDefault()
    const destino = destinoArrastado(e)
    if (!destino) return
    const p = screenToFlowPosition({ x: e.clientX, y: e.clientY })
    editar((g) => acrescentar(g, novoNo(destino, Math.round(p.x), Math.round(p.y)), false))
  }

  const fecharPainel = () => {
    ref.current = ref.current.map((n) => ({ ...n, selected: false }))
    setNodes(ref.current)
  }
  const removida = grafo.nos.find((n) => n.id === removendo)

  return (
    <div className="flex flex-col gap-3 lg:min-h-0 lg:flex-1 lg:flex-row">
      <div className="relative h-[clamp(24rem,calc(100dvh-12rem),60rem)] min-w-0 overflow-hidden rounded-lg border text-muted-foreground lg:h-auto lg:flex-1" style={Tokens}>
        <ReactFlow
          nodes={nodes}
          edges={arestas}
          nodeTypes={TiposDeNo}
          edgeTypes={TiposDeLigacao}
          onNodesChange={aoMudarNos}
          onEdgesChange={aoMudarArestas}
          onConnect={aoLigar}
          isValidConnection={(c) => podeLigar(grafo.ligacoes, c.source, c.target)}
          onBeforeDelete={async ({ edges }) => ({ nodes: [], edges })}
          onDrop={aoLargar}
          onDragOver={(e) => e.preventDefault()}
          ariaLabelConfig={TextosDoCanvas}
          nodesFocusable
          edgesFocusable
          zoomOnScroll={false}
          zoomActivationKeyCode={['Control', 'Meta']}
          minZoom={0.2}
          maxZoom={1}
          preventScrolling={false}
          onInit={enquadrar}
        >
          <Background variant={BackgroundVariant.Dots} gap={20} size={1.5} />
          <Controls showInteractive={false} showFitView={false}>
            <ControlButton onClick={enquadrar} aria-label="Enquadrar o fluxo" aria-keyshortcuts="1" title="Enquadrar o fluxo">
              <Maximize aria-hidden="true" />
            </ControlButton>
            <ControlButton onClick={() => setAtalhos(true)} aria-label="Atalhos" aria-keyshortcuts="?" title="Atalhos" className="min-h-11">
              <Keyboard aria-hidden="true" />
            </ControlButton>
          </Controls>
          <BotaoFlutuante adicionar={adicionar} cheia={grafo.nos.length >= MaximoDeEtapas} />
          <Panel position="top-right" className="m-3!">
            <Button type="button" variant="outline" className="min-h-11 bg-card shadow-xs" disabled={grafo.nos.length === 0} onClick={arrumar}>
              <LayoutGrid aria-hidden="true" />
              Organizar
            </Button>
          </Panel>
          <AdicionarNoProximo grafo={grafo} cheia={cheia} adicionar={adicionar} />
        </ReactFlow>
        <AreaVazia vazio={grafo.nos.length === 0} />
      </div>
      <aside className="flex w-full shrink-0 flex-col gap-3 lg:w-80 lg:overflow-y-auto">
        <Lateral atual={atual} setores={setores} lateral={lateral} mudarAtual={(p) => editar((g) => mudar(g, atual!.id, p))} remover={() => pedirRemocao(atual!.id)} fechar={fecharPainel} />
      </aside>
      <AtalhosDoCanvas aberto={atalhos} fechar={() => setAtalhos(false)} />
      <ConfirmarRemocao aberto={!!removida} cancelar={() => setRemovendo(undefined)} confirmar={() => { tirar(removendo!); setRemovendo(undefined) }} />
    </div>
  )
}

export default function Canvas(props: CanvasProps) {
  return (
    <ReactFlowProvider>
      <Corpo {...props} />
    </ReactFlowProvider>
  )
}
