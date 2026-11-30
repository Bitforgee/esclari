import { Plus } from 'lucide-react'
import { useState } from 'react'
import { Button } from '../../ui/button'
import type { Curso, Setor } from '../comum'
import { acrescentarCaminho, caminhosRepetidos, MaximoDeCaminhos, podeAcrescentarCaminho, type Caminhos } from './caminhos'
import { CartaoDoCaminho } from './CartaoDoCaminho'

type Props = { caminhos: Caminhos; setores: Setor[]; cursos: Curso[]; editar: (f: (cs: Caminhos) => Caminhos) => void }

export function ListaDeCaminhos({ caminhos, setores, cursos, editar }: Props) {
  const [anuncio, setAnuncio] = useState('')
  const repetidos = caminhosRepetidos(caminhos)
  const cheio = !podeAcrescentarCaminho(caminhos)
  return (
    <>
      {caminhos.map((c, i) => (
        <CartaoDoCaminho
          key={c.id}
          n={i + 1}
          caminho={c}
          caminhos={caminhos}
          padrao={i === caminhos.length - 1}
          repetidoDe={repetidos[c.id]}
          setores={setores}
          cursos={cursos}
          editar={editar}
          anunciar={(posicao) => setAnuncio(`Caminho movido para a posição ${posicao}`)}
        />
      ))}
      <div className="flex flex-col items-start gap-1">
        <Button type="button" variant="outline" disabled={cheio} onClick={() => editar(acrescentarCaminho)}>
          <Plus aria-hidden="true" />
          Adicionar caminho
        </Button>
        {cheio && <p className="m-0 text-xs text-muted-foreground">{`O fluxo já tem ${MaximoDeCaminhos} caminhos, o máximo permitido.`}</p>}
      </div>
      <p role="status" aria-live="polite" className="sr-only">
        {anuncio}
      </p>
    </>
  )
}
