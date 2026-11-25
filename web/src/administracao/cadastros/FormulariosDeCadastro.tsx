import type { Dispatch, JSX, ReactNode, SetStateAction } from 'react'
import { ErroDoCampo } from '../../Campo'
import { Marca } from '../../Marca'
import { Opcoes } from '../../Opcoes'
import { Input } from '../../ui/input'
import { Label } from '../../ui/label'
import { NativeSelect } from '../../ui/native-select'
import { Textarea } from '../../ui/textarea'
import { abrangenciaDoFluxo, semLideranca, SemestresDe1a12 } from '../comum'
import type { Aba, Listas } from '../LinhasDosCadastros'

export type Ficha = Record<string, any>
export type Campos = { editando: Ficha; setEditando: Dispatch<SetStateAction<Ficha | undefined>>; dados?: Listas; erros: Record<string, string> }
export const CamposComErro = ['nome', 'titulo', 'texto', 'setorId', 'categoriaId', 'setorCoordenacaoId', 'cursoId', 'semestre']

const campo = ({ setEditando, editando, erros }: Campos, k: string, id: string) => ({
  value: editando[k],
  'aria-invalid': !!erros[k],
  'aria-describedby': erros[k] ? `${id}-erro` : undefined,
  onChange: (e: { target: { value: string } }) => setEditando((f) => f && { ...f, [k]: e.target.value }),
})

function Rotulado({ id, rotulo, erro, children }: { id: string; rotulo: string; erro?: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>{rotulo}</Label>
      {children}
      <ErroDoCampo id={id} erro={erro} />
    </div>
  )
}

export function CampoNome(c: Campos) {
  return (
    <Rotulado id="cad-nome" rotulo="Nome" erro={c.erros.nome}>
      <Input id="cad-nome" name="nome" autoComplete="off" {...campo(c, 'nome', 'cad-nome')} />
    </Rotulado>
  )
}

function NomeEMarcas({ c, marcas }: { c: Campos; marcas: [id: string, rotulo: string, chave: string][] }) {
  return (
    <>
      <CampoNome {...c} />
      {marcas.map(([id, rotulo, chave]) => (
        <Marca key={id} id={id} rotulo={rotulo} marcado={c.editando[chave]} mudar={(v) => c.setEditando((f) => f && { ...f, [chave]: v })} />
      ))}
    </>
  )
}

function TurmaDaLideranca(c: Campos) {
  const { editando } = c
  if (editando.id) {
    return editando.cursoId ? (
      <p className="m-0 text-sm text-muted-foreground">{`Liderança de semestre: ${abrangenciaDoFluxo({ cursoId: editando.cursoId, semestre: editando.semestre }, c.dados?.cursos ?? [])}`}</p>
    ) : null
  }
  return (
    <>
      <Marca id="cad-lideranca" rotulo="Liderança de semestre" marcado={editando.lideranca} mudar={(v) => c.setEditando((f) => f && { ...f, lideranca: v })} />
      {editando.lideranca && (
        <>
          <Escolha c={c} id="cad-lideranca-curso" rotulo="Curso" chave="cursoId" vazio="Escolha o curso" itens={c.dados?.cursos} />
          <Rotulado id="cad-lideranca-semestre" rotulo="Semestre" erro={c.erros.semestre}>
            <NativeSelect id="cad-lideranca-semestre" className="w-full" {...campo(c, 'semestre', 'cad-lideranca-semestre')}>
              <option value="">Escolha o semestre</option>
              {SemestresDe1a12.map((n) => (
                <option key={n} value={n}>
                  {n}º semestre
                </option>
              ))}
            </NativeSelect>
          </Rotulado>
        </>
      )}
    </>
  )
}

const CamposDeSetor = (c: Campos) => (
  <>
    <NomeEMarcas
      c={c}
      marcas={[
        ['cad-ativo', 'Ativo', 'ativo'],
      ]}
    />
    <TurmaDaLideranca {...c} />
  </>
)

const CamposDeCategoria = (c: Campos) => <NomeEMarcas c={c} marcas={[['cad-ativa', 'Ativa', 'ativa']]} />

function Escolha({ c, id, rotulo, chave, vazio, itens }: { c: Campos; id: string; rotulo: string; chave: string; vazio: string; itens?: { id: number; nome: string }[] }) {
  return (
    <Rotulado id={id} rotulo={rotulo} erro={c.erros[chave]}>
      <NativeSelect id={id} className="w-full" {...campo(c, chave, id)}>
        <Opcoes vazio={vazio} itens={itens} />
      </NativeSelect>
    </Rotulado>
  )
}

const CamposDeCurso = (c: Campos) => (
  <>
    <CampoNome {...c} />
    <Escolha c={c} id="cad-coordenacao" rotulo="Setor de coordenação" chave="setorCoordenacaoId" vazio="Sem coordenação (segue o fluxo de Não classificado)" itens={c.dados?.setores.filter(semLideranca)} />
  </>
)

const Abrangencias: [string, string][] = [
  ['TODOS', 'Todos os cursos'],
  ['CURSO', 'Um curso'],
  ['SEMESTRE', 'Um semestre de um curso'],
]

function CamposDeFluxo(c: Campos) {
  const abrangencia = c.editando.abrangencia
  return (
    <>
      <Escolha c={c} id="cad-categoria" rotulo="Categoria" chave="categoriaId" vazio="Escolha a categoria" itens={c.dados?.categorias} />
      <Rotulado id="cad-abrangencia" rotulo="Abrangência" erro={c.erros.abrangencia}>
        <NativeSelect id="cad-abrangencia" className="w-full" {...campo(c, 'abrangencia', 'cad-abrangencia')}>
          {Abrangencias.map(([valor, rotulo]) => (
            <option key={valor} value={valor}>
              {rotulo}
            </option>
          ))}
        </NativeSelect>
      </Rotulado>
      {abrangencia !== 'TODOS' && <Escolha c={c} id="cad-curso" rotulo="Curso" chave="cursoId" vazio="Escolha o curso" itens={c.dados?.cursos} />}
      {abrangencia === 'SEMESTRE' && (
        <Rotulado id="cad-semestre" rotulo="Semestre" erro={c.erros.semestre}>
          <NativeSelect id="cad-semestre" className="w-full" {...campo(c, 'semestre', 'cad-semestre')}>
            <option value="">Escolha o semestre</option>
            {SemestresDe1a12.map((n) => (
              <option key={n} value={n}>
                {n}º semestre
              </option>
            ))}
          </NativeSelect>
        </Rotulado>
      )}
    </>
  )
}
const CamposDePronta = (c: Campos) => (
  <>
    <Escolha c={c} id="cad-setor-pronta" rotulo="Setor" chave="setorId" vazio="Escolha o setor" itens={c.dados?.setores} />
    <Rotulado id="cad-titulo" rotulo="Título" erro={c.erros.titulo}>
      <Input id="cad-titulo" name="titulo" autoComplete="off" {...campo(c, 'titulo', 'cad-titulo')} />
    </Rotulado>
    <Rotulado id="cad-texto" rotulo="Texto" erro={c.erros.texto}>
      <Textarea id="cad-texto" rows={4} maxLength={4000} {...campo(c, 'texto', 'cad-texto')} />
    </Rotulado>
  </>
)

export const CamposDaAba: Record<Aba, (c: Campos) => JSX.Element> = {
  setores: CamposDeSetor,
  categorias: CamposDeCategoria,
  cursos: CamposDeCurso,
  fluxos: CamposDeFluxo,
  prontas: CamposDePronta,
}
