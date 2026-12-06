import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router'
import { useGravacao, useLeituras } from '../../acao'
import { gravar } from '../../api'
import { useFocoNoPrimeiroErro } from '../../Campo'
import { Editor, useSujo } from '../../Editor'
import { useEditarNaUrl } from '../../urlDaTela'
import { ErroDe, errosDeCampo } from '../../ErroDe'
import { NativeSelect } from '../../ui/native-select'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../../ui/tabs'
import type { Fluxo } from '../comum'
import type { Aba, Listas } from '../LinhasDosCadastros'
import { CamposComErro, CamposDaAba, type Ficha } from './FormulariosDeCadastro'
import { PainelDaAba, Titulos } from './PainelDaAba'

export { vazioDaAba } from './PainelDaAba'

const Salvares: Record<Aba, string> = { setores: 'Salvar setor', categorias: 'Salvar categoria', cursos: 'Salvar curso', fluxos: 'Salvar fluxo', prontas: 'Salvar resposta pronta' }

const Rotas: Record<Aba, string> = { setores: 'setores', categorias: 'categorias', cursos: 'cursos', fluxos: 'fluxos', prontas: 'respostas-prontas' }
const Novos: Record<Aba, Ficha> = {
  setores: { nome: '', ativo: true, lideranca: false, cursoId: '', semestre: '' },
  categorias: { nome: '', ativa: true, descricao: '', exemplos: '' },
  cursos: { nome: '', setorCoordenacaoId: '' },
  fluxos: { categoriaId: '' },
  prontas: { setorId: '', titulo: '', texto: '' },
}
const valorNaFicha = (k: string, v: unknown) => (v === null ? '' : k === 'exemplos' && Array.isArray(v) ? v.join('\n') : v)
const ficha = (x: object): Ficha => Object.fromEntries(Object.entries(x).map(([k, v]) => [k, valorNaFicha(k, v)]))
const linhasPreenchidas = (texto = '') => texto.split('\n').map((l) => l.trim()).filter(Boolean)
const num = (v: string | number) => (v === '' ? null : Number(v))

const Corpos: Record<Aba, (r: Ficha) => unknown> = {
  setores: (r) => ({ nome: r.nome, ativo: r.ativo, ...(r.lideranca ? { cursoId: num(r.cursoId), semestre: num(r.semestre) } : {}) }),
  categorias: (r) => ({ nome: r.nome, ativa: r.ativa, descricao: r.descricao || null, exemplos: linhasPreenchidas(r.exemplos) }),
  cursos: (r) => ({ nome: r.nome, setorCoordenacaoId: num(r.setorCoordenacaoId) }),
  fluxos: (r) => ({ categoriaId: num(r.categoriaId) }),
  prontas: (r) => ({ setorId: num(r.setorId), titulo: r.titulo, texto: r.texto }),
}

const tituloDaJanela = (aba: Aba, f?: Ficha) => `${f?.id ? 'Editar' : 'Novo'}: ${Titulos[aba]}`

function Navegacao({ abas, dados }: { abas: Aba[]; dados?: Listas }) {
  return (
    <TabsList className="hidden h-auto w-56 shrink-0 flex-col items-stretch gap-0.5 self-start bg-transparent p-0 @4xl/main:flex">
      {abas.map((k) => (
        <TabsTrigger key={k} value={k} className="h-9 flex-none justify-between px-3 data-[state=active]:bg-accent data-[state=active]:shadow-none">
          {Titulos[k]}
          <span aria-hidden="true" className="text-xs text-muted-foreground tabular-nums">
            {dados?.[k].length}
          </span>
        </TabsTrigger>
      ))}
    </TabsList>
  )
}

export function Cadastros() {
  const { dados, erro, recarregar } = useLeituras<Listas>({
    setores: '/api/admin/setores',
    categorias: '/api/admin/categorias',
    cursos: '/api/admin/cursos',
    fluxos: '/api/admin/fluxos',
    prontas: '/api/admin/respostas-prontas',
  })
  const [params, setParams] = useSearchParams()
  const { slug } = useParams()
  const navegar = useNavigate()
  const local = useLocation()
  const pedida = params.get('aba') as Aba | null
  const aba: Aba = pedida && pedida in Titulos ? pedida : 'setores'
  const setAba = (k: Aba) => setParams(k === 'setores' ? {} : { aba: k }, { replace: true })
  const achar = (id: number) => (aba === 'fluxos' ? undefined : (dados?.[aba] as { id: number }[] | undefined)?.filter((x) => x.id === id).map(ficha)[0])
  const { editando, setEditando, abrir, fechar } = useEditarNaUrl(achar, Novos[aba], !!dados)
  const sujo = useSujo(editando)
  const acao = useGravacao(recarregar)
  useFocoNoPrimeiroErro(acao.error)
  const Campos = CamposDaAba[aba]
  const abas = Object.keys(Titulos) as Aba[]

  function salvar() {
    const { id, ...resto } = editando!
    acao.mutate({ chamar: () => gravar(`/api/admin/${Rotas[aba]}`, id, Corpos[aba](resto)), aviso: 'Cadastro salvo.', depois: fechar })
  }
  const editar = (x: object) => (aba === 'fluxos' ? navegar(`/${slug}/cadastros/fluxos/${(x as Fluxo).id}`, { state: { voltarPara: local.search } }) : abrir(ficha(x)))

  return (
    <div className="flex flex-col gap-2">
      <ErroDe erro={erro} oque="os cadastros" tentar={recarregar} />
      <Tabs orientation="vertical" value={aba} onValueChange={(k) => setAba(k as Aba)} className="gap-4 @4xl/main:flex-row @4xl/main:gap-8">
        <div className="@4xl/main:hidden">
          <NativeSelect aria-label="Cadastro" className="w-full min-w-0" value={aba} onChange={(e) => setAba(e.target.value as Aba)}>
          {abas.map((k) => (
            <option key={k} value={k}>
              {Titulos[k]}
            </option>
          ))}
        </NativeSelect>
        </div>
        <Navegacao abas={abas} dados={dados} />
        {abas.map((k) => (
          <TabsContent key={k} value={k} className="flex min-w-0 flex-1 flex-col gap-4">
            <PainelDaAba aba={k} dados={dados} erro={erro} novo={() => abrir({ ...Novos[k] })} editar={editar} />
          </TabsContent>
        ))}
      </Tabs>

      <Editor sujo={sujo} titulo={tituloDaJanela(aba, editando)} aberto={!!editando} fechar={fechar} salvar={salvar} pendente={acao.isPending} alerta={<ErroDe erro={acao.error} campos={CamposComErro} />} botao={Salvares[aba]}>
        {editando && <Campos editando={editando} setEditando={setEditando} dados={dados} erros={errosDeCampo(acao.error)} />}
      </Editor>
    </div>
  )
}