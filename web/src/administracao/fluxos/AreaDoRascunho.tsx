import type { ReactNode } from 'react'
import type { Curso, Setor } from '../comum'
import type { Caminhos } from './caminhos'
import { ListaDeCaminhos } from './ListaDeCaminhos'

export type PropsDaArea = { caminhos: Caminhos; setores: Setor[]; cursos: Curso[]; editar: (f: (cs: Caminhos) => Caminhos) => void; simulador: ReactNode }

export function AreaDoRascunho({ caminhos, setores, cursos, editar, simulador }: PropsDaArea) {
  return (
    <>
      <ListaDeCaminhos caminhos={caminhos} setores={setores} cursos={cursos} editar={editar} />
      {simulador}
    </>
  )
}
