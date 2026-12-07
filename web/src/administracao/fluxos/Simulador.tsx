import { useMutation } from '@tanstack/react-query'
import { FlaskConical } from 'lucide-react'
import { useRef, useState, type FormEvent } from 'react'
import { BotaoAcao } from '../../acao'
import { api } from '../../api'
import { ErroDe } from '../../ErroDe'
import { Opcoes } from '../../Opcoes'
import { Button } from '../../ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../../ui/dialog'
import { NativeSelect } from '../../ui/native-select'
import { Modalidades, SemestresDe1a12, Turnos, type Curso, type Fluxo } from '../comum'
import { paraApi, type Caminhos } from './caminhos'
import { fraseDoAluno, type AlunoTestado, type Simulacao, type Teste } from './resultadoDoTeste'

function versaoParaTestar(fluxo: Fluxo, alterado: boolean, salvo: boolean) {
  if (alterado) return 'EDICAO'
  if (salvo) return 'RASCUNHO'
  return fluxo.vigente ? 'VIGENTE' : null
}

type Entrada = { fluxo: Fluxo; caminhos: Caminhos; alterado: boolean; salvo: boolean }
type Pedido = { aluno: AlunoTestado; numero: number }

export function useSimulador({ fluxo, caminhos, alterado, salvo }: Entrada) {
  const [cursoId, setCursoId] = useState('')
  const [semestre, setSemestre] = useState('')
  const [turno, setTurno] = useState('')
  const [modalidade, setModalidade] = useState('')
  const [faltou, setFaltou] = useState(false)
  const [aberto, setAberto] = useState(false)
  const [teste, setTeste] = useState<Teste>()
  const vale = useRef(0)
  const origem = useRef<HTMLElement>(null)
  const botao = useRef<HTMLButtonElement>(null)
  const versao = versaoParaTestar(fluxo, alterado, salvo)
  const simular = useMutation({
    mutationFn: ({ aluno }: Pedido) => api<Simulacao>(`/api/admin/fluxos/${fluxo.id}/simular`, { versao, ...aluno, ...(versao === 'EDICAO' ? paraApi(caminhos) : {}) }),
    onSuccess: (resultado, { aluno, numero }) => {
      if (numero !== vale.current) return
      setTeste({ aluno, resultado })
      setAberto(false)
    },
  })
  const escolhido = !!cursoId && !!semestre
  const pedir = () => {
    if (!escolhido) return setFaltou(true)
    simular.mutate({ numero: ++vale.current, aluno: { cursoId: Number(cursoId), semestre: Number(semestre), turno: turno || null, modalidade: modalidade || null } })
  }
  const abrir = (de: HTMLElement) => {
    origem.current = de
    simular.reset()
    setFaltou(false)
    setAberto(true)
  }
  const fechar = () => {
    vale.current++
    setAberto(false)
  }
  const sair = () => {
    vale.current++
    setTeste(undefined)
  }
  const encerrar = () => {
    sair()
    botao.current?.focus()
  }
  return {
    botao, encerrar, cursoId, setCursoId, semestre, setSemestre, turno, setTurno, modalidade, setModalidade,
    versao, aberto, abrir, fechar, voltarFoco: () => origem.current?.focus(), pedir, teste, sair,
    dica: faltou && !escolhido, pendente: simular.isPending, erro: simular.error,
  }
}

export type EstadoDoSimulador = ReturnType<typeof useSimulador>

export function BotaoTestar({ s }: { s: EstadoDoSimulador }) {
  return (
    <Button ref={s.botao} type="button" variant="outline" disabled={!s.versao} onClick={(e) => s.abrir(e.currentTarget)}>
      <FlaskConical aria-hidden="true" />
      Testar
    </Button>
  )
}

type PropsDoSeletor = { rotulo: string; vazio: string; opcoes: [string, string][]; valor: string; mudar: (valor: string) => void }

