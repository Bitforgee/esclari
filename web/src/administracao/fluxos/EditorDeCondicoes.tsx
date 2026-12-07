import { Plus, X } from 'lucide-react'
import { Button } from '../../ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '../../ui/dropdown-menu'
import { Modalidades, SemestresDe1a12, Turnos, type Atributo, type Curso } from '../comum'
import { acrescentarCondicao, atributosLivres, mudarValores, nomeDoValor, removerCondicao, RotulosDosAtributos, type CaminhoEditavel, type Caminhos, type CondicaoEditavel } from './caminhos'
import { EscolhaMultipla } from './EscolhaMultipla'

type Editar = (f: (cs: Caminhos) => Caminhos) => void

function opcoesDe(atributo: Atributo, cursos: Curso[]): [string, string][] {
  if (atributo === 'CURSO') return cursos.map((c) => [String(c.id), c.nome])
  if (atributo === 'SEMESTRE') return SemestresDe1a12.map((n) => [String(n), `${n}º semestre`])
  return atributo === 'TURNO' ? Turnos : Modalidades
}

type PropsDaCondicao = { caminhoId: string; condicao: CondicaoEditavel; cursos: Curso[]; editar: Editar }

function Condicao({ caminhoId, condicao, cursos, editar }: PropsDaCondicao) {
  const rotulo = RotulosDosAtributos[condicao.atributo]
  return (
    <div className="flex items-end gap-2">
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <span aria-hidden="true" className="text-sm text-muted-foreground">
          {rotulo}
        </span>
        <EscolhaMultipla
          rotulo={rotulo}
          opcoes={opcoesDe(condicao.atributo, cursos)}
          valores={condicao.valores}
          nomeDe={(v) => nomeDoValor(condicao.atributo, v, cursos)}
          mudar={(valores) => editar((cs) => mudarValores(cs, caminhoId, condicao.id, valores))}
        />
      </div>
      <Button type="button" variant="ghost" size="icon" aria-label={`Remover condição de ${rotulo.toLowerCase()}`} onClick={() => editar((cs) => removerCondicao(cs, caminhoId, condicao.id))}>
        <X aria-hidden="true" />
      </Button>
    </div>
  )
}

type Props = { caminho: CaminhoEditavel; cursos: Curso[]; editar: Editar }

export function EditorDeCondicoes({ caminho, cursos, editar }: Props) {
  const livres = atributosLivres(caminho)
  return (
    <>
      {caminho.condicoes.map((c) => (
        <Condicao key={c.id} caminhoId={caminho.id} condicao={c} cursos={cursos} editar={editar} />
      ))}
      {livres.length > 0 && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button type="button" variant="ghost" className="self-start">
              <Plus aria-hidden="true" />
              Adicionar condição
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start">
            {livres.map((a) => (
              <DropdownMenuItem key={a} className="pointer-coarse:min-h-11" onSelect={() => editar((cs) => acrescentarCondicao(cs, caminho.id, a))}>
                {RotulosDosAtributos[a]}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </>
  )
}
