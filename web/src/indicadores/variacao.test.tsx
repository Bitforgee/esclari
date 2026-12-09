import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cartaoDe, prepararIndicadores, semCarregar } from '../test/indicadores'
import { abrir, detalheVazio } from '../test/util'
import type { Indicadores } from './tipos'
import { MinimoDeCasos, Taxas, textoDaVariacao, variacaoDaTaxa } from './Variacao'

const base: Indicadores = {
  semDados: false, alunosAtivos: 12, conversas: 50, taxaAutoatendimento: 0.5, taxaEscalonamento: 0.2, taxaAbandono: 0.1, taxaPerguntasSemArtigo: 0.1,
  chamadosAbertos: 4, chamadosResolvidos: 20, tempoPrimeiraRespostaHoras: 1.5, tempoResolucaoHoras: 3, roteamentoCorreto: 0.5, taxaReabertura: 0.1,
  principaisCategorias: { porConversas: null, porChamados: null }, indicadorPrincipal: 0.5,
}
const principal = Taxas[0]
const principalNoPeriodo = (extra: Partial<Indicadores>) => ({ ...base, ...extra })

describe('variação', () => {
  it('direcao de cada taxa', () => {
    const sobe = Taxas.map((t) => [t.rotulo, textoDaVariacao(0.6, 0.5, t.melhorSe)])
    const desce = Taxas.map((t) => [t.rotulo, textoDaVariacao(0.5, 0.6, t.melhorSe)])

    expect(sobe).toEqual([
      ['Indicador principal', '▲ 10,0 pts · melhor'],
      ['Autoatendimento', '▲ 10,0 pts · melhor'],
      ['Escalonamento', '▲ 10,0 pts · pior'],
      ['Abandono', '▲ 10,0 pts · pior'],
      ['Perguntas sem artigo', '▲ 10,0 pts · pior'],
      ['Roteamento correto', '▲ 10,0 pts · melhor'],
      ['Reabertura', '▲ 10,0 pts · pior'],
    ])
    expect(desce.map(([, t]) => t.replace('melhor', 'X').replace('pior', 'melhor').replace('X', 'pior'))).toEqual(sobe.map(([, t]) => t.replace('▲', '▼')))
  })

  it('omite a variacao', () => {
    const atual = principalNoPeriodo({ indicadorPrincipal: 0.6 })
    const casos: [string, Indicadores | undefined, boolean][] = [
      ['sem período anterior', undefined, false],
      ['período anterior sem dados', principalNoPeriodo({ semDados: true }), false],
      ['taxa nula no anterior', principalNoPeriodo({ indicadorPrincipal: null }), false],
      ['9 casos', principalNoPeriodo({ conversas: MinimoDeCasos - 1 }), false],
      ['10 casos', principalNoPeriodo({ conversas: MinimoDeCasos }), true],
    ]
    for (const [nome, anterior, mostra] of casos) expect(variacaoDaTaxa(principal, atual, anterior) !== undefined, nome).toBe(mostra)
    expect(variacaoDaTaxa(principal, principalNoPeriodo({ indicadorPrincipal: null }), base)).toBeUndefined()
    expect(variacaoDaTaxa(principal, principalNoPeriodo({ semDados: true }), base)).toBeUndefined()
    expect(variacaoDaTaxa(Taxas[5], atual, principalNoPeriodo({ chamadosResolvidos: 9 }))).toBeUndefined()
    expect(variacaoDaTaxa(Taxas[5], atual, principalNoPeriodo({ chamadosResolvidos: 10, roteamentoCorreto: 0.4 }))).toBe('▲ 10,0 pts · melhor')
  })

  it('plural pt e pts e arredondamento', () => {
    expect(textoDaVariacao(0.51, 0.5, 'subir')).toBe('▲ 1,0 pt · melhor')
    expect(textoDaVariacao(0.519, 0.5, 'subir')).toBe('▲ 1,9 pt · melhor')
    expect(textoDaVariacao(0.52, 0.5, 'subir')).toBe('▲ 2,0 pts · melhor')
    expect(textoDaVariacao(0.5004, 0.5, 'subir')).toBe('sem variação')
    expect(textoDaVariacao(0.4996, 0.5, 'descer')).toBe('sem variação')
    expect(textoDaVariacao(0.49, 0.5, 'descer')).toBe('▼ 1,0 pt · melhor')
  })

  describe('na tela', () => {
    const atual = { ...base, indicadorPrincipal: 0.7, taxaAutoatendimento: 0.6, taxaEscalonamento: 0.2, taxaAbandono: 0.1, taxaPerguntasSemArtigo: 0.15, roteamentoCorreto: 0.8, taxaReabertura: 0.1 }
    const anterior = { ...base, indicadorPrincipal: 0.6, taxaAutoatendimento: 0.5, taxaEscalonamento: 0.3, taxaAbandono: 0.1, taxaPerguntasSemArtigo: 0.1, roteamentoCorreto: 0.7, taxaReabertura: 0.2 }
    const Anterior = 'GET /api/indicadores?de=2026-10-17&ate=2026-10-31'
    const DetalheAnterior = 'GET /api/indicadores/detalhe?de=2026-10-17&ate=2026-10-31'
    const abas: [string, string[]][] = [
      ['Visão geral', ['Indicador principal']],
      ['Assistente', ['Autoatendimento', 'Escalonamento', 'Abandono', 'Perguntas sem artigo']],
      ['Equipe', ['Roteamento correto', 'Reabertura']],
    ]
    const naAba = (aba: string) => (aba === 'Visão geral' ? Promise.resolve() : userEvent.click(screen.getByRole('tab', { name: aba })))
    const variacoes = () => [...document.querySelectorAll('main dd span.tabular-nums')].filter((s) => s.textContent!.includes('vs. período anterior')).map((s) => s.firstChild!.textContent!.trim())

    afterEach(() => {
      vi.useRealTimers()
    })

    async function abrirTela(anteriorDoPeriodo: object = anterior, atualDoPeriodo: object = atual) {
      prepararIndicadores({}, atualDoPeriodo, { rotas: { [Anterior]: () => [200, anteriorDoPeriodo] } })
      abrir('/univag/indicadores')
      await screen.findByText('Indicador principal')
      await screen.findByText(`Período anterior: ${(anteriorDoPeriodo as Indicadores).conversas}`)
    }

    const variacaoDe = (rotulo: string) => {
      const dd = screen.getByText(rotulo, { selector: 'dt' }).nextElementSibling!
      return within(dd as HTMLElement).queryByText('vs. período anterior')?.parentElement?.firstChild?.textContent?.trim()
    }

    it('variacao nas sete taxas', async () => {
      await abrirTela()
      const lidas: [string, string | undefined][] = []
      for (const [aba, rotulos] of abas) {
        await naAba(aba)
        await screen.findByText(rotulos[0], { selector: 'dt' })
        for (const rotulo of rotulos) lidas.push([rotulo, variacaoDe(rotulo)])
      }

      expect(lidas).toEqual([
        ['Indicador principal', '▲ 10,0 pts · melhor'],
        ['Autoatendimento', '▲ 10,0 pts · melhor'],
        ['Escalonamento', '▼ 10,0 pts · melhor'],
        ['Abandono', 'sem variação'],
        ['Perguntas sem artigo', '▲ 5,0 pts · pior'],
        ['Roteamento correto', '▲ 10,0 pts · melhor'],
        ['Reabertura', '▼ 10,0 pts · melhor'],
      ])
      expect(lidas.map(([rotulo]) => rotulo)).toEqual(Taxas.map((t) => t.rotulo))
    })

    it('nunca so por cor', async () => {
      await abrirTela()
      const porAba: number[] = []
      const textos: string[] = []
      for (const [aba, rotulos] of abas) {
        await naAba(aba)
        await screen.findByText(rotulos[0], { selector: 'dt' })
        porAba.push(variacoes().length)
        textos.push(...variacoes())
      }

      expect(porAba).toEqual([1, 4, 2])
      for (const t of textos) expect(t).toMatch(/^(▲|▼) [\d,]+ pts? · (melhor|pior)$|^sem variação$/)
    })

    it.each([
      [9, 0],
      [10, 1],
    ])('com %i conversas no período anterior o Indicador principal tem %i variação e as taxas do Assistente seguem a regra', async (casos, quantas) => {
      await abrirTela({ ...anterior, conversas: casos })
      expect(variacoes()).toHaveLength(quantas)
      await naAba('Assistente')
      await screen.findByText('Autoatendimento', { selector: 'dt' })
      expect(variacoes()).toHaveLength(quantas * 4)
    })

    it.each([
      [9, 0],
      [10, 2],
    ])('com %i chamados resolvidos no período anterior a aba Equipe tem %i variações', async (casos, quantas) => {
      await abrirTela({ ...anterior, chamadosResolvidos: casos })
      await userEvent.click(screen.getByRole('tab', { name: 'Equipe' }))
      await screen.findByText('Roteamento correto', { selector: 'dt' })
      expect(variacoes()).toHaveLength(quantas)
    })

    it('Dentro da meta, por período compara com o período anterior em pontos, melhor e pior', async () => {
      const prazos = (primeira: number | null, resolucao: number | null) => ({ ...detalheVazio, prazos: { ...detalheVazio.prazos, primeiraRespostaNoPrazo: primeira, resolucaoNoPrazo: resolucao } })
      prepararIndicadores(prazos(0.8234, 0.5), atual, { rotas: { [Anterior]: () => [200, anterior], [DetalheAnterior]: () => [200, prazos(0.78, 0.6)] } })
      abrir('/univag/indicadores?aba=equipe')

      const cartao = await cartaoDe('Dentro da meta, por período')
      await semCarregar()
      await screen.findAllByText('▲ 4,3 pts · melhor')
      expect(cartao.getByText('▲ 4,3 pts · melhor')).toBeInTheDocument()
      expect(cartao.getByText('▼ 10,0 pts · pior')).toBeInTheDocument()
    })

    it('Dentro da meta, por período não compara quando o período anterior não tem o percentual', async () => {
      const chamadas = prepararIndicadores({ prazos: { ...detalheVazio.prazos, primeiraRespostaNoPrazo: 0.8234 } }, atual, { rotas: { [Anterior]: () => [200, anterior] } })
      abrir('/univag/indicadores?aba=equipe')

      const cartao = await cartaoDe('Dentro da meta, por período')
      await semCarregar()
      await waitFor(() => expect(chamadas.map((c) => c.url)).toContain('/api/indicadores/detalhe?de=2026-10-17&ate=2026-10-31'))
      await new Promise((r) => setTimeout(r, 30))
      expect(cartao.queryByText(/pts? · (melhor|pior)/)).not.toBeInTheDocument()
      expect(cartao.queryByText('vs. período anterior')).not.toBeInTheDocument()
      expect(cartao.getAllByText('—').length).toBeGreaterThan(0)
    })
  })
})
