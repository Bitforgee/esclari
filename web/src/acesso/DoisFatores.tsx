import { useMutation, useQuery } from '@tanstack/react-query'
import { useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { toast } from 'sonner'
import { BotaoAcao } from '../acao'
import { api, ErroApi } from '../api'
import { Campo } from '../Campo'
import { ErroDe, errosDeCampo } from '../ErroDe'
import { CampoDoCodigo, emGrupos, QrCode, Toque } from '../SegundoFator'
import { useSessao } from '../sessao'
import { Alert } from '../ui/alert'
import { Button } from '../ui/button'
import { useConsulta } from '../ui/use-mobile'

export const EntradaExpirada = 'Sua entrada expirou. Entre de novo.'

type Entrou = { permissoes: string[]; deveTrocarSenha: boolean; soLideranca: boolean }

export function EtapaDoCodigo({ entrou, expirou, voltar }: { entrou: (u: Entrou) => void; expirou: () => void; voltar: () => void }) {
  const [codigo, setCodigo] = useState('')
  const [recuperacao, setRecuperacao] = useState(false)
  const campo = useRef<HTMLInputElement>(null)
  const confirmar = useMutation({
    mutationFn: (texto: string) => api<Entrou>('/api/auth/codigo', { codigo: texto }),
    onSuccess: entrou,
    onError: (e) => {
      if (e instanceof ErroApi && e.status === 401 && e.message === EntradaExpirada) return expirou()
      setCodigo('')
      campo.current?.focus()
    },
  })
  const enviar = (texto: string) => {
    if (!confirmar.isPending) confirmar.mutate(texto)
  }
  const preencher = (digitos: string) => {
    setCodigo(digitos)
    if (digitos.length === 6) enviar(digitos)
  }
  const erro = errosDeCampo(confirmar.error).codigo
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault()
        enviar(codigo)
      }}
    >
      <p className="m-0 text-sm text-muted-foreground">{recuperacao ? 'Digite um dos códigos de recuperação que você guardou.' : 'Digite os 6 dígitos do aplicativo autenticador.'}</p>
      {recuperacao ? (
        <Campo
          ref={campo}
          id="codigo"
          rotulo="Código de recuperação"
          autoFocus
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          maxLength={9}
          className="h-12 font-mono text-lg"
          value={codigo}
          erro={erro}
          onChange={(e) => setCodigo(e.target.value)}
        />
      ) : (
        <CampoDoCodigo campoRef={campo} valor={codigo} erro={erro} aoMudar={preencher} />
      )}
      <ErroDe erro={confirmar.error} campos={['codigo']} />
      <BotaoAcao type="submit" pendente={confirmar.isPending} className="h-11 w-full">
        Entrar
      </BotaoAcao>
      <Button
        type="button"
        variant="link"
        className="min-h-11 self-start px-0"
        onClick={() => {
          setCodigo('')
          setRecuperacao(!recuperacao)
        }}
      >
        {recuperacao ? 'Usar o código do aplicativo' : 'Usar um código de recuperação'}
      </Button>
      <Button type="button" variant="link" className="min-h-11 self-start px-0" onClick={voltar}>
        Voltar para o login
      </Button>
    </form>
  )
}

type Segredo = { segredo: string; uri: string }

function baixar(nome: string, texto: string) {
  const url = URL.createObjectURL(new Blob([texto], { type: 'text/plain;charset=utf-8' }))
  const a = document.createElement('a')
  a.href = url
  a.download = nome
  a.click()
  URL.revokeObjectURL(url)
}

function CodigosDeRecuperacao({ codigos, guardei }: { codigos: string[]; guardei: () => void }) {
  const { me } = useSessao()
  const documento = `${me.instituicao.nome}\nCódigos de recuperação do Esclari, gerados em ${new Date().toLocaleDateString('pt-BR')}\n\n${codigos.join('\n')}\n`
  return (
    <div className="flex flex-col gap-4">
      <Alert>Guarde estes códigos. Cada um entra uma vez se você perder o celular. Eles não aparecem de novo.</Alert>
      <ol translate="no" className="m-0 grid list-none grid-cols-2 gap-2 p-0 font-mono text-base">
        {codigos.map((c) => (
          <li key={c}>{c}</li>
        ))}
      </ol>
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" className="h-11" onClick={() => void navigator.clipboard.writeText(codigos.join('\n')).then(() => toast.success('Códigos copiados.'))}>
          Copiar
        </Button>
        <Button type="button" variant="outline" className="h-11" onClick={() => baixar(`codigos-esclari-${me.instituicao.slug}.txt`, documento)}>
          Baixar .txt
        </Button>
      </div>
      <Button type="button" className="h-11" onClick={guardei}>
        Já guardei
      </Button>
    </div>
  )
}

