import { useSearchParams } from 'react-router'
import { Label } from '../../ui/label'
import { NativeSelect } from '../../ui/native-select'
import type { Categoria, Fluxo } from '../comum'
import { filtrarFluxos, lerOrdem, lerSituacao, Ordens, ordenarFluxos, Situacoes, type Ordem, type Situacao } from './ordemDosFluxos'

export type FiltrosDeFluxo = {
  situacao?: Situacao
  ordem: Ordem
  escolherSituacao: (valor: string) => void
  escolherOrdem: (valor: string) => void
  aplicar: (fluxos: Fluxo[], categorias: Categoria[]) => Fluxo[]
  limpar: () => void
}

export function useFiltrosDosFluxos(): FiltrosDeFluxo {
  const [params, setParams] = useSearchParams()
  const situacao = lerSituacao(params.get('situacao'))
  const ordem = lerOrdem(params.get('ordem'))
  const gravar = (chave: string, valor: string | null) =>
    setParams(
      (anterior) => {
        const proximo = new URLSearchParams(anterior)
        if (valor) proximo.set(chave, valor)
        else proximo.delete(chave)
        return proximo
      },
      { replace: true },
    )
  return {
    situacao,
    ordem,
    escolherSituacao: (valor) => gravar('situacao', valor || null),
    escolherOrdem: (valor) => gravar('ordem', valor === 'categoria' ? null : valor),
    aplicar: (fluxos, categorias) => ordenarFluxos(filtrarFluxos(fluxos, situacao), ordem, categorias),
    limpar: () =>
      setParams(
        (anterior) => {
          const proximo = new URLSearchParams(anterior)
          proximo.delete('situacao')
          proximo.delete('q')
          return proximo
        },
        { replace: true },
      ),
  }
}

function Seletor({ id, rotulo, valor, escolher, children }: { id: string; rotulo: string; valor: string; escolher: (v: string) => void; children: React.ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-2 md:w-60">
      <Label htmlFor={id}>{rotulo}</Label>
      <NativeSelect id={id} className="h-11 w-full" value={valor} onChange={(e) => escolher(e.target.value)}>
        {children}
      </NativeSelect>
    </div>
  )
}

export function FiltrosDosFluxos({ filtros }: { filtros: FiltrosDeFluxo }) {
  return (
    <div className="flex flex-col gap-2 md:flex-row md:items-end">
      <Seletor id="situacao-fluxos" rotulo="Situação" valor={filtros.situacao ?? ''} escolher={filtros.escolherSituacao}>
        <option value="">Todas</option>
        {Situacoes.map(([valor, rotulo]) => (
          <option key={valor} value={valor}>
            {rotulo}
          </option>
        ))}
      </Seletor>
      <Seletor id="ordem-fluxos" rotulo="Ordenar" valor={filtros.ordem} escolher={filtros.escolherOrdem}>
        {Ordens.map(([valor, rotulo]) => (
          <option key={valor} value={valor}>
            {rotulo}
          </option>
        ))}
      </Seletor>
    </div>
  )
}
