import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Eye, EyeOff } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { BotaoAcao } from '../../acao'
import { api } from '../../api'
import { descricaoDoCampo, ErroDoCampo, useFocoNoPrimeiroErro } from '../../Campo'
import { Confirmar } from '../../Confirmar'
import { ErroDe, errosDeCampo } from '../../ErroDe'
import { Alert } from '../../ui/alert'
import { Button } from '../../ui/button'
import { Input } from '../../ui/input'
import { Label } from '../../ui/label'
import { NativeSelect } from '../../ui/native-select'

export type DadosIa = {
  provedor: 'openai' | 'google'
  chaveConfigurada: boolean
  modelo: string | null
  modeloEmbeddings: string | null
  padraoDaPlataforma: { provedor: string; modelo: string; modeloEmbeddings: string }
  modelosPermitidos: { chat: string[]; embeddings: string[] }
  trechos: number
  indexados: number
}

type Provedor = DadosIa['provedor']
type Valores = { provedor: Provedor; chave: string; modelo: string; modeloEmbeddings: string }

export const ChaveDaIa = ['ia-admin']
const Rotulos: Record<Provedor, string> = { openai: 'OpenAI (padrão da plataforma)', google: 'Google (Gemini)' }

const valoresDe = (d: DadosIa): Valores => ({ provedor: d.provedor, chave: '', modelo: d.modelo ?? '', modeloEmbeddings: d.modeloEmbeddings ?? '' })

const corpoDe = (v: Valores) =>
  v.provedor === 'openai'
    ? { provedor: 'openai' }
    : { provedor: 'google', chave: v.chave === '' ? undefined : v.chave, modelo: v.modelo || undefined, modeloEmbeddings: v.modeloEmbeddings || undefined }

function SeletorDeProvedor({ valor, mudar }: { valor: Provedor; mudar: (p: Provedor) => void }) {
  return (
    <fieldset className="m-0 flex min-w-0 flex-col gap-1 border-0 p-0">
      <legend className="mb-1 p-0 text-sm font-medium">Provedor de IA</legend>
      {(Object.keys(Rotulos) as Provedor[]).map((p) => (
        <Label key={p} htmlFor={`ia-provedor-${p}`} className="min-h-11 cursor-pointer gap-3">
          <input type="radio" name="ia-provedor" id={`ia-provedor-${p}`} className="size-5 accent-primary" checked={valor === p} onChange={() => mudar(p)} />
          {Rotulos[p]}
        </Label>
      ))}
    </fieldset>
  )
}

function CampoDaChave({ valor, mudar, configurada, erro }: { valor: string; mudar: (v: string) => void; configurada: boolean; erro?: string }) {
  const [visivel, setVisivel] = useState(false)
  const dica = configurada ? 'Há uma chave guardada. Deixe em branco para mantê-la ou digite outra para trocá-la.' : 'Gere a chave no Google AI Studio, em uma conta com cobrança ativada.'
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor="ia-chave">Chave de API do Google</Label>
      <div className="flex items-center gap-2">
        <Input id="ia-chave" name="chave" type={visivel ? 'text' : 'password'} autoComplete="off" spellCheck={false} className="min-w-0 flex-1" value={valor} aria-invalid={!!erro} aria-describedby={descricaoDoCampo('ia-chave', dica, erro)} onChange={(e) => mudar(e.target.value)} />
        <Button type="button" variant="outline" className="size-11 shrink-0 p-0" aria-label={visivel ? 'Ocultar a chave' : 'Mostrar a chave'} aria-pressed={visivel} onClick={() => setVisivel(!visivel)}>
          {visivel ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
        </Button>
      </div>
      <p id="ia-chave-dica" className="m-0 text-xs text-muted-foreground">
        {dica}
      </p>
      <ErroDoCampo id="ia-chave" erro={erro} />
    </div>
  )
}

function SeletorDeModelo({ id, rotulo, lista, padrao, valor, mudar }: { id: string; rotulo: string; lista: string[]; padrao: string; valor: string; mudar: (v: string) => void }) {
  return (
    <div className="flex flex-col gap-2 [&_[data-slot=native-select-wrapper]]:w-full">
      <Label htmlFor={id}>{rotulo}</Label>
      <NativeSelect id={id} className="w-full min-w-0" value={valor} onChange={(e) => mudar(e.target.value)}>
        <option value="">{`Padrão (${padrao})`}</option>
        {lista.filter((m) => m !== padrao).map((m) => (
          <option key={m} value={m}>
            {m}
          </option>
        ))}
      </NativeSelect>
    </div>
  )
}

