import { Fragment } from 'react'
import type { Setor } from '../comum'
import { etapasDaCadeia, type CaminhoEditavel } from './caminhos'
import type { TesteDaLinha } from './resultadoDoTeste'

type PropsDaCadeia = { caminho: CaminhoEditavel; setores: Setor[]; teste: Extract<TesteDaLinha, { situacao: 'vale' }> }

export function CadeiaTestada({ caminho, setores, teste }: PropsDaCadeia) {
  return etapasDaCadeia(caminho, setores).map((e, i) => (
    <Fragment key={e.id}>
      {i > 0 && ' → '}
      {teste.puladas.some((p) => p.ordem === i + 1) ? <s>{e.nome}</s> : e.nome}
      {e.prazo}
    </Fragment>
  ))
}

export function NotaDoTeste({ teste }: { teste: TesteDaLinha }) {
  if (teste.situacao === 'nao-combina') return <p className="m-0 text-xs font-medium">{`Não combina: ${teste.frase}`}</p>
  if (teste.situacao === 'nao-chega') return <p className="m-0 text-xs text-muted-foreground">Não chega aqui</p>
  return (
    <div className="flex flex-col gap-1 text-xs">
      <p className="m-0 font-semibold">Este aluno entra aqui</p>
      {teste.puladas.map((p) => (
        <p key={p.ordem} className="m-0">{`Pulada: ${p.motivo}`}</p>
      ))}
      <p className="m-0">{`O chamado abre em ${teste.inicial}.`}</p>
    </div>
  )
}
