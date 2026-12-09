import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cartaoDe, prepararIndicadores, principalBase, semCarregar } from '../test/indicadores'
import { estados } from '../test/textos'
import { abrir, detalheVazio } from '../test/util'

const NB = ' '
const pct = (v: string) => `${v}${NB}%`

const Indicadores = [
  'Indicadores', 'Visão geral', 'Assistente', 'Equipe', 'Conhecimento', 'Seção', 'De', 'Até', 'Setor', 'Todos os setores', 'Financeiro', 'Triagem', 'Consultar',
  'Sem atendimentos neste período.',
  'Indicador principal', 'Resolvidas sem reabertura, sobre as conversas com desfecho.', pct('12,3'), '▲ 4,3 pts · melhor', 'vs. período anterior',
  'Conversas', 'Período anterior: 40', 'Conversas com o assistente no período.', 'Chamados abertos agora', 'Em todos os estados, menos fechado',
  'Em atraso agora', 'O mais antigo está atrasado há 5 dias', 'Ver chamados em atraso', 'Nenhum chamado em atraso',
  'Chamados resolvidos', 'Período anterior: 10', 'Chamados resolvidos no período.',
  'Chamados abertos e resolvidos por dia', 'Ver como tabela', 'No período: 3 abertos e 1 resolvidos. Se a linha tracejada fica acima da contínua, a fila cresce.', 'Abertos · 2', 'Resolvidos · 1', '01/11', '02/11',
  'Desfechos das conversas', 'de 30 conversas com desfecho', ' · 1 ainda sem desfecho',
  `Resolvida pelo assistente · 20 · 66,7${NB}%`, `Transferida a um atendente · 5 · 16,7${NB}%`, `Abandonada · 3 · 10${NB}%`, `Encerrada pelo aluno · 2 · 6,7${NB}%`,
  'Prazos da equipe', 'O traço marca a meta. A faixa vai até 9 em 10.', 'Primeira resposta', `80${NB}% dentro da meta`, `mediana 1,5${NB}h`, `9 em 10 em até 4${NB}h`, `meta 24${NB}h`,
  'Resolução', `meta 120${NB}h`, '—',
  'Chamados esperando a equipe, por idade', 'O mais antigo espera há 9 dias', 'Sem contar os que aguardam o aluno.', 'até 1 dia', '2 a 3 dias', '4 a 7 dias', 'mais de 7 dias',
  'Chamados por dia e hora', 'Pico: segunda, 8h às 10h (12 chamados)', '0h', '6h', '12h', '18h', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom', 'menos', 'mais',
  'Nenhum chamado esperando a equipe.', 'Nenhum chamado aberto no período.', 'Nenhum chamado aberto agora.',
  'Categorias com mais chamados', 'Categoria', 'Total', 'Matrícula1',
  'As conversas com o assistente não têm setor. Escolha "Todos os setores" para ver esta seção.',
  'Autoatendimento', 'Resolvidas pelo assistente, sobre as conversas com desfecho.', '▲ 10,0 pts · melhor',
  'Escalonamento', 'Transferidas a um atendente, sobre as conversas com desfecho.', '▼ 10,0 pts · melhor',
  'Abandono', 'Conversas abandonadas, sobre as conversas com desfecho.', 'sem variação',
  'Perguntas sem artigo', 'Conversas em que o assistente não achou fonte publicada.', '▼ 5,0 pts · melhor',
  'Alunos ativos', 'Conversas por dia', 'Maior volume: 4 em 02/11', 'Categorias por conversas', 'Boleto3',
  'Roteamento correto', 'Resolvidos sem encaminhamento entre setores.', 'Reabertura', 'Resolvidos que o aluno reabriu.',
  'Categoria certa na abertura', 'Chamados do período que não precisaram mudar de categoria.',
  'Dentro da meta, por período', 'Período anterior', 'Este período', '▲ 2,0 pts · melhor',
  'Chamados abertos por estado', 'Chamados abertos agora: 4', `Aberto · 1 · 25${NB}%`, `Em atendimento · 1 · 25${NB}%`, `Aguardando aluno · 1 · 25${NB}%`, `Resolvido · 1 · 25${NB}%`,
  'Categoria mantida, por origem', 'Chamados cuja categoria não mudou depois da abertura.', 'IA · 5 chamados', 'Aluno · 1 chamado',
  'Categorias mais corrigidas', 'Boleto2',
  'Situação de hoje. O período e o setor não mudam esta seção.', 'Nenhum conteúdo publicado ainda', 'Vigentes', 'Vencem em 30 dias', 'Vencidos', 'Artigos', 'Documentos',
  '2 artigos e 1 documento', '1 artigo e 1 documento', '1 artigo e 0 documentos', 'Total: 4', 'Total: 2',
  `Vigentes · 2 · 50${NB}%`, `Vencem em 30 dias · 1 · 25${NB}%`, `Vencidos · 1 · 25${NB}%`, `Vigentes · 1 · 50${NB}%`, `Vencem em 30 dias · 1 · 50${NB}%`, `Vencidos · 0 · 0${NB}%`,
  'Ver vencidos', 'Ver documentos vencidos',
  'Não foi possível carregar os indicadores. Verifique sua conexão.', 'Não foi possível carregar os gráficos. Verifique sua conexão.', 'Tentar de novo',
  pct('50'), pct('20'), pct('10'), pct('80'), pct('78'), pct('90'), pct('100'),
]

