import { useEffect, useState } from 'react'
import { Confirmar } from '../../Confirmar'
import { Button } from '../../ui/button'
import { Sheet, SheetContent, SheetFooter, SheetHeader, SheetTitle } from '../../ui/sheet'
import { Celular, useConsulta } from '../../ui/use-mobile'
import type { Curso, Setor } from '../comum'
import { errosDoCaminho, prazosValidos, type CaminhoEditavel, type Caminhos } from './caminhos'
import { EditorDeCondicoes } from './EditorDeCondicoes'
import { ListaDeEtapas } from './ListaDeEtapas'

type PropsDoGrupo = { caminho: CaminhoEditavel; erros: string[]; padrao: boolean; cursos: Curso[]; editar: (f: (cs: Caminhos) => Caminhos) => void }

function QuemEntra({ caminho, erros, padrao, cursos, editar }: PropsDoGrupo) {
  return (
    <fieldset className="m-0 flex min-w-0 flex-col gap-3 border-0 p-0">
      <legend className="p-0 text-sm font-semibold">Quem entra</legend>
      <p className="m-0 text-xs text-muted-foreground">{padrao ? 'Quem não entrar em nenhum caminho acima.' : 'O aluno precisa combinar com todas as condições.'}</p>
      {erros.map((e) => (
        <p key={e} role="alert" className="m-0 text-xs text-destructive">
          {e}
        </p>
      ))}
      {!padrao && <EditorDeCondicoes caminho={caminho} cursos={cursos} editar={editar} />}
    </fieldset>
  )
}

type Props = {
  n: number
  caminho: CaminhoEditavel
  caminhos: Caminhos
  setores: Setor[]
  cursos: Curso[]
  origem: HTMLElement | null
  aoMudar: (alterado: boolean) => void
  concluir: (caminho: CaminhoEditavel) => void
  remover: () => void
  fechar: () => void
}

const comparavel = (c: CaminhoEditavel) => JSON.stringify({ ...c, condicoes: c.condicoes.map((x) => ({ ...x, valores: [...x.valores].sort() })) })

export function PainelDoCaminho({ n, caminho, caminhos, setores, cursos, origem, aoMudar, concluir, remover, fechar }: Props) {
  const celular = useConsulta(Celular)
  const [copia, setCopia] = useState(caminho)
  const [perguntando, setPerguntando] = useState(false)
  const alterado = comparavel(copia) !== comparavel(caminho)
  const padrao = n === caminhos.length
  useEffect(() => aoMudar(alterado), [alterado, aoMudar])
  const editar = (f: (cs: Caminhos) => Caminhos) => setCopia((c) => f([c])[0])
  const tentarFechar = () => (alterado ? setPerguntando(true) : fechar())
  return (
    <Sheet open onOpenChange={(aberto) => !aberto && tentarFechar()}>
      <SheetContent
        aria-describedby={undefined}
        className={celular ? 'h-dvh w-full max-w-none gap-0 rounded-none border-0 sm:max-w-none' : 'w-110 max-w-full gap-0 sm:max-w-110'}
        onCloseAutoFocus={(e) => {
          e.preventDefault()
          origem?.focus()
        }}
      >
        <SheetHeader className="border-b">
          <SheetTitle>{`Caminho ${n}`}</SheetTitle>
        </SheetHeader>
        <div className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto overscroll-contain p-4">
          <QuemEntra caminho={copia} erros={errosDoCaminho(caminhos, copia)} padrao={padrao} cursos={cursos} editar={editar} />
          <fieldset className="m-0 flex min-w-0 flex-col gap-3 border-0 p-0">
            <legend className="p-0 text-sm font-semibold">Etapas</legend>
            <p className="m-0 text-xs text-muted-foreground">Sem resposta no prazo, o chamado passa para a etapa seguinte.</p>
            <ListaDeEtapas caminho={copia} setores={setores} editar={editar} />
          </fieldset>
        </div>
        <SheetFooter className="flex-row items-center justify-between border-t pb-[calc(1rem+env(safe-area-inset-bottom))]">
          {!padrao && (
            <Button type="button" variant="ghost" className="text-destructive" onClick={remover}>
              Remover caminho
            </Button>
          )}
          <Button type="button" className="ms-auto" disabled={!prazosValidos(copia)} onClick={() => (alterado ? concluir(copia) : fechar())}>
            Concluir
          </Button>
        </SheetFooter>
        <Confirmar aberto={perguntando} fechar={() => setPerguntando(false)} titulo="Descartar as alterações deste caminho?" botao="Descartar" voltar="Continuar editando" destrutivo confirmar={fechar}>
          O que você mudou neste painel será perdido.
        </Confirmar>
      </SheetContent>
    </Sheet>
  )
}
