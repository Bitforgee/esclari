import { Modalidades, Turnos, type Atributo, type Curso, type Destino, type Etapa, type Setor, type VersaoDoFluxo } from '../comum'

export const MaximoDeCaminhos = 10
export const MaximoDeEtapas = 5
export const Atributos: Atributo[] = ['CURSO', 'SEMESTRE', 'TURNO', 'MODALIDADE']
export const RotulosDosAtributos: Record<Atributo, string> = { CURSO: 'Curso', SEMESTRE: 'Semestre', TURNO: 'Turno', MODALIDADE: 'Modalidade' }
export const PadraoDoFluxo = 'Para os demais alunos'
export const SemSetor = 'Escolha o setor'
export const PrazosFixos = ['24', '48', '72']
export const AvisoDoPrazo = 'O prazo vai de 1 a 720 horas.'
export const RotulosDosDestinos: [Destino, string][] = [
  ['SETOR', 'Setor fixo'],
  ['COORDENACAO_CURSO', 'Coordenação do curso'],
  ['LIDERANCA_SEMESTRE', 'Liderança da turma'],
]

export type EtapaEditavel = { id: string; destino: Destino; setorId: string; prazoHoras: string; personalizado?: boolean }
export type CondicaoEditavel = { id: string; atributo: Atributo; valores: string[] }
export type CaminhoEditavel = { id: string; condicoes: CondicaoEditavel[]; etapas: EtapaEditavel[] }
export type Caminhos = CaminhoEditavel[]

let sequencia = 0
const novoId = (prefixo: string) => `${prefixo}-${++sequencia}`

export const novaEtapa = (destino: Destino = 'SETOR'): EtapaEditavel => ({ id: novoId('etapa'), destino, setorId: '', prazoHoras: '' })
const novoCaminho = (condicoes: CondicaoEditavel[] = []): CaminhoEditavel => ({ id: novoId('caminho'), condicoes, etapas: [novaEtapa()] })

const deEtapa = (e: Etapa): EtapaEditavel => ({ id: novoId('etapa'), destino: e.destino, setorId: e.setorId === null ? '' : String(e.setorId), prazoHoras: e.prazoHoras === null ? '' : String(e.prazoHoras) })

export function deVersao(versao: VersaoDoFluxo | null | undefined): Caminhos {
  if (!versao || versao.caminhos.length === 0) return [novoCaminho()]
  return versao.caminhos.map((c) => ({
    id: novoId('caminho'),
    condicoes: c.condicoes.map((x) => ({ id: novoId('condicao'), atributo: x.atributo, valores: [...x.valores] })),
    etapas: c.etapas.map(deEtapa),
  }))
}

export const ehPadrao = (cs: Caminhos, id: string) => cs[cs.length - 1]?.id === id
export const podeAcrescentarCaminho = (cs: Caminhos) => cs.length < MaximoDeCaminhos

const trocar = (cs: Caminhos, id: string, f: (c: CaminhoEditavel) => CaminhoEditavel): Caminhos => cs.map((c) => (c.id === id ? f(c) : c))

export function acrescentarCaminho(cs: Caminhos): Caminhos {
  if (!podeAcrescentarCaminho(cs)) return cs
  return [...cs.slice(0, -1), novoCaminho(), cs[cs.length - 1]]
}

export function moverCaminho(cs: Caminhos, id: string, delta: number): Caminhos {
  const de = cs.findIndex((c) => c.id === id)
  const para = de + delta
  if (de < 0 || ehPadrao(cs, id) || para < 0 || para > cs.length - 2) return cs
  const copia = [...cs]
  ;[copia[de], copia[para]] = [copia[para], copia[de]]
  return copia
}

export const removerCaminho = (cs: Caminhos, id: string): Caminhos => (ehPadrao(cs, id) ? cs : cs.filter((c) => c.id !== id))

export const atributosLivres = (c: CaminhoEditavel): Atributo[] => Atributos.filter((a) => !c.condicoes.some((x) => x.atributo === a))