const Numeros = ['0', '1', '2', '3', '4', '5', '9', '12', '20']

const Atual = 'GET /api/indicadores?de=2026-11-01&ate=2026-11-15'
const Anterior = 'GET /api/indicadores?de=2026-10-17&ate=2026-10-31'
const DetalheAnterior = 'GET /api/indicadores/detalhe?de=2026-10-17&ate=2026-10-31'
const DetalheAtual = 'GET /api/indicadores/detalhe?de=2026-11-01&ate=2026-11-15'
const base = {
  ...principalBase,
  semDados: false, alunosAtivos: 12, conversas: 50, taxaAutoatendimento: 0.5, taxaEscalonamento: 0.2, taxaAbandono: 0.1, taxaPerguntasSemArtigo: 0.1,
  chamadosAbertos: 4, chamadosResolvidos: 20, roteamentoCorreto: 0.5, taxaReabertura: 0.1, indicadorPrincipal: 0.123,
  principaisCategorias: { porConversas: [{ categoria: 'Boleto', total: 3 }], porChamados: [{ categoria: 'Matrícula', total: 1 }] },
  classificacaoNaAbertura: { mantida: 0.9, porOrigem: [{ origem: 'IA', chamados: 5, mantida: 0.8 }, { origem: 'ALUNO', chamados: 1, mantida: 1 }], maisCorrigidas: [{ categoria: 'Boleto', total: 2 }] },
}
const anterior = { ...base, conversas: 40, chamadosResolvidos: 10, indicadorPrincipal: 0.08, taxaAutoatendimento: 0.4, taxaEscalonamento: 0.3, taxaPerguntasSemArtigo: 0.15, roteamentoCorreto: 0.4 }
const detalhe = {
  pontos: [
    { inicio: '2026-11-01', conversas: 1, chamadosAbertos: 1, chamadosResolvidos: 0 },
    { inicio: '2026-11-02', conversas: 4, chamadosAbertos: 2, chamadosResolvidos: 1 },
  ],
  desfechos: { resolvidas: 20, transferidas: 5, abandonadas: 3, encerradas: 2, semDesfecho: 1 },
  chamadosPorEstado: { ABERTO: 1, EM_ATENDIMENTO: 1, AGUARDANDO_ALUNO: 1, RESOLVIDO: 1 },
  maisAntigoDias: 9,
  tempos: { primeiraRespostaMedianaHoras: 1.5, primeiraRespostaP90Horas: 4, resolucaoMedianaHoras: null, resolucaoP90Horas: null },
  prazos: { ...detalheVazio.prazos, primeiraRespostaNoPrazo: 0.8, emAtrasoAgora: 3, maisAntigoEmAtrasoDias: 5 },
  porIdade: { ate1Dia: 4, de2a3Dias: 2, de4a7Dias: 1, maisDe7Dias: 3 },
  porDiaEHora: [{ diaDaSemana: 1, hora: 8, chamados: 7 }, { diaDaSemana: 1, hora: 9, chamados: 5 }],
}
const semMovimento = { ...detalhe, porDiaEHora: [], chamadosPorEstado: { ABERTO: 0, EM_ATENDIMENTO: 0, AGUARDANDO_ALUNO: 0, RESOLVIDO: 0 } }
const validade = { artigos: { vigentes: 2, venceEm30Dias: 1, vencidos: 1 }, documentos: { vigentes: 1, venceEm30Dias: 1, vencidos: 0 } }
const setores = [{ id: 1, nome: 'Financeiro' }, { id: 2, nome: 'Triagem' }]

