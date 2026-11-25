import { useMutation, useQuery } from '@tanstack/react-query'
import { BookText, FileText, Plus, X } from 'lucide-react'
import { useRef, useState, type Dispatch, type SetStateAction } from 'react'
import { useGravacao } from '../acao'
import { api, gravar } from '../api'
import { Cabecalho } from '../Cabecalho'
import { Campo, ErroDoCampo, useFocoNoPrimeiroErro } from '../Campo'
import { Confirmar } from '../Confirmar'
import { Editor, useSujo } from '../Editor'
import { ErroDe, errosDeCampo } from '../ErroDe'
import { Opcoes } from '../Opcoes'
import { Periodo } from '../Periodo'
import { Badge } from '../ui/badge'
import { Button } from '../ui/button'
import { CelulaLargo, Detalhe, MenuAcoes, Principal, Tabela, useMostrarMais, type Vazio } from '../Tabela'
import { DropdownMenuItem } from '../ui/dropdown-menu'
import { Label } from '../ui/label'
import { NativeSelect } from '../ui/native-select'
import { TableCell, TableRow } from '../ui/table'
import { Textarea } from '../ui/textarea'
import { useEditarNaUrl } from '../urlDaTela'
import { ConfirmarArquivar, IconeIndexacao, SeloEstado, useCatalogo, type Categoria, type Indexacao } from './comum'
import { Resposta } from './Resposta'
import { useFiltroNaUrl, type Opcao } from './FiltroNaUrl'
import { idDoPdf, linkDeTerceiros, PrefixoDoPdf } from './linksDeArquivo'
import { avisoRenovado, dataBr, useFiltroValidade, ValidadeDaLinha, type ComValidade } from './Validade'

type Versao = { id: number; numero: number; titulo: string; perguntas: string[]; resposta: string; links: string[] }
type Artigo = { id: number; estado: 'RASCUNHO' | 'ATIVO' | 'ARQUIVADO'; indexacao: Indexacao | null; categoriaId: number; categoria: string; visivelDe: string | null; visivelAte: string | null; versao: Versao; origemChamado?: string | null; arquivoExterno?: boolean } & ComValidade
type Rascunho = { id?: number; titulo: string; perguntas: string; categoriaId: string; resposta: string; links: string; pdfs: number[]; visivelDe: string; visivelAte: string }

const Novo: Rascunho = { titulo: '', perguntas: '', categoriaId: '', resposta: '', links: '', pdfs: [], visivelDe: '', visivelAte: '' }
const linhas = (texto: string) => texto.split('\n').map((l) => l.trim()).filter(Boolean)

const rascunho = (a: Artigo): Rascunho => ({
  id: a.id,
  titulo: a.versao.titulo,
  perguntas: a.versao.perguntas.join('\n'),
  categoriaId: String(a.categoriaId),
  resposta: a.versao.resposta,
  links: a.versao.links.filter((l) => idDoPdf(l) === null).join('\n'),
  pdfs: a.versao.links.map(idDoPdf).filter((id): id is number => id !== null),
  visivelDe: a.visivelDe ?? '',
  visivelAte: a.visivelAte ?? '',
})

const corpo = (r: Rascunho) => ({
  titulo: r.titulo,
  perguntas: linhas(r.perguntas),
  categoriaId: Number(r.categoriaId),
  resposta: r.resposta,
  links: [...linhas(r.links), ...r.pdfs.map((id) => `${PrefixoDoPdf}${id}`)],
  visivelDe: r.visivelDe || null,
  visivelAte: r.visivelAte || null,
})

const Colunas = [{ titulo: 'Título' }, { titulo: 'Categoria', largo: true }, { titulo: 'Versão', largo: true }, { titulo: 'Validade', largo: true }, { titulo: 'Situação' }, { titulo: '' }]

const validade = (a: Artigo) => [a.visivelDe && `válido de ${dataBr(a.visivelDe)}`, a.visivelAte && `válido até ${dataBr(a.visivelAte)}`].filter(Boolean).join(' · ')

