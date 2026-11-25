import { Plus, Search, SearchX, Workflow } from 'lucide-react'
import { useBuscaNaUrl } from '../../urlDaTela'
import { CelulaLargo, Detalhe, Principal, Tabela, type Vazio } from '../../Tabela'
import { Button } from '../../ui/button'
import { Input } from '../../ui/input'
import { TableCell, TableRow } from '../../ui/table'
import type { Fluxo } from '../comum'
import { linhas, type Aba, type Linha, type Listas } from '../LinhasDosCadastros'
import { FiltrosDosFluxos, useFiltrosDosFluxos } from './FiltrosDosFluxos'

export const Titulos: Record<Aba, string> = { setores: 'Setores', categorias: 'Categorias', cursos: 'Cursos', fluxos: 'Fluxos', prontas: 'Respostas prontas' }

const Colunas = [{ titulo: 'Nome' }, { titulo: 'Detalhe', largo: true }]
const Ajudas: Record<Aba, string> = {
  setores: 'Quem atende os chamados. Cada setor tem a sua fila.',
  categorias: 'Os assuntos dos chamados. Cada categoria pode ter um fluxo.',
  cursos: 'Os cursos da instituição e o setor que coordena cada um.',
  fluxos: 'O caminho que o chamado percorre, etapa por etapa, até alguém responder.',
  prontas: 'Textos prontos que o atendente insere ao responder.',
}
const SemFluxo: Vazio = { Icone: Workflow, titulo: 'Nenhum fluxo', frase: 'Sem fluxo, os chamados seguem o fluxo de Não classificado.' }
const Botoes: Record<Aba, string> = { setores: 'Novo setor', categorias: 'Nova categoria', cursos: 'Novo curso', fluxos: 'Novo fluxo', prontas: 'Nova resposta pronta' }
const simples = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()
const SemResultado = (busca: string, limpar: () => void): Vazio => ({
  Icone: SearchX,
  titulo: `Nenhum resultado para “${busca}”`,
  frase: 'Confira a grafia ou limpe a busca.',
  acao: (
    <Button type="button" variant="outline" onClick={limpar}>
      Limpar busca
    </Button>
  ),
})

function CabecalhoDaAba({ aba, busca, buscar, novo }: { aba: Aba; busca: string; buscar: (b: string) => void; novo: () => void }) {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="m-0 font-heading text-xl font-semibold">{Titulos[aba]}</h2>
          <p className="m-0 text-sm text-muted-foreground">{Ajudas[aba]}</p>
        </div>
        <Button type="button" onClick={novo}>
          <Plus aria-hidden="true" />
          {Botoes[aba]}
        </Button>
      </div>
      <div className="relative">
        <Search aria-hidden="true" className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input type="search" name="busca" autoComplete="off" spellCheck={false} aria-label={`Buscar em ${Titulos[aba]}`} placeholder="Buscar pelo nome…" className="ps-9" value={busca} onChange={(e) => buscar(e.target.value)} />
      </div>
    </div>
  )
}

function ListaDaAba({ itens, erro, linha, editar, vazio }: { itens?: { id: number }[]; erro?: Error; linha: (x: any) => Linha; editar: (x: object) => void; vazio?: Vazio }) {
  return (
    <Tabela colunas={Colunas} itens={itens} erro={erro} vazio={vazio}>
      {itens?.map((x) => {
        const [principal, detalhe] = linha(x)
        return (
          <TableRow key={x.id} className="min-h-12 cursor-pointer md:h-12" onClick={() => editar(x)}>
            <TableCell className={Principal}>
              <button type="button" className="text-start font-medium hover:underline">
                {principal}
              </button>
              {detalhe && <Detalhe>{detalhe}</Detalhe>}
            </TableCell>
            <CelulaLargo>{detalhe}</CelulaLargo>
          </TableRow>
        )
      })}
    </Tabela>
  )
}

type Painel = { aba: Aba; dados?: Listas; erro?: Error; novo: () => void; editar: (x: object) => void }

function filtrarItens(todos: { id: number }[] | undefined, linha: ((x: any) => Linha) | undefined, busca: string) {
  return busca.trim() && todos && linha ? todos.filter((x) => simples(linha(x)[0]).includes(simples(busca.trim()))) : todos
}

export function vazioDaAba(aba: Aba, busca: string, todos: { id: number }[] | undefined, limpar: () => void) {
  return busca.trim() && todos?.length ? SemResultado(busca.trim(), limpar) : aba === 'fluxos' ? SemFluxo : undefined
}

const SemFluxosNaSituacao = (limpar: () => void): Vazio => ({
  Icone: SearchX,
  titulo: 'Nenhum fluxo nesta situação',
  frase: 'Nenhum fluxo combina com a busca e a situação escolhidas.',
  acao: (
    <Button type="button" variant="outline" className="h-11" onClick={limpar}>
      Limpar filtros
    </Button>
  ),
})

export function PainelDaAba({ aba, dados, erro, novo, editar }: Painel) {
  const [busca, setBusca] = useBuscaNaUrl()
  const filtros = useFiltrosDosFluxos()
  const linha = dados ? linhas(dados)[aba] : undefined
  const todos = dados?.[aba] as { id: number }[] | undefined
  const porBusca = filtrarItens(todos, linha, busca)
  const itens = aba === 'fluxos' && dados ? filtros.aplicar(porBusca as Fluxo[], dados.categorias) : porBusca
  const limpar = () => {
    setBusca('')
    filtros.limpar()
  }
  const refinado = aba === 'fluxos' && !!todos?.length && (!!busca.trim() || !!filtros.situacao)
  const vazio = refinado && !itens?.length ? SemFluxosNaSituacao(limpar) : vazioDaAba(aba, busca, todos, () => setBusca(''))
  return (
    <>
      <CabecalhoDaAba aba={aba} busca={busca} buscar={setBusca} novo={novo} />
      {aba === 'fluxos' && !!todos?.length && <FiltrosDosFluxos filtros={filtros} />}
      <ListaDaAba itens={itens} erro={erro} linha={(x) => linha!(x)} editar={editar} vazio={vazio} />
    </>
  )
}
