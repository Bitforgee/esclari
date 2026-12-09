import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { flexRender, getCoreRowModel, useReactTable, type ColumnDef } from '@tanstack/react-table'
import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { BotaoAcao } from '../acao'
import { api } from '../api'
import { Carregando } from '../Carregando'
import { ErroDe } from '../ErroDe'
import { dia } from '../Periodo'
import { useSessao } from '../sessao'
import { Input } from '../ui/input'
import { Label } from '../ui/label'
import { NativeSelect } from '../ui/native-select'
import { Skeleton } from '../ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../ui/table'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../ui/tabs'
import { Cartao } from './Figura'
import { AbaAssistente, AbaConhecimento, AbaEquipe, SemAtendimentos, VisaoGeral } from './Paineis'
import type { Contexto, Detalhe, Indicadores as DadosDosIndicadores, Linha, Opcoes } from './tipos'

const Colunas: ColumnDef<Linha>[] = [
  { accessorKey: 'categoria', header: 'Categoria' },
  { accessorKey: 'total', header: 'Total' },
]

function TabelaRanking({ linhas }: { linhas: Linha[] }) {
  const tabela = useReactTable({ data: linhas, columns: Colunas, getCoreRowModel: getCoreRowModel() })
  const maior = Math.max(...linhas.map((l) => l.total))
  return (
    <Table>
      <TableHeader>
        {tabela.getHeaderGroups().map((grupo) => (
          <TableRow key={grupo.id}>
            {grupo.headers.map((h) => (
              <TableHead key={h.id} className="h-8 last:text-end">
                {flexRender(h.column.columnDef.header, h.getContext())}
              </TableHead>
            ))}
          </TableRow>
        ))}
      </TableHeader>
      <TableBody>
        {linhas.length === 0 && (
          <TableRow>
            <TableCell colSpan={2}>—</TableCell>
          </TableRow>
        )}
        {tabela.getRowModel().rows.map((linha) => (
          <TableRow key={linha.id}>
            {linha.getVisibleCells().map((celula) => (
              <TableCell key={celula.id} className="py-1 first:w-full first:whitespace-normal first:[overflow-wrap:anywhere] last:text-end last:tabular-nums">
                {flexRender(celula.column.columnDef.cell, celula.getContext())}
                {celula.column.id === 'categoria' && (
                  <div data-barra aria-hidden="true" className="mt-0.5 h-1 rounded-xs bg-grafico-1" style={{ width: maior > 0 ? `${(linha.original.total / maior) * 100}%` : '0%' }} />
                )}
              </TableCell>
            ))}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}

export function Ranking({ titulo, linhas, className }: { titulo: string; linhas: Linha[]; className?: string }) {
  return (
    <Cartao titulo={titulo} className={className}>
      <TabelaRanking linhas={linhas} />
    </Cartao>
  )
}

const Abas = [
  ['visao-geral', 'Visão geral'],
  ['assistente', 'Assistente'],
  ['equipe', 'Equipe'],
  ['conhecimento', 'Conhecimento'],
] as const
type Aba = (typeof Abas)[number][0]

const FuncaoDaAba: Partial<Record<Aba, string>> = { assistente: 'chamados.ver_todos', conhecimento: 'conhecimento.gerenciar' }

export const abasDe = (permissoes: string[]) => Abas.filter(([chave]) => !FuncaoDaAba[chave] || permissoes.includes(FuncaoDaAba[chave]!))

const abaDaUrl = (valor: string | null, permitidas: readonly (readonly [Aba, string])[]): Aba => permitidas.find(([chave]) => chave === valor)?.[0] ?? 'visao-geral'

const setorDaUrl = (valor: string | null) => (valor !== null && /^[1-9]\d{0,17}$/.test(valor) ? valor : '')

export function periodoAnterior(de: string, ate: string) {
  if (!de || !ate) return null
  const [d, a] = [de, ate].map((v) => v.split('-').map(Number))
  const dias = Math.round((Date.UTC(a[0], a[1] - 1, a[2]) - Date.UTC(d[0], d[1] - 1, d[2])) / 86_400_000) + 1
  const antes = (k: number) => dia(new Date(d[0], d[1] - 1, d[2] - k))
  return dias < 1 ? null : { de: antes(dias), ate: antes(1) }
}

type Consulta = { de: string; ate: string; setor: string; vez: number }

const consultaDe = (rota: string, c: Pick<Consulta, 'de' | 'ate' | 'setor'>) => `/api/${rota}?de=${c.de}&ate=${c.ate}${c.setor ? `&setorId=${c.setor}` : ''}`

function useAnterior<T>(consulta: Consulta, provisorio: boolean, rota: string) {
  const antes = periodoAnterior(consulta.de, consulta.ate)
  const { data } = useQuery({
    queryKey: [rota, 'anterior', consulta],
    queryFn: () => api<T>(consultaDe(rota, { ...consulta, ...antes! })),
    enabled: !!antes,
  })
  return provisorio ? undefined : data
}

const dataValida = (v: string | null): v is string => !!v && /^\d{4}-\d{2}-\d{2}$/.test(v) && dia(new Date(`${v}T00:00:00`)) === v

function periodoDaUrl(params: URLSearchParams, padrao: { de: string; ate: string }) {
  const [de, ate] = [params.get('de'), params.get('ate')]
  return dataValida(de) && dataValida(ate) && de <= ate ? { de, ate } : padrao
}

function EsqueletoDoPainel() {
  return (
    <Carregando className="flex flex-col gap-3">
      <div data-esqueleto="" className="grid grid-cols-2 gap-3 @4xl/main:grid-cols-5">
        {[0, 1, 2, 3, 4].map((i) => (
          <Skeleton key={i} className="h-24 w-full" />
        ))}
      </div>
      <div data-esqueleto="" className="grid grid-cols-1 gap-3 @3xl/main:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-48 w-full" />
        ))}
      </div>
    </Carregando>
  )
}

function Painel({ aba, c }: { aba: Aba; c: Contexto }) {
  if (aba === 'visao-geral') return <VisaoGeral c={c} />
  if (aba === 'assistente' && c.setor !== null) return <AbaAssistente c={c} />
  if (c.dados.semDados) return <SemAtendimentos />
  return aba === 'assistente' ? <AbaAssistente c={c} /> : <AbaEquipe c={c} />
}

export function Indicadores() {
  const { me } = useSessao()
  const hoje = new Date()
  const [params, setParams] = useSearchParams()
  const abas = abasDe(me.permissoes)
  const aba = abaDaUrl(params.get('aba'), abas)
  const [inicial] = useState(() => ({ ...periodoDaUrl(params, { de: dia(new Date(hoje.getFullYear(), hoje.getMonth(), 1)), ate: dia(hoje) }), setor: setorDaUrl(params.get('setor')) }))
  const [de, setDe] = useState(inicial.de)
  const [ate, setAte] = useState(inicial.ate)
  const [setor, setSetor] = useState(inicial.setor)
  const [consulta, setConsulta] = useState<Consulta>({ ...inicial, vez: 0 })
  const escopo = me.permissoes.includes('chamados.ver_todos') ? 'todos' : 'fila'
  const opcoes = useQuery({ queryKey: ['filtros-da-busca', escopo], queryFn: () => api<Opcoes>(`/api/chamados/filtros?escopo=${escopo}`) })
  const setores = opcoes.data?.setores ?? []
  const { data: dados, error, isFetching, isPlaceholderData, refetch } = useQuery({
    queryKey: ['indicadores', consulta],
    queryFn: () => api<DadosDosIndicadores>(consultaDe('indicadores', consulta)),
    placeholderData: keepPreviousData,
  })
  const detalhe = useQuery({
    queryKey: ['indicadores-detalhe', consulta],
    queryFn: () => api<Detalhe>(consultaDe('indicadores/detalhe', consulta)),
    placeholderData: keepPreviousData,
  })
  const anterior = useAnterior<DadosDosIndicadores>(consulta, isPlaceholderData, 'indicadores')
  const detalheAnterior = useAnterior<Detalhe>(consulta, isPlaceholderData, 'indicadores/detalhe')
  const escolherAba = (chave: string) =>
    setParams((p) => { const novos = new URLSearchParams(p); novos.set('aba', chave); return novos }, { replace: true })

  return (
    <Tabs value={aba} onValueChange={escolherAba} className="gap-3">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <TabsList className="hidden @3xl/main:inline-flex pointer-coarse:h-auto">
          {abas.map(([chave, nome]) => (
            <TabsTrigger key={chave} value={chave} className="pointer-coarse:min-h-11">
              {nome}
            </TabsTrigger>
          ))}
        </TabsList>
        <div className="flex w-full flex-col gap-2 @3xl/main:hidden">
          <Label htmlFor="secao">Seção</Label>
          <NativeSelect id="secao" className="w-full min-w-0" value={aba} onChange={(e) => escolherAba(e.target.value)}>
            {abas.map(([chave, nome]) => (
              <option key={chave} value={chave}>
                {nome}
              </option>
            ))}
          </NativeSelect>
        </div>
        <form
          className="grid w-full grid-cols-2 gap-2 @3xl/main:flex @3xl/main:w-auto @3xl/main:items-end"
          onSubmit={(e) => {
            e.preventDefault()
            setConsulta((c) => ({ de, ate, setor, vez: c.vez + 1 }))
            setParams((p) => {
              const novos = new URLSearchParams()
              if (p.get('aba')) novos.set('aba', p.get('aba')!)
              novos.set('de', de)
              novos.set('ate', ate)
              if (setor) novos.set('setor', setor)
              return novos
            }, { replace: true })
          }}
        >
          <div className="flex flex-col gap-2">
            <Label htmlFor="de">De</Label>
            <Input id="de" name="de" autoComplete="off" type="date" value={de} onChange={(e) => setDe(e.target.value)} />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="ate">Até</Label>
            <Input id="ate" name="ate" autoComplete="off" type="date" value={ate} onChange={(e) => setAte(e.target.value)} />
          </div>
          {setores.length > 1 && (
            <div className="col-span-2 flex flex-col gap-2 @3xl/main:col-span-1">
              <Label htmlFor="setor">Setor</Label>
              <NativeSelect id="setor" name="setor" className="w-full min-w-0 @3xl/main:w-56" value={setor} onChange={(e) => setSetor(e.target.value)}>
                <option value="">Todos os setores</option>
                {setores.map((s) => (
                  <option key={s.id} value={String(s.id)}>
                    {s.nome}
                  </option>
                ))}
              </NativeSelect>
            </div>
          )}
          <BotaoAcao type="submit" className="col-span-2 @3xl/main:col-span-1" pendente={isFetching}>
            Consultar
          </BotaoAcao>
        </form>
      </div>
      <TabsContent value={aba} className="flex flex-col gap-3">
        {aba === 'conhecimento' ? (
          <AbaConhecimento />
        ) : (
          <>
            <ErroDe erro={error} oque="os indicadores" tentar={() => void refetch()} />
            {!dados && !error && <EsqueletoDoPainel />}
            {dados && <Painel aba={aba} c={{ dados, anterior: anterior?.semDados ? undefined : anterior, detalhe, detalheAnterior, setor: consulta.setor ? Number(consulta.setor) : null }} />}
          </>
        )}
      </TabsContent>
    </Tabs>
  )
}