function LinhaArtigo({ a, editar, mudar, arquivar, renovar, pendente }: { a: Artigo; editar: () => void; mudar: () => void; arquivar: () => void; renovar: () => void; pendente: boolean }) {
  const versao = `versão ${a.versao.numero}`
  return (
    <TableRow>
      <TableCell className={`font-medium ${Principal}`}>
        <span>{a.versao.titulo}</span>
        <IconeIndexacao valor={a.indexacao} />
        <Detalhe>{[a.categoria, versao, validade(a)].filter(Boolean).join(' · ')}</Detalhe>
        <ValidadeDaLinha item={a} nome={a.versao.titulo} pendente={pendente} renovar={a.estado === 'ARQUIVADO' ? undefined : renovar} />
        {a.arquivoExterno && (
          <Badge variant="secondary" className="mt-1">
            Link de arquivo externo
          </Badge>
        )}
        {a.origemChamado && <span className="mt-1 block text-xs text-muted-foreground">{`Origem: ${a.origemChamado}`}</span>}
      </TableCell>
      <CelulaLargo>{a.categoria}</CelulaLargo>
      <CelulaLargo>{versao}</CelulaLargo>
      <CelulaLargo>{validade(a)}</CelulaLargo>
      <TableCell data-celula="selo">
        <SeloEstado estado={a.estado} />
      </TableCell>
      <TableCell data-celula="acoes" className="text-end">
        <MenuAcoes nome={a.versao.titulo} pendente={pendente}>
          <DropdownMenuItem onSelect={editar}>Editar</DropdownMenuItem>
          {a.estado !== 'ATIVO' && (
            <DropdownMenuItem disabled={pendente} onSelect={mudar}>
              Ativar
            </DropdownMenuItem>
          )}
          {a.estado !== 'ARQUIVADO' && (
            <DropdownMenuItem variant="destructive" disabled={pendente} onSelect={arquivar}>
              Arquivar
            </DropdownMenuItem>
          )}
        </MenuAcoes>
      </TableCell>
    </TableRow>
  )
}

type Titulos = Record<number, string>

type PropsDosPdfs = {
  editando: Rascunho
  setEditando: Dispatch<SetStateAction<Rascunho | undefined>>
  titulos: Titulos
  guardarTitulo: (id: number, titulo: string) => void
  enviando: boolean
  setEnviando: (e: boolean) => void
}

function Pdfs({ editando, setEditando, titulos, guardarTitulo, enviando, setEnviando }: PropsDosPdfs) {
  const campo = useRef<HTMLInputElement>(null)
  const [aviso, setAviso] = useState<string>()
  const enviar = useMutation({
    mutationFn: (arquivo: File) => {
      const f = new FormData()
      f.append('titulo', editando.titulo)
      f.append('categoriaId', editando.categoriaId)
      f.append('arquivo', arquivo)
      return api<{ id: number; titulo: string }>('/api/admin/documentos', f)
    },
    onMutate: () => setEnviando(true),
    onSettled: () => setEnviando(false),
    onSuccess: (d) => {
      guardarTitulo(d.id, d.titulo)
      setEditando((r) => r && { ...r, pdfs: [...r.pdfs, d.id] })
    },
  })
  const erros = errosDeCampo(enviar.error)
  const mensagem = aviso ?? erros.arquivo ?? erros.titulo ?? erros.categoriaId ?? enviar.error?.message
  function escolher(arquivo?: File) {
    if (!arquivo) return
    setAviso(undefined)
    if (!editando.titulo.trim() || !editando.categoriaId) return setAviso('Preencha o título e a categoria antes de anexar o PDF.')
    enviar.mutate(arquivo)
  }
  const nome = (id: number) => titulos[id] ?? `documento ${id}`
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <input
        ref={campo}
        type="file"
        accept=".pdf,application/pdf"
        hidden
        aria-label="Arquivo PDF do artigo"
        onChange={(e) => {
          escolher(e.target.files?.[0])
          e.target.value = ''
        }}
      />
      <Button type="button" variant="outline" className="h-11 self-start" disabled={enviando} onClick={() => campo.current?.click()}>
        <FileText aria-hidden="true" />
        Anexar PDF
      </Button>
      <p aria-live="polite" className="m-0 text-sm text-muted-foreground">
        {enviando ? 'Enviando PDF…' : ''}
      </p>
      {mensagem && (
        <p role="alert" className="m-0 text-sm text-destructive">
          {mensagem}
        </p>
      )}
      <ul className="m-0 flex list-none flex-col gap-1 p-0">
        {editando.pdfs.map((id) => (
          <li key={id} className="flex min-w-0 items-center gap-2 text-sm">
            <span className="min-w-0 flex-1 truncate">{`PDF · ${nome(id)}`}</span>
            <Button type="button" variant="ghost" size="icon" className="size-11 shrink-0" aria-label={`Remover PDF ${nome(id)}`} onClick={() => setEditando((r) => r && { ...r, pdfs: r.pdfs.filter((p) => p !== id) })}>
              <X aria-hidden="true" />
            </Button>
          </li>
        ))}
      </ul>
    </div>
  )
}

