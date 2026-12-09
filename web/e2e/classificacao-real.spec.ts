import { createServer, type Server } from 'node:http'
import { expect, test, type APIRequestContext, type APIResponse, type Browser, type BrowserContext } from './teste'

const slug = process.env.E2E_INSTITUICAO ?? 'e2e'
const adminCpf = process.env.E2E_ADMIN_CPF ?? '123.456.789-09'
const adminEmail = process.env.E2E_ADMIN_EMAIL ?? 'admin@e2e.esclari'
const mailpit = process.env.E2E_MAILPIT ?? 'http://localhost:8025'
const portaDoModelo = Number(process.env.E2E_LLM_PORTA ?? 8090)
const senhaAdmin = 'admin-e2e-fluxos-1'
const senha = 'pessoa-e2e-classificacao-1'

function cpfValido(semente: number) {
  const d = String(semente).padStart(9, '0').slice(-9).split('').map(Number)
  if (d.every((x) => x === d[0])) d[8] = (d[8] + 1) % 10
  for (const n of [9, 10]) {
    const soma = d.reduce((s, x, i) => s + x * (n + 1 - i), 0)
    d.push(((soma * 10) % 11) % 10)
  }
  return d.join('')
}

test.describe.configure({ timeout: 360_000, mode: 'serial' })
const instantes: number[] = []
const dormir = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))
async function limitado(chamar: () => Promise<APIResponse>) {
  for (let tentativa = 0; tentativa < 3; tentativa++) {
    while (instantes.filter((t) => Date.now() - t < 62_000).length >= 5) await dormir(2_000)
    instantes.push(Date.now())
    const r = await chamar()
    if (r.status() !== 429) return r
    await dormir(62_000)
  }
  throw new Error('o limitador de autenticação não liberou')
}

async function tokenDoEmail(request: APIRequestContext, para: string) {
  for (let i = 0; i < 40; i++) {
    const lista = await (await request.get(`${mailpit}/api/v1/search`, { params: { query: `to:${para}` } })).json()
    for (const m of lista.messages ?? []) {
      const corpo = (await (await request.get(`${mailpit}/api/v1/message/${m.ID}`)).json()).Text as string
      const achado = corpo.match(/definir-senha\?token=(\S+)/)
      if (achado) {
        await request.delete(`${mailpit}/api/v1/messages`, { data: { IDs: [m.ID] } })
        return achado[1]
      }
    }
    await dormir(500)
  }
  throw new Error(`nenhum e-mail de primeiro acesso para ${para}`)
}

async function primeiroAcesso(request: APIRequestContext, cpf: string, email: string, nova: string) {
  expect((await limitado(() => request.post('/api/auth/primeiro-acesso', { data: { instituicao: slug, cpf } }))).status()).toBe(202)
  const token = await tokenDoEmail(request, email)
  const definida = await limitado(() => request.post('/api/auth/definir-senha', { data: { token, novaSenha: nova } }))
  expect(definida.ok(), await definida.text()).toBeTruthy()
}

async function pessoa(playwright: { request: { newContext: (o: { baseURL?: string }) => Promise<APIRequestContext> } }, baseURL: string | undefined, cpf: string, email: string, nova: string) {
  const contexto = await playwright.request.newContext({ baseURL })
  await primeiroAcesso(contexto, cpf, email, nova)
  expect((await limitado(() => contexto.post('/api/auth/login', { data: { instituicao: slug, cpf, senha: nova } }))).status()).toBe(200)
  return contexto
}

