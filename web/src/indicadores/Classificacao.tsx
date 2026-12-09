import { numero, plural, porcentagem } from '../formatos'
import { Quadro } from './Figura'
import type { ClassificacaoNaAbertura } from './tipos'

const Origens = { IA: 'IA', ALUNO: 'Aluno', ARTIGO: 'Artigo', PADRAO: 'Padrão' }

const pct = (v: number | null) => (v === null ? '—' : porcentagem(v))

export function PorOrigem({ c, className }: { c: ClassificacaoNaAbertura; className?: string }) {
  const titulo = 'Categoria mantida, por origem'
  const resumo = `Gráfico de barras. ${titulo}. ${c.porOrigem.map((o) => `${Origens[o.origem]}: ${pct(o.mantida)} de ${plural(o.chamados, 'chamado', 'chamados')}`).join('. ')}.`
  const tabela = { colunas: ['Origem', 'Chamados', 'Mantida'], linhas: c.porOrigem.map((o) => [Origens[o.origem], numero(o.chamados), pct(o.mantida)]) }
  return (
    <Quadro titulo={titulo} destaque="Chamados cuja categoria não mudou depois da abertura." resumo={resumo} tabela={tabela} className={className}>
      <div className="flex flex-col gap-3">
        {c.porOrigem.map((o) => (
          <div key={o.origem} className="flex flex-col gap-1 text-sm">
            <div className="flex flex-wrap justify-between gap-x-2">
              <span>{`${Origens[o.origem]} · ${plural(o.chamados, 'chamado', 'chamados')}`}</span>
              <span className="tabular-nums">{pct(o.mantida)}</span>
            </div>
            <div className="h-3 rounded-xs bg-muted">
              <div data-barra="" className="h-3 rounded-xs" style={{ width: `${(o.mantida ?? 0) * 100}%`, background: 'var(--grafico-1)' }} />
            </div>
          </div>
        ))}
      </div>
    </Quadro>
  )
}
