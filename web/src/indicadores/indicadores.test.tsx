import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cartaoDe, prepararIndicadores, principalBase, semCarregar } from '../test/indicadores'
import { abrir, api, detalheVazio, me } from '../test/util'

const admin = me({ papeis: ['ADMINISTRADOR'], matriculas: [] })
const NB = ' '

const abaDe = (nome: string) => userEvent.click(screen.getByRole('tab', { name: nome }))
const painel = () => within(screen.getByRole('tabpanel'))
const titulosDosCartoes = () => painel().getAllByRole('region').map((r) => r.querySelector('h2')!.textContent)
const rotulosDasMedidas = () => [...screen.getByRole('tabpanel').querySelectorAll('dt')].map((d) => d.textContent)
const valorDe = async (rotulo: string) => (await screen.findByText(rotulo, { selector: 'dt' })).nextElementSibling!.textContent

const detalheCheio = {
  pontos: [
    { inicio: '2026-11-01', conversas: 1, chamadosAbertos: 1, chamadosResolvidos: 0 },
    { inicio: '2026-11-02', conversas: 4, chamadosAbertos: 2, chamadosResolvidos: 1 },
  ],
  desfechos: { resolvidas: 20, transferidas: 5, abandonadas: 3, encerradas: 2, semDesfecho: 1 },
  chamadosPorEstado: { ABERTO: 1, EM_ATENDIMENTO: 1, AGUARDANDO_ALUNO: 1, RESOLVIDO: 1 },
  maisAntigoDias: 9,
  tempos: { primeiraRespostaMedianaHoras: 1.5, primeiraRespostaP90Horas: 4, resolucaoMedianaHoras: 3, resolucaoP90Horas: 9 },
  prazos: { ...detalheVazio.prazos, primeiraRespostaNoPrazo: 0.8, resolucaoNoPrazo: 0.6 },
  porIdade: { ate1Dia: 4, de2a3Dias: 2, de4a7Dias: 1, maisDe7Dias: 3 },
  porDiaEHora: [
    { diaDaSemana: 1, hora: 8, chamados: 7 },
    { diaDaSemana: 1, hora: 9, chamados: 5 },
  ],
}

const classificacaoNaAbertura = {
  mantida: 0.9,
  porOrigem: [
    { origem: 'IA', chamados: 5, mantida: 0.8 },
    { origem: 'ALUNO', chamados: 1, mantida: 1 },
  ],
  maisCorrigidas: [{ categoria: 'Boleto', total: 2 }],
}

const principalCheio = {
  ...principalBase,
  principaisCategorias: { porConversas: [{ categoria: 'Matrícula', total: 9 }], porChamados: [{ categoria: 'Boleto', total: 3 }] },
  indicadorPrincipal: 0.123,
  classificacaoNaAbertura,
}

const semConversas = {
  ...principalBase,
  conversas: null,
  alunosAtivos: null,
  taxaAutoatendimento: null,
  taxaEscalonamento: null,
  taxaAbandono: null,
  taxaPerguntasSemArtigo: null,
  indicadorPrincipal: null,
}

