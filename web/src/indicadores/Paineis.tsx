import { ChartColumn } from 'lucide-react'
import type { ReactNode } from 'react'
import { ErroDe } from '../ErroDe'
import { numero, porcentagem } from '../formatos'
import { BlocoVazio } from '../Tabela'
import { Skeleton } from '../ui/skeleton'
import { BaseDeConhecimento } from './BaseDeConhecimento'
import { PorOrigem } from './Classificacao'
import { DesfechosDoAssistente } from './Desfechos'
import { FilaPorEstado } from './Fila'
import { IdadeDaFila } from './IdadeDaFila'
import { Ranking } from './Indicadores'
import { MapaDeCalor } from './MapaDeCalor'
import { NumerosChave } from './NumerosChave'
import { DentroDaMeta, PrazosDaEquipe } from './Prazos'
import { ChamadosPorPeriodo, ConversasPorPeriodo } from './Series'
import type { Contexto, Detalhe } from './tipos'
import { CartaoDaTaxa, Medida } from './Variacao'

const Colunas = 'grid grid-cols-1 gap-3 @3xl/main:grid-cols-2'
const Fileira = 'm-0 flex flex-wrap gap-3 [&>*]:min-w-44 [&>*]:flex-1 [&>*]:basis-44'

const semConversas = (c: Contexto) => c.dados.conversas === null

function Esqueletos({ quantos }: { quantos: number }) {
  return Array.from({ length: quantos }, (_, i) => <Skeleton key={i} data-esqueleto="" className="h-48 w-full" />)
}

function ErroDoDetalhe({ c }: { c: Contexto }) {
  return <ErroDe erro={c.detalhe.error} oque="os gráficos" tentar={() => void c.detalhe.refetch()} />
}

function DoDetalhe({ c, esqueletos, children }: { c: Contexto; esqueletos: number; children: (d: Detalhe) => ReactNode }) {
  if (c.detalhe.data) return children(c.detalhe.data)
  return c.detalhe.error ? null : <Esqueletos quantos={esqueletos} />
}

export const SemAtendimentos = () => <BlocoVazio Icone={ChartColumn} frase="Sem atendimentos neste período." />

export function VisaoGeral({ c }: { c: Contexto }) {
  const { dados } = c
  const sem = semConversas(c)
  if (dados.semDados)
    return (
      <div className="flex flex-col gap-3">
        <SemAtendimentos />
        <NumerosChave c={c} soAgora />
        <ErroDoDetalhe c={c} />
        <div className={Colunas}>
          <DoDetalhe c={c} esqueletos={1}>
            {(d) => <IdadeDaFila detalhe={d} />}
          </DoDetalhe>
        </div>
      </div>
    )
  return (
    <div className="flex flex-col gap-3">
      <NumerosChave c={c} />
      <ErroDoDetalhe c={c} />
      <div className={`${Colunas} @4xl/main:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)_minmax(0,1fr)]`}>
        <DoDetalhe c={c} esqueletos={sem ? 4 : 5}>
          {(d) => (
            <>
              <ChamadosPorPeriodo pontos={d.pontos} granularidade={d.granularidade} className={sem ? '@3xl/main:col-span-2' : ''} />
              {!sem && <DesfechosDoAssistente desfechos={d.desfechos} />}
              <PrazosDaEquipe detalhe={d} />
              <IdadeDaFila detalhe={d} />
              <MapaDeCalor detalhe={d} />
            </>
          )}
        </DoDetalhe>
        {dados.principaisCategorias.porChamados && <Ranking titulo="Categorias com mais chamados" linhas={dados.principaisCategorias.porChamados} />}
      </div>
    </div>
  )
}

export const AvisoSemSetor = 'As conversas com o assistente não têm setor. Escolha "Todos os setores" para ver esta seção.'

export function AbaAssistente({ c }: { c: Contexto }) {
  const { dados } = c
  if (c.setor !== null || semConversas(c)) return <p className="m-0 text-sm text-muted-foreground">{AvisoSemSetor}</p>
  return (
    <div className="flex flex-col gap-3">
      <dl className={Fileira}>
        {['Autoatendimento', 'Escalonamento', 'Abandono', 'Perguntas sem artigo'].map((r) => (
          <CartaoDaTaxa key={r} rotulo={r} c={c} />
        ))}
        <Medida rotulo="Alunos ativos" valor={dados.alunosAtivos === null ? '—' : numero(dados.alunosAtivos)} />
      </dl>
      <ErroDoDetalhe c={c} />
      <div className={Colunas}>
        <DoDetalhe c={c} esqueletos={1}>
          {(d) => <ConversasPorPeriodo pontos={d.pontos} granularidade={d.granularidade} />}
        </DoDetalhe>
        {dados.principaisCategorias.porConversas && <Ranking titulo="Categorias por conversas" linhas={dados.principaisCategorias.porConversas} />}
      </div>
    </div>
  )
}

export function AbaEquipe({ c }: { c: Contexto }) {
  const { dados } = c
  const classificacao = dados.classificacaoNaAbertura
  return (
    <div className="flex flex-col gap-3">
      <dl className={Fileira}>
        <CartaoDaTaxa rotulo="Roteamento correto" c={c} />
        <CartaoDaTaxa rotulo="Reabertura" c={c} />
        {classificacao && <Medida rotulo="Categoria certa na abertura" valor={classificacao.mantida === null ? '—' : porcentagem(classificacao.mantida)} nota="Chamados do período que não precisaram mudar de categoria." />}
      </dl>
      <ErroDoDetalhe c={c} />
      <div className={Colunas}>
        <DoDetalhe c={c} esqueletos={2}>
          {(d) => (
            <>
              <DentroDaMeta detalhe={d} anterior={c.detalheAnterior} />
              <FilaPorEstado detalhe={d} />
            </>
          )}
        </DoDetalhe>
        {classificacao && (
          <>
            <PorOrigem c={classificacao} />
            <Ranking titulo="Categorias mais corrigidas" linhas={classificacao.maisCorrigidas} />
          </>
        )}
      </div>
    </div>
  )
}

export function AbaConhecimento() {
  return (
    <div className="flex flex-col gap-3">
      <p className="m-0 text-sm text-muted-foreground">Situação de hoje. O período e o setor não mudam esta seção.</p>
      <BaseDeConhecimento />
    </div>
  )
}
