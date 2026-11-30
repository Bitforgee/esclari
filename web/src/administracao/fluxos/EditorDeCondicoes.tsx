import { Plus, X } from 'lucide-react'
import { useState } from 'react'
import { Marca } from '../../Marca'
import { Button } from '../../ui/button'
import { NativeSelect } from '../../ui/native-select'
import { Modalidades, SemestresDe1a12, Turnos, type Atributo, type Curso } from '../comum'
import { acrescentarCondicao, atributosLivres, mudarValores, removerCondicao, RotulosDosAtributos, type CaminhoEditavel, type Caminhos, type CondicaoEditavel } from './caminhos'

type Editar = (f: (cs: Caminhos) => Caminhos) => void

function opcoesDe(atributo: Atributo, cursos: Curso[]): [string, string][] {
  if (atributo === 'CURSO') return cursos.map((c) => [String(c.id), c.nome])
  if (atributo === 'SEMESTRE') return SemestresDe1a12.map((n) => [String(n), `${n}º semestre`])
  return atributo === 'TURNO' ? Turnos : Modalidades
}

type PropsDaCondicao = { caminhoId: string; condicao: CondicaoEditavel; cursos: Curso[]; editar: Editar }

function Condicao({ caminhoId, condicao, cursos, editar }: PropsDaCondicao) {
  const rotulo = RotulosDosAtributos[condicao.atributo]
  const alternar = (valor: string, marcado: boolean) =>
    editar((cs) => mudarValores(cs, caminhoId, condicao.id, marcado ? [...condicao.valores, valor] : condicao.valores.filter((v) => v !== valor)))
  return (
    <fieldset className="flex flex-col gap-1 rounded-md border p-2">
      <legend className="px-1 text-sm font-medium">{rotulo}</legend>
      <div className="flex flex-wrap gap-x-4">
        {opcoesDe(condicao.atributo, cursos).map(([valor, nome]) => (
          <Marca key={valor} id={`${condicao.id}-${valor}`} rotulo={nome} marcado={condicao.valores.includes(valor)} mudar={(m) => alternar(valor, m)} />
        ))}
      </div>
      <Button type="button" variant="ghost" className="self-start" aria-label={`Remover condição de ${rotulo.toLowerCase()}`} onClick={() => editar((cs) => removerCondicao(cs, caminhoId, condicao.id))}>
        <X aria-hidden="true" />
        Remover condição
      </Button>
    </fieldset>
  )
}

type Props = { caminho: CaminhoEditavel; cursos: Curso[]; editar: Editar }

export function EditorDeCondicoes({ caminho, cursos, editar }: Props) {
  const livres = atributosLivres(caminho)
  const [escolhido, setEscolhido] = useState<Atributo | ''>('')
  const atributo = livres.find((a) => a === escolhido) ?? livres[0]
  return (
    <div className="flex flex-col gap-2">
      {caminho.condicoes.map((c) => (
        <Condicao key={c.id} caminhoId={caminho.id} condicao={c} cursos={cursos} editar={editar} />
      ))}
      {atributo && (
        <div className="flex flex-wrap items-center gap-2">
          <NativeSelect aria-label="Atributo da nova condição" className="w-full sm:w-auto" value={atributo} onChange={(e) => setEscolhido(e.target.value as Atributo)}>
            {livres.map((a) => (
              <option key={a} value={a}>
                {RotulosDosAtributos[a]}
              </option>
            ))}
          </NativeSelect>
          <Button type="button" variant="outline" onClick={() => editar((cs) => acrescentarCondicao(cs, caminho.id, atributo))}>
            <Plus aria-hidden="true" />
            Adicionar condição
          </Button>
        </div>
      )}
    </div>
  )
}