const tela = () => screen.getByRole('main')
const montar = (...args: [...Parameters<typeof prepararIndicadores>, string?]) => {
  const [det, principal, opcoes, caminho] = args
  prepararIndicadores(det, principal, opcoes)
  return caminho ? abrir(caminho) : abrir('/univag/indicadores')
}
const irPara = (aba: string) => userEvent.click(screen.getByRole('tab', { name: aba }))

describe('textos', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('textos Indicadores', async () => {
    const t = estados(Indicadores)

    let montada = montar({}, { ...base, semDados: true, conversas: 0, indicadorPrincipal: null }, { setores })
    await screen.findByText('Sem atendimentos neste período.')
    await cartaoDe('Chamados esperando a equipe, por idade')
    await semCarregar()
    t.conferir(tela(), Numeros)
    montada.unmount()

    montada = montar(semMovimento, base, { setores })
    await cartaoDe('Chamados por dia e hora')
    await semCarregar()
    t.conferir(tela(), Numeros)
    await irPara('Equipe')
    await cartaoDe('Chamados abertos por estado')
    t.conferir(tela(), Numeros)
    await irPara('Conhecimento')
    await screen.findByText('Nenhum conteúdo publicado ainda')
    t.conferir(tela(), Numeros)
    montada.unmount()

    montada = montar(detalhe, base, { setores, rotas: { [Anterior]: () => [200, anterior], [DetalheAnterior]: () => [200, { ...detalheVazio, prazos: { ...detalheVazio.prazos, primeiraRespostaNoPrazo: 0.78 } }], 'GET /api/conhecimento/validade': () => [200, validade] } })
    await cartaoDe('Categorias com mais chamados')
    await semCarregar()
    await screen.findByText('▲ 4,3 pts · melhor')
    t.conferir(tela(), Numeros)
    for (const aba of ['Assistente', 'Equipe', 'Conhecimento']) {
      await irPara(aba)
      await cartaoDe({ Assistente: 'Categorias por conversas', Equipe: 'Categorias mais corrigidas', Conhecimento: 'Documentos' }[aba]!)
      await semCarregar()
      t.conferir(tela(), Numeros)
    }
    montada.unmount()

    montada = montar(detalhe, base, { setores, rotas: { 'GET /api/indicadores?de=2026-11-01&ate=2026-11-15&setorId=2': () => [200, { ...base, conversas: null }], 'GET /api/indicadores/detalhe?de=2026-11-01&ate=2026-11-15&setorId=2': () => [200, detalhe] } }, '/univag/indicadores?aba=assistente&setor=2')
    await screen.findByText('As conversas com o assistente não têm setor. Escolha "Todos os setores" para ver esta seção.')
    t.conferir(tela(), Numeros)
    montada.unmount()

    montada = montar(detalhe, base, { rotas: { [Atual]: () => [500, { status: 500, detail: 'Falha ao calcular.' }] } })
    expect(await screen.findByRole('alert')).toHaveTextContent('Não foi possível carregar os indicadores. Verifique sua conexão.')
    t.conferir(tela(), ['Não foi possível carregar os indicadores. Verifique sua conexão.', 'Tentar de novo'])
    montada.unmount()

    montada = montar(detalhe, base, { rotas: { [DetalheAtual]: () => [500, { status: 500, detail: 'Falha ao calcular.' }] } })
    expect(await screen.findByText('Não foi possível carregar os gráficos. Verifique sua conexão.')).toBeInTheDocument()
    await semCarregar()
    t.conferir(tela(), Numeros)
    montada.unmount()

    t.todos()
  })
})
