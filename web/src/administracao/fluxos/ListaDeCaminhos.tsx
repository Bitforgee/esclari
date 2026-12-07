import { Plus } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Button } from '../../ui/button'
import type { Curso, Setor } from '../comum'
import { acrescentarCaminho, avisoDeAtributoVazio, caminhosRepetidos, errosDoCaminho, fraseDoCaminho, MaximoDeCaminhos, moverCaminho, podeAcrescentarCaminho, removerCaminho, type Caminhos } from './caminhos'
import { LinhaDoCaminho } from './LinhaDoCaminho'
import { testeDaLinha, type Teste } from './resultadoDoTeste'

type Props = {
  caminhos: Caminhos
  setores: Setor[]
  cursos: Curso[]
  teste?: Teste
  editar: (f: (cs: Caminhos) => Caminhos) => void
  abrir: (id: string, origem: HTMLElement) => void
}

function useAcompanharALista(caminhos: Caminhos) {
  const lista = useRef<HTMLUListElement>(null)
  const adicionar = useRef<HTMLButtonElement>(null)
  const antes = useRef(caminhos)
  useEffect(() => {
    const anteriores = antes.current
    antes.current = caminhos
    if (caminhos.length > anteriores.length) adicionar.current?.scrollIntoView?.({ block: 'nearest' })
    const removido = anteriores.findIndex((c) => caminhos.every((atual) => atual.id !== c.id))
    if (removido >= 0) lista.current?.children[removido]?.querySelector('button')?.focus()
  }, [caminhos])
  return { lista, adicionar }
}

export function ListaDeCaminhos({ caminhos, setores, cursos, teste, editar, abrir }: Props) {
  const [anuncio, setAnuncio] = useState('')
  const { lista, adicionar } = useAcompanharALista(caminhos)
  const repetidos = caminhosRepetidos(caminhos)
  const cheio = !podeAcrescentarCaminho(caminhos)
  return (
    <div className="flex flex-col gap-2">
      <h2 id="titulo-dos-caminhos" className="m-0 text-base font-semibold">
        Caminhos
      </h2>
      <p className="m-0 text-sm text-muted-foreground">Cada chamado entra no primeiro caminho que combinar com a matrícula do aluno, de cima para baixo.</p>
      <ul ref={lista} aria-labelledby="titulo-dos-caminhos" className="m-0 list-none overflow-hidden rounded-lg border bg-card p-0">
        {caminhos.map((c, i) => (
          <LinhaDoCaminho
            key={c.id}
            n={i + 1}
            total={caminhos.length}
            caminho={c}
            frase={fraseDoCaminho(caminhos, c.id, cursos)}
            avisos={[...(repetidos[c.id] ? [`Este caminho nunca será usado: o caminho ${repetidos[c.id]} tem as mesmas condições`] : []), ...avisoDeAtributoVazio(c)]}
            erros={errosDoCaminho(caminhos, c)}
            setores={setores}
            teste={teste && testeDaLinha(teste, i + 1, cursos)}
            abrir={(origem) => abrir(c.id, origem)}
            mover={(delta) => {
              editar((cs) => moverCaminho(cs, c.id, delta))
              setAnuncio(`Caminho movido para a posição ${i + 1 + delta}`)
            }}
            remover={() => editar((cs) => removerCaminho(cs, c.id))}
          />
        ))}
      </ul>
      <div className="flex flex-col items-start gap-1">
        <Button ref={adicionar} type="button" variant="ghost" disabled={cheio} onClick={() => editar(acrescentarCaminho)}>
          <Plus aria-hidden="true" />
          Adicionar caminho
        </Button>
        {cheio && <p className="m-0 text-xs text-muted-foreground">{`O fluxo já tem ${MaximoDeCaminhos} caminhos, o máximo permitido.`}</p>}
      </div>
      <p role="status" aria-live="polite" className="sr-only">
        {anuncio}
      </p>
    </div>
  )
}
