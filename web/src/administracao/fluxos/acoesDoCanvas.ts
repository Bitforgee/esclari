export type AcaoDoCanvas = 'adicionar' | 'remover' | 'enquadrar' | 'zoomNormal' | 'aproximar' | 'afastar' | 'atalhos'

export type TeclaDoCanvas = { key: string; ctrlKey: boolean; metaKey: boolean; altKey: boolean }
export type ContextoDoCanvas = { emCampo: boolean; bloqueado: boolean; cheia: boolean; selecionada: boolean }

export const Atalhos: { teclas: string[]; descricao: string }[] = [
  { teclas: ['N'], descricao: 'Adicionar etapa' },
  { teclas: ['Delete', 'Backspace'], descricao: 'Remover a etapa selecionada' },
  { teclas: ['1'], descricao: 'Enquadrar o fluxo' },
  { teclas: ['0'], descricao: 'Zoom em 100%' },
  { teclas: ['+', '='], descricao: 'Aproximar' },
  { teclas: ['-'], descricao: 'Afastar' },
  { teclas: ['Ctrl/Cmd', 'Roda'], descricao: 'Zoom com a roda do mouse' },
  { teclas: ['Ctrl/Cmd', 'S'], descricao: 'Salvar rascunho' },
  { teclas: ['?'], descricao: 'Mostrar os atalhos' },
]

const Teclas: Record<string, AcaoDoCanvas> = {
  n: 'adicionar',
  Delete: 'remover',
  Backspace: 'remover',
  1: 'enquadrar',
  0: 'zoomNormal',
  '+': 'aproximar',
  '=': 'aproximar',
  '-': 'afastar',
  '?': 'atalhos',
}

export function emCampoDeTexto(alvo: EventTarget | null) {
  return alvo instanceof HTMLElement && (alvo.matches('input, select, textarea') || alvo.isContentEditable)
}

export function acaoDaTecla(tecla: TeclaDoCanvas, contexto: ContextoDoCanvas): AcaoDoCanvas | null {
  if (tecla.ctrlKey || tecla.metaKey || tecla.altKey || contexto.emCampo || contexto.bloqueado) return null
  const chave = [tecla.key, tecla.key.toLowerCase()].find((k) => Object.hasOwn(Teclas, k))
  const acao = chave === undefined ? null : Teclas[chave]
  if (acao === 'adicionar' && contexto.cheia) return null
  if (acao === 'remover' && !contexto.selecionada) return null
  return acao
}
