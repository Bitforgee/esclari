import { useQuery } from '@tanstack/react-query'
import QRCode from 'qrcode'
import type { Ref } from 'react'
import { Campo, descricaoDoCampo } from './Campo'

export const Toque = '(pointer: coarse)'

export const emGrupos = (segredo: string) => segredo.match(/.{1,4}/g)?.join(' ') ?? segredo

export const soDigitos = (texto: string) => texto.replace(/\D/g, '').slice(0, 6)

const ClasseDoCodigo = 'h-14 max-md:h-14 pointer-coarse:h-14 pl-[calc(0.75rem+0.5em)] text-center font-mono text-2xl md:text-2xl pointer-coarse:text-2xl tracking-[0.5em]'

export function QrCode({ uri }: { uri: string }) {
  const { data: svg } = useQuery({
    queryKey: ['qr', uri],
    queryFn: () => QRCode.toString(uri, { type: 'svg', errorCorrectionLevel: 'H' }),
    staleTime: Infinity,
  })
  if (!svg) return null
  return (
    <div className="relative size-50">
      <img src={'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)} alt="QR code para o aplicativo autenticador" width={200} height={200} className="size-50 rounded-md bg-white p-2" />
      <img src="/marca/simbolo-pequeno.svg" alt="" width={40} height={40} className="absolute top-1/2 left-1/2 size-10 -translate-x-1/2 -translate-y-1/2 rounded-sm bg-white p-1 text-black" />
    </div>
  )
}

export function CampoDoCodigo({ campoRef, valor, erro, aoMudar }: { campoRef?: Ref<HTMLInputElement>; valor: string; erro?: string; aoMudar: (digitos: string) => void }) {
  return (
    <Campo
      ref={campoRef}
      id="codigo"
      rotulo="Código de 6 dígitos"
      inputMode="numeric"
      autoComplete="one-time-code"
      autoFocus
      maxLength={6}
      spellCheck={false}
      className={ClasseDoCodigo}
      value={valor}
      erro={erro}
      aria-describedby={descricaoDoCampo('codigo', undefined, erro)}
      onChange={(e) => aoMudar(soDigitos(e.target.value))}
      onPaste={(e) => {
        e.preventDefault()
        aoMudar(soDigitos(e.clipboardData.getData('text')))
      }}
    />
  )
}