function Avisos() {
  return (
    <Alert className="flex flex-col gap-2 text-sm">
      <p className="m-0 font-medium">Antes de ativar o Google</p>
      <p className="m-0">
        As mensagens dos alunos e o texto dos artigos e documentos passam a ser enviados ao Google. Use uma chave de conta paga: no plano pago o Google não usa o conteúdo para treinar modelos. A decisão é da instituição (LGPD).
      </p>
      <p className="m-0">O custo das conversas e da reindexação (embeddings a US$ 0,15 por 1 milhão de tokens) fica na conta dessa chave. Se o Google falhar, o assistente responde que não encontrou a informação; ele não usa outro provedor.</p>
    </Alert>
  )
}

function Progresso({ dados }: { dados: DadosIa }) {
  const { data } = useQuery({
    queryKey: ChaveDaIa,
    queryFn: () => api<DadosIa>('/api/admin/ia'),
    refetchInterval: (q) => (q.state.data && q.state.data.indexados < q.state.data.trechos ? 5000 : false),
  })
  const atual = data ?? dados
  const pendente = atual.indexados < atual.trechos
  return (
    <p role="status" className="m-0 text-sm text-muted-foreground">
      {`${atual.indexados} de ${atual.trechos} trechos indexados`}
      {pendente && '. Até terminar, o assistente só encontra o que já foi indexado.'}
    </p>
  )
}

function textoDaConfirmacao(muda: boolean, provedor: Provedor) {
  if (!muda) return 'Os modelos escolhidos passam a valer na próxima mensagem dos alunos.'
  const destino = provedor === 'google' ? 'o Google' : 'a OpenAI'
  return `Os trechos da base de conhecimento serão indexados de novo com ${destino}. Até terminar, o assistente só encontra o que já foi indexado.`
}

export function FormularioIa({ dados }: { dados: DadosIa }) {
  const cliente = useQueryClient()
  const [v, setV] = useState(() => valoresDe(dados))
  const [confirmando, setConfirmando] = useState(false)
  const mudar = (parte: Partial<Valores>) => setV({ ...v, ...parte })
  const salvar = useMutation({
    mutationFn: () => api<DadosIa>('/api/admin/ia', corpoDe(v), 'PUT'),
    onSuccess: (novo) => {
      cliente.setQueryData(ChaveDaIa, novo)
      setV(valoresDe(novo))
      toast.success('Configuração de IA salva.')
    },
    onSettled: () => setConfirmando(false),
  })
  const erros = errosDeCampo(salvar.error)
  useFocoNoPrimeiroErro(salvar.error, 'form')
  const google = v.provedor === 'google'
  return (
    <form
      noValidate
      className="flex flex-col gap-6"
      onSubmit={(e) => {
        e.preventDefault()
        setConfirmando(true)
      }}
    >
      <SeletorDeProvedor valor={v.provedor} mudar={(provedor) => mudar({ provedor })} />
      {google && (
        <>
          <Avisos />
          <CampoDaChave valor={v.chave} mudar={(chave) => mudar({ chave })} configurada={dados.chaveConfigurada} erro={erros.chave} />
          <SeletorDeModelo id="ia-modelo" rotulo="Modelo do chat" lista={dados.modelosPermitidos.chat} padrao={dados.modelosPermitidos.chat[0]} valor={v.modelo} mudar={(modelo) => mudar({ modelo })} />
          <SeletorDeModelo id="ia-modelo-embeddings" rotulo="Modelo da busca (embeddings)" lista={dados.modelosPermitidos.embeddings} padrao={dados.modelosPermitidos.embeddings[0]} valor={v.modeloEmbeddings} mudar={(modeloEmbeddings) => mudar({ modeloEmbeddings })} />
        </>
      )}
      {!google && <p className="m-0 text-sm text-muted-foreground">{`Padrão da plataforma: ${dados.padraoDaPlataforma.modelo} no chat e ${dados.padraoDaPlataforma.modeloEmbeddings} na busca.`}</p>}
      <ErroDe erro={salvar.error} campos={['chave', 'modelo', 'modeloEmbeddings', 'provedor']} />
      <Progresso dados={dados} />
      <BotaoAcao type="submit" pendente={salvar.isPending} className="self-start max-sm:w-full">
        Salvar
      </BotaoAcao>
      <Confirmar aberto={confirmando} fechar={() => setConfirmando(false)} titulo={`Salvar ${Rotulos[v.provedor]}?`} botao="Salvar" voltar="Cancelar" pendente={salvar.isPending} confirmar={() => salvar.mutate()}>
        {textoDaConfirmacao(v.provedor !== dados.provedor, v.provedor)}
      </Confirmar>
    </form>
  )
}
