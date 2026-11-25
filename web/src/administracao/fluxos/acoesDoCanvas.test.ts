import { describe, expect, it } from 'vitest'
import { acaoDaTecla, Atalhos, type ContextoDoCanvas } from './acoesDoCanvas'

const livre: ContextoDoCanvas = { emCampo: false, bloqueado: false, cheia: false, selecionada: true }
const tecla = (key: string, extra: Partial<{ ctrlKey: boolean; metaKey: boolean; altKey: boolean }> = {}) => ({ key, ctrlKey: false, metaKey: false, altKey: false, ...extra })

describe('acaoDaTecla', () => {
  it.each([
    ['n', 'adicionar'],
    ['N', 'adicionar'],
    ['Delete', 'remover'],
    ['Backspace', 'remover'],
    ['1', 'enquadrar'],
    ['0', 'zoomNormal'],
    ['+', 'aproximar'],
    ['=', 'aproximar'],
    ['-', 'afastar'],
    ['?', 'atalhos'],
  ])('%s dispara %s', (key, acao) => expect(acaoDaTecla(tecla(key), livre)).toBe(acao))

  it('tecla sem atalho não dispara nada', () => {
    for (const key of ['a', 'Enter', 'Escape', '2', 'Tab', 'x']) expect(acaoDaTecla(tecla(key), livre)).toBeNull()
  })

  it('com Ctrl, Cmd ou Alt, ou com o foco num campo, ignora', () => {
    expect(acaoDaTecla(tecla('n', { ctrlKey: true }), livre)).toBeNull()
    expect(acaoDaTecla(tecla('1', { metaKey: true }), livre)).toBeNull()
    expect(acaoDaTecla(tecla('0', { altKey: true }), livre)).toBeNull()
    expect(acaoDaTecla(tecla('1'), { ...livre, emCampo: true })).toBeNull()
    expect(acaoDaTecla(tecla('Backspace'), { ...livre, emCampo: true })).toBeNull()
  })

  it('com diálogo ou menu aberto ignora', () => {
    expect(acaoDaTecla(tecla('Delete'), { ...livre, bloqueado: true })).toBeNull()
  })

  it('"N" não abre o menu com a cadeia cheia e Delete exige etapa selecionada', () => {
    expect(acaoDaTecla(tecla('n'), { ...livre, cheia: true })).toBeNull()
    expect(acaoDaTecla(tecla('Delete'), { ...livre, selecionada: false })).toBeNull()
    expect(acaoDaTecla(tecla('1'), { ...livre, cheia: true, selecionada: false })).toBe('enquadrar')
  })

  it('a lista de atalhos traz Ctrl/Cmd+S', () => {
    expect(Atalhos.find((a) => a.teclas.includes('S'))).toMatchObject({ teclas: ['Ctrl/Cmd', 'S'], descricao: 'Salvar rascunho' })
  })
})
