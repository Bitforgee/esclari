import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { BarraDoEditor, PublicarBotao } from './BarraDoEditor'
import { SairSemSalvar } from './SairSemSalvar'
import type { EstadoDoSimulador } from './Simulador'

const simulador = { simular: { isPending: false }, versao: 'RASCUNHO', pedir: vi.fn() } as unknown as EstadoDoSimulador

function barra(parcial: Partial<Parameters<typeof BarraDoEditor>[0]> = {}) {
  const props = {
    estado: 'Rascunho salvo',
    alterado: false,
    visao: 'lista' as const,
    mudarVisao: vi.fn(),
    simulador,
    voltar: vi.fn(),
    salvando: false,
    valida: true,
    publicar: <button type="button">Publicar</button>,
    podeDescartar: true,
    descartar: vi.fn(),
    ...parcial,
  }
  render(
    <form>
      <BarraDoEditor {...props} />
    </form>,
  )
  return props
}

describe('barra do editor, sozinha', () => {
  afterEach(() => cleanup())

  it('mostra Voltar, o estado, Simular, Salvar rascunho, o botão de publicar e Mais', async () => {
    const p = barra()

    expect(screen.getByText('Rascunho salvo')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Simular' })).toBeEnabled()
    expect(screen.getByRole('button', { name: 'Salvar rascunho' })).toBeEnabled()
    expect(screen.getByRole('button', { name: 'Publicar' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Voltar' }))

    expect(p.voltar).toHaveBeenCalledTimes(1)
  })

  it('cadeia inválida desabilita Salvar rascunho e sem versão desabilita Simular', () => {
    barra({ valida: false, simulador: { ...simulador, versao: null } as unknown as EstadoDoSimulador })

    expect(screen.getByRole('button', { name: 'Salvar rascunho' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Simular' })).toBeDisabled()
  })

  it('o alternador troca a visão e "Mais" só descarta quando pode', async () => {
    const p = barra()

    await userEvent.click(screen.getByRole('tab', { name: 'Canvas' }))
    await userEvent.click(screen.getByRole('button', { name: 'Mais' }))
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Descartar rascunho' }))

    expect(p.mudarVisao).toHaveBeenCalledWith('canvas')
    expect(p.descartar).toHaveBeenCalledTimes(1)
  })

  it('sem rascunho, "Descartar rascunho" fica desabilitado', async () => {
    barra({ podeDescartar: false })

    await userEvent.click(screen.getByRole('button', { name: 'Mais' }))

    expect(await screen.findByRole('menuitem', { name: 'Descartar rascunho' })).toHaveAttribute('aria-disabled', 'true')
  })
})

describe('publicar', () => {
  afterEach(() => cleanup())

  it.each([
    [{ salvo: true, valida: true, pendente: false }, false],
    [{ salvo: false, valida: true, pendente: false }, true],
    [{ salvo: true, valida: false, pendente: false }, true],
    [{ salvo: true, valida: true, pendente: true }, true],
  ])('%j desabilitado=%s', (estado, desabilitado) => {
    render(<PublicarBotao {...estado} publicar={() => {}} />)

    expect((screen.getByRole('button', { name: 'Publicar' }) as HTMLButtonElement).disabled).toBe(desabilitado)
  })
})

describe('sair sem salvar', () => {
  afterEach(() => cleanup())

  it('pergunta, e cada botão chama a sua saída', async () => {
    const continuar = vi.fn()
    const sair = vi.fn()
    render(<SairSemSalvar aberto continuar={continuar} sair={sair} />)
    const dialogo = within(screen.getByRole('dialog', { name: 'Sair sem salvar?' }))

    await userEvent.click(dialogo.getByRole('button', { name: 'Continuar editando' }))
    await userEvent.click(dialogo.getByRole('button', { name: 'Sair sem salvar' }))

    expect(continuar).toHaveBeenCalledTimes(1)
    expect(sair).toHaveBeenCalledTimes(1)
  })

  it('fechado não mostra nada', () => {
    render(<SairSemSalvar aberto={false} continuar={() => {}} sair={() => {}} />)

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })
})