function Seletor({ rotulo, vazio, opcoes, valor, mudar }: PropsDoSeletor) {
  return (
    <label className="flex flex-col gap-1 text-sm [&>[data-slot=native-select-wrapper]]:w-full">
      <span className="text-muted-foreground">
        {rotulo}
      </span>
      <NativeSelect aria-label={rotulo} className="w-full" value={valor} onChange={(e) => mudar(e.target.value)}>
        <option value="">{vazio}</option>
        {opcoes.map(([v, nome]) => (
          <option key={v} value={v}>
            {nome}
          </option>
        ))}
      </NativeSelect>
    </label>
  )
}

export function DialogoDeTeste({ s, cursos }: { s: EstadoDoSimulador; cursos: Curso[] }) {
  const enviar = (e: FormEvent) => {
    e.preventDefault()
    s.pedir()
  }
  return (
    <Dialog open={s.aberto} onOpenChange={(a) => !a && s.fechar()}>
      <DialogContent
        aria-describedby={undefined}
        className="max-h-[calc(100dvh-2rem)] overflow-y-auto"
        onCloseAutoFocus={(e) => {
          e.preventDefault()
          s.voltarFoco()
        }}
      >
        <DialogHeader>
          <DialogTitle>Testar um aluno</DialogTitle>
        </DialogHeader>
        <form className="flex flex-col gap-3" onSubmit={enviar}>
          <label className="flex flex-col gap-1 text-sm [&>[data-slot=native-select-wrapper]]:w-full">
            <span className="text-muted-foreground">
              Curso do aluno
            </span>
            <NativeSelect aria-label="Curso do aluno" className="w-full" value={s.cursoId} onChange={(e) => s.setCursoId(e.target.value)}>
              <Opcoes vazio="Escolha o curso" itens={cursos} />
            </NativeSelect>
          </label>
          <Seletor rotulo="Semestre do aluno" vazio="Escolha o semestre" opcoes={SemestresDe1a12.map((n) => [String(n), `${n}º semestre`])} valor={s.semestre} mudar={s.setSemestre} />
          <Seletor rotulo="Turno do aluno (opcional)" vazio="Sem turno" opcoes={Turnos} valor={s.turno} mudar={s.setTurno} />
          <Seletor rotulo="Modalidade do aluno (opcional)" vazio="Sem modalidade" opcoes={Modalidades} valor={s.modalidade} mudar={s.setModalidade} />
          <ErroDe erro={s.erro} />
          <div aria-live="polite">{s.dica && <p className="m-0 text-sm text-muted-foreground">Escolha o curso e o semestre.</p>}</div>
          <BotaoAcao type="submit" className="self-end" pendente={s.pendente}>
            Testar
          </BotaoAcao>
        </form>
      </DialogContent>
    </Dialog>
  )
}

export function FaixaDoTeste({ s, cursos }: { s: EstadoDoSimulador; cursos: Curso[] }) {
  return (
    <div aria-live="polite" data-testid="faixa-do-teste">
      {s.teste && (
        <div className="flex flex-wrap items-center gap-2 rounded-lg border bg-muted px-3 py-2 text-sm">
          <p className="m-0 min-w-0 flex-1 basis-56 font-medium">{`Testando: ${fraseDoAluno(s.teste.aluno, cursos)}`}</p>
          <Button type="button" variant="outline" size="sm" className="max-md:h-11 pointer-coarse:h-11" onClick={(e) => s.abrir(e.currentTarget)}>
            Alterar
          </Button>
          <Button type="button" variant="ghost" size="sm" className="max-md:h-11 pointer-coarse:h-11" onClick={s.encerrar}>
            Sair do teste
          </Button>
          <span className="sr-only">{`Vale o caminho ${s.teste.resultado.caminho.ordem}. O chamado abre em ${s.teste.resultado.inicial}.`}</span>
        </div>
      )}
    </div>
  )
}
