import { Ellipsis, Plus } from 'lucide-react'
import { Opcoes } from '../../Opcoes'
import { Button } from '../../ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '../../ui/dropdown-menu'
import { NativeSelect } from '../../ui/native-select'
import type { Destino, Setor } from '../comum'
import { acrescentarEtapa, AvisoDoPulo, MaximoDeEtapas, moverEtapa, mudarEtapa, removerEtapa, RotulosDosDestinos, SemSetor, type CaminhoEditavel, type Caminhos, type EtapaEditavel } from './caminhos'
import { PrazoDaEtapa } from './PrazoDaEtapa'

type Editar = (f: (cs: Caminhos) => Caminhos) => void

type PropsDoMenu = { n: number; total: number; mover: (delta: number) => void; remover: () => void }

function AcoesDaEtapa({ n, total, mover, remover }: PropsDoMenu) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="ghost" size="icon" aria-label={`Ações da etapa ${n}`}>
          <Ellipsis aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem className="pointer-coarse:min-h-11" disabled={n === 1} onSelect={() => mover(-1)}>
          Mover etapa para cima
        </DropdownMenuItem>
        <DropdownMenuItem className="pointer-coarse:min-h-11" disabled={n === total} onSelect={() => mover(1)}>
          Mover etapa para baixo
        </DropdownMenuItem>
        <DropdownMenuItem className="pointer-coarse:min-h-11" variant="destructive" disabled={total <= 1} onSelect={remover}>
          Remover etapa
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

type Linha = PropsDoMenu & { etapa: EtapaEditavel; setores: Setor[]; alterar: (parcial: Partial<EtapaEditavel>) => void }

function LinhaDaEtapa({ n, total, etapa, setores, alterar, mover, remover }: Linha) {
  return (
    <li className="flex items-start gap-2">
      <span aria-hidden="true" className="mt-1.5 flex size-6 shrink-0 items-center justify-center rounded-full border text-xs font-medium">
        {n}
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-2 [&>[data-slot=native-select-wrapper]]:w-full">
        <NativeSelect aria-label={`Destino da etapa ${n}`} className="w-full" value={etapa.destino} onChange={(e) => alterar({ destino: e.target.value as Destino })}>
          {RotulosDosDestinos.map(([valor, rotulo]) => (
            <option key={valor} value={valor}>
              {rotulo}
            </option>
          ))}
        </NativeSelect>
        {etapa.destino === 'SETOR' && (
          <NativeSelect aria-label={`Setor da etapa ${n}`} className="w-full" value={etapa.setorId} onChange={(e) => alterar({ setorId: e.target.value })}>
            <Opcoes vazio={SemSetor} itens={setores.filter((s) => s.ativo)} />
          </NativeSelect>
        )}
        {n < total && <PrazoDaEtapa n={n} etapa={etapa} alterar={alterar} />}
        <p className="m-0 text-xs text-muted-foreground">{AvisoDoPulo[etapa.destino]}</p>
        {n === total && <p className="m-0 text-xs font-medium">Fim do caminho</p>}
      </div>
      <AcoesDaEtapa n={n} total={total} mover={mover} remover={remover} />
    </li>
  )
}

type Props = { caminho: CaminhoEditavel; setores: Setor[]; editar: Editar }

export function ListaDeEtapas({ caminho, setores, editar }: Props) {
  const total = caminho.etapas.length
  return (
    <>
      <ol className="m-0 flex list-none flex-col gap-4 p-0">
        {caminho.etapas.map((etapa, i) => (
          <LinhaDaEtapa
            key={etapa.id}
            n={i + 1}
            etapa={etapa}
            total={total}
            setores={setores}
            alterar={(parcial) => editar((cs) => mudarEtapa(cs, caminho.id, etapa.id, parcial))}
            mover={(delta) => editar((cs) => moverEtapa(cs, caminho.id, etapa.id, delta))}
            remover={() => editar((cs) => removerEtapa(cs, caminho.id, etapa.id))}
          />
        ))}
      </ol>
      <Button type="button" variant="ghost" className="self-start" disabled={total >= MaximoDeEtapas} onClick={() => editar((cs) => acrescentarEtapa(cs, caminho.id))}>
        <Plus aria-hidden="true" />
        Adicionar etapa
      </Button>
    </>
  )
}
