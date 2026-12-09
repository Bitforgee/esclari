import type { UseQueryResult } from '@tanstack/react-query'

export type Linha = { categoria: string; total: number }
export type Ranking = Linha[] | null

export type ClassificacaoNaAbertura = {
  mantida: number | null
  porOrigem: { origem: 'IA' | 'ALUNO' | 'ARTIGO' | 'PADRAO'; chamados: number; mantida: number | null }[]
  maisCorrigidas: Linha[]
}

export type Indicadores = {
  semDados: boolean
  alunosAtivos: number | null
  conversas: number | null
  taxaAutoatendimento: number | null
  taxaEscalonamento: number | null
  taxaAbandono: number | null
  taxaPerguntasSemArtigo: number | null
  chamadosAbertos: number
  chamadosResolvidos: number
  tempoPrimeiraRespostaHoras: number | null
  tempoResolucaoHoras: number | null
  roteamentoCorreto: number | null
  taxaReabertura: number | null
  principaisCategorias: { porConversas: Ranking; porChamados: Ranking }
  indicadorPrincipal: number | null
  classificacaoNaAbertura?: ClassificacaoNaAbertura
}

export type Ponto = { inicio: string; conversas: number | null; chamadosAbertos: number; chamadosResolvidos: number }
export type Desfechos = { resolvidas: number; transferidas: number; abandonadas: number; encerradas: number; semDesfecho: number }
export type Tempos = {
  primeiraRespostaMedianaHoras: number | null
  primeiraRespostaP90Horas: number | null
  resolucaoMedianaHoras: number | null
  resolucaoP90Horas: number | null
}
export type Prazos = {
  primeiraRespostaMetaHoras: number
  resolucaoMetaHoras: number
  primeiraRespostaNoPrazo: number | null
  resolucaoNoPrazo: number | null
  emAtrasoAgora: number
  maisAntigoEmAtrasoDias: number | null
}
export type PorIdade = { ate1Dia: number; de2a3Dias: number; de4a7Dias: number; maisDe7Dias: number }
export type ChamadoNaHora = { diaDaSemana: number; hora: number; chamados: number }
export type Detalhe = {
  granularidade: 'dia' | 'semana'
  pontos: Ponto[]
  desfechos: Desfechos | null
  chamadosPorEstado: Record<string, number>
  maisAntigoDias: number | null
  tempos: Tempos
  prazos: Prazos
  porIdade: PorIdade
  porDiaEHora: ChamadoNaHora[]
}

export type Contexto = { dados: Indicadores; anterior?: Indicadores; detalhe: UseQueryResult<Detalhe>; detalheAnterior?: Detalhe; setor: number | null }
export type Opcoes = { setores: { id: number; nome: string }[] }