export function acrescentarCondicao(cs: Caminhos, id: string, atributo: Atributo): Caminhos {
  return trocar(cs, id, (c) => (c.condicoes.some((x) => x.atributo === atributo) ? c : { ...c, condicoes: [...c.condicoes, { id: novoId('condicao'), atributo, valores: [] }] }))
}

export const removerCondicao = (cs: Caminhos, id: string, condicaoId: string): Caminhos =>
  trocar(cs, id, (c) => ({ ...c, condicoes: c.condicoes.filter((x) => x.id !== condicaoId) }))

export const mudarValores = (cs: Caminhos, id: string, condicaoId: string, valores: string[]): Caminhos =>
  trocar(cs, id, (c) => ({ ...c, condicoes: c.condicoes.map((x) => (x.id === condicaoId ? { ...x, valores } : x)) }))

export const acrescentarEtapa = (cs: Caminhos, id: string): Caminhos =>
  trocar(cs, id, (c) => (c.etapas.length >= MaximoDeEtapas ? c : { ...c, etapas: [...c.etapas, novaEtapa()] }))

export const mudarEtapa = (cs: Caminhos, id: string, etapaId: string, parcial: Partial<EtapaEditavel>): Caminhos =>
  trocar(cs, id, (c) => ({ ...c, etapas: c.etapas.map((e) => (e.id === etapaId ? { ...e, ...parcial } : e)) }))

export function moverEtapa(cs: Caminhos, id: string, etapaId: string, delta: number): Caminhos {
  return trocar(cs, id, (c) => {
    const de = c.etapas.findIndex((e) => e.id === etapaId)
    const para = de + delta
    if (de < 0 || para < 0 || para >= c.etapas.length) return c
    const etapas = [...c.etapas]
    ;[etapas[de], etapas[para]] = [etapas[para], etapas[de]]
    return { ...c, etapas }
  })
}

export const removerEtapa = (cs: Caminhos, id: string, etapaId: string): Caminhos =>
  trocar(cs, id, (c) => (c.etapas.length <= 1 ? c : { ...c, etapas: c.etapas.filter((e) => e.id !== etapaId) }))

export const nomeDoDestino = (destino: Destino) => RotulosDosDestinos.find(([d]) => d === destino)![1]

export const ehPersonalizado = (e: EtapaEditavel) => !!e.personalizado || (e.prazoHoras !== '' && !PrazosFixos.includes(e.prazoHoras))

export function prazoInvalido(e: EtapaEditavel) {
  const horas = Number(e.prazoHoras)
  return ehPersonalizado(e) && !(Number.isInteger(horas) && horas >= 1 && horas <= 720)
}

export const prazosValidos = (c: CaminhoEditavel) => !c.etapas.slice(0, -1).some(prazoInvalido)

export const etapasDaCadeia = (c: CaminhoEditavel, setores: Setor[]) =>
  c.etapas.map((e, i) => ({
    id: e.id,
    nome: e.destino === 'SETOR' ? (setores.find((s) => String(s.id) === e.setorId)?.nome ?? SemSetor) : nomeDoDestino(e.destino),
    prazo: i < c.etapas.length - 1 && e.prazoHoras !== '' ? ` · ${e.prazoHoras} h` : '',
  }))

export const cadeiaDoCaminho = (c: CaminhoEditavel, setores: Setor[]) =>
  etapasDaCadeia(c, setores)
    .map((e) => e.nome + e.prazo)
    .join(' → ')

export const nomeDoValor = (atributo: Atributo, valor: string, cursos: Curso[]) => {
  if (atributo === 'CURSO') return cursos.find((c) => String(c.id) === valor)?.nome ?? '—'
  if (atributo === 'SEMESTRE') return `${valor}º`
  return (atributo === 'TURNO' ? Turnos : Modalidades).find(([v]) => v === valor)?.[1] ?? valor
}

const unirComOu = (l: string[]) => l.join(' ou ')

