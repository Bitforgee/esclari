import { Modalidades, Turnos, type Atributo, type Curso, type Destino } from '../comum'
import { nomeDoValor } from './caminhos'

export type Simulacao = {
  etapas: { ordem: number; destino: Destino; setor: string | null; situacao: string; motivo: string | null }[]
  inicial: string
  caminho: { ordem: number; padrao: boolean }
  caminhos: { ordem: number; casa: boolean; falhou: Atributo | null }[]
}

export type AlunoTestado = { cursoId: number; semestre: number; turno: string | null; modalidade: string | null }
export type Teste = { aluno: AlunoTestado; resultado: Simulacao }

export type TesteDaLinha =
  | { situacao: 'nao-combina'; frase: string }
  | { situacao: 'vale'; puladas: { ordem: number; motivo: string }[]; inicial: string }
  | { situacao: 'nao-chega' }

const rotuloDe = (lista: [string, string][], valor: string) => lista.find(([v]) => v === valor)?.[1] ?? valor
const emFrase = (rotulo: string) => (rotulo === 'EAD' ? rotulo : rotulo.toLocaleLowerCase('pt-BR'))
const inicialMinuscula = (texto: string) => texto.charAt(0).toLocaleLowerCase('pt-BR') + texto.slice(1)

export function fraseDaFalha(falhou: Atributo, aluno: AlunoTestado, cursos: Curso[]): string {
  if (falhou === 'CURSO') return `o curso é ${nomeDoValor('CURSO', String(aluno.cursoId), cursos)}`
  if (falhou === 'SEMESTRE') return `o semestre é ${aluno.semestre}º`
  if (falhou === 'TURNO') return aluno.turno ? `o turno é ${rotuloDe(Turnos, aluno.turno)}` : 'a matrícula não tem turno'
  return aluno.modalidade ? `a modalidade é ${rotuloDe(Modalidades, aluno.modalidade)}` : 'a matrícula não tem modalidade'
}

export function fraseDoAluno(aluno: AlunoTestado, cursos: Curso[]): string {
  const turno = aluno.turno ? emFrase(rotuloDe(Turnos, aluno.turno)) : 'sem turno'
  const modalidade = aluno.modalidade ? emFrase(rotuloDe(Modalidades, aluno.modalidade)) : 'sem modalidade'
  return `${nomeDoValor('CURSO', String(aluno.cursoId), cursos)}, ${aluno.semestre}º semestre, ${turno}, ${modalidade}`
}

export function testeDaLinha({ aluno, resultado }: Teste, ordem: number, cursos: Curso[]): TesteDaLinha {
  if (ordem === resultado.caminho.ordem) {
    const puladas = resultado.etapas.filter((e) => e.motivo !== null).map((e) => ({ ordem: e.ordem, motivo: inicialMinuscula(e.motivo!) }))
    return { situacao: 'vale', puladas, inicial: resultado.inicial }
  }
  const falhou = resultado.caminhos.find((c) => c.ordem === ordem)?.falhou
  return falhou ? { situacao: 'nao-combina', frase: fraseDaFalha(falhou, aluno, cursos) } : { situacao: 'nao-chega' }
}
