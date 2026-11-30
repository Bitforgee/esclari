import { useMutation } from '@tanstack/react-query'
import { useState } from 'react'
import { BotaoAcao } from '../../acao'
import { api } from '../../api'
import { ErroDe } from '../../ErroDe'
import { Opcoes } from '../../Opcoes'
import { NativeSelect } from '../../ui/native-select'
import { Destinos, Modalidades, SemestresDe1a12, Turnos, type Curso, type Destino, type Fluxo } from '../comum'
import { PadraoDoFluxo } from './caminhos'

export type Simulacao = {
  etapas: { ordem: number; destino: Destino; setor: string | null; situacao: string; motivo: string | null }[]
  inicial: string
  caminho: { ordem: number; padrao: boolean }
}

export const valeOCaminho = (c: Simulacao['caminho'], frase: string) => (c.padrao ? `Vale o caminho ${PadraoDoFluxo}` : `Vale o caminho ${c.ordem}: ${frase}`)

function ResultadoDaSimulacao({ resultado, frase }: { resultado: Simulacao; frase: string }) {
  return (
    <div className="flex flex-col gap-1 text-sm">
      <p className="m-0 font-medium">{valeOCaminho(resultado.caminho, frase)}</p>
      <ol className="m-0 ps-5">
        {resultado.etapas.map((e) => (
          <li key={e.ordem}>
            {Destinos.find(([d]) => d === e.destino)![1]}: {e.setor ?? `Pulada: ${e.motivo}`}
          </li>
        ))}
      </ol>
      <p className="m-0">O chamado abre em {resultado.inicial}.</p>
    </div>
  )
}

type Props = { fluxo: Fluxo; cursos: Curso[]; versao: 'RASCUNHO' | 'VIGENTE' | null; aoSimular: (r: Simulacao) => void }

export function useSimulador({ fluxo, versao, aoSimular }: Pick<Props, 'fluxo' | 'versao' | 'aoSimular'>) {
  const [cursoId, setCursoId] = useState('')
  const [semestre, setSemestre] = useState('')
  const [turno, setTurno] = useState('')
  const [modalidade, setModalidade] = useState('')
  const [faltou, setFaltou] = useState(false)
  const simular = useMutation({
    mutationFn: () => api<Simulacao>(`/api/admin/fluxos/${fluxo.id}/simular`, { versao, cursoId: Number(cursoId), semestre: Number(semestre), turno: turno || null, modalidade: modalidade || null }),
    onSuccess: aoSimular,
  })
  const escolhido = !!cursoId && !!semestre
  const pedir = () => (escolhido ? simular.mutate() : setFaltou(true))
  return { cursoId, setCursoId, semestre, setSemestre, turno, setTurno, modalidade, setModalidade, simular, pedir, versao, dica: faltou && !escolhido }
}

export type EstadoDoSimulador = ReturnType<typeof useSimulador>

export function BotaoSimular({ s }: { s: EstadoDoSimulador }) {
  return (
    <BotaoAcao type="button" variant="outline" pendente={s.simular.isPending} disabled={!s.versao} onClick={s.pedir}>
      Simular
    </BotaoAcao>
  )
}

export function Simulador({ s, cursos, resultado, frase }: { s: EstadoDoSimulador; cursos: Curso[]; resultado?: Simulacao; frase: string }) {
  return (
    <section className="flex flex-col gap-2" aria-label="Simulação">
      <h3 className="m-0 text-base font-semibold">Simular um aluno</h3>
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-1">
      <NativeSelect aria-label="Curso do aluno" className="w-full" value={s.cursoId} onChange={(e) => s.setCursoId(e.target.value)}>
        <Opcoes vazio="Escolha o curso" itens={cursos} />
      </NativeSelect>
      <NativeSelect aria-label="Semestre do aluno" className="w-full" value={s.semestre} onChange={(e) => s.setSemestre(e.target.value)}>
        <option value="">Escolha o semestre</option>
        {SemestresDe1a12.map((n) => (
          <option key={n} value={n}>
            {n}º semestre
          </option>
        ))}
      </NativeSelect>
      <NativeSelect aria-label="Turno do aluno (opcional)" className="w-full" value={s.turno} onChange={(e) => s.setTurno(e.target.value)}>
        <option value="">Sem turno</option>
        {Turnos.map(([valor, rotulo]) => (
          <option key={valor} value={valor}>
            {rotulo}
          </option>
        ))}
      </NativeSelect>
      <NativeSelect aria-label="Modalidade do aluno (opcional)" className="w-full" value={s.modalidade} onChange={(e) => s.setModalidade(e.target.value)}>
        <option value="">Sem modalidade</option>
        {Modalidades.map(([valor, rotulo]) => (
          <option key={valor} value={valor}>
            {rotulo}
          </option>
        ))}
      </NativeSelect>
      </div>
      <ErroDe erro={s.simular.error} />
      <div aria-live="polite">
        {s.dica && <p className="m-0 text-sm text-muted-foreground">Escolha o curso e o semestre.</p>}
        {resultado && <ResultadoDaSimulacao resultado={resultado} frase={frase} />}
      </div>
    </section>
  )
}