let alternativasDoModelo: number[] = []
let sugeridaDoModelo = 0
let servidor: Server
const vetor = Array.from({ length: 1536 }, (_, i) => (i === 0 ? 1 : 0))
function subirModeloFalso() {
  servidor = createServer((req, res) => {
    let corpo = ''
    req.on('data', (c) => (corpo += c))
    req.on('end', () => {
      res.setHeader('Content-Type', 'application/json')
      if (req.url?.endsWith('/embeddings')) {
        const entradas = (JSON.parse(corpo).input as string[]) ?? []
        res.end(JSON.stringify({ data: entradas.map((_, index) => ({ index, embedding: vetor })), usage: { prompt_tokens: 10, total_tokens: 10 } }))
        return
      }
      const saida = { tipo: 'pergunta', texto: 'Pode detalhar a sua dúvida?', categoriaId: sugeridaDoModelo, alternativas: alternativasDoModelo, resumo: 'Aluna pergunta sobre a mensalidade e o trancamento.' }
      res.end(JSON.stringify({ choices: [{ message: { role: 'assistant', content: JSON.stringify(saida) } }], usage: { prompt_tokens: 100, completion_tokens: 20, prompt_cache_hit_tokens: 0, prompt_cache_miss_tokens: 100 } }))
    })
  })
  return new Promise<void>((pronto) => servidor.listen(portaDoModelo, '0.0.0.0', pronto))
}

let admin: APIRequestContext
let aluno: APIRequestContext
let atendente: APIRequestContext
let rodada: number
let nomeDoFinanceiro: string
let nomeDoSetor: string
let nomeDoAluno: string
let idDoFinanceiro: number
let numero: string

const criado = async (r: APIResponse) => {
  expect(r.status(), await r.text()).toBe(201)
  return (await r.json()).id as number
}

const chamadosDeOrigemAluno = async (quem: APIRequestContext) => {
  const dia = (deslocamento: number) => new Date(Date.now() + deslocamento * 86_400_000).toISOString().slice(0, 10)
  const resposta = await quem.get(`/api/indicadores?de=${dia(-1)}&ate=${dia(1)}`)
  expect(resposta.status(), await resposta.text()).toBe(200)
  const corpo = await resposta.json()
  const origem = (corpo.classificacaoNaAbertura.porOrigem as { origem: string; chamados: number }[]).find((o) => o.origem === 'ALUNO')
  return origem!.chamados
}

test.beforeAll(async ({ playwright, baseURL }) => {
  test.setTimeout(420_000)
  await subirModeloFalso()
  rodada = Date.now()
  ;[nomeDoFinanceiro, nomeDoSetor, nomeDoAluno] = [`Financeiro ${rodada}`, `Setor financeiro ${rodada}`, `Aluna Classificação ${rodada}`]
  const [atendenteCpf, alunoCpf] = [cpfValido(rodada + 4), cpfValido(rodada + 5)]

  admin = await playwright.request.newContext({ baseURL })
  const entrar = () => limitado(() => admin.post('/api/auth/login', { data: { instituicao: slug, cpf: adminCpf, senha: senhaAdmin } }))
  if ((await entrar()).status() !== 200) {
    await primeiroAcesso(admin, adminCpf, adminEmail, senhaAdmin)
    expect((await entrar()).status()).toBe(200)
  }
  const setorDoCurso = await criado(await admin.post('/api/admin/setores', { data: { nome: `Coordenação ${rodada}` } }))
  const nomeDoCurso = `Curso ${rodada}`
  await criado(await admin.post('/api/admin/cursos', { data: { nome: nomeDoCurso, setorCoordenacaoId: setorDoCurso } }))
  const setor = await criado(await admin.post('/api/admin/setores', { data: { nome: nomeDoSetor } }))
  idDoFinanceiro = await criado(await admin.post('/api/admin/categorias', { data: { nome: nomeDoFinanceiro, ativa: true } }))
  sugeridaDoModelo = await criado(await admin.post('/api/admin/categorias', { data: { nome: `Trancamento ${rodada}`, ativa: true } }))
  const matricula = await criado(await admin.post('/api/admin/categorias', { data: { nome: `Matrícula ${rodada}`, ativa: true } }))
  alternativasDoModelo = [idDoFinanceiro, matricula]

  const fluxo = await criado(await admin.post('/api/admin/fluxos', { data: { categoriaId: idDoFinanceiro } }))
  const salvo = await admin.put(`/api/admin/fluxos/${fluxo}/rascunho`, { data: { caminhos: [{ condicoes: [], etapas: [{ destino: 'SETOR', setorId: setor }] }] } })
  expect(salvo.ok(), await salvo.text()).toBeTruthy()
  const publicado = await admin.post(`/api/admin/fluxos/${fluxo}/publicar`)
  expect(publicado.ok(), await publicado.text()).toBeTruthy()

  const emails = { atendente: `atendente.${rodada}@e2e.esclari`, aluno: `aluna.c.${rodada}@e2e.esclari` }
  const { tipos } = await (await admin.get('/api/admin/tipos')).json()
  const tipoAtendente = tipos.find((t: { sistema: string | null }) => t.sistema === 'ATENDENTE')
  await criado(await admin.post('/api/admin/usuarios', { data: { cpf: atendenteCpf, nome: `Atendente ${rodada}`, email: emails.atendente, tipoId: tipoAtendente.id, setores: [setor] } }))
  const csv = `cpf;nome;email;matricula;curso;semestre;situacao;turno;modalidade\n${alunoCpf};${nomeDoAluno};${emails.aluno};C${rodada};${nomeDoCurso};3;ATIVA; noturno ;\n`
  const importado = await admin.post('/api/admin/matriculas/importacao', { multipart: { arquivo: { name: 'm.csv', mimeType: 'text/csv', buffer: Buffer.from(csv) } } })
  expect(importado.status(), await importado.text()).toBe(200)

  atendente = await pessoa(playwright, baseURL, atendenteCpf, emails.atendente, senha)
  aluno = await pessoa(playwright, baseURL, alunoCpf, emails.aluno, senha)
})

