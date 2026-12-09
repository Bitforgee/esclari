import { act, fireEvent, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cartaoDe, prepararIndicadores } from '../test/indicadores'
import { abrir } from '../test/util'
import { nivelDoMapa } from './MapaDeCalor'

const Titulo = 'Chamados por dia e hora'
const celulas = () => [...document.querySelectorAll<HTMLElement>('[data-celula]')]
const celula = (dia: number, bloco: number) => celulas().find((c) => c.dataset.dia === String(dia) && c.dataset.bloco === String(bloco))!
const abrirCom = async (porDiaEHora: { diaDaSemana: number; hora: number; chamados: number }[]) => {
  prepararIndicadores({ porDiaEHora })
  abrir('/univag/indicadores')
  return cartaoDe(Titulo)
}

describe('mapa de calor de chamados por dia e hora', () => {
  afterEach(() => vi.useRealTimers())

  it('tem 7 linhas de segunda a domingo e 12 colunas', async () => {
    const cartao = await abrirCom([{ diaDaSemana: 1, hora: 8, chamados: 3 }])

    expect(celulas()).toHaveLength(84)
    expect(new Set(celulas().map((c) => c.dataset.dia))).toEqual(new Set(['1', '2', '3', '4', '5', '6', '7']))
    expect(new Set(celulas().map((c) => c.dataset.bloco))).toHaveLength(12)
    for (const dia of ['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom']) expect(cartao.getByText(dia)).toBeInTheDocument()
    expect(cartao.getByRole('img').getAttribute('aria-label')).toMatch(/^Mapa de calor\./)
    expect(cartao.getByText('menos')).toBeInTheDocument()
    expect(cartao.getByText('mais')).toBeInTheDocument()
  })

  it('as horas 8 e 9 de segunda somam 12 no bloco das 8h e geram o pico', async () => {
    const cartao = await abrirCom([{ diaDaSemana: 1, hora: 8, chamados: 7 }, { diaDaSemana: 1, hora: 9, chamados: 5 }])

    expect(cartao.getByText('Pico: segunda, 8h às 10h (12 chamados)')).toBeInTheDocument()
    expect(celula(1, 4).dataset.nivel).toBe('4')
  })

  it('o pico em empate fica com o primeiro bloco da semana', async () => {
    const cartao = await abrirCom([{ diaDaSemana: 3, hora: 14, chamados: 6 }, { diaDaSemana: 2, hora: 22, chamados: 6 }, { diaDaSemana: 2, hora: 9, chamados: 6 }])

    expect(cartao.getByText('Pico: terça, 8h às 10h (6 chamados)')).toBeInTheDocument()
  })

  it('o um chamado fica no singular', async () => {
    const cartao = await abrirCom([{ diaDaSemana: 7, hora: 23, chamados: 1 }])

    expect(cartao.getByText('Pico: domingo, 22h às 24h (1 chamado)')).toBeInTheDocument()
  })

  it('os valores 0, 1, 3, 4, 9, 10 e 12 caem nos níveis 0, 1, 1, 2, 3, 4 e 4', async () => {
    const valores = [[2, 1], [3, 3], [4, 4], [5, 9], [6, 10], [7, 12]]
    await abrirCom(valores.map(([dia, chamados]) => ({ diaDaSemana: dia, hora: 0, chamados })))

    expect(celula(1, 0).dataset.nivel).toBe('0')
    expect(valores.map(([dia]) => celula(dia, 0).dataset.nivel)).toEqual(['1', '1', '2', '3', '4', '4'])
    expect([0, 1, 3, 4, 9, 10, 12].map((v) => nivelDoMapa(v, 12))).toEqual([0, 1, 1, 2, 3, 4, 4])
  })

  it('as setas andam pela grade e param na borda', async () => {
    const cartao = await abrirCom([{ diaDaSemana: 1, hora: 8, chamados: 12 }, { diaDaSemana: 2, hora: 8, chamados: 2 }])
    const grupo = cartao.getByRole('group')
    const leitura = () => grupo.parentElement!.querySelector('[aria-live]')!.textContent

    act(() => grupo.focus())
    expect(leitura()).toBe('segunda, 8h às 10h: 12 chamados')
    await userEvent.keyboard('{ArrowDown}')
    expect(leitura()).toBe('terça, 8h às 10h: 2 chamados')
    await userEvent.keyboard('{ArrowUp}{ArrowUp}')
    expect(leitura()).toBe('segunda, 8h às 10h: 12 chamados')
    await userEvent.keyboard('{ArrowRight}')
    expect(leitura()).toBe('segunda, 10h às 12h: 0 chamados')
    await userEvent.keyboard('{ArrowLeft}{ArrowLeft}{ArrowLeft}{ArrowLeft}{ArrowLeft}{ArrowLeft}{ArrowLeft}{ArrowLeft}{ArrowLeft}')
    expect(leitura()).toBe('segunda, 0h às 2h: 0 chamados')
    await userEvent.keyboard('{ArrowRight}'.repeat(20))
    expect(leitura()).toBe('segunda, 22h às 24h: 0 chamados')
    await userEvent.keyboard('{ArrowDown}'.repeat(10))
    expect(leitura()).toBe('domingo, 22h às 24h: 0 chamados')
  })

  it('o mouse e o toque leem a célula e o ponteiro que sai limpa a leitura', async () => {
    const cartao = await abrirCom([{ diaDaSemana: 2, hora: 8, chamados: 5 }])
    const leitura = () => cartao.getByRole('group').parentElement!.querySelector('[aria-live]')!.textContent

    fireEvent.pointerEnter(celula(2, 4))
    expect(leitura()).toBe('terça, 8h às 10h: 5 chamados')
    fireEvent.pointerLeave(cartao.getByRole('group'))
    expect(leitura()).toBe('')
    fireEvent.pointerDown(celula(5, 11))
    expect(leitura()).toBe('sexta, 22h às 24h: 0 chamados')
  })

  it('ver como tabela lista só os blocos com chamados e a grade não muda de lugar', async () => {
    const cartao = await abrirCom([{ diaDaSemana: 1, hora: 8, chamados: 7 }, { diaDaSemana: 1, hora: 9, chamados: 5 }, { diaDaSemana: 2, hora: 23, chamados: 2 }])

    await userEvent.click(cartao.getByRole('button', { name: 'Ver como tabela' }))

    const linhas = cartao.getAllByRole('row').map((l) => within(l).queryAllByRole('cell').map((c) => c.textContent))
    expect(cartao.getAllByRole('columnheader').map((c) => c.textContent)).toEqual(['Dia', 'Horário', 'Chamados'])
    expect(linhas.slice(1)).toEqual([['segunda', '8h às 10h', '12'], ['terça', '22h às 24h', '2']])
    expect(celulas()).toHaveLength(0)
    expect(screen.getByRole('region', { name: Titulo })).toBe(cartao.getByRole('button', { name: 'Ver como gráfico' }).closest('[role="region"]'))
  })

  it('sem chamados mostra a frase no lugar do mapa', async () => {
    const cartao = await abrirCom([])

    expect(cartao.getByText('Nenhum chamado aberto no período.')).toBeInTheDocument()
    expect(celulas()).toHaveLength(0)
    expect(cartao.queryByRole('button', { name: 'Ver como tabela' })).not.toBeInTheDocument()
  })
})

describe('leitura por toque no mapa de calor', () => {
  afterEach(() => vi.useRealTimers())

  it('o dedo que levanta não apaga a leitura e o mouse que sai apaga', async () => {
    const cartao = await abrirCom([{ diaDaSemana: 2, hora: 8, chamados: 5 }])
    const grupo = cartao.getByRole('group')
    const leitura = () => grupo.parentElement!.querySelector('[aria-live]')!.textContent

    fireEvent.pointerDown(celula(2, 4), { pointerType: 'touch' })
    expect(leitura()).toBe('terça, 8h às 10h: 5 chamados')
    fireEvent.pointerLeave(grupo, { pointerType: 'touch' })
    expect(leitura()).toBe('terça, 8h às 10h: 5 chamados')
    fireEvent.pointerLeave(grupo, { pointerType: 'mouse' })
    expect(leitura()).toBe('')
  })
})
