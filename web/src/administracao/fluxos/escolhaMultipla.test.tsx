import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { EscolhaMultipla } from './EscolhaMultipla'

const cursos = ['ADS', 'Direito', 'Enfermagem', 'Farmácia', 'Medicina', 'Nutrição', 'Odontologia', 'Psicologia', 'Veterinária']
const opcoes = cursos.map((nome, i): [string, string] => [String(i + 1), nome])

function Controlada({ inicial = [], mudou = () => {}, itens = opcoes }: { inicial?: string[]; mudou?: (v: string[]) => void; itens?: [string, string][] }) {
  const [valores, setValores] = useState(inicial)
  return <EscolhaMultipla rotulo="Curso" opcoes={itens} valores={valores} mudar={(v) => { setValores(v); mudou(v) }} />
}

const gatilho = () => screen.getByRole('button', { name: /^Curso:/ })
const lista = () => within(screen.getByRole('listbox', { name: 'Curso' }))
const nomes = () => lista().queryAllByRole('option').map((o) => o.textContent)
const marcadas = () => lista().queryAllByRole('option', { selected: true }).map((o) => o.textContent)

describe('EscolhaMultipla', () => {
  it('o gatilho mostra os valores separados por vírgula e a contagem', () => {
    render(<Controlada inicial={['5', '3', '7']} />)

    expect(within(gatilho()).getByText('Medicina, Enfermagem, Odontologia')).toBeInTheDocument()
    expect(within(gatilho()).getByText('3')).toBeInTheDocument()
  })

  it('sem valor o gatilho pede a escolha e não mostra contagem', () => {
    render(<Controlada />)

    expect(gatilho()).toHaveTextContent(/^Curso: Escolher…$/)
  })

  it('a lista é um listbox de escolha múltipla com aria-selected por opção', async () => {
    render(<Controlada inicial={['2']} />)

    await userEvent.click(gatilho())

    expect(screen.getByRole('listbox', { name: 'Curso' })).toHaveAttribute('aria-multiselectable', 'true')
    expect(nomes()).toEqual(cursos)
    expect(marcadas()).toEqual(['Direito'])
  })

  it.each(['farm', 'FARMACIA', 'Farmá'])('a busca acha Farmácia com "%s"', async (busca) => {
    render(<Controlada />)
    await userEvent.click(gatilho())

    await userEvent.type(screen.getByRole('searchbox', { name: 'Buscar curso' }), busca)

    expect(nomes()).toEqual(['Farmácia'])
  })

  it('a busca ignora só os espaços das pontas', async () => {
    render(<Controlada itens={[...opcoes, ['10', 'Engenharia Civil']]} />)
    await userEvent.click(gatilho())
    const busca = screen.getByRole('searchbox', { name: 'Buscar curso' })

    await userEvent.type(busca, '  engenharia civil  ')
    expect(nomes()).toEqual(['Engenharia Civil'])
    await userEvent.clear(busca)
    await userEvent.type(busca, 'engenhariacivil')
    expect(nomes()).toEqual([])
  })

  it('busca sem resultado diz que nada foi encontrado', async () => {
    render(<Controlada />)
    await userEvent.click(gatilho())

    await userEvent.type(screen.getByRole('searchbox', { name: 'Buscar curso' }), 'xyz')

    expect(nomes()).toEqual([])
    expect(screen.getByText('Nada encontrado.')).toBeInTheDocument()
  })

  it('a busca só aparece com mais de 8 opções', async () => {
    render(<Controlada itens={opcoes.slice(0, 8)} />)

    await userEvent.click(gatilho())

    expect(nomes()).toHaveLength(8)
    expect(screen.queryByRole('searchbox')).not.toBeInTheDocument()
  })

  it('clicar marca e desmarca', async () => {
    const mudou = vi.fn()
    render(<Controlada mudou={mudou} />)
    await userEvent.click(gatilho())

    await userEvent.click(lista().getByRole('option', { name: 'Farmácia' }))
    expect(mudou).toHaveBeenLastCalledWith(['4'])
    await userEvent.click(lista().getByRole('option', { name: 'Farmácia' }))
    expect(mudou).toHaveBeenLastCalledWith([])
  })

  it('setas movem, Enter e espaço marcam, e Esc fecha devolvendo o foco ao gatilho', async () => {
    const mudou = vi.fn()
    render(<Controlada mudou={mudou} />)
    await userEvent.click(gatilho())
    expect(screen.getByRole('searchbox', { name: 'Buscar curso' })).toHaveFocus()

    await userEvent.keyboard('{ArrowDown}')
    expect(lista().getByRole('option', { name: 'ADS' })).toHaveFocus()
    await userEvent.keyboard('{ArrowDown}{Enter}')
    expect(mudou).toHaveBeenLastCalledWith(['2'])
    await userEvent.keyboard('{ArrowDown} ')
    expect(mudou).toHaveBeenLastCalledWith(['2', '3'])
    await userEvent.keyboard('{ArrowUp}')
    expect(lista().getByRole('option', { name: 'Direito' })).toHaveFocus()
    await userEvent.keyboard('{End}')
    expect(lista().getByRole('option', { name: 'Veterinária' })).toHaveFocus()
    await userEvent.keyboard('{Home}{ArrowUp}')
    expect(screen.getByRole('searchbox', { name: 'Buscar curso' })).toHaveFocus()

    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('listbox')).not.toBeInTheDocument())
    expect(gatilho()).toHaveFocus()
  })

  it('sem busca, abrir põe o foco na primeira opção', async () => {
    render(<Controlada itens={opcoes.slice(0, 3)} />)

    await userEvent.click(gatilho())

    await waitFor(() => expect(lista().getByRole('option', { name: 'ADS' })).toHaveFocus())
  })
})
