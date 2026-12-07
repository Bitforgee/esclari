import { ChevronRight } from 'lucide-react'
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useBlocker, useLocation, useNavigate, useParams } from 'react-router'
import { useGravacao } from '../../acao'
import { api } from '../../api'
import { Confirmar } from '../../Confirmar'
import { ErroDe } from '../../ErroDe'
import { Celular, useConsulta } from '../../ui/use-mobile'
import { useAvisoAoFechar } from '../avisoAoFechar'
import type { Categoria, Curso, Fluxo, Setor } from '../comum'
import { BarraDoEditor, PublicarBotao } from './BarraDoEditor'
import { caminhosValidos, deVersao, paraApi, removerCaminho, type Caminhos } from './caminhos'
import { ListaDeCaminhos } from './ListaDeCaminhos'
import { PainelDoCaminho } from './PainelDoCaminho'
import { SairSemSalvar } from './SairSemSalvar'
import { estadoDoFluxo } from '../LinhasDosCadastros'
import { DialogoDeTeste, FaixaDoTeste, useSimulador } from './Simulador'

export { PublicarBotao } from './BarraDoEditor'

function contextoDoFluxo(fluxo: Fluxo, categorias: Categoria[]) {
  return categorias.find((c) => c.id === fluxo.categoriaId)?.nome ?? ''
}

export function deveBloquear(alterado: boolean, ignorar: boolean, atual: string, proximo: string) {
  return alterado && !ignorar && atual !== proximo
}

export function semPendencia(condicao: boolean, pendente: boolean) {
  return condicao && !pendente
}

const rotuloDoEstado = (alterado: boolean, salvo: boolean, fluxo: Fluxo) => (alterado ? 'Alterações não salvas' : salvo ? 'Rascunho salvo' : estadoDoFluxo(fluxo))

type PropsDaTrilha = { contexto: string; lista: string; fluxos: string }

function Trilha({ contexto, lista, fluxos }: PropsDaTrilha) {
  return (
    <nav aria-label="Trilha">
      <ol className="m-0 flex list-none flex-wrap items-center gap-1 p-0 text-sm text-muted-foreground">
        <li>
          <Link to={lista} className="inline-flex min-h-11 min-w-11 items-center justify-center hover:text-foreground hover:underline">
            Cadastros
          </Link>
        </li>
        <ChevronRight aria-hidden="true" className="size-4" />
        <li>
          <Link to={fluxos} className="inline-flex min-h-11 min-w-11 items-center justify-center hover:text-foreground hover:underline">
            Fluxos
          </Link>
        </li>
        <ChevronRight aria-hidden="true" className="size-4" />
        <li aria-current="page" className="min-w-0 truncate font-medium text-foreground">
          {contexto}
        </li>
      </ol>
    </nav>
  )
}

function useAtalhoDeSalvar(salvar: () => unknown, habilitado: boolean) {
  const atual = useRef({ salvar, habilitado })
  atual.current = { salvar, habilitado }
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== 's') return
      e.preventDefault()
      if (atual.current.habilitado) atual.current.salvar()
    }
    window.addEventListener('keydown', tecla)
    return () => window.removeEventListener('keydown', tecla)
  }, [])
}

type Props = { fluxo: Fluxo; categorias: Categoria[]; cursos: Curso[]; setores: Setor[]; recarregar: () => Promise<unknown> }

