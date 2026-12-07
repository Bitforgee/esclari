import { describe, expect, it } from 'vitest'
import type { Curso, VersaoDoFluxo } from '../comum'
import {
  acrescentarCaminho,
  acrescentarCondicao,
  acrescentarEtapa,
  atributosLivres,
  avisoDeAtributoVazio,
  cadeiaDoCaminho,
  caminhosRepetidos,
  caminhosValidos,
  deVersao,
  errosDoCaminho,
  fraseDasCondicoes,
  MaximoDeCaminhos,
  MaximoDeEtapas,
  moverCaminho,
  moverEtapa,
  mudarEtapa,
  mudarValores,
  paraApi,
  prazoInvalido,
  removerCaminho,
  removerCondicao,
  removerEtapa,
  type Caminhos,
} from './caminhos'

const cursos: Curso[] = [
  { id: 4, nome: 'Direito', setorCoordenacaoId: null },
  { id: 5, nome: 'ADS', setorCoordenacaoId: null },
]
const etapa = (destino: 'SETOR' | 'COORDENACAO_CURSO' | 'LIDERANCA_SEMESTRE', setorId: number | null = null, prazoHoras: number | null = null) => ({ destino, setorId, prazoHoras })
const versao: VersaoDoFluxo = {
  numero: 1,
  caminhos: [
    { padrao: false, condicoes: [{ atributo: 'CURSO', valores: ['4'] }, { atributo: 'TURNO', valores: ['NOTURNO'] }], etapas: [etapa('SETOR', 2, 24), etapa('COORDENACAO_CURSO')] },
    { padrao: false, condicoes: [{ atributo: 'SEMESTRE', valores: ['3', '4'] }], etapas: [etapa('LIDERANCA_SEMESTRE'), etapa('COORDENACAO_CURSO')] },
    { padrao: true, condicoes: [], etapas: [etapa('SETOR', 2)] },
  ],
}
const modelo = () => deVersao(versao)
const ids = (cs: Caminhos) => cs.map((c) => c.id)

describe('deVersao', () => {
  it('sem versão nasce um caminho padrão com uma etapa de setor em branco', () => {
    const cs = deVersao(null)

    expect(cs).toHaveLength(1)
    expect(cs[0].condicoes).toEqual([])
    expect(cs[0].etapas.map((e) => [e.destino, e.setorId, e.prazoHoras])).toEqual([['SETOR', '', '']])
  })

  it('lê as condições e as etapas de cada caminho, com o padrão por último', () => {
    const cs = modelo()

    expect(cs.map((c) => c.condicoes.map((x) => x.atributo))).toEqual([['CURSO', 'TURNO'], ['SEMESTRE'], []])
    expect(cs[0].etapas.map((e) => [e.setorId, e.prazoHoras])).toEqual([['2', '24'], ['', '']])
  })
})

describe('caminhos', () => {
  it('acrescentar entra antes do padrão e, com 10, não entra', () => {
    const cs = modelo()

    const mais = acrescentarCaminho(cs)

    expect(mais).toHaveLength(4)
    expect(mais[3].id).toBe(cs[2].id)
    expect(mais[2].condicoes).toEqual([])
    let cheio = mais
    while (cheio.length < MaximoDeCaminhos) cheio = acrescentarCaminho(cheio)
    expect(cheio).toHaveLength(10)
    expect(acrescentarCaminho(cheio)).toBe(cheio)
  })

  it('mover troca a ordem, mas o padrão não se move nem é ultrapassado', () => {
    const cs = modelo()

    expect(ids(moverCaminho(cs, cs[1].id, -1))).toEqual([cs[1].id, cs[0].id, cs[2].id])
    expect(moverCaminho(cs, cs[2].id, -1)).toBe(cs)
    expect(moverCaminho(cs, cs[1].id, 1)).toBe(cs)
    expect(moverCaminho(cs, cs[0].id, -1)).toBe(cs)
  })

  it('remover tira o caminho, mas o padrão não sai', () => {
    const cs = modelo()

    expect(ids(removerCaminho(cs, cs[0].id))).toEqual([cs[1].id, cs[2].id])
    expect(removerCaminho(cs, cs[2].id)).toBe(cs)
  })
})