function Ativar({ concluir }: { concluir: () => void }) {
  const toque = useConsulta(Toque)
  const [senha, setSenha] = useState('')
  const [codigo, setCodigo] = useState('')
  const [codigos, setCodigos] = useState<string[]>()
  const { data, error: erroDoSegredo } = useQuery({
    queryKey: ['2fa-segredo'],
    queryFn: () => api<Segredo>('/api/auth/2fa/segredo', {}),
    staleTime: Infinity,
    gcTime: 0,
    refetchOnWindowFocus: false,
  })
  const ativar = useMutation({
    mutationFn: () =>
      api<{ codigosDeRecuperacao: string[] }>('/api/auth/2fa', {
        senha,
        segredo: data!.segredo,
        codigo,
      }),
    onSuccess: (r) => setCodigos(r.codigosDeRecuperacao),
  })
  if (codigos) return <CodigosDeRecuperacao codigos={codigos} guardei={concluir} />
  const campos = errosDeCampo(ativar.error)
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault()
        if (data && !ativar.isPending) ativar.mutate()
      }}
    >
      <p className="m-0 text-sm text-muted-foreground">
        Escaneie o QR code com um aplicativo autenticador (Google Authenticator, Microsoft Authenticator e similares). Se não der, digite a chave abaixo.
      </p>
      <ErroDe erro={erroDoSegredo} />
      {data && (
        <>
          <QrCode uri={data.uri} />
          <p translate="no" className="m-0 font-mono text-base tracking-wider break-all" aria-label="Chave do aplicativo">
            {emGrupos(data.segredo)}
          </p>
          {toque && (
            <a href={data.uri} className="inline-flex min-h-11 items-center text-sm underline">
              Abrir no aplicativo
            </a>
          )}
        </>
      )}
      <Campo id="senha" rotulo="Senha" type="password" autoComplete="current-password" value={senha} erro={campos.senha} onChange={(e) => setSenha(e.target.value)} />
      <CampoDoCodigo valor={codigo} erro={campos.codigo} aoMudar={setCodigo} />
      <ErroDe erro={ativar.error} campos={['senha', 'codigo']} />
      <BotaoAcao type="submit" pendente={ativar.isPending} disabled={!data} className="h-11">
        Ativar verificação
      </BotaoAcao>
    </form>
  )
}

function Desativar({ concluir }: { concluir: () => void }) {
  const [senha, setSenha] = useState('')
  const [codigo, setCodigo] = useState('')
  const desativar = useMutation({
    mutationFn: () => api('/api/auth/2fa', { senha, codigo }, 'DELETE'),
    onSuccess: concluir,
  })
  const campos = errosDeCampo(desativar.error)
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault()
        if (!desativar.isPending) desativar.mutate()
      }}
    >
      <p className="m-0 text-sm text-muted-foreground">A verificação em 2 etapas está ativada. Para desativar, informe sua senha e um código do aplicativo ou de recuperação.</p>
      <Campo id="senha" rotulo="Senha" type="password" autoComplete="current-password" value={senha} erro={campos.senha} onChange={(e) => setSenha(e.target.value)} />
      <Campo
        id="codigo"
        rotulo="Código do aplicativo ou de recuperação"
        autoComplete="one-time-code"
        autoCapitalize="none"
        spellCheck={false}
        className="h-12 font-mono text-lg"
        value={codigo}
        erro={campos.codigo}
        onChange={(e) => setCodigo(e.target.value)}
      />
      <ErroDe erro={desativar.error} campos={['senha', 'codigo']} />
      <BotaoAcao type="submit" variant="destructive" pendente={desativar.isPending} className="h-11">
        Desativar verificação
      </BotaoAcao>
    </form>
  )
}

export function DoisFatores() {
  const { slug } = useParams()
  const navigate = useNavigate()
  const { me, setMe } = useSessao()
  const concluir = (doisFatores: boolean) => {
    setMe({ ...me, doisFatores })
    if (!doisFatores) toast.success('Verificação em 2 etapas desativada.')
    navigate(`/${slug}/conta`)
  }
  return <div className="mx-auto flex max-w-sm flex-col gap-4">{me.doisFatores ? <Desativar concluir={() => concluir(false)} /> : <Ativar concluir={() => concluir(true)} />}</div>
}
