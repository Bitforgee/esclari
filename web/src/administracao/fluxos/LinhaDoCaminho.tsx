import { ChevronRight, Ellipsis } from 'lucide-react'
import { Badge } from '../../ui/badge'
import { Button } from '../../ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '../../ui/dropdown-menu'
import type { Setor } from '../comum'
import { cadeiaDoCaminho, type CaminhoEditavel } from './caminhos'
import { CadeiaTestada, NotaDoTeste } from './ResultadoNaLinha'
import type { TesteDaLinha } from './resultadoDoTeste'

type PropsDoMenu = { n: number; total: number; mover: (delta: number) => void; remover: () => void }

function AcoesDoCaminho({ n, total, mover, remover }: PropsDoMenu) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="ghost" size="icon" className="relative z-10 shrink-0" aria-label={`Ações do caminho ${n}`}>
          <Ellipsis aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem className="pointer-coarse:min-h-11" disabled={n === 1} onSelect={() => mover(-1)}>
          Mover para cima
        </DropdownMenuItem>
        <DropdownMenuItem className="pointer-coarse:min-h-11" disabled={n >= total - 1} onSelect={() => mover(1)}>
          Mover para baixo
        </DropdownMenuItem>
        <DropdownMenuItem className="pointer-coarse:min-h-11" variant="destructive" onSelect={remover}>
          Remover caminho
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

type Props = PropsDoMenu & {
  caminho: CaminhoEditavel
  frase: string
  avisos: string[]
  erros: string[]
  setores: Setor[]
  teste?: TesteDaLinha
  abrir: (origem: HTMLElement) => void
}

export function LinhaDoCaminho({ n, total, caminho, frase, avisos, erros, setores, teste, abrir, mover, remover }: Props) {
  const padrao = n === total
  const cadeia = `${caminho.id}-cadeia`
  return (
    <li className={`relative flex min-h-16 items-center gap-3 border-b px-3 py-2 last:border-b-0 ${teste?.situacao === 'vale' ? 'bg-muted shadow-[inset_3px_0_0_var(--primary)]' : ''}`}>
      <span aria-hidden="true" className="w-5 shrink-0 text-center text-sm text-muted-foreground">
        {n}
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <button
          type="button"
          aria-label={`Caminho ${n}: ${frase}`}
          aria-describedby={cadeia}
          onClick={(e) => abrir(e.currentTarget)}
          className="flex min-h-11 cursor-pointer flex-col justify-center text-left outline-none after:absolute after:inset-0 focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-ring"
        >
          <span className="flex flex-wrap items-center gap-2 text-sm font-medium break-words">
            {frase}
            {padrao && <Badge variant="outline">Padrão</Badge>}
          </span>
          <span id={cadeia} className="text-xs break-words text-muted-foreground">
            {teste?.situacao === 'vale' ? <CadeiaTestada caminho={caminho} setores={setores} teste={teste} /> : cadeiaDoCaminho(caminho, setores)}
          </span>
        </button>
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
        {teste && <NotaDoTeste teste={teste} />}
      </div>
      <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-muted-foreground max-md:hidden" />
      {padrao ? <span aria-hidden="true" className="size-9 shrink-0 max-md:size-11 pointer-coarse:size-11" /> : <AcoesDoCaminho n={n} total={total} mover={mover} remover={remover} />}
    </li>
  )
}