describe('condições', () => {
  it('só se oferecem os atributos que o caminho ainda não usa', () => {
    const cs = modelo()

    expect(atributosLivres(cs[0])).toEqual(['SEMESTRE', 'MODALIDADE'])
    expect(atributosLivres(cs[2])).toEqual(['CURSO', 'SEMESTRE', 'TURNO', 'MODALIDADE'])
  })

  it('acrescentar uma condição nova nasce sem valor, e repetida é ignorada', () => {
    const cs = modelo()

    const com = acrescentarCondicao(cs, cs[0].id, 'MODALIDADE')

    expect(com[0].condicoes.at(-1)).toMatchObject({ atributo: 'MODALIDADE', valores: [] })
    expect(acrescentarCondicao(com, cs[0].id, 'MODALIDADE')[0].condicoes).toHaveLength(3)
  })

  it('mudar os valores e remover a condição', () => {
    const cs = modelo()
    const turno = cs[0].condicoes[1]

    const mudado = mudarValores(cs, cs[0].id, turno.id, ['NOTURNO', 'INTEGRAL'])
    const sem = removerCondicao(mudado, cs[0].id, turno.id)

    expect(mudado[0].condicoes[1].valores).toEqual(['NOTURNO', 'INTEGRAL'])
    expect(sem[0].condicoes.map((x) => x.atributo)).toEqual(['CURSO'])
  })

  it('condição sem valor e caminho sem condição dão erro; o padrão nunca', () => {
    const cs = modelo()
    const semValor = mudarValores(cs, cs[1].id, cs[1].condicoes[0].id, [])

    expect(errosDoCaminho(semValor, semValor[1])).toEqual(['Marque ao menos um valor em semestre.'])
    expect(caminhosValidos(semValor)).toBe(false)
    const vazio = acrescentarCaminho(cs)
    expect(errosDoCaminho(vazio, vazio[2])).toEqual(['Adicione ao menos uma condição.'])
    expect(errosDoCaminho(vazio, vazio[3])).toEqual([])
    expect(caminhosValidos(cs)).toBe(true)
  })
})

describe('etapas', () => {
  it('acrescentar até 5, mover pelos botões e remover até sobrar uma', () => {
    const cs = modelo()
    const [primeira, segunda] = cs[0].etapas

    const mais = acrescentarEtapa(cs, cs[0].id)
    const trocado = moverEtapa(mais, cs[0].id, segunda.id, -1)
    let cheio = mais
    while (cheio[0].etapas.length < MaximoDeEtapas) cheio = acrescentarEtapa(cheio, cs[0].id)

    expect(mais[0].etapas).toHaveLength(3)
    expect(trocado[0].etapas.map((e) => e.id).slice(0, 2)).toEqual([segunda.id, primeira.id])
    expect(moverEtapa(mais, cs[0].id, primeira.id, -1)).toEqual(mais)
    expect(acrescentarEtapa(cheio, cs[0].id)).toEqual(cheio)
    const uma = removerEtapa(removerEtapa(mais, cs[0].id, primeira.id), cs[0].id, segunda.id)
    expect(uma[0].etapas).toHaveLength(1)
    expect(removerEtapa(uma, cs[0].id, uma[0].etapas[0].id)).toEqual(uma)
  })

  it('mudar uma etapa troca só os campos pedidos', () => {
    const cs = modelo()

    const mudado = mudarEtapa(cs, cs[2].id, cs[2].etapas[0].id, { prazoHoras: '12' })

    expect(mudado[2].etapas[0]).toMatchObject({ destino: 'SETOR', setorId: '2', prazoHoras: '12' })
  })
})

describe('frase das condições', () => {
  it('escreve atributo é valor, junta com "e" e os valores com "ou"', () => {
    const cs = modelo()

    expect(fraseDasCondicoes(cs[0].condicoes, cursos)).toBe('Se curso é Direito e turno é Noturno')
    expect(fraseDasCondicoes(cs[1].condicoes, cursos)).toBe('Se semestre é 3º ou 4º')
    expect(fraseDasCondicoes([{ atributo: 'MODALIDADE', valores: ['EAD', 'PRESENCIAL'] }, { atributo: 'CURSO', valores: ['4', '5'] }], cursos)).toBe('Se curso é Direito ou ADS e modalidade é EAD ou Presencial')
  })
})