export function fraseDasCondicoes(condicoes: { atributo: Atributo; valores: string[] }[], cursos: Curso[]): string {
  const ordenadas = [...condicoes].sort((a, b) => Atributos.indexOf(a.atributo) - Atributos.indexOf(b.atributo))
  const partes = ordenadas.map((c) => `${RotulosDosAtributos[c.atributo].toLowerCase()} é ${unirComOu(c.valores.map((v) => nomeDoValor(c.atributo, v, cursos)))}`)
  return partes.length === 0 ? 'Sem condição ainda' : `Se ${partes.join(' e ')}`
}

export const fraseDoCaminho = (cs: Caminhos, id: string, cursos: Curso[]) =>
  ehPadrao(cs, id) ? PadraoDoFluxo : fraseDasCondicoes(cs.find((c) => c.id === id)?.condicoes ?? [], cursos)

export const frasesDosCaminhos = (cs: Caminhos, cursos: Curso[]) => cs.map((c) => fraseDoCaminho(cs, c.id, cursos))

const chaveDasCondicoes = (c: CaminhoEditavel) =>
  JSON.stringify([...c.condicoes].map((x) => [x.atributo, [...x.valores].sort()]).sort((a, b) => String(a[0]).localeCompare(String(b[0]))))

export function caminhosRepetidos(cs: Caminhos): Record<string, number> {
  const vistos = new Map<string, number>()
  const repetidos: Record<string, number> = {}
  cs.slice(0, -1).forEach((c, i) => {
    if (c.condicoes.length === 0 || c.condicoes.some((x) => x.valores.length === 0)) return
    const chave = chaveDasCondicoes(c)
    const primeiro = vistos.get(chave)
    if (primeiro === undefined) vistos.set(chave, i + 1)
    else repetidos[c.id] = primeiro
  })
  return repetidos
}

export const AvisoDoPulo: Record<Destino, string> = {
  SETOR: 'Pulada se o setor estiver inativo',
  COORDENACAO_CURSO: 'Pulada se o curso não tiver coordenação',
  LIDERANCA_SEMESTRE: 'Pulada se a turma não tiver liderança ou se for atendimento direto',
}

export function avisoDeAtributoVazio(c: CaminhoEditavel): string[] {
  return [
    c.condicoes.some((x) => x.atributo === 'TURNO') ? 'Matrículas sem turno não entram neste caminho' : '',
    c.condicoes.some((x) => x.atributo === 'MODALIDADE') ? 'Matrículas sem modalidade não entram neste caminho' : '',
  ].filter(Boolean)
}

export function errosDoCaminho(cs: Caminhos, c: CaminhoEditavel): string[] {
  if (ehPadrao(cs, c.id)) return []
  const semCondicao = c.condicoes.length === 0 ? ['Adicione ao menos uma condição.'] : []
  const semValor = c.condicoes.filter((x) => x.valores.length === 0).map((x) => `Marque ao menos um valor em ${RotulosDosAtributos[x.atributo].toLowerCase()}.`)
  return [...semCondicao, ...semValor]
}

export const caminhosValidos = (cs: Caminhos) => cs.length >= 1 && cs.length <= MaximoDeCaminhos && cs.every((c) => errosDoCaminho(cs, c).length === 0)

const etapaParaApi = (e: EtapaEditavel, ultima: boolean) => ({
  destino: e.destino,
  setorId: e.destino === 'SETOR' && e.setorId !== '' ? Number(e.setorId) : null,
  prazoHoras: ultima || e.prazoHoras === '' ? null : Number(e.prazoHoras),
})

export const paraApi = (cs: Caminhos) => ({
  caminhos: cs.map((c, i) => ({
    condicoes: i === cs.length - 1 ? [] : c.condicoes.map((x) => ({ atributo: x.atributo, valores: x.valores })),
    etapas: c.etapas.map((e, j) => etapaParaApi(e, j === c.etapas.length - 1)),
  })),
})
