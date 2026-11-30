import { ArrowDown, ArrowUp, Trash2 } from 'lucide-react'
import { Button } from '../../ui/button'
import type { Curso, Setor } from '../comum'
import { avisoDeAtributoVazio, errosDoCaminho, fraseDasCondicoes, moverCaminho, PadraoDoFluxo, removerCaminho, type CaminhoEditavel, type Caminhos } from './caminhos'
import { EditorDeCondicoes } from './EditorDeCondicoes'
import { ListaDeEtapas } from './ListaDeEtapas'

type Editar = (f: (cs: Caminhos) => Caminhos) => void

type Props = {
  n: number
  caminho: CaminhoEditavel
  caminhos: Caminhos
  padrao: boolean
  repetidoDe?: number
  setores: Setor[]
  cursos: Curso[]
  editar: Editar
  anunciar: (posicao: number) => void
}

function Controles({ n, total, editar, caminho, anunciar }: Pick<Props, 'n' | 'editar' | 'caminho' | 'anunciar'> & { total: number }) {
  const mover = (delta: number) => {
    editar((cs) => moverCaminho(cs, caminho.id, delta))
    anunciar(n + delta)
  }
  return (
    <div className="flex gap-2">
      <Button type="button" variant="outline" size="icon" aria-label={`Mover caminho ${n} para cima`} disabled={n === 1} onClick={() => mover(-1)}>
        <ArrowUp aria-hidden="true" />
      </Button>
      <Button type="button" variant="outline" size="icon" aria-label={`Mover caminho ${n} para baixo`} disabled={n >= total - 1} onClick={() => mover(1)}>
        <ArrowDown aria-hidden="true" />
      </Button>
      <Button type="button" variant="outline" size="icon" aria-label={`Remover caminho ${n}`} onClick={() => editar((cs) => removerCaminho(cs, caminho.id))}>
        <Trash2 aria-hidden="true" />
      </Button>
    </div>
  )
}

export function CartaoDoCaminho({ n, caminho, caminhos, padrao, repetidoDe, setores, cursos, editar, anunciar }: Props) {
  const erros = errosDoCaminho(caminhos, caminho)
  const avisos = [...(repetidoDe ? [`Este caminho nunca será usado: o caminho ${repetidoDe} tem as mesmas condições`] : []), ...avisoDeAtributoVazio(caminho)]
  return (
    <fieldset className="flex flex-col gap-3 rounded-lg border p-3">
      <legend className="px-1 text-sm font-semibold">Caminho {n}</legend>
      <p className="m-0 text-sm font-medium">{padrao ? PadraoDoFluxo : fraseDasCondicoes(caminho.condicoes, cursos)}</p>
      {avisos.map((a) => (
        <p key={a} className="m-0 text-xs text-muted-foreground">
          {a}
        </p>
      ))}
      {erros.map((e) => (
        <p key={e} role="alert" className="m-0 text-xs text-destructive">
          {e}
        </p>
      ))}
      {!padrao && <EditorDeCondicoes caminho={caminho} cursos={cursos} editar={editar} />}
      <ListaDeEtapas caminho={caminho} setores={setores} editar={editar} />
      {!padrao && <Controles n={n} total={caminhos.length} editar={editar} caminho={caminho} anunciar={anunciar} />}
    </fieldset>
  )
}
