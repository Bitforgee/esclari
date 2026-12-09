import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cartaoDe, prepararIndicadores, principalBase, semCarregar } from '../test/indicadores'
import { abrir, detalheVazio } from '../test/util'

afterEach(() => {
  vi.useRealTimers()
})

const dados = {
  ...principalBase,
  alunosAtivos: 12, conversas: 5, taxaAutoatendimento: 0.456, taxaEscalonamento: 0.2, taxaAbandono: 0.1, taxaPerguntasSemArtigo: 0.1,
  chamadosAbertos: 4, chamadosResolvidos: 2, tempoPrimeiraRespostaHoras: 1.5, tempoResolucaoHoras: 3, roteamentoCorreto: 0.5, taxaReabertura: 0.1,
  principaisCategorias: { porConversas: [{ categoria: 'Boleto', total: 3 }], porChamados: [{ categoria: 'Matrícula', total: 1 }] }, indicadorPrincipal: 0.123,
  classificacaoNaAbertura: { mantida: 0.9, porOrigem: [{ origem: 'IA', chamados: 5, mantida: 0.8 }], maisCorrigidas: [{ categoria: 'Boleto', total: 2 }] },
}
const detalhe = { prazos: { ...detalheVazio.prazos, emAtrasoAgora: 3, maisAntigoEmAtrasoDias: 5 } }
const validade = { artigos: { vigentes: 5, venceEm30Dias: 1, vencidos: 2 }, documentos: { vigentes: 3, venceEm30Dias: 0, vencidos: 1 } }

const abas = ['Visão geral', 'Assistente', 'Equipe', 'Conhecimento']
const ancoras: Record<string, string> = { 'Visão geral': 'Prazos da equipe', Assistente: 'Conversas por dia', Equipe: 'Chamados abertos por estado', Conhecimento: 'Documentos' }
const NomesDaSpec = ['Categoria certa na abertura']

function indicadores() {
  prepararIndicadores(detalhe, dados, { rotas: { 'GET /api/conhecimento/validade': () => [200, validade] } })
  abrir('/univag/indicadores')
}

async function abrirAba(aba: string) {
  await screen.findByRole('tablist')
  if (aba !== 'Visão geral') await userEvent.click(screen.getByRole('tab', { name: aba }))
  await cartaoDe(ancoras[aba])
  await semCarregar()
}

describe('um controle de período, destaques e Ver como tabela', () => {
  it('um controle de período, destaques e Ver como tabela: o período', async () => {
    indicadores()
    const de = await screen.findByLabelText('De')
    expect([de.getAttribute('type'), screen.getByLabelText('Até').getAttribute('type')]).toEqual(['date', 'date'])
    expect(screen.queryByRole('button', { name: 'Escolher período no calendário' })).not.toBeInTheDocument()
    const form = de.closest('form')!
    await waitFor(() => expect(within(form).getAllByRole('button').map((b) => b.textContent)).toEqual(['Consultar']))
  })

  it.each(abas)('um controle de período, destaques e Ver como tabela: as medidas da aba %s têm número, rótulo curto e nota em uma frase', async (aba) => {
    indicadores()
    await abrirAba(aba)
    const termos = [...document.querySelectorAll('main dl dt')]
    expect(termos.length).toBeGreaterThan(0)
    for (const termo of termos) {
      const rotulo = termo.textContent!
      const [valor, ...notas] = [...termo.parentElement!.querySelectorAll('dd')].map((d) => d.textContent!)
      expect(valor, `valor de ${rotulo}`).toMatch(/\d|—/)
      if (!NomesDaSpec.includes(rotulo)) expect(rotulo.length, `rótulo ${rotulo}`).toBeLessThanOrEqual(24)
      for (const nota of notas.filter((n) => n.endsWith('.'))) expect(nota.length, `nota de ${rotulo}`).toBeLessThanOrEqual(70)
    }
  })

  it('um controle de período, destaques e Ver como tabela: as quatro abas somam pelo menos 10 medidas', async () => {
    indicadores()
    let total = 0
    for (const aba of abas) {
      await abrirAba(aba)
      total += document.querySelectorAll('main dl dt').length
    }
    expect(total).toBeGreaterThanOrEqual(10)
  })

  it.each([
    ['Categorias com mais chamados', 'Visão geral'],
    ['Categorias por conversas', 'Assistente'],
    ['Categorias mais corrigidas', 'Equipe'],
  ])('um controle de período, destaques e Ver como tabela: a tabela de %s já vem à vista', async (titulo, aba) => {
    indicadores()
    await abrirAba(aba)
    const cartao = await cartaoDe(titulo)
    expect(cartao.queryByRole('button', { name: 'Ver como tabela' })).not.toBeInTheDocument()
    expect(cartao.getByRole('table')).toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: 'Ver como tabela' }).length).toBeGreaterThan(0)
  })
})
