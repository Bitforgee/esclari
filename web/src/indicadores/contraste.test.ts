import { readFileSync, readdirSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { MisturasDoMapa } from './MapaDeCalor'

type Lab = [number, number, number]

const css = readFileSync('src/index.css', 'utf8')
const bloco = (seletor: string) => {
  const inicio = css.search(new RegExp(`^${seletor.replace('.', '\\.')} \\{`, 'm'))
  return css.slice(inicio, css.indexOf('\n}', inicio))
}
const declaracoes = (texto: string) => new Map([...texto.matchAll(/^\s*(--[\w-]+):\s*(.+);\s*$/gm)].map((m) => [m[1], m[2]]))
const blocos = { claro: declaracoes(bloco(':root')), escuro: declaracoes(bloco('.dark')), preto: declaracoes(bloco('.black')) }

const tema = (nome: 'claro' | 'escuro' | 'preto') => (token: string) =>
  (nome === 'preto' ? blocos.preto.get(token) ?? blocos.escuro.get(token) : nome === 'escuro' ? blocos.escuro.get(token) : undefined) ?? blocos.claro.get(token)!

function dividir(texto: string) {
  const partes: string[] = []
  let nivel = 0
  let atual = ''
  for (const c of texto) {
    if (c === ',' && nivel === 0) (partes.push(atual.trim()), (atual = ''))
    else ((nivel += c === '(' ? 1 : c === ')' ? -1 : 0), (atual += c))
  }
  return [...partes, atual.trim()]
}

function oklchParaLab(l: number, c: number, h: number): Lab {
  const r = (h * Math.PI) / 180
  return [l, c * Math.cos(r), c * Math.sin(r)]
}

function ler(valor: string, marca: Lab): Lab {
  const v = valor.trim()
  const dentro = v.slice(v.indexOf('(') + 1, v.lastIndexOf(')'))
  if (/^oklch\s*\(/.test(v)) {
    const [l, c, h] = dentro.split(/\s+/).map((x) => (x === 'none' ? 0 : Number(x)))
    return oklchParaLab(l, c, h)
  }
  if (v.startsWith('var(')) {
    const [, ...resto] = dividir(dentro)
    return resto.length ? ler(resto.join(','), marca) : marca
  }
  const [, a, b] = dividir(dentro)
  const [cor, pct] = [a.replace(/\s+[\d.]+%$/, ''), Number(a.match(/([\d.]+)%$/)![1]) / 100]
  const [x, y] = [ler(cor, marca), ler(b, marca)]
  return [0, 1, 2].map((i) => x[i] * pct + y[i] * (1 - pct)) as Lab
}

function luminancia([L, a, b]: Lab) {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3
  const lin = [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s]
  const [r, g, bl] = lin.map((x) => Math.min(1, Math.max(0, x)))
  return 0.2126 * r + 0.7152 * g + 0.0722 * bl
}

const contraste = (a: Lab, b: Lab) => {
  const [x, y] = [luminancia(a), luminancia(b)].sort((p, q) => q - p)
  return (x + 0.05) / (y + 0.05)
}

const marcaPadrao = oklchParaLab(0.45, 0.15, 262)
const marcaNoLimite = oklchParaLab(0.58, 0.14, 245)

const cenarios = [
  { nome: 'claro', tema: tema('claro'), marca: marcaPadrao },
  { nome: 'escuro', tema: tema('escuro'), marca: marcaPadrao },
  { nome: 'preto', tema: tema('preto'), marca: marcaPadrao },
  { nome: 'claro com marca no limite', tema: tema('claro'), marca: marcaNoLimite },
]

const Fundos = ['--background', '--card']
const Series = ['--grafico-1', '--grafico-2', '--grafico-3', '--grafico-4']
const Textos = ['--foreground', '--muted-foreground']

const misturar = (a: Lab, b: Lab, parteDeA: number) => [0, 1, 2].map((i) => a[i] * parteDeA + b[i] * (1 - parteDeA)) as Lab

describe('contraste dos gráficos', () => {
  it('séries com 3:1 e texto com 4,5:1 contra o fundo e o cartão, em todos os temas', () => {
    expect(cenarios).toHaveLength(4)
    for (const { nome, tema: valor, marca } of cenarios)
      for (const fundo of Fundos) {
        const base = ler(valor(fundo), marca)
        for (const token of Series) expect(contraste(ler(valor(token), marca), base), `${nome} ${token} sobre ${fundo}`).toBeGreaterThanOrEqual(3)
        for (const token of Textos) expect(contraste(ler(valor(token), marca), base), `${nome} ${token} sobre ${fundo}`).toBeGreaterThanOrEqual(4.5)
      }
  })

  it('prazos usam só os tokens testados, e a marca da meta fica no contraste de texto', () => {
    const fonte = readFileSync('src/indicadores/Prazos.tsx', 'utf8')
    const tokens = [...new Set([...fonte.matchAll(/var\((--[\w-]+)\)/g)].map((m) => m[1]))]
    expect(tokens.sort()).toEqual(['--card', '--foreground', '--grafico-1', '--grafico-2'])
    for (const { nome, tema: valor, marca } of cenarios)
      for (const fundo of Fundos) {
        const base = ler(valor(fundo), marca)
        for (const token of ['--grafico-1', '--grafico-2']) expect(contraste(ler(valor(token), marca), base), `${nome} ${token} sobre ${fundo}`).toBeGreaterThanOrEqual(3)
        expect(contraste(ler(valor('--foreground'), marca), base), `${nome} meta sobre ${fundo}`).toBeGreaterThanOrEqual(4.5)
      }
  })

  it('tons de cinza distintos', () => {
    for (const nome of ['claro', 'escuro'] as const) {
      const luz = Series.map((t) => ler(tema(nome)(t), marcaPadrao)[0] * 100).sort((a, b) => a - b)
      for (let i = 1; i < luz.length; i++) expect(luz[i] - luz[i - 1], `${nome} ${luz.join(' ')}`).toBeGreaterThanOrEqual(10)
    }
  })

  it('os cinco níveis do mapa de calor têm luminosidade em ordem, com 0,04 entre vizinhos, nos temas claro, escuro e preto', () => {
    expect(MisturasDoMapa).toEqual([45, 65, 85, 100])
    for (const { nome, tema: valor, marca } of cenarios.slice(0, 3)) {
      const [vazio, serie, cartao] = [valor('--muted'), valor('--grafico-1'), valor('--card')].map((v) => ler(v, marca))
      const niveis = [vazio, ...MisturasDoMapa.map((p) => misturar(serie, cartao, p / 100))].map(luminancia)
      const passos = niveis.slice(1).map((l, i) => l - niveis[i])
      const sinal = Math.sign(passos[passos.length - 1])
      for (const [i, passo] of passos.entries()) {
        expect(Math.sign(passo), `${nome} nível ${i} → ${i + 1}: ${niveis.map((n) => n.toFixed(3)).join(' ')}`).toBe(sinal)
        expect(Math.abs(passo), `${nome} nível ${i} → ${i + 1}: ${niveis.map((n) => n.toFixed(3)).join(' ')}`).toBeGreaterThanOrEqual(0.04)
      }
    }
  })

  it('nenhum arquivo da tela usa pizza, rosca ou medidor', () => {
    const arquivos = readdirSync('src/indicadores').filter((a) => /\.tsx?$/.test(a) && !/\.test\./.test(a))
    expect(arquivos.length).toBeGreaterThan(10)
    for (const arquivo of arquivos) expect(readFileSync(`src/indicadores/${arquivo}`, 'utf8'), arquivo).not.toMatch(/pizza|rosca|donut|medidor|gauge|conic-gradient|<PieChart|arc\(/i)
  })
})