function CamposDoArtigo({ editando, setEditando, categorias, erros, ...pdfs }: PropsDosPdfs & { categorias: Categoria[]; erros: Record<string, string> }) {
  const muda = (chave: keyof Rascunho) => (e: { target: { value: string } }) => setEditando((r) => r && { ...r, [chave]: e.target.value })
  return (
    <>
      <p className="text-sm text-muted-foreground">{editando.id ? 'Salvar cria uma nova versão; as anteriores ficam guardadas.' : 'O artigo nasce como rascunho e só entra na base do assistente quando for ativado.'}</p>
      <Campo id="titulo" rotulo="Título" autoComplete="off" maxLength={200} value={editando.titulo} erro={erros.titulo} onChange={muda('titulo')} />
      <div className="flex flex-col gap-2">
        <Label htmlFor="perguntas">Perguntas relacionadas (uma por linha)</Label>
        <Textarea id="perguntas" rows={3} value={editando.perguntas} aria-invalid={!!erros.perguntas} aria-describedby={erros.perguntas ? 'perguntas-erro' : undefined} onChange={muda('perguntas')} />
        <ErroDoCampo id="perguntas" erro={erros.perguntas} />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="categoria">Categoria</Label>
        <NativeSelect id="categoria" className="w-full" value={editando.categoriaId} aria-invalid={!!erros.categoriaId} aria-describedby={erros.categoriaId ? 'categoria-erro' : undefined} onChange={muda('categoriaId')}>
          <Opcoes vazio="Escolha a categoria" itens={categorias} />
        </NativeSelect>
        <ErroDoCampo id="categoria" erro={erros.categoriaId} />
      </div>
      <Resposta valor={editando.resposta} aoMudar={(resposta) => setEditando((r) => r && { ...r, resposta })} />
      <div className="flex flex-col gap-2">
        <Label htmlFor="links">Links (um por linha, com https://)</Label>
        <Textarea id="links" rows={2} value={editando.links} aria-invalid={!!erros.links} aria-describedby={erros.links ? 'links-erro' : undefined} onChange={muda('links')} />
        <ErroDoCampo id="links" erro={erros.links} />
        {linhas(editando.links)
          .filter(linkDeTerceiros)
          .map((l) => (
            <p key={l} className="m-0 text-sm text-muted-foreground">{`Troque ${l} por um PDF anexado; links de arquivo fora do Esclari não são mais aceitos ao salvar.`}</p>
          ))}
      </div>
      <Pdfs editando={editando} setEditando={setEditando} {...pdfs} />
      <div className="grid grid-cols-2 items-end gap-2">
        <Campo id="visivelDe" rotulo="Válido de (opcional)" type="date" value={editando.visivelDe} erro={erros.visivelDe} onChange={muda('visivelDe')} />
        <Campo id="visivelAte" rotulo="Válido até (opcional)" type="date" value={editando.visivelAte} erro={erros.visivelAte} onChange={muda('visivelAte')} />
      </div>
      <Periodo rotulo="Escolher validade no calendário" className="self-start" setDe={(visivelDe) => setEditando((r) => r && { ...r, visivelDe })} setAte={(visivelAte) => setEditando((r) => r && { ...r, visivelAte })} />
    </>
  )
}

const OpcoesDeEstado: Opcao<Artigo>[] = [
  { valor: 'rascunho', rotulo: 'Rascunhos', aceita: (a) => a.estado === 'RASCUNHO' },
  { valor: 'ativo', rotulo: 'Ativos', aceita: (a) => a.estado === 'ATIVO' },
  { valor: 'arquivado', rotulo: 'Arquivados', aceita: (a) => a.estado === 'ARQUIVADO' },
]

function useFiltrosDeArtigo(artigos?: Artigo[]) {
  const visivel = !!artigos?.length
  const porEstado = useFiltroNaUrl(artigos, 'estado', 'Situação', OpcoesDeEstado, visivel)
  const porValidade = useFiltroValidade(porEstado.filtrados, 'artigo', visivel)
  const vazio = (padrao: Vazio): Vazio => {
    const daValidade = porValidade.vazio(padrao)
    return daValidade === padrao && porEstado.ativo ? { Icone: BookText, frase: 'Nenhum artigo nesta situação.' } : daValidade
  }
  const seletores = visivel && (
    <div className="flex flex-wrap items-end gap-2">
      {porEstado.seletor}
      {porValidade.seletor}
    </div>
  )
  return { filtrados: porValidade.filtrados, seletores, vazio }
}

const CamposComErro = ['titulo', 'perguntas', 'categoriaId', 'links', 'visivelDe', 'visivelAte']
const Avisos = { ativar: 'Artigo ativado.', arquivar: 'Artigo arquivado.' }
const tituloDaJanela = (r?: Rascunho) => (r?.id ? 'Editar artigo' : 'Novo artigo')

export function Artigos() {
  const { itens: artigos, categorias, erro, recarregar } = useCatalogo<Artigo>('/api/admin/artigos')
  const vazia = artigos?.length === 0
  const { filtrados, seletores, vazio: comFiltro } = useFiltrosDeArtigo(artigos)
  const { visiveis, mais } = useMostrarMais(filtrados)
  const achar = (id: number) => artigos?.filter((a) => a.id === id).map(rascunho)[0]
  const { editando, setEditando, abrir, fechar } = useEditarNaUrl(achar, Novo, !!artigos)
  const [arquivar, setArquivar] = useState<Artigo>()
  const [ativar, setAtivar] = useState<Artigo>()
  const [enviandoPdf, setEnviandoPdf] = useState(false)
  const [titulosNovos, setTitulosNovos] = useState<Titulos>({})
  const { data: documentos } = useQuery({ queryKey: ['documentos-do-editor'], queryFn: () => api<{ id: number; titulo: string }[]>('/api/admin/documentos'), retry: false, enabled: !!editando })
  const titulos: Titulos = { ...Object.fromEntries((documentos ?? []).map((d) => [d.id, d.titulo])), ...titulosNovos }
  const acao = useGravacao(recarregar)
  useFocoNoPrimeiroErro(acao.error)
  const sujo = useSujo(editando)

  const salvar = () => acao.mutate({ chamar: () => gravar('/api/admin/artigos', editando!.id, corpo(editando!)), aviso: 'Artigo salvo.', depois: fechar })

  function mudar(a: Artigo, para: 'ativar' | 'arquivar') {
    setArquivar(undefined)
    setAtivar(undefined)
    acao.mutate({ chamar: () => api(`/api/admin/artigos/${a.id}/${para}`, {}), aviso: Avisos[para] })
  }

  const renovar = (a: Artigo) => acao.mutate({ chamar: () => api(`/api/admin/artigos/${a.id}/renovar`, {}), aviso: avisoRenovado })

  return (
    <div className="flex flex-col gap-2">
      <Cabecalho botao={vazia ? undefined : 'Novo artigo'} Icone={Plus} aoClicar={() => abrir({ ...Novo })}>
        <p className="text-sm text-muted-foreground">Orientações internas usadas pelo assistente. O aluno nunca vê os artigos, só a resposta.</p>
      </Cabecalho>
      <ErroDe erro={erro} oque="os artigos" tentar={recarregar} />
      <ErroDe erro={acao.error} oculto={!!editando} />
      {seletores}
      <Tabela
        colunas={Colunas}
        itens={filtrados}
        erro={erro}
        vazio={comFiltro({ Icone: BookText, titulo: 'Nenhum artigo', frase: 'Os artigos são a base das respostas do assistente.', acao: <Button onClick={() => abrir({ ...Novo })}>Novo artigo</Button> })}
      >
        {visiveis?.map((a) => (
          <LinhaArtigo key={a.id} a={a} editar={() => abrir(rascunho(a))} mudar={() => setAtivar(a)} arquivar={() => setArquivar(a)} renovar={() => renovar(a)} pendente={acao.isPending} />
        ))}
      </Tabela>
      {mais}

      <Editor sujo={sujo} titulo={tituloDaJanela(editando)} aberto={!!editando} fechar={fechar} salvar={salvar} pendente={acao.isPending} alerta={<ErroDe erro={acao.error} campos={CamposComErro} />} botao="Salvar artigo" desabilitado={enviandoPdf}>
        {editando && <CamposDoArtigo editando={editando} setEditando={setEditando} categorias={categorias} erros={errosDeCampo(acao.error)} titulos={titulos} guardarTitulo={(id, t) => setTitulosNovos((n) => ({ ...n, [id]: t }))} enviando={enviandoPdf} setEnviando={setEnviandoPdf} />}
      </Editor>

      <Confirmar aberto={!!ativar} fechar={() => setAtivar(undefined)} titulo="Ativar o artigo?" botao="Ativar artigo" confirmar={() => mudar(ativar!, 'ativar')}>
        O assistente passa a usar este artigo nas respostas aos alunos.
      </Confirmar>

      <ConfirmarArquivar tipo="artigo" titulo={arquivar?.versao.titulo} aberto={!!arquivar} fechar={() => setArquivar(undefined)} arquivar={() => mudar(arquivar!, 'arquivar')} />
    </div>
  )
}