test.afterAll(async () => {
  await Promise.all([admin, aluno, atendente].map((c) => c?.dispose()))
  await new Promise((pronto) => (servidor ? servidor.close(pronto) : pronto(null)))
})

const comSessao = async (browser: Browser, baseURL: string | undefined, quem: APIRequestContext): Promise<BrowserContext> =>
  browser.newContext({ baseURL, storageState: await quem.storageState() })

let antes = 0

test('o gestor descreve a categoria Financeiro e a descrição fica gravada', async ({ browser, baseURL }) => {
  antes = await chamadosDeOrigemAluno(admin)
  const contexto = await comSessao(browser, baseURL, admin)
  const page = await contexto.newPage()
  await page.goto(`/${slug}/cadastros`)
  await page.getByRole('tab', { name: 'Categorias' }).click()
  await expect(page.getByRole('tabpanel', { name: 'Categorias' }).getByRole('row').filter({ hasText: nomeDoFinanceiro })).toContainText('Sem descrição')

  await page.getByRole('button', { name: nomeDoFinanceiro, exact: true }).click()
  const dialogo = page.getByRole('dialog')
  await dialogo.getByLabel('Descrição (opcional)').fill('Mensalidade, boleto, bolsa e negociação de dívidas.')
  await dialogo.getByLabel('Exemplos de pedidos').fill('segunda via do boleto\n\nquero negociar minha mensalidade\n')
  await dialogo.getByRole('button', { name: 'Salvar categoria' }).click()
  await expect(dialogo).toHaveCount(0)

  const gravada = (await (await admin.get('/api/admin/categorias')).json()).find((c: { id: number }) => c.id === idDoFinanceiro)
  expect(gravada.descricao).toBe('Mensalidade, boleto, bolsa e negociação de dívidas.')
  expect(gravada.exemplos).toEqual(['segunda via do boleto', 'quero negociar minha mensalidade'])
  await expect(page.getByRole('tabpanel', { name: 'Categorias' }).getByRole('row').filter({ hasText: nomeDoFinanceiro })).not.toContainText('Sem descrição')
  await contexto.close()
})

