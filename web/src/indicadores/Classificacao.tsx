import { useId } from 'react'
import { numero, porcentagem } from '../formatos'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../ui/table'
import type { ClassificacaoNaAbertura } from './tipos'
import { Medida } from './Variacao'

const Origens = { IA: 'IA', ALUNO: 'Aluno', ARTIGO: 'Artigo', PADRAO: 'Padrão' }

const pct = (v: number | null) => (v === null ? '—' : porcentagem(v))

export function CategoriaCerta({ c }: { c: ClassificacaoNaAbertura }) {
  return (
    <dl className="m-0">
      <Medida rotulo="Categoria certa na abertura" valor={pct(c.mantida)} nota="Chamados do período que não precisaram mudar de categoria." />
    </dl>
  )
}

export function PorOrigem({ c }: { c: ClassificacaoNaAbertura }) {
  const id = useId()
  return (
    <section className="flex min-w-0 flex-col gap-2">
      <h3 id={id} className="m-0 text-sm font-medium">
        Por origem
      </h3>
      <Table aria-labelledby={id}>
        <TableHeader>
          <TableRow>
            <TableHead>Origem</TableHead>
            <TableHead className="text-end">Chamados</TableHead>
            <TableHead className="text-end">Mantida</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {c.porOrigem.map((o) => (
            <TableRow key={o.origem}>
              <TableCell>{Origens[o.origem]}</TableCell>
              <TableCell className="text-end tabular-nums">{numero(o.chamados)}</TableCell>
              <TableCell className="text-end tabular-nums">{pct(o.mantida)}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </section>
  )
}