describe('indicadores', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('Sem dados no período', async () => {
    const vazio = {
      semDados: true, alunosAtivos: 0, conversas: 0, taxaAutoatendimento: null, taxaEscalonamento: null, taxaAbandono: null, taxaPerguntasSemArtigo: null,
      chamadosAbertos: 0, chamadosResolvidos: 0, tempoPrimeiraRespostaHoras: null, tempoResolucaoHoras: null, roteamentoCorreto: null, taxaReabertura: null,
      principaisCategorias: { porConversas: [], porChamados: [] }, indicadorPrincipal: null,
    }
    api({ 'GET /api/auth/me': () => [200, admin], 'GET /api/indicadores?de=2026-10-01&ate=2026-10-31': () => [200, vazio] })
    abrir('/univag/indicadores')
    await userEvent.clear(await screen.findByLabelText('De'))
    await userEvent.type(screen.getByLabelText('De'), '2026-10-01')
    await userEvent.clear(screen.getByLabelText('Até'))
    await userEvent.type(screen.getByLabelText('Até'), '2026-10-31')
    await userEvent.click(screen.getByRole('button', { name: 'Consultar' }))

    expect(await screen.findByText('Sem atendimentos neste período.')).toBeInTheDocument()
    expect(await screen.findByText('Chamados abertos agora', { selector: 'dt' })).toBeInTheDocument()
    for (const rotulo of ['Indicador principal', 'Conversas', 'Chamados resolvidos']) expect(screen.queryByText(rotulo, { selector: 'dt' }), rotulo).not.toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Desfechos das conversas' })).not.toBeInTheDocument()
  })

  it('Consultar mostra o Spinner enquanto busca', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(2026, 10, 15, 10, 0))
    let responder!: () => void
    const vazio = {
      semDados: true, alunosAtivos: 0, conversas: 0, taxaAutoatendimento: null, taxaEscalonamento: null, taxaAbandono: null, taxaPerguntasSemArtigo: null,
      chamadosAbertos: 0, chamadosResolvidos: 0, tempoPrimeiraRespostaHoras: null, tempoResolucaoHoras: null, roteamentoCorreto: null, taxaReabertura: null,
      principaisCategorias: { porConversas: [], porChamados: [] }, indicadorPrincipal: null,
    }
    let vez = 0
    api({
      'GET /api/auth/me': () => [200, admin],
      'GET /api/indicadores?de=2026-11-01&ate=2026-11-15': () => (vez++ === 0 ? [200, vazio] : new Promise((resolve) => (responder = () => resolve([200, vazio])))),
    })
    abrir('/univag/indicadores')
    await screen.findByText('Sem atendimentos neste período.')
    const consultar = screen.getByRole('button', { name: 'Consultar' })
    expect(consultar).toBeEnabled()
    expect(within(consultar).queryByRole('status', { hidden: true })).not.toBeInTheDocument()

    await userEvent.click(consultar)
    await waitFor(() => expect(consultar).toBeDisabled())
    expect(within(consultar).getByRole('status', { hidden: true })).toBeInTheDocument()
    responder()
    await waitFor(() => expect(consultar).toBeEnabled())
    expect(within(consultar).queryByRole('status', { hidden: true })).not.toBeInTheDocument()
  })

  describe('formatos das medidas', () => {
    const dados = {
      ...principalBase,
      alunosAtivos: 12, conversas: 50, taxaAutoatendimento: 0.456, taxaEscalonamento: null, taxaAbandono: 0, taxaPerguntasSemArtigo: 1,
      chamadosResolvidos: 0, roteamentoCorreto: 0.5, taxaReabertura: null,
      principaisCategorias: { porConversas: [{ categoria: 'Boleto', total: 3 }], porChamados: [] }, indicadorPrincipal: 0.123,
    }
    const detalhe = {
      ...detalheVazio,
      chamadosPorEstado: { ABERTO: 3, EM_ATENDIMENTO: 1, AGUARDANDO_ALUNO: 0, RESOLVIDO: 0 },
      tempos: { primeiraRespostaMedianaHoras: 1.5, primeiraRespostaP90Horas: 4, resolucaoMedianaHoras: null, resolucaoP90Horas: null },
    }

    it('a Visão geral formata taxa, horas e número, e o ranking vazio mostra traço', async () => {
      const chamadas = prepararIndicadores(detalhe, dados)
      abrir('/univag/indicadores')

      const esperado: [string, string][] = [
        ['Indicador principal', `12,3${NB}%`], ['Conversas', '50'], ['Chamados abertos agora', '4'], ['Em atraso agora', '0'], ['Chamados resolvidos', '0'],
      ]
      for (const [rotulo, valor] of esperado) expect(await valorDe(rotulo), rotulo).toBe(valor)
      const prazos = await cartaoDe('Prazos da equipe')
      expect(prazos.getByText('mediana 1,5 h')).toBeInTheDocument()
      expect(prazos.getByText('9 em 10 em até 4 h')).toBeInTheDocument()
      const resolucao = document.querySelector('[data-prazo="Resolução"]')!
      expect(resolucao.textContent).toContain('—')
      expect(resolucao.textContent).not.toContain('mediana')
      expect(resolucao.textContent).toContain(`meta 120${NB}h`)
      const ranking = await cartaoDe('Categorias com mais chamados')
      expect(within(ranking.getByRole('table')).getAllByRole('row').slice(1).map((l) => l.textContent)).toEqual(['—'])
      expect(document.querySelectorAll('[data-barra]')).toHaveLength(0)
      expect(screen.queryByText('Sem atendimentos neste período.')).not.toBeInTheDocument()
      await semCarregar()
      expect(chamadas.filter((c) => c.url.startsWith('/api/indicadores')).map((c) => c.url.split('?')[0]).sort()).toEqual(['/api/indicadores', '/api/indicadores', '/api/indicadores/detalhe', '/api/indicadores/detalhe'])
    })

    it('a aba Assistente formata taxa e número, e a Equipe formata taxa ausente com traço', async () => {
      prepararIndicadores(detalhe, dados)
      abrir('/univag/indicadores')
      await screen.findByText('Indicador principal', { selector: 'dt' })

      await abaDe('Assistente')
      const assistente: [string, string][] = [
        ['Autoatendimento', `45,6${NB}%`], ['Escalonamento', '—'], ['Abandono', `0${NB}%`], ['Perguntas sem artigo', `100${NB}%`], ['Alunos ativos', '12'],
      ]
      for (const [rotulo, valor] of assistente) expect(await valorDe(rotulo), rotulo).toBe(valor)
      const ranking = await cartaoDe('Categorias por conversas')
      expect(within(ranking.getByRole('table')).getAllByRole('row').slice(1).map((l) => l.textContent)).toEqual(['Boleto3'])

      await abaDe('Equipe')
      expect(await valorDe('Roteamento correto')).toBe(`50${NB}%`)
      expect(await valorDe('Reabertura')).toBe('—')
    })

    it('sem dados de conversas a Visão geral mostra só as três medidas de chamados', async () => {
      prepararIndicadores(detalhe, { ...semConversas, chamadosResolvidos: 7 })
      abrir('/univag/indicadores')

      expect(await valorDe('Chamados resolvidos')).toBe('7')
      await cartaoDe('Prazos da equipe')
      expect(rotulosDasMedidas()).toEqual(['Chamados abertos agora', 'Em atraso agora', 'Chamados resolvidos'])
      expect(screen.queryByText('Conversas', { selector: 'dt' })).not.toBeInTheDocument()
    })
  })

  describe('a Visão geral', () => {
    const seis = [
      'Chamados abertos e resolvidos por dia', 'Desfechos das conversas', 'Prazos da equipe', 'Chamados esperando a equipe, por idade', 'Chamados por dia e hora', 'Categorias com mais chamados',
    ]

    it('tem os seis títulos na ordem', async () => {
      prepararIndicadores(detalheCheio, principalCheio)
      abrir('/univag/indicadores')
      await cartaoDe('Categorias com mais chamados')
      await semCarregar()

      expect(titulosDosCartoes()).toEqual(seis)
    })

    it('tem só cinco títulos, sem Desfechos das conversas, quando não há dados de conversas, e a grade fecha sem espaço vazio', async () => {
      prepararIndicadores(detalheCheio, { ...semConversas, principaisCategorias: { porConversas: null, porChamados: [{ categoria: 'Boleto', total: 3 }] } })
      abrir('/univag/indicadores')
      await cartaoDe('Categorias com mais chamados')
      await semCarregar()

      expect(titulosDosCartoes()).toEqual(seis.filter((t) => t !== 'Desfechos das conversas'))
      expect(screen.getByRole('region', { name: 'Chamados abertos e resolvidos por dia' })).toHaveClass('@3xl/main:col-span-2')
      expect(screen.getByRole('region', { name: 'Categorias com mais chamados' }).parentElement).toHaveClass('grid-cols-1', '@4xl/main:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)_minmax(0,1fr)]')
    })

    it('Categorias com mais chamados usa porChamados', async () => {
      prepararIndicadores(detalheCheio, principalCheio)
      abrir('/univag/indicadores')

      const ranking = await cartaoDe('Categorias com mais chamados')
      expect(within(ranking.getByRole('table')).getAllByRole('row').slice(1).map((l) => l.textContent)).toEqual(['Boleto3'])
      expect(ranking.queryByText('Matrícula')).not.toBeInTheDocument()
    })

    it('cada gráfico tem role img com nome que começa pela forma e o ranking é tabela', async () => {
      prepararIndicadores(detalheCheio, principalCheio)
      abrir('/univag/indicadores')

      const formas: [string, RegExp, RegExp][] = [
        ['Chamados abertos e resolvidos por dia', /^Gráfico de linhas\./, /Total 3 abertos e 1 resolvidos/],
        ['Desfechos das conversas', /^Barra empilhada/, /Resolvida pelo assistente: 20/],
        ['Prazos da equipe', /^Gráfico de barras com meta\./, /Primeira resposta: 80[\s ]% dentro da meta, mediana 1,5[\s ]h, 9 em 10 em até 4[\s ]h, meta 24[\s ]h/],
        ['Chamados esperando a equipe, por idade', /^Gráfico de colunas\./, /Total 10\./],
        ['Chamados por dia e hora', /^Mapa de calor\./, /Pico: segunda, 8h às 10h \(12 chamados\)/],
      ]
      for (const [titulo, forma, valores] of formas) {
        const cartao = await cartaoDe(titulo)
        const grafico = cartao.getByRole('img')
        expect(grafico, titulo).toHaveAccessibleName(forma)
        expect(grafico, titulo).toHaveAccessibleName(valores)
        expect(cartao.queryByRole('table'), titulo).not.toBeInTheDocument()
        expect(cartao.getByRole('button', { name: 'Ver como tabela' }), titulo).toBeInTheDocument()
      }
      const ranking = await cartaoDe('Categorias com mais chamados')
      expect(ranking.getByRole('table')).toBeInTheDocument()
      expect(ranking.queryByRole('img')).not.toBeInTheDocument()
      expect(ranking.queryByRole('button', { name: 'Ver como tabela' })).not.toBeInTheDocument()
    })
  })

  it('as quatro abas trazem os cartões e as medidas, e nenhuma medida da tela antiga se perdeu', async () => {
    prepararIndicadores(detalheCheio, principalCheio, {
      rotas: { 'GET /api/conhecimento/validade': () => [200, { artigos: { vigentes: 5, venceEm30Dias: 1, vencidos: 2 }, documentos: { vigentes: 3, venceEm30Dias: 0, vencidos: 1 } }] },
    })
    abrir('/univag/indicadores')
    await cartaoDe('Categorias com mais chamados')
    await semCarregar()

    const abas: [string, string, string[], string[]][] = [
      ['Visão geral', 'Categorias com mais chamados', [
        'Chamados abertos e resolvidos por dia', 'Desfechos das conversas', 'Prazos da equipe', 'Chamados esperando a equipe, por idade', 'Chamados por dia e hora', 'Categorias com mais chamados',
      ], ['Indicador principal', 'Conversas', 'Chamados abertos agora', 'Em atraso agora', 'Chamados resolvidos']],
      ['Assistente', 'Categorias por conversas', ['Conversas por dia', 'Categorias por conversas'], ['Autoatendimento', 'Escalonamento', 'Abandono', 'Perguntas sem artigo', 'Alunos ativos']],
      ['Equipe', 'Categorias mais corrigidas', [
        'Dentro da meta, por período', 'Chamados abertos por estado', 'Categoria mantida, por origem', 'Categorias mais corrigidas',
      ], ['Roteamento correto', 'Reabertura', 'Categoria certa na abertura']],
      ['Conhecimento', 'Documentos', ['Artigos', 'Documentos'], ['Vigentes', 'Vencem em 30 dias', 'Vencidos']],
    ]
    for (const [aba, ancora, titulos, medidas] of abas) {
      if (aba !== 'Visão geral') await abaDe(aba)
      await cartaoDe(ancora)
      expect(titulosDosCartoes(), aba).toEqual(titulos)
      expect(rotulosDasMedidas(), aba).toEqual(medidas)
    }
  })

  describe('rankings que a API não manda', () => {
    it('o de chamados não aparece na Visão geral e o de conversas aparece na aba Assistente', async () => {
      prepararIndicadores(detalheCheio, { ...principalCheio, principaisCategorias: { porConversas: [{ categoria: 'Boleto', total: 3 }], porChamados: null } })
      abrir('/univag/indicadores')
      await cartaoDe('Prazos da equipe')
      await semCarregar()
      expect(screen.queryByRole('region', { name: 'Categorias com mais chamados' })).not.toBeInTheDocument()

      await abaDe('Assistente')
      expect(await screen.findByRole('region', { name: 'Categorias por conversas' })).toBeInTheDocument()
    })

    it('o de conversas não aparece na aba Assistente e o de chamados aparece na Visão geral', async () => {
      prepararIndicadores(detalheCheio, { ...principalCheio, principaisCategorias: { porConversas: null, porChamados: [{ categoria: 'Boleto', total: 1 }] } })
      abrir('/univag/indicadores')
      expect(await screen.findByRole('region', { name: 'Categorias com mais chamados' })).toBeInTheDocument()

      await abaDe('Assistente')
      await cartaoDe('Conversas por dia')
      await semCarregar()
      expect(await valorDe('Alunos ativos')).toBe('12')
      expect(screen.queryByRole('region', { name: 'Categorias por conversas' })).not.toBeInTheDocument()
    })
  })

  describe('rankings e período', () => {
    const Inicial = 'GET /api/indicadores?de=2026-11-01&ate=2026-11-10'
    const dados = {
      semDados: false, alunosAtivos: 12, conversas: 5, taxaAutoatendimento: 0.5, taxaEscalonamento: 0.2, taxaAbandono: 0.1, taxaPerguntasSemArtigo: 0.1,
      chamadosAbertos: 4, chamadosResolvidos: 2, tempoPrimeiraRespostaHoras: 1.5, tempoResolucaoHoras: 3, roteamentoCorreto: 0.5, taxaReabertura: 0.1,
      principaisCategorias: { porConversas: [{ categoria: 'Boleto', total: 3 }, { categoria: 'Matrícula', total: 1 }], porChamados: [] }, indicadorPrincipal: 0.123,
    }

    function indicadores(extra: object = {}, aba = '') {
      vi.useFakeTimers({ toFake: ['Date'] })
      vi.setSystemTime(new Date(2026, 10, 10, 10, 0))
      const resposta = { ...dados, ...extra }
      const chamadas = api({ 'GET /api/auth/me': () => [200, admin], [Inicial]: () => [200, resposta], 'GET /api/indicadores?de=2026-11-03&ate=2026-11-17': () => [200, resposta] })
      abrir(`/univag/indicadores${aba ? `?aba=${aba}` : ''}`)
      return chamadas
    }
    const cartao = (titulo: string) => screen.findByRole('region', { name: titulo })
    const barras = (c: HTMLElement) => c.querySelectorAll('[data-barra]')

    it('ranking com barras na própria tabela', async () => {
      indicadores({}, 'assistente')
      const conversas = await cartao('Categorias por conversas')
      expect(within(conversas).getByRole('table')).toBeInTheDocument()
      expect(barras(conversas)).toHaveLength(2)
      expect(conversas.querySelector('.recharts-responsive-container')).toBeNull()
    })

    it('ranking vazio sem barras', async () => {
      indicadores()
      const chamados = await cartao('Categorias com mais chamados')
      expect(within(chamados).getByText('—')).toBeInTheDocument()
      expect(barras(chamados)).toHaveLength(0)
    })

    it('rankings em tabela Categoria e Total', async () => {
      indicadores({ principaisCategorias: { porConversas: dados.principaisCategorias.porConversas, porChamados: [{ categoria: 'Mensalidade', total: 8 }] } })
      const linhasDe = (c: HTMLElement) => within(within(c).getByRole('table')).getAllByRole('row').slice(1).map((l) => within(l).getAllByRole('cell').map((td) => td.textContent))

      const chamados = await cartao('Categorias com mais chamados')
      expect(within(within(chamados).getByRole('table')).getAllByRole('columnheader').map((h) => h.textContent)).toEqual(['Categoria', 'Total'])
      expect(linhasDe(chamados)).toEqual([['Mensalidade', '8']])
      await userEvent.click(screen.getByRole('tab', { name: 'Assistente' }))
      const conversas = await cartao('Categorias por conversas')
      expect(within(within(conversas).getByRole('table')).getAllByRole('columnheader').map((h) => h.textContent)).toEqual(['Categoria', 'Total'])
      expect(linhasDe(conversas)).toEqual([['Boleto', '3'], ['Matrícula', '1']])
    })

    it('período pelos campos de data só consulta no Consultar', async () => {
      const chamadas = indicadores()
      await screen.findByText('Indicador principal')
      for (const [rotulo, valor] of [['De', '2026-11-03'], ['Até', '2026-11-17']]) {
        await userEvent.clear(screen.getByLabelText(rotulo))
        await userEvent.type(screen.getByLabelText(rotulo), valor)
      }
      const consultas = () => chamadas.filter((c) => c.url.startsWith('/api/indicadores?')).map((c) => c.url)
      expect(consultas()).toEqual(['/api/indicadores?de=2026-11-01&ate=2026-11-10', '/api/indicadores?de=2026-10-22&ate=2026-10-31'])
      await userEvent.click(screen.getByRole('button', { name: 'Consultar' }))
      await waitFor(() =>
        expect(consultas()).toEqual([
          '/api/indicadores?de=2026-11-01&ate=2026-11-10',
          '/api/indicadores?de=2026-10-22&ate=2026-10-31',
          '/api/indicadores?de=2026-11-03&ate=2026-11-17',
          '/api/indicadores?de=2026-10-19&ate=2026-11-02',
        ]),
      )
    })
  })
})