describe('caminhos repetidos', () => {
  it('aponta o primeiro caminho com as mesmas condições, em qualquer ordem dos valores', () => {
    const cs = modelo()
    const repetido = mudarValores(cs, cs[0].id, cs[0].condicoes[0].id, ['4'])
    const dois = acrescentarCaminho(acrescentarCaminho(repetido))
    const a = acrescentarCondicao(dois, dois[2].id, 'SEMESTRE')
    const b = mudarValores(a, dois[2].id, a[2].condicoes[0].id, ['4', '3'])
    const c = acrescentarCondicao(b, dois[3].id, 'SEMESTRE')
    const d = mudarValores(c, dois[3].id, c[3].condicoes[0].id, ['3', '4'])

    expect(caminhosRepetidos(d)).toEqual({ [dois[2].id]: 2, [dois[3].id]: 2 })
    expect(caminhosRepetidos(cs)).toEqual({})
  })

  it('caminho incompleto não conta como repetido', () => {
    const cs = acrescentarCaminho(acrescentarCaminho(modelo()))

    expect(caminhosRepetidos(cs)).toEqual({})
  })
})

describe('avisos', () => {
  it('turno e modalidade avisam que a matrícula sem o dado fica de fora', () => {
    const cs = modelo()

    expect(avisoDeAtributoVazio(cs[0])).toEqual(['Matrículas sem turno não entram neste caminho'])
    expect(avisoDeAtributoVazio(cs[1])).toEqual([])
    expect(avisoDeAtributoVazio(acrescentarCondicao(cs, cs[1].id, 'MODALIDADE')[1])).toEqual(['Matrículas sem modalidade não entram neste caminho'])
  })
})

describe('paraApi', () => {
  it('manda condições, o padrão sem condição e o prazo da última etapa vazio', () => {
    const corpo = paraApi(modelo())

    expect(corpo.caminhos).toHaveLength(3)
    expect(corpo.caminhos[0].condicoes).toEqual([{ atributo: 'CURSO', valores: ['4'] }, { atributo: 'TURNO', valores: ['NOTURNO'] }])
    expect(corpo.caminhos[0].etapas).toEqual([etapa('SETOR', 2, 24), etapa('COORDENACAO_CURSO')])
    expect(corpo.caminhos[2]).toEqual({ condicoes: [], etapas: [etapa('SETOR', 2)] })
  })

  it('o prazo digitado na última etapa não vai e setor só vale na etapa de setor', () => {
    const cs = modelo()
    const ultima = cs[0].etapas[1]
    const comPrazo = mudarEtapa(cs, cs[0].id, ultima.id, { prazoHoras: '30', setorId: '9' })

    expect(paraApi(comPrazo).caminhos[0].etapas[1]).toEqual(etapa('COORDENACAO_CURSO'))
  })
})

describe('cadeiaDoCaminho', () => {
  const setores = [{ id: 2, nome: 'Financeiro', ativo: true }]
  const caminhoCom = (...etapas: ReturnType<typeof etapa>[]) => deVersao({ numero: 1, caminhos: [{ padrao: true, condicoes: [], etapas }] })[0]

  it('junta as etapas com seta e mostra o prazo de cada etapa que tem prazo', () => {
    expect(cadeiaDoCaminho(caminhoCom(etapa('COORDENACAO_CURSO', null, 48), etapa('SETOR', 2)), setores)).toBe('Coordenação do curso · 48 h → Financeiro')
  })

  it('etapa sem prazo não leva " · N h" e a liderança aparece como Liderança da turma', () => {
    expect(cadeiaDoCaminho(caminhoCom(etapa('LIDERANCA_SEMESTRE'), etapa('COORDENACAO_CURSO')), setores)).toBe('Liderança da turma → Coordenação do curso')
  })

  it('setor sem escolha aparece como Escolha o setor', () => {
    expect(cadeiaDoCaminho(caminhoCom(etapa('SETOR', null, 24), etapa('COORDENACAO_CURSO')), setores)).toBe('Escolha o setor · 24 h → Coordenação do curso')
  })

  it('a última etapa não mostra prazo, porque ele não vai para o servidor', () => {
    expect(cadeiaDoCaminho(caminhoCom(etapa('COORDENACAO_CURSO'), etapa('SETOR', 2, 72)), setores)).toBe('Coordenação do curso → Financeiro')
  })
})

describe('prazoInvalido', () => {
  const com = (prazoHoras: string, personalizado?: boolean) => ({ id: 'e', destino: 'SETOR' as const, setorId: '', prazoHoras, personalizado })

  it.each([
    ['', undefined, false],
    ['24', undefined, false],
    ['1', undefined, false],
    ['720', undefined, false],
    ['0', undefined, true],
    ['721', undefined, true],
    ['1.5', undefined, true],
    ['', true, true],
    ['36', true, false],
  ])('prazo "%s" personalizado=%s inválido=%s', (prazo, personalizado, invalido) => {
    expect(prazoInvalido(com(prazo as string, personalizado as boolean | undefined))).toBe(invalido)
  })
})
