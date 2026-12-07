import { Input } from '../../ui/input'
import { NativeSelect } from '../../ui/native-select'
import { AvisoDoPrazo, ehPersonalizado, prazoInvalido, PrazosFixos, type EtapaEditavel } from './caminhos'

const Personalizado = 'personalizado'

type Props = { n: number; etapa: EtapaEditavel; alterar: (parcial: Partial<EtapaEditavel>) => void }

export function PrazoDaEtapa({ n, etapa, alterar }: Props) {
  const personalizado = ehPersonalizado(etapa)
  const invalido = prazoInvalido(etapa)
  const aviso = `${etapa.id}-aviso`
  const escolher = (valor: string) => alterar(valor === Personalizado ? { personalizado: true } : { prazoHoras: valor, personalizado: undefined })
  return (
    <div className="flex flex-col gap-1">
      <div className="flex flex-wrap gap-2 [&>[data-slot=native-select-wrapper]]:flex-1 [&>[data-slot=native-select-wrapper]]:basis-52">
        <NativeSelect aria-label={`Prazo da etapa ${n}`} className="w-full" value={personalizado ? Personalizado : etapa.prazoHoras} onChange={(e) => escolher(e.target.value)}>
          <option value="">Sem prazo</option>
          {PrazosFixos.map((horas) => (
            <option key={horas} value={horas}>
              {horas} h
            </option>
          ))}
          <option value={Personalizado}>{personalizado && !invalido ? `Personalizado (${etapa.prazoHoras} h)` : 'Personalizado…'}</option>
        </NativeSelect>
        {personalizado && (
          <Input
            type="number"
            name="prazoHoras"
            autoComplete="off"
            min={1}
            max={720}
            inputMode="numeric"
            placeholder="Ex.: 48…"
            className="w-28 shrink-0"
            aria-label={`Prazo da etapa ${n} (horas)`}
            aria-invalid={invalido || undefined}
            aria-describedby={invalido ? aviso : undefined}
            value={etapa.prazoHoras}
            onChange={(e) => alterar({ prazoHoras: e.target.value, personalizado: true })}
          />
        )}
      </div>
      {invalido && (
        <p id={aviso} role="alert" className="m-0 text-xs text-destructive">
          {AvisoDoPrazo}
        </p>
      )}
    </div>
  )
}
