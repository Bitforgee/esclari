import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cartaoDe, principalBase, prepararIndicadores, semCarregar } from '../test/indicadores'
import { abrir, detalheVazio } from '../test/util'

const Anterior = 'GET /api/indicadores?de=2026-10-17&ate=2026-10-31'
const AnteriorDoDetalhe = 'GET /api/indicadores/detalhe?de=2026-10-17&ate=2026-10-31'
const Setores = [{ id: 1, nome: 'Triagem' }, { id: 2, nome: 'Financeiro' }]
const classificacao = {
  mantida: 0.9,
  porOrigem: [{ origem: 'IA', chamados: 10, mantida: 0.9 }, { origem: 'ALUNO', chamados: 4, mantida: 0.75 }],
  maisCorrigidas: [{ categoria: 'Boleto', total: 3 }],
}
const validade = { artigos: { vigentes: 5, venceEm30Dias: 2, vencidos: 1 }, documentos: { vigentes: 3, venceEm30Dias: 0, vencidos: 2 } }
const principal = {
  principaisCategorias: { porConversas: [{ categoria: 'Matrícula', total: 7 }], porChamados: [{ categoria: 'Boleto', total: 3 }] },
  classificacaoNaAbertura: classificacao,
  roteamentoCorreto: 0.8234,
}
const detalhe = {
  desfechos: { resolvidas: 8, transferidas: 2, abandonadas: 1, encerradas: 0, semDesfecho: 1 },
  chamadosPorEstado: { ABERTO: 2, EM_ATENDIMENTO: 1, AGUARDANDO_ALUNO: 1, RESOLVIDO: 0 },
  porIdade: { ate1Dia: 1, de2a3Dias: 1, de4a7Dias: 1, maisDe7Dias: 1 },
  porDiaEHora: [{ diaDaSemana: 1, hora: 8, chamados: 2 }],
  prazos: { ...detalheVazio.prazos, primeiraRespostaNoPrazo: 0.8234, emAtrasoAgora: 2, maisAntigoEmAtrasoDias: 3 },
}
const rotas = {
  'GET /api/conhecimento/validade': () => [200, validade] as [number, unknown],
  [Anterior]: () => [200, { ...principalBase, ...principal, roteamentoCorreto: 0.78 }] as [number, unknown],
  [AnteriorDoDetalhe]: () => [200, { ...detalheVazio, prazos: { ...detalheVazio.prazos, primeiraRespostaNoPrazo: 0.78 } }] as [number, unknown],
}
const medidas = () => [...document.querySelectorAll('dt')].map((d) => d.textContent)
const titulos = () => screen.queryAllByRole('region').map((r) => r.querySelector('h2')?.textContent).filter(Boolean)
const abrirAba = async (aba: string, busca = '') => {
  abrir(`/univag/indicadores?aba=${aba}${busca}`)
  await screen.findByRole('tablist')
  await semCarregar()
}

