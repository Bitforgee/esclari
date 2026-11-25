import { FileText, Image as IconeDeImagem, Plus, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { comUnidade } from '../formatos'
import { Button } from '../ui/button'

export const LimiteDeAnexos = 3
export const AjudaDosAnexos = `PDF ou foto, até ${comUnidade(10, 'MB')}`

export function useAnexos() {
  const [escolhidos, setEscolhidos] = useState<File[]>([])
  const [enviados, setEnviados] = useState(0)
  const [foco, setFoco] = useState(false)
  return {
    foco,
    setFoco,
    escolhidos,
    enviados,
    escolher: (novos: File[]) => setEscolhidos((atuais) => [...atuais, ...novos].slice(0, LimiteDeAnexos - enviados)),
    remover: (i: number) => setEscolhidos((atuais) => atuais.filter((_, j) => j !== i)),
    reiniciar: () => {
      setEscolhidos([])
      setEnviados(0)
    },
    enviou: () => {
      setEnviados((n) => n + escolhidos.length)
      setEscolhidos([])
    },
  }
}
export type Anexos = ReturnType<typeof useAnexos>

export function BotaoAnexar({ anexos }: { anexos: Anexos }) {
  const campo = useRef<HTMLInputElement>(null)
  return (
    <>
      <Button
        type="button"
        size="icon-sm"
        variant="ghost"
        className="size-11 shrink-0 rounded-full"
        aria-label="Anexar arquivo"
        data-tutorial="anexar"
        disabled={anexos.enviados + anexos.escolhidos.length >= LimiteDeAnexos}
        onFocus={() => anexos.setFoco(true)}
        onBlur={() => anexos.setFoco(false)}
        onClick={() => campo.current?.click()}
      >
        <Plus aria-hidden="true" />
      </Button>
      <input
        ref={campo}
        type="file"
        accept=".pdf,.jpg,.jpeg,.png"
        multiple
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(e) => {
          anexos.escolher([...(e.target.files ?? [])])
          e.target.value = ''
        }}
      />
    </>
  )
}

const ehFoto = (a: File) => a.type === 'image/jpeg' || a.type === 'image/png'

function useMiniatura(arquivo: File) {
  const [url, setUrl] = useState<string>()
  useEffect(() => {
    if (!ehFoto(arquivo) || typeof URL.createObjectURL !== 'function') return
    const criada = URL.createObjectURL(arquivo)
    setUrl(criada)
    return () => URL.revokeObjectURL(criada)
  }, [arquivo])
  return url
}

function Cartao({ arquivo, remover }: { arquivo: File; remover: () => void }) {
  const miniatura = useMiniatura(arquivo)
  const [quebrou, setQuebrou] = useState(false)
  const foto = ehFoto(arquivo)
  return (
    <li className="relative shrink-0">
      {foto && miniatura && !quebrou ? (
        <img src={miniatura} alt={arquivo.name} width={64} height={64} className="size-16 rounded-xl object-cover" onError={() => setQuebrou(true)} />
      ) : (
        <div className="flex h-16 w-60 max-w-[70vw] items-center gap-3 rounded-xl border bg-muted/40 p-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-secondary">
            {foto ? <IconeDeImagem aria-hidden="true" className="size-5" /> : <FileText aria-hidden="true" className="size-5" />}
          </span>
          <span className="flex min-w-0 flex-col">
            <span className="truncate text-sm font-medium">{arquivo.name}</span>
            <span className="text-xs text-muted-foreground">{foto ? 'Imagem' : 'PDF'}</span>
          </span>
        </div>
      )}
      <Button type="button" size="icon-xs" variant="secondary" className="absolute -end-2.5 -top-2.5 size-11 bg-transparent hover:bg-transparent" aria-label={`Remover ${arquivo.name}`} onClick={remover}>
        <span className="flex size-6 items-center justify-center rounded-full bg-foreground text-background">
          <X aria-hidden="true" className="size-3.5" />
        </span>
      </Button>
    </li>
  )
}

export function Selos({ anexos }: { anexos: Anexos }) {
  return (
    anexos.escolhidos.length > 0 && (
      <ul aria-label="Arquivos escolhidos" className="m-0 flex list-none gap-3 overflow-x-auto px-3 pt-4 pb-2">
        {anexos.escolhidos.map((a, i) => (
          <Cartao key={`${a.name}-${a.size}-${i}`} arquivo={a} remover={() => anexos.remover(i)} />
        ))}
      </ul>
    )
  )
}
