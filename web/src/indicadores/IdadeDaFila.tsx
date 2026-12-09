import { numero, plural } from '../formatos'
import { Cartao, Quadro, useAtivo } from './Figura'
import type { Detalhe } from './tipos'

export const Faixas = [
  ['até 1 dia', 'ate1Dia'],
  ['2 a 3 dias', 'de2a3Dias'],
  ['4 a 7 dias', 'de4a7Dias'],
  ['mais de 7 dias', 'maisDe7Dias'],
] as const

export function IdadeDaFila({ detalhe, className }: { detalhe: Detalhe; className?: string }) {
  const valores = Faixas.map(([, chave]) => detalhe.porIdade[chave])
  const { ativo, foco } = useAtivo(valores.length, 0)
  const total = valores.reduce((soma, v) => soma + v, 0)
  const titulo = 'Chamados esperando a equipe, por idade'
  if (total === 0)
    return (
      <Cartao titulo={titulo} className={className}>
        <p className="m-0 text-sm text-muted-foreground">Nenhum chamado esperando a equipe.</p>
      </Cartao>
    )
  const maior = Math.max(...valores)
  const resumo = `Gráfico de colunas. ${titulo}. ${Faixas.map(([rotulo], i) => `${rotulo}: ${valores[i]}`).join('. ')}. Total ${total}.`
  const tabela = { colunas: ['Faixa', 'Chamados'], linhas: Faixas.map(([rotulo], i) => [rotulo, numero(valores[i])]) }
  const destaque = (
    <>
      {detalhe.maisAntigoDias !== null && <p className="m-0 font-medium text-foreground">{`O mais antigo espera há ${plural(detalhe.maisAntigoDias, 'dia', 'dias')}`}</p>}
      <p className="m-0">Sem contar os que aguardam o aluno.</p>
    </>
  )
  return (
    <Quadro titulo={titulo} destaque={destaque} resumo={resumo} tabela={tabela} foco={foco} className={className}
      leitura={ativo === null ? '' : `${Faixas[ativo][0]}: ${plural(valores[ativo], 'chamado', 'chamados')}`}>
      <div className="grid grid-cols-4 gap-3">
        {Faixas.map(([rotulo], i) => (
          <div key={rotulo} className="flex flex-col items-center gap-1 text-xs">
            <div className="flex h-40 w-full flex-col items-center justify-end gap-0.5 border-b @4xl/main:h-24">
              <span className="tabular-nums">{numero(valores[i])}</span>
              <i data-coluna="" className="block w-3/4 rounded-t-xs" style={{ height: `${(valores[i] / maior) * 75}%`, background: 'var(--grafico-1)', outline: ativo === i ? '2px solid var(--foreground)' : 'none' }} />
            </div>
            <span className="text-center text-muted-foreground">{rotulo}</span>
          </div>
        ))}
      </div>
    </Quadro>
  )
}
