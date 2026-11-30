import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react'
import { Opcoes } from '../../Opcoes'
import { Button } from '../../ui/button'
import { Input } from '../../ui/input'
import { NativeSelect } from '../../ui/native-select'
import { Destinos, type Destino, type Setor } from '../comum'
import { acrescentarEtapa, AvisoDoPulo, MaximoDeEtapas, moverEtapa, mudarEtapa, removerEtapa, type CaminhoEditavel, type Caminhos, type EtapaEditavel } from './caminhos'

type Editar = (f: (cs: Caminhos) => Caminhos) => void

type Linha = { n: number; etapa: EtapaEditavel; ultima: boolean; total: number; setores: Setor[]; alterar: (parcial: Partial<EtapaEditavel>) => void; mover: (delta: number) => void; remover: () => void }

function LinhaDaEtapa({ n, etapa, ultima, total, setores, alterar, mover, remover }: Linha) {
  return (
    <fieldset className="flex flex-col gap-2 rounded-md border p-3">
      <legend className="px-1 text-sm font-medium">Etapa {n}</legend>
      <NativeSelect aria-label={`Destino da etapa ${n}`} className="w-full" value={etapa.destino} onChange={(e) => alterar({ destino: e.target.value as Destino })}>
        {Destinos.map(([valor, rotulo]) => (
          <option key={valor} value={valor}>
            {rotulo}
          </option>
        ))}
      </NativeSelect>
      {etapa.destino === 'SETOR' && (
        <NativeSelect aria-label={`Setor da etapa ${n}`} className="w-full" value={etapa.setorId} onChange={(e) => alterar({ setorId: e.target.value })}>
          <Opcoes vazio="Escolha o setor" itens={setores.filter((s) => s.ativo)} />
        </NativeSelect>
      )}
      <p className="m-0 text-xs text-muted-foreground">{AvisoDoPulo[etapa.destino]}</p>
      {ultima ? (
        <p className="m-0 text-sm font-medium">Fim do caminho</p>
      ) : (
        <Input type="number" name="prazoHoras" autoComplete="off" min={1} max={720} inputMode="numeric" placeholder="Ex.: 48 (opcional)…" aria-label={`Prazo da etapa ${n} (horas)`} value={etapa.prazoHoras} onChange={(e) => alterar({ prazoHoras: e.target.value })} />
      )}
      <div className="flex gap-2">
        <Button type="button" variant="outline" size="icon" aria-label={`Mover etapa ${n} para cima`} disabled={n === 1} onClick={() => mover(-1)}>
          <ArrowUp aria-hidden="true" />
        </Button>
        <Button type="button" variant="outline" size="icon" aria-label={`Mover etapa ${n} para baixo`} disabled={ultima} onClick={() => mover(1)}>
          <ArrowDown aria-hidden="true" />
        </Button>
        <Button type="button" variant="outline" size="icon" aria-label={`Remover etapa ${n}`} disabled={total <= 1} onClick={remover}>
          <Trash2 aria-hidden="true" />
        </Button>
      </div>
    </fieldset>
  )
}

type Props = { caminho: CaminhoEditavel; setores: Setor[]; editar: Editar }

export function ListaDeEtapas({ caminho, setores, editar }: Props) {
  const total = caminho.etapas.length
  return (
    <>
      {caminho.etapas.map((etapa, i) => (
        <LinhaDaEtapa
          key={etapa.id}
          n={i + 1}
          etapa={etapa}
          ultima={i === total - 1}
          total={total}
          setores={setores}
          alterar={(parcial) => editar((cs) => mudarEtapa(cs, caminho.id, etapa.id, parcial))}
          mover={(delta) => editar((cs) => moverEtapa(cs, caminho.id, etapa.id, delta))}
          remover={() => editar((cs) => removerEtapa(cs, caminho.id, etapa.id))}
        />
      ))}
      <Button type="button" variant="outline" className="self-start" disabled={total >= MaximoDeEtapas} onClick={() => editar((cs) => acrescentarEtapa(cs, caminho.id))}>
        <Plus aria-hidden="true" />
        Adicionar etapa
      </Button>
    </>
  )
}
