import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cartaoDe, prepararIndicadores, principalBase, semCarregar } from '../test/indicadores'
import { abrir, detalheVazio } from '../test/util'

const NB = ' '
const Anterior = 'GET /api/indicadores?de=2026-10-17&ate=2026-10-31'

const dados = (extra: object) => ({
  ...principalBase,
  semDados: false, alunosAtivos: 1234, conversas: 50, taxaAutoatendimento: 0.5, taxaEscalonamento: 0.2, taxaAbandono: 0.005, taxaPerguntasSemArtigo: 0.1,
  chamadosAbertos: 4, chamadosResolvidos: 20, tempoPrimeiraRespostaHoras: 1.5, tempoResolucaoHoras: 12.5, roteamentoCorreto: 0.5, taxaReabertura: 0.1,
  principaisCategorias: { porConversas: [{ categoria: 'Boleto', total: 3 }], porChamados: null }, indicadorPrincipal: 0.7204,
  classificacaoNaAbertura: { mantida: 0.9, porOrigem: [{ origem: 'IA', chamados: 5, mantida: 0.8 }], maisCorrigidas: [{ categoria: 'Boleto', total: 2 }] },
  ...extra,
})
const detalhe = { tempos: { primeiraRespostaMedianaHoras: 1.5, primeiraRespostaP90Horas: 4, resolucaoMedianaHoras: 12.5, resolucaoP90Horas: 30 } }
const validade = { artigos: { vigentes: 2, venceEm30Dias: 1, vencidos: 1 }, documentos: { vigentes: 1, venceEm30Dias: 1, vencidos: 0 } }

const valorDe = async (rotulo: string) => {
  const dd = (await screen.findByText(rotulo, { selector: 'dt' })).nextElementSibling!
  return (dd.firstElementChild ?? dd).textContent
}

async function painel() {
  prepararIndicadores(detalhe, dados({}), { rotas: { [Anterior]: () => [200, dados({ indicadorPrincipal: 0.7 })], 'GET /api/conhecimento/validade': () => [200, validade] } })
  abrir('/univag/indicadores')
  await screen.findByText('Indicador principal', { selector: 'dt' })
}

const irPara = (aba: string, ancora: string) => userEvent.click(screen.getByRole('tab', { name: aba })).then(() => cartaoDe(ancora))

describe('formatos de Indicadores', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('C34 percentual, horas e variação saem no formato pt-BR com vírgula decimal', async () => {
    await painel()
    await waitFor(() => expect(screen.getByText('▲ 2,0 pts · melhor')).toBeInTheDocument())
    const prazos = await cartaoDe('Prazos da equipe')
    expect(prazos.getByText('mediana 1,5 h')).toBeInTheDocument()
    expect(prazos.getByText('9 em 10 em até 4 h')).toBeInTheDocument()
    expect(document.querySelector('[data-prazo="Resolução"]')!.textContent).toContain(`mediana 12,5${NB}h`)
    expect(document.querySelector('[data-prazo="Resolução"]')!.textContent).toContain(`9 em 10 em até 30${NB}h`)
    expect(document.body.textContent).not.toMatch(/\d\.\d+\s?(%|h)/)

    await irPara('Assistente', 'Conversas por dia')
    expect(await valorDe('Abandono')).toBe(`0,5${NB}%`)
    expect(await valorDe('Autoatendimento')).toBe(`50${NB}%`)
    expect(await valorDe('Alunos ativos')).toBe(new Intl.NumberFormat('pt-BR').format(1234))
    expect(await valorDe('Alunos ativos')).toBe('1.234')
    expect(document.body.textContent).not.toMatch(/\d\.\d+\s?(%|h)/)
  })

  it('C40 as métricas são dl com um dt e um dd por rótulo e não sobra lista sem papel', async () => {
    await painel()
    const abas: [string, string, string[]][] = [
      ['Visão geral', 'Prazos da equipe', ['Indicador principal', 'Conversas', 'Chamados abertos agora', 'Em atraso agora', 'Chamados resolvidos']],
      ['Assistente', 'Conversas por dia', ['Autoatendimento', 'Escalonamento', 'Abandono', 'Perguntas sem artigo', 'Alunos ativos']],
      ['Equipe', 'Chamados abertos por estado', ['Roteamento correto', 'Reabertura', 'Categoria certa na abertura']],
      ['Conhecimento', 'Documentos', ['Vigentes', 'Vencem em 30 dias', 'Vencidos']],
    ]
    for (const [aba, ancora, rotulos] of abas) {
      if (aba !== 'Visão geral') await irPara(aba, ancora)
      await cartaoDe(ancora)
      await semCarregar()
      const termos = [...document.querySelectorAll('main dl > dt, main dl > div > dt')]
      expect(termos.map((t) => t.textContent), aba).toEqual(rotulos)
      for (const termo of termos) {
        expect(termo.parentElement!.closest('dl'), termo.textContent!).not.toBeNull()
        expect(termo.nextElementSibling?.tagName, termo.textContent!).toBe('DD')
      }
      const semPapel = [...document.querySelectorAll('main ul, main ol')].filter((l) => l.getAttribute('role') !== 'list')
      expect(semPapel, aba).toHaveLength(0)
    }
  })

  it('C40 as medidas de tempo da tela antiga estão no cartão Prazos da equipe', async () => {
    await painel()
    await cartaoDe('Prazos da equipe')
    const linhas = [...document.querySelectorAll('[data-prazo]')]
    expect(linhas.map((l) => l.getAttribute('data-prazo'))).toEqual(['Primeira resposta', 'Resolução'])
    for (const linha of linhas) expect(within(linha as HTMLElement).getByText(/^mediana /), linha.getAttribute('data-prazo')!).toBeInTheDocument()
  })
})