export function EdicaoDoFluxo({ fluxo, categorias, cursos, setores, recarregar }: Props) {
  const { slug } = useParams()
  const celular = useConsulta(Celular)
  const navegar = useNavigate()
  const lista = `/${slug}/cadastros`
  const voltarPara = (useLocation().state as { voltarPara?: string } | null)?.voltarPara
  const fluxos = `${lista}${voltarPara?.includes('aba=fluxos') ? voltarPara : '?aba=fluxos'}`
  const [caminhos, setCaminhos] = useState<Caminhos>(() => deVersao(fluxo.rascunho ?? fluxo.vigente))
  const [salvo, setSalvo] = useState(!!fluxo.rascunho)
  const [alterado, setAlterado] = useState(false)
  const [descartando, setDescartando] = useState(false)
  const [painel, setPainel] = useState<{ id: string; origem: HTMLElement }>()
  const [painelAlterado, setPainelAlterado] = useState(false)
  const pendente = alterado || painelAlterado
  const ignorarSaida = useRef(false)
  const naTela = useRef(caminhos)
  naTela.current = caminhos
  const painelNaTela = useRef(painelAlterado)
  painelNaTela.current = painelAlterado
  const bloqueio = useBlocker(({ currentLocation, nextLocation }) => deveBloquear(pendente, ignorarSaida.current, currentLocation.pathname, nextLocation.pathname))
  const acao = useGravacao(recarregar)
  const caminhoDaApi = `/api/admin/fluxos/${fluxo.id}`
  const valida = caminhosValidos(caminhos)
  const simulador = useSimulador({ fluxo, caminhos, alterado, salvo })
  useAvisoAoFechar(pendente)
  const fecharPainel = useCallback(() => {
    setPainel(undefined)
    setPainelAlterado(false)
  }, [])
  const aberto = caminhos.findIndex((c) => c.id === painel?.id)

  function editar(f: (cs: Caminhos) => Caminhos) {
    setCaminhos(f)
    setSalvo(false)
    setAlterado(true)
    simulador.sair()
  }
  useAtalhoDeSalvar(() => salvar(), semPendencia(valida && !painel, acao.isPending))
  const aoEnviar = (e: FormEvent) => {
    e.preventDefault()
    salvar()
  }

  const sairDeVez = (destino: string) => {
    ignorarSaida.current = true
    navegar(destino)
  }
  const salvar = () => {
    const enviados = caminhos
    const marcarSalvo = () => {
      if (naTela.current !== enviados) return
      setSalvo(true)
      setAlterado(false)
    }
    acao.mutate({ chamar: () => api(`${caminhoDaApi}/rascunho`, paraApi(enviados), 'PUT'), aviso: 'Rascunho salvo.', depois: marcarSalvo })
  }
  const publicar = () => {
    const depois = () => {
      setSalvo(false)
      navegar(fluxos)
    }
    acao.mutate({ chamar: () => api(`${caminhoDaApi}/publicar`, {}), aviso: 'Fluxo publicado.', depois })
  }
  const descartar = () => {
    const confirmados = caminhos
    const depois = () => {
      if (naTela.current === confirmados && !painelNaTela.current) return sairDeVez(fluxos)
      setSalvo(false)
      setAlterado(true)
      navegar(fluxos)
    }
    acao.mutate({ chamar: () => api(`${caminhoDaApi}/rascunho`, undefined, 'DELETE'), aviso: 'Rascunho descartado.', depois })
  }

  const contexto = contextoDoFluxo(fluxo, categorias)
  const publicarBotao = <PublicarBotao salvo={salvo} valida={valida} pendente={acao.isPending} publicar={publicar} />
  return (
    <section aria-label="Editar: Fluxos" className={`flex min-w-0 flex-col gap-2 ${celular ? 'pb-16 md:pb-24' : ''}`}>
      <Trilha contexto={contexto} lista={lista} fluxos={fluxos} />
      <form className="flex min-h-0 flex-1 flex-col gap-3" onSubmit={aoEnviar}>
        <BarraDoEditor estado={rotuloDoEstado(alterado, salvo, fluxo)} alterado={alterado} simulador={simulador} voltar={() => navegar(fluxos)} salvando={acao.isPending} valida={valida} publicar={publicarBotao} podeDescartar={semPendencia(!!fluxo.rascunho, acao.isPending)} descartar={() => setDescartando(true)} />
        <div className="flex min-h-0 max-w-3xl flex-1 flex-col gap-3">
          <ErroDe erro={acao.error} />
          <FaixaDoTeste s={simulador} cursos={cursos} />
          <ListaDeCaminhos caminhos={caminhos} setores={setores} cursos={cursos} teste={simulador.teste} editar={editar} abrir={(id, origem) => setPainel({ id, origem })} />
        </div>
      </form>
      {painel && aberto >= 0 && (
        <PainelDoCaminho
          key={painel.id}
          n={aberto + 1}
          caminho={caminhos[aberto]}
          caminhos={caminhos}
          setores={setores}
          cursos={cursos}
          origem={painel.origem}
          aoMudar={setPainelAlterado}
          fechar={fecharPainel}
          concluir={(novo) => {
            editar((cs) => cs.map((c) => (c.id === novo.id ? novo : c)))
            fecharPainel()
          }}
          remover={() => {
            editar((cs) => removerCaminho(cs, painel.id))
            fecharPainel()
          }}
        />
      )}
      <DialogoDeTeste s={simulador} cursos={cursos} />
      <Confirmar aberto={descartando} fechar={() => setDescartando(false)} titulo="Descartar rascunho?" botao="Descartar rascunho" destrutivo confirmar={() => { setDescartando(false); descartar() }}>
        O rascunho deste fluxo será apagado e não poderá ser recuperado.
      </Confirmar>
      <SairSemSalvar aberto={bloqueio.state === 'blocked'} continuar={() => bloqueio.reset?.()} sair={() => bloqueio.proceed?.()} />
    </section>
  )
}