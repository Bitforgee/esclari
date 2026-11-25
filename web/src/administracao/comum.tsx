export type Id = { id: number }
export type Setor = Id & { nome: string; ativo: boolean; cursoId?: number | null; semestre?: number | null }
export const semLideranca = (s: Setor) => !s.cursoId
export type Categoria = Id & { nome: string; ativa: boolean; padrao: boolean }
export type Curso = Id & { nome: string; setorCoordenacaoId: number | null }
export type Destino = 'SETOR' | 'COORDENACAO_CURSO' | 'LIDERANCA_SEMESTRE'
export type Etapa = { destino: Destino; setorId: number | null; prazoHoras: number | null; x: number | null; y: number | null }
export type VersaoDoFluxo = { numero: number; publicadaEm?: string | null; etapas: Etapa[] }
export type Fluxo = Id & { categoriaId: number; cursoId: number | null; semestre: number | null; vigente: VersaoDoFluxo | null; rascunho: VersaoDoFluxo | null }

export const Destinos: [Destino, string][] = [
  ['SETOR', 'Setor fixo'],
  ['COORDENACAO_CURSO', 'Coordenação do curso'],
  ['LIDERANCA_SEMESTRE', 'Liderança do semestre'],
]
export const SemestresDe1a12 = Array.from({ length: 12 }, (_, i) => i + 1)

export function rotuloDaEtapa(e: Etapa, setores: Setor[]) {
  const base = e.destino === 'SETOR' ? `Setor ${setores.find((s) => s.id === e.setorId)?.nome ?? '—'}` : Destinos.find(([d]) => d === e.destino)![1]
  return e.prazoHoras ? `${base} (${e.prazoHoras} h)` : base
}

export const cadeiaDoFluxo = (v: VersaoDoFluxo | null, setores: Setor[]) => (v ? v.etapas.map((e) => rotuloDaEtapa(e, setores)).join(' → ') : 'sem versão publicada')

export function abrangenciaDoFluxo(f: Pick<Fluxo, 'cursoId' | 'semestre'>, cursos: Curso[]) {
  if (f.cursoId === null) return 'Todos os cursos'
  const curso = cursos.find((c) => c.id === f.cursoId)?.nome ?? '—'
  return f.semestre === null ? curso : `${curso}, ${f.semestre}º semestre`
}export type Pronta = Id & { setorId: number; titulo: string; texto: string }
export type Usuario = Id & { cpf: string; nome: string; email: string; ativo: boolean; deveTrocarSenha: boolean; doisFatores?: boolean; tipo: Id & { nome: string }; setores: number[] }
export type Funcao = { codigo: string; rotulo: string; descricao: string; expoeDadosPessoais: boolean; deAluno: boolean }
export type TipoDeUsuario = Id & { nome: string; sistema: 'ALUNO' | 'ATENDENTE' | 'GESTOR' | null; funcoes: string[]; usuarios: number }
export type Tipos = { tipos: TipoDeUsuario[]; catalogo: Funcao[] }

export const cpfFormatado = (cpf: string) => (/^\d{11}$/.test(cpf) ? cpf.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4') : cpf)