test('o aluno em dúvida escolhe Financeiro e o chamado vai para a fila do setor', async ({ browser, baseURL }) => {
  const contexto = await browser.newContext({ baseURL, storageState: await aluno.storageState(), hasTouch: true })
  const page = await contexto.newPage()
  await page.goto(`/${slug}/assistente`)
  await page.getByLabel('Mensagem').fill('tenho um problema com a mensalidade e o trancamento')
  await page.getByRole('button', { name: /Enviar/ }).click()
  await expect(page.getByText('Pode detalhar a sua dúvida?')).toBeVisible()

  await page.getByRole('button', { name: /Falar com atendente/ }).click()
  const dialogo = page.getByRole('dialog')
  await expect(dialogo.getByText('Sobre o que é seu pedido?')).toBeVisible()
  await expect(dialogo.getByRole('radio')).toHaveCount(4)
  await expect(dialogo.getByRole('radio', { checked: true })).toHaveCount(0)
  await expect(dialogo.getByRole('radio', { name: 'Outro assunto' })).toBeVisible()
  const confirmar = dialogo.getByRole('button', { name: 'Falar com atendente' })
  await expect(confirmar).toBeDisabled()

  for (const tela of [{ width: 360, height: 780 }, { width: 844, height: 390 }]) {
    await page.setViewportSize(tela)
    const alturas = await dialogo.getByRole('radio').evaluateAll((radios) => radios.map((r) => r.closest('label')!.getBoundingClientRect().height))
    expect(alturas, `${tela.width}x${tela.height}`).toHaveLength(4)
    for (const altura of alturas) expect(altura).toBeGreaterThanOrEqual(44)
    await confirmar.scrollIntoViewIfNeeded()
    const caixa = (await confirmar.boundingBox())!
    expect(caixa.y).toBeGreaterThanOrEqual(0)
    expect(caixa.y + caixa.height).toBeLessThanOrEqual(tela.height)
    if (process.env.E2E_CAPTURAS) await page.screenshot({ path: `${process.env.E2E_CAPTURAS}/dialogo-${tela.width}x${tela.height}.png` })
    console.log(`alturas dos rótulos a ${tela.width}x${tela.height}: ${alturas.join(', ')}`)
  }

  await dialogo.getByText(nomeDoFinanceiro, { exact: true }).tap()
  await expect(dialogo.getByRole('radio', { name: nomeDoFinanceiro })).toBeChecked()
  await expect(confirmar).toBeEnabled()
  await confirmar.tap()

  await expect.poll(async () => (await (await aluno.get('/api/chamados')).json()).length).toBe(1)
  numero = (await (await aluno.get('/api/chamados')).json())[0].numero
  expect(numero).toMatch(/^ESC-\d+$/)
  await expect(page.getByText(numero).first()).toBeVisible()
  await contexto.close()
})

test('o chamado está na fila do setor financeiro e a origem Aluno conta mais um', async ({ browser, baseURL }) => {
  const fila = await (await atendente.get('/api/chamados?escopo=fila')).json()
  const linha = fila.find((c: { numero: string }) => c.numero === numero)
  expect(linha, JSON.stringify(fila)).toBeTruthy()
  expect(linha.categoria).toBe(nomeDoFinanceiro)

  const contexto = await comSessao(browser, baseURL, atendente)
  const page = await contexto.newPage()
  await page.goto(`/${slug}/chamados/${numero}`)
  await expect(page.getByText(nomeDoAluno)).toBeVisible()
  await contexto.close()

  expect(await chamadosDeOrigemAluno(admin)).toBe(antes + 1)
  const painel = await comSessao(browser, baseURL, admin)
  const tela = await painel.newPage()
  await tela.goto(`/${slug}/indicadores?aba=equipe`)
  await expect(tela.getByText('Categoria certa na abertura', { exact: true })).toBeVisible()
  await expect(tela.getByRole('region', { name: 'Categoria mantida, por origem' }).getByText(new RegExp(`^Aluno · ${antes + 1} chamados?$`))).toBeVisible()
  await painel.close()
})
