import { ChevronLeft, ChevronRight, Download, Paperclip, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { tamanhoDoArquivo } from './formatos'
import { Button } from './ui/button'
import { Dialog, DialogContent, DialogTitle } from './ui/dialog'

export type ImagemDaConversa = { href: string; nome: string }
type Props = { href: string; nome: string; tamanho?: number; tipo?: string; galeria?: ImagemDaConversa[] }

export const ehImagem = (tipo?: string) => tipo === 'image/jpeg' || tipo === 'image/png'

function Arquivo({ href, nome, tamanho }: Props) {
  return (
    <div className="flex flex-wrap items-center gap-1 text-sm break-all">
      <Paperclip aria-hidden="true" className="size-4 shrink-0" />
      <a href={href} target="_blank" rel="noreferrer" className="text-primary underline">
        {nome}
      </a>{' '}
      {tamanho !== undefined && <span className="text-muted-foreground">({tamanhoDoArquivo(tamanho)})</span>}
    </div>
  )
}

function Visualizador({ galeria, inicio, fechar }: { galeria: ImagemDaConversa[]; inicio: number; fechar: () => void }) {
  const [i, setI] = useState(inicio)
  const imagem = galeria[i]
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') setI((n) => Math.max(0, n - 1))
      else if (e.key === 'ArrowRight') setI((n) => Math.min(galeria.length - 1, n + 1))
    }
    window.addEventListener('keydown', tecla)
    return () => window.removeEventListener('keydown', tecla)
  }, [galeria.length])
  return (
    <Dialog open onOpenChange={(aberto) => !aberto && fechar()}>
      <DialogContent showCloseButton={false} aria-describedby={undefined} className="h-svh max-w-none gap-2 rounded-none sm:h-auto sm:max-h-[90svh] sm:max-w-4xl sm:rounded-lg">
        <div className="flex items-center gap-2">
          <DialogTitle className="min-w-0 flex-1 truncate text-base">{imagem.nome}</DialogTitle>
          <span className="shrink-0 text-sm text-muted-foreground">{`${i + 1} de ${galeria.length}`}</span>
          <Button asChild variant="ghost" size="icon" className="size-11">
            <a href={imagem.href} download={imagem.nome} aria-label="Baixar">
              <Download aria-hidden="true" />
            </a>
          </Button>
          <Button type="button" variant="ghost" size="icon" className="size-11" aria-label="Fechar" onClick={fechar}>
            <X aria-hidden="true" />
          </Button>
        </div>
        <div className="flex min-h-0 flex-1 items-center justify-center gap-1">
          {galeria.length > 1 && (
            <Button type="button" variant="ghost" size="icon" className="size-11 shrink-0" aria-label="Imagem anterior" disabled={i === 0} onClick={() => setI(i - 1)}>
              <ChevronLeft aria-hidden="true" />
            </Button>
          )}
          <img src={imagem.href} alt={imagem.nome} className="max-h-[70svh] min-w-0 flex-1 object-contain" />
          {galeria.length > 1 && (
            <Button type="button" variant="ghost" size="icon" className="size-11 shrink-0" aria-label="Próxima imagem" disabled={i === galeria.length - 1} onClick={() => setI(i + 1)}>
              <ChevronRight aria-hidden="true" />
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}

function Miniatura({ href, nome, tamanho, galeria }: Props) {
  const [aberto, setAberto] = useState(false)
  const [falhou, setFalhou] = useState(false)
  const botao = useRef<HTMLButtonElement>(null)
  if (falhou) return <Arquivo href={href} nome={nome} tamanho={tamanho} />
  const lista = galeria?.length ? galeria : [{ href, nome }]
  const inicio = Math.max(0, lista.findIndex((g) => g.href === href))
  return (
    <>
      <button ref={botao} type="button" aria-label={`Ver imagem ${nome}`} className="size-40 max-w-full overflow-hidden rounded-xl focus-visible:ring-2 focus-visible:ring-ring" onClick={() => setAberto(true)}>
        <img src={href} alt={nome} loading="lazy" className="size-full object-cover" onError={() => setFalhou(true)} />
      </button>
      {aberto && (
        <Visualizador
          galeria={lista}
          inicio={inicio}
          fechar={() => {
            setAberto(false)
            requestAnimationFrame(() => botao.current?.focus())
          }}
        />
      )}
    </>
  )
}

export function LinkDeAnexo(props: Props) {
  return ehImagem(props.tipo) ? <Miniatura {...props} /> : <Arquivo {...props} />
}

export const imagensDe = (anexos: { id: number; nome: string; tipo: string }[], base: string): ImagemDaConversa[] =>
  anexos.filter((a) => ehImagem(a.tipo)).map((a) => ({ href: `${base}/${a.id}`, nome: a.nome }))