describe('abas de detalhe', () => {
  afterEach(() => vi.useRealTimers())

  it('Assistente com setor escolhido mostra só o aviso e nenhum cartão', async () => {
    prepararIndicadores(detalhe, principal, {
      setores: Setores,
      rotas: {
        'GET /api/indicadores?de=2026-11-01&ate=2026-11-15&setorId=2': () => [200, { ...principalBase, ...principal }],
        'GET /api/indicadores/detalhe?de=2026-11-01&ate=2026-11-15&setorId=2': () => [200, { ...detalheVazio, ...detalhe }],
      },
    })
    abrir('/univag/indicadores?aba=assistente&setor=2')

    expect(await screen.findByText('As conversas com o assistente não têm setor. Escolha "Todos os setores" para ver esta seção.')).toBeInTheDocument()
    expect(medidas()).toEqual([])
    expect(titulos()).toEqual([])
  })

  it('Assistente mostra os cinco cartões e os dois gráficos, com conversas por semana quando a granularidade é semana', async () => {
    prepararIndicadores({ ...detalhe, granularidade: 'semana' }, principal, { rotas })
    await abrirAba('assistente')

    expect(medidas()).toEqual(['Autoatendimento', 'Escalonamento', 'Abandono', 'Perguntas sem artigo', 'Alunos ativos'])
    expect(titulos()).toEqual(['Conversas por semana', 'Categorias por conversas'])
    expect(within(await screen.findByRole('region', { name: 'Categorias por conversas' })).getByText('Matrícula')).toBeInTheDocument()
  })

  it('Equipe mostra os três cartões, os quatro gráficos e "▲ 4,3 pts · melhor" para 0,8234 contra 0,78', async () => {
    prepararIndicadores(detalhe, principal, { rotas })
    await abrirAba('equipe')

    expect(medidas()).toEqual(['Roteamento correto', 'Reabertura', 'Categoria certa na abertura'])
    expect(titulos()).toEqual(['Dentro da meta, por período', 'Chamados abertos por estado', 'Categoria mantida, por origem', 'Categorias mais corrigidas'])
    const cartao = await cartaoDe('Dentro da meta, por período')
    expect(await cartao.findByText('▲ 4,3 pts · melhor')).toBeInTheDocument()
    expect(screen.getAllByText('▲ 4,3 pts · melhor').length).toBeGreaterThanOrEqual(2)
  })

  it('Conhecimento mostra a nota de que os filtros não valem e as duas barras, com os mesmos números com ou sem setor', async () => {
    prepararIndicadores(detalhe, principal, { setores: Setores, rotas })
    await abrirAba('conhecimento', '&setor=2')

    expect(screen.getByText('Situação de hoje. O período e o setor não mudam esta seção.')).toBeInTheDocument()
    expect(medidas()).toEqual(['Vigentes', 'Vencem em 30 dias', 'Vencidos'])
    expect(titulos()).toEqual(['Artigos', 'Documentos'])
    expect(within(screen.getByText('Vigentes', { selector: 'dt' }).parentElement as HTMLElement).getByText('8')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Ver vencidos' })).toHaveAttribute('href', '/univag/artigos?validade=vencidos')
    expect(screen.getByRole('link', { name: 'Ver documentos vencidos' })).toHaveAttribute('href', '/univag/documentos?validade=vencidos')
  })

  it('o endereço com período, setor e aba abre a aba Equipe com esse período e esse setor', async () => {
    prepararIndicadores(detalhe, principal, {
      setores: Setores,
      rotas: {
        'GET /api/indicadores?de=2026-10-01&ate=2026-10-20&setorId=2': () => [200, { ...principalBase, ...principal }],
        'GET /api/indicadores/detalhe?de=2026-10-01&ate=2026-10-20&setorId=2': () => [200, { ...detalheVazio, ...detalhe }],
      },
    })
    abrir('/univag/indicadores?de=2026-10-01&ate=2026-10-20&setor=2&aba=equipe')

    expect(await screen.findByRole('tab', { name: 'Equipe' })).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByLabelText('De')).toHaveValue('2026-10-01')
    expect(screen.getByLabelText('Até')).toHaveValue('2026-10-20')
    await waitFor(() => expect(screen.getByLabelText('Setor')).toHaveValue('2'))
    expect(await screen.findByText('Roteamento correto', { selector: 'dt' })).toBeInTheDocument()
  })

  it('as quatro abas juntas mostram cada medida da tela antiga', async () => {
    prepararIndicadores(detalhe, principal, { rotas })
    abrir('/univag/indicadores')
    await screen.findByRole('tablist')
    const vistos = new Set<string>()
    const ver = async (aba: string) => {
      await userEvent.click(screen.getByRole('tab', { name: aba }))
      await waitFor(() => expect(screen.getByRole('tab', { name: aba })).toHaveAttribute('aria-selected', 'true'))
      await semCarregar()
      await vi.waitFor(() => expect(medidas().length + titulos().length).toBeGreaterThan(0))
      for (const nome of [...medidas(), ...titulos()]) vistos.add(nome!)
    }

    for (const aba of ['Visão geral', 'Assistente', 'Equipe', 'Conhecimento']) await ver(aba)

    const antigas: Record<string, string> = {
      'Resumo: indicador principal': 'Indicador principal',
      'Desfechos do assistente': 'Desfechos das conversas',
      Autoatendimento: 'Autoatendimento',
      Escalonamento: 'Escalonamento',
      Abandono: 'Abandono',
      'Perguntas sem artigo': 'Perguntas sem artigo',
      'Alunos ativos': 'Alunos ativos',
      Conversas: 'Conversas',
      'Chamados resolvidos': 'Chamados resolvidos',
      'Conversas por dia': 'Conversas por dia',
      'Chamados abertos e resolvidos por dia': 'Chamados abertos e resolvidos por dia',
      'Prazos da equipe (meta, mediana e p90)': 'Prazos da equipe',
      'Chamados em atraso agora': 'Em atraso agora',
      'Chamados abertos agora': 'Chamados abertos agora',
      'Fila por estado': 'Chamados abertos por estado',
      'Roteamento correto': 'Roteamento correto',
      Reabertura: 'Reabertura',
      'Categoria certa na abertura': 'Categoria certa na abertura',
      'Por origem': 'Categoria mantida, por origem',
      'Mais corrigidas': 'Categorias mais corrigidas',
      'Categorias por conversas': 'Categorias por conversas',
      'Categorias por chamados': 'Categorias com mais chamados',
      'Base: vigentes': 'Vigentes',
      'Base: vencem em 30 dias': 'Vencem em 30 dias',
      'Base: vencidos': 'Vencidos',
      'Base: artigos': 'Artigos',
      'Base: documentos': 'Documentos',
    }
    const faltando = Object.entries(antigas).filter(([, nova]) => ![...vistos].some((v) => v === nova || v === nova.replace('por dia', 'por semana')))
    expect(faltando).toEqual([])
  })
})
