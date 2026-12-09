import { numero, plural } from '../formatos'
import { Cartao, Quadro, useAtivo } from './Figura'
import type { Detalhe } from './tipos'

const Dias = ['segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado', 'domingo']
const DiasCurtos = ['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom']
const Blocos = 12
const Marcas = [0, 3, 6, 9]

export const MisturasDoMapa = [45, 65, 85, 100]

export const nivelDoMapa = (valor: number, maximo: number) => (valor === 0 || maximo === 0 ? 0 : Math.ceil((4 * valor) / maximo))
export const tomDoMapa = (nivel: number) => (nivel === 0 ? 'var(--muted)' : `color-mix(in oklab, var(--grafico-1) ${MisturasDoMapa[nivel - 1]}%, var(--card))`)

const bloco = (b: number) => `${b * 2}h às ${b * 2 + 2}h`

function somar(detalhe: Detalhe) {
  const soma = Dias.map(() => Array.from({ length: Blocos }, () => 0))
  for (const c of detalhe.porDiaEHora) soma[c.diaDaSemana - 1][Math.floor(c.hora / 2)] += c.chamados
  return soma
}

function mover(i: number, tecla: string) {
  const [dia, b] = [Math.floor(i / Blocos), i % Blocos]
  const alvos: Record<string, number | undefined> = {
    ArrowRight: b < Blocos - 1 ? i + 1 : i,
    ArrowLeft: b > 0 ? i - 1 : i,
    ArrowDown: dia < Dias.length - 1 ? i + Blocos : i,
    ArrowUp: dia > 0 ? i - Blocos : i,
  }
  return alvos[tecla]
}

export function MapaDeCalor({ detalhe, className }: { detalhe: Detalhe; className?: string }) {
  const soma = somar(detalhe)
  const plano = soma.flat()
  const maximo = Math.max(...plano)
  const pico = maximo === 0 ? 0 : plano.indexOf(maximo)
  const { ativo, foco, definir } = useAtivo(plano.length, pico, mover)
  const titulo = 'Chamados por dia e hora'
  if (detalhe.porDiaEHora.length === 0)
    return (
      <Cartao titulo={titulo} className={className}>
        <p className="m-0 text-sm text-muted-foreground">Nenhum chamado aberto no período.</p>
      </Cartao>
    )
  const nome = (i: number) => `${Dias[Math.floor(i / Blocos)]}, ${bloco(i % Blocos)}`
  const picoTexto = `Pico: ${nome(pico)} (${plural(maximo, 'chamado', 'chamados')})`
  const resumo = `Mapa de calor. ${titulo}, de segunda a domingo em blocos de 2 horas. ${picoTexto}.`
  const tabela = {
    colunas: ['Dia', 'Horário', 'Chamados'],
    linhas: plano.flatMap((v, i) => (v === 0 ? [] : [[Dias[Math.floor(i / Blocos)], bloco(i % Blocos), numero(v)]])),
  }
  return (
    <Quadro titulo={titulo} destaque={picoTexto} resumo={resumo} tabela={tabela} className={className}
      foco={{ ...foco, onPointerDown: undefined, onPointerMove: undefined }}
      leitura={ativo === null ? '' : `${nome(ativo)}: ${plural(plano[ativo], 'chamado', 'chamados')}`}>
      <div className="flex flex-col gap-1">
        <div className="grid grid-cols-[1.75rem_repeat(12,minmax(0,1fr))] items-center gap-0.5 text-[11px] leading-3 text-muted-foreground">
          <span />
          {Array.from({ length: Blocos }, (_, b) => (
            <span key={b}>{Marcas.includes(b) ? `${b * 2}h` : ''}</span>
          ))}
          {Dias.map((_, d) => (
            <MapaLinha key={d} dia={d} valores={soma[d]} maximo={maximo} ativo={ativo} definir={definir} />
          ))}
        </div>
        <div className="flex items-center gap-1 text-xs text-muted-foreground">
          <span>menos</span>
          {[0, 1, 2, 3, 4].map((n) => (
            <i key={n} aria-hidden="true" className="block size-3 rounded-xs" style={{ background: tomDoMapa(n) }} />
          ))}
          <span>mais</span>
        </div>
      </div>
    </Quadro>
  )
}

function MapaLinha({ dia, valores, maximo, ativo, definir }: { dia: number; valores: number[]; maximo: number; ativo: number | null; definir: (i: number) => void }) {
  return (
    <>
      <span>{DiasCurtos[dia]}</span>
      {valores.map((v, b) => {
        const i = dia * Blocos + b
        const nivel = nivelDoMapa(v, maximo)
        return (
          <i key={b} data-celula="" data-dia={dia + 1} data-bloco={b} data-nivel={nivel} className="block h-3 rounded-xs"
            style={{ background: tomDoMapa(nivel), outline: ativo === i ? '2px solid var(--foreground)' : 'none', outlineOffset: -1 }}
            onPointerEnter={() => definir(i)} onPointerDown={() => definir(i)} />
        )
      })}
    </>
  )
}
